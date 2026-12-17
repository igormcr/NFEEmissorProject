"""Run RAG evaluation (skeleton).

Usage:
  python -m eval.run_eval --dataset eval/dataset/sample.jsonl
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", default="eval/dataset/sample.jsonl")
    args = parser.parse_args()

    path = Path(args.dataset)
    if not path.exists():
        print(f"Dataset not found: {path}")
        return

    cases = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    print(f"Loaded {len(cases)} cases.")
    print("TODO: call /chat and /explicar-rejeicao, compute recall@k/MRR/faithfulness, write docs/resultados.md")


if __name__ == "__main__":
    main()
