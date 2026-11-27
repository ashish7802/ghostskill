---
name: cloudflare-purge-cache
version: 1.0.0
description: Purge Cloudflare CDN cache for a zone
target_domain: api.cloudflare.com
---

# cloudflare-purge-cache

Zero-LLM-Cost deterministic GhostSkill compiled for `api.cloudflare.com`.

## Inputs
- `zone_id` (string, required): Cloudflare Zone ID

## Endpoints
- `POST /client/v4/zones/param/purge_cache`

## Usage
```bash
npx ghostskill run cloudflare-purge-cache --input '{}'
```
