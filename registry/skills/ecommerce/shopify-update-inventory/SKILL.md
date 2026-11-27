---
name: shopify-update-inventory
version: 1.0.0
description: Adjust Shopify inventory level with HITL approval
target_domain: my-store.myshopify.com
---

# shopify-update-inventory

Zero-LLM-Cost deterministic GhostSkill compiled for `my-store.myshopify.com`.

## Inputs
- `available` (number, required): New inventory count

## Endpoints
- `POST /admin/api/2025-01/inventory_levels/set.json`

## Usage
```bash
npx ghostskill run shopify-update-inventory --input '{}'
```
