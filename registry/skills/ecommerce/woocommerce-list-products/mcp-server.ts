import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { run } from "./runner.js";

const server = new McpServer({
  name: "ghostskill-woocommerce-list-products",
  version: "1.0.0",
});

server.tool(
  "woocommerce-list-products",
  "List WooCommerce catalog products deterministically",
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
