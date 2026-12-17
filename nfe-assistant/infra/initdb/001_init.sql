CREATE EXTENSION IF NOT EXISTS vector;

-- LangChain PGVector manages its own tables/collections, but we keep
-- a place for explicit indexes and future structured lookup tables.

CREATE TABLE IF NOT EXISTS fiscal_code_lookup (
    id BIGSERIAL PRIMARY KEY,
    domain TEXT NOT NULL,            -- nfe | nfse | both
    code_type TEXT NOT NULL,         -- rejection | cfop | cst | ncm | nbs | servico_lc116 | municipio_iss
    code TEXT NOT NULL,
    municipality_ibge TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    source TEXT,
    source_url TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (domain, code_type, code, municipality_ibge)
);

CREATE INDEX IF NOT EXISTS idx_fiscal_code_lookup_code
    ON fiscal_code_lookup (code_type, code);

CREATE INDEX IF NOT EXISTS idx_fiscal_code_lookup_municipality
    ON fiscal_code_lookup (municipality_ibge);
