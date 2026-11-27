---
name: wise-get-rates
version: 1.0.0
description: Fetch live Wise mid-market FX exchange rates
target_domain: api.wise.com
---

# wise-get-rates

Zero-LLM-Cost deterministic GhostSkill compiled for `api.wise.com`.

## Inputs
- `source` (string, required): Source currency code
- `target` (string, required): Target currency code

## Endpoints
- `GET /v1/rates`

## Usage
```bash
npx ghostskill run wise-get-rates --input '{}'
```
