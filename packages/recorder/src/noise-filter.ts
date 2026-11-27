const IGNORED_RESOURCE_TYPES = new Set([
  "image",
  "stylesheet",
  "font",
  "media",
  "manifest",
  "texttrack",
  "eventsource",
  "websocket",
  "other",
]);

const TRACKING_DOMAINS = [
  "google-analytics.com",
  "googletagmanager.com",
  "doubleclick.net",
  "segment.io",
  "segment.com",
  "mixpanel.com",
  "sentry.io",
  "hotjar.com",
  "amplitude.com",
  "intercom.io",
  "clarity.ms",
  "facebook.net",
];

const STATIC_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".eot",
  ".css",
  ".map",
  ".mp4",
  ".webm",
];

export function isNoiseRequest(url: string, resourceType = "fetch"): boolean {
  const normalizedType = resourceType.toLowerCase();
  if (IGNORED_RESOURCE_TYPES.has(normalizedType)) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return true;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return true;
  }

  const host = parsed.hostname.toLowerCase();
  if (TRACKING_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return true;
  }

  const pathname = parsed.pathname.toLowerCase();
  if (STATIC_EXTENSIONS.some((ext) => pathname.endsWith(ext))) {
    return true;
  }

  return false;
}
