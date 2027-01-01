// Clouds are painted puffs on cards. They are laid out along the route once, sorted far to near, and shown in chunks.
import * as THREE from '../vendor/three.module.min.js';
import { shared, SKY_GLSL, TWO_OUT, rng, lerp, smooth, frameAt, newFrame, LENGTH } from './path.js';

const CHUNK = 50, VIEW = 640;
export const dryPockets = [];   // {s, x, y, r}: warm dry air inside the channel

// Bake four billowing puffs (surface normal + density) into one texture.
export function bakePuffs(renderer) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=0.5,r=0.0; for(int i=0;i<3;i++){ r+=a*noise(p); p=p*2.03+17.1; a*=0.5; } return r; }
      float height(vec2 p, float seed){
        p += (vec2(fbm(p*2.4+seed*7.0), fbm(p*2.4+seed*7.0+31.0)) - 0.44) * 0.22;
        float h = 0.0;
        for(int i=0;i<22;i++){ float f = float(i); vec2 k = vec2(f*1.7+seed*13.0, f*3.1+seed*5.0);
          float a = hash(k)*6.283, q = sqrt(hash(k+3.0))*0.60; vec2 c = vec2(cos(a)*q, sin(a)*q*0.62 - 0.06);
          float r = mix(0.36, 0.14, q/0.60) * (0.7+0.6*hash(k+9.0));
          float d = r*r - dot(p-c, p-c); float v = d > 0.0 ? sqrt(d) + 0.10*(1.0-q) : 0.0; float k2 = max(0.09 - abs(h-v), 0.0)/0.09; h = max(h, v) + k2*k2*0.022*smoothstep(0.0, 0.06, min(h, v)); }
        return h; }
      void main(){ vec2 cell = floor(vUv*2.0), p = fract(vUv*2.0)*2.0-1.0; float seed = cell.x + cell.y*2.0 + 1.0, e = 0.022;
        float h = height(p,seed), hx = height(p+vec2(e,0.0),seed), hy = height(p+vec2(0.0,e),seed);
        vec2 n = clamp(vec2(h-hx, h-hy)/e, -2.0, 2.0);
        float a = pow(smoothstep(0.02, 0.33, h), 1.15) * smoothstep(0.98, 0.62, length(p));
        a *= 0.55 + 0.45*smoothstep(0.22,0.55,fbm(p*3.0+seed*3.0));
        gl_FragColor = vec4(n*0.25+0.5, fbm(p*4.0+seed*9.0), a); }`,
  });
  const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; scene.add(quad);
  renderer.setRenderTarget(rt); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(null);
  return rt.texture;
}

function layout() {
  const r = rng(2026), f = newFrame(), list = [];
  const put = (s, x, y, size, o = {}) => {
    frameAt(s, f);
    list.push({ s, p: f.pos.clone().addScaledVector(f.right, x).addScaledVector(f.up, y), size, cell: (r() * 4) | 0,
      rot: (r() - 0.5) * 0.9, dry: 0, a: 0.94, lum: 0.85 + r() * 0.3, flip: r() < 0.5 ? -1 : 1, ...o });
  };
  // Ceiling over the ocean, and the storm wall you fly into.
  for (let i = 0; i < 90; i++) put(60 + r() * 330, (r() - 0.5) * 620, 78 + r() * 85, 85 + r() * 95, { a: 0.85 });
  for (let i = 0; i < 130; i++) {
    const a = r() * Math.PI * 2, q = 50 + r() * 190;
    put(300 + r() * 130, Math.cos(a) * q * 1.35, Math.max(-4, Math.sin(a) * q), 60 + r() * 75);
  }
  // The canyon: walls, floor and roof around the channel.
  for (let s = 410; s < 1640; s += 1.6) {
    const a = r() * Math.PI * 2, open = 1 + 0.4 * Math.sin(s * 0.011), q = (60 + Math.pow(r(), 1.6) * 125) * open;
    put(s, Math.cos(a) * q * 1.12, Math.sin(a) * q * 0.84, 54 + r() * 66);
  }
  // Thin veils drifting across the way.
  for (let s = 420; s < 1600; s += 42) put(s, (r() - 0.5) * 60, (r() - 0.5) * 36, 34 + r() * 24, { a: 0.2, lum: 1.15 });
  // The last curtain, then a broken floor of cloud below the Sierra.
  for (let i = 0; i < 85; i++) put(1610 + r() * 90, (r() - 0.5) * 210, (r() - 0.5) * 130, 58 + r() * 52, { a: 0.8, lum: 1.1 });
  for (let i = 0; i < 300; i++) {
    const s = 1690 + r() * 760, side = r() < 0.5 ? -1 : 1, x = side * (Math.pow(r(), 0.8) * 420 + 14);
    put(s, x, -92 - r() * 42 + Math.abs(x) * 0.06, 52 + r() * 74, { lum: 1.12, a: 0.9 });
  }
  for (let i = 0; i < 44; i++) put(1760 + r() * 500, (r() < 0.5 ? -1 : 1) * (150 + r() * 260), 120 + r() * 90, 80 + r() * 90, { a: 0.75 });
  // Warm, dry pockets to steer around.
  for (const [s, x, y] of [[520, -9, 1], [690, 10, -3], [850, -2, 5], [1010, 12, 3], [1120, -12, -2], [1270, 3, -4], [1400, -10, 4], [1510, 11, 0]]) {
    dryPockets.push({ s, x, y, r: 8.5 });
    for (let i = 0; i < 7; i++) put(s + (r() - 0.5) * 12, x + (r() - 0.5) * 9, y + (r() - 0.5) * 8, 12 + r() * 9, { dry: 1, a: 0.42 });
  }
  return list;
}

export class Clouds extends THREE.Group {
  constructor(tex, list = layout(), order = (c) => -c.p.z) {   // order: distance along the flight
    super();
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { ...shared, uTex: { value: tex }, uView: (this.view = { value: VIEW }) },
      vertexShader: SKY_GLSL + `uniform float uView; varying vec4 vFog; varying vec2 vT; varying vec3 vL; attribute vec4 iPos; attribute vec4 iA; attribute vec3 iB; varying vec2 vUv, vQ; varying vec3 vW, vR, vU; varying vec4 vA; varying float vFade; varying vec3 vG;
        void main(){ vA = vec4(iA.z, iA.w, iB.x, iB.y); float c = cos(iA.y + 0.03*sin(uTime*0.4+iPos.x)), s = sin(iA.y);
          vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          vG = vec3(position.xy*vec2(1.0,0.86)*iPos.w + iPos.zy*3.1, distance(iPos.xyz, cameraPosition)); vR = right*c + up*s; vU = up*c - right*s; vQ = position.xy;
          vec3 w = iPos.xyz + (vR*position.x + vU*position.y*0.86) * iPos.w * (1.0 + 0.03*sin(uTime*0.5 + iPos.z));
          float d = distance(iPos.xyz, cameraPosition);
          vFade = mix(smoothstep(16.0, 58.0, d), smoothstep(9.0, 30.0, d), iA.z) * smoothstep(uView, uView - 90.0, d);
          // Fog, lightning and stroke direction barely change across one puff, so work them out per corner
          vec3 e = w - cameraPosition; float ed = length(e); vFog = vec4(skyColor(e/ed), 1.0 - exp(-pow(ed*uFog*(1.0 - 0.6*iA.z), 1.35)));
          vT = vec2(fract(iPos.x*0.013 + iPos.y*0.017), uFlash*exp(-distance(w, uFlashPos)*0.011)); vL = normalize(uFlashPos - w);
          vec2 cell = vec2(mod(iA.x,2.0), floor(iA.x*0.5)); vUv = (cell + clamp(vec2(position.x*iB.z, position.y)*0.5+0.5, 0.004, 0.996)) * 0.5; vR *= iB.z;
          vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w,1.0); }`,
      glslVersion: THREE.GLSL3, fragmentShader: TWO_OUT + SKY_GLSL + `uniform sampler2D uTex, uDepth; uniform vec2 uMistPx, uNearFar; varying vec4 vFog; varying vec2 vT; varying vec3 vL, vG; varying vec2 vUv, vQ; varying vec3 vW, vR, vU; varying vec4 vA; varying float vFade;
        void main(){ vec4 t = texture2D(uTex, vUv); float a = t.a * vA.z * vFade; if(a < 0.01) discard;
          float z = texture2D(uDepth, gl_FragCoord.xy*uMistPx).r, solid = uNearFar.x*uNearFar.y/(uNearFar.y - z*(uNearFar.y - uNearFar.x)), here = 1.0/gl_FragCoord.w; a *= smoothstep(0.0, 9.0, solid - here); if(a < 0.01) discard;
          vec2 g = (t.xy-0.5)*4.0; vec3 back = normalize(cross(vR, vU)); vec3 view = normalize(cameraPosition - vW); back *= sign(dot(back, view));
          vec3 n = normalize(vR*g.x*0.85 + vU*g.y*0.85 + back*0.8);
          float lit = smoothstep(0.0, 0.92, dot(n, normalize(SUN)) + (t.z-0.5)*0.5);
          float under = smoothstep(-0.9, 0.7, vQ.y);
          vec3 shade = uShade * mix(0.62, 1.15, under), c = mix(shade, uLight * vA.y, lit*lit*0.94);
          c = mix(c, mix(vec3(0.34,0.15,0.07), vec3(0.95,0.55,0.24), lit), vA.x*0.85);
          c += vec3(0.62,0.74,1.0) * vT.y * (0.55 + 1.1*max(dot(n, vL), 0.0));
          gl_FragColor = vec4(mix(c, vFog.rgb, vFog.a), a); oGrain = vec4(grainFine(vG.xy, vG.z), vT.x, 0.0, a); }`,
    });
    const groups = new Map();
    for (const c of list) { const k = Math.floor(order(c) / CHUNK); (groups.get(k) || groups.set(k, []).get(k)).push(c); }
    const quad = new THREE.RingGeometry(0.0, 1.0, 9, 3);   // rounder than a card, so less empty area to draw
    for (const [k, items] of groups) {
      items.sort((a, b) => order(b) - order(a));
      const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
      const P = [], A = [], B = [];
      for (const c of items) { P.push(c.p.x, c.p.y, c.p.z, c.size * 0.72); A.push(c.cell, c.rot, c.dry, c.lum); B.push(c.a, 0, c.flip); }
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(P), 4));
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
      g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 3));
      g.instanceCount = items.length;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(1); m.renderOrder = -k; m.userData.s = k * CHUNK;
      this.add(m);
    }
  }
  update(camS) {   // stop drawing where the fog has already swallowed everything
    const v = (this.view.value = Math.min(VIEW, Math.max(330, 2.25 / shared.uFog.value)));
    for (const m of this.children) m.visible = m.userData.s + CHUNK > camS - 5 && m.userData.s < camS + v;
  }
}
