import path from "node:path";
import { compileTraceToSkill } from "../packages/compiler/src/index.js";
import { buildTraceFromCapturedEvents } from "../packages/recorder/src/index.js";

const seeds = [
  {
    category: "payments",
    folder: "stripe-refund",
    name: "stripe-refund",
    description: "Create a deterministic Stripe refund via /v1/refunds with HITL firewall protection",
    targetUrl: "https://api.stripe.com/v1/refunds",
    method: "POST",
    body: { charge: "ch_12345", amount: 500 },
    hints: [
      { name: "charge_id", value: "ch_12345", description: "Stripe Charge ID to refund" },
      { name: "amount", value: 500, description: "Refund amount in cents" },
    ],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "payments",
    folder: "razorpay-payment-link",
    name: "razorpay-payment-link",
    description: "Generate a Razorpay payment link deterministically",
    targetUrl: "https://api.razorpay.com/v1/payment_links",
    method: "POST",
    body: { amount: 1000, currency: "INR", description: "Invoice #101" },
    hints: [
      { name: "amount", value: 1000, description: "Amount in paise" },
      { name: "description", value: "Invoice #101", description: "Payment link description" },
    ],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "devtools",
    folder: "github-create-issue",
    name: "github-create-issue",
    description: "Create a GitHub issue in a repository with $0.00 LLM cost",
    targetUrl: "https://api.github.com/repos/ashish7802/ghostskill/issues",
    method: "POST",
    body: { title: "Bug report", body: "Details here" },
    hints: [
      { name: "title", value: "Bug report", description: "Issue title" },
      { name: "body", value: "Details here", description: "Issue markdown body" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "gst-verify",
    name: "gst-verify",
    description: "Verify Indian GSTIN taxpayer registration details deterministically",
    targetUrl: "https://services.gst.gov.in/services/api/search/taxpayer?gstin=27AABCU9603R1ZM",
    method: "GET",
    body: undefined,
    hints: [
      { name: "gstin", value: "27AABCU9603R1ZM", description: "15-character Indian GSTIN" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "ecommerce",
    folder: "shopify-get-orders",
    name: "shopify-get-orders",
    description: "Fetch Shopify store orders deterministically without vision browser overhead",
    targetUrl: "https://my-store.myshopify.com/admin/api/2025-01/orders.json?status=open",
    method: "GET",
    body: undefined,
    hints: [{ name: "status", value: "open", description: "Order status filter (open, closed, any)" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "linear-create-issue",
    name: "linear-create-issue",
    description: "Create a Linear issue via GraphQL deterministically at $0.00 LLM cost",
    targetUrl: "https://api.linear.app/graphql",
    method: "POST",
    body: {
      query: "mutation IssueCreate($title: String!, $teamId: String!) { issueCreate(input: { title: $title, teamId: $teamId }) { success } }",
      variables: { title: "Fix login", teamId: "ENG" },
    },
    hints: [
      { name: "title", value: "Fix login", description: "Linear issue title" },
      { name: "teamId", value: "ENG", description: "Linear team ID" },
    ],
    requireHumanApprovalForWrites: false,
  },
];

async function main() {
  for (const seed of seeds) {
    const { trace } = buildTraceFromCapturedEvents({
      name: seed.name,
      targetUrl: seed.targetUrl,
      hints: seed.hints,
      rawEvents: [
        {
          id: "req-1",
          timestamp: new Date().toISOString(),
          url: seed.targetUrl,
          method: seed.method,
          resourceType: "fetch",
          requestHeaders: {
            Authorization: "Bearer sk_live_example",
            "Content-Type": "application/json",
          },
          requestBody: seed.body,
          status: 200,
          responseBody: { ok: true },
        },
      ],
    });

    const outDir = path.resolve("registry", "skills", seed.category, seed.folder);
    await compileTraceToSkill({
      trace,
      outputDir: outDir,
      description: seed.description,
      category: seed.category,
      author: "ashish7802",
      requireHumanApprovalForWrites: seed.requireHumanApprovalForWrites,
    });
    console.log(`Seeded ${seed.category}/${seed.folder}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
