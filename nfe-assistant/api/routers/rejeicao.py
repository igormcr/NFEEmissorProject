from fastapi import APIRouter, Depends

from api.schemas.rejeicao import ExplicarRejeicaoRequest, ExplicarRejeicaoResponse
from core.security import require_internal_api_key
from rag.chains.rejeicao_chain import explicar_rejeicao

router = APIRouter(dependencies=[Depends(require_internal_api_key)])


@router.post("/explicar-rejeicao", response_model=ExplicarRejeicaoResponse)
async def explicar_rejeicao_endpoint(request: ExplicarRejeicaoRequest):
    return await explicar_rejeicao(
        codigo=request.codigo,
        mensagem=request.mensagem,
        domain=request.context.domain,
        uf=request.context.uf,
    )
