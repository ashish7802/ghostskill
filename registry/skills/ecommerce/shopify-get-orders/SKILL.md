---
name: shopify-get-orders
version: 1.0.0
description: Fetch Shopify store orders deterministically without vision browser overhead
target_domain: my-store.myshopify.com
---

# shopify-get-orders

Zero-LLM-Cost deterministic GhostSkill compiled for `my-store.myshopify.com`.

## Inputs
- `status` (string, required): Order status filter (open, closed, any)

## Endpoints
- `GET /admin/api/2025-01/orders.json`

## Usage
```bash
npx ghostskill run shopify-get-orders --input '{}'
```
