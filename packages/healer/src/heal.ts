import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import {
  bumpPatchVersion,
  loadGhostSkillPackage,
  type DriftEvent,
} from "@ghostskill/core";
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
