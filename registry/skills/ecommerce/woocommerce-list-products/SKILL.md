---
name: woocommerce-list-products
version: 1.0.0
description: List WooCommerce catalog products deterministically
target_domain: shop.example.com
---

# woocommerce-list-products

Zero-LLM-Cost deterministic GhostSkill compiled for `shop.example.com`.

## Inputs
- `per_page` (number, required): Products per page

## Endpoints
- `GET /wp-json/wc/v3/products`

## Usage
```bash
npx ghostskill run woocommerce-list-products --input '{}'
```
