from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from sqlalchemy import create_engine, text

from core.config import settings
from rag.vectorstore import get_vectorstore


CODE_RE = re.compile(r"\b(\d{2,6})\b")


@dataclass
class RetrievedDocument:
    content: str
    metadata: dict[str, Any]
    score: float | None = None


def _engine():
    # langchain-postgres uses psycopg style URL; SQLAlchemy accepts it too.
    return create_engine(settings.database_url, pool_pre_ping=True)


def exact_code_lookup(code: str, code_type: str | None = None, domain: str | None = None, municipality_ibge: str | None = None) -> list[RetrievedDocument]:
    clauses = ["code = :code"]
    params: dict[str, Any] = {"code": code}
    if code_type:
        clauses.append("code_type = :code_type")
        params["code_type"] = code_type
    if domain:
        clauses.append("(domain = :domain OR domain = 'both')")
        params["domain"] = domain
    if municipality_ibge:
        clauses.append("(municipality_ibge = :municipality_ibge OR municipality_ibge IS NULL)")
        params["municipality_ibge"] = municipality_ibge

    sql = f"""
        SELECT code, code_type, domain, title, description, source, source_url, municipality_ibge, metadata
        FROM fiscal_code_lookup
        WHERE {' AND '.join(clauses)}
        ORDER BY municipality_ibge NULLS LAST
        LIMIT 10
    """
    try:
        with _engine().connect() as conn:
            rows = conn.execute(text(sql), params).mappings().all()
    except Exception:
        return []

    docs: list[RetrievedDocument] = []
    for row in rows:
        content = f"[{row['code_type']}] {row['code']} - {row['title']}\n{row['description']}"
        meta = {
            "title": row["title"],
            "source": row["source"],
            "source_url": row["source_url"],
            "doc_type": row["code_type"],
            "code": row["code"],
            "domain": row["domain"],
            "municipality_ibge": row["municipality_ibge"],
            **(row["metadata"] or {}),
        }
        docs.append(RetrievedDocument(content=content, metadata=meta, score=1.0))
    return docs


def extract_codes(question: str) -> list[str]:
    return list(dict.fromkeys(CODE_RE.findall(question)))


def retrieve(
    question: str,
    *,
    domain: str = "auto",
    municipality_ibge: str | None = None,
    top_k: int | None = None,
    code: str | None = None,
    code_type: str | None = None,
) -> list[RetrievedDocument]:
    k = top_k or settings.retrieval_top_k
    results: list[RetrievedDocument] = []

    # 1) Exact code lookup first (rejections/CFOP/NCM/service codes/ISS codes).
    codes = [code] if code else extract_codes(question)
    for c in codes:
        results.extend(exact_code_lookup(c, code_type=code_type, domain=None if domain == "auto" else domain, municipality_ibge=municipality_ibge))

    # 2) Semantic vector search.
    try:
        store = get_vectorstore()
        filt: dict[str, Any] = {}
        if domain and domain != "auto":
            # allow both-domain docs too; PGVector filter is exact-match, so we do soft filtering post-hoc
            filt["domain"] = domain
        docs_scores = store.similarity_search_with_score(question, k=k, filter=filt or None)
        for doc, score in docs_scores:
            meta = dict(doc.metadata or {})
            doc_domain = meta.get("domain")
            if domain != "auto" and doc_domain and doc_domain not in (domain, "both"):
                continue
            if municipality_ibge:
                doc_mun = meta.get("municipality_ibge")
                if doc_mun and doc_mun != municipality_ibge:
                    continue
            results.append(RetrievedDocument(content=doc.page_content, metadata=meta, score=float(score)))
    except Exception:
        # No DB/vector store available yet: keep exact-code results if any.
        pass

    # Deduplicate by content+source
    seen: set[str] = set()
    unique: list[RetrievedDocument] = []
    for doc in results:
        key = (doc.metadata.get("source_url") or "") + "|" + doc.content[:200]
        if key in seen:
            continue
        seen.add(key)
        unique.append(doc)
    return unique[:k]
