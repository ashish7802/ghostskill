---
name: github-list-prs
version: 1.0.0
description: List open pull requests for a GitHub repository
target_domain: api.github.com
---

# github-list-prs

Zero-LLM-Cost deterministic GhostSkill compiled for `api.github.com`.

## Inputs
- `state` (string, required): PR state (open, closed, all)

## Endpoints
- `GET /repos/ashish7802/ghostskill/pulls`

## Usage
```bash
npx ghostskill run github-list-prs --input '{}'
```
