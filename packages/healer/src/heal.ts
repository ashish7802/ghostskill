import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  bumpPatchVersion,
  loadGhostSkillPackage,
  type DriftEvent,
} from "@ghostskill/core";
import {
  DriftError,
  executeCompiledSteps,
  FirewallProxy,
  type CompiledHttpStep,
  type ExecuteCompiledStepsOptions,
} from "@ghostskill/runtime";
import { createRepairProviderFromEnv, type RepairProvider } from "./providers.js";

const execFileAsync = promisify(execFile);

export interface HealSkillOptions {
  skillDir: string;
  drift: DriftEvent;
  provider?: RepairProvider;
  verifyFn?: (skillDir: string) => Promise<boolean>;
}

export interface HealSkillResult {
  healed: boolean;
  previousVersion: string;
  newVersion: string;
  provider: string;
  error?: string;
}

function extractTypeScriptCode(raw: string): string {
  const fenceMatch = /```(?:typescript|ts)?\s*\n([\s\S]*?)```/i.exec(raw);
  if (fenceMatch) {
    return fenceMatch[1].trim() + "\n";
  }
  return raw.trim() + "\n";
}

async function defaultVerifyRunner(skillDir: string): Promise<boolean> {
  const verifyPath = path.join(skillDir, "verify.test.ts");
  try {
    await execFileAsync(process.execPath, ["--import", "tsx", verifyPath], {
      cwd: skillDir,
      timeout: 15_000,
    });
    return true;
  } catch {
    return false;
  }
}

export function buildRepairPrompt(args: {
  runnerCode: string;
  verifyCode: string;
  drift: DriftEvent;
}): string {
  return [
    "You are GhostSkill's single-shot self-healing compiler.",
    "A deterministic runner.ts script encountered API drift. Return ONLY the complete updated runner.ts TypeScript code.",
    "",
    "## Drift Event",
    JSON.stringify(args.drift, null, 2),
    "",
    "## Current runner.ts",
    "```ts",
    args.runnerCode,
    "```",
    "",
    "## Verification Harness (verify.test.ts)",
    "```ts",
    args.verifyCode,
    "```",
  ].join("\n");
}

