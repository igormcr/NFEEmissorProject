from pydantic import BaseModel, Field

from api.schemas.common import Citation


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatContext(BaseModel):
    domain: str = "auto"  # nfe | nfse | auto
    municipio_ibge: str | None = Field(default=None, alias="municipioIbge")
    regime: str | None = None  # mei | simples | outros
    top_k: int = Field(default=5, alias="topK", ge=1, le=20)


class ChatRequest(BaseModel):
    question: str = Field(min_length=3)
    context: ChatContext = Field(default_factory=ChatContext)
    messages: list[ChatMessage] = Field(default_factory=list)


class ChatResponse(BaseModel):
    answer: str
    citations: list[Citation] = Field(default_factory=list)
    confidence: str = "grounded"  # grounded | partial | not_found
    disclaimer: str
