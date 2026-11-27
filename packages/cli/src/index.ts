#!/usr/bin/env node
import { execFile, spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import * as p from "@clack/prompts";
import { Command } from "commander";
import { tsImport } from "tsx/esm/api";
import { compileTraceToSkill } from "@ghostskill/compiler";
import {
  loadGhostSkillPackage,
  RecordedTraceSchema,
  type AllowedEndpoint,
  type DomFallbackStep,
} from "@ghostskill/core";
import { BlockedReplayError, executeWithSelfHeal, healSkill } from "@ghostskill/healer";
import { detectAgents, installSkill } from "@ghostskill/installer";
import { recordSession } from "@ghostskill/recorder";
import {
  DriftError,
  executeCompiledSteps,
  KeychainStore,
  MetricsStore,
  type CompiledHttpStep,
} from "@ghostskill/runtime";

const execFileAsync = promisify(execFile);

const program = new Command();

program
  .name("ghostskill")
  .description("Turn any website into a Zero-LLM-Cost, Self-Healing MCP Server + AI Agent Skill")
  .version("1.0.0");

program
  .command("record <url>")
  .description("Record a web workflow using Playwright CDP and compile it into a .ghostskill package")
  .requiredOption("-n, --name <name>", "Skill name (e.g. create-invoice)")
  .option("-d, --duration <ms>", "Optional max recording window in ms (otherwise press Enter or close browser to stop)")
  .option("--headless", "Run browser in headless mode", false)
  .option("-o, --out <dir>", "Output directory")
  .action(async (url: string, opts: { name: string; duration?: string; headless: boolean; out?: string }) => {
    p.intro(`GhostSkill Recorder — ${opts.name}`);
    const s = p.spinner();
    s.start(
      opts.duration
        ? `Capturing CDP trace for ${url} (${opts.duration}ms)...`
        : `Recording ${url} — press Enter in terminal or close the browser when done...`,
    );

    try {
      const { trace, extractedSecrets } = await recordSession({
        url,
        name: opts.name,
        durationMs: opts.duration ? Number(opts.duration) : undefined,
        headless: opts.headless,
      });

      const keychain = new KeychainStore();
      const ns = `ghostskill.${opts.name}`;
      for (const [k, v] of Object.entries(extractedSecrets)) {
        await keychain.setSecret(ns, k, v);
      }

      const outDir = path.resolve(opts.out ?? path.join(".ghostskill", opts.name));
      await compileTraceToSkill({ trace, outputDir: outDir });
      await fs.writeFile(path.join(outDir, "trace.json"), JSON.stringify(trace, null, 2), "utf8");

      s.stop(`Compiled ${trace.networkEvents.length} API calls into ${outDir}`);
      p.outro("Run deterministically with $0.00 LLM cost!");
    } catch (err) {
      s.stop("Recording failed");
      p.log.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    }
  });

program
  .command("compile <traceFile>")
  .description("Compile a recorded trace.json into a .ghostskill package")
  .requiredOption("-o, --out <dir>", "Output .ghostskill directory")
  .action(async (traceFile: string, opts: { out: string }) => {
    const raw = await fs.readFile(path.resolve(traceFile), "utf8");
    const trace = RecordedTraceSchema.parse(JSON.parse(raw));
    const res = await compileTraceToSkill({ trace, outputDir: path.resolve(opts.out) });
    p.log.success(`Compiled ${res.skillJson.name} -> ${res.outputDir}`);
  });

program
  .command("add <source>")
  .description("Install a GhostSkill from registry or local path across detected AI agents")
  .action(async (source: string) => {
    p.intro(`Installing GhostSkill: ${source}`);
    const res = await installSkill({ source });
    p.log.success(`Installed ${res.skillName} to ${res.installedDir}`);
    if (res.configuredAgents.length > 0) {
      p.log.info(`Configured agents: ${res.configuredAgents.join(", ")}`);
    } else {
      p.log.warn("No local agent configs detected; installed to ~/.ghostskill/installed");
    }
    p.outro("Ready!");
  });

program
  .command("run <skill>")
  .description("Execute a compiled GhostSkill deterministically ($0.00 LLM cost)")
  .option("-i, --input <json>", "JSON input parameters", "{}")
  .option("--auto-approve", "Auto-approve HITL endpoints", false)
  .option("--heal", "Attempt single-shot self-healing on drift (only replays idempotent writes)", false)
  .action(async (skill: string, opts: { input: string; autoApprove: boolean; heal: boolean }) => {
    const installedCandidate = path.join(os.homedir(), ".ghostskill", "installed", skill);
    let skillDir = path.resolve(skill);
    try {
      await fs.access(path.join(skillDir, "runner.ts"));
    } catch {
      skillDir = installedCandidate;
    }

    const pkg = await loadGhostSkillPackage(skillDir);
    const input = JSON.parse(opts.input) as Record<string, unknown>;
    const metrics = new MetricsStore();
    const runOptions = {
      autoApprove: opts.autoApprove,
      metrics,
      onHumanApproval: async (_ep: AllowedEndpoint, url: string, method: string) => {
        if (!process.stdin.isTTY) {
          return false;
        }
        const confirmed = await p.confirm({
          message: `Allow HITL request ${method} ${url}?`,
        });
        return confirmed === true;
      },
    };

    try {
      const stepsPath = path.join(pkg.dir, "steps.json");
      let result: unknown;
      try {
        const rawSteps = await fs.readFile(stepsPath, "utf8");
        const parsedSteps = JSON.parse(rawSteps) as {
          steps: CompiledHttpStep[];
          domFallbacks?: DomFallbackStep[];
        };
        const execOpts = {
          skillDir: pkg.dir,
          steps: parsedSteps.steps,
          domFallbacks: parsedSteps.domFallbacks,
          enableDomFallback: Boolean(parsedSteps.domFallbacks?.length),
          input,
          ...runOptions,
        };
        result = opts.heal
          ? await executeWithSelfHeal({
              executeOptions: execOpts,
              onBlockedReplay: (entry) => p.log.warn(`BLOCKED_REPLAY: ${entry.reason}`),
            })
          : await executeCompiledSteps(execOpts);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
          throw err;
        }
        const mod = (await tsImport(pkg.runnerPath, import.meta.url)) as {
          run: (input: Record<string, unknown>, options?: typeof runOptions) => Promise<unknown>;
        };
        result = await mod.run(input, runOptions);
      }
      console.log(JSON.stringify(result, null, 2));
    } catch (err) {
      if (err instanceof BlockedReplayError) {
        p.log.error(err.message);
      } else if (err instanceof DriftError) {
        p.log.warn(`DRIFT_DETECTED: ${err.drift.message}`);
        p.log.info(`Run: ghostskill heal ${skillDir}`);
      } else {
        p.log.error(err instanceof Error ? err.message : String(err));
      }
      process.exit(1);
    } finally {
      metrics.close();
    }
  });

