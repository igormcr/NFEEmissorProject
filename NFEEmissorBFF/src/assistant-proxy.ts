import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "./auth.js";

const assistantApiUrl = process.env.ASSISTANT_API_URL ?? "http://localhost:3020";
const assistantInternalApiKey = process.env.ASSISTANT_INTERNAL_API_KEY?.trim();

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

const SENSITIVE_KEY_RE = /(cpf|cnpj|nome|name|razao|fantasia|email|telefone|phone|endereco|address|logradouro|cep|bairro|numero|complemento|senha|password|certificado|certificate|pfx|privatekey|chave)/i;
const CPF_RE = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
const CNPJ_RE = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function maskString(value: string): string {
    return value.replace(CNPJ_RE, "[CNPJ_REMOVIDO]").replace(CPF_RE, "[CPF_REMOVIDO]").replace(EMAIL_RE, "[EMAIL_REMOVIDO]");
}

function maskPayload(value: unknown, keyHint?: string): JsonValue {
    if (keyHint && SENSITIVE_KEY_RE.test(keyHint)) return "[REMOVIDO]";
    if (typeof value === "string") return maskString(value);
    if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
    if (Array.isArray(value)) return value.map((item) => maskPayload(item));
    if (typeof value === "object") {
        const out: { [key: string]: JsonValue } = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            out[k] = maskPayload(v, k);
        }
        return out;
    }
    return null;
}

function buildTargetUrl(request: Request): string {
    const query = new URLSearchParams(
        Object.entries(request.query).flatMap(([key, value]) =>
            Array.isArray(value) ? value.map((item) => [key, String(item)]) : [[key, String(value)]],
        ),
    );
    // Mounted at /api/v1/assistente, so request.path is /chat, /explicar-rejeicao, /analisar-xml
    return `${assistantApiUrl}${request.path}${query.size ? `?${query}` : ""}`;
}

async function pipeStream(upstream: globalThis.Response, response: Response): Promise<void> {
    response.status(upstream.status);
    response.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json");
    const cacheControl = upstream.headers.get("cache-control");
    if (cacheControl) response.setHeader("Cache-Control", cacheControl);

    if (!upstream.body) {
        response.end();
        return;
    }

    const reader = upstream.body.getReader();
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            response.write(Buffer.from(value));
        }
    } finally {
        response.end();
    }
}

export async function proxyAssistantRequest(request: Request, response: Response): Promise<void> {
    try {
        // Ensure request is authenticated (middleware also enforces this).
        getAuthenticatedUserId(request);

        const url = buildTargetUrl(request);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (assistantInternalApiKey) headers["X-Internal-Api-Key"] = assistantInternalApiKey;

        const method = request.method.toUpperCase();
        const hasBody = !["GET", "HEAD"].includes(method);
        // Never forward certificate headers. Mask payload before forwarding (defense-in-depth; assistant masks too).
        const maskedBody = hasBody && request.body && typeof request.body === "object" ? maskPayload(request.body) : undefined;

        const upstream = await fetch(url, {
            method,
            headers,
            body: maskedBody === undefined ? undefined : JSON.stringify(maskedBody),
        });

        const contentType = upstream.headers.get("content-type") ?? "";
        if (contentType.includes("text/event-stream")) {
            await pipeStream(upstream, response);
            return;
        }

        const text = await upstream.text();
        response.status(upstream.status);
        response.setHeader("Content-Type", contentType || "application/json");
        response.send(text);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not process assistant request";
        const status = message.includes("Authentication") ? 401 : 502;
        response.status(status).json({ message });
    }
}
