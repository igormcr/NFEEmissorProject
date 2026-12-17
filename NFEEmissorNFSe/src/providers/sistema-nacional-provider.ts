import type { Ambiente, CancelarNfseRequest, ClientCertificate, EmitirNfseRequest, NfseProvider, ProviderResponse } from "../types.js";
import { SefinHttpClient } from "../transport/sefin-http-client.js";

type ProviderConfig = {
    statusPathTemplate: string;
};

function requiredEnv(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is not configured`);
    return value;
}

function readConfig(): ProviderConfig {
    return { statusPathTemplate: requiredEnv("NFSE_API_STATUS_PATH_TEMPLATE") };
}

function pathFor(template: string, id: string): string {
    if (!template.includes("{id}")) throw new Error("NFS-e provider path template must contain {id}");
    return template.replace("{id}", encodeURIComponent(id));
}

function extractId(record: Record<string, unknown>): string {
    for (const key of ["chaveAcesso", "id", "codigo", "chave_acesso"]) {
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
    private readonly http = new SefinHttpClient();

    emitir(_request: EmitirNfseRequest, _certificate: ClientCertificate): Promise<ProviderResponse> {
        throw new Error("NFS-e emission is disabled until the current official DPS XML builder and XMLDSig signer are implemented");
    }

    async consultar(id: string, _ambiente: Ambiente, certificate: ClientCertificate): Promise<ProviderResponse> {
        const config = readConfig();
        const response = await this.http.getJson(pathFor(config.statusPathTemplate, id), certificate);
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
