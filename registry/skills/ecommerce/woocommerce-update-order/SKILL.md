---
name: woocommerce-update-order
version: 1.0.0
description: Update WooCommerce order fulfillment status
target_domain: shop.example.com
---

# woocommerce-update-order

Zero-LLM-Cost deterministic GhostSkill compiled for `shop.example.com`.

## Inputs
- `status` (string, required): Order status

## Endpoints
- `PUT /wp-json/wc/v3/orders/456`

## Usage
```bash
npx ghostskill run woocommerce-update-order --input '{}'
```
