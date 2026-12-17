import "dotenv/config";
import type { Request } from "express";
import express from "express";
import { parseCancelarRequest, parseEmitirRequest } from "./validation.js";
import { SistemaNacionalProvider } from "./providers/sistema-nacional-provider.js";

const app = express();
const provider = new SistemaNacionalProvider();
const internalApiKey = process.env.NFSE_INTERNAL_API_KEY?.trim();

if (process.env.NODE_ENV === "production" && !internalApiKey) {
    throw new Error("NFSE_INTERNAL_API_KEY must be configured in production");
}

app.use(express.json({ limit: "15mb" }));

app.get("/health", (_request, response) => {
    response.json({ service: "NFEEmissorNFSe", status: "ok", provider: "sistema-nacional" });
});

app.use("/api/v1/nfse", (request, response, next) => {
    if (internalApiKey && request.header("X-Internal-Api-Key") !== internalApiKey) {
        response.status(401).json({ message: "Internal API key required" });
        return;
    }
    next();
});

function certificateFromBody(request: Request) {
    const body = request.body as { internalCertificate?: { pfxBase64?: unknown; password?: unknown } } | undefined;
    const encodedPfx = body?.internalCertificate?.pfxBase64;
    const password = body?.internalCertificate?.password;
    if (typeof encodedPfx !== "string" || typeof password !== "string" || !password || !/^[A-Za-z0-9+/]+={0,2}$/.test(encodedPfx)) {
        throw new Error("An active client certificate is required");
    }
    const pfx = Buffer.from(encodedPfx, "base64");
    if (pfx.length === 0 || pfx.toString("base64") !== encodedPfx) {
        throw new Error("Client certificate is invalid");
    }
    return { pfx, password };
}

app.post("/api/v1/nfse/emitir", async (request, response) => {
    try {
        response.status(202).json(await provider.emitir(parseEmitirRequest(request.body), certificateFromBody(request)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not emit NFS-e";
        const status = message.includes("disabled until") ? 501 : message.includes("required") || message.includes("must be") ? 400 : 502;
        response.status(status).json({ message });
    }
});

app.post("/api/v1/nfse/status/:id", async (request, response) => {
    try {
        const id = typeof request.params.id === "string" ? request.params.id.trim() : "";
        const ambiente = request.body?.ambiente === "producao" ? "producao" : request.body?.ambiente === "homologacao" ? "homologacao" : null;
        if (!id || !ambiente) throw new Error("id and ambiente are required");
        response.json(await provider.consultar(id, ambiente, certificateFromBody(request)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not query NFS-e";
        response.status(message.includes("required") ? 400 : 502).json({ message });
    }
});

app.post("/api/v1/nfse/cancelar", async (request, response) => {
    try {
        response.json(await provider.cancelar(parseCancelarRequest(request.body), certificateFromBody(request)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not cancel NFS-e";
        const status = message.includes("disabled until") ? 501 : message.includes("required") || message.includes("must be") ? 400 : 502;
        response.status(status).json({ message });
    }
});

const port = Number(process.env.PORT ?? "3010");
if (!Number.isInteger(port) || port <= 0) throw new Error("PORT must be a positive integer");
app.listen(port, () => console.log(`NFEEmissorNFSe running on http://localhost:${port}`));
