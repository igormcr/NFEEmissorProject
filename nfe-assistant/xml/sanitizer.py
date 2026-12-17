from __future__ import annotations

from typing import Any

from core.masking import mask_payload, SENSITIVE_KEYS


def sanitize_extracted(extracted: dict[str, Any]) -> dict[str, Any]:
    """Defense-in-depth: remove/mask PII-like keys/values before LLM/logging."""
    sanitized = mask_payload(extracted)
    # also drop any top-level unknown sensitive keys explicitly
    if isinstance(sanitized, dict):
        for k in list(sanitized.keys()):
            if k in SENSITIVE_KEYS:
                sanitized[k] = "[REMOVIDO]"
    return sanitized
