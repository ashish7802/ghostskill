---
name: stripe-create-payment-link
version: 1.0.0
description: Create a Stripe Payment Link deterministically with HITL approval
target_domain: api.stripe.com
---

# stripe-create-payment-link

Zero-LLM-Cost deterministic GhostSkill compiled for `api.stripe.com`.

## Inputs
- `price_id` (string, required): Stripe Price ID
- `quantity` (number, required): Line item quantity

## Endpoints
- `POST /vparam/payment_links`

## Usage
```bash
npx ghostskill run stripe-create-payment-link --input '{}'
```
