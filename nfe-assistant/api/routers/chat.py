from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
import json

from api.schemas.chat import ChatRequest, ChatResponse
from core.security import require_internal_api_key
from rag.chains.chat_chain import answer_chat, stream_chat

router = APIRouter(dependencies=[Depends(require_internal_api_key)])


@router.post("/chat")
async def chat(request: ChatRequest):
    # Streaming SSE (default). Use /chat/sync for a single JSON response.
    async def event_gen():
        async for event in stream_chat(
            request.question,
            domain=request.context.domain,
            municipality_ibge=request.context.municipio_ibge,
            top_k=request.context.top_k,
            history=[m.model_dump() for m in request.messages],
        ):
            yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@router.post("/chat/sync", response_model=ChatResponse)
async def chat_sync(request: ChatRequest):
    result = await answer_chat(
        request.question,
        domain=request.context.domain,
        municipality_ibge=request.context.municipio_ibge,
        top_k=request.context.top_k,
        history=[m.model_dump() for m in request.messages],
    )
    return result
