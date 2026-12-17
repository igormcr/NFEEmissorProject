from fastapi import Header, HTTPException, status

from core.config import settings


def require_internal_api_key(x_internal_api_key: str | None = Header(default=None)) -> None:
    expected = settings.internal_api_key.strip()
    if not expected:
        # Fail closed in production; allow local dev convenience only when explicitly unset.
        if settings.app_env.lower() == "production":
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Service not configured")
        return
    if not x_internal_api_key or x_internal_api_key != expected:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal API key")
