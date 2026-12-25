import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { authMiddleware, publicUrl } from './auth/bearer.js';
import { renderDocsPage } from './docs.js';
import { createMcpServer } from './server.js';

// Fails at startup, not on the first request, if PUBLIC_URL is invalid
const baseUrl = publicUrl();

const app = express();

// Stateless MCP endpoint — new server instance per request
// The body is parsed only after authentication
app.post('/mcp', authMiddleware, express.json(), async (req, res, next) => {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
  });

  res.on('close', () => {
    void server.close();
  });

  // Express 4 does not catch rejected promises
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body as Record<string, unknown>);
  } catch (err) {
    next(err);
  }
});

// A stateless server has nothing to stream on GET and no session to DELETE
app.all('/mcp', (_req, res) => {
  res
    .status(405)
    .set('Allow', 'POST')
    .json({ error: 'Method not allowed', docs: `${baseUrl}/` });
});

// Public usage instructions, so the server URL is self-describing
app.get('/', (_req, res) => {
  res.type('html').send(renderDocsPage(baseUrl));
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'mnb-rates' });
});

// Express's default error handler would send the stack trace to the client
app.use((err: { status?: number }, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const status = err.status ?? 500;
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ error: status < 500 ? 'Invalid request' : 'Internal server error' });
});

const port = parseInt(process.env.PORT ?? '3000', 10);
app.listen(port, () => {
  console.log(`mnb-rates MCP server listening on port ${port}, public URL ${baseUrl}`);
});
