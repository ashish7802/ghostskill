---
name: vercel-list-deployments
version: 1.0.0
description: List recent Vercel deployments for a project
target_domain: api.vercel.com
---

# vercel-list-deployments

Zero-LLM-Cost deterministic GhostSkill compiled for `api.vercel.com`.

## Inputs
- `limit` (number, required): Number of deployments

## Endpoints
- `GET /v6/deployments`

## Usage
```bash
npx ghostskill run vercel-list-deployments --input '{}'
```
