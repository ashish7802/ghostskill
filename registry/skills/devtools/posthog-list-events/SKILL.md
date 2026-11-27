---
name: posthog-list-events
version: 1.0.0
description: Fetch recent PostHog product analytics events
target_domain: app.posthog.com
---

# posthog-list-events

Zero-LLM-Cost deterministic GhostSkill compiled for `app.posthog.com`.

## Inputs
- `limit` (number, required): Max events to return

## Endpoints
- `GET /api/projects/1/events/`

## Usage
```bash
npx ghostskill run posthog-list-events --input '{}'
```
