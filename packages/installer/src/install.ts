import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadGhostSkillPackage } from "@ghostskill/core";
import { detectAgents, type SupportedAgentId } from "./agents.js";

export interface InstallSkillOptions {
  source: string;
  registryRoot?: string;
  installRoot?: string;
  homeDir?: string;
  cwd?: string;
  agents?: SupportedAgentId[];
}

export interface InstallSkillResult {
  skillName: string;
  installedDir: string;
  configuredAgents: SupportedAgentId[];
}

async function resolveSkillSourceDir(source: string, registryRoot?: string): Promise<string> {
  const asPath = path.resolve(source);
  try {
    await fs.access(path.join(asPath, "skill.json"));
    return asPath;
  } catch {
    // Not a direct local skill directory; search registry
  }

  const root = registryRoot ?? path.resolve(process.cwd(), "registry", "skills");
  const directRegistry = path.join(root, source);
  try {
    await fs.access(path.join(directRegistry, "skill.json"));
    return directRegistry;
  } catch {
    // Search categories for matching folder or skill name
  }

  const categories = await fs.readdir(root, { withFileTypes: true }).catch(() => []);
  const normalizedTarget = source.includes("/") ? source.split("/").pop()! : source;

  for (const cat of categories) {
    if (!cat.isDirectory()) continue;
    const catDir = path.join(root, cat.name);
    const entries = await fs.readdir(catDir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === normalizedTarget || entry.name === source.replace("/", "-")) {
        const candidate = path.join(catDir, entry.name);
        try {
          await fs.access(path.join(candidate, "skill.json"));
          return candidate;
        } catch {
          // continue
        }
      }
    }
  }

  throw new Error(`Could not resolve skill "${source}" locally or in registry (${root}).`);
}

async function upsertMcpConfig(
  configPath: string,
  skillName: string,
  mcpServerPath: string,
): Promise<void> {
  await fs.mkdir(path.dirname(configPath), { recursive: true });
  let existing: Record<string, unknown> = {};
  try {
    const raw = await fs.readFile(configPath, "utf8");
    existing = JSON.parse(raw) as Record<string, unknown>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  const mcpServers =
    existing.mcpServers && typeof existing.mcpServers === "object"
      ? (existing.mcpServers as Record<string, unknown>)
      : {};

  mcpServers[`ghostskill-${skillName}`] = {
    command: "npx",
    args: ["tsx", mcpServerPath],
  };

  existing.mcpServers = mcpServers;
  await fs.writeFile(configPath, JSON.stringify(existing, null, 2) + "\n", "utf8");
}

export async function installSkill(options: InstallSkillOptions): Promise<InstallSkillResult> {
  const homeDir = options.homeDir ?? os.homedir();
  const cwd = options.cwd ?? process.cwd();
  const installRoot = options.installRoot ?? path.join(homeDir, ".ghostskill", "installed");

  const sourceDir = await resolveSkillSourceDir(options.source, options.registryRoot);
  const pkg = await loadGhostSkillPackage(sourceDir);

  const installedDir = path.join(installRoot, pkg.skillJson.name);
  await fs.mkdir(installedDir, { recursive: true });
  await fs.cp(sourceDir, installedDir, { recursive: true, force: true });

  const installedMcpPath = path.join(installedDir, "mcp-server.ts");
  const allAgents = await detectAgents(homeDir, cwd);
  const targets = options.agents
    ? allAgents.filter((a) => options.agents!.includes(a.id))
    : allAgents.filter((a) => a.detected);

  const configuredAgents: SupportedAgentId[] = [];
  for (const agent of targets) {
    if (agent.kind === "mcp-json") {
      await upsertMcpConfig(agent.configPath, pkg.skillJson.name, installedMcpPath);
    } else {
      const skillTarget = path.join(agent.configPath, pkg.skillJson.name);
      await fs.mkdir(skillTarget, { recursive: true });
      await fs.copyFile(path.join(installedDir, "SKILL.md"), path.join(skillTarget, "SKILL.md"));
    }
    configuredAgents.push(agent.id);
  }

  return {
    skillName: pkg.skillJson.name,
    installedDir,
    configuredAgents,
  };
}
