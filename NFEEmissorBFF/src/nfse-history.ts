import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "./auth.js";
import { AppDataSource } from "./data-source.js";
import { Client } from "./entities/Client.js";
import { NfseHistory } from "./entities/NfseHistory.js";

export type NfseHistorySnapshot = {
    tomador: {
        documento?: string;
        razaoSocial: string;
        email?: string;
        codigoMunicipio?: string;
    };
    dataCompetencia: string;
    ibsCbs?: {
        codigoIndicadorOperacao: string;
        indicadorDestinatario: "0" | "1";
        destinatario?: {
            documento: string;
            razaoSocial: string;
            email?: string;
        };
        cst: string;
        codigoClassificacaoTributaria: string;
    };
    servico: {
        codigoMunicipioPrestacao: string;
        codigoTributacaoNacional: string;
        codigoTributacaoMunicipio?: string;
        descricao: string;
        valor: number;
        aliquotaIssPercentual?: number;
        tributacaoIss: "1" | "2" | "3" | "4";
        issRetido: boolean;
    };
    referencia?: string;
};

type HistoryEnvironment = "homologacao" | "producao";

function asRecord(value: unknown): Record<string, unknown> | null {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null;
}

function optionalString(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed || undefined;
}

export function snapshotFromEmissionRequest(value: unknown): NfseHistorySnapshot | null {
    const body = asRecord(value);
    const tomador = asRecord(body?.tomador);
    const servico = asRecord(body?.servico);
    if (!body || !tomador || !servico) return null;

    const razaoSocial = optionalString(tomador.razaoSocial);
    const dataCompetencia = optionalString(body.dataCompetencia);
    const descricao = optionalString(servico.descricao);
    const valor = servico.valor;
    if (!razaoSocial || !dataCompetencia || !descricao || typeof valor !== "number" || !Number.isFinite(valor)) {
        return null;
    }

    const documento = optionalString(tomador.documento)?.replace(/\D/g, "");
    const email = optionalString(tomador.email);
    const codigoMunicipio = optionalString(tomador.codigoMunicipio);
    const codigoMunicipioPrestacao = optionalString(servico.codigoMunicipioPrestacao) ?? "";
    const codigoTributacaoNacional = optionalString(servico.codigoTributacaoNacional) ?? "";
    const codigoTributacaoMunicipio = optionalString(servico.codigoTributacaoMunicipio);
    const aliquotaIssPercentual = servico.aliquotaIssPercentual;
    const ibsCbsValue = asRecord(body.ibsCbs);
    let ibsCbs: NfseHistorySnapshot["ibsCbs"];
    if (ibsCbsValue) {
        const codigoIndicadorOperacao = optionalString(ibsCbsValue.codigoIndicadorOperacao);
        const cst = optionalString(ibsCbsValue.cst);
        const codigoClassificacaoTributaria = optionalString(ibsCbsValue.codigoClassificacaoTributaria);
        const indicadorDestinatario = ibsCbsValue.indicadorDestinatario;
        if (
            codigoIndicadorOperacao &&
            cst &&
            codigoClassificacaoTributaria &&
            (indicadorDestinatario === "0" || indicadorDestinatario === "1")
        ) {
            const destinatarioValue = asRecord(ibsCbsValue.destinatario);
            const documentoDestinatario = optionalString(destinatarioValue?.documento)?.replace(/\D/g, "");
            const razaoSocialDestinatario = optionalString(destinatarioValue?.razaoSocial);
            const emailDestinatario = optionalString(destinatarioValue?.email);
            ibsCbs = {
                codigoIndicadorOperacao,
                indicadorDestinatario,
                ...(indicadorDestinatario === "1" && documentoDestinatario && razaoSocialDestinatario
                    ? {
                        destinatario: {
                            documento: documentoDestinatario,
                            razaoSocial: razaoSocialDestinatario,
                            ...(emailDestinatario ? { email: emailDestinatario } : {}),
                        },
                    }
                    : {}),
                cst,
                codigoClassificacaoTributaria,
            };
        }
    }
    const tributacaoIss = servico.tributacaoIss === "2"
        || servico.tributacaoIss === "3"
        || servico.tributacaoIss === "4"
        ? servico.tributacaoIss
        : "1";
    const referencia = optionalString(body.referencia);

    return {
        tomador: {
            ...(documento ? { documento } : {}),
            razaoSocial,
            ...(email ? { email } : {}),
            ...(codigoMunicipio ? { codigoMunicipio } : {}),
        },
        dataCompetencia,
        ...(ibsCbs ? { ibsCbs } : {}),
        servico: {
            codigoMunicipioPrestacao,
            codigoTributacaoNacional,
            ...(codigoTributacaoMunicipio ? { codigoTributacaoMunicipio } : {}),
            descricao,
            valor,
            ...(typeof aliquotaIssPercentual === "number" && Number.isFinite(aliquotaIssPercentual)
                ? { aliquotaIssPercentual }
                : {}),
            tributacaoIss,
            issRetido: servico.issRetido === true,
        },
        ...(referencia ? { referencia } : {}),
    };
}

