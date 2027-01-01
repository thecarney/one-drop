// The Melt, seen from a drop's height. One unit is about four millimetres, so grass is a forest and a pebble is a boulder.
import * as THREE from '../vendor/three.module.min.js';
import { shared, SKY_GLSL, TWO_OUT, rng, clamp, lerp, smooth, makeKeys, applyPalette, speak } from './path.js';
import { perlin, mountain } from './land.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EDGE = 128, LEAF_AT = 566, SHORE = 1215, END = 1420, LAST = 2070;   // the snow ends, the leaf waits, the creek meets the lake, the ride ends
const JOINS = [{ s: 214, side: 1 }, { s: 318, side: -1 }, { s: 436, side: 1 }, { s: 648, side: -1 }, { s: 806, side: 1 }];
const STEPS = [[EDGE + 4, 6.5], [262, 1.5], [366, 1.9], [474, 1.6], [742, 2.2], [842, 3.2], [892, 4.6], [948, 3.6], [1006, 6], [1062, 3]];   // little falls: where, and how far down

// --- The way down ---
export const bend = (s) => (15 * Math.sin(s * 0.016) + 5 * Math.sin(s * 0.037 + 1)) * smooth(10, 150, s) * (1 + 0.7 * smooth(560, 700, s)) * (1 - smooth(1040, 1230, s));
const gorge = (s) => smooth(800, 868, s) * (1 - smooth(1072, 1150, s));
const wet = (s) => { let w = 2.3; for (const j of JOINS) w += 1.35 * smooth(j.s - 4, j.s + 16, s); return w * (1 + (0.10 * Math.sin(s * 0.17) + 0.07 * Math.sin(s * 0.41 + 2)) * smooth(140, 170, s)) + 2.6 * smooth(520, 580, s) + 520 * smooth(SHORE - 30, 1700, s); };
export const wide = (s) => lerp(6.6, wet(s), smooth(EDGE - 34, EDGE, s));                      // how far you can roam: open snow, then the trickle's banks
const film = (s) => (s < EDGE ? 1.7 * smooth(26, EDGE - 10, s) * (0.8 + 0.2 * Math.sin(s * 0.5)) : lerp(1.7, wet(s), smooth(EDGE, EDGE + 16, s)));   // how wide the water really is
const LEVEL = (() => { const a = new Float32Array(2301); let y = 0; for (let i = 2300; i >= 0; i--) { const s = i - 100; a[i] = y; y += s > SHORE ? 0 : lerp(0.60, 0.085, smooth(EDGE - 12, EDGE + 14, s)) + 0.07 * gorge(s); for (const [f, h] of STEPS) y += h * Math.max(0, 1 - Math.abs(s - f) / 2) / 2; } return a; })();
export const level = (s) => { const u = clamp(s + 100, 0, 2299.99), i = u | 0; return lerp(LEVEL[i], LEVEL[i + 1], u - i); };
const joinAt = (j, s) => j.side * (wet(j.s) + (j.s - s) * 1.0 + 2 * Math.sin((j.s - s) * 0.2));
export function ground(s, u) {
  const x = u + bend(s), snow = smooth(EDGE + 5, EDGE - 5, s), a = Math.abs(u) - wide(s), f = Math.abs(u) - film(s); let y = level(s);
  y += snow * (-0.20 * Math.sign(u) * Math.max(0, a + 1) * smooth(700, 100, Math.abs(u)) + 0.22 * perlin(x * 0.5, s * 0.5) + smooth(-2, 14, a) * (1.6 + 3.2 * perlin(x * 0.07, s * 0.07)) + 0.02 * Math.max(0, a) * perlin(x * 0.012 + 5, s * 0.012) * 12 - 0.45 * smooth(1.2, -0.6, f) * smooth(26, 70, s));
  y += (1 - snow) * (lerp(-1.5, 0.35, smooth(-1.1, 0.9, a)) + smooth(0.5, 12, a) * (1.2 + 1.8 * perlin(x * 0.10, s * 0.10)) + smooth(14, 90, a) * (6 + 10 * perlin(x * 0.02, s * 0.02)) * (1 - 0.8 * smooth(1100, SHORE, s)) + gorge(s) * smooth(2, 26, a) * (13 + 9 * perlin(x * 0.05 + 7, s * 0.05)) + smooth(1190, 1330, s) * smooth(20, 330, a) * (34 + 46 * perlin(x * 0.006 + 2, s * 0.006)));
  if (s > 130) for (const j of JOINS) if (s > j.s - 42 && s < j.s + 4) y -= 1.1 * smooth(2.2, 0.5, Math.abs(u - joinAt(j, s)) / 1.4) * smooth(-42, -36, s - j.s) * smooth(-0.5, 1.5, a);
  return y;
}

// --- What waits along the way ---
const r0 = rng(616), suns = [], rocks = [], lane = [[20, 0]], drops = [];
for (const [s, u, r] of [[44, 2.4, 1.3], [60, -2.6, 1.5], [78, 1.4, 1.4], [82, 4.6, 1.2], [99, -1.8, 1.5]]) { rocks.push({ s, u, r, ice: true }); lane.push([s, -Math.sign(u) * 2.6]); }
lane.push([EDGE, 0]);
{ let side = -1, i = 0;
  for (let s = 166; s < 535; s += 31 + r0() * 7, i++) {
    const w = wet(s); if (r0() < 0.75) side = -side;
    if (i % 3 !== 2) { suns.push({ s, u: side * w * 0.58, rs: 11 + r0() * 4, ru: w * 0.78 }); lane.push([s, -side * w * 0.5]); if (i % 3 === 1) rocks.push({ s: s + 17, u: side * w * 0.62, r: 0.8 + w * 0.09 }); }
    else { rocks.push({ s, u: -side * w * 0.50, r: Math.min(1.9, 0.45 + w * 0.2) }); lane.push([s, side * w * 0.5]); }
  }
  lane.push([548, 0], [592, 0]);
  // On the leaf: a wider creek, bigger stones
  for (let s = 622, n = 0; s < 1165; s += 40 + r0() * 8, n++) {
    const w = wet(s); if (r0() < 0.78) side = -side;
    if (n % 3 !== 1) { suns.push({ s, u: side * w * 0.56, rs: 15 + r0() * 5, ru: w * 0.70 }); lane.push([s, -side * w * 0.50]); if (n % 3 === 2) rocks.push({ s: s + 21, u: side * w * 0.60, r: 1.9 + r0() * 0.8 }); }
    else { rocks.push({ s, u: -side * w * 0.42, r: 2.2 + r0() * 0.9 }); lane.push([s, side * w * 0.46]); }
  }
  for (const k of rocks) if (k.s > 600) for (const [f] of STEPS) if (Math.abs(k.s - f) < 13) k.s = f - 14;   // no stones on the lip of a fall
  lane.push([1195, 0], [3000, 0]);
}
export const laneAt = (s) => { let i = 0; while (i < lane.length - 2 && lane[i + 1][0] < s) i++; const [a, x] = lane[i], [b, y] = lane[i + 1]; return lerp(x, y, smooth(a, b, s)); };
for (let s = 34, n = 0; s < 548; s += 3.4, n++) { if (n % 9 > 5 || Math.abs(s - EDGE - 2) < 9) continue; if (rocks.some((k) => Math.hypot(k.s - s, k.u - laneAt(s)) < k.r + 1)) continue; drops.push({ s, u: laneAt(s), ph: r0() * 6 }); }
export const sunAt = (s, u) => { let v = 0; for (const p of suns) { const a = (s - p.s) / p.rs, b = (u - p.u) / p.ru; if (Math.abs(a) < 1.4) v = Math.max(v, smooth(1.10, 0.82, Math.hypot(a, b))); } return v; };
export const course = { suns, rocks, drops };

for (let s = 604, n = 0; s < 1190; s += 5, n++) { if (n % 9 > 6) continue; if (rocks.some((k) => Math.hypot(k.s - s, k.u - laneAt(s)) < k.r + 1.6)) continue; drops.push({ s, u: laneAt(s), ph: r0() * 6 }); }
// Roots of one great pine, arching over the creek. A few come down in the water, and you steer around those.
const ROOTS = [[628, -20, 17, 13, 2.2], [676, -5.2, 26, 12, 2.0], [716, -22, 21, 15, 2.8], [764, -26, 5.4, 12.5, 2.1]];
for (const [s, a, b, , r] of ROOTS) for (const u of [a, b]) if (Math.abs(u) < wet(s)) { for (let i = suns.length - 1; i >= 0; i--) if (Math.abs(suns[i].s - s) < 14) suns.splice(i, 1); for (let i = rocks.length - 1; i >= 0; i--) if (Math.abs(rocks[i].s - s) < 24) rocks.splice(i, 1); for (let i = lane.length - 1; i >= 0; i--) if (Math.abs(lane[i][0] - s) < 24) lane.splice(i, 1); lane.push([s, -Math.sign(u) * wet(s) * 0.45]); lane.sort((p, q) => p[0] - q[0]); rocks.push({ s, u, r: r * 0.9, root: true }); for (let i = drops.length - 1; i >= 0; i--) if (Math.abs(drops[i].s - s) < 50 && drops[i].s > 600) drops[i].u = laneAt(drops[i].s); }

const KEYS = makeKeys([
  { s: 0, zenith: '#2d5c9c', mid: '#7fa9d0', horizon: '#f0cdb0', light: '#ffe9cc', shade: '#4a6cae', fog: 0.0022 },
  { s: 100, zenith: '#3a6c9a', mid: '#6f9db4', horizon: '#a9b9a4', light: '#ffeac4', shade: '#3a5c96', fog: 0.0055 },
  { s: 175, zenith: '#7fae9c', mid: '#3f7466', horizon: '#1d4640', light: '#ffe2a0', shade: '#1c3f56', fog: 0.0125 },
  { s: 430, zenith: '#8fb596', mid: '#4a7c60', horizon: '#1f4a3e', light: '#ffdc92', shade: '#1b3c50', fog: 0.0115 },
  { s: 570, zenith: '#b9cf9a', mid: '#8aa868', horizon: '#5a7c50', light: '#ffe09a', shade: '#28506a', fog: 0.0095 },
  { s: 690, zenith: '#93b49c', mid: '#456f62', horizon: '#20443f', light: '#ffdf9c', shade: '#1e4258', fog: 0.0100 },
  { s: 880, zenith: '#a5cbe0', mid: '#6f9db8', horizon: '#4a7084', light: '#ffe8ba', shade: '#234a72', fog: 0.0062 },
  { s: 1080, zenith: '#6fa2cf', mid: '#8fb7cc', horizon: '#c9c3a4', light: '#ffe0a2', shade: '#2f5684', fog: 0.0034 },
  { s: 1250, zenith: '#2f5a9c', mid: '#86a6cc', horizon: '#f6bd8c', light: '#ffcf8e', shade: '#3c5594', fog: 0.00050 },
]);
// Light through the grass: hard-edged, striped by blade shadows, and far brighter than anything around it
const LIGHT = `float beam(float sun, vec2 us){ float bar = noise(vec2((us.x*0.55 + us.y*0.8)*0.85, (us.y - us.x)*0.05)); return sun*mix(1.0, smoothstep(0.30, 0.42, bar), 0.75); }`;

