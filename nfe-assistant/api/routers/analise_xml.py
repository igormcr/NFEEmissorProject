from fastapi import APIRouter, Depends, HTTPException

from api.schemas.analise_xml import AnaliseXmlRequest, AnaliseXmlResponse
from core.security import require_internal_api_key
from rag.chains.analise_xml_chain import analisar_xml
from xml.parser import extract_nfe_fields, extract_nfse_fields
from xml.sanitizer import sanitize_extracted

router = APIRouter(dependencies=[Depends(require_internal_api_key)])


@router.post("/analisar-xml", response_model=AnaliseXmlResponse)
async def analisar_xml_endpoint(request: AnaliseXmlRequest):
    extracted = request.extracted or {}
    if request.xml:
        if request.domain == "nfse":
            extracted = {**extract_nfse_fields(request.xml), **extracted}
        else:
            extracted = {**extract_nfe_fields(request.xml), **extracted}

    if not extracted:
        raise HTTPException(status_code=400, detail="Provide xml or extracted fields")

    safe = sanitize_extracted(extracted)
    return await analisar_xml(domain=request.domain, extracted=safe, municipio_ibge=request.municipio_ibge)
