import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { run } from "./runner.js";

const server = new McpServer({
  name: "ghostskill-linear-create-issue",
  version: "1.0.0",
});

server.tool(
  "linear-create-issue",
  "Create a Linear issue via GraphQL deterministically at $0.00 LLM cost",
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
