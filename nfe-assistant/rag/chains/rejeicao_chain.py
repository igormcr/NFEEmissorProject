from __future__ import annotations

from pathlib import Path
from typing import Any

from langchain_core.prompts import ChatPromptTemplate

from core.disclaimers import DISCLAIMER, NOT_FOUND_MESSAGE
from core.masking import mask_payload
from rag.embeddings import get_llm
from rag.retriever import retrieve
from rag.schemas import RejeicaoOutput

PROMPT_PATH = Path(__file__).resolve().parents[1] / "prompts" / "rejeicao_system.txt"


def _citations(docs) -> list[dict[str, Any]]:
    return [
        {
            "title": d.metadata.get("title") or f"Rejeição {d.metadata.get('code', '')}".strip(),
            "source": d.metadata.get("source"),
            "sourceUrl": d.metadata.get("source_url"),
            "docType": d.metadata.get("doc_type"),
            "snippet": d.content[:280],
            "page": d.metadata.get("page"),
            "score": d.score,
        }
        for d in docs
    ]


async def explicar_rejeicao(*, codigo: str, mensagem: str | None, domain: str = "nfe", uf: str | None = None) -> dict[str, Any]:
    safe_codigo = str(mask_payload(codigo)).strip()
    safe_mensagem = str(mask_payload(mensagem or "")).strip()
    question = f"Rejeição {safe_codigo}. Mensagem: {safe_mensagem}. UF: {uf or 'não informada'}."
    docs = retrieve(question, domain=domain, top_k=5, code=safe_codigo, code_type="rejection")
    citations = _citations(docs)

    if not docs:
        return {
            "codigo": safe_codigo,
            "causaProvavel": NOT_FOUND_MESSAGE,
            "comoCorrigir": ["Verifique o código na documentação oficial do SEFAZ/Portal Nacional."],
            "camposRelacionados": [],
            "citations": [],
            "confidence": "not_found",
            "disclaimer": DISCLAIMER,
        }

    context = "\n\n".join(f"[{i}] {d.content}" for i, d in enumerate(docs, start=1))
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", PROMPT_PATH.read_text(encoding="utf-8") + "\n\nCONTEXTO:\n{context}"),
            ("human", "Código: {codigo}\nMensagem: {mensagem}\nDomínio: {domain}\nUF: {uf}"),
        ]
    )
    llm = get_llm().with_structured_output(RejeicaoOutput)
    out: RejeicaoOutput = await llm.ainvoke(prompt.format_messages(context=context, codigo=safe_codigo, mensagem=safe_mensagem or "(não informada)", domain=domain, uf=uf or "(não informada)"))
    return {
        "codigo": safe_codigo,
        "causaProvavel": out.causa_provavel,
        "comoCorrigir": out.como_corrigir,
        "camposRelacionados": out.campos_relacionados,
        "citations": citations,
        "confidence": out.confidence or "grounded",
        "disclaimer": DISCLAIMER,
    }
