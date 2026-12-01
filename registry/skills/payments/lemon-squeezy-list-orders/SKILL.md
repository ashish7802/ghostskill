---
name: lemon-squeezy-list-orders
version: 1.0.0
description: List recent Lemon Squeezy orders at $0.00 LLM cost
target_domain: api.lemonsqueezy.com
---

# lemon-squeezy-list-orders

Zero-LLM-Cost deterministic GhostSkill compiled for `api.lemonsqueezy.com`.

## Inputs
- `page_size` (number, required): Number of orders per page

## Endpoints
- `GET /v1/orders`

## Usage
```bash
npx ghostskill run lemon-squeezy-list-orders --input '{}'
```
