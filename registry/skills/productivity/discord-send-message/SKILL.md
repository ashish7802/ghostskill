---
name: discord-send-message
version: 1.0.0
description: Post a message to a Discord channel via bot API
target_domain: discord.com
---

# discord-send-message

Zero-LLM-Cost deterministic GhostSkill compiled for `discord.com`.

## Inputs
- `content` (string, required): Message text

## Endpoints
- `POST /api/v10/channels/123456789/messages`

## Usage
```bash
npx ghostskill run discord-send-message --input '{}'
```
