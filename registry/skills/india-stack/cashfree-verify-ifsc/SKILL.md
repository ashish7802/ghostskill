---
name: cashfree-verify-ifsc
version: 1.0.0
description: Verify an Indian bank IFSC code and fetch branch details
target_domain: api.cashfree.com
---

# cashfree-verify-ifsc

Zero-LLM-Cost deterministic GhostSkill compiled for `api.cashfree.com`.

## Inputs
- `ifsc` (string, required): 11-character bank IFSC code

## Endpoints
- `GET /verification/ifsc`

## Usage
```bash
npx ghostskill run cashfree-verify-ifsc --input '{}'
```