export async function recordNfseHistory(input: {
    userId: string;
    clientId: string;
    ambiente: HistoryEnvironment;
    providerId: string | null;
    status: string;
    snapshot: NfseHistorySnapshot;
    responseText: string;
}): Promise<void> {
    const repository = AppDataSource.getRepository(NfseHistory);
    await repository.save(repository.create({
        id: randomUUID(),
        userId: input.userId,
        clientId: input.clientId,
        ambiente: input.ambiente,
        providerId: input.providerId,
        status: input.status,
        dataCompetencia: input.snapshot.dataCompetencia,
        referencia: input.snapshot.referencia ?? null,
        requestJson: JSON.stringify(input.snapshot),
        responseJson: input.responseText,
    }));
}

export async function updateNfseHistoryStatus(input: {
    userId: string;
    clientId: string;
    providerId: string;
    status: string;
    responseText: string;
}): Promise<void> {
    if (!input.providerId || !input.status) return;
    await AppDataSource.getRepository(NfseHistory).update(
        { userId: input.userId, clientId: input.clientId, providerId: input.providerId },
        { status: input.status, responseJson: input.responseText },
    );
}

function readSnapshot(requestJson: string): NfseHistorySnapshot | null {
    try {
        const parsed: unknown = JSON.parse(requestJson);
        return asRecord(parsed) ? parsed as NfseHistorySnapshot : null;
    } catch {
        return null;
    }
}

function publicHistory(entry: NfseHistory) {
    const snapshot = readSnapshot(entry.requestJson);
    if (!snapshot) return null;
    return {
        id: entry.id,
        clientId: entry.clientId,
        ambiente: entry.ambiente,
        providerId: entry.providerId,
        status: entry.status,
        dataCompetencia: entry.dataCompetencia,
        referencia: entry.referencia,
        tomador: snapshot.tomador,
        servico: snapshot.servico,
        createdAt: entry.createdAt,
    };
}

function isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function listNfseHistory(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const queryClientId = typeof request.query.clientId === "string" ? request.query.clientId.trim() : undefined;
        const clientId = request.header("X-Client-Id")?.trim() || queryClientId;
        if (clientId) {
            if (!isUuid(clientId)) {
                response.status(400).json({ message: "Invalid client id" });
                return;
            }
            const client = await AppDataSource.getRepository(Client).findOne({ where: { id: clientId, userId } });
            if (!client) {
                response.status(404).json({ message: "Client not found" });
                return;
            }
        }

        const requestedLimit = typeof request.query.limit === "string" ? Number(request.query.limit) : 10;
        const take = Number.isInteger(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 50) : 10;
        const entries = await AppDataSource.getRepository(NfseHistory).find({
            where: { userId, ...(clientId ? { clientId } : {}) },
            order: { createdAt: "DESC" },
            take,
        });
        response.json(
            entries
                .map(publicHistory)
                .filter((item): item is NonNullable<ReturnType<typeof publicHistory>> => item !== null),
        );
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not list NFS-e history";
        response.status(500).json({ message });
    }
}
