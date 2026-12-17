import re
from typing import Any

CPF_RE = re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b")
CNPJ_RE = re.compile(r"\b\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}\b")
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"\b(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9?\d{4})-?\d{4}\b")

# Keys that should never be sent to the LLM even if values look harmless.
SENSITIVE_KEYS = {
    "cpf", "cnpj", "nome", "name", "razao_social", "razaoSocial", "fantasia",
    "email", "telefone", "phone", "endereco", "address", "logradouro",
    "cep", "bairro", "numero", "complemento", "senha", "password",
    "certificado", "certificate", "pfx", "pfxBase64", "privateKey", "chave",
}


def mask_text(value: str) -> str:
    masked = CNPJ_RE.sub("[CNPJ_REMOVIDO]", value)
    masked = CPF_RE.sub("[CPF_REMOVIDO]", masked)
    masked = EMAIL_RE.sub("[EMAIL_REMOVIDO]", masked)
    masked = PHONE_RE.sub("[TELEFONE_REMOVIDO]", masked)
    return masked


def mask_payload(value: Any, key_hint: str | None = None) -> Any:
    if key_hint and key_hint in SENSITIVE_KEYS:
        return "[REMOVIDO]"
    if isinstance(value, str):
        return mask_text(value)
    if isinstance(value, list):
        return [mask_payload(item) for item in value]
    if isinstance(value, dict):
        return {k: mask_payload(v, k) for k, v in value.items()}
    return value
