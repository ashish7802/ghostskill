---
name: zerodha-kite-quote
version: 1.0.0
description: Fetch live NSE/BSE market quote via Zerodha Kite
target_domain: api.kite.trade
---

# zerodha-kite-quote

Zero-LLM-Cost deterministic GhostSkill compiled for `api.kite.trade`.

## Inputs
- `instrument` (string, required): Exchange:Symbol instrument

## Endpoints
- `GET /quote`

## Usage
```bash
npx ghostskill run zerodha-kite-quote --input '{}'
```
