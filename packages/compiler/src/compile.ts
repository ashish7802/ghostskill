import fs from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import {
  PermissionsYamlSchema,
  SkillJsonSchema,
  type PermissionsYaml,
  type RecordedNetworkEvent,
  type RecordedTrace,
  type SkillJson,
} from "@ghostskill/core";

export interface CompileOptions {
  trace: RecordedTrace;
  outputDir: string;
  description?: string;
  category?: string;
  author?: string;
  requireHumanApprovalForWrites?: boolean;
  idempotent?: boolean;
  idempotencyHeader?: string;
}

export interface CompiledSkillResult {
  outputDir: string;
  skillJson: SkillJson;
  permissions: PermissionsYaml;
  filesWritten: string[];
}

function buildInputJsonSchema(trace: RecordedTrace): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const [key, spec] of Object.entries(trace.parameters)) {
    properties[key] = {
      type: spec.type,
      description: spec.description || `Input parameter ${key}`,
    };
    if (spec.required) {
      required.push(key);
    }
  }

  return {
    type: "object",
    properties,
    required,
    additionalProperties: false,
  };
}

function buildOutputJsonSchema(events: RecordedNetworkEvent[]): Record<string, unknown> {
  const lastEvent = events[events.length - 1];
  if (lastEvent && lastEvent.responseBody && typeof lastEvent.responseBody === "object") {
    return {
      type: "object",
      properties: {
        status: { type: "number" },
        data: { type: "object" },
      },
      required: ["status", "data"],
    };
  }
  return {
    type: "object",
    properties: {
      status: { type: "number" },
      data: {},
    },
    required: ["status"],
  };
}

function buildPermissions(
  trace: RecordedTrace,
  requireApprovalForWrites: boolean,
  idempotent?: boolean,
  idempotencyHeader?: string,
): PermissionsYaml {
  const endpointMap = new Map<string, Set<RecordedNetworkEvent["method"]>>();
  for (const ev of trace.networkEvents) {
    let pathname = "/";
    try {
      pathname = new URL(ev.url.replace(/\{\{[^}]+\}\}/g, "param")).pathname;
    } catch {
      pathname = "/";
    }
    const existing = endpointMap.get(pathname) ?? new Set();
    existing.add(ev.method);
    endpointMap.set(pathname, existing);
  }

  const allowed_endpoints = Array.from(endpointMap.entries()).map(([epPath, methodsSet]) => {
    const methods = Array.from(methodsSet);
    const hasWrite = methods.some((m) => m === "POST" || m === "PUT" || m === "PATCH" || m === "DELETE");
    return {
      path: epPath,
      methods,
      require_human_approval: requireApprovalForWrites && hasWrite,
      rate_limit: "30/minute",
      idempotent: hasWrite ? (idempotent ?? false) : true,
      ...(hasWrite && idempotencyHeader ? { idempotency_header: idempotencyHeader } : {}),
    };
  });

  return PermissionsYamlSchema.parse({
    version: "1.0",
    skill_name: trace.name,
    target_domain: trace.targetDomain,
    allowed_endpoints,
    data_redaction: {
      strip_headers: ["Authorization", "Cookie"],
      mask_payload_keys: ["card_number", "cvc", "ssn", "password"],
    },
    local_storage: {
      keychain_namespace: `ghostskill.${trace.name}`,
    },
  });
}

function renderRunnerTs(trace: RecordedTrace): string {
  const primary = trace.networkEvents[trace.networkEvents.length - 1];
  const stepsJson = JSON.stringify(
    trace.networkEvents.map((ev) => ({
      id: ev.id,
      method: ev.method,
      url: ev.url,
      headers: ev.requestHeaders,
      body: ev.requestBody,
      expectedStatus: ev.status,
    })),
    null,
    2,
  );

  return `import path from "node:path";
import { fileURLToPath } from "node:url";
import { executeCompiledSteps, type CompiledHttpStep, type ExecuteCompiledStepsOptions } from "@ghostskill/runtime";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const COMPILED_STEPS: CompiledHttpStep[] = ${stepsJson};

export async function run(
  input: Record<string, unknown> = {},
  options: Omit<ExecuteCompiledStepsOptions, "skillDir" | "steps" | "input"> = {},
) {
  return executeCompiledSteps({
    skillDir: __dirname,
    steps: COMPILED_STEPS,
    input,
    ...options,
  });
}

if (import.meta.url === \`file://\${process.argv[1]}\`) {
  const rawArg = process.argv[2];
  const input = rawArg ? (JSON.parse(rawArg) as Record<string, unknown>) : {};
  run(input)
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }, null, 2));
      process.exit(1);
    });
}
`;
  void primary;
}

