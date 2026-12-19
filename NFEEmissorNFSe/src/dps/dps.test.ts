import assert from "node:assert/strict";
import test from "node:test";
import tls from "node:tls";
import { gunzipSync } from "node:zlib";
import { createSignedTestDps, buildTestCertificate, createTestDps } from "./fixture.js";
import { buildDpsXml } from "./dps-builder.js";
import { readCertificateMaterial } from "../certificate-material.js";
import { clientErrorStatus } from "../error-status.js";
import { SistemaNacionalProvider } from "../providers/sistema-nacional-provider.js";
import { gzipBase64, parseProviderResponse } from "../transport/sefin-http-client.js";
import { parseEmitirRequest } from "../validation.js";
import { verifyDpsXmlSignature } from "./xml-dsig.js";

test("generates and verifies signed DPS fixtures for Simples Nacional regimes 2 and 3", () => {
    for (const regime of ["2", "3"] as const) {
        const { xml, certificate } = createSignedTestDps(regime);
        assert.match(xml, /<infDPS Id="DPS33045572/);
        assert.match(xml, /<ds:Signature|<Signature/);
        assert.equal(verifyDpsXmlSignature(xml, certificate), true);

        const tampered = xml.replace("Apresentacao musical ficticia", "Apresentacao alterada");
        assert.equal(verifyDpsXmlSignature(tampered, certificate), false);
    }
});

test("builds, signs and sends an emission to the configured environment", async () => {
    const oldEmitPath = process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH;
    const oldStatusPath = process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE;
    process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH = "/nfse";
    process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE = "/nfse/{id}";
    const certificate = buildTestCertificate();
    let sentXml = "";
    let sentPath = "";
    let sentEnvironment = "";
    try {
        const request = parseEmitirRequest({
            ambiente: "homologacao",
            prestador: {
                cnpj: "11222333000181",
                inscricaoMunicipal: "1234567",
                codigoMunicipio: "3304557",
                nome: "Prestador de Teste",
                regimeSimplesNacional: "3",
                regimeEspecialTributacao: "5",
            },
            dps: { serie: "1", numero: "42", dataCompetencia: "2026-12-01" },
            ibsCbs: {
                codigoIndicadorOperacao: "010101",
                indicadorDestinatario: "0",
                cst: "000",
                codigoClassificacaoTributaria: "000001",
            },
            tomador: { documento: "33444555000199", razaoSocial: "Tomador de Teste", email: "tomador@example.com" },
            servico: {
                codigoMunicipioPrestacao: "3304557",
                codigoTributacaoNacional: "120701",
                descricao: "Serviço de teste em homologação",
                valor: 100,
                aliquotaIssPercentual: 2,
                tributacaoIss: "1",
                issRetido: false,
            },
        });
        const provider = new SistemaNacionalProvider({
            postSignedDps: async (path, xml, _certificate, ambiente) => {
                sentPath = path;
                sentXml = xml;
                sentEnvironment = ambiente;
                return { statusCode: 201, body: { chaveAcesso: "nfse-test-key", status: "Autorizada" } };
            },
            getJson: async () => ({ statusCode: 200, body: {} }),
        });

        const response = await provider.emitir(request, certificate);
        assert.equal(response.id, "nfse-test-key");
        assert.equal(sentPath, "/nfse");
        assert.equal(sentEnvironment, "homologacao");
        assert.match(sentXml, /<nDPS>42<\/nDPS>/);
        assert.match(sentXml, /<cTribNac>120701<\/cTribNac>/);
        assert.match(sentXml, /<IBSCBS>/);
        assert.match(sentXml, /<cClassTrib>000001<\/cClassTrib>/);
        assert.equal(verifyDpsXmlSignature(sentXml, certificate), true);
        assert.equal(gunzipSync(Buffer.from(gzipBase64(sentXml), "base64")).toString("utf8"), sentXml);
    } finally {
        if (oldEmitPath === undefined) delete process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH;
        else process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH = oldEmitPath;
        if (oldStatusPath === undefined) delete process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE;
        else process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE = oldStatusPath;
    }
});

test("includes declared IBS/CBS classification data in the DPS", () => {
    const request = parseEmitirRequest({
        ambiente: "homologacao",
        prestador: {
            cnpj: "11222333000181",
            inscricaoMunicipal: "1234567",
            codigoMunicipio: "3304557",
            nome: "Prestador de Teste",
            regimeSimplesNacional: "3",
            regimeEspecialTributacao: "5",
        },
        dps: { serie: "1", numero: "43", dataCompetencia: "2027-01-01" },
        tomador: { documento: "33444555000199", razaoSocial: "Tomador de Teste" },
        servico: {
            codigoMunicipioPrestacao: "3304557",
            codigoTributacaoNacional: "120701",
            descricao: "Serviço de teste",
            valor: 100,
            tributacaoIss: "1",
            issRetido: false,
        },
        ibsCbs: {
            codigoIndicadorOperacao: "010101",
            indicadorDestinatario: "1",
            destinatario: { documento: "11222333000181", razaoSocial: "Destinatário de Teste" },
            cst: "000",
            codigoClassificacaoTributaria: "000001",
        },
    });
    const xml = buildDpsXml({
        ...createTestDps("3"),
        ibsCbs: request.ibsCbs,
    });
    assert.match(xml, /<IBSCBS>/);
    assert.match(xml, /<finNFSe>0<\/finNFSe>/);
    assert.match(xml, /<cIndOp>010101<\/cIndOp>/);
    assert.match(xml, /<indDest>1<\/indDest>/);
    assert.match(xml, /<CNPJ>11222333000181<\/CNPJ>/);
    assert.match(xml, /<cClassTrib>000001<\/cClassTrib>/);
    assert.equal(request.ibsCbs?.indicadorDestinatario, "1");
});

test("requires IBS/CBS fields for competencies from 2027 and rejects unsupported base adjustments", () => {
    const body = {
        ambiente: "homologacao",
        prestador: {
            cnpj: "11222333000181",
            inscricaoMunicipal: "1234567",
            codigoMunicipio: "3304557",
            nome: "Prestador",
            regimeSimplesNacional: "3",
            regimeEspecialTributacao: "0",
        },
        dps: { serie: "1", numero: "1", dataCompetencia: "2027-01-01" },
        tomador: { razaoSocial: "Tomador" },
        servico: {
            codigoMunicipioPrestacao: "3304557",
            codigoTributacaoNacional: "120701",
            descricao: "Serviço",
            valor: 1,
            tributacaoIss: "1",
            issRetido: false,
        },
    };
    assert.throws(() => parseEmitirRequest(body), /ibsCbs is required/);
    assert.throws(() => parseEmitirRequest({
        ...body,
        ibsCbs: {
            codigoIndicadorOperacao: "010101",
            indicadorDestinatario: "0",
            cst: "000",
            codigoClassificacaoTributaria: "000001",
            valorAjusteBaseCalculo: 10,
        },
    }), /base adjustments.*not supported/);
});

test("reads a legacy-encrypted PFX into PEM accepted by TLS under OpenSSL 3", () => {
    const certificate = buildTestCertificate();
    const material = readCertificateMaterial(certificate);
    assert.match(material.privateKeyPem, /BEGIN (RSA )?PRIVATE KEY/);
    assert.match(material.certificatePem, /BEGIN CERTIFICATE/);
    assert.match(material.certificateChainPem, /BEGIN CERTIFICATE/);
    assert.doesNotThrow(() => tls.createSecureContext({
        key: material.privateKeyPem,
        cert: material.certificateChainPem,
    }));
    assert.throws(
        () => readCertificateMaterial({ ...certificate, password: "wrong-password" }),
        /Invalid PFX certificate/,
    );
});

test("checks the provider HTTP status before parsing the response body", () => {
    assert.throws(() => parseProviderResponse(403, "<html>Forbidden</html>"), /NFS-e provider returned HTTP 403/);
    assert.throws(() => parseProviderResponse(502, "upstream error"), /NFS-e provider returned HTTP 502/);
    assert.throws(() => parseProviderResponse(200, "<html>Not JSON</html>"), /NFS-e provider returned invalid JSON/);
    assert.deepEqual(parseProviderResponse(200, '{"chaveAcesso":"abc"}'), { chaveAcesso: "abc" });
    assert.equal(parseProviderResponse(204, ""), null);
});

test("classifies provider failures as upstream errors instead of client errors", () => {
    assert.equal(clientErrorStatus("NFS-e provider returned HTTP 403"), false);
    assert.equal(clientErrorStatus("NFS-e provider returned invalid JSON"), false);
    assert.equal(clientErrorStatus("servico.valor must be a positive number"), true);
    assert.equal(clientErrorStatus("Invalid PFX certificate; verify the file and password"), true);
    assert.equal(clientErrorStatus("PFX does not contain a private key"), true);
    assert.equal(clientErrorStatus("NFSE_API_HOMOLOGACAO_EMIT_PATH is not configured"), false);
});

test("rejects incomplete or malformed fiscal emission data", () => {
    assert.throws(() => parseEmitirRequest({ ambiente: "homologacao" }), /prestador, tomador and servico are required/);
    assert.throws(() => parseEmitirRequest({
        ambiente: "homologacao",
        prestador: {
            cnpj: "11222333000181", inscricaoMunicipal: "123", codigoMunicipio: "3304557",
            nome: "Prestador", regimeSimplesNacional: "3", regimeEspecialTributacao: "0",
        },
        dps: { serie: "1", numero: "1", dataCompetencia: "2026-02-31" },
        tomador: { razaoSocial: "Tomador" },
        servico: {
            codigoMunicipioPrestacao: "3304557", codigoTributacaoNacional: "120701",
            descricao: "Serviço", valor: 1, tributacaoIss: "1", issRetido: false,
        },
    }), /valid date/);
});
