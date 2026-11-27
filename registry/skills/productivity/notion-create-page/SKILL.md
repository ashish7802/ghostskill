---
name: notion-create-page
version: 1.0.0
description: Create a Notion database page deterministically
target_domain: api.notion.com
---

# notion-create-page

Zero-LLM-Cost deterministic GhostSkill compiled for `api.notion.com`.

## Inputs
- `database_id` (string, required): Notion database ID
- `title` (string, required): Page title

## Endpoints
- `POST /v1/pages`

## Usage
```bash
npx ghostskill run notion-create-page --input '{}'
```
