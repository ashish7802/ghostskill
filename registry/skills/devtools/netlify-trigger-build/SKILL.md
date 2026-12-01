---
name: netlify-trigger-build
version: 1.0.0
description: Trigger a Netlify site deployment build via API
target_domain: api.netlify.com
---

# netlify-trigger-build

Zero-LLM-Cost deterministic GhostSkill compiled for `api.netlify.com`.

## Inputs
- `clear_cache` (boolean, required): Whether to clear build cache

## Endpoints
- `POST /api/v1/sites/site_123/builds`

## Usage
```bash
npx ghostskill run netlify-trigger-build --input '{}'
```
