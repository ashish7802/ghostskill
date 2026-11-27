# GhostSkill

[![GhostSkill Ready](https://img.shields.io/badge/GhostSkill-Ready-0969DA?style=flat-square&logo=github)](https://ghostskill.dev)

Turn any website, SaaS, or API-less web app into a **Zero-LLM-Cost, Self-Healing MCP Server + AI Agent Skill** in 30 seconds.

## Architecture

1. **Ghost Recorder (`@ghostskill/recorder`)**: Captures Playwright CDP network traces, filters static/tracking noise, scrubs selected auth headers into a local encrypted vault, and parameterizes hinted inputs.
2. **Deterministic Compiler (`@ghostskill/compiler`)**: Compiles traces into `.ghostskill/` packages (`skill.json`, `runner.ts`, `SKILL.md`, `mcp-server.ts`, `permissions.yaml`, `verify.test.ts`).
3. **Runtime & Security Firewall (`@ghostskill/runtime`)**: Executes compiled skills without LLM calls while enforcing `permissions.yaml` (domain allowlists, method rules, rate limits, HITL approval, and response-payload redaction). Execution latency depends on the target service and network.
4. **Self-Healing Drift Engine (`@ghostskill/healer`)**: Detects API drift (`DRIFT_DETECTED`), supports single-shot repair providers (Ollama, Gemini, or OpenAI), and verifies before retaining a patch.
5. **Universal Installer (`@ghostskill/installer`) & Studio (`@ghostskill/studio`)**: Installs skills across Claude Code, Cursor, Gemini CLI, Codex CLI, Windsurf, and OpenClaw, with a local Next.js dashboard on `localhost:4200`.

## Implementation status and limitations

- The registry currently contains four example skills; the planned 50-skill seed set and community publishing workflow are not implemented.
- Studio currently provides a read-only registry, agent-detection, and metrics dashboard; the planned visual recorder, editable firewall board, and memory bridge are not implemented.
- The local credential vault uses AES-GCM but derives its encryption key from machine/user identifiers. It is not an OS credential-manager integration and should not be treated as secure against access by the same OS account.
- Healer patches are TypeScript code and are not executed in a security sandbox. Only use repair with trusted packages and providers; sandboxing and meaningful end-to-end patch verification remain outstanding.
- “$0 LLM cost” means the deterministic run itself makes no LLM call. Studio savings are estimates using a fixed comparison baseline, not measured savings; latency and growth targets in the blueprint have not been independently benchmarked or validated.

## Quick Start

```bash
npm install
npm run build
npm test
npm run registry:check
```

### CLI Commands

```bash
# Record a live workflow
npx ghostskill record https://app.example.com --name create-invoice

# Install a verified registry skill across detected AI agents
npx ghostskill add payments/stripe-refund

# Run a compiled skill deterministically ($0.00 LLM cost)
npx ghostskill run stripe-refund --input '{"charge_id":"ch_123","amount":500}'

# Launch GhostSkill Studio on http://localhost:4200
npx ghostskill studio
```

## Monorepo Structure

- `packages/core` — Zod schemas & `.ghostskill` package loader
- `packages/recorder` — Playwright CDP network/DOM interceptor & auth scrubber
- `packages/compiler` — `.ghostskill` package & MCP server code generator
- `packages/runtime` — `FirewallProxy`, encrypted `KeychainStore`, `MetricsStore`, and `executeCompiledSteps`
- `packages/healer` — Single-shot LLM drift repair & verification loop
- `packages/installer` — Multi-agent config auto-detector & installer
- `packages/cli` — `ghostskill` CLI entrypoint
- `apps/studio` — GhostSkill Studio Next.js 15 dashboard (`localhost:4200`)
- `registry/skills` — Community-verified `.ghostskill` packages
