// Original FRF render-only motion system. No gameplay inputs, collision state,
// server changes, asset downloads or per-frame geometry allocations.
import * as THREE from './vendor/three.module.min.js';

export const clampMotion = (v, min, max) => Math.min(max, Math.max(min, v));
export const dampMotion = (current, target, rate, dt) =>
  current + (target - current) * (1 - Math.exp(-Math.max(0, rate) * Math.max(0, dt)));

export function reducedMotionEnabled(setting, systemReduced) {
  return setting === 'reduced' || !!systemReduced;
}

// Writes into a caller-owned record; speed/slip are in m/s.
export function motionTargets(out, speed, slip, boost, reduced) {
  const pace = clampMotion(Math.abs(speed) / 42, 0, 1);
  out.fov = reduced ? 0 : pace * pace * 5 + (boost ? 7 : 0);
  out.pullback = reduced ? 0 : pace * 1.4 + (boost ? 0.9 : 0);
  out.lookAhead = reduced ? 0 : pace * 3;
  out.sideLead = reduced ? 0 : clampMotion(slip * 0.18, -1.4, 1.4);
  out.level = reduced ? 'off' : boost && pace > 0.35 ? 'boost' : pace > 0.68 ? 'fast' : 'off';
  return out;
}

export function effectRates(speed, drifting, boosting, grounded, quality, reduced, out) {
  const pace = Math.abs(speed);
  const multiplier = quality <= 0 ? 1 : quality === 1 ? 0.67 : 0.35;
  out.smoke = !reduced && grounded && drifting && pace > 10 ? (16 + Math.min(28, pace * 0.6)) * multiplier : 0;
  out.boost = !reduced && boosting && pace > 12 ? (28 + Math.min(32, pace)) * multiplier : 0;
  return out;
}

export const PARTICLE_CAPACITY = 144;

