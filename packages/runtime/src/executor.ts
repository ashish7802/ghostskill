import {
  DriftEventSchema,
  loadGhostSkillPackage,
  type AllowedEndpoint,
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

  constructor(drift: DriftEvent) {
    super(`DRIFT_DETECTED: ${drift.message}`);
    this.name = "DriftError";
    this.drift = DriftEventSchema.parse(drift);
  }
}

export interface ExecuteCompiledStepsOptions {
  skillDir: string;
  steps: CompiledHttpStep[];
  input?: Record<string, unknown>;
  keychain?: KeychainStore;
  metrics?: MetricsStore;
  fetchImpl?: typeof fetch;
  autoApprove?: boolean;
  onHumanApproval?: (endpoint: AllowedEndpoint, url: string, method: string) => Promise<boolean>;
}

async function resolveTemplateString(
  raw: string,
  input: Record<string, unknown>,
  keychain: KeychainStore,
): Promise<string> {
  const keychainPattern = /\{\{keychain:([^:}]+):([^}]+)\}\}/g;
  let result = raw;

  const matches = Array.from(raw.matchAll(keychainPattern));
  for (const m of matches) {
    const [full, ns, key] = m;
    const secret = (await keychain.getSecret(ns, key)) ?? "";
    result = result.replace(full, secret);
  }

  return result.replace(/\{\{([a-zA-Z0-9_.-]+)\}\}/g, (_, key: string) => {
    const val = input[key];
    return val === undefined || val === null ? "" : String(val);
  });
}

async function resolveTemplateValue(
  val: unknown,
  input: Record<string, unknown>,
  keychain: KeychainStore,
): Promise<unknown> {
  if (typeof val === "string") {
    const exactMatch = /^\{\{([a-zA-Z0-9_.-]+)\}\}$/.exec(val);
    if (exactMatch && exactMatch[1] in input) {
      return input[exactMatch[1]];
    }
    return resolveTemplateString(val, input, keychain);
  }
  if (Array.isArray(val)) {
    return Promise.all(val.map((item) => resolveTemplateValue(item, input, keychain)));
  }
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = await resolveTemplateValue(v, input, keychain);
    }
    return out;
  }
  return val;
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

  let lastStatus = 200;
  let lastData: unknown = null;

  try {
    for (const step of options.steps) {
      const resolvedUrl = await resolveTemplateString(step.url, input, keychain);
      await firewall.assertAllowed({
        url: resolvedUrl,
        method: step.method,
        autoApprove: options.autoApprove,
        onHumanApproval: options.onHumanApproval,
      });

      const resolvedHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(step.headers)) {
        const headerVal = await resolveTemplateString(v, input, keychain);
        if (headerVal) {
          resolvedHeaders[k] = headerVal;
        }
      }

      const hasBody =
        step.body !== undefined &&
        step.method.toUpperCase() !== "GET" &&
        step.method.toUpperCase() !== "HEAD";

      const resolvedBody = hasBody ? await resolveTemplateValue(step.body, input, keychain) : undefined;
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
        throw new DriftError({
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
        });
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${endpointWithoutQuery(resolvedUrl)}`);
      }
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
