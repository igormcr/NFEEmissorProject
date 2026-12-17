import forge from "node-forge";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";
import type { ClientCertificate } from "../types.js";

const DSIG_NAMESPACE = "http://www.w3.org/2000/09/xmldsig#";
const C14N = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const RSA_SHA256 = "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
const SHA256 = "http://www.w3.org/2001/04/xmlenc#sha256";

type SigningMaterial = {
    privateKeyPem: string;
    certificatePem: string;
};

function getSigningMaterial(certificate: ClientCertificate): SigningMaterial {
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
            throw new Error("Only RSA A1 keys are supported for XMLDSig");
        }

        const certificateBags = pfx.getBags({ bagType: certBagOid })[certBagOid] ?? [];
        const matchingCertificate = certificateBags
            .map((bag) => bag.cert)
            .find((cert) => cert && "n" in cert.publicKey && cert.publicKey.n.equals(privateKey.n) && cert.publicKey.e.equals(privateKey.e));
        if (!matchingCertificate) throw new Error("PFX has no certificate matching its private key");

        return {
            privateKeyPem: forge.pki.privateKeyToPem(privateKey as forge.pki.rsa.PrivateKey),
            certificatePem: forge.pki.certificateToPem(matchingCertificate),
        };
    } catch (error) {
        if (error instanceof Error && error.message.startsWith("PFX ")) throw error;
        throw new Error("Could not read the PFX for XMLDSig; verify the file and password");
    }
}

function parseXml(xml: string) {
    const errors: string[] = [];
    const document = new DOMParser({
        onError: (_level, message) => errors.push(message),
    }).parseFromString(xml, "application/xml");
    if (errors.length || !document.documentElement || document.documentElement.localName !== "DPS") {
        throw new Error(`Invalid DPS XML: ${errors.join("; ") || "root element must be DPS"}`);
    }
    const infDps = document.getElementsByTagNameNS("http://www.sped.fazenda.gov.br/nfse", "infDPS");
    if (infDps.length !== 1 || !infDps.item(0)?.getAttribute("Id")) {
        throw new Error("DPS must contain exactly one infDPS element with an Id attribute");
    }
    return document;
}

export function signDpsXml(xml: string, certificate: ClientCertificate): string {
    const document = parseXml(xml);
    const material = getSigningMaterial(certificate);
    const signer = new SignedXml({
        privateKey: material.privateKeyPem,
        publicCert: material.certificatePem,
        canonicalizationAlgorithm: C14N,
        signatureAlgorithm: RSA_SHA256,
    });
    signer.addReference({
        xpath: "//*[local-name(.)='infDPS']",
        transforms: [C14N],
        digestAlgorithm: SHA256,
    });
    signer.computeSignature(new XMLSerializer().serializeToString(document), {
        location: { reference: "//*[local-name(.)='infDPS']", action: "after" },
    });
    return signer.getSignedXml();
}

export function verifyDpsXmlSignature(xml: string, certificate: ClientCertificate): boolean {
    const document = parseXml(xml);
    const signatures = document.getElementsByTagNameNS(DSIG_NAMESPACE, "Signature");
    if (signatures.length !== 1) return false;
    const signatureXml = new XMLSerializer().serializeToString(signatures.item(0)!);
    const material = getSigningMaterial(certificate);
    const verifier = new SignedXml({ publicCert: material.certificatePem });
    verifier.loadSignature(signatureXml);
    return verifier.checkSignature(xml);
}
