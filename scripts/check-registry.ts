import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { loadGhostSkillPackage } from "../packages/core/src/index.js";

const execFileAsync = promisify(execFile);

async function main() {
  const registryDir = path.resolve("registry", "skills");
  const categories = await fs.readdir(registryDir, { withFileTypes: true });
  let count = 0;

  for (const cat of categories) {
    if (!cat.isDirectory()) continue;
    const catDir = path.join(registryDir, cat.name);
    const skills = await fs.readdir(catDir, { withFileTypes: true });
    for (const entry of skills) {
      if (!entry.isDirectory()) continue;
      const skillDir = path.join(catDir, entry.name);
      const pkg = await loadGhostSkillPackage(skillDir);
      await execFileAsync(process.execPath, ["--import", "tsx", pkg.verifyTestPath], {
        cwd: skillDir,
        timeout: 15_000,
      });
      console.log(`OK: ${cat.name}/${entry.name} (${pkg.skillJson.name} v${pkg.skillJson.version})`);
      count++;
    }
  }

  if (count === 0) {
    throw new Error("No skills found in registry/skills");
  }
  console.log(`\nVerified ${count} registry skills.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
