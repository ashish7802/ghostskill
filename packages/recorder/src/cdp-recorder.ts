import {
  RecordedTraceSchema,
  type DomFallbackStep,
  type RecordedNetworkEvent,
  type RecordedTrace,
} from "@ghostskill/core";
import { scrubAuthHeaders, scrubSensitiveBody } from "./auth-scrubber.js";
import { isNoiseRequest } from "./noise-filter.js";
import { parameterizeNetworkEvents, type ParameterizationHint } from "./parameterizer.js";

export interface RawCapturedEvent {
  id: string;
  timestamp: string;
  url: string;
  method: string;
  resourceType?: string;
  requestHeaders?: Record<string, string>;
  requestBody?: unknown;
  status: number;
  responseHeaders?: Record<string, string>;
  responseBody?: unknown;
}

export interface BuildTraceOptions {
  name: string;
  targetUrl: string;
  rawEvents: RawCapturedEvent[];
  domFallbacks?: DomFallbackStep[];
  hints?: ParameterizationHint[];
  keychainNamespace?: string;
}

export function buildTraceFromCapturedEvents(options: BuildTraceOptions): {
  trace: RecordedTrace;
  extractedSecrets: Record<string, string>;
} {
  const parsedUrl = new URL(options.targetUrl);
  const targetDomain = parsedUrl.hostname;
  const keychainNamespace = options.keychainNamespace ?? `ghostskill.${options.name}`;
  const allSecrets: Record<string, string> = {};
  const authRefs = new Set<string>();

  const filteredEvents: RecordedNetworkEvent[] = [];

  for (const raw of options.rawEvents) {
    if (isNoiseRequest(raw.url, raw.resourceType ?? "fetch")) {
      continue;
    }

    const { scrubbedHeaders, scrubbedAuthKeys, extractedSecrets } = scrubAuthHeaders(
      raw.requestHeaders ?? {},
      keychainNamespace,
    );

    for (const [k, v] of Object.entries(extractedSecrets)) {
      allSecrets[k] = v;
      authRefs.add(`${keychainNamespace}:${k}`);
    }

    const method = raw.method.toUpperCase();
    const allowedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
    const normalizedMethod = allowedMethods.includes(method)
      ? (method as RecordedNetworkEvent["method"])
      : "GET";

    filteredEvents.push({
      id: raw.id,
      timestamp: raw.timestamp,
      url: raw.url,
      method: normalizedMethod,
      resourceType: raw.resourceType ?? "fetch",
      requestHeaders: scrubbedHeaders,
      requestBody: scrubSensitiveBody(raw.requestBody),
      status: raw.status,
      responseHeaders: raw.responseHeaders ?? {},
      responseBody: raw.responseBody,
      scrubbedAuthKeys,
    });
  }

  const { events: parameterizedEvents, parameters } = parameterizeNetworkEvents(
    filteredEvents,
    options.hints ?? [],
  );

  const trace = RecordedTraceSchema.parse({
    version: "1.0",
    name: options.name,
    targetUrl: options.targetUrl,
    targetDomain,
    recordedAt: new Date().toISOString(),
    parameters,
    networkEvents: parameterizedEvents,
    domFallbacks: options.domFallbacks ?? [],
    authKeychainRefs: Array.from(authRefs),
  });

  return { trace, extractedSecrets: allSecrets };
}

export interface RecordSessionOptions {
  url: string;
  name: string;
  durationMs?: number;
  headless?: boolean;
  hints?: ParameterizationHint[];
}

