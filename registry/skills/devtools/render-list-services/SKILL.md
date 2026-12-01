---
name: render-list-services
version: 1.0.0
description: List Render cloud services and their deployment status
target_domain: api.render.com
---

# render-list-services

Zero-LLM-Cost deterministic GhostSkill compiled for `api.render.com`.

## Inputs
- `limit` (number, required): Max services to return

## Endpoints
- `GET /v1/services`

## Usage
```bash
npx ghostskill run render-list-services --input '{}'
```
