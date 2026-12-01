import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const skillJson = JSON.parse(fs.readFileSync(path.join(__dirname, "skill.json"), "utf8"));
assert.equal(skillJson.name, "stripe-create-payment-link");
assert.ok(skillJson.targetDomain, "targetDomain must be defined");
assert.ok(fs.existsSync(path.join(__dirname, "permissions.yaml")), "permissions.yaml must exist");
assert.ok(fs.existsSync(path.join(__dirname, "runner.ts")), "runner.ts must exist");
assert.ok(fs.existsSync(path.join(__dirname, "mcp-server.ts")), "mcp-server.ts must exist");
console.log("verify.test.ts passed for", skillJson.name);
