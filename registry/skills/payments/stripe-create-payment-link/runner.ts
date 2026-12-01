import path from "node:path";
import { fileURLToPath } from "node:url";
import { executeCompiledSteps, type CompiledHttpStep, type ExecuteCompiledStepsOptions } from "@ghostskill/runtime";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const COMPILED_STEPS: CompiledHttpStep[] = [
  {
    "id": "req-1",
    "method": "POST",
    "url": "https://api.stripe.com/v{{quantity}}/payment_links",
    "headers": {
      "Authorization": "{{keychain:ghostskill.stripe-create-payment-link:authorization}}",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    "body": {
      "line_items[0][price]": "{{price_id}}",
      "line_items[0][quantity]": "{{quantity}}"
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