// Fixed-size particle pool. One draw call with original procedural soft
// circular sprites; position, color, scale and alpha are packed once.
export class RaceMotionParticles {
  constructor(scene) {
    const n = PARTICLE_CAPACITY;
    this.positions = new Float32Array(n * 3);
    this.velocity = new Float32Array(n * 3);
    this.colors = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.alpha = new Float32Array(n);
    this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n);
    this.kind = new Uint8Array(n);
    this.cursor = 0;
    this.active = 0;
    this.smokeCarry = 0;
    this.boostCarry = 0;
    this.seed = 0x71c9a521;
    this.wheel = 0;
    this.rates = { smoke: 0, boost: 0 };
    const geo = new THREE.BufferGeometry();
    for (const [name, array, stride] of [
      ['position', this.positions, 3], ['aColor', this.colors, 3],
      ['aSize', this.size, 1], ['aAlpha', this.alpha, 1], ['aKind',this.kind,1],
    ]) geo.setAttribute(name, new THREE.BufferAttribute(array, stride).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uPixelScale: { value: 450 },uEmissionPass:{value:0} },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aKind;
        uniform float uPixelScale;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        void main() {
          vColor = aColor; vAlpha = aAlpha; vKind=aKind;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixelScale / max(1.0, -mv.z), 1.0, 96.0);
        }`,
      fragmentShader: `
        uniform float uEmissionPass;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        void main() {
          if(uEmissionPass>0.5 && vKind<0.5)discard;
          float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float soft = 1.0 - smoothstep(0.06, 1.0, r);
          if (r >= 1.0 || vAlpha < 0.003) discard;
          gl_FragColor = vec4(vColor * mix(1.,4.2,vKind), soft * soft * vAlpha);
        }`,
    });
    this.mesh = new THREE.Points(geo, mat);
    this.mesh.userData.frfBloomParticles=true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }

  random() {
    // Independent deterministic stream: visual particles never advance the
    // game's random stream (bot chat/room effects etc).
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  setViewport(height, pixelRatio) {
    this.mesh.material.uniforms.uPixelScale.value = Math.max(1, height * pixelRatio * 0.75);
  }

  reset() {
    this.life.fill(0);
    this.alpha.fill(0);
    this.active = this.cursor = this.wheel = 0;
    this.smokeCarry = this.boostCarry = 0;
    this.mesh.visible = false;
    this.mesh.geometry.attributes.aAlpha.needsUpdate = true;
  }

  emit(frame, boost) {
    const i = this.cursor;
    this.cursor = (i + 1) % PARTICLE_CAPACITY;
    const j = i * 3;
    const side = (this.wheel++ % 2 ? 1 : -1) * (boost ? 0.58 : 0.94);
    const back = boost ? 2.35 : 1.45;
    const fx = Math.sin(frame.yaw), fz = Math.cos(frame.yaw);
    const jitter = (this.random() - 0.5) * 0.35;
    this.positions[j] = frame.x - fx * back + fz * (side + jitter);
    this.positions[j + 1] = frame.y + (boost ? 0.48 : 0.18);
    this.positions[j + 2] = frame.z - fz * back - fx * (side + jitter);
    const exhaust = boost ? 10 + this.random() * 8 : 0.7 + this.random() * 1.7;
    this.velocity[j] = frame.vx * (boost ? 0.16 : 0.24) - fx * exhaust + fz * jitter * 3;
    this.velocity[j + 1] = boost ? 0.4 + this.random() : 0.7 + this.random() * 1.3;
    this.velocity[j + 2] = frame.vz * (boost ? 0.16 : 0.24) - fz * exhaust - fx * jitter * 3;
    const life = boost ? 0.22 + this.random() * 0.22 : 0.7 + this.random() * 0.55;
    this.life[i] = this.maxLife[i] = life;
    this.kind[i] = boost ? 1 : 0;
    this.size[i] = boost ? 0.48 : 0.8;
    this.alpha[i] = boost ? 0.86 : 0.28;
    this.colors[j] = boost ? 0.22 : 0.72;
    this.colors[j + 1] = boost ? 0.83 : 0.76;
    this.colors[j + 2] = boost ? 1 : 0.82;
  }

  step(dt, frame) {
    dt = clampMotion(dt, 0, 0.05);
    if (frame.reduced) { if (this.active) this.reset(); return; }
    const rates = effectRates(frame.speed, frame.drift, frame.boost, frame.grounded, frame.quality, false, this.rates);
    // Stop accumulating when an effect is inactive, including through menus.
    this.smokeCarry = rates.smoke ? this.smokeCarry + rates.smoke * dt : 0;
    this.boostCarry = rates.boost ? this.boostCarry + rates.boost * dt : 0;
    let emitted = false;
    while (this.smokeCarry >= 1) { this.emit(frame, false); this.smokeCarry--; emitted = true; }
    while (this.boostCarry >= 1) { this.emit(frame, true); this.boostCarry--; emitted = true; }
    if (!this.active && !emitted) return;
    let active = 0;
    for (let i = 0; i < PARTICLE_CAPACITY; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] = Math.max(0, this.life[i] - dt);
      if (!this.life[i]) { this.alpha[i] = 0; continue; }
      active++;
      const j = i * 3, remaining = this.life[i] / this.maxLife[i];
      this.positions[j] += this.velocity[j] * dt;
      this.positions[j + 1] += this.velocity[j + 1] * dt;
      this.positions[j + 2] += this.velocity[j + 2] * dt;
      if (this.kind[i]) {
        this.size[i] = 0.36 + remaining * 0.28;
        this.alpha[i] = remaining * 0.85;
      } else {
        this.size[i] = 0.8 + (1 - remaining) * 2.2;
        this.alpha[i] = remaining * remaining * 0.34;
      }
    }
    this.active = active;
    this.mesh.visible = active > 0;
    const attrs = this.mesh.geometry.attributes;
    attrs.position.needsUpdate = attrs.aColor.needsUpdate = attrs.aSize.needsUpdate = attrs.aAlpha.needsUpdate = attrs.aKind.needsUpdate = true;
  }
}
