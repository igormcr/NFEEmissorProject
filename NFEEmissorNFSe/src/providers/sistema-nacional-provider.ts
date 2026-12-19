import type { Ambiente, CancelarNfseRequest, ClientCertificate, EmitirNfseRequest, NfseProvider, ProviderResponse } from "../types.js";
import { SefinHttpClient } from "../transport/sefin-http-client.js";
import { buildDpsXml } from "../dps/dps-builder.js";
import { signDpsXml } from "../dps/xml-dsig.js";

type ProviderConfig = {
    emitPath: string;
    statusPathTemplate: string;
};

function requiredEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is not configured`);
    return value;
}

function readConfig(ambiente: Ambiente): ProviderConfig {
    const prefix = ambiente === "homologacao" ? "NFSE_API_HOMOLOGACAO" : "NFSE_API_PRODUCAO";
    return {
        emitPath: requiredEnv(`${prefix}_EMIT_PATH`),
        statusPathTemplate: requiredEnv(`${prefix}_STATUS_PATH_TEMPLATE`),
    };
}

function pathFor(template: string, id: string): string {
    if (!template.includes("{id}")) throw new Error("NFS-e provider path template must contain {id}");
    return template.replace("{id}", encodeURIComponent(id));
}

function extractId(record: Record<string, unknown>): string {
    for (const key of ["chaveAcesso", "chNFSe", "id", "codigo", "chave_acesso"]) {
        const value = record[key];
        if (typeof value === "string" && value.length > 0) return value;
    }
    return "";
}

function extractStatus(record: Record<string, unknown>): string {
    for (const key of ["status", "cStat", "situacao"]) {
        const value = record[key];
        if (typeof value === "string" && value.length > 0) return value;
    }
    return "recebido";
}

export class SistemaNacionalProvider implements NfseProvider {
    constructor(private readonly http: Pick<SefinHttpClient, "postSignedDps" | "getJson"> = new SefinHttpClient()) {}

    async emitir(request: EmitirNfseRequest, certificate: ClientCertificate): Promise<ProviderResponse> {
        const config = readConfig(request.ambiente);
        const xml = buildDpsXml({
            ambiente: request.ambiente,
            codigoMunicipioEmissor: request.prestador.codigoMunicipio,
            cnpjPrestador: request.prestador.cnpj,
            inscricaoMunicipal: request.prestador.inscricaoMunicipal,
            nomePrestador: request.prestador.nome,
            serie: request.dps.serie,
            numero: BigInt(request.dps.numero),
            dataCompetencia: request.dps.dataCompetencia,
            regimeSimplesNacional: request.prestador.regimeSimplesNacional,
            regimeEspecialTributacao: request.prestador.regimeEspecialTributacao,
            ...(request.tomador.documento
                ? {
                    tomador: {
                        documento: request.tomador.documento,
                        nome: request.tomador.razaoSocial,
                        email: request.tomador.email,
                    },
                }
                : {}),
            servico: {
                codigoMunicipioPrestacao: request.servico.codigoMunicipioPrestacao,
                codigoTributacaoNacional: request.servico.codigoTributacaoNacional,
                codigoTributacaoMunicipio: request.servico.codigoTributacaoMunicipio,
                descricao: request.servico.descricao,
            },
            valorServico: request.servico.valor,
            tributacaoIss: request.servico.tributacaoIss,
            retencaoIss: request.servico.issRetido ? "2" : "1",
            aliquotaIssPercentual: request.servico.aliquotaIssPercentual,
            ibsCbs: request.ibsCbs,
        });
        const signedXml = signDpsXml(xml, certificate);
        const response = await this.http.postSignedDps(config.emitPath, signedXml, certificate, request.ambiente);
        if (!response.body || typeof response.body !== "object" || Array.isArray(response.body)) {
            throw new Error("NFS-e provider returned an invalid emission response");
        }
        const raw = response.body as Record<string, unknown>;
        const id = extractId(raw);
        if (!id) throw new Error("NFS-e provider response did not contain an NFS-e access key");
        return { id, status: extractStatus(raw), raw };
    }

    async consultar(id: string, ambiente: Ambiente, certificate: ClientCertificate): Promise<ProviderResponse> {
        const config = readConfig(ambiente);
        const response = await this.http.getJson(pathFor(config.statusPathTemplate, id), certificate, ambiente);
        if (!response.body || typeof response.body !== "object") {
            throw new Error("NFS-e provider returned an invalid response");
        }
        const raw = response.body as Record<string, unknown>;
        return { id: extractId(raw) || id, status: extractStatus(raw), raw };
    }

    cancelar(_request: CancelarNfseRequest, _certificate: ClientCertificate): Promise<ProviderResponse> {
        throw new Error("NFS-e cancellation is disabled until the current official signed event XML format is implemented");
    }
}