export async function recordSession(options: RecordSessionOptions): Promise<{
  trace: RecordedTrace;
  extractedSecrets: Record<string, string>;
}> {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: options.headless ?? false });
  const context = await browser.newContext();
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send("Network.enable");
  await cdp.send("DOM.enable");

  const autoHints = new Map<string, ParameterizationHint>();
  for (const h of options.hints ?? []) {
    autoHints.set(h.name, h);
  }

  const domFallbacks: DomFallbackStep[] = [
    {
      timestamp: new Date().toISOString(),
      action: "navigate",
      cssSelector: "body",
      attributes: { url: options.url },
    },
  ];

  await page.exposeFunction(
    "__ghostskillRecordDomEvent",
    (ev: { action: "fill" | "click" | "submit"; selector: string; ariaPath?: string; name?: string; value?: string }) => {
      domFallbacks.push({
        timestamp: new Date().toISOString(),
        action: ev.action,
        ariaPath: ev.ariaPath,
        cssSelector: ev.selector,
        attributes: ev.name ? { name: ev.name } : {},
        valueTemplate: ev.name ? `{{${ev.name}}}` : undefined,
      });
      if (ev.action === "fill" && ev.name && ev.value && !autoHints.has(ev.name)) {
        autoHints.set(ev.name, {
          name: ev.name.replace(/[^a-zA-Z0-9_]/g, "_"),
          value: ev.value,
          description: `Captured input field ${ev.name}`,
        });
      }
    },
  );

  await page.addInitScript(() => {
    const cssPath = (el: Element): string => {
      if (el.id) return `#${el.id}`;
      const name = el.getAttribute("name");
      if (name) return `${el.tagName.toLowerCase()}[name="${name}"]`;
      return el.tagName.toLowerCase();
    };
    const emit = (ev: unknown) => {
      const fn = (window as unknown as Record<string, unknown>).__ghostskillRecordDomEvent as
        | ((payload: unknown) => void)
        | undefined;
      fn?.(ev);
    };
    window.addEventListener("change", (e) => {
      const target = e.target as HTMLInputElement | null;
      if (!target || !("value" in target)) return;
      emit({
        action: "fill",
        selector: cssPath(target),
        ariaPath: target.getAttribute("aria-label") ?? undefined,
        name: target.name || target.id || undefined,
        value: target.value,
      });
    });
    window.addEventListener("click", (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      emit({
        action: "click",
        selector: cssPath(target),
        ariaPath: target.getAttribute("aria-label") ?? target.textContent?.trim().slice(0, 40) ?? undefined,
      });
    });
    window.addEventListener("submit", (e) => {
      const target = e.target as HTMLFormElement | null;
      if (!target) return;
      emit({
        action: "submit",
        selector: cssPath(target),
        ariaPath: target.getAttribute("aria-label") ?? undefined,
      });
    });
  });

  const pendingRequests = new Map<
    string,
    {
      url: string;
      method: string;
      resourceType: string;
      headers: Record<string, string>;
      postData?: string;
      timestamp: string;
    }
  >();

  const rawEvents: RawCapturedEvent[] = [];

  cdp.on("Network.requestWillBeSent", (params) => {
    pendingRequests.set(params.requestId, {
      url: params.request.url,
      method: params.request.method,
      resourceType: params.type ?? "fetch",
      headers: (params.request.headers as Record<string, string>) ?? {},
      postData: params.request.postData,
      timestamp: new Date().toISOString(),
    });
  });

  cdp.on("Network.responseReceived", async (params) => {
    const req = pendingRequests.get(params.requestId);
    if (!req) return;
    pendingRequests.delete(params.requestId);

    if (isNoiseRequest(req.url, req.resourceType)) {
      return;
    }

    let responseBody: unknown = undefined;
    try {
      const bodyResult = await cdp.send("Network.getResponseBody", {
        requestId: params.requestId,
      });
      if (bodyResult.body) {
        try {
          responseBody = JSON.parse(bodyResult.body);
        } catch {
          responseBody = bodyResult.body;
        }
      }
    } catch {
      // Response body may be unavailable for redirects or preflight requests
    }

    let parsedReqBody: unknown = req.postData;
    if (typeof req.postData === "string") {
      try {
        parsedReqBody = JSON.parse(req.postData);
      } catch {
        parsedReqBody = req.postData;
      }
    }

    rawEvents.push({
      id: params.requestId,
      timestamp: req.timestamp,
      url: req.url,
      method: req.method,
      resourceType: req.resourceType,
      requestHeaders: req.headers,
      requestBody: parsedReqBody,
      status: params.response.status,
      responseHeaders: (params.response.headers as Record<string, string>) ?? {},
      responseBody,
    });
  });

  await page.goto(options.url, { waitUntil: "domcontentloaded" });

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (process.stdin.isTTY) {
        process.stdin.off("data", onData);
        process.stdin.pause();
      }
      resolve();
    };

    const timer =
      typeof options.durationMs === "number" && options.durationMs > 0
        ? setTimeout(done, options.durationMs)
        : null;

    page.once("close", done);
    browser.once("disconnected", done);

    const onData = (chunk: Buffer) => {
      if (chunk.toString().includes("\n") || chunk.toString().includes("\r")) {
        done();
      }
    };

    if (!timer && process.stdin.isTTY) {
      process.stdin.resume();
      process.stdin.on("data", onData);
    }
  });

  await browser.close().catch(() => {});

  return buildTraceFromCapturedEvents({
    name: options.name,
    targetUrl: options.url,
    rawEvents,
    domFallbacks,
    hints: Array.from(autoHints.values()),
  });
}
