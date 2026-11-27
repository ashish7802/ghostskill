---
name: airtable-list-records
version: 1.0.0
description: List records from an Airtable base table
target_domain: api.airtable.com
---

# airtable-list-records

Zero-LLM-Cost deterministic GhostSkill compiled for `api.airtable.com`.

## Inputs
- `maxRecords` (number, required): Max records to fetch

## Endpoints
- `GET /v0/app123/Leads`

## Usage
```bash
npx ghostskill run airtable-list-records --input '{}'
```
