// Sky, ocean and the Sierra.
import * as THREE from '../vendor/three.module.min.js';
import { shared, SKY_GLSL, TWO_OUT, smooth, rng, clamp, lerp, LENGTH } from './path.js';
import { GRID, DATA, LAKES } from './sierra-data.js';

export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: shared,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    glslVersion: THREE.GLSL3, fragmentShader: TWO_OUT + SKY_GLSL + `varying vec3 vD; void main(){
      vec3 d = normalize(vD); vec3 c = skyColor(d);
      vec2 p = d.xz / (abs(d.y) + 0.22);
      float n = fbm(p * vec2(1.3, 2.4) + vec2(uTime * 0.012, 0.0));
      float band = smoothstep(0.42, 0.72, n) * smoothstep(0.0, 0.16, d.y);
      c = mix(c, uShade * 0.9, band * 0.55);
      c += uLight * 0.16 * smoothstep(0.52, 0.8, fbm(p * 2.1 + 9.0)) * smoothstep(0.02, 0.2, d.y);
      gl_FragColor = vec4(c * (1.0 + uFlash * 0.45), 1.0); oGrain = grainAt(vec2(atan(d.x, -d.z), d.y) * 500.0, 500.0, 1.0); }`,
  }));
  m.renderOrder = -10000; m.frustumCulled = false;
  return m;
}

