import path from "node:path";
import { fileURLToPath } from "node:url";
import { executeCompiledSteps, type CompiledHttpStep, type ExecuteCompiledStepsOptions } from "@ghostskill/runtime";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const COMPILED_STEPS: CompiledHttpStep[] = [
  {
    "id": "req-1",
    "method": "POST",
    "url": "https://my-store.myshopify.com/admin/api/2025-01/inventory_levels/set.json",
    "headers": {
      "Authorization": "{{keychain:ghostskill.shopify-update-inventory:authorization}}",
      "Content-Type": "application/json"
    },
    "body": {
      "location_id": 101,
      "inventory_item_id": 202,
      "available": "{{available}}"
    },
    "expectedStatus": 200
  }
];

export async function run(
  input: Record<string, unknown> = {},
  options: Omit<ExecuteCompiledStepsOptions, "skillDir" | "steps" | "input"> = {},
) {
  return executeCompiledSteps({
    skillDir: __dirname,
    steps: COMPILED_STEPS,
    input,
    ...options,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rawArg = process.argv[2];
  const input = rawArg ? (JSON.parse(rawArg) as Record<string, unknown>) : {};
  run(input)
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((err) => {
      console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }, null, 2));
      process.exit(1);
    });
}
