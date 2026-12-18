# nfe-assistant

Assistente fiscal (RAG) para o ecossistema NFEEmissor. Serviço separado (FastAPI + LangChain + pgvector).

## Princípios
- Nunca recebe certificado digital nem chave privada.
- Dados sensíveis (CNPJ/CPF/nomes/endereços) devem ser mascarados antes de qualquer chamada ao LLM.
- Toda resposta cita fonte oficial e inclui aviso: apoio informativo, validar com contador.
- Responde "não encontrei na documentação" quando não houver base.

## Endpoints (internos, chamados pelo BFF)
- `POST /chat` - dúvida fiscal (streaming SSE)
- `POST /explicar-rejeicao` - explica código/mensagem de rejeição (saída estruturada)
- `POST /analisar-xml` - analisa XML/NF-e/NFS-e a partir de campos extraídos/sanitizados
- `GET /healthz`

Requer header `X-Internal-Api-Key` (segredo compartilhado com o BFF).

## Configuração rápida
```bash
cp .env.example .env
docker compose up -d postgres
python -m venv .venv && .venv/Scripts/activate  # Windows
pip install -e .
uvicorn api.main:app --reload --port 3020
```

## Ingestão do corpus
Coloque documentos em `data/raw/` (gitignored) e registre em `ingestion/sources.yaml`.
```bash
python -m ingestion.ingest --config ingestion/sources.yaml
```

## Avaliação
```bash
python -m eval.run_eval
```

## Domínio (músicos pagos / NFSe)
O corpus é modelado por fonte/metadados. Para músicos pagos (show/cache/apresentação), inclua:
- LC 116/2003 (códigos de serviço, ex. itens de música/espetáculo) e regras do Sistema Nacional NFS-e.
- Regras ISS/cadastro do município do prestador (NFS-e varia por município).
- Guias oficiais (gov.br/SEBRAE) sobre MEI/músico e retenções aplicáveis.
- Tabelas de rejeição/CFOP/CST para NF-e quando o contexto for NF-e.

Nunca use dados reais de clientes em `data/`; use XMLs anonimizados/homologação.
