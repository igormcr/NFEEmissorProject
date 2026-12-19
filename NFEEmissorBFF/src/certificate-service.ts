import forge from "node-forge";

export type ParsedCertificate = {
    subject: string | null;
    cnpj: string | null;
    issuer: string | null;
    serialNumber: string | null;
    validFrom: Date;
    expiresAt: Date;
};

export class PfxParseError extends Error {
    constructor(
        readonly stage: string,
        cause: unknown,
    ) {
        super("Invalid PFX certificate or password", { cause });
        this.name = "PfxParseError";
    }
}

export function getPfxParseDiagnostic(error: unknown, password: string): { stage: string; reason: string } | null {
    if (!(error instanceof PfxParseError)) return null;

    const cause = error.cause;
    const reason = cause instanceof Error
        ? `${cause.name}: ${cause.message}`
        : String(cause);
    const sanitizedReason = (password ? reason.split(password).join("[redacted]") : reason)
        .replace(/[\r\n\t]+/g, " ")
        .slice(0, 500);
    return { stage: error.stage, reason: sanitizedReason };
}

function attribute(certificate: forge.pki.Certificate, name: string): string | null {
    const value = certificate.subject.attributes.find(
        (item) => item.shortName === name || item.name === name,
    )?.value;
    return typeof value === "string" ? value : null;
}

function findCnpj(certificate: forge.pki.Certificate): string | null {
    const values = certificate.subject.attributes
        .map((item) => item.value)
        .filter((value): value is string => typeof value === "string");
    const match = values.join(" ").match(/\d{14}/);
    return match?.[0] ?? null;
}

export function parsePfx(content: Buffer, password: string): ParsedCertificate {
    let asn1: forge.asn1.Asn1;
    try {
        asn1 = forge.asn1.fromDer(content.toString("binary"));
    } catch (error) {
        throw new PfxParseError("asn1_decode", error);
    }

    let pkcs12: forge.pkcs12.Pkcs12Pfx;
    try {
        pkcs12 = forge.pkcs12.pkcs12FromAsn1(asn1, password);
    } catch (error) {
        throw new PfxParseError("pkcs12_decrypt_or_parse", error);
    }

    try {
        const certBagOid = forge.pki.oids.certBag;
        const certificateBag = certBagOid
            ? pkcs12.getBags({ bagType: certBagOid })[certBagOid]?.[0]
            : undefined;
        const certificate = certificateBag?.cert;

        if (!certificate) {
            throw new PfxParseError("certificate_lookup", new Error("No certificate found in PFX certificate bags"));
        }

        return {
            subject: attribute(certificate, "CN"),
            cnpj: findCnpj(certificate),
            issuer: (certificate.issuer.attributes as Array<{ value?: unknown }>)
                .map((item) => item.value)
                .filter((value): value is string => typeof value === "string")
                .join(", ") || null,
            serialNumber: certificate.serialNumber || null,
            validFrom: certificate.validity.notBefore,
            expiresAt: certificate.validity.notAfter,
        };
    } catch (error) {
        if (error instanceof PfxParseError) throw error;
        throw new PfxParseError("certificate_metadata_extraction", error);
    }
}
