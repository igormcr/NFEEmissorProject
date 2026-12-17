from xml.parser import extract_nfe_fields


def test_extract_nfe_fields_minimal():
    xml = """<?xml version='1.0'?>
    <NFe xmlns='http://www.portalfiscal.inf.br/nfe'>
      <infNFe>
        <ide><mod>55</mod><serie>1</serie><natOp>VENDA</natOp><tpNF>1</tpNF></ide>
        <emit><CNPJ>12345678000190</CNPJ><enderEmit><UF>SP</UF></enderEmit></emit>
        <dest><CPF>12345678900</CPF><enderDest><UF>RJ</UF></enderDest></dest>
        <det nItem='1'><prod><CFOP>5102</CFOP><NCM>12345678</NCM><vProd>10.00</vProd></prod>
          <imposto><ICMS><ICMS00><CST>00</CST></ICMS00></ICMS></imposto></det>
        <total><ICMSTot><vProd>10.00</vProd><vNF>10.00</vNF></ICMSTot></total>
      </infNFe>
    </NFe>"""
    out = extract_nfe_fields(xml)
    assert out["modelo"] == "55"
    assert out["items"][0]["cfop"] == "5102"
    # PII must not leak
    assert "12345678000190" not in str(out)
    assert "12345678900" not in str(out)
