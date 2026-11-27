---
name: slack-post-message
version: 1.0.0
description: Post a message to a Slack channel
target_domain: slack.com
---

# slack-post-message

Zero-LLM-Cost deterministic GhostSkill compiled for `slack.com`.

## Inputs
- `channel` (string, required): Slack channel name or ID
- `text` (string, required): Message text

## Endpoints
- `POST /api/chat.postMessage`

## Usage
```bash
npx ghostskill run slack-post-message --input '{}'
```
