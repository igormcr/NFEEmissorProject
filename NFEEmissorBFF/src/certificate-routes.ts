import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import multer from "multer";
import { AppDataSource } from "./data-source.js";
import { encryptSecret } from "./certificate-crypto.js";
import { getPfxParseDiagnostic, parsePfx } from "./certificate-service.js";
import { Certificate } from "./entities/Certificate.js";
import { Client } from "./entities/Client.js";
import { getAuthenticatedUserId } from "./auth.js";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

function publicCertificate(certificate: Certificate, client?: Client | null) {
    return {
        id: certificate.id,
        subject: certificate.subject,
        cnpj: certificate.cnpj,
        issuer: certificate.issuer,
        serialNumber: certificate.serialNumber,
        clientId: certificate.clientId,
        clientName: client?.legalName ?? null,
        clientCnpj: client?.cnpj ?? null,
        validFrom: certificate.validFrom,
        expiresAt: certificate.expiresAt,
        status: certificate.status,
    };
}

function logCertificateFailure(operation: string, status: number, error: unknown, password: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const diagnostic = getPfxParseDiagnostic(error, typeof password === "string" ? password : "");
    console.error(JSON.stringify({
        event: "certificate_operation_failed",
        operation,
        status,
        message,
        ...(diagnostic ? { parseStage: diagnostic.stage, parseReason: diagnostic.reason } : {}),
    }));
}

export const certificateUpload = upload.single("file");
export const certificateInspectionUpload = upload.single("file");

export async function inspectCertificateCnpj(request: Request, response: Response) {
    try {
        const password = request.body?.password;
        const file = request.file;
        if (!file || typeof password !== "string" || !password) {
            response.status(400).json({ message: "A PFX file and its password are required" });
            return;
        }

        const metadata = parsePfx(file.buffer, password);
        const cnpj = metadata.cnpj?.replace(/\D/g, "");
        if (!cnpj || cnpj.length !== 14) {
            response.status(400).json({ message: "Certificate CNPJ not found in PFX" });
            return;
        }
        response.json({ cnpj });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not inspect certificate";
        const status = /required|Invalid|not found/i.test(message) ? 400 : 500;
        const password = request.body?.password;
        const diagnostic = getPfxParseDiagnostic(error, typeof password === "string" ? password : "");
        logCertificateFailure("inspect", status, error, password);
        response.status(status).json({
            message,
            ...(diagnostic && process.env.NODE_ENV !== "production" ? { diagnostic } : {}),
        });
    }
}

export async function createCertificate(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const clientId = request.header("X-Client-Id")?.trim();
        const password = request.body.password;
        const file = request.file;

        if (!clientId) {
            response.status(400).json({ message: "X-Client-Id is required to associate the certificate with a client" });
            return;
        }
        if (!file || !password || typeof password !== "string") {
            response.status(400).json({ message: "A PFX file and its password are required" });
            return;
        }

        const metadata = parsePfx(file.buffer, password);
        const client = await AppDataSource.getRepository(Client).findOne({ where: { id: clientId, userId } });
        if (!client) {
            response.status(400).json({ message: "Client not found" });
            return;
        }
        const certificateCnpj = metadata.cnpj?.replace(/\D/g, "");
        const clientCnpj = client.cnpj.replace(/\D/g, "");
        if (certificateCnpj && clientCnpj && certificateCnpj !== clientCnpj) {
            response.status(400).json({ message: "Certificate CNPJ does not match emitter CNPJ" });
            return;
        }

        const certificate = AppDataSource.getRepository(Certificate).create({
            id: randomUUID(),
            userId,
            ...metadata,
            status: metadata.expiresAt <= new Date() ? "expired" : "active",
            encryptedCertificate: encryptSecret(file.buffer),
            encryptedPassword: encryptSecret(password),
            encryptionKeyVersion: 1,
        });
        certificate.clientId = client.id;
        const saved = await AppDataSource.getRepository(Certificate).save(certificate);
        if (saved.clientId) {
            await AppDataSource.getRepository(Client).update(
                { id: saved.clientId, userId },
                { certificateId: saved.id },
            );
        }

        response.status(201).json(publicCertificate(saved, client));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not save certificate";
        const status = message.includes("required") || message.includes("Invalid") ? 400 : 500;
        const password = request.body?.password;
        const diagnostic = getPfxParseDiagnostic(error, typeof password === "string" ? password : "");
        logCertificateFailure("upload", status, error, password);
        response.status(status).json({
            message,
            ...(diagnostic && process.env.NODE_ENV !== "production" ? { diagnostic } : {}),
        });
    }
}

export async function listCertificates(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const certificates = await AppDataSource.getRepository(Certificate).find({
            where: { userId },
            order: { createdAt: "DESC" },
        });
        const clients = await AppDataSource.getRepository(Client).find({ where: { userId } });
        const clientsById = new Map(clients.map((client) => [client.id, client]));
        response.json(certificates.map((certificate) => publicCertificate(certificate, certificate.clientId ? clientsById.get(certificate.clientId) : null)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not list certificates";
        response.status(message.includes("required") ? 400 : 500).json({ message });
    }
}

export async function deleteCertificate(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const repository = AppDataSource.getRepository(Certificate);
        const id = request.params.id;
        if (!id || Array.isArray(id)) {
            response.status(400).json({ message: "Invalid certificate id" });
            return;
        }

        const result = await repository.delete({ id, userId });
        if (!result.affected) {
            response.status(404).json({ message: "Certificate not found" });
            return;
        }
        response.status(204).send();
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not delete certificate";
        response.status(message.includes("required") ? 400 : 500).json({ message });
    }
}

export async function associateCertificateClient(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const certificateId = request.params.id;
        const clientId = request.body?.clientId;
        if (!certificateId || Array.isArray(certificateId) || typeof clientId !== "string" || !clientId.trim()) {
            response.status(400).json({ message: "A certificate id and clientId are required" });
            return;
        }

        const certificateRepository = AppDataSource.getRepository(Certificate);
        const clientRepository = AppDataSource.getRepository(Client);
        const certificate = await certificateRepository.findOne({ where: { id: certificateId, userId } });
        const client = await clientRepository.findOne({ where: { id: clientId, userId } });
        if (!certificate || !client) {
            response.status(404).json({ message: "Certificate or client not found" });
            return;
        }
        if (certificate.cnpj && certificate.cnpj.replace(/\D/g, "") !== client.cnpj.replace(/\D/g, "")) {
            response.status(400).json({ message: "Certificate CNPJ does not match emitter CNPJ" });
            return;
        }

        if (client.certificateId && client.certificateId !== certificate.id) {
            response.status(409).json({ message: "This client already has another certificate" });
            return;
        }

        if (certificate.clientId && certificate.clientId !== client.id) {
            await clientRepository.update({ id: certificate.clientId, userId }, { certificateId: null });
        }
        certificate.clientId = client.id;
        await certificateRepository.save(certificate);
        await clientRepository.update({ id: client.id, userId }, { certificateId: certificate.id });
        response.json(publicCertificate(certificate, client));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not associate certificate";
        response.status(message.includes("required") ? 400 : 500).json({ message });
    }
}
