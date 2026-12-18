import { DOMParser, XMLSerializer } from "@xmldom/xmldom";
import { SignedXml } from "xml-crypto";
import { readCertificateMaterial } from "../certificate-material.js";
import type { ClientCertificate } from "../types.js";

const DSIG_NAMESPACE = "http://www.w3.org/2000/09/xmldsig#";
const C14N = "http://www.w3.org/TR/2001/REC-xml-c14n-20010315";
const RSA_SHA256 = "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
const SHA256 = "http://www.w3.org/2001/04/xmlenc#sha256";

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
    const material = readCertificateMaterial(certificate);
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
    const material = readCertificateMaterial(certificate);
    const verifier = new SignedXml({ publicCert: material.certificatePem });
    verifier.loadSignature(signatureXml);
    return verifier.checkSignature(xml);
}
