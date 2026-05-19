import 'dotenv/config';
import express from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { authMiddleware } from './auth/bearer.js';
import { registerMnbRateTool } from './tools/mnb-rate.js';

const app = express();
app.use(express.json());

function createMcpServer(): McpServer {
  const server = new McpServer({
    name: 'mnb-rates',
    version: '1.0.0',
  });
  registerMnbRateTool(server);
  return server;
}

// Stateless MCP endpoint — new server instance per request
app.all('/mcp', authMiddleware, async (req, res) => {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
  });

  res.on('close', () => {
    void server.close();
  });

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body as Record<string, unknown>);
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'mnb-rates' });
});

const port = parseInt(process.env.PORT ?? '3000', 10);
app.listen(port, () => {
  console.log(`mnb-rates MCP server listening on port ${port}`);
});
