from pydantic import BaseModel, Field

from api.schemas.common import Citation


class RejeicaoContext(BaseModel):
    domain: str = "nfe"
    uf: str | None = None
    modelo: str | None = None


class ExplicarRejeicaoRequest(BaseModel):
    codigo: str = Field(min_length=1)
    mensagem: str | None = None
    context: RejeicaoContext = Field(default_factory=RejeicaoContext)


class ExplicarRejeicaoResponse(BaseModel):
    codigo: str
    causa_provavel: str = Field(alias="causaProvavel")
    como_corrigir: list[str] = Field(alias="comoCorrigir")
    campos_relacionados: list[str] = Field(default_factory=list, alias="camposRelacionados")
    citations: list[Citation] = Field(default_factory=list)
    confidence: str = "grounded"
    disclaimer: str
