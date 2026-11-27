---
name: hubspot-create-contact
version: 1.0.0
description: Create a CRM contact in HubSpot
target_domain: api.hubapi.com
---

# hubspot-create-contact

Zero-LLM-Cost deterministic GhostSkill compiled for `api.hubapi.com`.

## Inputs
- `email` (string, required): Contact email
- `firstname` (string, required): Contact first name

## Endpoints
- `POST /crm/v3/objects/contacts`

## Usage
```bash
npx ghostskill run hubspot-create-contact --input '{}'
```
