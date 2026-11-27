---
name: stripe-list-charges
version: 1.0.0
description: List recent Stripe charges deterministically at $0.00 LLM cost
target_domain: api.stripe.com
---

# stripe-list-charges

Zero-LLM-Cost deterministic GhostSkill compiled for `api.stripe.com`.

## Inputs
- `limit` (number, required): Max charges to return

## Endpoints
- `GET /v1/charges`

## Usage
```bash
npx ghostskill run stripe-list-charges --input '{}'
```
