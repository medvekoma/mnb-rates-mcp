import { test, before, after, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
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
afterEach(() => mock.restoreAll());

// Fakes the MNB SOAP response: the rates XML is escaped inside the result element
function mockMnbRate(currency: string, unit: number, rateText: string, rateDate: string) {
  const inner =
    `<MNBExchangeRates><Day date="${rateDate}">` +
    `<Rate unit="${unit}" curr="${currency}">${rateText}</Rate></Day></MNBExchangeRates>`;

  const soap =
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>' +
    '<GetExchangeRatesResponse xmlns="http://www.mnb.hu/webservices/">' +
    `<GetExchangeRatesResult>${inner.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</GetExchangeRatesResult>` +
    '</GetExchangeRatesResponse></s:Body></s:Envelope>';

  mock.method(axios, 'post', async () => ({ data: soap }));
}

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

test('declares an output schema with all fields required', async () => {
  const { outputSchema } = await getRateTool();

  assert.deepEqual(outputSchema?.required, ['currency', 'requestedDate', 'rateDate', 'rate', 'unit']);
});

test('returns the rate as structured content and as the same JSON text', async () => {
  mockMnbRate('JPY', 100, '245,67', '2025-03-14');
  // The client validates results against the output schema once it has listed the tools
  await getRateTool();

  const result = await client.callTool({
    name: 'get_mnb_rate',
    arguments: { currency: 'jpy', date: '2025-03-15' },
  });

  const expected = {
    currency: 'JPY',
    requestedDate: '2025-03-15',
    rateDate: '2025-03-14',
    rate: 245.67,
    unit: 100,
  };
  assert.deepEqual(result.structuredContent, expected);
  assert.deepEqual(result.content, [{ type: 'text', text: JSON.stringify(expected) }]);
});

test('includes a unit of 1', async () => {
  mockMnbRate('EUR', 1, '400', '2025-03-14');
  await getRateTool();

  const result = await client.callTool({
    name: 'get_mnb_rate',
    arguments: { currency: 'EUR', date: '2025-03-14' },
  });

  assert.equal((result.structuredContent as { unit?: number }).unit, 1);
});
