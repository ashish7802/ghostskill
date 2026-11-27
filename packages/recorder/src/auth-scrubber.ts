const AUTH_HEADER_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-auth-token",
  "x-csrf-token",
  "x-xsrf-token",
  "proxy-authorization",
]);

const SENSITIVE_BODY_KEYS = new Set([
  "password",
  "passwd",
  "secret",
  "token",
  "apikey",
  "api_key",
  "card_number",
  "cvc",
  "cvv",
  "ssn",
]);

export interface ScrubResult {
  scrubbedHeaders: Record<string, string>;
  scrubbedAuthKeys: string[];
  extractedSecrets: Record<string, string>;
}

export function scrubAuthHeaders(
  headers: Record<string, string>,
  keychainNamespace: string,
): ScrubResult {
  const scrubbedHeaders: Record<string, string> = {};
  const scrubbedAuthKeys: string[] = [];
  const extractedSecrets: Record<string, string> = {};

  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (AUTH_HEADER_KEYS.has(lower)) {
      scrubbedAuthKeys.push(lower);
      extractedSecrets[lower] = value;
      scrubbedHeaders[key] = `{{keychain:${keychainNamespace}:${lower}}}`;
    } else {
      scrubbedHeaders[key] = value;
    }
  }

  return { scrubbedHeaders, scrubbedAuthKeys, extractedSecrets };
}

export function scrubSensitiveBody(body: unknown): unknown {
  if (Array.isArray(body)) {
    return body.map((item) => scrubSensitiveBody(item));
  }
  if (body && typeof body === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(body as Record<string, unknown>)) {
      if (SENSITIVE_BODY_KEYS.has(key.toLowerCase())) {
        out[key] = `{{secret:${key}}}`;
      } else {
        out[key] = scrubSensitiveBody(val);
      }
    }
    return out;
  }
  return body;
}
