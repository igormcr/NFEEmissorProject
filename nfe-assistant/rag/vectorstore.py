from __future__ import annotations

from langchain_postgres import PGVector

from core.config import settings
from rag.embeddings import get_embeddings


def get_vectorstore() -> PGVector:
    return PGVector(
        connection=settings.database_url,
        embeddings=get_embeddings(),
        collection_name=settings.retrieval_collection,
        use_jsonb=True,
    )
