---
name: asana-create-task
version: 1.0.0
description: Create a new task in an Asana project deterministically
target_domain: app.asana.com
---

# asana-create-task

Zero-LLM-Cost deterministic GhostSkill compiled for `app.asana.com`.

## Inputs
- `task_name` (string, required): Task title
- `project_id` (string, required): Asana project GID

## Endpoints
- `POST /api/1.0/tasks`

## Usage
```bash
npx ghostskill run asana-create-task --input '{}'
```
