import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { loadGhostSkillPackage } from "@ghostskill/core";
import { detectAgents } from "@ghostskill/installer";
import { MetricsStore } from "@ghostskill/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  const repoRoot = path.resolve(process.cwd(), "..", "..");
  const registryDir = path.join(repoRoot, "registry", "skills");

  const skills: Array<{
    category: string;
    slug: string;
    name: string;
    version: string;
    description: string;
    targetDomain: string;
    endpoints: Array<{
      path: string;
      methods: string[];
      require_human_approval: boolean;
      rate_limit?: string;
    }>;
  }> = [];

  const categories = await fs.readdir(registryDir, { withFileTypes: true }).catch(() => []);
  for (const cat of categories) {
    if (!cat.isDirectory()) continue;
    const catPath = path.join(registryDir, cat.name);
    const entries = await fs.readdir(catPath, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const pkg = await loadGhostSkillPackage(path.join(catPath, entry.name));
        skills.push({
          category: cat.name,
          slug: `${cat.name}/${entry.name}`,
          name: pkg.skillJson.name,
          version: pkg.skillJson.version,
          description: pkg.skillJson.description,
          targetDomain: pkg.skillJson.targetDomain,
          endpoints: pkg.permissions.allowed_endpoints,
        });
      } catch {
        // Skip invalid skill directories
      }
    }
  }

  const agents = await detectAgents();
  const metricsStore = new MetricsStore();
  const metrics = metricsStore.getSummary();
  const recentExecutions = metricsStore.getRecentExecutions(10);
  metricsStore.close();

  return NextResponse.json({
    skills,
    agents,
    metrics,
    recentExecutions,
  });
}
