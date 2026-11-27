---
name: paypal-create-order
version: 1.0.0
description: Create a PayPal checkout order with HITL approval
target_domain: api-m.paypal.com
---

# paypal-create-order

Zero-LLM-Cost deterministic GhostSkill compiled for `api-m.paypal.com`.

## Inputs
- `amount` (string, required): Order amount in USD

## Endpoints
- `POST /v2/checkout/orders`

## Usage
```bash
npx ghostskill run paypal-create-order --input '{}'
```
