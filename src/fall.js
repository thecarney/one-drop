// The Fall. The same channel idea as the storm, pointed at the ground: snow drifts down past the peaks, rain dives to a rising creek.
import * as THREE from '../vendor/three.module.min.js';
import { shared, SKY_GLSL, TWO_OUT, rng, clamp, lerp, smooth, newFrame, makeKeys, applyPalette, speak } from './path.js';
import { groundHeight, perlin, restingPlace, frost } from './land.js';
import { Clouds } from './clouds.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), STEP = 5;

// --- The valley: green winter hills, fields holding water, and a creek coming up ---
export const creekX = (z) => 46 * Math.sin(z * 0.006) + 17 * Math.sin(z * 0.017);
export function valleyHeight(x, z) {
  const d = Math.abs(x - creekX(z)), far = Math.max(smooth(170, 800, Math.abs(x)), smooth(1050, 1900, -z));
  return smooth(26, 80, d) * (3 + 3 * perlin(x * 0.012, z * 0.012) + far * (120 + 150 * perlin(x * 0.0032 + 4, z * 0.0032) + 26 * perlin(x * 0.011, z * 0.011)));
}
function makeValley() {
  const group = new THREE.Group(), g = new THREE.PlaneGeometry(3000, 3200, 230, 240).rotateX(-Math.PI / 2).translate(0, 0, -1100), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(0, valleyHeight(p.getX(i), p.getZ(i))));
  g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: shared, glslVersion: THREE.GLSL3,
    vertexShader: `varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }`,
    fragmentShader: TWO_OUT + SKY_GLSL + `varying vec3 vW, vN; void main(){
      vec3 v = vW - cameraPosition; float dist = length(v); v /= dist; vec2 p = vW.xz; float br = fbm(p*0.02), fine = fbm(p*0.13);
      vec3 n = normalize(vN + vec3(br-0.5, 0.0, fine-0.5)*0.4); float lit = smoothstep(0.0, 0.85, dot(n, normalize(SUN)));
      vec3 grass = mix(vec3(0.045,0.095,0.075), vec3(0.30,0.36,0.15), lit*(0.55+0.7*fine));
      vec2 q = mat2(0.94,0.34,-0.34,0.94)*p/vec2(92.0,60.0); vec2 id = floor(q), f = abs(fract(q)-0.5); float h = hash(id), flatland = smoothstep(26.0, 8.0, vW.y);
      vec3 field = h < 0.35 ? vec3(0.13,0.20,0.09) : h < 0.6 ? vec3(0.23,0.17,0.11) : h < 0.8 ? vec3(0.30,0.28,0.12) : vec3(0.09,0.15,0.09);
      field *= 0.75 + 0.6*fine + 0.18*sin((h > 0.5 ? q.x : q.y)*70.0)*smoothstep(420.0, 90.0, dist);
      vec3 mirror = skyColor(normalize(vec3(v.x, abs(v.y)*0.24 + 0.03, v.z)));
      field = mix(field, mirror*0.85, step(0.72, hash(id+7.0))*smoothstep(0.44, 0.60, br + 0.1));                    // fields standing in water
      vec3 c = mix(grass, mix(field, grass*0.6, smoothstep(0.455, 0.485, max(f.x, f.y))), flatland);
      float cx = 46.0*sin(p.y*0.006) + 17.0*sin(p.y*0.017), d = abs(p.x - cx) + (noise(p*0.09)-0.5)*7.0;
      c = mix(c, vec3(0.05,0.075,0.05)*(0.7+fine), smoothstep(52.0, 34.0, d));                                       // banks
      float run = fbm(vec2((p.x-cx)*0.22, p.y*0.045 + uTime*0.75)), close = smoothstep(90.0, 14.0, dist), chop = fbm(vec2((p.x-cx)*0.75, p.y*0.30 + uTime*2.2)), foam = smoothstep(0.60, 0.74, mix(run + 0.10*noise(p*0.5), chop*0.9 + run*0.25, close))*(1.0 - 0.35*close);
      vec3 water = mix(vec3(0.20,0.155,0.11)*(0.6 + mix(run, chop, close)*1.1), mirror, 0.30 + 0.5*pow(1.0-abs(v.y), 3.0)); water += uLight*foam*0.42;
      c = mix(c, water, smoothstep(25.5, 22.5, d));
      gl_FragColor = vec4(applyFog(c, vW, 0.8), 1.0); oGrain = grainAt(d < 24.0 ? vec2(p.x-cx, p.y + uTime*9.0) : p, dist, 1.0); }` })));
  const r = rng(8), spots = [];
  for (let i = 0; i < 40000 && spots.length < 5600; i++) {
    const bank = i % 3 === 0, z = 200 - r() * 2000, x = bank ? creekX(z) + (r() < 0.5 ? -1 : 1) * (31 + r() * 17) : (r() - 0.5) * 1700, y = valleyHeight(x, z);
    if (bank ? perlin(z * 0.02, 3) > -0.25 : y > 16 && perlin(x * 0.008, z * 0.008) > 0.02) spots.push([x, y, z, (bank ? 2.6 : 3) + r() * 3.6]);
  }
  const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: shared, glslVersion: THREE.GLSL3,
    vertexShader: `varying vec3 vW, vN; void main(){ vec3 o = instanceMatrix[3].xyz, k = position*3.1 + o; float b = sin(k.x*1.7+k.y)*sin(k.y*2.1+k.z)*sin(k.z*1.9+k.x); vec4 w = instanceMatrix * vec4(position*(1.0 + 0.45*b),1.0); vW = w.xyz; vN = normalize(position + 0.5*b); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: TWO_OUT + SKY_GLSL + `varying vec3 vW, vN; void main(){ float far = distance(vW, cameraPosition), near = smoothstep(420.0, 160.0, far), leaf = noise(vW.xz*0.9 + vW.y*0.7) - 0.5, f2 = noise(vW.zy*1.9 + vW.x*1.3), g = noise(vW.xy*0.23 + vW.z*0.19); vec3 n = normalize(vN);
      if(leaf*0.5 + 0.25 + f2*0.3 + g*0.2 < near*(0.24 + 0.34*pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.0))) discard;
      n = normalize(n + vec3(leaf, g - 0.3, -leaf)*0.9); float lit = smoothstep(0.0, 1.0, dot(n, normalize(SUN)) + leaf*0.8 + (f2 - 0.5)*0.35*near);
      vec3 c = mix(vec3(0.022,0.048,0.045), vec3(0.22,0.25,0.11), lit); gl_FragColor = vec4(applyFog(c, vW, 0.8), 1.0); oGrain = grainAt(vec2(vW.x, vW.y + vW.z), distance(vW, cameraPosition), 1.0); }` }), spots.length);
  const M = new THREE.Matrix4(); spots.forEach(([x, y, z, h], i) => trees.setMatrixAt(i, M.makeScale(h, h * 0.8, h).setPosition(x, y + h * 0.45, z)));
  trees.frustumCulled = false; group.add(trees); return group;
}

// --- Two routes, each built backward from where it lands ---
function route(land, length, pitch, heading, floor) {
  const n = length / STEP, pts = Array(n + 1), at = land.clone(); pts[n] = at.clone();
  for (let i = n - 1; i >= 0; i--) { const s = (i + 0.5) * STEP, a = pitch(s), b = heading(s); at.x -= Math.sin(b) * Math.cos(a) * STEP; at.y += Math.sin(a) * STEP; at.z += Math.cos(b) * Math.cos(a) * STEP; pts[i] = at.clone(); }
  for (let i = 0; i <= n; i++) pts[i].y = Math.max(pts[i].y, floor(pts[i].x, pts[i].z) + 38 * smooth(length, length - 220, i * STEP) + (i === n ? 0 : 0.5));
  for (let k = 0; k < 14; k++) for (let i = 1; i < n; i++) pts[i].y = (pts[i - 1].y + pts[i].y * 2 + pts[i + 1].y) / 4;
  const pos = (s, out) => { const u = s / STEP, i = clamp(Math.floor(u), 0, n - 1); return out.lerpVectors(pts[i], pts[i + 1], u - i); }, A = V(), B = V();
  return { length, frame(s, f) { pos(s, f.pos); pos(s - 7, A); pos(s + 7, B); f.fwd.subVectors(B, A).normalize(); f.right.crossVectors(f.fwd, UP).normalize(); f.up.crossVectors(f.right, f.fwd); return f; } };
}
const SNOW_KEYS = makeKeys([
  { s: 0, zenith: '#33456e', mid: '#7488ac', horizon: '#aab3c8', light: '#e8d6d4', shade: '#46598a', fog: 0.0060 },
  { s: 190, zenith: '#27396a', mid: '#6c80b0', horizon: '#eab6a4', light: '#ffbd9c', shade: '#3c5190', fog: 0.0015 },
  { s: 620, zenith: '#1d2c5a', mid: '#5367a0', horizon: '#dc9fa6', light: '#f7ab9c', shade: '#32457f', fog: 0.0014 },
  { s: 1000, zenith: '#131f45', mid: '#3a4c85', horizon: '#9f86a8', light: '#b9b4dc', shade: '#263869', fog: 0.0018 },
]);
const RAIN_KEYS = makeKeys([
  { s: 0, zenith: '#6d7f9a', mid: '#8191a8', horizon: '#9daabd', light: '#e6ebf2', shade: '#6c7c94', fog: 0.0080 },
  { s: 480, zenith: '#33445f', mid: '#4b5e7b', horizon: '#8291a6', light: '#d2d9e2', shade: '#4c5a70', fog: 0.0074 },
  { s: 690, zenith: '#2a394f', mid: '#5a6c82', horizon: '#d2bb98', light: '#f3dcb2', shade: '#40536a', fog: 0.0013 },
  { s: 1250, zenith: '#222f45', mid: '#4c5d73', horizon: '#c9ab84', light: '#f0cf9d', shade: '#34465c', fog: 0.0017 },
]);

const ARM = 0.46, SEED = [0.15, 0.10, 0, 0, 0, 0];   // the small crystal you become at the end of the storm

// --- You, drawn large enough to see: a crystal that keeps the shape of the air it met, or a round drop ---
class Hero extends THREE.Mesh {
  constructor() {
    super(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uSize: { value: 1 }, uSpin: { value: 0 }, uTilt: { value: 0 }, uArm: { value: 0.3 }, uB: { value: new Float32Array(6) }, uRain: { value: 0 }, uShow: { value: 1 }, uPulse: { value: 0 }, uWarm: { value: 0 }, uSquash: { value: 1 }, uFresh: { value: 0 }, uTime: shared.uTime },
      vertexShader: `uniform float uSize, uSpin, uTilt, uSquash; varying vec2 vQ; void main(){ vQ = position.xy*1.7; float c = cos(uSpin), s = sin(uSpin); vec2 q = mat2(c,s,-s,c)*position.xy; q.y *= cos(uTilt)*uSquash; vec4 m = modelViewMatrix*vec4(0.0,0.0,0.0,1.0); m.xy += q*uSize*1.7; gl_Position = projectionMatrix*m; }`,
      fragmentShader: `uniform float uTime, uSpin, uTilt, uArm, uRain, uShow, uPulse, uWarm, uFresh; uniform float uB[6]; varying vec2 vQ;
        void main(){ float r = length(vQ), a = 0.0, dark = 0.0; vec3 tint = mix(vec3(0.86,0.95,1.0), vec3(1.0,0.80,0.62), uWarm);
          if(uRain < 0.5){ float k = 1.0472, raw = atan(vQ.y, vQ.x), arm = floor(raw/k + 0.5)*k, fold = raw - arm, sd = fold < 0.0 ? -1.0 : 1.0; vec2 p = r*vec2(cos(fold), abs(sin(fold)));
            // Every arm and branch is a ridge of ice: one side faces the light, the other falls into blue shade
            float body = smoothstep(0.040, 0.020, p.y + 0.012*p.x)*smoothstep(uArm + 0.01, uArm - 0.04, p.x), ridge = smoothstep(0.012, 0.0, p.y); vec2 n = vec2(0.0, sd);
            float hex = p.x*0.985, core = smoothstep(0.155, 0.135, hex), ring = smoothstep(0.022, 0.004, abs(hex - 0.135));
            for(int i=0;i<6;i++){ float x0 = 0.21 + 0.105*float(i), len = min(uB[i], max(uArm - x0, 0.0)*0.95); vec2 d = p - vec2(x0, 0.0); float al = dot(d, vec2(0.5,0.866)), across = dot(d, vec2(-0.866,0.5));
              float b = smoothstep(0.027, 0.012, abs(across) + 0.010*al)*step(0.0, al)*smoothstep(len, len - 0.05, al)*step(0.02, len); if(b > body){ body = b; ridge = smoothstep(0.009, 0.0, abs(across)); n = sign(across)*vec2(-0.866, 0.5*sd); n.y = sign(across)*0.5*sd; } }
            float web = smoothstep(0.62*uArm, 0.10, r)*0.17;                                                       // thin clear ice between the branches
            float t = arm + uSpin; n = mat2(cos(t), sin(t), -sin(t), cos(t))*n; float lit = 0.5 + 0.5*dot(n, normalize(vec2(-0.7, 0.75)));
            float glint = pow(max(0.0, sin(arm*1.0 + uSpin*2.0 + uTilt*5.0 + p.x*3.0)), 14.0);
            vec3 ice = mix(vec3(0.20,0.40,0.82), vec3(1.0,0.96,0.90), lit*lit); ice += vec3(0.55,0.62,0.70)*ridge + vec3(0.8)*glint*lit;
            float solid = max(body, max(ring*0.8, core*0.55)); ice = mix(mix(vec3(0.42,0.62,0.95), vec3(0.95,0.97,1.0), 0.5 - 0.5*vQ.y/0.16*step(r, 0.16)), ice, body);
            ice *= mix(vec3(1.0), vec3(1.10,0.84,0.66), uWarm);
            float breath = 1.0 + 0.12*sin(uTime*1.7), edge = smoothstep(1.65, 0.9, r), halo = (0.34*exp(-r*r*4.5) + 0.26*exp(-r*r*1.35))*edge*breath*(1.0 + 1.2*uPulse);
            vec3 light = mix(vec3(0.50,0.72,1.0), vec3(1.0,0.72,0.46), uWarm)*halo; float a1 = clamp(solid + web*(1.0 - solid), 0.0, 1.0), shade = 0.30*exp(-r*r*3.0)*edge;
            vec3 col = ice*solid + vec3(0.45,0.66,1.0)*web*(1.0 - solid) + light*(1.0 - 0.6*solid);
            gl_FragColor = vec4(col*uShow, clamp(a1*0.92 + shade, 0.0, 1.0)*uShow); return; }
          else { float R = 0.62; vec2 q = vQ/R; float d = length(q); float body = smoothstep(1.0, 0.95, d); float rim = body*smoothstep(0.55, 0.98, d);
            tint *= mix(0.80, 1.05, smoothstep(0.8, -0.8, q.y)); a = rim*(0.38 + 0.34*smoothstep(0.5, -0.9, q.y)) + body*0.08 + body*smoothstep(0.30, 0.12, length(q - vec2(-0.36, 0.40))) + body*0.45*smoothstep(0.35, 0.0, abs(length(q + vec2(-0.10, 0.12)) - 0.62))*smoothstep(0.0, -0.7, q.y);
            dark = 0.42*body; a += (0.10 + 0.5*uPulse)*exp(-r*r*3.0)*smoothstep(1.0, 0.7, r); }
          a = min(a, 1.4); vec3 deep = mix(vec3(0.05,0.09,0.20), mix(vec3(0.16,0.62,0.86), vec3(0.95,0.62,0.34), uWarm)*(1.15 - 0.55*vQ.y/0.62), uFresh)*dark; if(uRain > 0.5) dark *= mix(1.0, 1.35, uFresh); gl_FragColor = vec4((tint*a + deep)*uShow, clamp(a*0.8 + dark, 0.0, 1.0)*uShow); }` }));
    this.frustumCulled = false; this.renderOrder = 60; this.u = this.material.uniforms;
  }
}

// Flakes already lying where you land
function makeRestingFlakes(land) {
  const n = 2600, q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry(), r = rng(21), a = new Float32Array(n * 4), b = new Float32Array(n * 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
  for (let i = 0; i < n; i++) { const t = r() * 6.283, d = 1.6 + 44 * Math.pow(r(), 1.3), x = land.x + Math.cos(t) * d, z = land.z + Math.sin(t) * d; a.set([x, groundHeight(x, z) + 0.25, z, 0.13 + r() * 0.24], i * 4); b.set([r() * 6.28, r()], i * 2); }
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iR', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uShow: { value: 0 } },
    vertexShader: `attribute vec4 iP; attribute vec2 iR; uniform float uTime; varying vec2 vQ; varying float vA; void main(){ vQ = position.xz; float c = cos(iR.x), s = sin(iR.x); vec3 p = position; p.y = position.x*0.35*sin(iR.y*40.0); p.xz = mat2(c,s,-s,c)*p.xz; vec4 m = viewMatrix*vec4(iP.xyz + p*iP.w, 1.0); vA = (0.35 + 0.65*pow(0.5+0.5*sin(uTime*(0.6+iR.y)+iR.x*9.0), 4.0))*smoothstep(70.0, 20.0, -m.z)*smoothstep(1.0, 4.0, -m.z); gl_Position = projectionMatrix*m; }`,
    fragmentShader: `uniform float uShow; varying vec2 vQ; varying float vA; void main(){ float r = length(vQ), k = 1.0472, an = atan(vQ.y,vQ.x); an = abs(mod(an+k*0.5,k)-k*0.5); vec2 p = r*vec2(cos(an),sin(an)); float a = smoothstep(0.08,0.02,p.y)*smoothstep(0.95,0.85,p.x); vec2 d = p - vec2(0.45,0.0); a = max(a, smoothstep(0.07,0.02,abs(dot(d,vec2(-0.866,0.5))))*step(0.0,dot(d,vec2(0.5,0.866)))*step(dot(d,vec2(0.5,0.866)),0.32)); gl_FragColor = vec4(vec3(0.75,0.86,1.0)*a*vA*uShow*0.75, 1.0); }` }));
  m.frustumCulled = false; m.renderOrder = 40; return m;
}

export class Fall {
  constructor({ world, glow, tex, sprites, camera, sound, say, sierra, sky, ocean, calm, aura }) {
    Object.assign(this, { aura, sprites, camera, sound, say, sierra, sky, ocean, calm }); const r = rng(404), F = newFrame();
    const spot = restingPlace(), z0 = -760, creek = V(creekX(z0), 0, z0);
    this.snow = route(spot, 1000, (s) => lerp(0.60, 0.20, smooth(820, 1000, s)), (s) => 0.50 * Math.sin(s * 0.0125 + 0.6) * smooth(1000, 860, s), groundHeight);
    this.rain = route(creek, 1250, (s) => lerp(1.12, 0.34, smooth(880, 1230, s)), (s) => 0.30 * Math.sin(s * 0.009) * smooth(1250, 1000, s) + smooth(1000, 1250, s) * Math.atan((creekX(z0 - 10) - creekX(z0 + 10)) / 20), () => 0);
    this.land = { snow: spot, rain: creek }; this.valley = makeValley(); this.valley.visible = false;
    const puffs = (path, fill) => { const list = [], put = (s, x, y, size, o = {}) => { path.frame(s, F); list.push({ s, p: F.pos.clone().addScaledVector(F.right, x).addScaledVector(F.up, y), size, cell: (r() * 4) | 0, rot: (r() - 0.5) * 0.9, dry: 0, a: 0.9, lum: 0.9 + r() * 0.3, flip: r() < 0.5 ? -1 : 1, ...o }); }; fill(put); return list; };
    // Snow: pockets of cold sparkling air, warm gusts between them
    this.cold = []; this.warm = [];
    for (let i = 0; i < 15; i++) { const a = i * 2.25 + r() * 0.7, s = 105 + i * 53; this.cold.push({ s, x: Math.cos(a) * (7 + r() * 7), y: Math.sin(a) * (4 + r() * 4), bits: Array.from({ length: 13 }, () => [(r() - 0.5) * 9, (r() - 0.5) * 9, (r() - 0.5) * 9, r() * 9]) }); }
    for (const i of [2, 4, 6, 8, 10, 12]) { const a = this.cold[i], b = this.cold[i + 1]; this.warm.push({ s: (a.s + b.s) / 2, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: 6 }); }
    this.snowClouds = new Clouds(tex, puffs(this.snow, (put) => {
      for (let i = 0; i < 110; i++) { const a = r() * 6.28, q = 34 + r() * 120; put(-20 + r() * 190, Math.cos(a) * q * 1.3, Math.sin(a) * q, 46 + r() * 50, { a: 0.7, lum: 1.1 }); }
      for (let i = 0; i < 40; i++) put(200 + r() * 700, (r() < 0.5 ? -1 : 1) * (70 + r() * 190), -10 + r() * 90, 34 + r() * 46, { a: 0.42, lum: 1.15 });
      for (const w of this.warm) for (let i = 0; i < 6; i++) put(w.s + (r() - 0.5) * 9, w.x + (r() - 0.5) * 7, w.y + (r() - 0.5) * 6, 9 + r() * 7, { dry: 1, a: 0.4 });
    }), (c) => c.s);
    // Rain: decks of cloud, each with a gap, and drops to join on the way
    this.gaps = []; this.drops = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5; this.gaps.push({ s: 90 + i * 66, x: Math.cos(a) * 11, y: Math.sin(a) * 7 }); }
    this.gaps.forEach((g, i) => { const h = this.gaps[i - 1] || { s: 30, x: 0, y: 0 }; for (let k = 1; k <= 4; k++) { const t = k / 4, e = t * t * (3 - 2 * t); this.drops.push({ s: lerp(h.s, g.s, t), x: lerp(h.x, g.x, e), y: lerp(h.y, g.y, e), big: 0.8 + r() * 0.5 }); } });
    for (let i = 0; i < 46; i++) { const s = 700 + i * 10, a = Math.floor(i / 6) * 2.1 + (i % 6) * 0.22; this.drops.push({ s, x: Math.cos(a) * 12 * smooth(1250, 1080, s), y: Math.sin(a) * 7 * smooth(1250, 1080, s), big: 0.9 + r() * 0.7 }); }
    this.rainClouds = new Clouds(tex, puffs(this.rain, (put) => {
      for (const g of this.gaps) for (let i = 0; i < 46; i++) { const a = i * 0.2417 * 6.283 + r() * 0.5, near = i < 13, size = near ? 25 + r() * 12 : 52 + r() * 48, q = near ? 10 + size * 0.60 + r() * 4 : 48 + r() * 100; put(g.s + (r() - 0.5) * 12, g.x + Math.cos(a) * q * 1.15, g.y + Math.sin(a) * q, size, { a: 0.92, lum: 1.05 }); }
      for (let i = 0; i < 60; i++) { const a = r() * 6.28, q = 70 + r() * 170; put(660 + r() * 60, Math.cos(a) * q * 1.4, Math.sin(a) * q, 50 + r() * 60, { a: 0.8 }); }
    }), (c) => c.s);
    this.hero = new Hero(); this.flakes = makeRestingFlakes(spot); world.add(this.valley, this.snowClouds, this.rainClouds); glow.add(this.hero, this.flakes);
    // Last look: turn toward a skyline that sits a little above eye level
    const from = this.snow.frame(1000, F).fwd; let best = -99; this.view = from.clone().setY(0).normalize();
    for (let i = 0; i < 48; i++) { const d = this.view.clone().set(Math.cos(i * 0.131), 0, Math.sin(i * 0.131)), rise = (q) => (groundHeight(spot.x + d.x * q, spot.z + d.z * q) - spot.y - 3) / q; let near = -1, far = -1; for (let q = 15; q < 900; q += 10) if (q < 170) near = Math.max(near, rise(q)); else far = Math.max(far, rise(q)); const behind = groundHeight(spot.x - d.x * 8, spot.z - d.z * 8) - spot.y, score = 2 * Math.min(0, 0.06 - near) - Math.abs(far - 0.24) * 1.5 - 0.25 * Math.max(0, behind - 0.5) + 0.12 * d.dot(from); if (score > best) { best = score; this.view = d; this.viewInfo = [near, far, behind]; } }
    this.side = V().crossVectors(this.view, UP).normalize();
    this.F = newFrame(); this.G = newFrame(); this.P = V(); this.Q = V(); this.eye = V(); this.look = V(); this.look2 = V(); this.bits = Array.from({ length: 90 }, () => ({ p: V(), v: V(), age: 9, life: 1, size: 1 })); this.bi = 0; this.hide();
  }
  // The same crystal or drop, shown while you change form at the end of the storm
  become(form, at, show, time, vx) {
    const u = this.hero.u; u.uFresh.value = 0; this.hero.visible = show > 0.01; if (!this.hero.visible) return; this.hero.position.copy(at); u.uRain.value = form === 'rain' ? 1 : 0; u.uShow.value = show; u.uArm.value = ARM * (0.55 + 0.45 * show); SEED.forEach((v, i) => { u.uB.value[i] = v * show; });
    this.spin = u.uSpin.value = form === 'rain' ? 0 : time * 0.35; u.uTilt.value = form === 'rain' ? 0 : 0.3 * Math.sin(time * 0.9); u.uPulse.value = 0; u.uWarm.value = 0; u.uSquash.value = 1; u.uSize.value = form === 'rain' ? 1.9 : 3.1;
  }
  hide() { frost.value = 0; this.sierra.userData.apron.visible = false; for (const m of [this.valley, this.snowClouds, this.rainClouds, this.hero, this.flakes]) m.visible = false; }
  burst(n, speed, up) { for (let i = 0; i < n; i++) { const b = this.bits[this.bi++ % this.bits.length], a = Math.random() * 6.28, q = speed * (0.3 + 0.7 * Math.random()); b.p.copy(this.P); b.v.copy(this.F.right).multiplyScalar(Math.cos(a) * q).addScaledVector(up ? UP : this.F.up, up ? speed * (0.5 + Math.random()) : Math.sin(a) * q); if (up) b.v.z += Math.sin(a) * q; else b.v.addScaledVector(this.F.fwd, this.speed); b.age = 0; b.life = 0.5 + Math.random() * 0.9; b.size = 0.25 + Math.random() * 0.4; b.fall = up ? 26 : 0; } }
  start(form) {
    this.aura.reset(); this.form = form; this.path = this[form]; this.hide(); this.hero.u.uFresh.value = 0; this.s = 24; this.x = this.y = this.vx = this.vy = 0; this.cx = this.cy = 0; this.t = 0; this.rest = 0; this.roll = 0; this.pulse = 0; this.warmth = 0; this.boost = 0; this.drag = 0; this.told = {}; this.until = 0;
    this.speed = form === 'snow' ? 17 : 26; this.size = 0.12; this.caught = 0; this.grown = 0; this.melted = 0; this.splits = 0; this.through = 0; this.spin ||= 0; this.branch = [...SEED]; this.shown = [...SEED]; this.arm = ARM; this.landed = false;
    for (const list of [this.cold, this.warm, this.gaps, this.drops]) for (const o of list) o.done = false; for (const b of this.bits) b.age = 9;
    this.hero.visible = true; this.hero.u.uRain.value = form === 'rain' ? 1 : 0; (form === 'snow' ? this.snowClouds : this.rainClouds).visible = true; this.flakes.visible = form === 'snow'; this.valley.visible = form === 'rain'; this.sierra.visible = form === 'snow'; frost.value = form === 'snow' ? 1 : 0; this.sierra.userData.apron.visible = form === 'snow'; this.ocean.visible = false; this.eyeSet = false;
  }
  tell(key, text, secs = 3.6) { speak(this, key, text, secs); }
  reach() { const k = smooth(this.path.length - 30, this.path.length - 210, this.s); return this.form === 'snow' ? [2 + 17 * k, 1 + 12 * k] : [2 + 17 * k, 1 + 12 * k]; }
  // Returns true once you have been at rest long enough for the last words.
  step(dt, tx, ty) {
    this.t += dt; const snow = this.form === 'snow', L = this.path.length; this.pulse *= Math.exp(-dt * 3); this.warmth *= Math.exp(-dt * 0.9); this.boost *= Math.exp(-dt * 0.8); this.drag *= Math.exp(-dt * 1.6);
    if (!this.landed) {
      const [rx, ry] = this.reach(), k = snow ? 3.6 : 9, c = snow ? 2.7 : 5.2;                       // a flake floats and lags, a drop answers at once
      const sway = snow ? 2.6 * Math.sin(this.t * 1.5) : 0; let ax = (tx * rx - this.x) * k - this.vx * c + sway, ay = (ty * ry - this.y) * k - this.vy * c + (snow ? 1.3 * Math.sin(this.t * 2.3) : 0);
      const ox = Math.abs(this.x) - rx, oy = Math.abs(this.y) - ry; if (ox > 0) ax -= Math.sign(this.x) * ox * 26; if (oy > 0) ay -= Math.sign(this.y) * oy * 26;
      this.vx += ax * dt; this.vy += ay * dt; this.x += this.vx * dt; this.y += this.vy * dt; const old = this.s;
      const want = snow ? lerp(21.5, 11, smooth(L - 130, L - 10, this.s)) : 20 + 12 * this.size + 8 * this.boost - 9 * this.drag; this.speed += (want - this.speed) * Math.min(1, dt * 1.5); this.s = Math.min(L, this.s + this.speed * dt);
      snow ? this.drift() : this.dive(old);
      if (this.t > this.until) this.say('');
      if (this.s >= L) { this.landed = true; this.say(''); this.pulse = 1; this.path.frame(L, this.F); this.P.copy(this.land[this.form]); if (snow) this.sound.settle(); else { this.burst(70, 15, true); this.sound.splash(); } }
    } else this.rest += dt;
    this.place(dt); applyPalette(this.s, snow ? SNOW_KEYS : RAIN_KEYS); return this.rest > (snow ? 4.2 : 3.2);
  }
  drift() {
    if (this.t > 0.4) this.beat('title', 'The Fall', 3.4, { title: true }); if (this.t > 1.6) this.tell('cold', 'Cold air grows your crystal', 4.5);
    for (const p of this.cold) if (!p.done && Math.abs(p.s - this.s) < 4 && Math.hypot(p.x - this.x, p.y - this.y) < 6.2) { p.done = true; this.caught++; this.pulse = 1; const i = this.grown < 6 ? this.grown : (this.caught * 5) % 6; this.grown++; this.branch[i] = Math.min(0.46, this.branch[i] + 0.13 + 0.17 * Math.abs(Math.sin(p.s * 1.7 + this.x * 0.6))); this.sound.chime(); }
    for (const w of this.warm) if (!w.done && Math.abs(w.s - this.s) < 4 && Math.hypot(w.x - this.x, w.y - this.y) < w.r) { w.done = true; this.melted++; this.warmth = 1; if (this.grown > 0) this.grown--; const i = Math.min(5, this.grown); this.branch[i] *= 0.4; this.sound.dry(); this.gust = this.t; } if (this.melted && this.t - this.gust < 3) this.tell('warm', 'A warm gust. Your edges soften.');
    if (this.s > this.path.length - 170) this.tell('land', 'The snowpack is waiting');
  }
  dive(old) {
    if (this.t > 0.4) this.beat('title', 'The Fall', 3.4, { title: true }); if (this.t > 1.5) this.tell('gap', 'Dive through the gaps', 3.6);
    for (const g of this.gaps) if (!g.done && g.s >= old && g.s < this.s) { g.done = true; if (Math.hypot(g.x - this.x, g.y - this.y) < 10.5) { this.boost = 1; this.through++; this.sound.whoosh(); } else this.drag = 1; }
    for (const d of this.drops) if (!d.done && Math.abs(d.s - this.s) < 3.2 && Math.hypot(d.x - this.x, d.y - this.y) < 4 + 2 * this.size) { d.done = true; this.caught++; this.pulse = 1; this.size += 0.032 * d.big; this.sound.chime(); } if (this.caught > 2) this.tell('join', 'Join other drops. Heavier falls faster.', 3.6);
    if (this.size > 1) { this.size = 0.5; this.splits++; this.burst(34, 13, false); this.sound.splash(0.4); this.broke = this.t; } if (this.splits && this.t - this.broke < 4) this.tell('split', 'Too big. Air breaks large drops apart.');
    if (this.s > 700) this.tell('valley', 'The creek is rising', 3.2);
  }
  place(dt) {
    const { F, G, P, camera: cam, path, look, eye } = this, snow = this.form === 'snow', L = path.length, k = Math.min(1, dt * (snow ? 3.2 : 6)), back = snow ? 13 : 15;
    path.frame(this.s, F); if (!this.landed) P.copy(F.pos).addScaledVector(F.right, this.x).addScaledVector(F.up, this.y);
    const floor = snow ? groundHeight(P.x, P.z) + 0.9 : 0.4; if (P.y < floor) P.y = floor;
    this.cx += (this.x * 0.78 - this.cx) * k; this.cy += (this.y * 0.8 - this.cy) * k;
    path.frame(this.s - back, G); eye.copy(G.pos).addScaledVector(G.right, this.cx).addScaledVector(G.up, this.cy + (snow ? 3.6 : 3.2));
    path.frame(Math.min(L, this.s + 30), G); look.copy(G.pos).addScaledVector(G.right, this.x * 0.9).addScaledVector(G.up, this.y * 0.9); const near = smooth(L - 40, L, this.s);
    if (snow) look.y += lerp(2.5, -1, near); else look.y += 4 * near;                                 // tip the view up toward the peaks
    if (this.landed) { const e = smooth(0, snow ? 5 : 3.5, this.rest); if (snow) { const a = 0.35 * e; eye.addScaledVector(F.right, -8 * a).lerp(this.Q.copy(P).addScaledVector(this.view, -7.5).addScaledVector(this.side, -2.2).addScaledVector(UP, 2.6), e); look.lerp(this.look2.copy(P).addScaledVector(this.view, 12).addScaledVector(this.side, -5).addScaledVector(UP, 1.2), e); } else { eye.addScaledVector(F.fwd, 10 * e); eye.y = Math.max(eye.y, 6.5); look.addScaledVector(F.fwd, 45 * e); look.y += 7 * e; } }
    const g = (snow ? groundHeight(eye.x, eye.z) + 2.6 : 3.5); if (eye.y < g) eye.y = g;
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); this.roll += ((this.calm || this.landed ? 0 : -this.vx * (snow ? 0.014 : 0.008)) - this.roll) * k; cam.rotateZ(this.roll);
    const fov = snow ? 58 : 64 + (this.calm ? 0 : clamp((this.speed - 28) * 0.7, -3, 13)); cam.fov += (fov - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.sky.position.copy(cam.position);
    (snow ? this.snowClouds : this.rainClouds).update(this.s - back);
  }
  glow(dt, time) {
    const { sprites, F, G, P, Q, hero } = this, snow = this.form === 'snow', u = hero.u; sprites.begin();
    if (snow) {
      for (const c of this.cold) { const d = c.s - this.s; if (d < -10 || d > 190) continue; this.snow.frame(c.s, G); const on = smooth(190, 120, d) * smooth(-10, -2, d) * (c.done ? 0.25 : 1);
        Q.copy(G.pos).addScaledVector(G.right, c.x).addScaledVector(G.up, c.y); sprites.add(Q, 7, 0.35, 0.60, 0.95, 0.30 * on, 3);
        for (const [x, y, z, ph] of c.bits) { const tw = Math.pow(0.5 + 0.5 * Math.sin(time * 2.2 + ph * 7), 3); Q.copy(G.pos).addScaledVector(G.right, c.x + x * 0.8).addScaledVector(G.up, c.y + y * 0.8 + 0.4 * Math.sin(time + ph)).addScaledVector(G.fwd, z); sprites.add(Q, 0.5 + 0.5 * tw, 0.75, 0.9, 1, (0.35 + 0.65 * tw) * on, ph > 6 ? 1 : 0, ph + time * 0.3); } }
    } else {
      for (const d of this.drops) { const q = d.s - this.s; if (d.done || q < -8 || q > 170) continue; this.rain.frame(d.s, G); Q.copy(G.pos).addScaledVector(G.right, d.x).addScaledVector(G.up, d.y); sprites.add(Q, 0.9 + d.big * 0.5, 0.72, 0.88, 1, 0.9 * smooth(170, 90, q) * smooth(-8, -2, q), 4); }
      for (const g of this.gaps) { const q = g.s - this.s; if (g.done || q < 0 || q > 110) continue; this.rain.frame(g.s, G); Q.copy(G.pos).addScaledVector(G.right, g.x).addScaledVector(G.up, g.y); sprites.add(Q, 15, 0.75, 0.80, 0.80, 0.16 * smooth(110, 60, q) * smooth(0, 25, q), 3); }
    }
    for (const b of this.bits) { if (b.age > b.life) continue; b.age += dt; b.v.y -= (b.fall || 0) * dt; b.p.addScaledVector(b.v, dt); sprites.add(b.p, b.size, 0.8, 0.9, 1, 0.9 * (1 - b.age / b.life), snow ? 0 : 4); }
    if (!snow && this.landed) for (let i = 0; i < 3; i++) for (let j = 0; j < 40; j++) { const q = (this.rest - i * 0.35) * 9; if (q < 0) continue; const a = j * 0.157; Q.copy(P); Q.x += Math.cos(a) * q; Q.z += Math.sin(a) * q - this.rest * 5; Q.y = 0.5; sprites.add(Q, 0.8, 0.75, 0.85, 0.95, 0.5 * smooth(3, 0.2, this.rest - i * 0.35), 0); }
    const ease = Math.min(1, dt * 2.5); this.arm += (ARM + (0.92 - ARM) * Math.min(1, this.grown / 9) - this.arm) * ease; for (let i = 0; i < 6; i++) { this.shown[i] += (this.branch[i] - this.shown[i]) * ease; u.uB.value[i] = this.shown[i]; }
    this.spin += dt * (this.landed ? 0 : 0.35 + this.vx * 0.03); hero.position.copy(P); u.uArm.value = this.arm; u.uSpin.value = snow ? this.spin : this.roll; u.uTilt.value = snow ? 0.3 * Math.sin(this.t * 0.9) * (1 - smooth(0, 1.5, this.rest)) : 0; u.uPulse.value = this.pulse; u.uWarm.value = this.warmth;
    u.uSquash.value = snow ? 1 : 1 - 0.22 * this.size + 0.03 * Math.sin(this.t * 11); u.uSize.value = (snow ? 2.4 : 1.4 + 1.3 * this.size) * (1 + 0.12 * this.pulse); u.uShow.value = !snow && this.landed ? 0 : 1; this.flakes.material.uniforms.uShow.value = snow ? smooth(this.path.length - 110, this.path.length - 20, this.s) : 0;
    const lit = snow ? 1 : 1 - smooth(0, 0.6, this.rest); this.aura.draw(P, dt, time, { size: snow ? 1.25 : 0.85 + 0.5 * this.size, glow: snow ? Math.min(1, this.grown / 9) : this.size, got: this.caught * (snow ? 4 : 1), pulse: this.pulse, reach: 16, heart: snow ? 0.28 : 0.40, dim: lit * (1 - 0.5 * this.warmth), wide: snow ? 1.5 : 1.2 }); sprites.end();
  }
}