program
  .command("heal <skillDir>")
  .description("Run single-shot LLM self-healing repair on a drifted GhostSkill")
  .action(async (skillDir: string) => {
    const absDir = path.resolve(skillDir);
    const pkg = await loadGhostSkillPackage(absDir);
    const res = await healSkill({
      skillDir: absDir,
      drift: {
        code: "DRIFT_DETECTED",
        skillName: pkg.skillJson.name,
        endpoint: pkg.skillJson.endpoints[0]?.url ?? pkg.skillJson.targetDomain,
        method: pkg.skillJson.endpoints[0]?.method ?? "GET",
        message: "Manual heal triggered via CLI",
        timestamp: new Date().toISOString(),
      },
    });
    if (res.healed) {
      p.log.success(`Healed ${pkg.skillJson.name}: ${res.previousVersion} -> ${res.newVersion}`);
    } else {
      p.log.error(res.error ?? "Heal failed");
      process.exit(1);
    }
  });

program
  .command("verify <skillDir>")
  .description("Validate a .ghostskill package manifest, firewall rules, and verify.test.ts")
  .action(async (skillDir: string) => {
    const absDir = path.resolve(skillDir);
    const pkg = await loadGhostSkillPackage(absDir);
    const require = createRequire(import.meta.url);
    const tsxLoaderUrl = pathToFileURL(require.resolve("tsx")).href;
    await execFileAsync(process.execPath, ["--import", tsxLoaderUrl, pkg.verifyTestPath], {
      cwd: pkg.dir,
      timeout: 15_000,
    });
    p.log.success(
      `Verified ${pkg.skillJson.name} v${pkg.skillJson.version} (${pkg.permissions.allowed_endpoints.length} firewall rules, verify.test.ts passed)`,
    );
  });

program
  .command("publish <skillDir>")
  .description("Validate a local .ghostskill package and generate a pre-filled GitHub Registry PR link")
  .option("-c, --category <category>", "Registry category (devtools, ecommerce, india-stack, payments, productivity)", "devtools")
  .action(async (skillDir: string, opts: { category: string }) => {
    const absDir = path.resolve(skillDir);
    const pkg = await loadGhostSkillPackage(absDir);
    const title = encodeURIComponent(`feat(registry): add ${opts.category}/${pkg.skillJson.name}`);
    const body = encodeURIComponent(
      `## New GhostSkill Submission\n- **Name**: ${pkg.skillJson.name}\n- **Category**: ${opts.category}\n- **Target Domain**: ${pkg.skillJson.targetDomain}\n- **Version**: ${pkg.skillJson.version}\n`,
    );
    const prUrl = `https://github.com/ashish7802/ghostskill/compare/main...main?quick_pull=1&title=${title}&body=${body}`;
    p.log.success(`Validated ${pkg.skillJson.name} v${pkg.skillJson.version}`);
    p.log.info(`Open PR URL: ${prUrl}`);
  });

program
  .command("list")
  .description("List detected AI agents and installed GhostSkills")
  .action(async () => {
    const agents = await detectAgents();
    p.intro("GhostSkill Environment");
    for (const a of agents) {
      p.log.step(`${a.name}: ${a.detected ? "detected" : "not found"} (${a.configPath})`);
    }
    const installedDir = path.join(os.homedir(), ".ghostskill", "installed");
    const installed = await fs.readdir(installedDir).catch(() => []);
    p.outro(`Installed skills: ${installed.length > 0 ? installed.join(", ") : "none"}`);
  });

program
  .command("studio")
  .description("Launch GhostSkill Studio local dashboard on localhost:4200")
  .option("-p, --port <port>", "Port number", "4200")
  .action((opts: { port: string }) => {
    p.log.info(`Starting GhostSkill Studio on http://localhost:${opts.port}...`);
    const child = spawn("npm", ["--workspace=@ghostskill/studio", "run", "dev", "--", "-p", opts.port], {
      stdio: "inherit",
      shell: true,
    });
    child.on("exit", (code) => process.exit(code ?? 0));
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err);
  process.exit(1);
});
