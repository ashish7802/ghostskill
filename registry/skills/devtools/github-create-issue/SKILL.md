---
name: github-create-issue
version: 1.0.0
description: Create a GitHub issue in a repository with $0.00 LLM cost
target_domain: api.github.com
---

# github-create-issue

Zero-LLM-Cost deterministic GhostSkill compiled for `api.github.com`.

## Inputs
- `title` (string, required): Issue title
- `body` (string, required): Issue markdown body

## Endpoints
- `POST /repos/ashish7802/ghostskill/issues`

## Usage
```bash
npx ghostskill run github-create-issue --input '{}'
```
