import fs from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import {
  PermissionsYamlSchema,
  SkillJsonSchema,
  type PermissionsYaml,
  type SkillJson,
} from "./schemas.js";

export interface LoadedGhostSkillPackage {
  dir: string;
  skillJson: SkillJson;
  permissions: PermissionsYaml;
  skillMd: string;
  runnerPath: string;
  mcpServerPath: string;
  verifyTestPath: string;
}

export const REQUIRED_SKILL_FILES = [
  "skill.json",
  "permissions.yaml",
  "SKILL.md",
  "runner.ts",
  "mcp-server.ts",
  "verify.test.ts",
] as const;

export async function loadGhostSkillPackage(skillDir: string): Promise<LoadedGhostSkillPackage> {
  const absDir = path.resolve(skillDir);
  for (const file of REQUIRED_SKILL_FILES) {
    const target = path.join(absDir, file);
    try {
      await fs.access(target);
    } catch {
      throw new Error(`Missing required .ghostskill file: ${target}`);
    }
  }

  const rawSkillJson = await fs.readFile(path.join(absDir, "skill.json"), "utf8");
  const skillJson = SkillJsonSchema.parse(JSON.parse(rawSkillJson));

  const rawPerms = await fs.readFile(path.join(absDir, "permissions.yaml"), "utf8");
  const permissions = PermissionsYamlSchema.parse(YAML.parse(rawPerms));

  const skillMd = await fs.readFile(path.join(absDir, "SKILL.md"), "utf8");

  return {
    dir: absDir,
    skillJson,
    permissions,
    skillMd,
    runnerPath: path.join(absDir, "runner.ts"),
    mcpServerPath: path.join(absDir, "mcp-server.ts"),
    verifyTestPath: path.join(absDir, "verify.test.ts"),
  };
}

export function bumpPatchVersion(version: string): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version.trim());
  if (!match) {
    return "1.0.1";
  }
  const [, major, minor, patch] = match;
  return `${major}.${minor}.${Number(patch) + 1}`;
}
