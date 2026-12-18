import type { Request, Response } from "express";
import { AppDataSource } from "./data-source.js";
import { certificateHeaders } from "./certificate-headers.js";
import { Client } from "./entities/Client.js";
import { getAuthenticatedUserId } from "./auth.js";
import { recordNfseHistory, snapshotFromEmissionRequest, updateNfseHistoryStatus } from "./nfse-history.js";

const nfseApiUrl = process.env.NFSE_API_URL ?? "http://localhost:3010";
const nfseInternalApiKey = process.env.NFSE_INTERNAL_API_KEY?.trim();
const nfseApiProtocol = new URL(nfseApiUrl).protocol;

if (process.env.NODE_ENV === "production" && nfseApiProtocol !== "https:") {
    throw new Error("NFSE_API_URL must use HTTPS in production because it carries certificate credentials");
}

function readAddress(client: Client): { codigoMunicipio?: string } {
    try {
        const address = JSON.parse(client.addressJson) as { codigoMunicipio?: unknown };
        return typeof address.codigoMunicipio === "string" ? { codigoMunicipio: address.codigoMunicipio } : {};
    } catch {
        throw new Error("Client address is invalid");
    }
}

async function selectedClient(request: Request): Promise<Client> {
    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) throw new Error("X-Client-Id is required to select the client");
    const client = await AppDataSource.getRepository(Client).findOne({
        where: { id: clientId, userId: getAuthenticatedUserId(request) },
    });
    if (!client) throw new Error("Client not found");
    return client;
}

function readProviderResult(text: string): { id: string | null; status: string | null } {
    try {
        const parsed: unknown = JSON.parse(text);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { id: null, status: null };
        const record = parsed as Record<string, unknown>;
        return {
            id: typeof record.id === "string" && record.id.trim() ? record.id.trim() : null,
            status: typeof record.status === "string" && record.status.trim() ? record.status.trim() : null,
        };
    } catch {
        return { id: null, status: null };
    }
}

async function nextDpsNumber(clientId: string, ambiente: string, serie: string): Promise<string> {
    return AppDataSource.transaction("SERIALIZABLE", async (manager) => {
        const updated = await manager.query(
            `UPDATE nfse_dps_sequences WITH (UPDLOCK, SERIALIZABLE)
             SET nextNumber = nextNumber + 1
             OUTPUT DELETED.nextNumber AS numero
             WHERE clientId = @0 AND ambiente = @1 AND serie = @2`,
            [clientId, ambiente, serie],
        ) as { numero: string | number }[];
        if (updated[0]) return String(updated[0].numero);

        const inserted = await manager.query(
            `INSERT INTO nfse_dps_sequences (clientId, ambiente, serie, nextNumber)
             OUTPUT CAST(1 AS bigint) AS numero
             VALUES (@0, @1, @2, 2)`,
            [clientId, ambiente, serie],
        ) as { numero: string | number }[];
        if (!inserted[0]) throw new Error("Could not allocate a DPS number");
        return String(inserted[0].numero);
    });
}

export async function proxyNfseRequest(request: Request, response: Response) {
    try {
        const client = await selectedClient(request);
        const clientCertificateHeaders = await certificateHeaders(request);
        const encodedPfx = clientCertificateHeaders["X-Certificado-Base64"];
        const certificatePassword = clientCertificateHeaders["X-Certificado-Senha"];
        if (!encodedPfx || !certificatePassword) throw new Error("No active certificate configured for this client");
        const query = new URLSearchParams(
            Object.entries(request.query).flatMap(([key, value]) =>
                Array.isArray(value) ? value.map((item) => [key, String(item)]) : [[key, String(value)]],
            ),
        );
        const requestBody = request.method === "GET" ? { ambiente: request.query.ambiente } : request.body ?? {};
        const isEmission = request.method === "POST" && request.path === "/emitir";
        const bodyEnvironment = requestBody && typeof requestBody === "object" ? requestBody.ambiente : undefined;
        const environment = bodyEnvironment === "homologacao" || bodyEnvironment === "producao" ? bodyEnvironment : null;
        let dps: Record<string, unknown> | undefined;
        if (isEmission) {
            if (!environment) throw new Error("ambiente must be homologacao or producao");
            if (!client.municipalRegistration) throw new Error("Client municipal registration is required for NFS-e");
            if (!client.nfseSerie || !client.regimeSimplesNacional || !client.regimeEspecialTributacao) {
                throw new Error("Client NFS-e fiscal profile is incomplete");
            }
            const codigoMunicipio = readAddress(client).codigoMunicipio;
            if (!codigoMunicipio) throw new Error("Client municipality IBGE code is required for NFS-e");
            dps = {
                serie: client.nfseSerie,
                numero: await nextDpsNumber(client.id, environment, client.nfseSerie),
                dataCompetencia: requestBody.dataCompetencia,
            };
        }
        const body = {
            ...requestBody,
            ...(request.body && typeof request.body === "object" ? request.body : {}),
            internalCertificate: { pfxBase64: encodedPfx, password: certificatePassword },
            prestador: {
                ...(request.body?.prestador ?? {}),
                cnpj: client.cnpj,
                inscricaoMunicipal: client.municipalRegistration,
                codigoMunicipio: readAddress(client).codigoMunicipio,
                nome: client.legalName,
                regimeSimplesNacional: client.regimeSimplesNacional,
                regimeEspecialTributacao: client.regimeEspecialTributacao,
            },
            ...(dps ? { dps } : {}),
        };
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (nfseInternalApiKey) headers["X-Internal-Api-Key"] = nfseInternalApiKey;
        const url = `${nfseApiUrl}/api/v1/nfse${request.path}${query.size ? `?${query}` : ""}`;
        const upstream = await fetch(url, {
            method: request.method === "GET" ? "POST" : request.method,
            headers,
            body: JSON.stringify(body),
        });
        const text = await upstream.text();
        const userId = getAuthenticatedUserId(request);
        response.status(upstream.status);
        response.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json");
        response.send(text);

        if (!upstream.ok) return;
        const providerResult = readProviderResult(text);
        if (isEmission && environment) {
            const snapshot = snapshotFromEmissionRequest(requestBody);
            if (!snapshot) return;
            try {
                await recordNfseHistory({
                    userId,
                    clientId: client.id,
                    ambiente: environment,
                    providerId: providerResult.id,
                    status: providerResult.status ?? "recebido",
                    snapshot,
                    responseText: text,
                });
            } catch {
                console.error("Could not persist NFS-e history");
            }
            return;
        }
        if (request.method === "POST" && request.path.startsWith("/status/") && providerResult.status) {
            let providerId = "";
            try {
                providerId = decodeURIComponent(request.path.slice("/status/".length));
            } catch {
                providerId = "";
            }
            if (!providerId) return;
            try {
                await updateNfseHistoryStatus({
                    userId,
                    clientId: client.id,
                    providerId,
                    status: providerResult.status,
                    responseText: text,
                });
            } catch {
                console.error("Could not update NFS-e history status");
            }
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not process NFS-e request";
        const status = /required|not found|invalid|must be|incomplete|certificate/i.test(message) ? 400 : 502;
        response.status(status).json({ message });
    }
}
