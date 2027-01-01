// Small lives along The Aqueduct that have nothing to do with you: bass that slipped in with the river, somebody fishing, leaves on the wind.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smooth, rng } from './path.js';
import { paint, V, TAU } from './banks.js';
import { Body, Herd, VERT, FRAG, SWIM, fine } from './life.js';

// tint 0: a striped bass, silver with long dark lines. tint 1: a largemouth, green and gold with one broken band
export function makeBass(max) {
  const b = new Body(); b.loft(fine([[-0.50, -0.010, 0.010, 0.012], [-0.465, -0.006, 0.030, 0.036], [-0.40, 0, 0.050, 0.072], [-0.30, 0.006, 0.064, 0.108], [-0.17, 0.008, 0.070, 0.134], [-0.03, 0.004, 0.068, 0.138], [0.10, 0, 0.056, 0.118], [0.22, 0, 0.038, 0.080], [0.31, 0.002, 0.024, 0.048], [0.38, 0.003, 0.015, 0.038], [0.43, 0.003, 0.008, 0.040]], 2));
  b.fan([[0, 0.003, 0.40], [0, 0.044, 0.42], [0, 0.118, 0.535], [0, 0.080, 0.535], [0, 0.020, 0.500], [0, 0.003, 0.495]]).fan([[0, 0.003, 0.40], [0, 0.003, 0.495], [0, -0.016, 0.500], [0, -0.076, 0.535], [0, -0.112, 0.535], [0, -0.038, 0.42]]);
  b.fan([[0, 0.125, -0.17], [0, 0.205, -0.115], [0, 0.222, -0.07], [0, 0.200, -0.02], [0, 0.160, 0.03], [0, 0.128, 0.045]]).fan([[0, 0.112, 0.07], [0, 0.190, 0.115], [0, 0.165, 0.18], [0, 0.082, 0.235]]).fan([[0, -0.104, 0.11], [0, -0.178, 0.165], [0, -0.140, 0.205], [0, -0.070, 0.235]]);   // two fins along the back, the first one spiny
  for (const e of [-1, 1]) b.fan([[e * 0.060, -0.030, -0.27], [e * 0.150, -0.075, -0.15], [e * 0.130, -0.095, -0.13], [e * 0.062, -0.060, -0.23]]).fan([[e * 0.036, -0.120, -0.17], [e * 0.070, -0.190, -0.09], [e * 0.025, -0.128, -0.10]]);
  return new Herd(b.done(), paint(VERT(SWIM), FRAG(`float lm = vI.z, h = vL.y/(0.145 - 0.11*smoothstep(-0.03, 0.40, vL.z)), back = smoothstep(0.20, 0.72, h), belly = smoothstep(-0.25, -0.75, h);
    if(vP.x < 0.5){ c = mix(mix(vec3(0.74,0.80,0.80), vec3(0.17,0.27,0.27), back), mix(vec3(0.56,0.58,0.24), vec3(0.14,0.22,0.08), back), lm); c = mix(c, vec3(0.97,0.96,0.88), belly);
      float ln = abs(fract(h*3.6 + 0.2) - 0.5), broken = step(0.24, noise(vec2(vL.z*34.0, floor(h*3.6 + 0.2)*7.0))), lines = smoothstep(0.17, 0.09, ln)*broken*smoothstep(-0.62, -0.5, h)*smoothstep(-0.33, -0.28, vL.z), band = smoothstep(0.30, 0.12, abs(h - 0.02 + 0.16*(noise(vec2(vL.z*40.0, 3.0)) - 0.5)))*smoothstep(0.25, 0.42, noise(vec2(vL.z*30.0, 9.0)));
      c = mix(c, vec3(0.07,0.10,0.12), mix(lines*0.85, band*0.75*smoothstep(-0.46, -0.40, vL.z), lm)); c = mix(c, c*0.6, smoothstep(0.012, 0.004, abs(vL.z + 0.285 + 6.0*vL.y*vL.y))); c = mix(c, vec3(0.10,0.08,0.07), smoothstep(0.006, 0.002, abs(vL.y + 0.016 + (vL.z + 0.48)*0.16))*step(vL.z, mix(-0.42, -0.385, lm))*0.8); }
    else c = mix(vec3(0.36,0.44,0.44), vec3(0.34,0.36,0.16), lm)*(0.8 + 0.3*sin(vP.y*40.0));
    vec3 v = normalize(cameraPosition - vW); e += vec3(0.5,0.75,0.85)*pow(1.0 - abs(dot(n, v)), 2.5)*0.12; float ey = length(vL.yz - vec2(0.026, -0.405)); if(vP.x < 0.5 && ey < 0.017){ c = mix(vec3(0.01,0.02,0.03), vec3(0.92,0.80,0.42), smoothstep(0.009, 0.012, ey)); }`)), max);
}
// They keep to their own places, nose to the current, or cruise from one wall to the other. If you come close they lean out of the way
export function bassPlaces(from, to, skip) { const r = rng(733), o = []; for (let s = from; s < to; s += 105 + r() * 120) { if (skip(s)) continue; const n = r() < 0.35 ? 2 : r() < 0.15 ? 3 : 1, big = r() < 0.34 ? 1 : 0, e = r() < 0.5 ? -1 : 1; for (let i = 0; i < n; i++) o.push({ s: s + i * (5 + r() * 6), u: e * (7 + r() * 15) + i * 5, y: -12.5 + r() * 6, tint: big, z: (big ? 4.4 : 5.4) + r() * 2, ph: r() * 9, roam: r() < 0.45, away: 0 }); } return o; }

