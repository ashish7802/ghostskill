---
name: jira-create-ticket
version: 1.0.0
description: Create a Jira issue in a project
target_domain: your-domain.atlassian.net
---

# jira-create-ticket

Zero-LLM-Cost deterministic GhostSkill compiled for `your-domain.atlassian.net`.

## Inputs
- `project_key` (string, required): Jira project key
- `summary` (string, required): Issue summary

## Endpoints
- `POST /rest/api/3/issue`

## Usage
```bash
npx ghostskill run jira-create-ticket --input '{}'
```
