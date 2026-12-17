from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from langchain_core.prompts import ChatPromptTemplate

from core.disclaimers import DISCLAIMER, NOT_FOUND_MESSAGE
from core.masking import mask_payload
from rag.embeddings import get_llm
from rag.retriever import retrieve
from rag.schemas import AnaliseXmlOutput

PROMPT_PATH = Path(__file__).resolve().parents[1] / "prompts" / "analise_xml_system.txt"


def _citations(docs) -> list[dict[str, Any]]:
    return [
        {
            "title": d.metadata.get("title") or "Fonte fiscal",
            "source": d.metadata.get("source"),
            "sourceUrl": d.metadata.get("source_url"),
            "docType": d.metadata.get("doc_type"),
            "snippet": d.content[:280],
            "page": d.metadata.get("page"),
            "score": d.score,
        }
        for d in docs
    ]


async def analisar_xml(*, domain: str, extracted: dict[str, Any], municipio_ibge: str | None = None) -> dict[str, Any]:
    safe_extracted = mask_payload(extracted)
    question = (
        f"Analisar {domain} para emissão. Campos: "
        + json.dumps(safe_extracted, ensure_ascii=False)[:2000]
    )
    docs = retrieve(question, domain=domain, municipality_ibge=municipio_ibge, top_k=5)
    citations = _citations(docs)

    if not docs:
        # Still return deterministic local findings if we have them? keep simple.
        return {
            "summary": NOT_FOUND_MESSAGE,
            "issues": [],
            "citations": [],
            "disclaimer": DISCLAIMER,
        }

    context = "\n\n".join(f"[{i}] {d.content}" for i, d in enumerate(docs, start=1))
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", PROMPT_PATH.read_text(encoding="utf-8") + "\n\nCONTEXTO:\n{context}"),
            ("human", "Domínio: {domain}\nMunicípio IBGE: {municipio}\nCampos extraídos (sanitizados):\n{extracted}"),
        ]
    )
    llm = get_llm().with_structured_output(AnaliseXmlOutput)
    out: AnaliseXmlOutput = await llm.ainvoke(
        prompt.format_messages(
            context=context,
            domain=domain,
            municipio=municipio_ibge or "(não informado)",
            extracted=json.dumps(safe_extracted, ensure_ascii=False, indent=2),
        )
    )
    return {
        "summary": out.summary,
        "issues": [i.model_dump() for i in out.issues],
        "citations": citations,
        "disclaimer": DISCLAIMER,
    }
