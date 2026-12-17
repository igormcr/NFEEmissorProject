from functools import lru_cache

from langchain_openai import ChatOpenAI, OpenAIEmbeddings

from core.config import settings


@lru_cache(maxsize=1)
def get_embeddings() -> OpenAIEmbeddings:
    if settings.embedding_provider != "openai":
        raise ValueError(f"Unsupported embedding provider: {settings.embedding_provider}")
    return OpenAIEmbeddings(model=settings.embedding_model, api_key=settings.openai_api_key or None)


@lru_cache(maxsize=1)
def get_llm() -> ChatOpenAI:
    if settings.llm_provider != "openai":
        raise ValueError(f"Unsupported LLM provider: {settings.llm_provider}")
    return ChatOpenAI(
        model=settings.llm_model,
        temperature=settings.llm_temperature,
        api_key=settings.openai_api_key or None,
        streaming=True,
    )
