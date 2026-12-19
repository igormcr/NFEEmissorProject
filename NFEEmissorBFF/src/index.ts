import express from "express";
import { AppDataSource } from "./data-source.js";
import {
    certificateUpload,
    certificateInspectionUpload,
    createCertificate,
    inspectCertificateCnpj,
    deleteCertificate,
    associateCertificateClient,
    listCertificates,
} from "./certificate-routes.js";
import { proxyNfseRequest } from "./nfse-proxy.js";
import { proxyAssistantRequest } from "./assistant-proxy.js";
import { createClient, deleteClient, listClients, updateClient } from "./client-routes.js";
import { listNfseHistory } from "./nfse-history.js";
import { authenticateRequest } from "./auth.js";
import { currentUser, login, register } from "./auth-routes.js";

const app = express();
const allowedOrigins = new Set(
    [
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        ...(process.env.CORS_ORIGINS ?? "").split(","),
    ]
        .map((origin) => origin.trim())
        .filter(Boolean),
);

app.use((request, response, next) => {
    const origin = request.header("Origin");
    response.header("Vary", "Origin");
    if (origin && allowedOrigins.has(origin)) {
        response.header("Access-Control-Allow-Origin", origin);
        response.header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Client-Id");
        response.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    }

    if (request.method === "OPTIONS") {
        response.sendStatus(204);
        return;
    }

    next();
});
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
    res.json({ service: "NFEEmissorBFF", status: "ok" });
});

app.post("/api/v1/auth/register", register);
app.post("/api/v1/auth/login", login);
app.get("/api/v1/auth/me", authenticateRequest, currentUser);

app.use("/api/v1", authenticateRequest);
app.post("/api/v1/certificados/consultar-cnpj", certificateInspectionUpload, inspectCertificateCnpj);
app.post("/api/v1/certificados", certificateUpload, createCertificate);
app.get("/api/v1/certificados", listCertificates);
app.delete("/api/v1/certificados/:id", deleteCertificate);
app.patch("/api/v1/certificados/:id/cliente", associateCertificateClient);
app.get("/api/v1/clientes", listClients);
app.post("/api/v1/clientes", createClient);
app.put("/api/v1/clientes/:id", updateClient);
app.delete("/api/v1/clientes/:id", deleteClient);
app.get("/api/v1/nfse/historico", listNfseHistory);
app.use("/api/v1/nfse", proxyNfseRequest);
app.use("/api/v1/assistente", proxyAssistantRequest);

try {
    await AppDataSource.initialize();
    const port = Number(process.env.PORT ?? 3000);
    app.listen(port, () => console.log(`Running on http://localhost:${port}`));
} catch (error) {
    console.error("Could not initialize the BFF", error);
    process.exitCode = 1;
}