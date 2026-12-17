from pydantic import BaseModel, Field


class Citation(BaseModel):
    title: str
    source: str | None = None
    source_url: str | None = Field(default=None, alias="sourceUrl")
    doc_type: str | None = Field(default=None, alias="docType")
    snippet: str | None = None
    page: int | None = None
    score: float | None = None


class ApiError(BaseModel):
    message: str
    detail: str | None = None


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "nfe-assistant"
