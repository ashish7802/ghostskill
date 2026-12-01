---
name: shopify-list-products
version: 1.0.0
description: List products from a Shopify store deterministically
target_domain: example.myshopify.com
---

# shopify-list-products

Zero-LLM-Cost deterministic GhostSkill compiled for `example.myshopify.com`.

## Inputs
- `limit` (number, required): Max products to fetch

## Endpoints
- `GET /admin/api/2024-10/products.json`

## Usage
```bash
npx ghostskill run shopify-list-products --input '{}'
```
