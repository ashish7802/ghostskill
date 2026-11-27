---
name: shiprocket-create-order
version: 1.0.0
description: Create a Shiprocket fulfillment shipment order
target_domain: apiv2.shiprocket.in
---

# shiprocket-create-order

Zero-LLM-Cost deterministic GhostSkill compiled for `apiv2.shiprocket.in`.

## Inputs
- `order_id` (string, required): Order reference ID
- `pincode` (string, required): Delivery pincode

## Endpoints
- `POST /v1/external/orders/create/adhoc`

## Usage
```bash
npx ghostskill run shiprocket-create-order --input '{}'
```
