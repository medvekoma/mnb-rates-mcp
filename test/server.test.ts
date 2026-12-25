import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/server';

const client = new Client({ name: 'test', version: '1.0.0' });
const server = createMcpServer();

before(async () => {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
});

after(() => client.close());

async function getRateTool() {
  const { tools } = await client.listTools();
  const tool = tools.find(t => t.name === 'get_mnb_rate');
  assert.ok(tool);
  return tool;
}

test('sends instructions that say what the server is for', () => {
  const instructions = client.getInstructions() ?? '';

  assert.match(instructions, /Magyar Nemzeti Bank/);
  assert.match(instructions, /HUF/);
});

test('describes the tool: units, fallback and date limit', async () => {
  const tool = await getRateTool();

  assert.equal(tool.title, 'Get MNB exchange rate');
  assert.match(tool.description ?? '', /per 100 units/);
  assert.match(tool.description ?? '', /up to 7 days back/);
  assert.match(tool.description ?? '', /current date in Hungary/);
});

test('describes both parameters and requires them', async () => {
  const { inputSchema } = await getRateTool();
  const properties = inputSchema.properties as Record<string, { description?: string }>;

  assert.match(properties.currency.description ?? '', /not HUF/);
  assert.match(properties.date.description ?? '', /current date in Hungary/);
  assert.deepEqual(inputSchema.required, ['currency', 'date']);
});

test('marks the tool as a read-only call to an external service', async () => {
  const tool = await getRateTool();

  assert.deepEqual(tool.annotations, {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  });
});

test('explains the expected format for a badly formatted date', async () => {
  const result = await client.callTool({
    name: 'get_mnb_rate',
    arguments: { currency: 'EUR', date: '14/03/2025' },
  });

  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /Date must be YYYY-MM-DD/);
});
