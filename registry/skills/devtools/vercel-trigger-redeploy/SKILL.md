---
name: vercel-trigger-redeploy
version: 1.0.0
description: Trigger a Vercel deployment with HITL approval
target_domain: api.vercel.com
---

# vercel-trigger-redeploy

Zero-LLM-Cost deterministic GhostSkill compiled for `api.vercel.com`.

## Inputs
- `project_name` (string, required): Vercel project name

## Endpoints
- `POST /v13/deployments`

## Usage
```bash
npx ghostskill run vercel-trigger-redeploy --input '{}'
```