function renderMcpServerTs(skillJson: SkillJson): string {
  return `import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { run } from "./runner.js";

const server = new McpServer({
  name: ${JSON.stringify(`ghostskill-${skillJson.name}`)},
  version: ${JSON.stringify(skillJson.version)},
});

server.tool(
  ${JSON.stringify(skillJson.name.replace(/[^a-zA-Z0-9_-]/g, "_"))},
  ${JSON.stringify(skillJson.description || `Deterministic GhostSkill for ${skillJson.targetDomain}`)},
  {
    input: z.record(z.unknown()).default({}),
  },
  async ({ input }) => {
    const result = await run(input);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
`;
}

function renderSkillMd(skillJson: SkillJson, trace: RecordedTrace): string {
  const paramLines = Object.entries(trace.parameters)
    .map(([k, v]) => `- \`${k}\` (${v.type}${v.required ? ", required" : ""}): ${v.description}`)
    .join("\n");

  return `---
name: ${skillJson.name}
version: ${skillJson.version}
description: ${skillJson.description || `Zero-LLM-cost compiled skill for ${skillJson.targetDomain}`}
target_domain: ${skillJson.targetDomain}
---

# ${skillJson.name}

Zero-LLM-Cost deterministic GhostSkill compiled for \`${skillJson.targetDomain}\`.

## Inputs
${paramLines || "- None (no parameters required)"}

## Endpoints
${skillJson.endpoints.map((ep) => `- \`${ep.method} ${ep.path}\``).join("\n") || "- None recorded"}

## Usage
\`\`\`bash
npx ghostskill run ${skillJson.name} --input '{}'
\`\`\`
`;
}

function renderVerifyTestTs(skillJson: SkillJson): string {
  return `import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const skillJson = JSON.parse(fs.readFileSync(path.join(__dirname, "skill.json"), "utf8"));
assert.equal(skillJson.name, ${JSON.stringify(skillJson.name)});
assert.ok(skillJson.targetDomain, "targetDomain must be defined");
assert.ok(fs.existsSync(path.join(__dirname, "permissions.yaml")), "permissions.yaml must exist");
assert.ok(fs.existsSync(path.join(__dirname, "runner.ts")), "runner.ts must exist");
assert.ok(fs.existsSync(path.join(__dirname, "mcp-server.ts")), "mcp-server.ts must exist");
console.log("verify.test.ts passed for", skillJson.name);
`;
}

export async function compileTraceToSkill(options: CompileOptions): Promise<CompiledSkillResult> {
  const { trace, outputDir } = options;
  await fs.mkdir(outputDir, { recursive: true });

  const now = new Date().toISOString();
  const endpoints = trace.networkEvents.map((ev) => {
    let epPath = "/";
    try {
      epPath = new URL(ev.url.replace(/\{\{[^}]+\}\}/g, "param")).pathname;
    } catch {
      epPath = "/";
    }
    return {
      method: ev.method,
      url: ev.url,
      path: epPath,
    };
  });

  const skillJson = SkillJsonSchema.parse({
    name: trace.name,
    version: "1.0.0",
    description: options.description ?? `Compiled GhostSkill for ${trace.targetDomain}`,
    targetDomain: trace.targetDomain,
    category: options.category,
    author: options.author,
    inputSchema: buildInputJsonSchema(trace),
    outputSchema: buildOutputJsonSchema(trace.networkEvents),
    endpoints,
    authNamespace: `ghostskill.${trace.name}`,
    createdAt: now,
    updatedAt: now,
  });

  const stepsPayload = {
    steps: trace.networkEvents.map((ev) => ({
      id: ev.id,
      method: ev.method,
      url: ev.url,
      headers: ev.requestHeaders,
      body: ev.requestBody,
      expectedStatus: ev.status,
    })),
    domFallbacks: trace.domFallbacks,
  };

  const permissions = buildPermissions(
    trace,
    options.requireHumanApprovalForWrites ?? true,
    options.idempotent,
    options.idempotencyHeader,
  );
  const files: Record<string, string> = {
    "skill.json": JSON.stringify(skillJson, null, 2) + "\n",
    "steps.json": JSON.stringify(stepsPayload, null, 2) + "\n",
    "permissions.yaml": YAML.stringify(permissions),
    "SKILL.md": renderSkillMd(skillJson, trace),
    "runner.ts": renderRunnerTs(trace),
    "mcp-server.ts": renderMcpServerTs(skillJson),
    "verify.test.ts": renderVerifyTestTs(skillJson),
  };

  const filesWritten: string[] = [];
  for (const [filename, content] of Object.entries(files)) {
    const filePath = path.join(outputDir, filename);
    await fs.writeFile(filePath, content, "utf8");
    filesWritten.push(filePath);
  }

  return {
    outputDir,
    skillJson,
    permissions,
    filesWritten,
  };
}
