import crypto from "node:crypto";
import {
  DriftEventSchema,
  loadGhostSkillPackage,
  type AllowedEndpoint,
  type DomFallbackStep,
  type DriftEvent,
} from "@ghostskill/core";
import { FirewallProxy } from "./firewall.js";
import { KeychainStore } from "./keychain.js";
import { MetricsStore } from "./metrics.js";

export interface CompiledHttpStep {
  id: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  expectedStatus?: number;
}

export class DriftError extends Error {
  public readonly drift: DriftEvent;
  public readonly idempotencyKey?: string;

  constructor(drift: DriftEvent, idempotencyKey?: string) {
    super(`DRIFT_DETECTED: ${drift.message}`);
    this.name = "DriftError";
    this.drift = DriftEventSchema.parse(drift);
    this.idempotencyKey = idempotencyKey;
  }
}

export interface ExecuteCompiledStepsOptions {
  skillDir: string;
  steps: CompiledHttpStep[];
  domFallbacks?: DomFallbackStep[];
  enableDomFallback?: boolean;
  input?: Record<string, unknown>;
  idempotencyKey?: string;
  keychain?: KeychainStore;
  metrics?: MetricsStore;
  fetchImpl?: typeof fetch;
  autoApprove?: boolean;
  onHumanApproval?: (endpoint: AllowedEndpoint, url: string, method: string) => Promise<boolean>;
}

export interface StepExecutionResult {
  status: number;
  data: unknown;
}

function getPathValue(obj: unknown, dotPath: string): unknown {
  let current: unknown = obj;
  for (const segment of dotPath.split(".")) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function resolveExpression(
  expr: string,
  input: Record<string, unknown>,
  stepResults: StepExecutionResult[],
): unknown {
  const stepMatch = /^steps\.(\d+)\.(.+)$/.exec(expr);
  if (stepMatch) {
    const idx = Number(stepMatch[1]);
    const stepRes = stepResults[idx];
    if (!stepRes) return undefined;
    return getPathValue(stepRes, stepMatch[2]);
  }
  return input[expr];
}

async function resolveTemplateString(
  raw: string,
  input: Record<string, unknown>,
  keychain: KeychainStore,
  stepResults: StepExecutionResult[],
): Promise<string> {
  const keychainPattern = /\{\{keychain:([^:}]+):([^}]+)\}\}/g;
  let result = raw;

  const matches = Array.from(raw.matchAll(keychainPattern));
  for (const m of matches) {
    const [full, ns, key] = m;
    const secret = (await keychain.getSecret(ns, key)) ?? "";
    result = result.replace(full, secret);
  }

  return result.replace(/\{\{([a-zA-Z0-9_.-]+)\}\}/g, (_, expr: string) => {
    const val = resolveExpression(expr, input, stepResults);
    return val === undefined || val === null ? "" : String(val);
  });
}

async function resolveTemplateValue(
  val: unknown,
  input: Record<string, unknown>,
  keychain: KeychainStore,
  stepResults: StepExecutionResult[],
): Promise<unknown> {
  if (typeof val === "string") {
    const exactMatch = /^\{\{([a-zA-Z0-9_.-]+)\}\}$/.exec(val);
    if (exactMatch) {
      const resolved = resolveExpression(exactMatch[1], input, stepResults);
      if (resolved !== undefined) {
        return resolved;
      }
    }
    return resolveTemplateString(val, input, keychain, stepResults);
  }
  if (Array.isArray(val)) {
    return Promise.all(val.map((item) => resolveTemplateValue(item, input, keychain, stepResults)));
  }
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = await resolveTemplateValue(v, input, keychain, stepResults);
    }
    return out;
  }
  return val;
}

async function runPlaywrightDomFallback(
  domFallbacks: DomFallbackStep[],
  input: Record<string, unknown>,
  keychain: KeychainStore,
): Promise<{ status: number; data: unknown }> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    for (const step of domFallbacks) {
      if (step.action === "navigate" && step.attributes.url) {
        const url = await resolveTemplateString(step.attributes.url, input, keychain, []);
        await page.goto(url, { waitUntil: "domcontentloaded" });
      } else if (step.action === "fill") {
        const value = step.valueTemplate
          ? await resolveTemplateString(step.valueTemplate, input, keychain, [])
          : "";
        await page.locator(step.cssSelector).first().fill(value);
      } else if (step.action === "click") {
        await page.locator(step.cssSelector).first().click();
      } else if (step.action === "submit") {
        await page.locator(step.cssSelector).first().evaluate((el) => {
          const form = el as unknown as { submit?: () => void };
          form.submit?.();
        });
      }
    }
    return {
      status: 200,
      data: {
        fallback: "playwright-dom",
        url: page.url(),
        title: await page.title(),
      },
    };
  } finally {
    await browser.close();
  }
}

