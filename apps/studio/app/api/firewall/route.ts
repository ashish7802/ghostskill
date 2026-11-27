import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import YAML from "yaml";
import { PermissionsYamlSchema } from "@ghostskill/core";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    slug: string;
    endpointPath: string;
    requireHumanApproval: boolean;
  };

  const repoRoot = path.resolve(process.cwd(), "..", "..");
  const permPath = path.join(repoRoot, "registry", "skills", ...body.slug.split("/"), "permissions.yaml");
  const resolved = path.resolve(permPath);
  const registryBase = path.resolve(repoRoot, "registry", "skills");
  if (!resolved.startsWith(registryBase + path.sep)) {
    return NextResponse.json({ error: "Invalid skill path" }, { status: 400 });
  }

  const raw = await fs.readFile(resolved, "utf8");
  const parsed = PermissionsYamlSchema.parse(YAML.parse(raw));
  parsed.allowed_endpoints = parsed.allowed_endpoints.map((ep) =>
    ep.path === body.endpointPath ? { ...ep, require_human_approval: body.requireHumanApproval } : ep,
  );
  await fs.writeFile(resolved, YAML.stringify(parsed), "utf8");

  return NextResponse.json({ ok: true, permissions: parsed });
}
