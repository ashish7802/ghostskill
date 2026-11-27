import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { compileTraceToSkill } from "../packages/compiler/src/index.js";
import { loadGhostSkillPackage } from "../packages/core/src/index.js";
import { BlockedReplayError, executeWithSelfHeal, healSkill } from "../packages/healer/src/index.js";
import { detectAgents, installSkill } from "../packages/installer/src/index.js";
import {
  buildTraceFromCapturedEvents,
  isNoiseRequest,
  scrubAuthHeaders,
} from "../packages/recorder/src/index.js";
import {
  DriftError,
  FirewallError,
  FirewallProxy,
  KeychainStore,
  MetricsStore,
  executeCompiledSteps,
} from "../packages/runtime/src/index.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe("GhostSkill End-to-End Architecture", () => {
  it("filters noise, scrubs auth secrets, and parameterizes captured traces", () => {
    expect(isNoiseRequest("https://cdn.example.com/logo.png", "image")).toBe(true);
    expect(isNoiseRequest("https://www.google-analytics.com/g/collect", "fetch")).toBe(true);
    expect(isNoiseRequest("https://api.stripe.com/v1/refunds", "fetch")).toBe(false);

    const scrubbed = scrubAuthHeaders(
      { Authorization: "Bearer sk_secret_123", "Content-Type": "application/json" },
      "ghostskill.stripe-refund",
    );
    expect(scrubbed.scrubbedHeaders.Authorization).toBe(
      "{{keychain:ghostskill.stripe-refund:authorization}}",
    );
    expect(scrubbed.extractedSecrets.authorization).toBe("Bearer sk_secret_123");

    const { trace, extractedSecrets } = buildTraceFromCapturedEvents({
      name: "stripe-refund",
      targetUrl: "https://api.stripe.com/v1/refunds",
      hints: [{ name: "charge_id", value: "ch_999", description: "Charge ID" }],
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://cdn.stripe.com/app.css",
          method: "GET",
          resourceType: "stylesheet",
          status: 200,
        },
        {
          id: "2",
          timestamp: new Date().toISOString(),
          url: "https://api.stripe.com/v1/refunds",
          method: "POST",
          resourceType: "fetch",
          requestHeaders: { Authorization: "Bearer sk_secret_123" },
          requestBody: { charge: "ch_999", amount: 500 },
          status: 200,
          responseBody: { id: "re_123", status: "succeeded" },
        },
      ],
    });

    expect(trace.networkEvents).toHaveLength(1);
    expect(trace.networkEvents[0].requestBody).toEqual({
      charge: "{{charge_id}}",
      amount: 500,
    });
    expect(extractedSecrets.authorization).toBe("Bearer sk_secret_123");
  });

  it("compiles a trace into a valid .ghostskill package and executes deterministically", async () => {
    const tmp = await makeTempDir("ghostskill-compile-");
    const skillDir = path.join(tmp, "stripe-refund");

    const { trace } = buildTraceFromCapturedEvents({
      name: "stripe-refund",
      targetUrl: "https://api.stripe.com/v1/refunds",
      hints: [{ name: "charge_id", value: "ch_123", description: "Charge ID" }],
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.stripe.com/v1/refunds",
          method: "POST",
          requestHeaders: { Authorization: "Bearer sk_test" },
          requestBody: { charge: "ch_123" },
          status: 200,
          responseBody: { ok: true },
        },
      ],
    });

    await compileTraceToSkill({ trace, outputDir: skillDir });
    const pkg = await loadGhostSkillPackage(skillDir);
    expect(pkg.skillJson.name).toBe("stripe-refund");
    expect(pkg.permissions.allowed_endpoints[0].require_human_approval).toBe(true);

    const keychain = new KeychainStore(path.join(tmp, "vault"));
    await keychain.setSecret("ghostskill.stripe-refund", "authorization", "Bearer real_secret");

    const metrics = new MetricsStore(path.join(tmp, "metrics.db"));
    let capturedAuth = "";

    const result = await executeCompiledSteps({
      skillDir,
      keychain,
      metrics,
      autoApprove: true,
      input: { charge_id: "ch_abc" },
      steps: [
        {
          id: "1",
          method: "POST",
          url: "https://api.stripe.com/v1/refunds",
          headers: { Authorization: "{{keychain:ghostskill.stripe-refund:authorization}}" },
          body: { charge: "{{charge_id}}" },
          expectedStatus: 200,
        },
      ],
      fetchImpl: async (_url, init) => {
        capturedAuth = (init?.headers as Record<string, string>).Authorization;
        return new Response(JSON.stringify({ refunded: true }), { status: 200 });
      },
    });

    expect(capturedAuth).toBe("Bearer real_secret");
    expect(result.llmCostUsd).toBe(0);
    expect(result.data).toEqual({ refunded: true });
    expect(metrics.getSummary().totalSavingsUsd).toBe(1.4);
    metrics.close();
  });

  it("serializes application/x-www-form-urlencoded bodies (Stripe API) and persists random master.key", async () => {
    const tmp = await makeTempDir("ghostskill-form-");
    const skillDir = path.join(tmp, "stripe-form");

    const { trace } = buildTraceFromCapturedEvents({
      name: "stripe-form",
      targetUrl: "https://api.stripe.com/v1/refunds",
      hints: [{ name: "charge_id", value: "ch_123", description: "Charge ID" }],
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.stripe.com/v1/refunds",
          method: "POST",
          requestHeaders: {
            Authorization: "Bearer sk_test",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          requestBody: { charge: "ch_123", amount: 500 },
          status: 200,
        },
      ],
    });

    await compileTraceToSkill({ trace, outputDir: skillDir });
    const vaultDir = path.join(tmp, "vault");
    const keychain = new KeychainStore(vaultDir);
    await keychain.setSecret("ghostskill.stripe-form", "authorization", "Bearer sk_real");

    const masterKeyHex = await fs.readFile(path.join(vaultDir, "master.key"), "utf8");
    expect(masterKeyHex).toHaveLength(64);

    let sentBody = "";
    await executeCompiledSteps({
      skillDir,
      keychain,
      autoApprove: true,
      input: { charge_id: "ch_xyz" },
      steps: [
        {
          id: "1",
          method: "POST",
          url: "https://api.stripe.com/v1/refunds",
          headers: {
            Authorization: "{{keychain:ghostskill.stripe-form:authorization}}",
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: { charge: "{{charge_id}}", amount: 500 },
        },
      ],
      fetchImpl: async (_url, init) => {
        sentBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });

    expect(sentBody).toBe("charge=ch_xyz&amount=500");
  });

  it("chains multi-step responses using {{steps.0.data.id}} templates", async () => {
    const tmp = await makeTempDir("ghostskill-chain-");
    const skillDir = path.join(tmp, "chain-skill");

    const { trace } = buildTraceFromCapturedEvents({
      name: "chain-skill",
      targetUrl: "https://api.example.com/v1/sessions",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/v1/sessions",
          method: "POST",
          status: 200,
        },
        {
          id: "2",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/v1/orders",
          method: "POST",
          status: 200,
        },
      ],
    });
    await compileTraceToSkill({ trace, outputDir: skillDir });

    let secondOrderSessionId = "";
    const res = await executeCompiledSteps({
      skillDir,
      autoApprove: true,
      steps: [
        {
          id: "1",
          method: "POST",
          url: "https://api.example.com/v1/sessions",
          headers: {},
          body: { user: "ada" },
        },
        {
          id: "2",
          method: "POST",
          url: "https://api.example.com/v1/orders",
          headers: {},
          body: { sessionId: "{{steps.0.data.id}}", item: "pro-plan" },
        },
      ],
      fetchImpl: async (url, init) => {
        if (String(url).endsWith("/sessions")) {
          return new Response(JSON.stringify({ id: "sess_42" }), { status: 200 });
        }
        const parsed = JSON.parse(String(init?.body ?? "{}")) as { sessionId?: string };
        secondOrderSessionId = parsed.sessionId ?? "";
        return new Response(JSON.stringify({ orderId: "ord_99", sessionId: secondOrderSessionId }), {
          status: 200,
        });
      },
    });

    expect(secondOrderSessionId).toBe("sess_42");
    expect(res.data).toEqual({ orderId: "ord_99", sessionId: "sess_42" });
  });

  it("self-heal replays an idempotent write once reusing the exact same Idempotency-Key", async () => {
    const tmp = await makeTempDir("ghostskill-idemp-write-");
    const skillDir = path.join(tmp, "stripe-refund");

    const { trace } = buildTraceFromCapturedEvents({
      name: "stripe-refund",
      targetUrl: "https://api.stripe.com/v1/refunds",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.stripe.com/v1/refunds",
          method: "POST",
          status: 200,
        },
      ],
    });
    await compileTraceToSkill({
      trace,
      outputDir: skillDir,
      idempotent: true,
      idempotencyHeader: "Idempotency-Key",
    });

    const seenKeys: string[] = [];
    let callCount = 0;

    const result = await executeWithSelfHeal({
      executeOptions: {
        skillDir,
        autoApprove: true,
        steps: [
          {
            id: "1",
            method: "POST",
            url: "https://api.stripe.com/v1/refunds",
            headers: {},
            body: { charge: "ch_123" },
            expectedStatus: 200,
          },
        ],
        fetchImpl: async (_url, init) => {
          callCount++;
          const headers = init?.headers as Record<string, string>;
          seenKeys.push(headers["Idempotency-Key"]);
          if (callCount === 1) {
            return new Response(JSON.stringify({ error: "drift" }), { status: 422 });
          }
          return new Response(JSON.stringify({ id: "re_ok" }), { status: 200 });
        },
      },
      provider: {
        name: "mock-llm",
        repairRunner: async () => "```ts\nexport async function run() { return { ok: true }; }\n```",
      },
      verifyFn: async () => true,
    });

    expect(callCount).toBe(2);
    expect(seenKeys[0]).toBeTruthy();
    expect(seenKeys[1]).toBe(seenKeys[0]);
    expect(result.data).toEqual({ id: "re_ok" });
  });

  it("fails closed and logs blocked replay when a non-idempotent write drifts without human approval", async () => {
    const tmp = await makeTempDir("ghostskill-non-idemp-");
    const skillDir = path.join(tmp, "razorpay-link");

    const { trace } = buildTraceFromCapturedEvents({
      name: "razorpay-link",
      targetUrl: "https://api.razorpay.com/v1/payment_links",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.razorpay.com/v1/payment_links",
          method: "POST",
          status: 200,
        },
      ],
    });
    await compileTraceToSkill({ trace, outputDir: skillDir, idempotent: false });

    let callCount = 0;
    let repairCalled = false;
    const blockedLogs: Array<{ reason: string; method: string }> = [];

    await expect(
      executeWithSelfHeal({
        executeOptions: {
          skillDir,
          autoApprove: true,
          steps: [
            {
              id: "1",
              method: "POST",
              url: "https://api.razorpay.com/v1/payment_links",
              headers: {},
              body: { amount: 1000 },
              expectedStatus: 200,
            },
          ],
          fetchImpl: async () => {
            callCount++;
            return new Response(JSON.stringify({ error: "bad request" }), { status: 400 });
          },
        },
        provider: {
          name: "mock-llm",
          repairRunner: async () => {
            repairCalled = true;
            return "```ts\nexport async function run() { return { ok: true }; }\n```";
          },
        },
        verifyFn: async () => true,
        onBlockedReplay: (entry) => blockedLogs.push(entry),
      }),
    ).rejects.toThrow(BlockedReplayError);

    expect(callCount).toBe(1);
    expect(repairCalled).toBe(false);
    expect(blockedLogs).toHaveLength(1);
    expect(blockedLogs[0].method).toBe("POST");
    expect(blockedLogs[0].reason).toContain("idempotent: true");
  });

  it("still self-heals and replays read (GET) calls on drift", async () => {
    const tmp = await makeTempDir("ghostskill-read-heal-");
    const skillDir = path.join(tmp, "get-orders");

    const { trace } = buildTraceFromCapturedEvents({
      name: "get-orders",
      targetUrl: "https://api.example.com/v1/orders",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/v1/orders",
          method: "GET",
          status: 200,
        },
      ],
    });
    await compileTraceToSkill({ trace, outputDir: skillDir });

    let callCount = 0;
    const result = await executeWithSelfHeal({
      executeOptions: {
        skillDir,
        steps: [
          {
            id: "1",
            method: "GET",
            url: "https://api.example.com/v1/orders",
            headers: {},
            expectedStatus: 200,
          },
        ],
        fetchImpl: async () => {
          callCount++;
          if (callCount === 1) {
            return new Response("Not Found", { status: 404 });
          }
          return new Response(JSON.stringify({ orders: [1, 2] }), { status: 200 });
        },
      },
      provider: {
        name: "mock-llm",
        repairRunner: async () => "```ts\nexport async function run() { return { ok: true }; }\n```",
      },
      verifyFn: async () => true,
    });

    expect(callCount).toBe(2);
    expect(result.data).toEqual({ orders: [1, 2] });
  });

  it("enforces FirewallProxy rules and emits DriftError on 404", async () => {
    const tmp = await makeTempDir("ghostskill-fw-");
    const skillDir = path.join(tmp, "demo-skill");

    const { trace } = buildTraceFromCapturedEvents({
      name: "demo-skill",
      targetUrl: "https://api.example.com/v1/items",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/v1/items",
          method: "GET",
          status: 200,
        },
      ],
    });

    await compileTraceToSkill({ trace, outputDir: skillDir });
    const pkg = await loadGhostSkillPackage(skillDir);
    const firewall = new FirewallProxy(pkg.permissions);

    await expect(
      firewall.assertAllowed({ url: "https://evil.com/v1/items", method: "GET" }),
    ).rejects.toThrow(FirewallError);

    await expect(
      executeCompiledSteps({
        skillDir,
        steps: [{ id: "1", method: "GET", url: "https://api.example.com/v1/items", headers: {} }],
        fetchImpl: async () => new Response("Not Found", { status: 404 }),
      }),
    ).rejects.toThrow(DriftError);
  });

  it("does not consume rate limits on denied approval and rejects unsafe firewall inputs", async () => {
    const permissions = {
      version: "1.0",
      skill_name: "guarded",
      target_domain: "api.example.com",
      allowed_endpoints: [
        {
          path: "/v1/items",
          methods: ["POST" as const],
          require_human_approval: true,
          rate_limit: "1/minute",
        },
      ],
      data_redaction: { strip_headers: ["Authorization", "Cookie"], mask_payload_keys: [] },
    };
    const firewall = new FirewallProxy(permissions);

    await expect(
      firewall.assertAllowed({
        url: "https://api.example.com/v1/items",
        method: "POST",
        onHumanApproval: async () => false,
      }),
    ).rejects.toThrow("Human approval denied");

    await expect(
      firewall.assertAllowed({
        url: "https://api.example.com/v1/items",
        method: "POST",
        onHumanApproval: async () => true,
      }),
    ).resolves.toBeUndefined();

    await expect(
      firewall.assertAllowed({ url: "ftp://api.example.com/v1/items", method: "POST" }),
    ).rejects.toThrow(FirewallError);
    await expect(
      firewall.assertAllowed({ url: "https://user:pass@api.example.com/v1/items", method: "POST" }),
    ).rejects.toThrow(FirewallError);
    expect(() => new FirewallProxy({ ...permissions, allowed_endpoints: [{
      ...permissions.allowed_endpoints[0],
      rate_limit: "unlimited",
    }] })).toThrow("Invalid rate limit");
  });

  it("detects unexpected successful statuses and redacts drift response data", async () => {
    const tmp = await makeTempDir("ghostskill-drift-");
    const skillDir = path.join(tmp, "status-check");
    const { trace } = buildTraceFromCapturedEvents({
      name: "status-check",
      targetUrl: "https://api.example.com/v1/items",
      rawEvents: [{
        id: "1",
        timestamp: new Date().toISOString(),
        url: "https://api.example.com/v1/items",
        method: "GET",
        status: 201,
      }],
    });
    await compileTraceToSkill({ trace, outputDir: skillDir });

    try {
      await executeCompiledSteps({
        skillDir,
        steps: [{
          id: "1",
          method: "GET",
          url: "https://api.example.com/v1/items?token=private",
          headers: {},
          expectedStatus: 200,
        }],
        fetchImpl: async () =>
          new Response(JSON.stringify({ password: "private", result: "ok" }), { status: 201 }),
      });
      throw new Error("Expected an unexpected status to be reported as drift");
    } catch (error) {
      expect(error).toBeInstanceOf(DriftError);
      const drift = (error as DriftError).drift;
      expect(drift.endpoint).toBe("https://api.example.com/v1/items");
      expect(drift.responseBody).toEqual({ password: "***", result: "ok" });
      expect(drift.endpoint).not.toContain("private");
    }
  });

  it("heals drifted runner.ts in single-shot mode and bumps patch version", async () => {
    const tmp = await makeTempDir("ghostskill-heal-");
    const skillDir = path.join(tmp, "heal-me");

    const { trace } = buildTraceFromCapturedEvents({
      name: "heal-me",
      targetUrl: "https://api.example.com/v1/orders",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/v1/orders",
          method: "GET",
          status: 200,
        },
      ],
    });

    await compileTraceToSkill({ trace, outputDir: skillDir });

    const healResult = await healSkill({
      skillDir,
      drift: {
        code: "DRIFT_DETECTED",
        skillName: "heal-me",
        status: 404,
        endpoint: "https://api.example.com/v1/orders",
        method: "GET",
        message: "Endpoint moved to /v2/orders",
        timestamp: new Date().toISOString(),
      },
      provider: {
        name: "mock-llm",
        repairRunner: async () => "```ts\nexport async function run() { return { ok: true }; }\n```",
      },
      verifyFn: async () => true,
    });

    expect(healResult.healed).toBe(true);
    expect(healResult.previousVersion).toBe("1.0.0");
    expect(healResult.newVersion).toBe("1.0.1");
  });

  it("restores runner.ts when the healing verifier throws", async () => {
    const tmp = await makeTempDir("ghostskill-heal-rollback-");
    const skillDir = path.join(tmp, "heal-rollback");
    const { trace } = buildTraceFromCapturedEvents({
      name: "heal-rollback",
      targetUrl: "https://api.example.com/v1/orders",
      rawEvents: [{
        id: "1",
        timestamp: new Date().toISOString(),
        url: "https://api.example.com/v1/orders",
        method: "GET",
        status: 200,
      }],
    });
    await compileTraceToSkill({ trace, outputDir: skillDir });
    const runnerPath = path.join(skillDir, "runner.ts");
    const originalRunner = await fs.readFile(runnerPath, "utf8");

    await expect(
      healSkill({
        skillDir,
        drift: {
          code: "DRIFT_DETECTED",
          skillName: "heal-rollback",
          endpoint: "https://api.example.com/v1/orders",
          method: "GET",
          message: "test drift",
          timestamp: new Date().toISOString(),
        },
        provider: { name: "mock-llm", repairRunner: async () => "export const unsafe = true;" },
        verifyFn: async () => {
          throw new Error("verification infrastructure failed");
        },
      }),
    ).rejects.toThrow("verification infrastructure failed");

    expect(await fs.readFile(runnerPath, "utf8")).toBe(originalRunner);
  });

  it("installs a skill into detected AI agent configs without clobbering existing entries", async () => {
    const tmp = await makeTempDir("ghostskill-install-");
    const homeDir = path.join(tmp, "home");
    const cwd = path.join(tmp, "workspace");
    const skillSrc = path.join(tmp, "src-skill");

    await fs.mkdir(path.join(cwd, ".cursor"), { recursive: true });
    await fs.writeFile(
      path.join(cwd, ".cursor", "mcp.json"),
      JSON.stringify({ mcpServers: { existing: { command: "node", args: ["a.js"] } } }),
      "utf8",
    );
    await fs.mkdir(path.join(homeDir, ".openclaw", "skills"), { recursive: true });
    const agents = await detectAgents(homeDir, cwd);
    expect(agents.find((agent) => agent.id === "claude-code")?.detected).toBe(false);
    expect(agents.find((agent) => agent.id === "cursor")?.detected).toBe(true);

    const { trace } = buildTraceFromCapturedEvents({
      name: "my-tool",
      targetUrl: "https://api.example.com/ping",
      rawEvents: [
        {
          id: "1",
          timestamp: new Date().toISOString(),
          url: "https://api.example.com/ping",
          method: "GET",
          status: 200,
        },
      ],
    });
    await compileTraceToSkill({ trace, outputDir: skillSrc });

    const res = await installSkill({
      source: skillSrc,
      homeDir,
      cwd,
      installRoot: path.join(homeDir, ".ghostskill", "installed"),
    });

    expect(res.configuredAgents).toContain("cursor");
    expect(res.configuredAgents).toContain("openclaw");

    const cursorCfg = JSON.parse(
      await fs.readFile(path.join(cwd, ".cursor", "mcp.json"), "utf8"),
    ) as { mcpServers: Record<string, unknown> };
    expect(cursorCfg.mcpServers.existing).toBeDefined();
    expect(cursorCfg.mcpServers["ghostskill-my-tool"]).toBeDefined();
  });

  it("preserves malformed agent config files and reports the parse error", async () => {
    const tmp = await makeTempDir("ghostskill-invalid-config-");
    const homeDir = path.join(tmp, "home");
    const cwd = path.join(tmp, "workspace");
    const skillSrc = path.join(tmp, "src-skill");
    const cursorConfigPath = path.join(cwd, ".cursor", "mcp.json");
    await fs.mkdir(path.dirname(cursorConfigPath), { recursive: true });
    const malformedConfig = "{ invalid json";
    await fs.writeFile(cursorConfigPath, malformedConfig, "utf8");

    const { trace } = buildTraceFromCapturedEvents({
      name: "my-tool",
      targetUrl: "https://api.example.com/ping",
      rawEvents: [{
        id: "1",
        timestamp: new Date().toISOString(),
        url: "https://api.example.com/ping",
        method: "GET",
        status: 200,
      }],
    });
    await compileTraceToSkill({ trace, outputDir: skillSrc });

    await expect(installSkill({
      source: skillSrc,
      homeDir,
      cwd,
      installRoot: path.join(homeDir, ".ghostskill", "installed"),
    })).rejects.toThrow();
    expect(await fs.readFile(cursorConfigPath, "utf8")).toBe(malformedConfig);
  });
});
