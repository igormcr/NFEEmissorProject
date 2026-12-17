from __future__ import annotations

import argparse
import csv
from pathlib import Path
from typing import Any

import yaml
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

from rag.vectorstore import get_vectorstore


def _load_pdf(path: Path) -> str:
    from pypdf import PdfReader

    reader = PdfReader(str(path))
    return "\n".join((page.extract_text() or "") for page in reader.pages)


def _load_html(path: Path) -> str:
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(path.read_text(encoding="utf-8", errors="ignore"), "html.parser")
    return soup.get_text("\n")


def _load_text(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="ignore")


def _load_table_csv(path: Path, source: dict[str, Any]) -> list[Document]:
    docs: list[Document] = []
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            code = (row.get("code") or row.get("codigo") or row.get("cStat") or "").strip()
            title = (row.get("title") or row.get("titulo") or row.get("descricao") or code).strip()
            description = (row.get("description") or row.get("mensagem") or row.get("descricao") or "").strip()
            content = f"Código: {code}\nTítulo: {title}\nDescrição: {description}\n" + "\n".join(
                f"{k}: {v}" for k, v in row.items() if v
            )
            meta = {
                "source": source.get("source"),
                "source_url": source.get("source_url"),
                "doc_type": source.get("doc_type"),
                "domain": source.get("domain", "both"),
                "title": title,
                "code": code,
                "municipality_ibge": source.get("municipality_ibge") or row.get("municipality_ibge"),
            }
            docs.append(Document(page_content=content, metadata=meta))
    return docs


def load_source(source: dict[str, Any]) -> list[Document]:
    path = Path(source["path"])
    if not path.exists():
        print(f"[skip] missing: {path}")
        return []

    kind = source.get("kind")
    base_meta = {
        "source": source.get("source"),
        "source_url": source.get("source_url"),
        "doc_type": source.get("doc_type"),
        "domain": source.get("domain", "both"),
        "title": source.get("name"),
        "municipality_ibge": source.get("municipality_ibge"),
    }

    if kind == "table_csv":
        return _load_table_csv(path, source)
    if kind == "pdf":
        text = _load_pdf(path)
    elif kind == "html":
        text = _load_html(path)
    else:
        text = _load_text(path)

    return [Document(page_content=text, metadata=base_meta)]


def ingest(config_path: Path) -> int:
    config = yaml.safe_load(config_path.read_text(encoding="utf-8"))
    splitter = RecursiveCharacterTextSplitter(chunk_size=1200, chunk_overlap=150)
    all_docs: list[Document] = []

    for _group, sources in (config.get("collections") or {}).items():
        for source in sources or []:
            docs = load_source(source)
            for doc in docs:
                # keep structured table rows as single chunks
                if doc.metadata.get("doc_type") in {"rejection", "service_code", "tax_code", "municipal_service_code"}:
                    all_docs.append(doc)
                else:
                    all_docs.extend(splitter.split_documents([doc]))

    if not all_docs:
        print("No documents ingested (missing files?).")
        return 0

    store = get_vectorstore()
    store.add_documents(all_docs)
    print(f"Ingested {len(all_docs)} chunks into collection '{store.collection_name}'.")
    return len(all_docs)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest fiscal corpus into pgvector")
    parser.add_argument("--config", default="ingestion/sources.yaml")
    args = parser.parse_args()
    ingest(Path(args.config))


if __name__ == "__main__":
    main()
