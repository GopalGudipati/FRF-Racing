// Run with node --test test/offline-shell.mjs; no browser or dependencies needed.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const origin = 'https://race.example/';
function harness({ installFails = false, cached = null, networkFails = false, networkResponse = null } = {}) {
  const listeners = new Map(), deleted = [], installed = [], writes = [];
  let skipped = false, claimed = false, network = 0;
  const cache = {
    addAll: async urls => { if (installFails) throw Error('unavailable'); installed.push(...urls); },
    match: async () => cached,
    put: async (...args) => { writes.push(args); },
  };
  runInNewContext(source, {
    URL, Set, Response,
    self: {
      registration: { scope: origin },
      addEventListener: (name, handler) => listeners.set(name, handler),
      skipWaiting: async () => { skipped = true; },
      clients: { claim: async () => { claimed = true; } },
    },
    caches: {
      open: async () => cache,
      keys: async () => ['frf-shell-v4', 'frf-shell-v5', 'frf-shell-v6', 'frf-shell-v7', 'frf-shell-v8', 'frf-shell-v9', 'unrelated-app'],
      delete: async key => deleted.push(key),
    },
    fetch: async () => { network++; if (networkFails) throw Error('offline'); return networkResponse||new Response('network'); },
  });
  const fire = (name, request) => {
    let result;
    listeners.get(name)({ request, waitUntil: promise => { result = promise; }, respondWith: promise => { result = promise; } });
    return result;
  };
  return { fire, deleted, installed, writes, get skipped() { return skipped; }, get claimed() { return claimed; }, get network() { return network; } };
}

test('all shell assets must install before activation', async () => {
  const good = harness();
  await good.fire('install');
  assert.equal(good.skipped, true);
  assert.ok(good.installed.includes('./game.js'));
  assert.ok(good.installed.includes('./client/trackdefs.js'));
  assert.ok(good.installed.includes('./client/race-motion.js'));
  assert.ok(good.installed.includes('./client/race-visuals.js'));
  assert.ok(good.installed.includes('./client/race-world.js'));
  assert.ok(good.installed.includes('./client/street-stream.js'));
  assert.ok(good.installed.includes('./client/procedural-surfaces.js'));
  assert.ok(good.installed.includes('./client/hdri-environment.js'));
  assert.ok(good.installed.includes('./client/race-shadows.js'));
  assert.ok(good.installed.includes('./client/race-bloom.js'));
  assert.ok(good.installed.includes('./client/race-reflections.js'));
  assert.ok(good.installed.includes('./client/race-volumetrics.js'));
  assert.ok(good.installed.every(url=>!url.endsWith('.hdr')));
  assert.ok(good.installed.includes('./client/model-assets.js'));
  for(const name of ['sport', 'muscle', 'sedan', 'hatch', 'police', 'hotel', 'hotel-tower', 'palm', 'streetlight'])assert.ok(good.installed.includes('./client/models/'+name+'.glb'));
  assert.ok(good.installed.includes('./client/vendor/three.module.min.js'));
  assert.ok(good.installed.every(url => url.startsWith('./')));
  const bad = harness({ installFails: true });
  await assert.rejects(bad.fire('install'), /unavailable/);
  assert.equal(bad.skipped, false);
});

test('activation clears only outdated FRF shell caches', async () => {
  const h = harness();
  await h.fire('activate');
  assert.deepEqual(h.deleted, ['frf-shell-v4', 'frf-shell-v5', 'frf-shell-v6', 'frf-shell-v7', 'frf-shell-v8', 'frf-shell-v9']);
  assert.equal(h.claimed, true);
});

test('offline shell uses cached engine and game files without network', async () => {
  const h = harness({ cached: new Response('cached'), networkFails: true });
  for (const url of [origin, origin + 'game.js', origin + 'client/race-motion.js', origin + 'client/race-visuals.js', origin + 'client/race-world.js', origin + 'client/vendor/three.module.min.js']) {
    assert.ok(await h.fire('fetch', { url, method: 'GET' }));
  }
  assert.equal(h.network, 0);
});

test('private, API, non-shell and non-GET requests bypass worker', () => {
  const h = harness();
  for (const path of ['api/v1/auth/refresh', '.env', 'game.js?different=1', 'docs/AUDIT-V3.md']) {
    assert.equal(h.fire('fetch', { url: origin + path, method: 'GET' }), undefined);
  }
  assert.equal(h.fire('fetch', { url: origin + 'game.js', method: 'POST' }), undefined);
  assert.equal(h.fire('fetch', { url: 'https://example.com/game.js', method: 'GET' }), undefined);
});

test('missing asset recovers online or returns an explicit offline failure', async () => {
  const online = harness();
  assert.equal((await online.fire('fetch', { url: origin + 'game.js', method: 'GET' })).status, 200);
  assert.equal(online.writes.length, 1);
  const offline = harness({ networkFails: true });
  assert.equal((await offline.fire('fetch', { url: origin + 'game.js', method: 'GET' })).status, 503);
});

test('optional HDRI is cached only on valid local success and is never mandatory offline',async()=>{
  const req={url:origin+'client/hdri/kloppenheim_05_puresky_2k.hdr',method:'GET'};
  const absent=harness({networkResponse:new Response(null,{status:204})});
  assert.equal((await absent.fire('fetch',req)).status,204);assert.equal(absent.writes.length,0);
  const present=harness({networkResponse:new Response('rgbe',{headers:{'content-type':'image/vnd.radiance'}})});
  assert.equal((await present.fire('fetch',req)).status,200);assert.equal(present.writes.length,1);
  const off=harness({networkFails:true});assert.equal((await off.fire('fetch',req)).status,204);
  const cached=harness({networkFails:true,cached:new Response('cached HDR')});
  assert.equal(await (await cached.fire('fetch',req)).text(),'cached HDR');
  const arbitrary=harness();assert.equal(arbitrary.fire('fetch',{...req,url:origin+'client/hdri/random.hdr'}),undefined);
});
