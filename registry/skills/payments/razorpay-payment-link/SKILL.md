---
name: razorpay-payment-link
version: 1.0.0
description: Generate a Razorpay payment link deterministically
target_domain: api.razorpay.com
---

# razorpay-payment-link

Zero-LLM-Cost deterministic GhostSkill compiled for `api.razorpay.com`.

## Inputs
- `amount` (number, required): Amount in paise
- `description` (string, required): Payment link description

## Endpoints
- `POST /v1/payment_links`

## Usage
```bash
npx ghostskill run razorpay-payment-link --input '{}'
```
