---
name: delhivery-track-shipment
version: 1.0.0
description: Track a Delhivery shipment by waybill number
target_domain: track.delhivery.com
---

# delhivery-track-shipment

Zero-LLM-Cost deterministic GhostSkill compiled for `track.delhivery.com`.

## Inputs
- `waybill` (string, required): Delhivery AWB waybill number

## Endpoints
- `GET /api/v1/packages/json/`

## Usage
```bash
npx ghostskill run delhivery-track-shipment --input '{}'
```
