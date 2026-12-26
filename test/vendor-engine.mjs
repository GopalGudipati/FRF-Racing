import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const hash = path => createHash('sha256').update(readFileSync(new URL(path, import.meta.url))).digest('hex');

test('pinned engine and MIT license match verified published package', async () => {
  assert.equal(hash('../client/vendor/three.module.min.js'), '3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6');
  assert.equal(hash('../client/vendor/THREE-LICENSE.txt'), '852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d');
  const three = await import('../client/vendor/three.module.min.js');
  assert.equal(three.REVISION, '160');
  assert.equal(typeof three.WebGLRenderer, 'function');
});

test('client imports bundled engine, no remote render dependency', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const match = html.match(/<script type="importmap">\s*([\s\S]*?)<\/script>/);
  assert.ok(match);
  assert.equal(JSON.parse(match[1]).imports.three, './client/vendor/three.module.min.js');
  assert.ok(!html.includes('cdn.jsdelivr.net'));
});
