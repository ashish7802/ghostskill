import path from "node:path";
import { NextResponse } from "next/server";
import { installSkill } from "@ghostskill/installer";

export async function POST(req: Request) {
  const body = (await req.json()) as { slug: string };
  const repoRoot = path.resolve(process.cwd(), "..", "..");
  const registryRoot = path.join(repoRoot, "registry", "skills");

  const result = await installSkill({
    source: body.slug,
    registryRoot,
  });

  return NextResponse.json({ ok: true, ...result });
}
