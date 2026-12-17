import type { CancelarNfseRequest, EmitirNfseRequest } from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
    if (typeof value !== "string" || !value.trim()) {
        throw new Error(`${field} is required`);
    }
    return value.trim();
}

export function parseEmitirRequest(value: unknown): EmitirNfseRequest {
    if (!isRecord(value)) throw new Error("Request body must be an object");
    const prestador = value.prestador;
    const tomador = value.tomador;
    const servico = value.servico;
    if (!isRecord(prestador) || !isRecord(tomador) || !isRecord(servico)) {
        throw new Error("prestador, tomador and servico are required");
    }
    if (value.ambiente !== "homologacao" && value.ambiente !== "producao") {
        throw new Error("ambiente must be homologacao or producao");
    }
    const valor = servico.valor;
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
        throw new Error("servico.valor must be a positive number");
    }

    return {
        ambiente: value.ambiente,
        prestador: {
            cnpj: requiredString(prestador.cnpj, "prestador.cnpj").replace(/\D/g, ""),
            inscricaoMunicipal: requiredString(prestador.inscricaoMunicipal, "prestador.inscricaoMunicipal"),
            codigoMunicipio: requiredString(prestador.codigoMunicipio, "prestador.codigoMunicipio"),
        },
        tomador: {
            documento: typeof tomador.documento === "string" ? tomador.documento.replace(/\D/g, "") : undefined,
            razaoSocial: requiredString(tomador.razaoSocial, "tomador.razaoSocial"),
            email: typeof tomador.email === "string" ? tomador.email.trim() || undefined : undefined,
            codigoMunicipio: typeof tomador.codigoMunicipio === "string" ? tomador.codigoMunicipio.trim() || undefined : undefined,
        },
        servico: {
            codigoTributacaoMunicipio: typeof servico.codigoTributacaoMunicipio === "string" ? servico.codigoTributacaoMunicipio.trim() || undefined : undefined,
            itemListaServico: typeof servico.itemListaServico === "string" ? servico.itemListaServico.trim() || undefined : undefined,
            descricao: requiredString(servico.descricao, "servico.descricao"),
            valor,
            aliquotaIss: typeof servico.aliquotaIss === "number" ? servico.aliquotaIss : undefined,
            issRetido: typeof servico.issRetido === "boolean" ? servico.issRetido : undefined,
        },
        referencia: typeof value.referencia === "string" ? value.referencia.trim() || undefined : undefined,
    };
}

export function parseCancelarRequest(value: unknown): CancelarNfseRequest {
    if (!isRecord(value)) throw new Error("Request body must be an object");
    if (value.ambiente !== "homologacao" && value.ambiente !== "producao") {
        throw new Error("ambiente must be homologacao or producao");
    }
    return {
        ambiente: value.ambiente,
        identificador: requiredString(value.identificador, "identificador"),
        justificativa: requiredString(value.justificativa, "justificativa"),
    };
}
