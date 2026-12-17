from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from langchain_core.prompts import ChatPromptTemplate

from core.disclaimers import DISCLAIMER, NOT_FOUND_MESSAGE
from core.masking import mask_payload
from rag.embeddings import get_llm
from rag.retriever import RetrievedDocument, retrieve

PROMPT_PATH = Path(__file__).resolve().parents[1] / "prompts" / "chat_system.txt"


def _system_prompt() -> str:
    return PROMPT_PATH.read_text(encoding="utf-8")


def _format_context(docs: list[RetrievedDocument]) -> str:
    parts = []
    for i, doc in enumerate(docs, start=1):
        meta = doc.metadata
        source = meta.get("source_url") or meta.get("source") or "fonte não informada"
        title = meta.get("title") or meta.get("doc_type") or "Documento"
        parts.append(f"[{i}] {title}\nFonte: {source}\nConteúdo: {doc.content}")
    return "\n\n".join(parts)


def _citations(docs: list[RetrievedDocument]) -> list[dict[str, Any]]:
    cites: list[dict[str, Any]] = []
    for doc in docs:
        meta = doc.metadata
        cites.append(
            {
                "title": meta.get("title") or meta.get("code") or "Fonte fiscal",
                "source": meta.get("source"),
                "sourceUrl": meta.get("source_url"),
                "docType": meta.get("doc_type"),
                "snippet": doc.content[:280],
                "page": meta.get("page"),
                "score": doc.score,
            }
        )
    return cites


def _build_messages(question: str, docs: list[RetrievedDocument], history: list[dict[str, str]]) -> list:
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", _system_prompt() + "\n\nCONTEXTO:\n{context}"),
            *[(m["role"], m["content"]) for m in history[-6:] if m.get("role") in {"user", "assistant"}],
            ("human", "{question}"),
        ]
    )
    return prompt.format_messages(question=question, context=_format_context(docs))


async def answer_chat(question: str, *, domain: str = "auto", municipality_ibge: str | None = None, top_k: int = 5, history: list[dict[str, str]] | None = None) -> dict[str, Any]:
    safe_question = mask_payload(question)
    docs = retrieve(safe_question, domain=domain, municipality_ibge=municipality_ibge, top_k=top_k)
    citations = _citations(docs)

    if not docs:
        return {
            "answer": NOT_FOUND_MESSAGE,
            "citations": [],
            "confidence": "not_found",
            "disclaimer": DISCLAIMER,
        }

    llm = get_llm()
    messages = _build_messages(safe_question, docs, history or [])
    result = await llm.ainvoke(messages)
    content = result.content if isinstance(result.content, str) else json.dumps(result.content, ensure_ascii=False)
    return {
        "answer": content,
        "citations": citations,
        "confidence": "grounded",
        "disclaimer": DISCLAIMER,
    }


async def stream_chat(question: str, *, domain: str = "auto", municipality_ibge: str | None = None, top_k: int = 5, history: list[dict[str, str]] | None = None):
    safe_question = mask_payload(question)
    docs = retrieve(safe_question, domain=domain, municipality_ibge=municipality_ibge, top_k=top_k)
    citations = _citations(docs)

    if not docs:
        yield {"type": "done", "data": {"answer": NOT_FOUND_MESSAGE, "citations": [], "confidence": "not_found", "disclaimer": DISCLAIMER}}
        return

    llm = get_llm()
    messages = _build_messages(safe_question, docs, history or [])
    chunks: list[str] = []
    async for chunk in llm.astream(messages):
        token = chunk.content if isinstance(chunk.content, str) else ""
        if token:
            chunks.append(token)
            yield {"type": "token", "data": token}

    yield {
        "type": "done",
        "data": {
            "answer": "".join(chunks),
            "citations": citations,
            "confidence": "grounded",
            "disclaimer": DISCLAIMER,
        },
    }
