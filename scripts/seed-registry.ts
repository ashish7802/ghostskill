import path from "node:path";
import { compileTraceToSkill } from "../packages/compiler/src/index.js";
import { buildTraceFromCapturedEvents } from "../packages/recorder/src/index.js";

interface SeedSkill {
  category: "payments" | "devtools" | "productivity" | "ecommerce" | "india-stack";
  folder: string;
  name: string;
  description: string;
  targetUrl: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  contentType?: string;
  body?: unknown;
  hints: Array<{ name: string; value: string | number | boolean; description: string }>;
  requireHumanApprovalForWrites: boolean;
  idempotent?: boolean;
  idempotencyHeader?: string;
}

const seeds: SeedSkill[] = [
  // --- Payments (6) ---
  {
    category: "payments",
    folder: "stripe-refund",
    name: "stripe-refund",
    description: "Create a deterministic Stripe refund via /v1/refunds (form-urlencoded) with HITL firewall",
    targetUrl: "https://api.stripe.com/v1/refunds",
    method: "POST",
    contentType: "application/x-www-form-urlencoded",
    body: { charge: "ch_12345", amount: 500 },
    hints: [
      { name: "charge_id", value: "ch_12345", description: "Stripe Charge ID to refund" },
      { name: "amount", value: 500, description: "Refund amount in cents" },
    ],
    requireHumanApprovalForWrites: true,
    idempotent: true,
    idempotencyHeader: "Idempotency-Key",
  },
  {
    category: "payments",
    folder: "stripe-list-charges",
    name: "stripe-list-charges",
    description: "List recent Stripe charges deterministically at $0.00 LLM cost",
    targetUrl: "https://api.stripe.com/v1/charges?limit=10",
    method: "GET",
    hints: [{ name: "limit", value: 10, description: "Max charges to return" }],
    requireHumanApprovalForWrites: false,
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
    category: "payments",
    folder: "razorpay-fetch-payment",
    name: "razorpay-fetch-payment",
    description: "Fetch Razorpay payment status by payment ID",
    targetUrl: "https://api.razorpay.com/v1/payments/pay_29QQoUBi66xm2f",
    method: "GET",
    hints: [{ name: "payment_id", value: "pay_29QQoUBi66xm2f", description: "Razorpay payment ID" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "payments",
    folder: "paypal-create-order",
    name: "paypal-create-order",
    description: "Create a PayPal checkout order with HITL approval",
    targetUrl: "https://api-m.paypal.com/v2/checkout/orders",
    method: "POST",
    body: { intent: "CAPTURE", purchase_units: [{ amount: { currency_code: "USD", value: "25.00" } }] },
    hints: [{ name: "amount", value: "25.00", description: "Order amount in USD" }],
    requireHumanApprovalForWrites: true,
    idempotent: true,
    idempotencyHeader: "PayPal-Request-Id",
  },
  {
    category: "payments",
    folder: "wise-get-rates",
    name: "wise-get-rates",
    description: "Fetch live Wise mid-market FX exchange rates",
    targetUrl: "https://api.wise.com/v1/rates?source=USD&target=INR",
    method: "GET",
    hints: [
      { name: "source", value: "USD", description: "Source currency code" },
      { name: "target", value: "INR", description: "Target currency code" },
    ],
    requireHumanApprovalForWrites: false,
  },

  // --- DevTools (8) ---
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
    category: "devtools",
    folder: "github-list-prs",
    name: "github-list-prs",
    description: "List open pull requests for a GitHub repository",
    targetUrl: "https://api.github.com/repos/ashish7802/ghostskill/pulls?state=open",
    method: "GET",
    hints: [{ name: "state", value: "open", description: "PR state (open, closed, all)" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "devtools",
    folder: "vercel-list-deployments",
    name: "vercel-list-deployments",
    description: "List recent Vercel deployments for a project",
    targetUrl: "https://api.vercel.com/v6/deployments?limit=10",
    method: "GET",
    hints: [{ name: "limit", value: 10, description: "Number of deployments" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "devtools",
    folder: "vercel-trigger-redeploy",
    name: "vercel-trigger-redeploy",
    description: "Trigger a Vercel deployment with HITL approval",
    targetUrl: "https://api.vercel.com/v13/deployments",
    method: "POST",
    body: { name: "ghostskill-web", target: "production" },
    hints: [{ name: "project_name", value: "ghostskill-web", description: "Vercel project name" }],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "devtools",
    folder: "supabase-run-sql",
    name: "supabase-run-sql",
    description: "Query Supabase REST table endpoint deterministically",
    targetUrl: "https://demo.supabase.co/rest/v1/users?select=id,email",
    method: "GET",
    hints: [{ name: "select", value: "id,email", description: "Columns to select" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "devtools",
    folder: "cloudflare-purge-cache",
    name: "cloudflare-purge-cache",
    description: "Purge Cloudflare CDN cache for a zone",
    targetUrl: "https://api.cloudflare.com/client/v4/zones/zone_123/purge_cache",
    method: "POST",
    body: { purge_everything: true },
    hints: [{ name: "zone_id", value: "zone_123", description: "Cloudflare Zone ID" }],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "devtools",
    folder: "sentry-list-issues",
    name: "sentry-list-issues",
    description: "List unresolved Sentry error issues for a project",
    targetUrl: "https://sentry.io/api/0/projects/org/app/issues/?query=is:unresolved",
    method: "GET",
    hints: [{ name: "query", value: "is:unresolved", description: "Sentry search query" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "devtools",
    folder: "posthog-list-events",
    name: "posthog-list-events",
    description: "Fetch recent PostHog product analytics events",
    targetUrl: "https://app.posthog.com/api/projects/1/events/?limit=20",
    method: "GET",
    hints: [{ name: "limit", value: 20, description: "Max events to return" }],
    requireHumanApprovalForWrites: false,
  },

  // --- Productivity (6) ---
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
  {
    category: "productivity",
    folder: "notion-create-page",
    name: "notion-create-page",
    description: "Create a Notion database page deterministically",
    targetUrl: "https://api.notion.com/v1/pages",
    method: "POST",
    body: { parent: { database_id: "db_123" }, properties: { Name: { title: [{ text: { content: "Meeting Notes" } }] } } },
    hints: [
      { name: "database_id", value: "db_123", description: "Notion database ID" },
      { name: "title", value: "Meeting Notes", description: "Page title" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "slack-post-message",
    name: "slack-post-message",
    description: "Post a message to a Slack channel",
    targetUrl: "https://slack.com/api/chat.postMessage",
    method: "POST",
    body: { channel: "#general", text: "Deploy succeeded!" },
    hints: [
      { name: "channel", value: "#general", description: "Slack channel name or ID" },
      { name: "text", value: "Deploy succeeded!", description: "Message text" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "jira-create-ticket",
    name: "jira-create-ticket",
    description: "Create a Jira issue in a project",
    targetUrl: "https://your-domain.atlassian.net/rest/api/3/issue",
    method: "POST",
    body: { fields: { project: { key: "ENG" }, summary: "API Latency Spike", issuetype: { name: "Task" } } },
    hints: [
      { name: "project_key", value: "ENG", description: "Jira project key" },
      { name: "summary", value: "API Latency Spike", description: "Issue summary" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "airtable-list-records",
    name: "airtable-list-records",
    description: "List records from an Airtable base table",
    targetUrl: "https://api.airtable.com/v0/app123/Leads?maxRecords=25",
    method: "GET",
    hints: [{ name: "maxRecords", value: 25, description: "Max records to fetch" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "hubspot-create-contact",
    name: "hubspot-create-contact",
    description: "Create a CRM contact in HubSpot",
    targetUrl: "https://api.hubapi.com/crm/v3/objects/contacts",
    method: "POST",
    body: { properties: { email: "founder@example.com", firstname: "Ashish" } },
    hints: [
      { name: "email", value: "founder@example.com", description: "Contact email" },
      { name: "firstname", value: "Ashish", description: "Contact first name" },
    ],
    requireHumanApprovalForWrites: false,
  },

  // --- Ecommerce (5) ---
  {
    category: "ecommerce",
    folder: "shopify-get-orders",
    name: "shopify-get-orders",
    description: "Fetch Shopify store orders deterministically without vision browser overhead",
    targetUrl: "https://my-store.myshopify.com/admin/api/2025-01/orders.json?status=open",
    method: "GET",
    hints: [{ name: "status", value: "open", description: "Order status filter (open, closed, any)" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "ecommerce",
    folder: "shopify-update-inventory",
    name: "shopify-update-inventory",
    description: "Adjust Shopify inventory level with HITL approval",
    targetUrl: "https://my-store.myshopify.com/admin/api/2025-01/inventory_levels/set.json",
    method: "POST",
    body: { location_id: 101, inventory_item_id: 202, available: 50 },
    hints: [{ name: "available", value: 50, description: "New inventory count" }],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "ecommerce",
    folder: "woocommerce-list-products",
    name: "woocommerce-list-products",
    description: "List WooCommerce catalog products deterministically",
    targetUrl: "https://shop.example.com/wp-json/wc/v3/products?per_page=20",
    method: "GET",
    hints: [{ name: "per_page", value: 20, description: "Products per page" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "ecommerce",
    folder: "woocommerce-update-order",
    name: "woocommerce-update-order",
    description: "Update WooCommerce order fulfillment status",
    targetUrl: "https://shop.example.com/wp-json/wc/v3/orders/456",
    method: "PUT",
    body: { status: "completed" },
    hints: [{ name: "status", value: "completed", description: "Order status" }],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "ecommerce",
    folder: "shiprocket-create-order",
    name: "shiprocket-create-order",
    description: "Create a Shiprocket fulfillment shipment order",
    targetUrl: "https://apiv2.shiprocket.in/v1/external/orders/create/adhoc",
    method: "POST",
    body: { order_id: "ORD-1001", billing_customer_name: "Ravi Kumar", billing_pincode: "110001" },
    hints: [
      { name: "order_id", value: "ORD-1001", description: "Order reference ID" },
      { name: "pincode", value: "110001", description: "Delivery pincode" },
    ],
    requireHumanApprovalForWrites: true,
  },

  // --- India Stack (5) ---
  {
    category: "india-stack",
    folder: "gst-verify",
    name: "gst-verify",
    description: "Verify Indian GSTIN taxpayer registration details deterministically",
    targetUrl: "https://services.gst.gov.in/services/api/search/taxpayer?gstin=27AABCU9603R1ZM",
    method: "GET",
    hints: [{ name: "gstin", value: "27AABCU9603R1ZM", description: "15-character Indian GSTIN" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "zerodha-kite-holdings",
    name: "zerodha-kite-holdings",
    description: "Fetch Zerodha Kite portfolio equity holdings",
    targetUrl: "https://api.kite.trade/portfolio/holdings",
    method: "GET",
    hints: [],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "zerodha-kite-quote",
    name: "zerodha-kite-quote",
    description: "Fetch live NSE/BSE market quote via Zerodha Kite",
    targetUrl: "https://api.kite.trade/quote?i=NSE:INFY",
    method: "GET",
    hints: [{ name: "instrument", value: "NSE:INFY", description: "Exchange:Symbol instrument" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "zoho-books-create-invoice",
    name: "zoho-books-create-invoice",
    description: "Create a GST-compliant invoice in Zoho Books",
    targetUrl: "https://www.zohoapis.in/books/v3/invoices",
    method: "POST",
    body: { customer_id: "cust_101", invoice_number: "INV-2026-01" },
    hints: [
      { name: "customer_id", value: "cust_101", description: "Zoho customer ID" },
      { name: "invoice_number", value: "INV-2026-01", description: "Invoice number" },
    ],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "india-stack",
    folder: "upi-verify-vpa",
    name: "upi-verify-vpa",
    description: "Validate a UPI Virtual Payment Address (VPA) before payout",
    targetUrl: "https://api.razorpay.com/v1/payments/validate/account",
    method: "POST",
    body: { entity: "vpa", value: "ashish@okicici" },
    hints: [{ name: "vpa", value: "ashish@okicici", description: "UPI VPA address" }],
    requireHumanApprovalForWrites: false,
  },
  // --- Additional Skills (10) ---
  {
    category: "payments",
    folder: "stripe-create-payment-link",
    name: "stripe-create-payment-link",
    description: "Create a Stripe Payment Link deterministically with HITL approval",
    targetUrl: "https://api.stripe.com/v1/payment_links",
    method: "POST",
    contentType: "application/x-www-form-urlencoded",
    body: { "line_items[0][price]": "price_12345", "line_items[0][quantity]": 1 },
    hints: [
      { name: "price_id", value: "price_12345", description: "Stripe Price ID" },
      { name: "quantity", value: 1, description: "Line item quantity" },
    ],
    requireHumanApprovalForWrites: true,
    idempotent: true,
    idempotencyHeader: "Idempotency-Key",
  },
  {
    category: "payments",
    folder: "lemon-squeezy-list-orders",
    name: "lemon-squeezy-list-orders",
    description: "List recent Lemon Squeezy orders at $0.00 LLM cost",
    targetUrl: "https://api.lemonsqueezy.com/v1/orders?page[size]=10",
    method: "GET",
    hints: [{ name: "page_size", value: 10, description: "Number of orders per page" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "devtools",
    folder: "netlify-trigger-build",
    name: "netlify-trigger-build",
    description: "Trigger a Netlify site deployment build via API",
    targetUrl: "https://api.netlify.com/api/v1/sites/site_123/builds",
    method: "POST",
    body: { clear_cache: false },
    hints: [{ name: "clear_cache", value: false, description: "Whether to clear build cache" }],
    requireHumanApprovalForWrites: true,
  },
  {
    category: "devtools",
    folder: "render-list-services",
    name: "render-list-services",
    description: "List Render cloud services and their deployment status",
    targetUrl: "https://api.render.com/v1/services?limit=20",
    method: "GET",
    hints: [{ name: "limit", value: 20, description: "Max services to return" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "asana-create-task",
    name: "asana-create-task",
    description: "Create a new task in an Asana project deterministically",
    targetUrl: "https://app.asana.com/api/1.0/tasks",
    method: "POST",
    body: { data: { name: "Review Q4 roadmap", projects: ["proj_123"] } },
    hints: [
      { name: "task_name", value: "Review Q4 roadmap", description: "Task title" },
      { name: "project_id", value: "proj_123", description: "Asana project GID" },
    ],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "productivity",
    folder: "discord-send-message",
    name: "discord-send-message",
    description: "Post a message to a Discord channel via bot API",
    targetUrl: "https://discord.com/api/v10/channels/123456789/messages",
    method: "POST",
    body: { content: "Deployment succeeded!" },
    hints: [{ name: "content", value: "Deployment succeeded!", description: "Message text" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "ecommerce",
    folder: "delhivery-track-shipment",
    name: "delhivery-track-shipment",
    description: "Track a Delhivery shipment by waybill number",
    targetUrl: "https://track.delhivery.com/api/v1/packages/json/?waybill=1234567890",
    method: "GET",
    hints: [{ name: "waybill", value: "1234567890", description: "Delhivery AWB waybill number" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "ecommerce",
    folder: "shopify-list-products",
    name: "shopify-list-products",
    description: "List products from a Shopify store deterministically",
    targetUrl: "https://example.myshopify.com/admin/api/2024-10/products.json?limit=25",
    method: "GET",
    hints: [{ name: "limit", value: 25, description: "Max products to fetch" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "cashfree-verify-ifsc",
    name: "cashfree-verify-ifsc",
    description: "Verify an Indian bank IFSC code and fetch branch details",
    targetUrl: "https://api.cashfree.com/verification/ifsc?ifsc=HDFC0000001",
    method: "GET",
    hints: [{ name: "ifsc", value: "HDFC0000001", description: "11-character bank IFSC code" }],
    requireHumanApprovalForWrites: false,
  },
  {
    category: "india-stack",
    folder: "setu-aa-consent-status",
    name: "setu-aa-consent-status",
    description: "Check Account Aggregator consent status via Setu",
    targetUrl: "https://fiu-uat.setu.co/consents/consent_12345",
    method: "GET",
    hints: [{ name: "consent_id", value: "consent_12345", description: "Setu AA consent ID" }],
    requireHumanApprovalForWrites: false,
  },
];

async function main() {
  for (const seed of seeds) {
    const requestHeaders: Record<string, string> = {
      Authorization: "Bearer sk_live_example",
    };
    if (seed.contentType) {
      requestHeaders["Content-Type"] = seed.contentType;
    } else if (seed.body !== undefined) {
      requestHeaders["Content-Type"] = "application/json";
    }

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
          requestHeaders,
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
      idempotent: seed.idempotent,
      idempotencyHeader: seed.idempotencyHeader,
    });
    console.log(`Seeded ${seed.category}/${seed.folder}`);
  }
  console.log(`\nTotal seeded: ${seeds.length} skills.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
