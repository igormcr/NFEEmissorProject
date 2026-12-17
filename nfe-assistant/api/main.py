from fastapi import FastAPI

from api.routers import analise_xml, chat, health, rejeicao
from core.config import settings
from core.logging import configure_logging

configure_logging(settings.log_level)

app = FastAPI(title="nfe-assistant", version="0.1.0")

app.include_router(health.router)
app.include_router(chat.router)
app.include_router(rejeicao.router)
app.include_router(analise_xml.router)
