import forge from "node-forge";
import type { ClientCertificate } from "./types.js";

export type CertificateMaterial = {
    privateKeyPem: string;
    certificatePem: string;
    certificateChainPem: string;
};

/**
 * Reads an A1 PKCS#12 certificate with node-forge and converts it to PEM.
 *
 * OpenSSL 3 (used by Node.js) rejects PKCS#12 files encrypted with legacy
 * algorithms (for example 3DES/SHA1 and RC2-40/SHA1) unless the legacy
 * provider is enabled. node-forge understands those files, so extracting
 * PEM here keeps both XMLDSig signing and the mTLS agent independent of the
 * encryption algorithms used in the PFX.
 */
export function readCertificateMaterial(certificate: ClientCertificate): CertificateMaterial {
    try {
        const asn1 = forge.asn1.fromDer(certificate.pfx.toString("binary"));
        const pfx = forge.pkcs12.pkcs12FromAsn1(asn1, certificate.password);
        const keyBagOid = forge.pki.oids.pkcs8ShroudedKeyBag;
        const certBagOid = forge.pki.oids.certBag;
        if (!keyBagOid || !certBagOid) throw new Error("Required PKCS#12 bag OIDs are unavailable");
        const keyBags = pfx.getBags({ bagType: keyBagOid })[keyBagOid] ?? [];
        const keyBag = keyBags.find((bag) => bag.key);
        if (!keyBag?.key) throw new Error("PFX does not contain a private key");

        const privateKey = keyBag.key;
        if (!("n" in privateKey) || !("e" in privateKey)) {
            throw new Error("PFX contains an unsupported private key; only RSA A1 keys are supported");
        }

        const certificateBags = pfx.getBags({ bagType: certBagOid })[certBagOid] ?? [];
        const certificates = certificateBags
            .map((bag) => bag.cert)
            .filter((cert): cert is forge.pki.Certificate => Boolean(cert));
        const matchingCertificate = certificates.find(
            (cert) =>
                "n" in cert.publicKey &&
                cert.publicKey.n.equals(privateKey.n) &&
                cert.publicKey.e.equals(privateKey.e),
        );
        if (!matchingCertificate) throw new Error("PFX has no certificate matching its private key");

        const certificatePem = forge.pki.certificateToPem(matchingCertificate);
        const certificateChainPem = [
            matchingCertificate,
            ...certificates.filter((cert) => cert !== matchingCertificate),
        ]
            .map((cert) => forge.pki.certificateToPem(cert))
            .join("\n");

        return {
            privateKeyPem: forge.pki.privateKeyToPem(privateKey as forge.pki.rsa.PrivateKey),
            certificatePem,
            certificateChainPem,
        };
    } catch (error) {
        if (error instanceof Error && error.message.startsWith("PFX ")) throw error;
        throw new Error("Invalid PFX certificate; verify the file and password");
    }
}