export function makeOcean() {
  const g = new THREE.PlaneGeometry(2, 2, 150, 150).rotateX(-Math.PI / 2);
  const p = g.attributes.position;               // finer near the camera, coarse at the horizon
  for (let i = 0; i < p.count; i++) for (const a of ['X', 'Z']) {
    const v = p['get' + a](i); p['set' + a](i, Math.sign(v) * Math.pow(Math.abs(v), 2.4) * 1800);
  }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: SKY_GLSL + `varying vec3 vW; varying float vH;
      float swell(vec2 p){ return 1.5*sin(p.x*0.045 + p.y*0.09 + uTime*0.8) + 1.1*sin(p.x*-0.08 + p.y*0.06 + uTime*1.1) + 1.6*(noise(p*0.09 + uTime*0.25)-0.5); }
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); float d = distance(w.xz, cameraPosition.xz);
        vH = swell(w.xz) * smoothstep(700.0, 60.0, d); w.y += vH; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    glslVersion: THREE.GLSL3, fragmentShader: TWO_OUT + SKY_GLSL + `varying vec3 vW; varying float vH;
      void main(){ vec3 v = normalize(vW - cameraPosition); float d = distance(vW, cameraPosition);
        vec2 p = vW.xz; float e = 0.6; float k = smoothstep(500.0, 20.0, d);
        vec2 q = p * vec2(0.10, 0.22) + vec2(0.0, uTime * 0.5);
        float n0 = fbm(q), nx = fbm(q + vec2(e,0.0)), ny = fbm(q + vec2(0.0,e));
        vec3 n = normalize(vec3((n0-nx)*1.5*k, 1.0, (n0-ny)*1.5*k));
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float fr = 0.12 + 0.88 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
        vec3 c = mix(uShade * 0.34, skyColor(r), fr * 0.85);
        c += uLight * 0.35 * smoothstep(0.35, 1.0, dot(n, normalize(SUN)) * n0 * 1.9) * k;
        c += vec3(0.75, 0.8, 0.85) * smoothstep(0.62, 0.78, n0 + vH * 0.07) * 0.32 * k;
        gl_FragColor = vec4(applyFog(c, vW, 0.9) * (1.0 + uFlash * 0.4), 1.0); oGrain = grainAt(vW.xz, d, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -9000;
  return m;
}

// --- Sierra: ridged noise shaped into foothills, a treeline and a high crest ---
const perm = (() => { const r = rng(71), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a.concat(a); })();
const grad = (h, x, y) => { const a = (h & 15) * 0.3927; return Math.cos(a) * x + Math.sin(a) * y; };
export function perlin(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, i = X & 255, j = Y & 255;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10), a = f(u), b = f(v);
  const n = (p, q) => grad(perm[perm[i + p] + j + q], u - p, v - q);
  return ((n(0, 0) * (1 - a) + n(1, 0) * a) * (1 - b) + (n(0, 1) * (1 - a) + n(1, 1) * a) * b) * 1.45;
}
// The mountains are real: the Palisade crest and the canyons west of it, with the heights stretched so they feel as big as they do in person.
const taller = (h) => 1.35 * h + 0.5 * Math.max(0, h - 120), H16 = new Uint16Array(Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)).buffer);
const spline = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function crest(x, d) {
  const u = clamp((x - GRID.x0) / GRID.cell, 1, GRID.w - 3), v = clamp((d - GRID.d0) / GRID.cell, 1, GRID.h - 3), i = u | 0, j = v | 0, p = u - i, q = v - j;
  const row = (r) => { const k = r * GRID.w + i; return spline(H16[k - 1], H16[k], H16[k + 1], H16[k + 2], p); };
  return spline(row(j - 1), row(j), row(j + 1), row(j + 2), q) / 10 / GRID.metres;
}
export const mountain = (x, d) => taller(crest(x, d));   // the same real crest, for other chapters
function bareGround(x, z) {
  const d = -z - (LENGTH - 260), rise = smooth(-120, 420, d);
  const hills = (perlin(x * 0.006, z * 0.006) * 0.5 + 0.6) * 46 * smooth(-60, 260, d) * (1 - 0.8 * rise);
  return -30 + hills + taller(crest(x, d)) * rise + 5 * rise * perlin(x * 0.03, z * 0.03);
}
// Lakes sit where they really are, drawn two and a half times their size so they read from the air
const BIGGER = 2.6, lakes = LAKES.map((l) => ({ x: l.x, z: -(LENGTH - 260) - l.d, r: l.r.map((v) => v * BIGGER), far: Math.max(...l.r) * BIGGER * 1.6 }));
for (const l of lakes) { let y = 0; for (let i = 0; i < 12; i++) y += bareGround(l.x + Math.cos(i * 0.5236) * l.r[0] * 0.5, l.z + Math.sin(i * 0.5236) * l.r[0] * 0.5) / 12; l.y = y; }
const shore = (l, a) => { const n = l.r.length, u = (((a / 6.28318) % 1) + 1) % 1 * n, i = u | 0; return lerp(l.r[i % n], l.r[(i + 1) % n], u - i); };
function lakeAt(l, x, z) { const dx = x - l.x, dz = z - l.z, q = Math.hypot(dx, dz); return q > l.far ? 9 : q / shore(l, Math.atan2(-dz, dx)); }   // 1 at the shore
export function groundHeight(x, z) {
  let y = bareGround(x, z); for (const l of lakes) { const t = lakeAt(l, x, z); if (t < 1.6) y = lerp(y, l.y - 1.2, smooth(1.6, 1.0, t)); } return y;
}
export function restingPlace() {   // a gentle, snowy shoulder with open air ahead and peaks beyond it
  let best = null; const h = groundHeight;
  for (let z = -2330; z > -2700; z -= 10) for (let x = -240; x <= 240; x += 10) {
    const y = h(x, z), slope = Math.hypot(h(x + 14, z) - h(x - 14, z), h(x, z + 14) - h(x, z - 14)) / 28; if (y < 110 || y > 300 || slope > 0.5 || lakes.some((l) => lakeAt(l, x, z) < 1.55)) continue;
    let open = 9; for (let a = -4; a <= 4; a++) { const dx = Math.sin(a * 0.3), dz = -Math.cos(a * 0.3); let near = -1; for (const q of [15, 30, 50, 80, 120]) near = Math.max(near, (h(x + dx * q, z + dz * q) - y - 3) / q); open = Math.min(open, near); }
    const score = slope * 1.5 + Math.max(0, open - 0.02) * 6 + Math.abs(x) / 600; if (!best || score < best.score) best = { score, slope, open, p: new THREE.Vector3(x, y, z) };
  }
  return best.p;
}
export const frost = { value: 0 };   // how far down the mountain fresh snow reaches

