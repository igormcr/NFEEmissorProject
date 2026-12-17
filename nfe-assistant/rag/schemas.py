from __future__ import annotations

from pydantic import BaseModel, Field


class RejeicaoOutput(BaseModel):
    causa_provavel: str = Field(description="Causa provável da rejeição")
    como_corrigir: list[str] = Field(description="Passos objetivos de correção")
    campos_relacionados: list[str] = Field(default_factory=list)
    confidence: str = Field(default="grounded")


class AnaliseIssueOutput(BaseModel):
    severity: str = "warning"
    field: str | None = None
    message: str
    suggestion: str | None = None


class AnaliseXmlOutput(BaseModel):
    summary: str
    issues: list[AnaliseIssueOutput] = Field(default_factory=list)
    confidence: str = "grounded"
