---
name: razorpay-fetch-payment
version: 1.0.0
description: Fetch Razorpay payment status by payment ID
target_domain: api.razorpay.com
---

# razorpay-fetch-payment

Zero-LLM-Cost deterministic GhostSkill compiled for `api.razorpay.com`.

## Inputs
- `payment_id` (string, required): Razorpay payment ID

## Endpoints
- `GET /v1/payments/param`

## Usage
```bash
npx ghostskill run razorpay-fetch-payment --input '{}'
```