function endpointWithoutQuery(url: string): string {
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}`;
}

export async function executeCompiledSteps(options: ExecuteCompiledStepsOptions): Promise<{
  skillName: string;
  status: number;
  durationMs: number;
  llmCostUsd: number;
  data: unknown;
}> {
  const start = performance.now();
  const pkg = await loadGhostSkillPackage(options.skillDir);
  const firewall = new FirewallProxy(pkg.permissions);
  const keychain = options.keychain ?? new KeychainStore();
  const fetchFn = options.fetchImpl ?? fetch;
  const input = options.input ?? {};
  const invocationIdempotencyKey = options.idempotencyKey ?? crypto.randomUUID();
  const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

  let lastStatus = 200;
  let lastData: unknown = null;
  const stepResults: StepExecutionResult[] = [];

  try {
    if (options.steps.length === 0 && options.domFallbacks && options.domFallbacks.length > 0) {
      const fallbackRes = await runPlaywrightDomFallback(options.domFallbacks, input, keychain);
      lastStatus = fallbackRes.status;
      lastData = fallbackRes.data;
    }

    for (const step of options.steps) {
      const resolvedUrl = await resolveTemplateString(step.url, input, keychain, stepResults);
      await firewall.assertAllowed({
        url: resolvedUrl,
        method: step.method,
        autoApprove: options.autoApprove,
        onHumanApproval: options.onHumanApproval,
      });
      const matchedEndpoint = firewall.findEndpoint(resolvedUrl, step.method);

      const resolvedHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(step.headers)) {
        const headerVal = await resolveTemplateString(v, input, keychain, stepResults);
        if (headerVal) {
          resolvedHeaders[k] = headerVal;
        }
      }

      if (WRITE_METHODS.has(step.method.toUpperCase()) && matchedEndpoint?.idempotent) {
        const idempHeader = matchedEndpoint.idempotency_header ?? "Idempotency-Key";
        const alreadySet = Object.keys(resolvedHeaders).some(
          (k) => k.toLowerCase() === idempHeader.toLowerCase(),
        );
        if (!alreadySet) {
          resolvedHeaders[idempHeader] = invocationIdempotencyKey;
        }
      }

      const hasBody =
        step.body !== undefined &&
        step.method.toUpperCase() !== "GET" &&
        step.method.toUpperCase() !== "HEAD";

      const resolvedBody = hasBody
        ? await resolveTemplateValue(step.body, input, keychain, stepResults)
        : undefined;
      const contentTypeHeader =
        Object.entries(resolvedHeaders).find(([k]) => k.toLowerCase() === "content-type")?.[1] ?? "";
      if (hasBody && typeof resolvedBody === "object" && !contentTypeHeader) {
        resolvedHeaders["Content-Type"] = "application/json";
      }

      let serializedBody: string | undefined;
      if (resolvedBody !== undefined) {
        if (typeof resolvedBody === "string") {
          serializedBody = resolvedBody;
        } else if (contentTypeHeader.toLowerCase().includes("application/x-www-form-urlencoded")) {
          const params = new URLSearchParams();
          for (const [k, v] of Object.entries(resolvedBody as Record<string, unknown>)) {
            if (v !== undefined && v !== null) {
              params.append(k, String(v));
            }
          }
          serializedBody = params.toString();
        } else {
          serializedBody = JSON.stringify(resolvedBody);
        }
      }

      const response = await fetchFn(resolvedUrl, {
        method: step.method,
        headers: resolvedHeaders,
        body: serializedBody,
      });

      lastStatus = response.status;
      const text = await response.text();
      try {
        lastData = firewall.redactPayload(text ? JSON.parse(text) : null);
      } catch {
        lastData = text;
      }

      const statusMismatch =
        step.expectedStatus !== undefined
          ? response.status !== step.expectedStatus
          : response.status === 400 || response.status === 404 || response.status === 422;
      if (statusMismatch) {
        throw new DriftError(
          {
            code: "DRIFT_DETECTED",
            skillName: pkg.skillJson.name,
            status: response.status,
            endpoint: endpointWithoutQuery(resolvedUrl),
            method: step.method,
            message: `Endpoint returned HTTP ${response.status} (expected ${step.expectedStatus ?? 200})`,
            expected: step.expectedStatus ?? 200,
            actual: response.status,
            responseBody: lastData,
            timestamp: new Date().toISOString(),
          },
          invocationIdempotencyKey,
        );
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${endpointWithoutQuery(resolvedUrl)}`);
      }

      stepResults.push({ status: lastStatus, data: lastData });
    }

    const durationMs = Math.round(performance.now() - start);
    options.metrics?.recordExecution({
      skillName: pkg.skillJson.name,
      durationMs,
      success: true,
      drifted: false,
    });

    return {
      skillName: pkg.skillJson.name,
      status: lastStatus,
      durationMs,
      llmCostUsd: 0,
      data: lastData,
    };
  } catch (err) {
    if (
      options.enableDomFallback &&
      options.domFallbacks &&
      options.domFallbacks.length > 0 &&
      (err instanceof DriftError || (err instanceof Error && err.message.startsWith("HTTP ")))
    ) {
      const fallbackRes = await runPlaywrightDomFallback(options.domFallbacks, input, keychain);
      const durationMs = Math.round(performance.now() - start);
      options.metrics?.recordExecution({
        skillName: pkg.skillJson.name,
        durationMs,
        success: true,
        drifted: false,
      });
      return {
        skillName: pkg.skillJson.name,
        status: fallbackRes.status,
        durationMs,
        llmCostUsd: 0,
        data: fallbackRes.data,
      };
    }

    const durationMs = Math.round(performance.now() - start);
    options.metrics?.recordExecution({
      skillName: pkg.skillJson.name,
      durationMs,
      success: false,
      drifted: err instanceof DriftError,
    });
    throw err;
  }
}
