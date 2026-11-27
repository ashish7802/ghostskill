import path from "node:path";
import { fileURLToPath } from "node:url";
import { executeCompiledSteps, type CompiledHttpStep } from "@ghostskill/runtime";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const COMPILED_STEPS: CompiledHttpStep[] = [
  {
    "id": "req-1",
    "method": "GET",
    "url": "https://my-store.myshopify.com/admin/api/2025-01/orders.json?status={{status}}",
    "headers": {
      "Authorization": "{{keychain:ghostskill.shopify-get-orders:authorization}}",
      "Content-Type": "application/json"
    },
    "expectedStatus": 200
  }
];

export async function run(
  input: Record<string, unknown> = {},
  options: { autoApprove?: boolean } = {},
) {
  return executeCompiledSteps({
    skillDir: __dirname,
    steps: COMPILED_STEPS,
    input,
    autoApprove: options.autoApprove,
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
