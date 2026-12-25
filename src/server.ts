import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerMnbRateTool } from './tools/mnb-rate.js';

// Sent to clients when they connect, and shown on the page at /
export const INSTRUCTIONS =
  'Official exchange rates of the Magyar Nemzeti Bank (MNB), the central bank of Hungary, ' +
  'quoted in Hungarian forints (HUF). Use it when the official MNB rate is needed, ' +
  'for example in Hungarian accounting or tax calculations, not a live market rate.';

export function createMcpServer(): McpServer {
  const server = new McpServer(
    { name: 'mnb-rates', version: '1.0.0' },
    { instructions: INSTRUCTIONS },
  );
  registerMnbRateTool(server);
  return server;
}
