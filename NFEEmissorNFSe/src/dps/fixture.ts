import forge from "node-forge";
import type { ClientCertificate } from "../types.js";
import { buildDpsXml, type DpsInput, type RegimeSimplesNacional } from "./dps-builder.js";
import { signDpsXml } from "./xml-dsig.js";

export function buildTestCertificate(): ClientCertificate {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const certificate = forge.pki.createCertificate();
    certificate.publicKey = keys.publicKey;
    certificate.serialNumber = "01";
    certificate.validity.notBefore = new Date(Date.now() - 60_000);
    certificate.validity.notAfter = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const subject = [{ name: "commonName", value: "NFS-e local test only" }];
    certificate.setSubject(subject);
    certificate.setIssuer(subject);
    certificate.sign(keys.privateKey, forge.md.sha256.create());

    const pfxAsn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, certificate, "fixture-password", {
        algorithm: "3des",
        generateLocalKeyId: true,
        friendlyName: "NFS-e local test only",
    });
    return {
        pfx: Buffer.from(forge.asn1.toDer(pfxAsn1).getBytes(), "binary"),
        password: "fixture-password",
    };
}

export function createTestDps(regimeSimplesNacional: RegimeSimplesNacional = "3"): DpsInput {
    return {
        ambiente: "homologacao",
        codigoMunicipioEmissor: "3304557",
        cnpjPrestador: "11222333000181",
        inscricaoMunicipal: "1234567",
        nomePrestador: "Prestador de Teste - Sem Valor Fiscal",
        serie: "1",
        numero: 1n,
        dataCompetencia: "2026-12-01",
        regimeSimplesNacional,
        regimeEspecialTributacao: "5",
        tomador: {
            documento: "33444555000199",
            nome: "Tomador Ficticio - Sem Valor Fiscal",
        },
        servico: {
            codigoMunicipioPrestacao: "3304557",
            codigoTributacaoNacional: "120701",
            descricao: "Apresentacao musical ficticia para teste estrutural",
        },
        valorServico: 100,
        tributacaoIss: "1",
        retencaoIss: "1",
        aliquotaIssPercentual: 2,
    };
}

export function createSignedTestDps(regimeSimplesNacional: RegimeSimplesNacional = "3"): {
    xml: string;
    certificate: ClientCertificate;
} {
    const certificate = buildTestCertificate();
    const xml = buildDpsXml(createTestDps(regimeSimplesNacional));
    return { xml: signDpsXml(xml, certificate), certificate };
}
