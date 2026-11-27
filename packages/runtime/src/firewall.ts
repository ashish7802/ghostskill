import type { AllowedEndpoint, PermissionsYaml } from "@ghostskill/core";

export class FirewallError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FirewallError";
  }
}

export interface FirewallCheckContext {
  url: string;
  method: string;
  onHumanApproval?: (endpoint: AllowedEndpoint, url: string, method: string) => Promise<boolean>;
  autoApprove?: boolean;
}

function globToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`);
}

function parseRateLimit(rateLimit: string): { limit: number; windowMs: number } | null {
  const match = /^(\d+)\/(second|minute|hour)$/i.exec(rateLimit.trim());
  if (!match) return null;
  const limit = Number(match[1]);
  const unit = match[2].toLowerCase();
  const windowMs = unit === "second" ? 1000 : unit === "minute" ? 60_000 : 3_600_000;
  return { limit, windowMs };
}

export class FirewallProxy {
  private permissions: PermissionsYaml;
  private callTimestamps = new Map<string, number[]>();

  constructor(permissions: PermissionsYaml) {
    this.permissions = permissions;
    for (const endpoint of permissions.allowed_endpoints) {
      if (endpoint.rate_limit && !parseRateLimit(endpoint.rate_limit)) {
        throw new FirewallError(
          `Invalid rate limit "${endpoint.rate_limit}" for ${endpoint.path}. Expected "<count>/<second|minute|hour>".`,
        );
      }
    }
  }

  findEndpoint(url: string, method: string): AllowedEndpoint | undefined {
    const parsed = new URL(url);
    const upperMethod = method.toUpperCase();
    return this.permissions.allowed_endpoints.find((ep) => {
      const pathMatch = globToRegex(ep.path).test(parsed.pathname);
      const methodMatch = ep.methods.some((m) => m.toUpperCase() === upperMethod);
      return pathMatch && methodMatch;
    });
  }

  async assertAllowed(ctx: FirewallCheckContext): Promise<void> {
    let parsed: URL;
    try {
      parsed = new URL(ctx.url);
    } catch {
      throw new FirewallError("Firewall blocked an invalid URL.");
    }
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password) {
      throw new FirewallError("Firewall only allows HTTP(S) URLs without embedded credentials.");
    }

    const targetDomain = this.permissions.target_domain.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();

    if (hostname !== targetDomain && !hostname.endsWith(`.${targetDomain}`)) {
      throw new FirewallError(
        `Firewall blocked domain "${hostname}". Allowed target_domain: "${targetDomain}".`,
      );
    }

    const method = ctx.method.toUpperCase();
    const matched = this.findEndpoint(ctx.url, method);

    if (!matched) {
      throw new FirewallError(
        `Firewall blocked ${method} ${parsed.pathname} on ${hostname}. Not in allowed_endpoints.`,
      );
    }

    const parsedLimit = matched.rate_limit ? parseRateLimit(matched.rate_limit) : null;
    const rateLimitKey = `${method}:${matched.path}`;
    if (parsedLimit) {
      const recent = (this.callTimestamps.get(rateLimitKey) ?? []).filter(
        (t) => Date.now() - t < parsedLimit.windowMs,
      );
      if (recent.length >= parsedLimit.limit) {
        throw new FirewallError(
          `Rate limit exceeded for ${method} ${matched.path} (${matched.rate_limit}).`,
        );
      }
    }

    if (matched.require_human_approval && !ctx.autoApprove) {
      if (!ctx.onHumanApproval) {
        throw new FirewallError(
          `Human-in-the-loop approval required for ${method} ${parsed.pathname}.`,
        );
      }
      const approved = await ctx.onHumanApproval(matched, ctx.url, method);
      if (!approved) {
        throw new FirewallError(
          `Human approval denied for ${method} ${parsed.pathname}.`,
        );
      }
    }

    if (parsedLimit) {
      const now = Date.now();
      const recent = (this.callTimestamps.get(rateLimitKey) ?? []).filter(
        (t) => now - t < parsedLimit.windowMs,
      );
      if (recent.length >= parsedLimit.limit) {
        throw new FirewallError(
          `Rate limit exceeded for ${method} ${matched.path} (${matched.rate_limit}).`,
        );
      }
      recent.push(now);
      this.callTimestamps.set(rateLimitKey, recent);
    }
  }

  redactHeaders(headers: Record<string, string>): Record<string, string> {
    const stripSet = new Set(
      this.permissions.data_redaction.strip_headers.map((h) => h.toLowerCase()),
    );
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      out[k] = stripSet.has(k.toLowerCase()) ? "[REDACTED]" : v;
    }
    return out;
  }

  redactPayload(payload: unknown): unknown {
    const maskSet = new Set(
      this.permissions.data_redaction.mask_payload_keys.map((k) => k.toLowerCase()),
    );
    if (Array.isArray(payload)) {
      return payload.map((item) => this.redactPayload(item));
    }
    if (payload && typeof payload === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(payload as Record<string, unknown>)) {
        out[k] = maskSet.has(k.toLowerCase()) ? "***" : this.redactPayload(v);
      }
      return out;
    }
    return payload;
  }
}
