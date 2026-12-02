// Tests for imagine.mjs. Run: node --test scripts/imagine.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_BASE, MOCK_CALLBACK, applyRewrites, extensionOf, kindOf, resolveConnection, toEnvelope } from './imagine.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'imagine.mjs');

test('toEnvelope: a bare brief gets an id and the mock callback, and stays the payload', () => {
  const env = toEnvelope({ brief: 'x', brand: 'ionos' });
  assert.match(env.requestId, /^imagine-/);
  assert.equal(env.callbackUrl, MOCK_CALLBACK);
  assert.deepEqual(env.payload, { brief: 'x', brand: 'ionos' });
});

test('toEnvelope: a hand-off bundle lifts requestId and callbackUrl out of the payload', () => {
  const env = toEnvelope({ brief: 'x', requestId: 'r1', callbackUrl: 'https://cb.example/x' });
  assert.deepEqual(env, { requestId: 'r1', payload: { brief: 'x' }, callbackUrl: 'https://cb.example/x' });
});

test('toEnvelope: an envelope passes through, and --id wins', () => {
  const env = toEnvelope({ requestId: 'r1', payload: { brief: 'x' } }, { id: 'r2' });
  assert.deepEqual(env, { requestId: 'r2', payload: { brief: 'x' }, callbackUrl: MOCK_CALLBACK });
});

test('resolveConnection: environment first, then the secrets files (later file wins), then the cloud default', () => {
  const dir = mkdtempSync(join(tmpdir(), 'imagine-sec-'));
  assert.deepEqual(resolveConnection({}, dir), { base: DEFAULT_BASE, token: '' });
  writeFileSync(join(dir, 'imagine.env'), 'MODERATOR_TOKEN=from-imagine\n');
  writeFileSync(join(dir, 'agent-svc.env'), 'AGENT_AUTH_TOKEN=from-agent\nMODERATOR_BASE=http://local:8082/\n');
  assert.deepEqual(resolveConnection({}, dir), { base: 'http://local:8082', token: 'from-agent' });
  assert.deepEqual(resolveConnection({ MODERATOR_TOKEN: 't', MODERATOR_BASE: 'https://m' }, dir), { base: 'https://m', token: 't' });
});

test('extensionOf / kindOf / applyRewrites', () => {
  assert.equal(extensionOf('https://s3/x/v1.SVG'), 'svg');
  assert.equal(extensionOf('https://s3/x/v1', 'image/webp'), 'webp');
  assert.equal(kindOf('svg'), 'animated-svg');
  assert.equal(kindOf('webp'), 'image');
  assert.equal(kindOf('mp4'), 'video');
  assert.equal(applyRewrites('http://a:8080/o/v1.svg', [['http://a:8080', 'http://localhost:8080']]), 'http://localhost:8080/o/v1.svg');
});

/** A fake moderator: /create accepts a brief with `brief`, /jobs answers running then done, /files serves an SVG. */
function fakeModerator() {
  let polls = 0; const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: body ? JSON.parse(body) : undefined });
      const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.url === '/create') {
        const b = JSON.parse(body);
        return b.payload?.brief ? json(202, { requestId: b.requestId, status: 'accepted' })
          : json(400, { error: 'validation_failed', issues: [{ path: ['payload', 'brief'], message: 'Required' }] });
      }
      if (req.url === '/jobs/r1') {
        polls++;
        return json(200, polls < 2 ? { requestId: 'r1', status: 'running' }
          : { requestId: 'r1', status: 'done', outputs: { videos: { v1: 'http://internal:9/files/v1.svg' } }, warnings: [] });
      }
      if (req.url === '/files/v1.svg') { res.writeHead(200, { 'content-type': 'image/svg+xml' }); return res.end('<svg/>'); }
      json(404, { error: 'not_found' });
    });
  });
  return new Promise((ok) => server.listen(0, () => ok({ server, seen, base: `http://127.0.0.1:${server.address().port}` })));
}

function run(args, env) {
  return new Promise((ok) => {
    execFile(process.execPath, [SCRIPT, ...args], { env }, (err, stdout) => ok({ code: err?.code ?? 0, out: JSON.parse(stdout) }));
  });
}

test('submit / wait against a fake moderator', async () => {
  const { server, seen, base } = await fakeModerator();
  const home = mkdtempSync(join(tmpdir(), 'imagine-home-'));
  const env = { PATH: process.env.PATH, HOME: home, MODERATOR_BASE: base, MODERATOR_TOKEN: 'secret-token' };
  try {
    const brief = join(home, 'brief.json');
    writeFileSync(brief, JSON.stringify({ brief: 'Context: LOGO.\n\n# LOGO FERTIG\n\nIhr Logo ist fertig.', brand: 'ionos', requestId: 'r1' }));
    const ok = await run(['submit', brief], env);
    assert.equal(ok.code, 0);
    assert.deepEqual(ok.out, { base, requestId: 'r1', status: 'accepted' });
    const create = seen.find((s) => s.url === '/create');
    assert.equal(create.auth, 'Bearer secret-token');
    assert.equal(create.body.payload.requestId, undefined, 'the id is lifted out of the payload');
    assert.equal(create.body.callbackUrl, MOCK_CALLBACK);
    assert.ok(!JSON.stringify(ok.out).includes('secret-token'), 'the token is never printed');

    const bad = join(home, 'bad.json');
    writeFileSync(bad, JSON.stringify({ brand: 'ionos' }));
    const rejected = await run(['submit', bad, '--id', 'r2'], env);
    assert.equal(rejected.code, 2);
    assert.deepEqual(rejected.out.issues, ['payload.brief: Required']);

    const out = join(home, 'out');
    mkdirSync(out);
    const done = await run(['wait', 'r1', '--out', out, '--interval-sec', '0.05', '--rewrite', `http://internal:9=${base}`], env);
    assert.equal(done.code, 0);
    assert.equal(done.out.status, 'done');
    assert.equal(done.out.files.length, 1);
    assert.equal(done.out.files[0].kind, 'animated-svg');
    assert.equal(readFileSync(done.out.files[0].path, 'utf8'), '<svg/>');

    const noKey = await run(['submit', brief], { PATH: process.env.PATH, HOME: home, MODERATOR_BASE: base });
    assert.equal(noKey.code, 3);
    assert.equal(noKey.out.error, 'no_token');
  } finally {
    server.close();
  }
});
