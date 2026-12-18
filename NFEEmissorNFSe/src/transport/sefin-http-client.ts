import { gzipSync } from "node:zlib";
import https from "node:https";
import { readCertificateMaterial } from "../certificate-material.js";
import type { Ambiente, ClientCertificate } from "../types.js";

type JsonResponse = {
    statusCode: number;
    body: unknown;
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

function readConfig(ambiente: Ambiente) {
    const baseUrlEnv = ambiente === "homologacao" ? "NFSE_API_HOMOLOGACAO_BASE_URL" : "NFSE_API_PRODUCAO_BASE_URL";
    const baseUrl = process.env[baseUrlEnv]?.trim().replace(/\/+$/, "");
    if (!baseUrl) throw new Error(`${baseUrlEnv} is not configured`);
    const url = new URL(baseUrl);
    if (url.protocol !== "https:") throw new Error("NFS-e SEFIN endpoint must use HTTPS");

    const timeoutMs = Number(process.env.NFSE_API_TIMEOUT_MS ?? "30000");
    if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
        throw new Error("NFSE_API_TIMEOUT_MS must be a positive integer");
    }

    return { baseUrl, timeoutMs };
}

export function gzipBase64(xml: string): string {
    return gzipSync(Buffer.from(xml, "utf8")).toString("base64");
}

/**
 * Validates the HTTP status before parsing the body, so HTML error pages
 * (for example IIS 403 responses) are reported as upstream HTTP errors
 * instead of "invalid JSON" or a client error.
 */
export function parseProviderResponse(statusCode: number, text: string): unknown {
    if (statusCode < 200 || statusCode >= 300) {
        throw new Error(`NFS-e provider returned HTTP ${statusCode}`);
    }
    if (!text) return null;
    try {
        return JSON.parse(text);
    } catch {
        throw new Error("NFS-e provider returned invalid JSON");
    }
}

export class SefinHttpClient {
    async getJson(path: string, certificate: ClientCertificate, ambiente: Ambiente): Promise<JsonResponse> {
        return this.request(path, "GET", undefined, certificate, ambiente);
    }

    async postSignedDps(path: string, signedDpsXml: string, certificate: ClientCertificate, ambiente: Ambiente): Promise<JsonResponse> {
        return this.request(path, "POST", { dpsXmlGZipB64: gzipBase64(signedDpsXml) }, certificate, ambiente);
    }

    async postJson(path: string, body: unknown, certificate: ClientCertificate, ambiente: Ambiente): Promise<JsonResponse> {
        return this.request(path, "POST", body, certificate, ambiente);
    }

    private async request(
        path: string,
        method: "GET" | "POST",
        body: unknown,
        certificate: ClientCertificate,
        ambiente: Ambiente,
    ): Promise<JsonResponse> {
        const { baseUrl, timeoutMs } = readConfig(ambiente);
        const url = new URL(`${baseUrl}/${path.replace(/^\/+/, "")}`);
        if (url.protocol !== "https:" || url.origin !== new URL(baseUrl).origin) {
            throw new Error("NFS-e request path must remain on the configured HTTPS host");
        }

        // Use PEM material extracted by node-forge instead of the raw PFX so
        // certificates using legacy PFX encryption still work under OpenSSL 3.
        const material = readCertificateMaterial(certificate);
        const agent = new https.Agent({
            key: material.privateKeyPem,
            cert: material.certificateChainPem,
            rejectUnauthorized: true,
            keepAlive: false,
        });
        const serializedBody = body === undefined ? undefined : Buffer.from(JSON.stringify(body), "utf8");

        try {
            return await new Promise<JsonResponse>((resolve, reject) => {
                const request = https.request(url, {
                    method,
                    agent,
                    headers: {
                        Accept: "application/json",
                        ...(serializedBody
                            ? {
                                "Content-Type": "application/json",
                                "Content-Length": String(serializedBody.length),
                            }
                            : {}),
                    },
                }, (response) => {
                    const chunks: Buffer[] = [];
                    let totalBytes = 0;
                    response.on("data", (chunk: Buffer | string) => {
                        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                        totalBytes += bytes.length;
                        if (totalBytes > MAX_RESPONSE_BYTES) {
                            response.destroy(new Error("NFS-e provider response exceeded the size limit"));
                            return;
                        }
                        chunks.push(bytes);
                    });
                    response.on("error", reject);
                    response.on("end", () => {
                        const statusCode = response.statusCode ?? 502;
                        try {
                            const parsed = parseProviderResponse(statusCode, Buffer.concat(chunks).toString("utf8"));
                            resolve({ statusCode, body: parsed });
                        } catch (error) {
                            reject(error);
                        }
                    });
                });

                request.setTimeout(timeoutMs, () => request.destroy(new Error("NFS-e provider request timed out")));
                request.on("error", reject);
                if (serializedBody) request.write(serializedBody);
                request.end();
            });
        } finally {
            agent.destroy();
        }
    }
}
