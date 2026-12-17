import type { Request, Response } from "express";
import { AppDataSource } from "./data-source.js";
import { certificateHeaders } from "./nfe-proxy.js";
import { Client } from "./entities/Client.js";
import { getAuthenticatedUserId } from "./auth.js";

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
        const body = {
            ...requestBody,
            ...(request.body && typeof request.body === "object" ? request.body : {}),
            internalCertificate: { pfxBase64: encodedPfx, password: certificatePassword },
            prestador: {
                ...(request.body?.prestador ?? {}),
                cnpj: client.cnpj,
                inscricaoMunicipal: client.municipalRegistration,
                codigoMunicipio: readAddress(client).codigoMunicipio,
            },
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
        response.status(upstream.status);
        response.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json");
        response.send(text);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not process NFS-e request";
        const status = message.includes("required") || message.includes("not found") || message.includes("invalid") ? 400 : 502;
        response.status(status).json({ message });
    }
}
