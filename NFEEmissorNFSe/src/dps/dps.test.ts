import assert from "node:assert/strict";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { createSignedTestDps, buildTestCertificate } from "./fixture.js";
import { SistemaNacionalProvider } from "../providers/sistema-nacional-provider.js";
import { gzipBase64 } from "../transport/sefin-http-client.js";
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
        assert.equal(verifyDpsXmlSignature(sentXml, certificate), true);
        assert.equal(gunzipSync(Buffer.from(gzipBase64(sentXml), "base64")).toString("utf8"), sentXml);
    } finally {
        if (oldEmitPath === undefined) delete process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH;
        else process.env.NFSE_API_HOMOLOGACAO_EMIT_PATH = oldEmitPath;
        if (oldStatusPath === undefined) delete process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE;
        else process.env.NFSE_API_HOMOLOGACAO_STATUS_PATH_TEMPLATE = oldStatusPath;
    }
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
