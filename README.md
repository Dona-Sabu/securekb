# SecureKB

A security-hardened knowledge agent: it answers questions over documents with
citations, enforces per-user access control, and is tested against prompt-injection
attacks. Built with the Claude Agent SDK (TypeScript) plus a small fine-tuned guard
model (Python).

> Status: early work in progress. Results will be added as the evals are run.

## Plan
1. RAG baseline + retrieval evals
2. Agent + MCP retrieval server with citations
3. Security layer (ACLs, hooks, PII redaction) + attack suite
4. Fine-tuned guard model vs. prompt-only guard
5. Write-up: results table and "what didn't work"

## Layout
- `src/` - TypeScript agent, MCP server, retrieval
- `evals/` - RAG and attack test suites
- `training/` - Python fine-tuning code
- `docs/decisions/` - short notes on each design choice and why
- `data/` - local data (ignored by git when large or private)
