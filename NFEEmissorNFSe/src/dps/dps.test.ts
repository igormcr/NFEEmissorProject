import assert from "node:assert/strict";
import test from "node:test";
import { createSignedTestDps } from "./fixture.js";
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
