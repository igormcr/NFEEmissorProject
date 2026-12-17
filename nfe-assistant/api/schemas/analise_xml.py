from typing import Any

from pydantic import BaseModel, Field

from api.schemas.common import Citation


class AnaliseXmlRequest(BaseModel):
    domain: str = "nfe"  # nfe | nfse
    xml: str | None = None
    extracted: dict[str, Any] | None = None
    municipio_ibge: str | None = Field(default=None, alias="municipioIbge")


class AnaliseIssue(BaseModel):
    severity: str = "warning"  # error | warning | info
    field: str | None = None
    message: str
    suggestion: str | None = None
    citations: list[Citation] = Field(default_factory=list)


class AnaliseXmlResponse(BaseModel):
    summary: str
    issues: list[AnaliseIssue] = Field(default_factory=list)
    citations: list[Citation] = Field(default_factory=list)
    disclaimer: str
