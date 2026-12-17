from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    log_level: str = "INFO"
    internal_api_key: str = ""

    database_url: str = "postgresql+psycopg://nfe_assistant:nfe_assistant@localhost:5432/nfe_assistant"
    retrieval_collection: str = "nfe_docs"
    retrieval_top_k: int = 5

    llm_provider: str = "openai"
    llm_model: str = "gpt-4o-mini"
    llm_temperature: float = 0
    embedding_provider: str = "openai"
    embedding_model: str = "text-embedding-3-small"
    openai_api_key: str = ""


settings = Settings()
