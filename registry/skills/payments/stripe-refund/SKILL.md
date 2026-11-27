---
name: stripe-refund
version: 1.0.0
description: Create a deterministic Stripe refund via /v1/refunds (form-urlencoded) with HITL firewall
target_domain: api.stripe.com
---

# stripe-refund

Zero-LLM-Cost deterministic GhostSkill compiled for `api.stripe.com`.

## Inputs
- `charge_id` (string, required): Stripe Charge ID to refund
- `amount` (number, required): Refund amount in cents

## Endpoints
- `POST /v1/refunds`

## Usage
```bash
npx ghostskill run stripe-refund --input '{}'
```
