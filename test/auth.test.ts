import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { authMiddleware, parseTokens, publicUrl } from '../src/auth/bearer';
import { renderDocsPage } from '../src/docs';

const originalSecret = process.env.AUTH_SECRET;
const originalPublicUrl = process.env.PUBLIC_URL;
afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
  if (originalPublicUrl === undefined) delete process.env.PUBLIC_URL;
  else process.env.PUBLIC_URL = originalPublicUrl;
});

function fakeRequest(headers: Record<string, string>): Request {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  return {
    headers: lower,
    protocol: 'http',
    get: (name: string) => lower[name.toLowerCase()],
  } as unknown as Request;
}

function run(headers: Record<string, string>) {
  let status = 200;
  let body: unknown;
  let called = false;
  const res = {
    status(code: number) {
      status = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  } as unknown as Response;
  authMiddleware(fakeRequest(headers), res, () => {
    called = true;
  });
  return { status, body, called };
}

test('parses a single token and a comma-separated list', () => {
  assert.deepEqual(parseTokens('abc'), ['abc']);
  assert.deepEqual(parseTokens(' a , b,,c '), ['a', 'b', 'c']);
  assert.deepEqual(parseTokens(undefined), []);
});

test('accepts any configured token', () => {
  process.env.AUTH_SECRET = 'alice-token,bob-token';

  assert.equal(run({ authorization: 'Bearer alice-token' }).called, true);
  assert.equal(run({ authorization: 'Bearer bob-token' }).called, true);
});

test('rejects unknown, missing and malformed tokens with a docs link', () => {
  process.env.AUTH_SECRET = 'alice-token,bob-token';
  process.env.PUBLIC_URL = 'https://example.test/';

  for (const headers of [
    { authorization: 'Bearer carol-token' },
    { authorization: 'alice-token' },
    { authorization: 'Bearer ' },
    {},
  ]) {
    const result = run(headers);
    assert.equal(result.status, 401);
    assert.equal(result.called, false);
    assert.equal((result.body as { docs: string }).docs, 'https://example.test/');
  }
});

test('fails with 500 when no token is configured', () => {
  process.env.AUTH_SECRET = ' , ';

  assert.equal(run({ authorization: 'Bearer anything' }).status, 500);
});

test('builds the public URL from proxy headers when PUBLIC_URL is not set', () => {
  delete process.env.PUBLIC_URL;

  const url = publicUrl(fakeRequest({ host: 'internal:3000', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'mnb.example' }));

  assert.equal(url, 'https://mnb.example');
});

test('docs page shows the MCP URL and escapes it', () => {
  const html = renderDocsPage('https://mnb.example');
  assert.match(html, /https:\/\/mnb\.example\/mcp/);
  assert.match(html, /Authorization: Bearer/);

  assert.doesNotMatch(renderDocsPage('https://x"><script>'), /<script>/);
});