export function makeSierra() {
  const group = new THREE.Group(), W = 2800, D = 1600, zc = -(LENGTH + 440);
  const g = new THREE.PlaneGeometry(W, D, 280, 200).rotateX(-Math.PI / 2).translate(0, 0, zc);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const land = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uFrost: frost },
    vertexShader: `varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }`,
    glslVersion: THREE.GLSL3, fragmentShader: TWO_OUT + SKY_GLSL + `uniform float uFrost; varying vec3 vW, vN; void main(){
      vec3 n = normalize(vN); float gully = fbm(vec2(vW.x * 0.115 + vW.z * 0.07, vW.y * 0.022)), br = fbm(vW.xz * 0.05), fine = fbm(vW.xz * vec2(0.16, 0.10) + vW.y * 0.04);
      n = normalize(n + vec3(br - 0.5, 0.0, fine - 0.5) * 0.55);
      float lit = smoothstep(-0.02, 0.62, dot(n, normalize(SUN)));
      float snowLine = 58.0 - 95.0 * uFrost + 40.0 * (br - 0.5);
      float snow = smoothstep(snowLine, snowLine + 60.0, vW.y) * smoothstep(0.60, 0.74, vN.y / length(vN) + 0.34 * (fine - 0.42) + 0.30 * (gully - 0.45));
      vec3 rock = mix(vec3(0.13,0.155,0.235), vec3(0.56,0.52,0.50), lit) * (0.72 + 0.62 * gully);   // pale granite, streaked down the fall line
      vec3 forest = mix(vec3(0.022,0.045,0.060), vec3(0.11,0.13,0.10), lit * fine * 1.7);
      vec3 base = mix(forest, rock, smoothstep(90.0, 175.0, vW.y + 50.0 * (br - 0.5)));
      vec3 white = mix(uShade * 1.35 + vec3(0.02,0.04,0.10), uLight * 1.18, lit);
      vec3 c = mix(base, white, snow);
      gl_FragColor = vec4(applyFog(c, vW, 0.72) * (1.0 + uFlash * 0.3), 1.0); oGrain = grainAt(vec2(vW.x*0.92 + vW.z*0.4, vW.y - vW.z*0.35), distance(vW, cameraPosition), 1.0); }`,
  }));
  group.add(land);
  // More foothills behind the start of the snowfall, hidden during the storm
  const near = new THREE.PlaneGeometry(W, 480, 280, 40).rotateX(-Math.PI / 2).translate(0, 0, zc + D / 2 + 240), q = near.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, groundHeight(q.getX(i), q.getZ(i)));
  near.computeVertexNormals(); const apron = new THREE.Mesh(near, land.material); apron.visible = false; group.add(apron); group.userData.apron = apron;

  // Alpine lakes: dark open water under the storm, with ice creeping in from the shore
  const pos = [], edge = [], idx = [];
  for (const l of lakes) for (let i = 0, b = pos.length / 3; i <= 48; i++) { const a = (i / 48) * 6.28318, q = shore(l, a) * 1.12; if (!i) { pos.push(l.x, l.y, l.z); edge.push(0); } pos.push(l.x + Math.cos(a) * q, l.y, l.z - Math.sin(a) * q); edge.push(1.12); if (i) idx.push(b, b + i, b + i + 1); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)); lg.setIndex(idx);
  const water = new THREE.Mesh(lg, new THREE.ShaderMaterial({ uniforms: shared, side: THREE.DoubleSide, glslVersion: THREE.GLSL3,
    vertexShader: `attribute float edge; varying vec3 vW; varying float vE; void main(){ vW = position; vE = edge; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }`,
    fragmentShader: TWO_OUT + SKY_GLSL + `varying vec3 vW; varying float vE; void main(){
      vec3 v = normalize(vW - cameraPosition); float n = fbm(vW.xz*0.16), rip = fbm(vW.xz*vec2(0.5,0.22) + vec2(uTime*0.35, uTime*0.2)) - 0.47;
      vec3 r = normalize(vec3(v.x + rip*0.25, abs(v.y)*0.6 + 0.05, v.z)); float fr = 0.25 + 0.75*pow(1.0 - abs(v.y), 3.0);
      vec3 c = mix(mix(vec3(0.055,0.23,0.30), vec3(0.012,0.075,0.15), smoothstep(0.75, 0.15, vE + (n - 0.47)*0.5)), skyColor(r), fr*0.55); c += uLight*0.45*smoothstep(0.08, 0.22, rip);
      float ice = smoothstep(0.80, 0.92, vE + (n - 0.47)*0.28); c = mix(c, mix(vec3(0.42,0.66,0.76), uLight*1.1, 0.25 + 0.6*n), ice*0.9);
      gl_FragColor = vec4(applyFog(c, vW, 0.72)*(1.0 + uFlash*0.3), 1.0); oGrain = grainAt(vW.xz, distance(vW, cameraPosition), 1.0); }` })); water.frustumCulled = false; group.add(water); group.userData.lakes = lakes;

  // Conifers give the mountains their scale.
  const r = rng(5), spots = [], rest = restingPlace();
  for (let i = 0; i < 26000 && spots.length < 5200; i++) {
    const x = (r() - 0.5) * 1100, z = -(LENGTH - 120 + r() * 640), y = groundHeight(x, z);
    if (y < 150 && !lakes.some((l) => lakeAt(l, x, z) < 1.25) && perlin(x * 0.012, z * 0.012) > -0.18) { const h = 5 + r() * 7; if (Math.hypot(x - rest.x, (z - rest.z) * 0.7 + 12) > 44) spots.push([x, y, z, h]); }
  }
  const pine = () => { const pos = [], idx = []; for (let i = 0; i < 5; i++) { const k = i / 4, y = 0.0 + k * 0.66, q = 0.29 * (1 - k * 0.76), b = pos.length / 3; for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2 + i * 1.9, w = q * (0.88 + 0.24 * ((j * 3 + i * 2) % 4) / 3); pos.push(Math.cos(a) * w, y - 0.035 * ((j + i) % 2), Math.sin(a) * w); } pos.push(0, y + 0.31, 0); for (let j = 0; j < 7; j++) idx.push(b + j, b + 7, b + ((j + 1) % 7)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };   // boughs in tiers, like the pines below the dam
  const trees = new THREE.InstancedMesh(pine(), new THREE.ShaderMaterial({
    uniforms: { ...shared, uFrost: frost },
    vertexShader: `varying vec3 vW; varying float vL; varying vec3 vN; varying vec2 vK; void main(){ vec4 w = instanceMatrix * vec4(position,1.0); vW = w.xyz; vL = position.y; vK = vec2(length(position.xz), instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.07); vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    glslVersion: THREE.GLSL3, fragmentShader: TWO_OUT + SKY_GLSL + `uniform float uFrost; varying vec3 vW; varying float vL; varying vec3 vN; varying vec2 vK; void main(){
      float f = noise(vW.xz*1.1 + vW.y*1.3), lit = smoothstep(-0.05, 0.95, dot(normalize(vN), normalize(SUN)) + (f - 0.5)*0.55), bough = smoothstep(0.02, 0.17, vK.x);
      vec3 c = mix(vec3(0.018,0.036,0.055), vec3(0.16,0.15,0.12), lit); c *= 0.72 + 0.45*bough; c = mix(c, uShade * 1.5, clamp(smoothstep(0.4 - 0.3*uFrost, 1.1, vL)*0.7 + 0.55*bough*smoothstep(0.35, 0.60, f)*uFrost, 0.0, 1.0) * (0.35 + 0.35*uFrost));
      gl_FragColor = vec4(applyFog(c, vW, 0.8), 1.0); oGrain = grainAt(vec2(vW.x*0.92 + vW.z*0.4, vW.y), distance(vW, cameraPosition), 1.0); }`,
  }), spots.length);
  const M = new THREE.Matrix4();
  spots.forEach(([x, y, z, h], i) => trees.setMatrixAt(i, M.makeScale(h * 0.75, h, h * 0.75).setPosition(x, y - 0.5, z)));
  trees.frustumCulled = false;
  group.add(trees);
  return group;
}
