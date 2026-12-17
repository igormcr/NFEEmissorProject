from __future__ import annotations

from typing import Any


def basic_nfse_checks(extracted: dict[str, Any]) -> list[dict[str, Any]]:
    issues: list[dict[str, Any]] = []
    if not extracted.get("codigoServico"):
        issues.append({
            "severity": "warning",
            "field": "codigoServico",
            "message": "Código de serviço não informado. Para músico/prestador, o código (LC 116 / código municipal) impacta ISS e validação.",
            "suggestion": "Informe o código de serviço compatível com a atividade (ex.: apresentação musical/show) e o cadastro municipal.",
        })
    if not extracted.get("municipioIncidencia"):
        issues.append({
            "severity": "warning",
            "field": "municipioIncidencia",
            "message": "Município de incidência não informado. Regras de NFS-e/ISS variam por município.",
            "suggestion": "Informe o município de incidência/IBGE do serviço.",
        })
    return issues