// Leaves
export function makeLeaves(max) {
  const pos = [], part = [], idx = [], N = 6; for (let i = 0; i <= N; i++) { const t = i / N, w = 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.8) * (1 - 0.35 * t); for (let j = -1; j <= 1; j++) { pos.push(j * w, 0.10 * Math.abs(j) + 0.16 * Math.sin(t * 3), 0.5 - t); part.push(j, t); } if (i) for (let j = 0; j < 2; j++) { const k = i * 3 + j; idx.push(k - 3, k - 2, k, k - 2, k + 1, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(part, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new Herd(g, paint(VERT(''), FRAG(`c = mix(mix(vec3(0.95,0.66,0.16), vec3(0.80,0.34,0.12), smoothstep(0.35, 0.65, vI.z)), vec3(0.62,0.66,0.20), smoothstep(0.78, 0.84, vI.z)); c *= 0.8 + 0.35*noise(vL.xz*9.0 + vI.z*20.0); c = mix(c, c*1.35 + 0.05, smoothstep(0.10, 0.02, abs(vP.x))); e = c*0.10;`)), max);
}
export class Leaves {   // gusts that come down off the hill in a few places and cross the water. Most blow over, a few come down on it and ride along
  constructor(gusts, half, bend, wave) { this.herd = makeLeaves(90); Object.assign(this, { gusts, half, bend, wave }); const r = rng(419); this.list = Array.from({ length: 46 }, () => ({ a: r() * 170 - 40, d: r(), y: r(), v: 0.8 + 0.5 * r(), ph: r() * 9, k: r(), z: 2.4 + 1.3 * r(), wet: r() < 0.3 })); this.P = V(); this.F = V(); this.U = V(); }
  start() { this.age = this.gusts.map(() => -1); }
  step(dt, s, over, show) {
    const { herd, P, F, U } = this; herd.begin(); this.gusts.forEach((g, i) => { if (s > g - (g < 400 ? 230 : 300) && this.age[i] < 0) this.age[i] = 0; if (this.age[i] < 0 || s > g + 170) return; const t = (this.age[i] += dt); if (!show || !over) return;
      for (const e of this.list) { const w = t * e.v - e.d * 9; if (w < 0) continue; const go = 19, H = this.half(g + e.a), land = 0.5 * H * (e.k * 2 - 1), t1 = (108 - land) / go; let u = 108 - go * w, st = g + e.a + 5 * Math.sin(w * 0.7 + e.ph), y = 9 + 13 * e.y + 4.5 * Math.sin(w * 1.5 + e.ph) + 2 * Math.sin(w * 3.1 + e.ph * 2), flat = 0; const a = w * 3.4 * e.v + e.ph;
        if (e.wet) { flat = smooth(t1 - 1.6, t1, w); if (w > t1) { u = land; st += (w - t1) * 9; } y = lerp(y, this.wave(land + this.bend(st), -st) + 0.25, flat); } else if (u < -115) continue; else y += 3 * smooth(40, 110, -u); const z = e.z * smooth(0, 0.6, w) * (e.wet ? 1 : smooth(-115, -90, u));
        P.set(u + this.bend(st), y, -st); F.set(Math.cos(a * 0.6), 0.75 * Math.sin(a) * (1 - flat), Math.sin(a * 0.6)); if (flat) { const b = e.ph + w * 0.15; F.x = lerp(F.x, Math.cos(b), flat); F.z = lerp(F.z, Math.sin(b), flat); } U.set(0.9 * Math.sin(a * 0.83) * (1 - flat), 1, 0.9 * Math.cos(a * 1.1) * (1 - flat)); herd.put(P, F.normalize(), z, e.ph, 1, e.k, 0, 0, U); } }); herd.end();
  }
}

// Somebody fishing from the bank, and a child who came along. extra 1: no rod
const TIP = V(0, 1.12, -1.18);
function makeFolk(max) {
  const b = new Body(), p = (x, y, z) => V(x, y, z), disc = (y, r, part) => b.fan(Array.from({ length: 14 }, (_, i) => [Math.cos(i / 14 * TAU) * r, y, Math.sin(i / 14 * TAU) * r]), part);
  for (const e of [-1, 1]) { b.limb(p(e * 0.075, 0, 0.02 + e * 0.02), p(e * 0.06, 0.48, 0), 0.045, 0.066, 1, 9); b.loft([[-0.10, 0.02, 0.028, 0.02], [-0.02, 0.03, 0.042, 0.035], [0.06, 0.03, 0.036, 0.03]].map(([z, y, w, h]) => [z, y, w, h, e * 0.075]), 5, 8); b.limb(p(e * 0.135, 0.775, 0), p(e * 0.165, 0.62, -0.07), 0.052, 0.042, 2, 8).limb(p(e * 0.165, 0.62, -0.07), p(e * 0.025, 0.625, -0.22 - e * 0.03), 0.042, 0.03, 2, 8).limb(p(e * 0.045, 0.625, -0.20 - e * 0.03), p(e * 0.0, 0.625, -0.25 - e * 0.03), 0.030, 0.030, 0, 7); }
  b.limb(p(0, 0.44, 0), p(0, 0.62, 0), 0.105, 0.112, 2, 12).limb(p(0, 0.62, 0), p(0, 0.79, 0), 0.112, 0.135, 2, 12).limb(p(0, 0.79, 0), p(0, 0.835, 0), 0.135, 0.045, 2, 12).limb(p(0, 0.82, 0), p(0, 0.88, 0), 0.04, 0.04, 0, 8);
  b.loft(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [-0.078 * Math.cos(a), 0.925, 0.066 * Math.sin(a) + 0.001, 0.082 * Math.sin(a) + 0.001]; }), 0, 12); disc(0.955, 0.150, 3); b.limb(p(0, 0.955, 0), p(0, 1.035, 0), 0.082, 0.066, 3, 12); disc(1.035, 0.066, 3);
  b.limb(p(0, 0.60, -0.10), p(0, 0.86, -0.64), 0.013, 0.008, 4, 5).limb(p(0, 0.86, -0.64), TIP, 0.008, 0.003, 4, 5); b.limb(p(0.34, 0, 0.05), p(0.34, 0.17, 0.05), 0.075, 0.095, 4.5, 12);
  return new Herd(b.done(), paint(VERT(`if(aI.w > 0.5 && aP.x > 3.7 && aP.x < 4.8) p = vec3(0.0, 0.5, 0.0); p.x += 0.010*sin(uTime*0.9 + aI.x)*p.y; if(aP.x > 3.7 && aP.x < 4.2) p.y += aI.y*0.10*(-p.z);`), FRAG(`float q = vP.x; c = vec3(0.70,0.47,0.34); if(q > 0.5) c = vec3(0.20,0.26,0.38); if(q > 1.5) c = mix(vec3(0.78,0.30,0.18), vec3(0.95,0.72,0.22), vI.z); if(q > 2.5) c = mix(vec3(0.88,0.78,0.54), vec3(0.28,0.52,0.60), vI.z); if(q > 3.7) c = vec3(0.24,0.16,0.10); if(q > 4.3) c = vec3(0.30,0.52,0.62); if(q > 4.8) c = vec3(0.16,0.12,0.10); c *= 0.85 + 0.3*noise(vL.xy*30.0 + vL.z*20.0);`)), max);
}
export class Anglers {
  constructor(spots, half, rimAt, bend, wave) { Object.assign(this, { spots, half, rimAt, bend, wave }); this.group = new THREE.Group(); this.folk = makeFolk(spots.length * 2); this.lines = spots.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 4, 1, true), this.skin || (this.skin = paint(`varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vW; void main(){ gl_FragColor = vec4(applyFog(vec3(0.96,0.94,0.88), vW, 1.0), 1.0); oGrain = grainAt(vW.xz, 60.0, 1.0); }`))); m.frustumCulled = false; return m; });
    this.bobs = spots.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), this.red || (this.red = paint(`varying vec3 vW, vL; void main(){ vL = normal; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vW, vL; void main(){ vec3 c = mix(vec3(0.97,0.95,0.90), vec3(0.92,0.20,0.12), step(0.0, vL.y)); gl_FragColor = vec4(applyFog(c*(0.65 + 0.45*vL.y) + 0.08, vW, 1.0), 1.0); oGrain = grainAt(vW.xz, 60.0, 1.0); }`))); return m; });
    this.group.add(this.folk, ...this.lines, ...this.bobs); this.tug = spots.map(() => 0); this.P = V(); this.F = V(); this.A = V(); this.B = V(); this.Q = new THREE.Quaternion(); }
  start() { this.tug.fill(0); this.bit = this.tug.map(() => false); }
  step(dt, time, s, x, over, show) {   // returns true when the float dips because of you
    let hit = false; const { folk, P, F, A, B } = this; folk.begin(); this.spots.forEach(([at, e], i) => { const near = show && over && at - s < 420 && at - s > -40; this.lines[i].visible = this.bobs[i].visible = near; if (!near) return; const u = e * (this.rimAt(at) + 3.5), y = 6.1, w = e * (this.half(at) - 13), size = 11, X = u + this.bend(at); if (!this.bit[i] && Math.abs(at - 7 - s) < 7 && Math.abs(x - w) < 18) { this.bit[i] = hit = true; this.tug[i] = 1; } const k = (this.tug[i] *= Math.exp(-dt * 0.8));
      P.set(X, y, -at); F.set(-e, 0, 0.32).normalize(); folk.put(P, F, size, i, k * Math.sin(time * 9), 0, 0); B.set(w + this.bend(at), 0, -at + 9 + 0.6 * Math.sin(time * 0.6 + i)); B.y = this.wave(B.x, B.z) + 0.35 + 0.16 * Math.sin(time * 1.9) - 1.3 * k * Math.abs(Math.sin(time * 7)); this.bobs[i].position.copy(B);
      A.copy(TIP); A.y += 0.118 * k * Math.sin(time * 9); A.x += 0.010 * Math.sin(time * 0.9 + i) * A.y; A.multiplyScalar(size); const Zx = -F.x, Zz = -F.z; A.set(P.x + Zz * A.x + Zx * A.z, P.y + A.y, P.z - Zx * A.x + Zz * A.z); const L = this.lines[i], d = F.subVectors(B, A), l = d.length(); L.position.addVectors(A, B).multiplyScalar(0.5); L.quaternion.copy(this.Q.setFromUnitVectors(V(0, 1, 0), d.normalize())); L.scale.set(1, l, 1);
      P.set(X + e * 2.5, y, -at - 9); F.set(-e, 0, 0.7).normalize(); folk.put(P, F, 7.2, i + 4, 0, 1, 1); }); folk.end(); return hit;
  }
}
void clamp;
