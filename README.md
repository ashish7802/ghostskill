<div align="center">

<img src="assets/ghostskill-banner.jpg" alt="GhostSkill Banner" width="100%" />

<br />
<br />

# GhostSkill

**Turn any website, SaaS, or API-less web app into a Zero-LLM-Cost, Self-Healing MCP Server + AI Agent Skill in 30 seconds.**

[![CI](https://github.com/ashish7802/ghostskill/actions/workflows/ci.yml/badge.svg)](https://github.com/ashish7802/ghostskill/actions/workflows/ci.yml)
[![Registry Verification](https://github.com/ashish7802/ghostskill/actions/workflows/registry-check.yml/badge.svg)](https://github.com/ashish7802/ghostskill/actions/workflows/registry-check.yml)
[![GhostSkill Ready](https://img.shields.io/badge/GhostSkill-Ready-0969DA?style=flat-square&logo=github)](https://github.com/ashish7802/ghostskill)
[![Node.js >=20](https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Zero LLM Cost](https://img.shields.io/badge/Runtime%20Cost-%240.00%20LLM-10B981?style=flat-square)](#-why-ghostskill)

[Quick Start](#-30-second-quick-start) · [Architecture](#%EF%B8%8F-4-pillar-architecture) · [Security Firewall](#-permissionsyaml-security-firewall) · [Self-Healing](#-self-healing-drift-engine) · [GhostSkill Studio](#-ghostskill-studio-localhost4200) · [Registry](#-community-skill-registry)

</div>

---

## ⚡ Why GhostSkill?

<div align="center">
  <img src="assets/ghostskill-comparison.jpg" alt="Vision Agent 45.2s / $1.40 vs GhostSkill 0.3s / $0.00" width="100%" />
</div>

<br />

Autonomous coding and desktop agents run thousands of tasks every day, yet **90% of real-world websites, internal dashboards, and SaaS tools** either lack APIs or hide behind clunky web UIs.

Traditional vision-driven browser agents (Playwright MCP, screenshot loops) re-read the DOM and burn vision tokens on **every single run**. **GhostSkill records once via Chrome DevTools Protocol (CDP), compiles the underlying XHR/Fetch/GraphQL calls into deterministic TypeScript + an MCP server, and runs forever at `$0.00` LLM cost.**

| Capability | Vision Browser Agents | HAR / Reverse-API Scripts | **GhostSkill** |
| :--- | :--- | :--- | :--- |
| **Execution Speed** | 20–60 seconds / task | ~300ms | **~200–500ms** |
| **LLM Cost per Run** | `$0.30 – $2.00+` | `$0.00` | **`$0.00`** |
| **Endpoint / UI Drift** | Flaky on minor UI changes | Breaks silently; manual rewrite | **Single-shot LLM self-healing** |
| **Auth & Secrets** | Raw tokens in env/scripts | Exposed in HAR / shell scripts | **Auto-scrubbed to AES-256-GCM Vault** |
| **Security Guardrails** | Basic key pass-through | None | **Declarative `permissions.yaml` Firewall + HITL** |
| **Multi-Agent Support** | Runtime tool wrapper only | Isolated CLI scripts | **1-Command Install (Claude, Cursor, Gemini, Codex, Windsurf, OpenClaw)** |

---

## 🚀 30-Second Quick Start

### 1. Install a Verified Registry Skill (Zero Config)

```bash
npx ghostskill add payments/stripe-refund
```

GhostSkill automatically detects your installed AI agents (`~/.claude.json`, `.cursor/mcp.json`, `~/.gemini/settings.json`, `~/.codex/mcp.json`, Windsurf, OpenClaw) and wires the MCP server + `SKILL.md` without overwriting your existing config.

### 2. Record Any Live Website & Compile

```bash
# 1. Record a web workflow via Playwright CDP (auto-scrubs auth & parameterizes inputs)
npx ghostskill record https://app.example.com --name create-invoice

# 2. Run deterministically (~300ms, $0.00 LLM cost)
npx ghostskill run create-invoice --input '{"customer_email":"ada@example.com","amount":4900}'

# 3. Launch the local visual dashboard on http://localhost:4200
npx ghostskill studio
```

---

## 🏗️ 4-Pillar Architecture

```mermaid
flowchart TD
    A["1. Ghost Recorder (CDP)<br/>npx ghostskill record &lt;url&gt;"] --> B["2. Deterministic Compiler (.ghostskill)<br/>runner.ts | skill.json | SKILL.md | mcp-server.ts | permissions.yaml"]
    B --> C["3a. Deterministic Engine<br/>$0.00 LLM Cost • ~300ms"]
    B --> D["3b. Self-Healing Drift Engine<br/>Single-Shot LLM Patch on 400/404/422"]
    C --> E["4. Permission Firewall & Universal Installer<br/>Claude Code • Cursor • Gemini CLI • Codex • Windsurf • OpenClaw"]
    D --> E
```

1. **Ghost Recorder (`@ghostskill/recorder`)**: Attaches Playwright to a Chrome DevTools Protocol (`Network.*` & `DOM.*`) session, filters out static assets/analytics noise, scrubs `Authorization`/`Cookie`/`x-csrf-token` headers into encrypted keychain references, captures DOM `change` fallbacks, and parameterizes inputs into `{{variables}}`.
2. **Deterministic Compiler (`@ghostskill/compiler`)**: Compiles recorded traces into a portable, human-readable `.ghostskill/` package.
3. **Runtime & Security Firewall (`@ghostskill/runtime`)**: Executes compiled steps via `FirewallProxy`, enforcing domain allowlists, path globs, HTTP methods, sliding-window rate limits, and Human-in-the-Loop (HITL) approvals while tracking latency & `$1.40/run` savings in SQLite (`node:sqlite`).
4. **Self-Healing Drift Engine (`@ghostskill/healer`)**: Intercepts `400`, `404`, and `422` responses as structured `DRIFT_DETECTED` events, invokes a single-shot LLM repair worker (Ollama, Gemini, Anthropic Claude, or OpenAI), validates against `verify.test.ts` (rolling back on failure), bumps the patch version, and locks back into `$0.00` execution.

---

## 📦 The `.ghostskill/` Standard

Every compiled skill is a self-contained, auditable directory:

```text
.ghostskill/
├── skill.json          # Zod-validated metadata, input/output JSON schemas & endpoints
├── runner.ts           # Zero-cost deterministic HTTP/Fetch replay script
├── SKILL.md            # Portable agent instructions (Claude Code, Cursor, OpenClaw)
├── mcp-server.ts       # Auto-generated @modelcontextprotocol/sdk stdio MCP server
├── permissions.yaml    # Declarative security firewall & HITL manifest
└── verify.test.ts      # Self-contained contract & manifest verification suite
```

### 🔒 `permissions.yaml` Security Firewall

Every skill ships with explicit least-privilege guardrails enforced by `FirewallProxy` at runtime:

```yaml
version: "1.0"
skill_name: "stripe-refund"
target_domain: "api.stripe.com"
allowed_endpoints:
  - path: "/v1/refunds"
    methods: ["POST"]
    require_human_approval: true
    rate_limit: "30/minute"
data_redaction:
  strip_headers: ["Authorization", "Cookie"]
  mask_payload_keys: ["card_number", "cvc", "ssn", "password"]
local_storage:
  keychain_namespace: "ghostskill.stripe-refund"
```

---

## 🛠️ CLI Reference

| Command | Description |
| :--- | :--- |
| `ghostskill record <url> -n <name>` | Launch Playwright CDP recorder, scrub secrets, and compile `.ghostskill/` |
| `ghostskill compile <trace.json> -o <dir>` | Compile a saved CDP trace JSON into a `.ghostskill/` package |
| `ghostskill add <source>` | Install a registry or local skill across all detected AI agents |
| `ghostskill run <skill> -i '<json>'` | Execute a compiled skill deterministically (`--auto-approve` for HITL) |
| `ghostskill heal <skillDir>` | Run single-shot LLM self-healing repair on a drifted skill |
| `ghostskill verify <skillDir>` | Validate `skill.json`, `permissions.yaml`, and required files |
| `ghostskill publish <skillDir>` | Validate a skill and generate a pre-filled GitHub Registry PR link |
| `ghostskill list` | Inspect detected AI agent configs and installed GhostSkills |
| `ghostskill studio` | Launch GhostSkill Studio on `http://localhost:4200` |

---

## 🖥️ GhostSkill Studio (`localhost:4200`)

Launch the local-first Next.js 15 dashboard with `npx ghostskill studio` (or `npm run studio`):

- **Savings & Efficiency Metrics**: Live total runs, average execution latency, `$1.40/run` savings counter, and self-healed drift count backed by local SQLite.
- **Interactive Firewall Board**: Review and toggle `HITL On / Off` (`require_human_approval`) per endpoint directly in `permissions.yaml`.
- **1-Click Registry Installer**: Browse verified skills and install them into your detected AI agents directly from the browser.

---

## 🌍 Community Skill Registry

30 verified flagship skills live under [`registry/skills/`](registry/skills) across 5 categories (`payments`, `devtools`, `productivity`, `ecommerce`, `india-stack`):

| Category | Skill | Target Domain |
| :--- | :--- | :--- |
| `payments` | [`payments/stripe-refund`](registry/skills/payments/stripe-refund) | `api.stripe.com` |
| `payments` | [`payments/razorpay-payment-link`](registry/skills/payments/razorpay-payment-link) | `api.razorpay.com` |
| `devtools` | [`devtools/github-create-issue`](registry/skills/devtools/github-create-issue) | `api.github.com` |
| `india-stack` | [`india-stack/gst-verify`](registry/skills/india-stack/gst-verify) | `services.gst.gov.in` |
| `ecommerce` | [`ecommerce/shopify-get-orders`](registry/skills/ecommerce/shopify-get-orders) | `my-store.myshopify.com` |
| `productivity` | [`productivity/linear-create-issue`](registry/skills/productivity/linear-create-issue) | `api.linear.app` |

### Contributing a Skill

```bash
# 1. Record or compile your skill into registry/skills/<category>/<skill-name>
# 2. Verify locally
npm run registry:check

# 3. Generate a pre-filled PR
npx ghostskill publish registry/skills/<category>/<skill-name> --category <category>
```

---

## 🧑‍💻 Monorepo Development

```text
ghostskill/
├── .github/workflows/      # ci.yml & registry-check.yml
├── apps/studio/            # GhostSkill Studio (Next.js 15, localhost:4200)
├── packages/
│   ├── core/               # Zod schemas & .ghostskill package loader
│   ├── recorder/           # Playwright CDP interceptor & auth scrubber
│   ├── compiler/           # Trace -> TypeScript / MCP / SKILL.md compiler
│   ├── runtime/            # FirewallProxy, KeychainStore, MetricsStore
│   ├── healer/             # Self-healing drift repair (Ollama/Gemini/Claude/OpenAI)
│   ├── installer/          # Multi-agent config auto-detector & installer
│   └── cli/                # `ghostskill` CLI entrypoint
├── registry/skills/        # Community-verified .ghostskill packages
├── scripts/                # Registry seed & verification scripts
└── tests/                  # End-to-end Vitest suite
```

Run the full local verification pipeline:

```bash
npm install
npm run build
npm run typecheck
npm test
npm run registry:check
```

---

<div align="center">
  Built by <a href="https://github.com/ashish7802">Ashish Yadav (ashish7802)</a> · If GhostSkill saved you tokens or time, give it a ⭐!
</div>