function grid(rows, cols, at) {
  const pos = [], idx = [], n = cols.length; rows.forEach((s, i) => cols.forEach((c, j) => { at(s, c, pos); if (i && j) { const k = i * n + j; idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const steps = (a, b, d) => { const o = []; for (let s = a; s < b; s += d) o.push(s); return o; };
const attr = (g, name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
const paint = (vert, frag, more = {}) => new THREE.ShaderMaterial({ uniforms: shared, glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: vert, fragmentShader: TWO_OUT + SKY_GLSL + LIGHT + frag, ...more });

function makeGround() {
  const half = [...steps(0, 6, 0.75), ...steps(6, 17, 1), 18.5, 21, 25, 30, 36, 44, 54, 66, 82, 102, 128, 160, 200, 260, 340, 460, 640, 900], cols = [...half.slice(1).reverse().map((v) => -v), ...half], t = [];
  const g = grid([...steps(-70, 600, 0.95), ...steps(600, 1240, 1.3), ...steps(1240, LAST, 12)], cols, (s, u, p) => { p.push(u + bend(s), ground(s, u), -s); t.push(s, u, sunAt(s, u), Math.abs(u) - film(s)); }); attr(g, 'aT', t, 4);
  return new THREE.Mesh(g, paint(`attribute vec4 aT; varying vec3 vW, vN; varying vec4 vT; void main(){ vW = position; vN = normal; vT = aT; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, `varying vec3 vW, vN; varying vec4 vT; void main(){
    float d = distance(vW, cameraPosition), s = vT.x, u = vT.y; vec2 p = vW.xz; float br = fbm(p*0.10), mid = fbm(p*0.42), fine = fbm(p*1.7 + vW.y); vec3 n0 = normalize(vN), n = normalize(n0 + vec3(mid-0.47, 0.0, fine-0.47)*0.9); float lamb = smoothstep(-0.1, 0.8, dot(n, normalize(SUN)));
    // Old snow: coarse wet grains, blue inside, bright where the sun strikes
    float grain = noise(p*2.6), wetness = smoothstep(1.6, -0.4, vT.w)*smoothstep(26.0, 80.0, s), hill = mix(0.42, 1.0, smoothstep(0.40, 0.56, br + 0.10*sin(s*0.05)));
    vec3 snow = mix(uShade*1.05 + vec3(0.04,0.10,0.20), uLight*1.10, lamb*hill)*(0.80 + 0.36*grain); snow = mix(snow, vec3(0.13,0.36,0.62)*(0.6 + 0.8*grain), wetness*0.75); snow += uLight*smoothstep(0.80, 0.90, noise(p*4.1 + 7.0))*0.5*smoothstep(60.0, 8.0, d)*hill;
    // Under the grass: dark soil, sand grains and moss
    float sun = beam(vT.z, vec2(u, s)); vec3 soil = mix(vec3(0.045,0.040,0.050), vec3(0.22,0.17,0.12), fine), moss = mix(vec3(0.015,0.075,0.060), vec3(0.11,0.26,0.08), mid*fine*3.2); vec3 c = mix(soil, moss, smoothstep(0.40, 0.55, br + 0.07));
    c = mix(c*1.05, c*0.6 + vec3(0.05,0.09,0.11), smoothstep(1.2, 0.0, vT.w)); vec3 hot = mix(vec3(0.86,0.56,0.22), vec3(1.25,0.98,0.56), fine + 0.35*lamb), slab = mix(vec3(0.09,0.13,0.20), vec3(0.34,0.38,0.42), fine*0.9 + 0.3*lamb), open = mix(vec3(0.05,0.13,0.10), vec3(0.48,0.52,0.16), lamb*(0.5 + 0.7*mid));
    c = mix(c, slab, smoothstep(800.0, 860.0, s)*(1.0 - smoothstep(1080.0, 1150.0, s))*smoothstep(0.38, 0.52, br + 0.10)); float day = smoothstep(1110.0, 1200.0, s); c = mix(c, mix(open, vec3(0.80,0.68,0.46)*(0.5 + 0.6*lamb), smoothstep(3.0, 0.5, vT.w)), day); c = mix(c, hot, sun);
    float line = smoothstep(${(EDGE + 6).toFixed(1)}, ${(EDGE + 1).toFixed(1)}, s + 7.0*(br - 0.47)*smoothstep(4.0, 14.0, abs(u))); c = mix(c, snow, line);
    gl_FragColor = vec4(applyFog(c, vW, 1.0), 1.0); oGrain = grainAt(p*2.0, d*2.0, 1.0); }`));
}
function makeWater(skyline) {
  const cols = Array.from({ length: 27 }, (_, i) => i / 13 - 1), a = [], f = [], S = [...steps(24, 600, 0.8), ...steps(600, 1240, 1.1), ...steps(1240, LAST, 14)];
  const g = grid(S, cols, (s, c, p) => { const w = film(s) + (s > EDGE ? 0.7 : 0.1), u = c * w; let ring = 0; for (const k of rocks) if (!k.ice) { const ds = s - k.s, q = Math.abs(u - k.u); if (ds > -3 && ds < 9) ring = Math.max(ring, ds < 0 ? smooth(k.r + 0.8, k.r, Math.hypot(ds, q)) : smooth(0.8, 0.1, Math.abs(q - k.r * 0.8 - ds * 0.12)) * smooth(9, 0.5, ds)); }
    p.push(u + bend(s), s > EDGE ? level(s) : level(s) - 0.16 - 0.10 * c * c, -s); a.push(s, u, (level(s - 1) - level(s + 1)) / 2, sunAt(s, u)); f.push(ring, w - Math.abs(u)); }); attr(g, 'aS', a, 4); attr(g, 'aF', f, 2);
  return new THREE.Mesh(g, paint(`attribute vec4 aS; attribute vec2 aF; varying vec3 vW; varying vec4 vS; varying vec2 vF; void main(){ vW = position; vS = aS; vF = aF; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, `uniform sampler2D uSkyline; varying vec3 vW; varying vec4 vS; varying vec2 vF; void main(){
    vec3 v = vW - cameraPosition; float d = length(v), t = uTime; v /= d; float s = vS.x, u = vS.y; vec2 q = vec2(u*0.55, s*0.20 - t*1.7); float run = fbm(q), roll = fbm(vec2(u*1.1 + run*3.0, s*0.55 - t*4.2));
    // Clear and dark in the shade: you see the bed, and the bright gaps overhead
    vec3 r = normalize(vec3(v.x + (run - 0.47)*1.3, abs(v.y)*0.9 + 0.10 + (roll - 0.47)*1.1, v.z)); float gaps = smoothstep(0.50, 0.66, fbm(r.xz/max(r.y, 0.12)*1.6 + vec2(0.0, s*0.02))); vec3 above = mix(uHorizon*0.7, uZenith*1.25, gaps*smoothstep(0.05, 0.5, r.y));
    float shallow = smoothstep(2.6, 0.2, vF.y), fr = 0.16 + 0.84*pow(1.0 - abs(v.y), 3.0), grit = noise(vec2(u, s)*2.3 + run); vec3 bed = mix(vec3(0.05,0.09,0.09), vec3(0.24,0.21,0.13), grit)*(0.55 + 0.8*shallow), c = mix(mix(bed, vec3(0.015,0.13,0.15), 0.55 - 0.35*shallow), above, fr*0.72);
    float icy = smoothstep(${(EDGE + 2).toFixed(1)}, ${(EDGE - 6).toFixed(1)}, s); c = mix(c, mix(vec3(0.16,0.42,0.68), skyColor(r), fr*0.7), icy);
    c += (uZenith*0.9 + 0.1)*smoothstep(0.56, 0.68, roll)*0.45; c += uZenith*0.8*smoothstep(0.55, 0.15, vF.y)*smoothstep(0.02, 0.18, vF.y)*(0.4 + 0.6*run);        // bright skin where the water curls up at its edge
    float fall = smoothstep(0.16, 0.6, vS.z)*(1.0 - icy*0.5); c = mix(c, uZenith*1.05 + 0.12, clamp(fall*smoothstep(0.36, 0.60, roll) + vF.x*0.55*smoothstep(0.38, 0.6, roll + 0.1), 0.0, 1.0)*0.85);
    float sun = beam(vS.w, vec2(u, s)); vec3 hot = vec3(1.15,0.70,0.20)*(0.65 + 0.8*run) + vec3(1.3,1.05,0.6)*smoothstep(0.50, 0.62, roll); c = mix(c, hot, sun*0.90);
    // The lake: still, holding the peaks upside down
    float calm = smoothstep(1110.0, 1225.0, s + 60.0*(fbm(vW.xz*0.03) - 0.47)); if(calm > 0.0){ float rip = fbm(vW.xz*vec2(0.10,0.42) + vec2(t*0.10, t*0.30)), wob = (rip - 0.47)*0.16*(1.0 + 20.0/(20.0 + d)); vec3 m = normalize(vec3(v.x + wob, abs(v.y) + 0.02 + abs(wob)*0.3, v.z)); float line = texture2D(uSkyline, vec2(atan(m.x, -m.z)/6.28318 + 0.5, 0.5)).r, el = m.y/max(length(m.xz), 0.01);
      vec3 hill = mix(vec3(0.09,0.15,0.17), mix(uShade*0.9, uLight*0.75, 0.35), smoothstep(0.35, 0.95, el/max(line, 0.01))*smoothstep(0.07, 0.14, line)), mir = mix(skyColor(m), mix(hill, uMid, 0.18), smoothstep(line + 0.012, line - 0.012, el));
      vec3 lake = mix(mix(vec3(0.015,0.09,0.15), vec3(0.03,0.16,0.22), rip), mir, (0.12 + 0.88*pow(1.0 - abs(v.y), 2.0))*0.95); lake += uLight*0.32*smoothstep(0.61, 0.70, rip)*smoothstep(400.0, 30.0, d); c = mix(c, lake, calm); }
    gl_FragColor = vec4(applyFog(c, vW, 1.0), 1.0); oGrain = grainAt(calm > 0.5 ? vW.xz*vec2(0.5,1.6) : vec2(u, s - t*6.0)*2.0, d*2.0, 1.0); }`, { uniforms: { ...shared, uSkyline: { value: skyline } } }));
}
function makeSides() {   // the threads of water that join yours
  const group = new THREE.Group(), m = paint(`attribute vec2 aQ; varying vec2 vQ; varying vec3 vW; void main(){ vQ = aQ; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, `varying vec2 vQ; varying vec3 vW; void main(){ float run = fbm(vec2(vQ.x*0.9, vQ.y*0.4 - uTime*2.2)), d = distance(vW, cameraPosition); vec3 c = mix(vec3(0.03,0.16,0.18), uZenith*0.8, 0.25 + 0.4*run); c += (uZenith + 0.1)*smoothstep(0.50, 0.62, run)*0.7; gl_FragColor = vec4(applyFog(c, vW, 1.0), 1.0); oGrain = grainAt(vec2(vQ.x, vQ.y - uTime*5.0)*2.0, d*2.0, 1.0); }`);
  for (const j of JOINS) { const q = [], g = grid(steps(j.s - 40, j.s + 3, 1), [-1, 0, 1], (s, c, p) => { const m = joinAt(j, s); p.push(m + c * 1.5 + bend(s), Math.max(level(s) + 0.03, ground(s, m) + 0.5), -s); q.push(c * 1.5, s - j.s); }); attr(g, 'aQ', q, 2); group.add(new THREE.Mesh(g, m)); } return group;
}

// --- Things in great numbers. Each carries two numbers of its own: sunlight, and a random one ---
const SOLID = (move) => `attribute vec2 aI; varying vec3 vW, vN, vL; varying vec2 vI; void main(){ vI = aI; vL = position; ${move} gl_Position = projectionMatrix*viewMatrix*w; }`;
const SFRAG = (body) => `varying vec3 vW, vN, vL; varying vec2 vI; void main(){ float d = distance(vW, cameraPosition); vec3 n = normalize(vN), S = normalize(SUN); ${body} gl_FragColor = vec4(applyFog(c, vW, 1.0), 1.0); }`;
const pieces = [];   // everything scattered along the way is cut into stretches, so only what is near gets drawn
function scatter(geo, mat, list, far = false) {
  if (!far) { const group = new THREE.Group(), cut = new Map(); for (const e of list) { const k = Math.floor(-e[0].elements[14] / 110); if (!cut.has(k)) cut.set(k, []); cut.get(k).push(e); } for (const [k, part] of cut) { const m = scatter(geo.clone(), mat, part, true); m.userData.s = k * 110; pieces.push(m); group.add(m); } return group; }
  const m = new THREE.InstancedMesh(geo, mat, list.length); geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((e) => [e[1], e[2]])), 2)); list.forEach((e, i) => m.setMatrixAt(i, e[0])); m.frustumCulled = false; return m;
}
const Q0 = new THREE.Quaternion(), E0 = new THREE.Euler(), place = (s, u, y, sc, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(u + bend(s), y, -s), Q0.setFromEuler(E0.set(rx, ry, rz)), sc);
const LUMP = `vec3 o = instanceMatrix[3].xyz, k = position*2.0 + o*0.7; float b = sin(k.x*1.7+k.y)*sin(k.y*2.1+k.z)*sin(k.z*1.9+k.x); vec4 w = instanceMatrix*vec4(position*(1.0 + 0.20*b),1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*normal + 0.30*b);`;
function makePebbles() {
  const r = rng(71), list = [], put = (s, u, z, sink = 0.15) => list.push([place(s, u, ground(s, u) + z * sink, V(z * (1 + r() * 0.5), z * (0.7 + r() * 0.3), z * (1 + r() * 0.4)), (r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5), sunAt(s, u), r()]);
  for (const k of rocks) if (!k.ice) k.root || list.push([place(k.s, k.u, level(k.s) + k.r * 0.12, V(k.r * 1.1, k.r, k.r * 1.1), r() * 0.3, r() * 6.28, 0), sunAt(k.s, k.u), r()]);
  for (let i = 0; i < 760; i++) { const s = EDGE + 8 + r() * 470, z = 0.25 + Math.pow(r(), 2.4) * 2.2, a = z * 0.5 + Math.pow(r(), 2) * 12; put(s, (r() < 0.5 ? -1 : 1) * (wet(s) + a), z); }
  for (const [s, u, z] of [[158, 15, 9], [196, -14, 7], [238, 17, 11], [290, -19, 13], [345, 15, 8], [392, -16, 10], [452, -14.5, 8], [500, 19, 13], [548, -21, 12], [620, 26, 16]]) put(s, Math.sign(u) * (wet(s) + z * 1.62 + 0.8), z, 0.2);   // pebbles the size of houses
  for (let i = 0; i < 420; i++) { const s = 590 + r() * 610, z = 0.5 + Math.pow(r(), 2) * 3.4, a = z * 0.6 + Math.pow(r(), 1.7) * 20; put(s, (r() < 0.5 ? -1 : 1) * (wet(s) + a), z); }
  for (const [s, u, z] of [[602, 1, 9], [656, 1, 12], [700, -1, 10], [790, 1, 15], [818, -1, 20]]) put(s, u * (wet(s) + z * 1.62 + 1), z, 0.2);
  for (let s = 838, i = 0; s < 1130; s += 15 + r() * 7, i++) { const u = i % 2 ? 1 : -1, z = (12 + r() * 16) * (1 - 0.5 * smooth(1060, 1130, s)); put(s, u * (wet(s) + z * 1.55 + 0.5 + r() * 3), z, 0.25); if (i % 3 === 0) put(s + 9, u * (wet(s) + z * 3.2 + 14), z * 1.8, 0.4); }   // the gorge
  return scatter(new THREE.IcosahedronGeometry(1, 3), paint(SOLID(LUMP + ` vI.x = max(vI.x, smoothstep(5.0, 11.0, length(instanceMatrix[1].xyz))*smoothstep(0.30, 0.75, position.y)*smoothstep(760.0, 840.0, -w.z));`), SFRAG(`float g = fbm(vW.xz*0.7 + vW.y*0.9), fleck = noise(vW.xy*3.0 + vW.z*2.0), lamb = smoothstep(-0.1, 0.8, dot(n, S) + (g - 0.47)*0.6), sun = vI.x*lamb; vec3 c = mix(vec3(0.055,0.085,0.13), vec3(0.24,0.29,0.33), smoothstep(-0.2, 0.9, n.y)*(0.4 + g))*(0.8 + 0.45*fleck); c = mix(c, vec3(0.035,0.12,0.06) + vec3(0.09,0.17,0.03)*g, smoothstep(0.35, 0.8, n.y)*smoothstep(0.44, 0.56, g + 0.08*vI.y)); c = mix(c, vec3(1.15,0.86,0.52)*(0.75 + 0.4*g), sun); c += uZenith*0.35*pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 3.0); oGrain = grainAt(vec2(vW.x + vW.z*0.4, vW.y)*2.0, d*2.0, 1.0);`)), list);
}
function makeIce() {   // melting grains of old snow, clear and blue
  const r = rng(72), list = []; for (const k of rocks) if (k.ice) list.push([place(k.s, k.u, level(k.s) + k.r * 0.3, V(k.r * 1.1, k.r * 1.1, k.r * 1.1), r(), r() * 6, r()), 1, r()]);
  for (let i = 0; i < 1500; i++) { const s = -22 + r() * (EDGE + 26), edge = s > EDGE - 8, z = 0.16 + Math.pow(r(), 3.4) * (edge ? 2.2 : 1.6), a = z + (r() - 0.12) * 4 + Math.pow(r(), 1.3) * 60, u = (r() < 0.5 ? -1 : 1) * (wide(s) + a); if (a < z + 0.1 && Math.abs(u) < wide(s) + z) continue; list.push([place(s, u, ground(s, u) + z * 0.02, V(z * (0.9 + r() * 0.5), z * (0.8 + r() * 0.4), z), r() * 3, r() * 6, r() * 3), r(), r()]); }
  return scatter(new THREE.IcosahedronGeometry(1, 2), paint(SOLID(LUMP), SFRAG(`float g = noise(vW.xz*1.3 + vW.y), lamb = smoothstep(-0.2, 0.9, dot(n, S)), rim = pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.0); vec3 c = mix(vec3(0.16,0.38,0.70), vec3(0.62,0.82,0.98), 0.25 + 0.6*lamb*g + 0.35*rim); c = mix(c, uLight*1.2, smoothstep(0.72, 0.95, lamb)*0.75); oGrain = grainAt(vec2(vW.x + vW.z*0.4, vW.y)*2.0, d*2.0, 1.0);`)), list);
}
function makeGrass() {
  const pos = [], idx = [], n = 8; for (let i = 0; i <= n; i++) { const t = i / n, w = 0.5 * Math.pow(1 - t, 0.62) * (0.72 + 0.6 * Math.sin(Math.min(1, t * 2.2) * 1.57) * 0.45) + 0.004; for (const [x, z] of [[-w, 0.10 * (1 - t)], [0, -0.10 * (1 - t)], [w, 0.10 * (1 - t)]]) pos.push(x, t, z); if (i) { const k = i * 3; for (const j of [0, 1]) idx.push(k - 3 + j, k - 2 + j, k + 1 + j, k - 3 + j, k + 1 + j, k + j); } }
  const g = new THREE.BufferGeometry(); attr(g, 'position', pos, 3); g.setIndex(idx); g.computeVertexNormals();
  const r = rng(73), list = [], blade = (s, u, h, w, lean) => { h += 2; const inward = Math.atan2(-Math.sign(u), 0.3 * (r() - 0.5)); list.push([place(s, u, ground(s, u) - 2.4, V(w, h, h * lean), 0, r() < 0.62 ? inward + (r() - 0.5) * 1.2 : r() * 6.28, 0), Math.max(sunAt(s, u * 0.8), 0), r()]); };
  for (let i = 0; i < 9000 && list.length < 2100; i++) { const s = EDGE + 9 + r() * 520, a = 1.5 + Math.pow(r(), 1.5) * 26, u = (r() < 0.5 ? -1 : 1) * (wide(s) + a); if (perlin(u * 0.16 + 9, s * 0.13) < -0.22 + 0.25 * smooth(3, 0, a) || JOINS.some((j) => s > j.s - 40 && s < j.s + 5 && Math.abs(u - joinAt(j, s)) < 2.2)) continue; blade(s, u, 13 + Math.pow(r(), 0.8) * 27, 0.75 + r() * 1.1, 0.18 + r() * 0.42); }
  for (let i = 0; i < 2300; i++) { const s = EDGE + 14 + r() * 650, u = (r() < 0.5 ? -1 : 1) * (wide(Math.min(s, 600)) + 24 + Math.pow(r(), 1.3) * 150); blade(s, u, 24 + r() * 30, 1.6 + r() * 2.2, 0.15 + r() * 0.4); }
  for (let i = 0; i < 520; i++) { const s = 655 + r() * 180, a = 3 + r() * 30; if (perlin(a * 0.12 + 2, s * 0.08) < 0) continue; blade(s, (r() < 0.5 ? -1 : 1) * (wide(s) + a), 14 + r() * 22, 1.1 + r() * 1.2, 0.2 + r() * 0.4); }
  for (let i = 0; i < 900; i++) { const s = 1112 + Math.pow(r(), 1.3) * 210, a = 1.5 + Math.pow(r(), 1.6) * 60; if (perlin(a * 0.10 + 6, s * 0.09) < -0.12) continue; blade(s, (r() < 0.5 ? -1 : 1) * (wide(s) + a), 10 + r() * 17, 0.7 + r() * 0.7, 0.10 + r() * 0.22); }   // reeds where the creek lets go
  return scatter(g, paint(SOLID(`float t = position.y, h = length(instanceMatrix[1].xyz), lean = length(instanceMatrix[2].xyz)/h; vec3 p = vec3(position.x, t - lean*0.35*t*t*t, 0.0); vec3 fwd = normalize(instanceMatrix[2].xyz); vec4 w = vec4(instanceMatrix[3].xyz + instanceMatrix[0].xyz*p.x + vec3(0.0, h*p.y, 0.0) + fwd*(h*lean*t*t + position.z*3.0), 1.0); w.xz += vec2(0.8, 0.3)*sin(uTime*0.8 + aI.y*6.3 + w.z*0.05)*t*t*h*0.022; vW = w.xyz; vN = normalize(normalize(instanceMatrix[0].xyz)*position.x*1.4 + fwd*(0.8 - t) + vec3(0.0, 0.5*t + 0.1, 0.0));`).replace('void main(){', 'uniform float uTime; void main(){'),
    SFRAG(`float vein = noise(vec2(vL.x*9.0 + vI.y*30.0, vL.y*1.6)), t = vL.y, thru = pow(max(dot(normalize(vW - cameraPosition), -S)*-0.5 + 0.5, 0.0), 1.0), sun = max(vI.x*(1.0 - 0.5*t), smoothstep(0.42, 1.0, t + 0.22*(vein - 0.5) + 0.10*vI.y)); vec3 shade = mix(vec3(0.012,0.060,0.062), vec3(0.06,0.21,0.13), t*1.3 + 0.35*(vein - 0.4)); vec3 glow = mix(vec3(0.24,0.46,0.10), vec3(0.82,0.86,0.24), 0.35*vein + 0.55*sun + 0.2*vI.y); vec3 c = mix(shade, glow, sun*0.86); c *= 0.82 + 0.36*smoothstep(0.02, 0.14, abs(vL.x)); c = mix(c, vec3(0.42,0.30,0.13)*(0.35 + sun), step(0.88, vI.y)*0.8); oGrain = grainAt(vec2(vL.x*6.0 + vI.y*40.0, vW.y*0.35)*2.0, d*2.0, 1.0);`)), list);
}
function makeNeedles() {   // fallen pine needles, as long as logs
  const r = rng(74), list = [], g = new THREE.CylinderGeometry(1, 0.7, 1, 7, 6), put = (s, u, y, len, yaw, tilt) => list.push([place(s, u, y, V(0.34, len, 0.34), Math.PI / 2 + tilt, yaw, 0, 0), sunAt(s, u), r()]);
  for (const s of [176, 228, 281, 338, 405, 489]) { const y = Math.max(ground(s, wide(s) + 2.5), ground(s, -wide(s) - 2.5)) + 5.4 + r() * 2.2; put(s, 0, y, wide(s) * 2 + 15, 1.57 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.10); put(s + 1.6, 1, y + 0.2, wide(s) * 2 + 12, 1.57 + (r() - 0.5) * 0.7, (r() - 0.5) * 0.12); }
  for (let i = 0; i < 210; i++) { const s = 60 + r() * 520, u = (r() < 0.5 ? -1 : 1) * (wide(s) + 8 + r() * 26), l = 12 + r() * 14; put(s, u, ground(s, u) + 0.7 + r() * 1.2, l, r() * 6.28, (r() - 0.5) * 0.3); }
  return scatter(g, paint(SOLID(`vec4 w = instanceMatrix*vec4(position.x, position.y, position.z, 1.0); w.y += 1.4*(0.25 - position.y*position.y); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*vec3(normal.x/0.12, 0.0, normal.z/0.12));`), SFRAG(`float g = noise(vec2(vL.y*22.0, vL.x*4.0) + vI.y*20.0), lamb = smoothstep(-0.1, 0.9, dot(n, S)); vec3 c = mix(vec3(0.07,0.045,0.05), vec3(0.36,0.19,0.09), 0.25*g + 0.45*smoothstep(-0.2, 1.0, n.y)); c = mix(c, vec3(1.0,0.60,0.24), lamb*max(vI.x, 0.16)); oGrain = grainAt(vec2(vL.y*20.0, vL.x*2.0)*2.0, d*2.0, 1.0);`)), list);
}
function makeCone(s, u, size) {   // a pine cone lying beside the water, big as a ship
  const list = [], n = 150, g = new THREE.SphereGeometry(1, 9, 6), M = new THREE.Matrix4(), base = new THREE.Matrix4().compose(V(u + bend(s), ground(s, u) + size * 0.55, -s), Q0.setFromEuler(E0.set(0.12, 0.7, Math.PI / 2 - 0.12)), V(size, size, size)), dir = V(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.39996, y = (t - 0.5) * 2.7, rad = 0.62 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.10 + t * 0.88)), 0.6), sc = 0.34 * (0.5 + 0.6 * Math.sin(Math.PI * t)); dir.set(Math.cos(a), 0.55, Math.sin(a)).normalize(); q.setFromUnitVectors(V(0, 1, 0), dir); M.compose(V(Math.cos(a) * rad, y, Math.sin(a) * rad), q, V(sc * 0.75, sc * 1.05, sc * 0.75)).premultiply(base); list.push([M.clone(), 0.25, (i * 0.37) % 1]); }
  return scatter(g, paint(SOLID(`vec4 w = instanceMatrix*vec4(position.x, position.y, position.z*0.55, 1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*normal);`), SFRAG(`float g = fbm(vW.xz*0.8 + vW.y), lamb = smoothstep(-0.1, 0.9, dot(n, S)); vec3 c = mix(vec3(0.045,0.030,0.040), vec3(0.30,0.17,0.10), smoothstep(-0.4, 1.0, vL.y)*(0.5 + g)); c = mix(c, vec3(0.95,0.62,0.32), lamb*0.42*smoothstep(0.0, 1.0, vL.y)); oGrain = grainAt(vec2(vW.x + vW.z*0.4, vW.y)*2.0, d*2.0, 1.0);`)), list);
}
function makeFlowers() {   // blooms far overhead, on stems like lamp posts
  const r = rng(75), heads = [], stems = [], p = [], idx = []; for (let k = 0; k < 6; k++) { const a = k * 1.0472, b = p.length / 3; for (const [q, w, y] of [[0.12, 0, 0], [0.62, -0.30, 0.20], [1.0, 0, 0.10], [0.62, 0.30, 0.20]]) p.push(Math.cos(a) * q - Math.sin(a) * w, y, Math.sin(a) * q + Math.cos(a) * w); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); g.setIndex(idx); g.computeVertexNormals();
  for (let i = 0; i < 90; i++) { const s = i < 66 ? 150 + r() * 520 : 1105 + r() * 90, u = (r() < 0.5 ? -1 : 1) * (wide(s) + 2.5 + Math.pow(r(), 1.4) * 34), h = 15 + r() * 19, y = ground(s, u), z = 2.6 + r() * 2.6, k = r(); stems.push([place(s, u, y + h / 2, V(0.26, h, 0.26)), 0, 0.3]); heads.push([place(s, u, y + h, V(z, z, z), 0.4 + r() * 0.5, r() * 6.28, 0), 1, k]); }
  for (let i = 0; i < 1200 && heads.length < 280; i++) { const s = EDGE + 20 + r() * (i % 6 ? 660 : 1040), u = (r() < 0.5 ? -1 : 1) * (wide(s) + 0.9 + Math.pow(r(), 1.5) * 7), h = 2.2 + r() * 5, y = ground(s, u), z = 0.8 + r() * 0.8, k = r(); if (s > 800 && s < 1100) continue; if (rocks.some((q) => Math.hypot(q.s - s, q.u - u) < q.r + 1) || JOINS.some((j) => s > j.s - 40 && s < j.s + 5 && Math.abs(u - joinAt(j, s)) < 2.5)) continue; stems.push([place(s, u, y + h / 2, V(0.10, h, 0.10)), 0.3, 0.3]); heads.push([place(s, u, y + h, V(z, z, z), 0.75 + r() * 0.5, -0.35 * Math.sign(u), 0), 1, k]); }   // and small ones at the water's edge, shut until you come
  const group = new THREE.Group(); group.add(scatter(new THREE.CylinderGeometry(0.7, 1, 1, 6), paint(SOLID(`vec4 w = instanceMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*vec3(normal.x, 0.0, normal.z));`), SFRAG(`vec3 c = mix(vec3(0.03,0.10,0.07), vec3(0.42,0.52,0.18), smoothstep(-0.1, 0.5, vL.y)*(0.4 + 0.6*smoothstep(-0.2, 0.9, dot(n, S)))); oGrain = grainAt(vec2(vW.x, vW.y)*2.0, d*2.0, 1.0);`)), stems));
  group.add(scatter(g, paint(SOLID(`float open = smoothstep(46.0, 13.0, uMe.z - instanceMatrix[3].z + aI.y*9.0); open += 0.18*sin(open*3.1416); float q0 = length(position.xz); vec3 p = vec3(position.xz*mix(0.24, 1.0, open), mix(q0*1.15, position.y, open)).xzy; vec4 w = instanceMatrix*vec4(p,1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*vec3(position.x*0.5, 1.0, position.z*0.5));`).replace('void main(){', 'uniform vec4 uMe; void main(){'), SFRAG(`float q = length(vL.xz); vec3 f = vI.y < 0.4 ? vec3(0.95,0.36,0.62) : vI.y < 0.72 ? vec3(1.0,0.80,0.20) : vec3(0.52,0.42,0.98); vec3 c = mix(vec3(1.0,0.86,0.36), f, smoothstep(0.14, 0.34, q))*(0.55 + 0.65*smoothstep(0.2, 1.0, q)); oGrain = grainAt(vL.xz*6.0, d*2.0, 1.0);`)), heads)); return group;
}
function makeTrunks() {   // real trees, too big to see the tops of
  const list = []; for (const [s, u, z] of [[430, -250, 38], [640, 215, 34], [330, 270, 42], [180, -330, 46], [708, -66, 30], [900, 190, 36], [1010, -210, 34]]) list.push([place(s, u, level(s) + 190, V(z, 460, z)), 0.5, (s * 0.013) % 1]);
  return scatter(new THREE.CylinderGeometry(0.86, 1.1, 1, 18, 1, true), paint(SOLID(`vec4 w = instanceMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(vec3(normal.x, 0.0, normal.z));`), SFRAG(`float bark = fbm(vec2(atan(vL.x, vL.z)*14.0, vL.y*7.0)), lamb = smoothstep(-0.2, 0.9, dot(n, S)); vec3 c = mix(vec3(0.06,0.05,0.09), mix(vec3(0.30,0.16,0.11), vec3(0.95,0.60,0.36), lamb), 0.15 + bark*lamb*1.4); oGrain = grainAt(vec2(vW.x + vW.z, vW.y*0.3)*2.0, d*2.0, 1.0);`)), list, true);
}
function makeRoots() {
  const group = new THREE.Group(), m = paint(`varying vec3 vW, vN; varying vec2 vU; void main(){ vW = position; vN = normal; vU = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, `varying vec3 vW, vN; varying vec2 vU; void main(){ float d = distance(vW, cameraPosition), g = fbm(vec2(vU.x*26.0, vU.y*7.0)), k = noise(vec2(vU.x*60.0, vU.y*16.0)), lamb = smoothstep(-0.1, 0.9, dot(normalize(vN), normalize(SUN)) + (g - 0.47)*0.8); vec3 c = mix(vec3(0.050,0.040,0.060), vec3(0.30,0.18,0.12), 0.25*k + 0.75*g*smoothstep(-0.6, 0.9, vN.y)); c = mix(c, vec3(0.95,0.58,0.28), lamb*0.42); c = mix(c, vec3(0.05,0.17,0.06) + vec3(0.12,0.20,0.03)*k, smoothstep(0.45, 0.85, vN.y + 0.5*(g - 0.47))*0.85); gl_FragColor = vec4(applyFog(c, vW, 1.0), 1.0); oGrain = grainAt(vec2(vU.x*30.0, vU.y*4.0)*2.0, d*2.0, 1.0); }`);
  const tube = (pts, r, wob) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 46, r, 11, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const ring = Math.floor(i / 12), o = c.getPointAt(ring / 46), t = ring / 46, k = 1 + 0.16 * Math.sin(ring * 0.7 + r * 9) + 0.10 * Math.sin((i % 12) * 1.57 + ring * 0.3) + wob * Math.pow(Math.abs(t - 0.5) * 2, 3); p.setXYZ(i, o.x + (p.getX(i) - o.x) * k, o.y + (p.getY(i) - o.y) * k, o.z + (p.getZ(i) - o.z) * k); } g.computeVertexNormals(); group.add(new THREE.Mesh(g, m)); };
  const at = (s, u, y) => V(u + bend(s), level(s) + y, -s);
  for (const [s, a, b, h, r] of ROOTS) { tube([at(s, a, -4), at(s - 0.5, a + (Math.abs(a) < 9 ? -0.6 : 1.5), 4), at(s - 3, lerp(a, b, 0.28), h * 0.92), at(s + 2, lerp(a, b, 0.62), h), at(s + 5, b + (Math.abs(b) < 9 ? 0.6 : -2), 5), at(s + (Math.abs(b) < 9 ? 0 : 6), b, -4)], r, 0.35); tube([at(s + 8, a - 6, 0), at(s + 5, lerp(a, b, 0.2) - 3, h + 5), at(s + 9, lerp(a, b, 0.7), h + 7), at(s + 16, b + 8, 2)], r * 0.45, 0.2); }
  for (const [s, d, r] of [[612, -1, 1.6], [690, 1, 1.9], [742, -1, 2.1], [786, 1, 1.5]]) tube([0, 1, 2, 3, 4, 5].map((i) => at(s + i * 11, d * (wet(s + i * 11) + 4.0 + 1.6 * Math.sin(i * 1.9) + (i === 0 || i === 5 ? 5 : 0)), 0.7 + 0.9 * Math.sin(i * 2.3))), r, 0);   // and along the banks
  return group;
}
// The far shore and the real Palisade crest above it
const farHeight = (x, s) => smooth(1990, 2070, s) * (5 + 9 * perlin(x * 0.02, s * 0.02)) - 2 + 1.5 * mountain(x * 0.62, (s - 2050) * 0.7) * smooth(2040, 2420, s);
function makePeaks() {
  const g = grid(steps(1985, 2960, 11), steps(-1420, 1421, 20), (s, x, p) => p.push(x, farHeight(x, s), -s));
  return new THREE.Mesh(g, paint(`varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, `varying vec3 vW, vN; void main(){ float d = distance(vW, cameraPosition), br = fbm(vW.xz*0.045), fine = fbm(vW.xz*0.31 + vW.y*0.2), gully = fbm(vec2(vW.x*0.10 + vW.z*0.07, vW.y*0.022)), up = normalize(vN).y; vec3 n = normalize(normalize(vN) + vec3(br-0.47, 0.0, fine-0.47)*0.6); float lit = smoothstep(-0.05, 0.75, dot(n, normalize(SUN)));
    vec3 rock = mix(vec3(0.15,0.19,0.29), vec3(0.88,0.76,0.62), lit)*(0.66 + 0.70*gully), woods = mix(vec3(0.03,0.075,0.085), vec3(0.20,0.27,0.12), lit*fine*1.8), white = mix(uShade*1.15 + vec3(0.05,0.08,0.13), uLight*1.12, lit); vec3 c = mix(woods, rock, max(smoothstep(60.0, 130.0, vW.y + 70.0*(br - 0.47)), smoothstep(0.62, 0.45, up))); c = mix(c, white, smoothstep(110.0, 190.0, vW.y - 80.0*(br - 0.5))*smoothstep(0.50, 0.66, up + 0.30*(gully - 0.45) + 0.1)); gl_FragColor = vec4(applyFog(c, vW, 0.85), 1.0); oGrain = grainAt(vec2(vW.x*0.92 + vW.z*0.4, vW.y), d, 1.0); }`));
}
function makeSkyline() {
  const n = 256, data = new Uint8Array(n); for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * 6.28318; let best = 0.02; for (let q = 40; q < 1500; q += 14) { const x = Math.sin(a) * q, s = 1390 + Math.cos(a) * q; if (Math.abs(x) > 1400 || s < 1100 || s > 2950) break; best = Math.max(best, (s > 1995 ? farHeight(x, s) : Math.abs(x) < 890 ? ground(s, x) : 0) / q); } data[i] = clamp(best, 0, 1) * 255; }
  const t = new THREE.DataTexture(data, n, 1, THREE.RedFormat); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function makePines() {
  const pos = [], idx = [], ring = (y, rad, n, ph, jag) => { const b = pos.length / 3; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + ph, q = rad * (i % 2 ? jag : 1); pos.push(Math.cos(a) * q, y - (i % 2 ? 0 : 0.018), Math.sin(a) * q); } return b; };
  for (let i = 0; i < 5; i++) { const k = i / 4, b = ring(0.06 + k * 0.70, 0.20 * (1 - k * 0.80), 8, i * 1.1, 0.62), t = pos.length / 3; pos.push(0, 0.40 + k * 0.60, 0); for (let j = 0; j < 8; j++) idx.push(b + j, t, b + ((j + 1) % 8)); }
  const g = new THREE.BufferGeometry(); attr(g, 'position', pos, 3); g.setIndex(idx); const r = rng(77), list = [], add = (s, x, y, h) => list.push([new THREE.Matrix4().makeRotationY(r() * 6.28).scale(V(h, h, h)).setPosition(x, y - 0.5, -s), 1, r()]);
  for (let i = 0; i < 9000 && list.length < 900; i++) { const s = 2000 + Math.pow(r(), 1.5) * 330, x = (r() - 0.5) * 1700, y = farHeight(x, s); if (y > 1 && y < 95 && perlin(x * 0.012, s * 0.012) > -0.2) add(s, x, y, 13 + r() * 15); }
  for (let i = 0; i < 9000 && list.length < 1350; i++) { const s = 1290 + r() * 640, u = (r() < 0.5 ? -1 : 1) * (wide(s) + 46 + r() * 260); if (Math.abs(u) > 860 || perlin(u * 0.02, s * 0.02) < -0.15) continue; add(s, u, ground(s, u), 20 + r() * 22); }
  return scatter(g, paint(SOLID(`vec4 w = instanceMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(instanceMatrix)*vec3(position.x, 0.10, position.z));`), SFRAG(`float g = noise(vW.xz*1.1 + vW.y*1.7), lit = smoothstep(-0.05, 0.9, dot(n, S) + (g - 0.5)*0.8); vec3 c = mix(vec3(0.02,0.06,0.085), mix(vec3(0.13,0.23,0.13), vec3(0.32,0.32,0.13), vI.y), lit*(0.3 + 0.7*vL.y)); oGrain = grainAt(vec2(vW.x*0.92 + vW.z*0.4, vW.y), d, 1.0);`)), list, true);
}
// You, once you are in the leaf: a puddle that lies level, slops about, and fills the hollow as you gather more
function makePuddle() {
  const g = new THREE.PlaneGeometry(3.6, 5.2, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.15), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: shared.uTime, uFull: { value: 0 }, uSlop: { value: new THREE.Vector2() }, uPulse: { value: 0 }, uWarm: { value: 0 }, uShow: { value: 0 }, uWave: { value: 0 }, uPress: { value: V(1, 0, 0) } },
    vertexShader: `uniform float uFull; uniform vec2 uSlop; varying vec2 vQ; void main(){ vQ = position.xz; vec3 p = position; p.y += uFull + 0.02; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime, uFull, uPulse, uWarm, uShow, uWave; uniform vec2 uSlop; uniform vec3 uPress; varying vec2 vQ;
      float hollow(vec2 q){ vec2 dir = normalize(uPress.xy + 1e-4); float k0 = max(uPress.z, 0.0), k = smoothstep(0.15, 1.9 - 0.75*k0, dot(q, dir))*k0; q += dir*k*0.75; float lift = k*0.80; float t = clamp((2.3 - q.y)/4.9, 0.001, 0.999), w = 1.62*sqrt(sin(3.14159*pow(t, 0.78)))*(1.0 - 0.30*t) + 0.02, c = q.x/w; return lift + 0.62*c*c*(0.5 + 0.5*w) + 0.9*pow(abs(t - 0.45)*1.6, 2.4) - 0.05; }
      float deep(vec2 q){ return uFull + dot(uSlop, q) + uWave*0.05*sin(q.y*4.0 - uTime*11.0) + 0.012*sin(q.x*5.0 + uTime*2.3) - hollow(q); }
      void main(){ float h = deep(vQ); if(h < -0.10) discard; float e = 0.05, body = smoothstep(0.0, 0.03, h); vec2 gr = vec2(deep(vQ + vec2(e,0.0)) - h, deep(vQ + vec2(0.0,e)) - h)/e;
        float skin = smoothstep(0.17, 0.02, h)*body; vec3 n = normalize(vec3(-gr.x*skin*1.6 + 0.10*sin(vQ.y*5.0 - uTime*3.0), 1.0, -gr.y*skin*1.6 + 0.08*sin(vQ.x*6.0 + uTime*2.0)));   // rounded over at the rim, as a drop is
        vec3 cool = mix(vec3(0.07,0.42,0.72), vec3(0.42,0.84,1.0), smoothstep(0.30, 0.0, h)), col = mix(cool, vec3(1.0,0.70,0.40), uWarm*0.75)*(0.72 + 0.35*smoothstep(-0.8, 0.8, n.z));
        col += vec3(0.75,0.95,1.0)*smoothstep(0.035, 0.0, abs(h - 0.035))*0.75; float shine = smoothstep(0.17, 0.05, length((vQ - vec2(-0.34*sqrt(uFull + 0.1), -0.55*sqrt(uFull + 0.1)) - uSlop*0.8)*vec2(1.0, 0.62))); col += shine*0.85; col += vec3(0.7,0.9,1.0)*smoothstep(0.90, 1.0, sin(vQ.y*3.0 + vQ.x*2.0 - uTime*1.6)*0.5 + 0.5)*0.13*smoothstep(0.03, 0.15, h);
        float halo = smoothstep(-0.10, 0.0, h)*(1.0 - body)*0.35; col = col*body*0.92 + vec3(0.45,0.75,1.0)*(halo + body*0.22*uPulse); gl_FragColor = vec4(col*uShow, clamp(body*0.90 + halo*0.3, 0.0, 1.0)*uShow); }` }));
  m.frustumCulled = false; m.renderOrder = 60; return m;
}
function makeBeetle() {   // a ladybird, for scale
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), paint(`varying vec3 vL, vN, vW; void main(){ vL = position; vec4 w = modelMatrix*vec4(position*vec3(0.86, position.y < 0.0 ? 0.15 : 0.72, 1.05),1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vL, vN, vW; void main(){ float d = distance(vW, cameraPosition), lamb = 0.45 + 0.75*smoothstep(-0.2, 0.9, dot(normalize(vN), normalize(SUN))); vec3 q = vec3(abs(vL.x), vL.y, vL.z); float spot = min(min(length(q - vec3(0.42,0.72,0.42)), length(q - vec3(0.62,0.66,-0.18))), min(length(q - vec3(0.32,0.86,-0.35)), length(q - vec3(0.0,0.95,0.22))*1.1)); vec3 c = vec3(0.95,0.16,0.06); c = mix(vec3(0.03,0.02,0.04), c, smoothstep(0.17, 0.21, spot)*smoothstep(0.015, 0.04, q.x)*step(vL.z, 0.62)*step(0.02, vL.y)); c += step(0.62, vL.z)*vec3(0.75)*smoothstep(0.16, 0.10, length(q - vec3(0.40,0.52,0.72))); c = c*lamb + 0.5*smoothstep(0.30, 0.0, length(vL - vec3(-0.45,0.80,0.15))); gl_FragColor = vec4(c, 1.0); oGrain = grainAt(vL.xz*3.0, d*2.0, 0.6); }`)); return m;
}
export function makeLeaf() {   // a new spring aspen leaf, curled like a boat
  const pos = [], idx = [], L = 24, W = 12, shape = (t) => 1.62 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.78)), 0.50) * (1 - 0.30 * t) + 0.02;
  for (let i = 0; i <= L; i++) for (let j = 0; j <= W; j++) { const t = i / L, c = (j / W) * 2 - 1, w = shape(t) * (1 + 0.05 * Math.cos(i * 3.1) * Math.abs(c)); pos.push(c * w, 0.62 * c * c * (0.5 + 0.5 * w) + 0.9 * Math.pow(Math.abs(t - 0.45) * 1.6, 2.4) - 0.05, 2.3 - t * 4.9); if (i && j) { const k = i * (W + 1) + j; idx.push(k - W - 2, k - W - 1, k, k - W - 2, k, k - 1); } }
  const g = new THREE.BufferGeometry(); attr(g, 'position', pos, 3); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, paint(`uniform vec3 uPress; varying vec3 vL, vN, vW; void main(){ vL = position; vec3 p = position; vec2 dir = normalize(uPress.xy + 1e-4); float k = smoothstep(0.15, 1.9, dot(p.xz, dir))*uPress.z; p.xz -= dir*k*0.75; p.y += k*0.80; p.y += 0.10*uPress.z*smoothstep(0.4, 2.2, -dot(p.xz, dir)); vN = mat3(modelMatrix)*(normal - vec3(dir.x, 0.0, dir.y)*k*0.9); vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, `varying vec3 vL, vN, vW; void main(){ vec3 n = normalize(vN); if(n.y < 0.0) n = -n; float lit = smoothstep(0.0, 0.9, dot(n, normalize(SUN))), a = abs(vL.x), rib = smoothstep(0.09, 0.03, a), vein = smoothstep(0.82, 0.97, sin((vL.z + a*0.8)*9.0)); vec3 c = mix(vec3(0.07,0.27,0.05), vec3(0.50,0.80,0.16), 0.20 + 0.80*lit); c = mix(c, vec3(0.16,0.46,0.09), smoothstep(0.8, 1.6, a + 0.3*noise(vL.xz*3.0))*0.55); c = mix(c, vec3(0.72,0.92,0.36), vein*0.42); c = mix(c, vec3(0.88,0.98,0.56), rib*0.8); gl_FragColor = vec4(applyFog(c, vW, 0.6), 1.0); oGrain = grainAt(vL.xz*3.0, distance(vW, cameraPosition)*2.0, 1.0); }`, { uniforms: { ...shared, uPress: { value: V(1, 0, 0) } } }));
}
function makeShafts() {   // solid slanting beams, so you can see the sun before you reach it
  const pos = [], q = [], idx = []; for (const p of suns) for (let i = 0; i < 4; i++) { const b = pos.length / 3, s = p.s + (i - 1.5) * p.rs * 0.42, u = p.u + (i % 2 ? 0.10 : -0.10) * p.ru; for (const [e, h] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(u + bend(s), level(s), -s); q.push(e * p.ru * 0.62, h * 46); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); attr(g, 'position', pos, 3); attr(g, 'aQ', q, 2); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime }, vertexShader: `attribute vec2 aQ; varying vec2 vQ; varying float vA; void main(){ vec3 ax = normalize(vec3(-0.62,0.95,0.10)), to = normalize(cameraPosition - position), sd = normalize(cross(ax, to)); vec3 p = position + ax*aQ.y + sd*aQ.x; vQ = vec2(sign(aQ.x), aQ.y/46.0); float d = distance(position, cameraPosition); vA = smoothstep(95.0, 45.0, d)*smoothstep(5.0, 16.0, d); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vQ; varying float vA; void main(){ float k = 1.0 - vQ.x*vQ.x, bars = 0.72 + 0.28*sin(vQ.x*9.0 + sin(vQ.x*4.0)*2.0); gl_FragColor = vec4(vec3(1.0,0.76,0.36)*smoothstep(0.0, 0.5, k)*bars*pow(1.0 - vQ.y, 0.9)*smoothstep(0.0, 0.02, vQ.y)*vA*0.15, 1.0); }` })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

export class Trickle {
  constructor({ world, glow, hero, sprites, camera, sound, say, sky, ocean, sierra, calm, aura }) {
    Object.assign(this, { aura, hero, sprites, camera, sound, say, sky, ocean, sierra, calm });
    this.land = new THREE.Group(); this.land.add(makeGround(), makeWater(makeSkyline()), makeSides(), makePebbles(), makeIce(), makeGrass(), makeNeedles(), makeCone(312, 17, 9), makeFlowers(), makeTrunks(), makeRoots(), makePeaks(), makePines());
    this.beetle = makeBeetle(); this.land.add(this.beetle); this.leaf = makeLeaf(); this.shafts = makeShafts(); this.puddle = makePuddle(); world.add(this.land, this.leaf); glow.add(this.shafts, this.puddle);
    const r = rng(80); this.dew = Array.from({ length: 150 }, () => { const s = EDGE + 8 + r() * 440, u = (r() < 0.5 ? -1 : 1) * (wide(s) + 0.6 + r() * 5); return { s, p: V(u + bend(s), ground(s, u) + 1.5 + r() * 11, -s), z: 0.14 + r() * 0.24, ph: r() * 9 }; });
    this.P = V(); this.Q = V(); this.eye = V(); this.look = V(); this.bits = Array.from({ length: 110 }, () => ({ p: V(), v: V(), age: 9, life: 1, size: 1, fall: 0, warm: 0 })); this.bi = 0; this.X = V(); this.Y = V(); this.Z = V(); this.hide();
  }
  hide() { this.land.visible = this.leaf.visible = this.shafts.visible = this.puddle.visible = false; }
  start() {
    this.aura.reset(); this.woke = false; this.s = 6; this.x = this.vx = 0; this.t = 0; this.rest = 0; this.speed = 0; this.y = level(6); this.vy = 0; this.air = 0; this.wet = 0.2; this.caught = 0; this.bumps = 0; this.dried = 0; this.pulse = 0; this.warmth = 0; this.wasSun = false; this.landed = false; this.wob = 0; this.roll = 0; this.told = {}; this.until = 0; this.eyeY = null; this.cx = 0; this.aboard = false; this.ride = 0; this.full = 0; this.slop = V(); this.slopV = V(); this.lastSpeed = 0; this.dip = 0; this.held = 0; this.fold = this.foldV = 0; this.turn = this.turnV = 0; this.side = V(1, 0, 0); this.puddle.visible = false; this.lookY = null; this.size = 0.8;
    for (const o of [...drops, ...rocks, ...JOINS]) o.done = false; for (const b of this.bits) b.age = 9;
    this.land.visible = this.leaf.visible = this.shafts.visible = true; this.ocean.visible = false; this.sierra.visible = false; this.hero.visible = true;
  }
  tell(key, text, secs = 3.6) { speak(this, key, text, secs); }
  burst(n, speed) { for (let i = 0; i < n; i++) { const b = this.bits[this.bi++ % this.bits.length], a = Math.random() * 6.28, q = speed * (0.3 + 0.7 * Math.random()); b.p.copy(this.P); b.p.y = this.y + 0.2; b.p.x += Math.cos(a) * 0.8; b.p.z += Math.sin(a) * 0.8; b.v.set(Math.cos(a) * q * 0.8, speed * (0.4 + Math.random() * 0.7), Math.sin(a) * q * 0.8 - this.speed * 0.6); b.age = 0; b.life = 0.35 + Math.random() * 0.5; b.size = 0.12 + Math.random() * 0.16; b.fall = 22; b.warm = 0; } }
  reach() { return wide(Math.min(this.s, SHORE - 30)) - (this.aboard ? 2.6 : 0.9); }
  // The rim folds where it is touched and eases open again; the current then swings the leaf's nose back downstream
  press(dt, amount, x, z) {
    if (amount > 0) { this.side.x += (x - this.side.x) * Math.min(1, dt * 12); this.side.z += (z - this.side.z) * Math.min(1, dt * 12); }
    this.foldV += ((amount - this.fold) * 90 - this.foldV * 9) * dt; this.fold = clamp(this.fold + this.foldV * dt, -0.2, 1.1);
    this.turnV += (-Math.sin(this.turn) * 1.5 * (amount > 0 ? 0.2 : 1) - this.turnV * 0.75) * dt; this.turn += this.turnV * dt;
  }
  // Returns true once the lake has held you long enough for the last words.
  step(dt, tx, ty) {
    this.t += dt; this.pulse *= Math.exp(-dt * 3);
    if (!this.landed) {
      const s0 = this.s, on = this.aboard, big = on ? 1 : 0, wild = gorge(s0), rx = this.reach(), thaw = smooth(2.6, 6.0, this.t), snow = smooth(EDGE + 6, EDGE - 6, s0); let ax = (clamp(tx, -1, 1) * rx - this.x) * (on ? 6.8 * (this.held > 0 ? 0.3 : 1) : lerp(11, 8, snow)) - this.vx * (on ? 4.0 : lerp(5.4, 4.2, snow)); const o = Math.abs(this.x) - rx; if (o > 0) ax -= Math.sign(this.x) * o * (on ? 26 : 90);
      this.vx += ax * dt * thaw; this.x += this.vx * dt; if (Math.abs(this.x) > rx + 0.4) { this.x = Math.sign(this.x) * (rx + 0.4); this.vx *= 0.5; }
      const slope = level(s0 - 3) - level(s0 + 3), ride = smooth(2, 0.5, Math.abs(this.x - laneAt(s0))) * smooth(150, 170, s0);
      const want = (lerp(10.5, 12.5, snow * smooth(10, 80, s0)) + 3.5 * big * smooth(0, 3, this.ride) + 5 * wild + clamp(slope - 0.5, 0, 2) * 1.6 * (1 - snow) + 2.6 * ride + 1.6 * this.wet + 1.5 * ty) * thaw * (on ? lerp(1, 0.62, smooth(SHORE - 20, END - 40, s0)) : 1 - 0.45 * smooth(530, LEAF_AT, s0)); this.speed += (want - this.speed) * Math.min(1, dt * 1.6); const s = (this.s = Math.min(END, s0 + this.speed * dt)), water = level(s);
      this.vy -= 26 * dt; this.y += this.vy * dt; if (this.y <= water) { if (this.air > 0.12) { this.burst(on ? 26 : 16, on ? 8 : 5); this.sound.splash(on ? 0.4 : 0.25); this.wob = 1; this.slopV.z += 1.2; } this.air = 0; this.vy = (water - level(s0)) / Math.max(dt, 0.001); this.y = water; } else this.air += dt;
      for (const d of drops) if (!d.done && Math.abs(d.s - s) < (on ? 2.4 : 1.3) && Math.abs(d.u - this.x) < (on ? 2.5 : 1.35)) { d.done = true; this.caught++; this.pulse = 1; this.wet = Math.min(1, this.wet + 0.022); this.sound.chime(); }
      let touch = 0, tx0 = 0, tz0 = 0;                              // how hard the leaf is pressed, and from which side
      if (on) for (const k of rocks) { const dx = this.x - k.u, ds = this.s - k.s, d = Math.hypot(dx, ds) || 0.01, R = k.r + 1.95 * (1 - 0.85 * smooth(0.45, 1.5, this.held)); if (d > R + 0.35) continue;   // held a moment too long, it folds enough to slip through
        // Paper-light: it never springs back. It leans on the stone, and the current slides it round the side.
        const nx = dx / d, ns = ds / d, side = wide(k.s) - Math.abs(k.u) - k.r < 3.6 ? -Math.sign(k.u) : Math.sign(dx) || 1, lean = clamp((R + 0.35 - d) / 0.75, 0, 1); if (lean > touch) { touch = lean; tx0 = -nx; tz0 = ns; }
        if (d < R) { const vn = this.vx * nx + this.speed * ns, soft = Math.min(1, dt * 14); if (vn < 0) { this.vx -= vn * nx * soft; this.speed -= vn * ns * soft; } this.x += nx * (R - d) * Math.min(1, dt * 12); this.s += ns * (R - d) * Math.min(1, dt * 12); }
        this.held += dt; this.vx += side * (5 + 16 * smooth(0.3, 1.2, this.held)) * smooth(0.6, -0.4, ns) * dt; this.speed = Math.max(this.speed * Math.exp(-dt * 1.4), 1.6); this.turnV += (side * 2.3 * lean - this.turnV) * Math.min(1, dt * 3.2);
        if (!k.done) { k.done = true; this.bumps++; this.sound.brush(); this.slopV.x -= side * 0.45; this.slopV.z += 0.35; this.burst(3, 2); } }
      else for (const k of rocks) { const q = this.x - k.u, near = k.r + 0.7; if (Math.abs(k.s - s) < near && Math.abs(q) < near) { const side = Math.sign(q) || 1; this.vx += side * (near - Math.abs(q)) * 90 * dt; if (!k.done) { k.done = true; this.bumps++; this.speed *= 0.55; this.vx += side * 2.6; this.wob = 0.9; this.burst(6, 3); this.sound.knock(0.5); } } }
      if (on) { const over = Math.abs(this.x) - rx + 0.25; if (over > 0 && s < SHORE - 30) { const lean = clamp(over / 0.8, 0, 0.8), side = Math.sign(this.x); if (lean > touch) { touch = lean; tx0 = side; tz0 = 0; } this.turnV += (-side * 0.7 * lean - this.turnV) * Math.min(1, dt * 2); } }
      if (!touch) this.held = Math.max(0, this.held - dt * 2); this.press(dt, touch, tx0, tz0);
      const hot = s > EDGE && s < SHORE ? sunAt(s, this.x) : 0; this.warmth += ((hot > 0.5 ? 1 : 0) - this.warmth) * Math.min(1, dt * 5); if (hot > 0.5) { this.dried += dt; this.wet = Math.max(0, this.wet - 0.20 * dt); this.speed *= 1 - 0.35 * dt; if (!this.wasSun) { this.wasSun = true; this.sound.dry(); this.sound.hiss('highpass', 5200, 3000, 0.7, 0.10); } this.tell('sun', 'The sun is drying you', 3); } else if (hot < 0.2) this.wasSun = false;
      for (const j of JOINS) if (!j.done && s > j.s) { j.done = true; this.wet = Math.min(1, this.wet + 0.06); this.pulse = 1; this.sound.whoosh(); } if (JOINS.some((j) => j.done)) this.tell('join', 'Another trickle joins yours');
      if (this.t > 0.4) this.beat('title', 'The Melt', 3.4, { title: true }); if (this.t > 1.6) this.tell('melt', 'Spring. The sun reaches you.', 3.4); if (s > 30) this.tell('roll', 'Gather the other drops', 3.4); if (s > EDGE - 16) this.tell('edge', 'The snow ends here', 2.8); if (s > EDGE + 20) this.tell('shade', 'Keep to the shade', 3.6);
      if (this.t > this.until) this.say('');
      if (!on && s >= LEAF_AT - 1) { this.aboard = true; this.ride = 0; this.wob = 1; this.pulse = 1; this.wet = Math.max(0.35, this.wet * 0.55); this.slopV.z -= 1.5; this.burst(14, 4); this.sound.settle(); this.sound.splash(0.2); } if (on && this.ride < 6) this.tell('leaf', 'You settle into a leaf', 3.2);
      if (on) this.ride += dt; if (s > 640) this.tell('fill', 'Fill the leaf', 3.2); if (s > 822) this.tell('gorge', 'Hold on', 2.6); if (s > SHORE) this.tell('lake', 'The creek lets you go', 4);
      if (s >= END - 14) { this.landed = true; this.say(''); this.sound.settle(); }
    } else { this.rest += dt; this.ride += dt; this.press(dt, 0, 0, 0); this.speed *= Math.exp(-dt * 0.45); this.s += this.speed * dt; this.x += (0 - this.x) * Math.min(1, dt * 0.15); this.y = level(this.s); this.warmth *= Math.exp(-dt * 3); }
    this.wob *= Math.exp(-dt * 1.4); this.place(dt); applyPalette(this.s, KEYS); return this.rest > 3.4;
  }
  place(dt) {
    const { P, camera: cam, eye, look, X, Y, Z } = this, s = this.s, k = Math.min(1, dt * 5), snow = smooth(EDGE + 10, EDGE - 20, s), e = this.landed ? smooth(0, 5, this.rest) : 0;
    P.set(this.x + bend(s), this.y, -s);
    // The leaf: waiting in an eddy, then under you, nose downstream and tipping with the water
    const on = this.aboard, a = on ? smooth(0, 1.6, this.ride) : 0, ls = on ? s : LEAF_AT, lx = on ? this.x : 0.4 * Math.sin(this.t * 0.9), drift = 0.25 * Math.sin(this.t * 0.7), fall = this.air > 0.05 ? clamp(this.vy * 0.03, -0.36, 0.15) : clamp((level(ls + 2.5) - level(ls - 2.5)) / 5, -0.34, 0); this.dip += (fall - this.dip) * Math.min(1, dt * 7);
const head = -(((bend(ls + 2) - bend(ls - 2)) / 4 + this.vx * 0.05) * a) + drift * (1 - a) + 0.28 * this.wob * Math.sin(this.t * 5) + this.turn;
    Z.set(Math.sin(head), 0, Math.cos(head)); Y.set(0.04 * Math.sin(this.t * 1.7) + 0.13 * this.wob * Math.sin(this.t * 6) - (on ? this.vx * 0.014 : 0) - 0.16 * this.side.x * this.fold, 1, this.dip * a + 0.16 * this.side.z * this.fold).normalize(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y);
    const lu = this.leaf.material.uniforms; lu.uPress.value.set(this.side.x * X.x - this.side.z * X.z, this.side.x * Z.x - this.side.z * Z.z, this.fold); this.puddle.material.uniforms.uPress.value.copy(lu.uPress.value); this.slopX = this.slop.x * X.x + this.slop.z * X.z; this.slopZ = this.slop.x * Z.x + this.slop.z * Z.z;
    X.multiplyScalar(1.5); Y.multiplyScalar(1.3); Z.multiplyScalar(1.5);
    const m = this.leaf; m.matrixAutoUpdate = false; m.matrix.makeBasis(X, Y, Z).setPosition(lx + bend(ls), (on ? this.y : level(ls)) + 0.30 + 1.5 * Math.abs(this.dip) * a + 0.25 * smooth(0.3, 1.3, this.wob) + 0.30 * Math.max(0, this.fold) + 0.07 * Math.sin(this.t * 2), -ls); m.matrixWorld.copy(m.matrix); const w = this.puddle; w.matrixAutoUpdate = false; w.matrix.copy(m.matrix); w.matrixWorld.copy(m.matrix);
    // Water in the leaf lags behind every turn, bump and drop
    const pull = (this.speed - this.lastSpeed) / Math.max(dt, 0.001); this.lastSpeed = this.speed; for (const [k2, want] of [['x', clamp(-this.vx * 0.022, -0.16, 0.16)], ['z', clamp(pull * 0.004 - this.dip * 0.16, -0.13, 0.13)]]) { this.slopV[k2] += ((want - this.slop[k2]) * 60 - this.slopV[k2] * 4.5) * dt; this.slop[k2] = clamp(this.slop[k2] + this.slopV[k2] * dt, -0.2, 0.2); }
    // Low behind you, drawing back a little for the leaf and again for the lake
    const lake = smooth(SHORE - 40, END - 40, s), back = lerp(6.4, 7.2, snow) + 3.6 * a + 4 * lake + 5 * e, b = s - back, high = lerp(1.75, 2.3, snow) + 0.5 * this.size + 2.1 * a + 0.8 * lake + 1.2 * e, want = Math.max(level(b) - 0.6 * snow, this.y - 0.3) + high; this.cx += (this.x * 0.80 - this.cx) * k; if (this.eyeY === null) this.eyeY = want; this.eyeY += (want - this.eyeY) * Math.min(1, dt * 6);
    eye.set(this.cx + bend(b), this.eyeY, -b); const f = s + 13 + 5 * a, to = lerp(level(f), this.y, 0.45) + lerp(2.1, 1.4, snow) - 0.3 * a + 2.6 * lake + 0.6 * e + 3.0 * smooth(46, 12, s); if (this.lookY === null) this.lookY = to; this.lookY += (to - this.lookY) * Math.min(1, dt * 4); look.set(lerp(bend(f) + this.x * 0.75, P.x, 0.30) - 8 * e * Math.min(1, cam.aspect / 1.5), this.lookY, -f);
    const g = ground(b, eye.x - bend(b)) + 0.9; if (eye.y < g) eye.y = g;
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); this.roll += ((this.calm ? 0 : -this.vx * 0.010) - this.roll) * k; cam.rotateZ(this.roll); const fov = 62 + (this.calm ? 0 : clamp((this.speed - 12) * 1.1, -2, 9)); cam.fov += (fov - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.sky.position.copy(cam.position);
    const ahead = s < EDGE + 20 ? 420 : 300; for (const m of pieces) m.visible = m.userData.s + 110 > s - 45 && m.userData.s < s + ahead;
    const B = this.beetle, bs = 246 + 0.6 * Math.sin(this.t * 0.35), bu = -wide(246) - 1.4; B.position.set(bu + bend(bs), ground(bs, bu) + 0.1, -bs); B.scale.setScalar(1.7); B.rotation.set(0, 2.2 + 0.3 * Math.sin(this.t * 0.5), 0.1);
  }
  glow(dt, time) {
    const { sprites, P, Q, hero } = this, u = hero.u, s = this.s; sprites.begin();
    for (const d of drops) { const q = d.s - s; if (d.done || q < -4 || q > 62) continue; const z = d.s > LEAF_AT ? 0.85 : 0.62; Q.set(d.u + bend(d.s), level(d.s) + z * 0.9 + 0.08 * Math.sin(time * 2 + d.ph), -d.s); sprites.add(Q, z, 0.55, 0.85, 1.0, smooth(62, 34, q) * smooth(-4, -1, q) * lerp(0.9, 0.55, smooth(12, 40, q)), 4); }
    for (const d of this.dew) { const q = d.s - s; if (q < -6 || q > 60) continue; const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.3 + d.ph), 3); sprites.add(d.p, d.z * (1 + tw), 0.75, 0.95, 0.9, 0.7 * tw * smooth(60, 25, q), 0); }
    if (this.warmth > 0.3 && Math.random() < dt * 34) { const b = this.bits[this.bi++ % this.bits.length]; b.p.copy(P); b.p.y += 0.8; b.p.x += (Math.random() - 0.5) * 0.9; b.v.set((Math.random() - 0.5) * 1.0, 2.4, -this.speed * 0.9); b.age = 0; b.life = 0.9; b.size = 0.5 + Math.random() * 0.4; b.fall = -2; b.warm = 1; }
    // Spray hanging where the creek falls, and glitter on the lake
    if (s > 720 && s < 1110) for (const [f] of STEPS) { const q = f - s; if (f < 720 || q < -4 || q > 90) continue; for (let i = 0; i < 9; i++) { const a = (time * 0.35 + i * 0.37) % 1, u2 = ((i * 0.618) % 1 - 0.5) * 1.7 * wet(f); Q.set(u2 + bend(f), level(f + 3) + 0.6 + a * 4.5, -f - 2.5 - a * 2); sprites.add(Q, 2.2 + 2.4 * a, 0.70, 0.85, 0.95, 0.20 * Math.sin(a * 3.14) * smooth(90, 50, q) * smooth(-4, 6, q), 3); } }
    if (s > 1120) { const on = smooth(1140, 1260, s); for (let i = 0; i < 90; i++) { const q = 18 + ((i * 37.7) % 230), a = ((i * 0.618) % 1 - 0.5) * 1.5, tw = Math.pow(0.5 + 0.5 * Math.sin(time * (1.3 + (i % 7) * 0.3) + i * 2.1), 8); if (s + q < SHORE + 25) continue; Q.set(Math.sin(a) * q + this.eye.x, 0.25, this.eye.z - Math.cos(a) * q); sprites.add(Q, 0.35 + q * 0.006, 1, 0.88, 0.62, 0.8 * tw * on, 0); } }
    for (const b of this.bits) { if (b.age > b.life) continue; b.age += dt; b.v.y -= b.fall * dt; b.p.addScaledVector(b.v, dt); const a = 1 - b.age / b.life; b.warm ? sprites.add(b.p, b.size * (1.7 - 0.7 * a), 1, 0.90, 0.75, 0.16 * a * Math.min(1, b.age * 6), 3) : sprites.add(b.p, b.size, 0.75, 0.90, 1, 0.7 * a, 0); }
    // You: the crystal softens in the sun, then rounds into a small drop
    const melt = smooth(2.0, 4.0, this.t), rain = this.t > 3.6; this.size += (0.62 + 0.55 * this.wet - this.size) * Math.min(1, dt * 3); u.uRain.value = rain ? 1 : 0; u.uPulse.value = Math.max(this.pulse, rain ? smooth(4.4, 3.6, this.t) : 0); u.uWarm.value = rain ? this.warmth * 0.9 : 0.5 * melt; u.uFresh.value = 1; u.uShow.value = 1; u.uTilt.value = 0;
    if (rain) { u.uSize.value = this.size * (0.55 + 0.45 * smooth(3.6, 4.4, this.t)) * (1 + 0.12 * this.pulse); u.uSpin.value = -this.vx * 0.03; u.uSquash.value = 0.92 + 0.06 * Math.sin(this.t * 7) * (0.4 + this.wob); }
    else { u.uArm.value = lerp(0.85, 0.16, melt); for (let i = 0; i < 6; i++) u.uB.value[i] = Math.max(0, 0.32 - 0.06 * i) * (1 - melt); u.uSize.value = 1.5; u.uSpin.value = 0.3; u.uSquash.value = 1; }
    hero.position.copy(P); hero.position.y += rain ? 0.62 * u.uSize.value * 0.88 + (this.aboard ? 0.30 : 0) : 1.15; if (this.warmth > 0.05) sprites.add(hero.position, 2.0, 0.9, 0.6, 0.35, 0.3 * this.warmth, 3); if (this.t > 5.2 && !this.woke) { this.woke = true; this.aura.call(); }
    this.aura.draw(hero.position, dt, time, { size: 0.46 + 0.14 * this.wet + (this.aboard ? 0.22 : 0), glow: this.wet, got: this.caught, pulse: this.pulse, reach: this.aboard ? 15 : 11, heart: this.aboard ? 0.30 : 0.42, dim: lerp(1, 0.45, this.warmth), wide: this.aboard ? 1.5 : 1.25 });
    // The ball flattens and lets go, and the puddle spreads
    const w = this.puddle, v = w.material.uniforms, on = this.aboard, sink = on ? smooth(0, 0.55, this.ride) : 0, spread = on ? smooth(0.20, 1.1, this.ride) : 0; if (on) { u.uSquash.value *= 1 - 0.72 * sink; u.uSize.value *= 1 + 0.35 * sink; hero.position.y -= 0.35 * sink; u.uShow.value = 1 - smooth(0.35, 0.8, this.ride); } hero.visible = !on || this.ride < 0.8;
    this.full += (lerp(0.015, 0.32, Math.pow(this.wet, 0.8)) - this.full) * Math.min(1, dt * 2.2); w.visible = on; v.uFull.value = lerp(-0.045, this.full, spread); v.uShow.value = smooth(0.15, 0.5, on ? this.ride : 0); v.uSlop.value.set(this.slopX, this.slopZ); v.uPulse.value = this.pulse; v.uWarm.value = this.warmth; v.uWave.value = Math.min(1, this.wob); sprites.end();
  }
}
