// The light you carry. It is the same in every chapter: a bright heart, a halo, the wisps you have gathered circling you, and a wake of
// vapor. It also tells the painted world where you are, so that whatever you pass can answer (see charm in path.js).
import * as THREE from '../vendor/three.module.min.js';
import { Sprites } from './fx.js';
import { shared, clamp, smooth } from './path.js';

export class Aura {
  constructor(sprites, camera) { this.front = new Sprites(12); this.front.renderOrder = 62; Object.assign(this, { sprites, camera, last: new THREE.Vector3(), vel: new THREE.Vector3(), R: new THREE.Vector3(), U: new THREE.Vector3(), B: new THREE.Vector3(), Q: new THREE.Vector3(), bits: Array.from({ length: 30 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1, size: 1, ph: 0 })), i: 0, due: 0, n: 0, ring: 9, spin: 0 }); }
  // A chapter begins: how many wisps came with you
  reset(n = 5) { this.n = n; this.fresh = true; this.ring = 9; for (const b of this.bits) b.age = 9; }
  call() { this.ring = 0; }   // one ring of light: you have the drop in hand again
  // size: about the drop's radius. glow: 0 to 1, how well you have gathered. got: how many things. reach: how far the world notices you. heart: how much of the bright core to lay over the drop itself
  draw(P, dt, time, { size = 1, glow = 0.3, got = 0, pulse = 0, reach = 12, heart = 0.5, halo = 1, dim = 1, wide = 1 }) {
    const { sprites, camera, vel, R, U, B, Q } = this; R.setFromMatrixColumn(camera.matrixWorld, 0); U.setFromMatrixColumn(camera.matrixWorld, 1); B.setFromMatrixColumn(camera.matrixWorld, 2);
    if (this.fresh || P.distanceTo(this.last) > 12) { this.last.copy(P); vel.set(0, 0, 0); this.fresh = false; } else if (dt > 0) { Q.copy(P).sub(this.last).divideScalar(dt); vel.lerp(Q, Math.min(1, dt * 8)); this.last.copy(P); }
    shared.uMe.value.set(P.x, P.y, P.z, reach); this.ring += dt; shared.uCharm.value.set(dim * (0.55 + 0.45 * glow), Math.min(this.ring, 9), pulse);
    const breath = 1 + 0.07 * Math.sin(time * 2.4), z = size * (0.9 + 0.35 * glow) * breath * (1 + 0.22 * pulse), want = 5 + Math.min(17, got * 0.28); this.n += (want - this.n) * Math.min(1, dt); this.spin += dt * (1 + 0.6 * pulse);
    sprites.add(P, z * 4.6, 0.42, 0.64, 0.95, (0.30 + 0.16 * glow) * dim * halo, 3);
    this.front.begin(); this.front.add(P, z * 1.15, 0.90, 0.97, 1.0, (0.55 + 0.35 * glow + 0.3 * pulse) * dim, 0); this.front.add(P, z * 3.4, 0.45, 0.70, 1.0, (0.16 + 0.10 * glow + 0.15 * pulse) * dim * halo, 3); this.front.end(); this.front.visible = dim > 0.01;   // the heart shines through the drop itself
    if (heart > 0) { sprites.add(P, z * 2.4, 0.86, 0.95, 1.0, heart * dim, 0); for (let i = 1; i < 6; i++) { const a = time * 2.6 - i * 0.55, q = 0.42 * i * size; Q.copy(P).addScaledVector(R, Math.cos(a) * q).addScaledVector(U, Math.sin(a) * q * 0.75); sprites.add(Q, z * (1.5 - i * 0.15), 0.62, 0.82, 1.0, (0.20 - i * 0.028) * dim * heart * 2, 0); } }
    for (let i = 0; i < this.n; i++) { const a = this.spin * (1.0 + (i % 5) * 0.16) + i * 2.4, q = size * wide * (1.75 + (i % 7) * 0.30 + i * 0.02), on = Math.min(1, this.n - i); Q.copy(P).addScaledVector(R, Math.cos(a) * q).addScaledVector(U, Math.sin(a) * q * 0.72).addScaledVector(B, Math.sin(a * 0.7 + i) * size * wide * 1.3); sprites.add(Q, size * (0.50 + (i % 3) * 0.13), 0.80, 0.94, 1.0, 0.80 * on * dim * (0.75 + 0.25 * Math.sin(time * 3 + i * 1.7)), 0); }
    // The wake: a little light let go of, hanging where you were
    this.due += dt * 17 * dim; while (this.due > 1) { this.due--; const b = this.bits[this.i++ % 30], a = Math.random() * 6.28, q = Math.random() * size * 0.8; b.p.copy(P).addScaledVector(R, Math.cos(a) * q).addScaledVector(U, Math.sin(a) * q); b.v.copy(vel).multiplyScalar(0.62 + 0.28 * Math.random()).addScaledVector(R, Math.cos(a) * size * 0.5).addScaledVector(U, Math.sin(a) * size * 0.4); b.age = 0; b.life = 0.8 + Math.random() * 0.8; b.size = size * (0.42 + 0.42 * Math.random()); b.ph = Math.random() * 9; }
    for (const b of this.bits) { if (b.age > b.life) continue; b.age += dt; b.p.addScaledVector(b.v, dt); const k = b.age / b.life; sprites.add(b.p, b.size * (1 + 0.8 * k), 0.68, 0.88, 1.0, 0.55 * dim * (1 - k) * Math.min(1, k * 7) * (0.6 + 0.4 * Math.sin(time * 7 + b.ph)) * smooth(2, 5, b.p.distanceTo(camera.position) / Math.max(size, 0.6)), 0); }
    if (this.ring < 1.5) { const k = this.ring / 1.5, r = size * (1.5 + 11 * (1 - (1 - k) * (1 - k))); for (let i = 0; i < 40; i++) { const a = i * 0.15708; Q.copy(P).addScaledVector(R, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r); sprites.add(Q, size * 0.62, 0.80, 0.95, 1.0, 0.75 * (1 - k) * (1 - k), 0); } }
  }
  off() { shared.uMe.value.w = 0; this.front.visible = false; }
}
export const near = (d, r) => smooth(r, r * 0.35, d);
