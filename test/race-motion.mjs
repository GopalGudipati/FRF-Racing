import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from '../client/vendor/three.module.min.js';
import { dampMotion, motionTargets, reducedMotionEnabled, effectRates, RaceMotionParticles, PARTICLE_CAPACITY } from '../client/race-motion.js';

test('frame-rate-independent motion damping converges without overshoot', () => {
  const sample = fps => { let v = 0; for (let i = 0; i < fps; i++) v = dampMotion(v, 1, 8, 1/fps); return v; };
  assert.ok(Math.abs(sample(30) - sample(120)) < 1e-10);
  assert.equal(dampMotion(0.5, 1, 8, 0), 0.5);
  assert.ok(sample(60) > 0.99 && sample(60) <= 1);
});

test('camera animation scales with speed, boost and lateral slip, not physics', () => {
  const rest = motionTargets({}, 0, 0, false, false);
  const fast = motionTargets({}, 42, 9, false, false);
  const boost = motionTargets({}, 42, -9, true, false);
  assert.equal(rest.level, 'off');
  assert.equal(fast.level, 'fast');
  assert.equal(boost.level, 'boost');
  assert.ok(boost.fov > fast.fov && fast.fov > rest.fov);
  assert.ok(boost.sideLead < 0 && fast.sideLead > 0);
  assert.deepEqual(motionTargets({}, 49, 20, true, true), { fov: 0, pullback: 0, lookAhead: 0, sideLead: 0, level: 'off' });
});

test('reduced motion respects both user and operating system', () => {
  assert.equal(reducedMotionEnabled('auto', false), false);
  assert.equal(reducedMotionEnabled('auto', true), true);
  assert.equal(reducedMotionEnabled('reduced', false), true);
});

test('quality tiers reduce particle budget, stationary cars and airborne drift do not emit smoke', () => {
  const high = effectRates(32, true, true, true, 0, false, {});
  const low = effectRates(32, true, true, true, 2, false, {});
  assert.ok(high.smoke > low.smoke && high.boost > low.boost);
  assert.deepEqual(effectRates(0, true, true, true, 0, false, {}), { smoke: 0, boost: 0 });
  assert.equal(effectRates(32, true, false, false, 0, false, {}).smoke, 0);
  assert.deepEqual(effectRates(32, true, true, true, 0, true, {}), { smoke: 0, boost: 0 });
});

test('particle pool is bounded, buffers stable, effects expire and reset', () => {
  const scene = new Scene();
  const fx = new RaceMotionParticles(scene);
  const positions = fx.positions;
  const frame = { x: 10, y: 0, z:20, yaw:0, vx:0, vz:32, speed:32, drift:true, boost:true, grounded:true, quality:0, reduced:false };
  for (let i = 0; i < 600; i++) fx.step(1/60, frame);
  assert.ok(fx.active > 0 && fx.active <= PARTICLE_CAPACITY);
  assert.equal(fx.positions, positions);
  assert.equal(scene.children.length, 1);
  assert.equal(fx.mesh.visible, true);
  assert.ok(fx.positions.every(Number.isFinite));
  assert.ok(fx.kind.some(value => value === 1));
  frame.boost = frame.drift = false;
  for (let i = 0; i < 120; i++) fx.step(1/60, frame);
  assert.equal(fx.active, 0);
  assert.equal(fx.mesh.visible, false);
  frame.boost = true;
  for (let i = 0; i < 30; i++) fx.step(1/60, frame);
  assert.ok(fx.active > 0);
  frame.reduced = true;
  fx.step(1/60, frame);
  assert.equal(fx.active, 0);
  assert.equal(fx.mesh.visible, false);
  assert.ok(fx.alpha.every(a => a === 0));
  fx.setViewport(800, 1.25);
  assert.equal(fx.mesh.material.uniforms.uPixelScale.value, 750);
});
