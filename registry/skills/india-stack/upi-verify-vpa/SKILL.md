---
name: upi-verify-vpa
version: 1.0.0
description: Validate a UPI Virtual Payment Address (VPA) before payout
target_domain: api.razorpay.com
---

# upi-verify-vpa

Zero-LLM-Cost deterministic GhostSkill compiled for `api.razorpay.com`.

## Inputs
- `vpa` (string, required): UPI VPA address

## Endpoints
- `POST /v1/payments/validate/account`

## Usage
```bash
npx ghostskill run upi-verify-vpa --input '{}'
```
