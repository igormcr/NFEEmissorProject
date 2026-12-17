from __future__ import annotations

from typing import Any

from lxml import etree

from core.masking import mask_payload


def _text(node, path: str) -> str | None:
    found = node.find(path)
    if found is None or found.text is None:
        return None
    return found.text.strip() or None


def extract_nfe_fields(xml: str) -> dict[str, Any]:
    """Deterministic extraction of NF-e fields. No LLM. No PII returned."""
    root = etree.fromstring(xml.encode("utf-8"))
    ns = {"nfe": root.nsmap.get(None) or "http://www.portalfiscal.inf.br/nfe"}

    def t(path: str) -> str | None:
        # try namespaced then local-name fallback
        found = root.find(path.replace("/", "/nfe:"), ns)
        if found is None:
            found = root.find(path)
        return found.text.strip() if found is not None and found.text else None

    # local-name based extraction to be namespace-tolerant
    def by_local(local: str) -> list:
        return root.xpath(f"//*[local-name()='{local}']")

    ide = by_local("ide")
    emit = by_local("emit")
    dest = by_local("dest")
    items = by_local("det")
    total = by_local("ICMSTot")

    ide0 = ide[0] if ide else None
    total0 = total[0] if total else None

    extracted: dict[str, Any] = {
        "modelo": _text(ide0, "*[local-name()='mod']") if ide0 is not None else None,
        "serie": _text(ide0, "*[local-name()='serie']") if ide0 is not None else None,
        "natOp": _text(ide0, "*[local-name()='natOp']") if ide0 is not None else None,
        "tpNF": _text(ide0, "*[local-name()='tpNF']") if ide0 is not None else None,
        "emitUF": _text(emit[0], "*[local-name()='enderEmit']/*[local-name()='UF']") if emit else None,
        "destUF": _text(dest[0], "*[local-name()='enderDest']/*[local-name()='UF']") if dest else None,
        "items": [],
        "totals": {
            "vNF": _text(total0, "*[local-name()='vNF']") if total0 is not None else None,
            "vProd": _text(total0, "*[local-name()='vProd']") if total0 is not None else None,
        },
    }

    for det in items[:50]:
        prod = det.find("*[local-name()='prod']")
        imposto = det.find("*[local-name()='imposto']")
        icms = imposto.xpath(".//*[local-name()='ICMS']/*") if imposto is not None else []
        icms0 = icms[0] if icms else None
        extracted["items"].append(
            {
                "nItem": det.get("nItem"),
                "cfop": _text(prod, "*[local-name()='CFOP']") if prod is not None else None,
                "ncm": _text(prod, "*[local-name()='NCM']") if prod is not None else None,
                "cst": _text(icms0, "*[local-name()='CST']") if icms0 is not None else (_text(icms0, "*[local-name()='CSOSN']") if icms0 is not None else None),
                "vProd": _text(prod, "*[local-name()='vProd']") if prod is not None else None,
            }
        )

    # Ensure no PII slips through
    return mask_payload(extracted)


def extract_nfse_fields(xml: str) -> dict[str, Any]:
    """Deterministic extraction for NFS-e-like XML (namespace-tolerant, best-effort)."""
    root = etree.fromstring(xml.encode("utf-8"))

    def first(local: str):
        nodes = root.xpath(f"//*[local-name()='{local}']")
        return nodes[0] if nodes else None

    def txt(local: str) -> str | None:
        node = first(local)
        return node.text.strip() if node is not None and node.text else None

    extracted: dict[str, Any] = {
        "tipo": "nfse",
        "municipioIncidencia": txt("cMunIncidencia") or txt("CodigoMunicipio") or txt("cLocIncid"),
        "codigoServico": txt("cTribNac") or txt("CodigoServico") or txt("ItemListaServico"),
        "cnae": txt("cNBS") or txt("CodigoCnae"),
        "issRetido": txt("tpRetISS") or txt("IssRetido"),
        "valorServicos": txt("vServ") or txt("ValorServicos"),
        "aliquota": txt("pAliq") or txt("Aliquota"),
        "regime": txt("opSimpNac") or txt("RegimeEspecialTributacao"),
    }
    return mask_payload(extracted)
