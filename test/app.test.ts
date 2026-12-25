import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app';

let server: Server;
let base: string;

before(async () => {
  const app = createApp({ port: 0, publicUrl: 'https://mnb.example', tokens: ['alice-token', 'bob-token'] });
  await new Promise<void>(resolve => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

function callMcp(authorization?: string, body = '{"jsonrpc":"2.0","id":1,"method":"tools/list"}') {
  return fetch(`${base}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(authorization === undefined ? {} : { Authorization: authorization }),
    },
    body,
  });
}

test('accepts any configured token, with the scheme in any letter case', async () => {
  for (const authorization of ['Bearer alice-token', 'bearer bob-token', 'BEARER alice-token']) {
    const response = await callMcp(authorization);

    assert.equal(response.status, 200);
    assert.match(await response.text(), /get_mnb_rate/);
  }
});

test('rejects unknown, missing and malformed tokens with a docs link', async () => {
  for (const authorization of ['Bearer carol-token', 'alice-token', 'Bearer ', undefined]) {
    const response = await callMcp(authorization);

    assert.equal(response.status, 401);
    assert.equal(((await response.json()) as { docs: string }).docs, 'https://mnb.example/');
  }
});

test('answers other methods on /mcp with 405 and a docs link', async () => {
  const response = await fetch(`${base}/mcp`);

  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
  assert.equal(((await response.json()) as { docs: string }).docs, 'https://mnb.example/');
});

test('serves the docs page with the configured URL, ignoring forwarded headers', async () => {
  const response = await fetch(`${base}/`, { headers: { 'X-Forwarded-Host': 'evil.example' } });
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /https:\/\/mnb\.example\/mcp/);
  assert.doesNotMatch(html, /evil\.example/);
});

test('reports health', async () => {
  const response = await fetch(`${base}/health`);

  assert.deepEqual(await response.json(), { status: 'ok', service: 'mnb-rates' });
});

test('answers invalid JSON without exposing a stack trace', async () => {
  const response = await callMcp('Bearer alice-token', '{');

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Invalid request' });
});