export async function healSkill(options: HealSkillOptions): Promise<HealSkillResult> {
  const pkg = await loadGhostSkillPackage(options.skillDir);
  const provider = options.provider ?? createRepairProviderFromEnv();
  const originalRunner = await fs.readFile(pkg.runnerPath, "utf8");
  const verifyCode = await fs.readFile(pkg.verifyTestPath, "utf8");

  const prompt = buildRepairPrompt({
    runnerCode: originalRunner,
    verifyCode,
    drift: options.drift,
  });

  const rawSuggestion = await provider.repairRunner(prompt);
  const patchedCode = extractTypeScriptCode(rawSuggestion);

  if (!patchedCode.trim()) {
    return {
      healed: false,
      previousVersion: pkg.skillJson.version,
      newVersion: pkg.skillJson.version,
      provider: provider.name,
      error: "Repair provider returned empty code",
    };
  }

  await fs.writeFile(pkg.runnerPath, patchedCode, "utf8");
  const verifyFn = options.verifyFn ?? defaultVerifyRunner;
  let passed: boolean;
  try {
    passed = await verifyFn(pkg.dir);
  } catch (error) {
    await fs.writeFile(pkg.runnerPath, originalRunner, "utf8");
    throw error;
  }

  if (!passed) {
    await fs.writeFile(pkg.runnerPath, originalRunner, "utf8");
    return {
      healed: false,
      previousVersion: pkg.skillJson.version,
      newVersion: pkg.skillJson.version,
      provider: provider.name,
      error: "Candidate patch failed verification; rolled back runner.ts",
    };
  }

  const nextVersion = bumpPatchVersion(pkg.skillJson.version);
  const updatedSkillJson = {
    ...pkg.skillJson,
    version: nextVersion,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(
    path.join(pkg.dir, "skill.json"),
    JSON.stringify(updatedSkillJson, null, 2) + "\n",
    "utf8",
  );

  return {
    healed: true,
    previousVersion: pkg.skillJson.version,
    newVersion: nextVersion,
    provider: provider.name,
  };
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class BlockedReplayError extends Error {
  public readonly reason: string;
  public readonly skillName: string;
  public readonly endpoint: string;
  public readonly method: string;

  constructor(args: { reason: string; skillName: string; endpoint: string; method: string }) {
    super(`BLOCKED_REPLAY (${args.method} ${args.endpoint}): ${args.reason}`);
    this.name = "BlockedReplayError";
    this.reason = args.reason;
    this.skillName = args.skillName;
    this.endpoint = args.endpoint;
    this.method = args.method;
  }
}

export interface BlockedReplayLogEntry {
  skillName: string;
  method: string;
  endpoint: string;
  reason: string;
  timestamp: string;
}

export interface ExecuteWithSelfHealOptions {
  executeOptions: ExecuteCompiledStepsOptions;
  provider?: RepairProvider;
  verifyFn?: (skillDir: string) => Promise<boolean>;
  loadStepsAfterHeal?: (skillDir: string) => Promise<CompiledHttpStep[]>;
  onBlockedReplay?: (entry: BlockedReplayLogEntry) => void;
}

export async function executeWithSelfHeal(options: ExecuteWithSelfHealOptions) {
  const invocationKey = options.executeOptions.idempotencyKey ?? crypto.randomUUID();
  const initialOpts: ExecuteCompiledStepsOptions = {
    ...options.executeOptions,
    idempotencyKey: invocationKey,
  };

  try {
    return await executeCompiledSteps(initialOpts);
  } catch (err) {
    if (!(err instanceof DriftError)) {
      throw err;
    }

    const pkg = await loadGhostSkillPackage(options.executeOptions.skillDir);
    const method = err.drift.method.toUpperCase();
    const isWrite = WRITE_METHODS.has(method);

    if (isWrite) {
      const firewall = new FirewallProxy(pkg.permissions);
      const endpoint = firewall.findEndpoint(err.drift.endpoint, method);
      const hasIdempotencyKey = Boolean(endpoint?.idempotent && (err.idempotencyKey ?? invocationKey));

      if (!hasIdempotencyKey) {
        const reason =
          "Write action is not marked idempotent: true in permissions.yaml (no idempotency key); automatic self-heal replay blocked to prevent duplicate side effects.";
        const logEntry: BlockedReplayLogEntry = {
          skillName: pkg.skillJson.name,
          method,
          endpoint: err.drift.endpoint,
          reason,
          timestamp: new Date().toISOString(),
        };
        options.onBlockedReplay?.(logEntry);
        console.warn(`[GhostSkill][BLOCKED_REPLAY] ${method} ${err.drift.endpoint}: ${reason}`);

        const gate = options.executeOptions.onHumanApproval;
        if (!gate || !endpoint) {
          throw new BlockedReplayError({
            reason,
            skillName: pkg.skillJson.name,
            endpoint: err.drift.endpoint,
            method,
          });
        }
        const approved = await gate(endpoint, err.drift.endpoint, method);
        if (!approved) {
          throw new BlockedReplayError({
            reason: `${reason} Human approval denied.`,
            skillName: pkg.skillJson.name,
            endpoint: err.drift.endpoint,
            method,
          });
        }
      }
    }

    const healRes = await healSkill({
      skillDir: options.executeOptions.skillDir,
      drift: err.drift,
      provider: options.provider,
      verifyFn: options.verifyFn,
    });

    if (!healRes.healed) {
      throw new Error(healRes.error ?? "Self-healing repair failed; aborting replay.");
    }

    const nextSteps = options.loadStepsAfterHeal
      ? await options.loadStepsAfterHeal(options.executeOptions.skillDir)
      : options.executeOptions.steps;

    return executeCompiledSteps({
      ...initialOpts,
      steps: nextSteps,
      autoApprove: true,
      idempotencyKey: err.idempotencyKey ?? invocationKey,
    });
  }
}
