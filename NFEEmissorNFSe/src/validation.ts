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
    const dps = value.dps;
    if (!isRecord(dps)) throw new Error("dps is required");
    const valor = servico.valor;
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
        throw new Error("servico.valor must be a positive number");
    }
    const aliquota = servico.aliquotaIssPercentual;
    if (aliquota !== undefined && (typeof aliquota !== "number" || !Number.isFinite(aliquota) || aliquota < 0 || aliquota > 100)) {
        throw new Error("servico.aliquotaIssPercentual must be between 0 and 100");
    }
    if (typeof servico.issRetido !== "boolean") throw new Error("servico.issRetido is required");
    if (servico.tributacaoIss !== "1" && servico.tributacaoIss !== "2" && servico.tributacaoIss !== "3" && servico.tributacaoIss !== "4") {
        throw new Error("servico.tributacaoIss must be 1, 2, 3 or 4");
    }
    const numero = requiredString(dps.numero, "dps.numero");
    if (!/^\d{1,15}$/.test(numero) || BigInt(numero) <= 0n) throw new Error("dps.numero must be a positive 1 to 15 digit integer");
    const serie = requiredString(dps.serie, "dps.serie");
    if (!/^\d{1,5}$/.test(serie)) throw new Error("dps.serie must contain 1 to 5 digits");
    const dataCompetencia = requiredString(dps.dataCompetencia, "dps.dataCompetencia");
    const parsedCompetencia = new Date(`${dataCompetencia}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataCompetencia) || Number.isNaN(parsedCompetencia.getTime()) || parsedCompetencia.toISOString().slice(0, 10) !== dataCompetencia) {
        throw new Error("dps.dataCompetencia must be a valid date in YYYY-MM-DD format");
    }
    const cnpj = requiredString(prestador.cnpj, "prestador.cnpj").replace(/\D/g, "");
    if (!/^\d{14}$/.test(cnpj)) throw new Error("prestador.cnpj must contain 14 digits");
    const codigoMunicipio = requiredString(prestador.codigoMunicipio, "prestador.codigoMunicipio");
    if (!/^\d{7}$/.test(codigoMunicipio)) throw new Error("prestador.codigoMunicipio must contain 7 IBGE digits");
    const codigoMunicipioPrestacao = requiredString(servico.codigoMunicipioPrestacao, "servico.codigoMunicipioPrestacao");
    if (!/^\d{7}$/.test(codigoMunicipioPrestacao)) throw new Error("servico.codigoMunicipioPrestacao must contain 7 IBGE digits");
    const codigoTributacaoNacional = requiredString(servico.codigoTributacaoNacional, "servico.codigoTributacaoNacional");
    if (!/^\d{6}$/.test(codigoTributacaoNacional)) throw new Error("servico.codigoTributacaoNacional must contain 6 digits");
    const regimeSimplesNacional = prestador.regimeSimplesNacional;
    if (regimeSimplesNacional !== "1" && regimeSimplesNacional !== "2" && regimeSimplesNacional !== "3") {
        throw new Error("prestador.regimeSimplesNacional has an invalid value");
    }
    const regimeEspecialTributacao = prestador.regimeEspecialTributacao;
    if (regimeEspecialTributacao !== "0" && regimeEspecialTributacao !== "1" && regimeEspecialTributacao !== "2" &&
        regimeEspecialTributacao !== "3" && regimeEspecialTributacao !== "4" && regimeEspecialTributacao !== "5" &&
        regimeEspecialTributacao !== "6" && regimeEspecialTributacao !== "9") {
        throw new Error("prestador.regimeEspecialTributacao has an invalid value");
    }
    const documento = typeof tomador.documento === "string" ? tomador.documento.replace(/\D/g, "") : undefined;
    if (documento && !/^\d{11}$|^\d{14}$/.test(documento)) throw new Error("tomador.documento must contain 11 or 14 digits");

    return {
        ambiente: value.ambiente,
        prestador: {
            cnpj,
            inscricaoMunicipal: requiredString(prestador.inscricaoMunicipal, "prestador.inscricaoMunicipal"),
            codigoMunicipio,
            nome: requiredString(prestador.nome, "prestador.nome"),
            regimeSimplesNacional,
            regimeEspecialTributacao,
        },
        tomador: {
            documento,
            razaoSocial: requiredString(tomador.razaoSocial, "tomador.razaoSocial"),
            email: typeof tomador.email === "string" ? tomador.email.trim() || undefined : undefined,
            codigoMunicipio: typeof tomador.codigoMunicipio === "string" ? tomador.codigoMunicipio.trim() || undefined : undefined,
        },
        servico: {
            codigoMunicipioPrestacao,
            codigoTributacaoNacional,
            codigoTributacaoMunicipio: typeof servico.codigoTributacaoMunicipio === "string" ? servico.codigoTributacaoMunicipio.trim() || undefined : undefined,
            descricao: requiredString(servico.descricao, "servico.descricao"),
            valor,
            aliquotaIssPercentual: typeof aliquota === "number" ? aliquota : undefined,
            tributacaoIss: servico.tributacaoIss,
            issRetido: servico.issRetido,
        },
        dps: { serie, numero, dataCompetencia },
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
