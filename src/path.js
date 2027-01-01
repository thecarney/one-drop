// The route through the storm, the color script, and small math helpers.
import * as THREE from '../vendor/three.module.min.js';

export const LENGTH = 2200;          // distance flown before the fork is decided
export const FORK_START = 1720;      // from here the channel opens up and down
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Center of the channel at distance s. Forward is -z.
export function pathAt(s, out = new THREE.Vector3()) {
  const bend = smooth(120, 500, s) * (1 - smooth(1650, 2150, s));
  return out.set(
    bend * (62 * Math.sin(s * 0.0046) + 16 * Math.sin(s * 0.0121)),
    17 + 135 * smooth(230, 1250, s) + 38 * smooth(1300, 2100, s) + bend * 9 * Math.sin(s * 0.0083),
    -s,
  );
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function frameAt(s, f) {
  pathAt(s, f.pos); pathAt(s - 4, A); pathAt(s + 4, B);
  f.fwd.subVectors(B, A).normalize();
  f.right.crossVectors(f.fwd, UP).normalize();
  f.up.crossVectors(f.right, f.fwd);
  return f;
}
export const newFrame = () => ({ pos: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3() });

// How far you can steer from the center before the wind pushes back.
export const reachX = () => 21;
export const reachY = (s) => lerp(12, 34, smooth(FORK_START - 60, FORK_START + 200, s));

// The fast current weaves inside the channel.
export const currentX = (s) => 12 * Math.sin(s * 0.0137) + 4 * Math.sin(s * 0.031);
export const currentY = (s) => 6.5 * Math.sin(s * 0.0109 + 1.3);
export const currentOn = (s) => smooth(110, 190, s) * (1 - smooth(1640, 1720, s));

// Color script: peach-lit ocean, slate and silver storm, alpenglow on the Sierra.
export const makeKeys = (list) => list.map((k) => ({ ...k, ...Object.fromEntries(['zenith', 'mid', 'horizon', 'light', 'shade'].map((n) => [n, new THREE.Color(k[n])])) }));
const STORM = makeKeys([
  { s: 0,    zenith: '#26324c', mid: '#566783', horizon: '#dc9f7c', light: '#ffc696', shade: '#2c3a57', fog: 0.0017 },
  { s: 300,  zenith: '#1a2338', mid: '#3a4964', horizon: '#8d7c86', light: '#eec0a2', shade: '#222e4a', fog: 0.0036 },
  { s: 620,  zenith: '#141b30', mid: '#2a3654', horizon: '#51658a', light: '#c3d3ea', shade: '#18213c', fog: 0.0050 },
  { s: 1250, zenith: '#10172b', mid: '#26324f', horizon: '#5c6f95', light: '#d0dcf0', shade: '#161f3a', fog: 0.0052 },
  { s: 1600, zenith: '#2a3a5c', mid: '#61779c', horizon: '#b9b3bd', light: '#f1d3c4', shade: '#374a70', fog: 0.0046 },
  { s: 1830, zenith: '#35507f', mid: '#86a0c4', horizon: '#f4c4a2', light: '#ffc293', shade: '#50689a', fog: 0.0011 },
]);

// Uniforms shared by everything in the painted scene.
export const shared = {
  uTime: { value: 0 }, uZenith: { value: new THREE.Color() }, uMid: { value: new THREE.Color() },
  uHorizon: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
  uGrain: { value: null }, uGrainPx: { value: 0.004 },   // paint grain, and its size on screen per unit of distance
  uDepth: { value: null }, uMistPx: { value: new THREE.Vector2(1, 1) }, uNearFar: { value: new THREE.Vector2(0.5, 6000) },   // what clouds need to tuck in behind solid things
  uMe: { value: new THREE.Vector4(0, 0, 0, 0) }, uCharm: { value: new THREE.Vector3(0, 9, 0) },   // where you are and how far the world notices you; brightness, seconds since the last ring, pulse
  uFog: { value: 0.003 }, uFlash: { value: 0 }, uFlashPos: { value: new THREE.Vector3() },
};
export function applyPalette(s, KEYS = STORM) {
  let i = 0;
  while (i < KEYS.length - 2 && s > KEYS[i + 1].s) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(a.s, b.s, s);
  shared.uZenith.value.lerpColors(a.zenith, b.zenith, t);
  shared.uMid.value.lerpColors(a.mid, b.mid, t);
  shared.uHorizon.value.lerpColors(a.horizon, b.horizon, t);
  shared.uLight.value.lerpColors(a.light, b.light, t);
  shared.uShade.value.lerpColors(a.shade, b.shade, t);
  shared.uFog.value = lerp(a.fog, b.fog, t);
}

// Sky color by direction doubles as the fog color, so distance always melts into the sky.
export const SKY_GLSL = /* glsl */`
uniform float uTime, uFog, uFlash, uGrainPx;
uniform sampler2D uGrain;
uniform vec4 uMe; uniform vec3 uCharm;
uniform vec3 uZenith, uMid, uHorizon, uLight, uShade, uFlashPos;
const vec3 SUN = vec3(-0.80, 0.50, 0.30);   // low sun behind and to the left
vec3 skyColor(vec3 d){
  float h = d.y;
  vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
  c = mix(c, uZenith, smoothstep(0.16, 0.75, h));
  return mix(c, uShade * 0.8, smoothstep(0.0, -0.5, h));
}
float noise(vec2 p){ return texture2D(uGrain, p / 64.0).r; }   // ready-made noise: one lookup instead of working out four corners
// Whatever is near you answers: your light falls on it, and flecks in it wake and glitter
vec3 charm(vec3 c, vec3 p){
  if(uMe.w <= 0.0) return c; float d = distance(p, uMe.xyz)/uMe.w; if(d >= 1.0) return c;
  float k = (1.0 - d)*(1.0 - d)*smoothstep(0.02, 0.28, d), f = 26.0/uMe.w; vec2 q = vec2(p.x + p.y*0.7, p.z - p.y*0.6)*f; float w = noise(q*0.9), s = smoothstep(0.74, 0.86, noise(q*2.3 + 4.0))*(0.35 + 0.65*sin(uTime*2.6 + w*26.0));
  float ring = exp(-pow((d - uCharm.y*0.75)*9.0, 2.0))*smoothstep(1.3, 0.2, uCharm.y);
  return c + (c*0.42 + vec3(0.012,0.040,0.060))*k*(0.8 + 0.6*uCharm.z)*uCharm.x + vec3(0.55,0.85,1.0)*(max(s, 0.0)*k*1.5*uCharm.x + ring*0.5);
}
vec3 applyFog(vec3 c, vec3 world, float amount){
  c = charm(c, world);
  vec3 v = world - cameraPosition; float dist = length(v);
  float f = 1.0 - exp(-pow(dist * uFog * amount, 1.35));
  return mix(c, skyColor(v / dist), f);
}
// Grain is fixed to a surface at point p. It swaps octaves smoothly with distance, so strokes keep their size on screen.
float grainFine(vec2 p, float dist){
  float l = log2(max(dist * uGrainPx, 1e-4)), k = floor(l), f = l - k; vec2 q = p * exp2(-k) / 64.0;
  return mix(texture2D(uGrain, q).r - 0.5, texture2D(uGrain, q * 0.5 + 0.37).r - 0.5, f) / sqrt((1.0 - f) * (1.0 - f) + f * f) + 0.5;
}
vec4 grainAt(vec2 p, float dist, float alpha){
  float l = log2(max(dist * uGrainPx, 1e-4)), k = floor(l), f = l - k; vec2 q = p * exp2(-k) / 64.0;
  float a = texture2D(uGrain, q).r - 0.5, b = texture2D(uGrain, q * 0.5 + 0.37).r - 0.5;
  float w = f, g = (a * (1.0 - w) + b * w) / sqrt((1.0 - w) * (1.0 - w) + w * w);
  float turn = mix(texture2D(uGrain, q * 0.031).g, texture2D(uGrain, q * 0.0155 + 0.37).g, w);
  return vec4(g + 0.5, turn, 0.0, alpha);
}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fbm(vec2 p){ float a = 0.5, r = 0.0; for(int i=0;i<4;i++){ r += a*noise(p); p = p*2.03 + 17.1; a *= 0.5; } return r; }
`;

// The painted scene writes two pictures at once: color, and the paint grain that belongs to each surface.
export const TWO_OUT = `layout(location = 0) out highp vec4 oColor; layout(location = 1) out highp vec4 oGrain;
#define gl_FragColor oColor
`;
export function makeGrain() {
  const n = 256, r = rng(12), field = (cells) => {     // tileable value noise
    const g = Float32Array.from({ length: cells * cells }, r), out = new Float32Array(n * n), f = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = (x / n) * cells, v = (y / n) * cells, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), q = (p, o) => g[((j + o) % cells) * cells + ((i + p) % cells)];
      out[y * n + x] = (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b;
    }
    return out;
  };
  const fine = field(64), broad = field(8), d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { d[i * 4] = fine[i] * 255; d[i * 4 + 1] = broad[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// A caption stays up long enough to read, whoever wants to speak next. Anyone turned away can ask again on the next frame.
export function speak(c, key, text, secs) {
  if (c.told[key] || c.quiet?.() || (c.until > c.t && c.t < c.kept && c.told[c.line])) return; c.told[key] = true; c.line = key; const read = 0.9 + text.length / 13; c.say(text); c.kept = c.t + read; c.until = c.t + Math.max(secs, read);
}
