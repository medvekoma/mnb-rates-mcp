import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config';

const env = { AUTH_TOKENS: 'abc' };

test('reads a single token and a comma-separated list', () => {
  assert.deepEqual(loadConfig(env).tokens, ['abc']);
  assert.deepEqual(loadConfig({ AUTH_TOKENS: ' a , b,,c ' }).tokens, ['a', 'b', 'c']);
});

test('requires at least one token', () => {
  for (const AUTH_TOKENS of [undefined, '', ' , ']) {
    assert.throws(() => loadConfig({ AUTH_TOKENS }), /AUTH_TOKENS/);
  }
});

test('takes the public URL from PUBLIC_URL, without a trailing slash', () => {
  assert.equal(loadConfig({ ...env, PUBLIC_URL: ' https://mnb.example/ ' }).publicUrl, 'https://mnb.example');
});

test('defaults to port 3000 and a localhost public URL', () => {
  assert.equal(loadConfig(env).port, 3000);
  assert.equal(loadConfig({ ...env, PUBLIC_URL: '' }).publicUrl, 'http://localhost:3000');
  assert.equal(loadConfig({ ...env, PORT: '4000' }).publicUrl, 'http://localhost:4000');
});

test('rejects a PUBLIC_URL that is not an http(s) address', () => {
  for (const PUBLIC_URL of ['mnb.example', 'ftp://mnb.example', 'https://']) {
    assert.throws(() => loadConfig({ ...env, PUBLIC_URL }), /PUBLIC_URL/);
  }
});
