---
name: linear-create-issue
version: 1.0.0
description: Create a Linear issue via GraphQL deterministically at $0.00 LLM cost
target_domain: api.linear.app
---

# linear-create-issue

Zero-LLM-Cost deterministic GhostSkill compiled for `api.linear.app`.

## Inputs
- `title` (string, required): Linear issue title
- `teamId` (string, required): Linear team ID

## Endpoints
- `POST /graphql`

## Usage
```bash
npx ghostskill run linear-create-issue --input '{}'
```
