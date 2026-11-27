---
name: supabase-run-sql
version: 1.0.0
description: Query Supabase REST table endpoint deterministically
target_domain: demo.supabase.co
---

# supabase-run-sql

Zero-LLM-Cost deterministic GhostSkill compiled for `demo.supabase.co`.

## Inputs
- `select` (string, required): Columns to select

## Endpoints
- `GET /rest/v1/users`

## Usage
```bash
npx ghostskill run supabase-run-sql --input '{}'
```
