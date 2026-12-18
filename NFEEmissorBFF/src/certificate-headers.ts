import type { Request } from "express";
import { AppDataSource } from "./data-source.js";
import { decryptSecret } from "./certificate-crypto.js";
import { Certificate } from "./entities/Certificate.js";
import { Client } from "./entities/Client.js";
import { getAuthenticatedUserId } from "./auth.js";

export async function certificateHeaders(request: Request): Promise<Record<string, string>> {
    const userId = getAuthenticatedUserId(request);

    const clientId = request.header("X-Client-Id")?.trim();
    if (!clientId) {
        throw new Error("X-Client-Id is required to select the client");
    }
    const client = await AppDataSource.getRepository(Client).findOne({ where: { id: clientId, userId } });
    if (!client) {
        throw new Error("Client not found");
    }
    const certificateRepository = AppDataSource.getRepository(Certificate);
    const certificate = client.certificateId
        ? await certificateRepository.findOne({
            where: { id: client.certificateId, userId, clientId, status: "active" },
        })
        : await certificateRepository.findOne({
            where: { userId, clientId, status: "active" },
            order: { createdAt: "DESC" },
        });
    if (!certificate || certificate.expiresAt <= new Date()) {
        throw new Error("No active certificate configured for this user");
    }

    const pfx = decryptSecret(certificate.encryptedCertificate);
    const password = decryptSecret(certificate.encryptedPassword).toString("utf8");
    return {
        "X-Certificado-Base64": pfx.toString("base64"),
        "X-Certificado-Senha": password,
    };
}
