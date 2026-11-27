import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { run } from "./runner.js";

const server = new McpServer({
  name: "ghostskill-shopify-get-orders",
  version: "1.0.0",
});

server.tool(
  "shopify-get-orders",
  "Fetch Shopify store orders deterministically without vision browser overhead",
  {
    input: z.record(z.unknown()).default({}),
  },
  async ({ input }) => {
    const result = await run(input);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
