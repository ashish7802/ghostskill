import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export type SupportedAgentId =
  | "claude-code"
  | "cursor"
  | "gemini-cli"
  | "codex-cli"
  | "windsurf"
  | "openclaw";

export interface AgentTarget {
  id: SupportedAgentId;
  name: string;
  configPath: string;
  kind: "mcp-json" | "skills-dir";
  detected: boolean;
}

export function getAgentTargets(
  homeDir = os.homedir(),
  cwd = process.cwd(),
): Omit<AgentTarget, "detected">[] {
  return [
    {
      id: "claude-code",
      name: "Claude Code",
      configPath: path.join(homeDir, ".claude.json"),
      kind: "mcp-json",
    },
    {
      id: "cursor",
      name: "Cursor",
      configPath: path.join(cwd, ".cursor", "mcp.json"),
      kind: "mcp-json",
    },
    {
      id: "gemini-cli",
      name: "Gemini CLI",
      configPath: path.join(homeDir, ".gemini", "settings.json"),
      kind: "mcp-json",
    },
    {
      id: "codex-cli",
      name: "Codex CLI",
      configPath: path.join(homeDir, ".codex", "mcp.json"),
      kind: "mcp-json",
    },
    {
      id: "windsurf",
      name: "Windsurf",
      configPath: path.join(homeDir, ".codeium", "windsurf", "mcp_config.json"),
      kind: "mcp-json",
    },
    {
      id: "openclaw",
      name: "OpenClaw",
      configPath: path.join(homeDir, ".openclaw", "skills"),
      kind: "skills-dir",
    },
  ];
}

export async function detectAgents(
  homeDir = os.homedir(),
  cwd = process.cwd(),
): Promise<AgentTarget[]> {
  const targets = getAgentTargets(homeDir, cwd);
  const results: AgentTarget[] = [];

  for (const t of targets) {
    let detected = false;
    try {
      const stat = await fs.stat(t.configPath);
      detected = stat.isFile() || stat.isDirectory();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }
    results.push({ ...t, detected });
  }

  return results;
}
