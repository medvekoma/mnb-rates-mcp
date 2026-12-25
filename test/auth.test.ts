import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { authMiddleware, parseTokens, publicUrl } from '../src/auth/bearer';
import { renderDocsPage } from '../src/docs';

const originalTokens = process.env.AUTH_TOKENS;
const originalPublicUrl = process.env.PUBLIC_URL;
beforeEach(() => {
  process.env.PUBLIC_URL = 'https://example.test';
});
afterEach(() => {
  if (originalTokens === undefined) delete process.env.AUTH_TOKENS;
  else process.env.AUTH_TOKENS = originalTokens;
  if (originalPublicUrl === undefined) delete process.env.PUBLIC_URL;
  else process.env.PUBLIC_URL = originalPublicUrl;
});

function fakeRequest(headers: Record<string, string>): Request {
  return { headers } as unknown as Request;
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
  process.env.AUTH_TOKENS = 'alice-token,bob-token';

  assert.equal(run({ authorization: 'Bearer alice-token' }).called, true);
  assert.equal(run({ authorization: 'Bearer bob-token' }).called, true);
});

test('accepts the Bearer scheme in any letter case', () => {
  process.env.AUTH_TOKENS = 'alice-token';

  assert.equal(run({ authorization: 'bearer alice-token' }).called, true);
  assert.equal(run({ authorization: 'BEARER alice-token' }).called, true);
});

test('rejects unknown, missing and malformed tokens with a docs link', () => {
  process.env.AUTH_TOKENS = 'alice-token,bob-token';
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
  process.env.AUTH_TOKENS = ' , ';

  assert.equal(run({ authorization: 'Bearer anything' }).status, 500);
});

test('takes the public URL from PUBLIC_URL, without a trailing slash', () => {
  process.env.PUBLIC_URL = ' https://mnb.example/ ';

  assert.equal(publicUrl(), 'https://mnb.example');
});

test('defaults to localhost when PUBLIC_URL is not set', () => {
  process.env.PORT = '4000';
  for (const value of [undefined, '']) {
    if (value === undefined) delete process.env.PUBLIC_URL;
    else process.env.PUBLIC_URL = value;

    assert.equal(publicUrl(), 'http://localhost:4000');
  }
  delete process.env.PORT;
  assert.equal(publicUrl(), 'http://localhost:3000');
});

test('rejects a PUBLIC_URL that is not an http(s) address', () => {
  for (const value of ['mnb.example', 'ftp://mnb.example', 'https://']) {
    process.env.PUBLIC_URL = value;

    assert.throws(() => publicUrl(), /PUBLIC_URL/);
  }
});

test('docs page shows the MCP URL and escapes it', () => {
  const html = renderDocsPage('https://mnb.example');
  assert.match(html, /https:\/\/mnb\.example\/mcp/);
  assert.match(html, /Authorization: Bearer/);

  assert.doesNotMatch(renderDocsPage('https://x"><script>'), /<script>/);
});
