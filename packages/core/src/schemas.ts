import { z } from "zod";

export const HttpMethodSchema = z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
export type HttpMethod = z.infer<typeof HttpMethodSchema>;

export const ParameterSpecSchema = z.object({
  type: z.enum(["string", "number", "boolean", "object", "array"]).default("string"),
  description: z.string().default(""),
  required: z.boolean().default(true),
  example: z.unknown().optional(),
});
export type ParameterSpec = z.infer<typeof ParameterSpecSchema>;

export const RecordedNetworkEventSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  url: z.string().url(),
  method: HttpMethodSchema,
  resourceType: z.string().default("fetch"),
  requestHeaders: z.record(z.string()).default({}),
  requestBody: z.unknown().optional(),
  status: z.number().int().min(100).max(599),
  responseHeaders: z.record(z.string()).default({}),
  responseBody: z.unknown().optional(),
  scrubbedAuthKeys: z.array(z.string()).default([]),
});
export type RecordedNetworkEvent = z.infer<typeof RecordedNetworkEventSchema>;

export const DomFallbackStepSchema = z.object({
  timestamp: z.string(),
  action: z.enum(["navigate", "click", "fill", "submit"]),
  ariaPath: z.string().optional(),
  cssSelector: z.string(),
  attributes: z.record(z.string()).default({}),
  valueTemplate: z.string().optional(),
});
export type DomFallbackStep = z.infer<typeof DomFallbackStepSchema>;

export const RecordedTraceSchema = z.object({
  version: z.string().default("1.0"),
  name: z.string().min(1),
  targetUrl: z.string().url(),
  targetDomain: z.string().min(1),
  recordedAt: z.string(),
  parameters: z.record(ParameterSpecSchema).default({}),
  networkEvents: z.array(RecordedNetworkEventSchema).default([]),
  domFallbacks: z.array(DomFallbackStepSchema).default([]),
  authKeychainRefs: z.array(z.string()).default([]),
});
export type RecordedTrace = z.infer<typeof RecordedTraceSchema>;

export const AllowedEndpointSchema = z.object({
  path: z.string().min(1),
  methods: z.array(HttpMethodSchema).min(1),
  require_human_approval: z.boolean().default(false),
  rate_limit: z.string().optional(),
  idempotent: z.boolean().default(false),
  idempotency_header: z.string().optional(),
});
export type AllowedEndpoint = z.infer<typeof AllowedEndpointSchema>;

export const PermissionsYamlSchema = z.object({
  version: z.string().default("1.0"),
  skill_name: z.string().min(1),
  target_domain: z.string().min(1),
  allowed_endpoints: z.array(AllowedEndpointSchema).default([]),
  data_redaction: z
    .object({
      strip_headers: z.array(z.string()).default(["Authorization", "Cookie"]),
      mask_payload_keys: z.array(z.string()).default([]),
    })
    .default({
      strip_headers: ["Authorization", "Cookie"],
      mask_payload_keys: [],
    }),
  local_storage: z
    .object({
      keychain_namespace: z.string().min(1),
    })
    .optional(),
});
export type PermissionsYaml = z.infer<typeof PermissionsYamlSchema>;

export const SkillEndpointSummarySchema = z.object({
  method: HttpMethodSchema,
  url: z.string(),
  path: z.string(),
});

export const SkillJsonSchema = z.object({
  name: z.string().min(1),
  version: z.string().default("1.0.0"),
  description: z.string().default(""),
  targetDomain: z.string().min(1),
  category: z.string().optional(),
  author: z.string().optional(),
  inputSchema: z.record(z.unknown()),
  outputSchema: z.record(z.unknown()),
  endpoints: z.array(SkillEndpointSummarySchema).default([]),
  authNamespace: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SkillJson = z.infer<typeof SkillJsonSchema>;

export const DriftEventSchema = z.object({
  code: z.literal("DRIFT_DETECTED"),
  skillName: z.string(),
  status: z.number().int().optional(),
  endpoint: z.string(),
  method: z.string(),
  message: z.string(),
  expected: z.unknown().optional(),
  actual: z.unknown().optional(),
  responseBody: z.unknown().optional(),
  timestamp: z.string(),
});
export type DriftEvent = z.infer<typeof DriftEventSchema>;
