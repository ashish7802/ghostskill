---
name: setu-aa-consent-status
version: 1.0.0
description: Check Account Aggregator consent status via Setu
target_domain: fiu-uat.setu.co
---

# setu-aa-consent-status

Zero-LLM-Cost deterministic GhostSkill compiled for `fiu-uat.setu.co`.

## Inputs
- `consent_id` (string, required): Setu AA consent ID

## Endpoints
- `GET /consents/param`

## Usage
```bash
npx ghostskill run setu-aa-consent-status --input '{}'
```
