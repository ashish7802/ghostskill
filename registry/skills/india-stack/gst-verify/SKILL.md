---
name: gst-verify
version: 1.0.0
description: Verify Indian GSTIN taxpayer registration details deterministically
target_domain: services.gst.gov.in
---

# gst-verify

Zero-LLM-Cost deterministic GhostSkill compiled for `services.gst.gov.in`.

## Inputs
- `gstin` (string, required): 15-character Indian GSTIN

## Endpoints
- `GET /services/api/search/taxpayer`

## Usage
```bash
npx ghostskill run gst-verify --input '{}'
```
