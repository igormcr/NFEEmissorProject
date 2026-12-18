import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { AppDataSource } from "./data-source.js";
import { Certificate } from "./entities/Certificate.js";
import { Client } from "./entities/Client.js";
import { getAuthenticatedUserId } from "./auth.js";

function publicClient(client: Client) {
    let address: unknown;
    try {
        address = JSON.parse(client.addressJson);
    } catch {
        address = {};
    }

    return {
        id: client.id,
        legalName: client.legalName,
        tradeName: client.tradeName,
        cnpj: client.cnpj,
        stateRegistration: client.stateRegistration,
        municipalRegistration: client.municipalRegistration,
        taxRegime: client.taxRegime,
        nfseSerie: client.nfseSerie,
        regimeSimplesNacional: client.regimeSimplesNacional,
        regimeEspecialTributacao: client.regimeEspecialTributacao,
        certificateId: client.certificateId,
        address,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt,
    };
}

function readClientBody(request: Request) {
    const {
        legalName,
        tradeName,
        cnpj,
        stateRegistration,
        municipalRegistration,
        taxRegime,
        nfseSerie,
        regimeSimplesNacional,
        regimeEspecialTributacao,
        address,
    } =
        request.body ?? {};
    if (typeof legalName !== "string" || !legalName.trim() || typeof cnpj !== "string" || !cnpj.trim()) {
        throw new Error("legalName and cnpj are required");
    }
    if (!address || typeof address !== "object" || Array.isArray(address)) {
        throw new Error("address is required");
    }
    const municipalityCode = (address as Record<string, unknown>).codigoMunicipio;
    if (municipalityCode !== undefined && municipalityCode !== "" &&
        (typeof municipalityCode !== "string" || !/^\d{7}$/.test(municipalityCode.trim()))) {
        throw new Error("address.codigoMunicipio must contain 7 IBGE digits");
    }
    const normalizedSerie = typeof nfseSerie === "string" ? nfseSerie.trim() || null : null;
    const normalizedSimples = typeof regimeSimplesNacional === "string" ? regimeSimplesNacional.trim() || null : null;
    const normalizedEspecial = typeof regimeEspecialTributacao === "string" ? regimeEspecialTributacao.trim() || null : null;
    if (normalizedSerie !== null && !/^\d{1,5}$/.test(normalizedSerie)) {
        throw new Error("nfseSerie must contain 1 to 5 digits");
    }
    if (normalizedSimples !== null && !["1", "2", "3"].includes(normalizedSimples)) {
        throw new Error("regimeSimplesNacional must be 1, 2 or 3");
    }
    if (normalizedEspecial !== null && !["0", "1", "2", "3", "4", "5", "6", "9"].includes(normalizedEspecial)) {
        throw new Error("regimeEspecialTributacao has an invalid value");
    }

    return {
        legalName: legalName.trim(),
        tradeName: typeof tradeName === "string" ? tradeName.trim() || null : null,
        cnpj: cnpj.replace(/\D/g, ""),
        stateRegistration: typeof stateRegistration === "string" ? stateRegistration.trim() || null : null,
        municipalRegistration: typeof municipalRegistration === "string" ? municipalRegistration.trim() || null : null,
        taxRegime: typeof taxRegime === "string" ? taxRegime.trim() || null : null,
        nfseSerie: normalizedSerie,
        regimeSimplesNacional: normalizedSimples,
        regimeEspecialTributacao: normalizedEspecial,
        addressJson: JSON.stringify(address),
    };
}

function inputErrorStatus(message: string): number {
    return /required|must|invalid/i.test(message) ? 400 : 500;
}

export async function listClients(request: Request, response: Response) {
    try {
        const clients = await AppDataSource.getRepository(Client).find({
            where: { userId: getAuthenticatedUserId(request) },
            order: { legalName: "ASC" },
        });
        response.json(clients.map(publicClient));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not list clients";
        response.status(message.includes("required") ? 400 : 500).json({ message });
    }
}

export async function createClient(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const client = AppDataSource.getRepository(Client).create({
            id: randomUUID(),
            userId,
            ...readClientBody(request),
        });
        const saved = await AppDataSource.getRepository(Client).save(client);
        response.status(201).json(publicClient(saved));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not create client";
        response.status(inputErrorStatus(message)).json({ message });
    }
}

export async function updateClient(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const id = request.params.id;
        if (!id || Array.isArray(id)) {
            response.status(400).json({ message: "Invalid client id" });
            return;
        }
        const repository = AppDataSource.getRepository(Client);
        const client = await repository.findOne({ where: { id, userId } });
        if (!client) {
            response.status(404).json({ message: "Client not found" });
            return;
        }
        repository.merge(client, readClientBody(request));
        response.json(publicClient(await repository.save(client)));
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not update client";
        response.status(inputErrorStatus(message)).json({ message });
    }
}

export async function deleteClient(request: Request, response: Response) {
    try {
        const userId = getAuthenticatedUserId(request);
        const id = request.params.id;
        if (!id || Array.isArray(id)) {
            response.status(400).json({ message: "Invalid client id" });
            return;
        }
        const deleted = await AppDataSource.transaction(async (manager) => {
            const clientRepository = manager.getRepository(Client);
            const client = await clientRepository.findOne({ where: { id, userId } });
            if (!client) return false;
            await manager.getRepository(Certificate).delete({ userId, clientId: id });
            await clientRepository.delete({ id, userId });
            return true;
        });
        if (!deleted) {
            response.status(404).json({ message: "Client not found" });
            return;
        }
        response.status(204).send();
    } catch (error) {
        const message = error instanceof Error ? error.message : "Could not delete client";
        response.status(message.includes("required") ? 400 : 500).json({ message });
    }
}
