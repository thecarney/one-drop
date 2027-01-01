// The bright layer drawn over the painting: you, the wisps you gather, wind, rain and snow. Plus lightning.
import * as THREE from '../vendor/three.module.min.js';
import { shared, rng, clamp, lerp, smooth, frameAt, newFrame, TWO_OUT, currentX, currentY, currentOn, LENGTH, FORK_START } from './path.js';

const GLOW = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };

// A pool of soft camera-facing sprites. shape 0 = glow, 1 = snow crystal, 2 = raindrop, 3 = vapor, 4 = round drop
export class Sprites extends THREE.Mesh {
  constructor(max) {
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    g.setAttribute('iP', at(4)); g.setAttribute('iC', at(4)); g.setAttribute('iS', at(2)); g.instanceCount = 0;
    super(g, new THREE.ShaderMaterial({ ...GLOW,
      vertexShader: `attribute vec4 iP, iC; attribute vec2 iS; varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ vQ = position.xy; vC = iC; vS = iS.x;
        float c = cos(iS.y), s = sin(iS.y); vec4 m = viewMatrix*vec4(iP.xyz,1.0); m.xy += mat2(c,s,-s,c)*position.xy*iP.w; gl_Position = projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vS; void main(){ float r = length(vQ), a;
        if(vS < 0.5) a = exp(-r*r*22.0) + 0.38*exp(-r*r*5.0)*smoothstep(1.0,0.5,r);
        else if(vS < 1.5){ float an = atan(vQ.y,vQ.x), k = 1.0472; an = abs(mod(an+k*0.5,k)-k*0.5); vec2 p = r*vec2(cos(an),sin(an));
          float arm = smoothstep(0.045,0.012,p.y)*smoothstep(0.86,0.80,p.x), br = 0.0;
          for(int i=0;i<3;i++){ float x0 = 0.26+0.19*float(i); vec2 d = p-vec2(x0,0.0); float al = dot(d,vec2(0.5,0.866)), ac = abs(dot(d,vec2(-0.866,0.5))); br = max(br, smoothstep(0.034,0.010,ac)*step(0.0,al)*smoothstep(0.25-0.05*float(i),0.20-0.05*float(i),al)); }
          a = max(arm,br) + 0.5*exp(-r*r*14.0) + 0.22*exp(-r*r*3.5)*smoothstep(1.0,0.6,r); }
        else if(vS < 2.5){ vec2 p = vQ*vec2(1.0,0.8); float w = 0.34*smoothstep(0.85,-0.35,p.y); float d = length(vec2(p.x, p.y < -0.25 ? p.y+0.25 : 0.0)); a = smoothstep(w,w*0.55,d)*step(p.y,0.85) + 0.3*exp(-r*r*5.0)*smoothstep(1.0,0.6,r); }
        else if(vS > 3.5){ vec2 q = vQ/0.6; float d = length(q); a = smoothstep(1.0,0.9,d)*(0.18 + 0.75*smoothstep(0.45,0.95,d)) + smoothstep(0.32,0.1,length(q-vec2(-0.35,0.4))) + 0.12*exp(-r*r*4.0)*smoothstep(1.0,0.6,r); }
        else a = exp(-r*r*3.2)*smoothstep(1.0,0.45,r)*0.6;
        gl_FragColor = vec4(vC.rgb*a*vC.a, 1.0); }` }));
    this.max = max; this.n = 0; this.frustumCulled = false; this.g = g;
  }
  begin() { this.n = 0; }
  add(p, size, r, g, b, a, shape = 0, rot = 0) {
    const i = this.n; if (i >= this.max || a < 0.004) return; this.n++;
    const A = this.g.attributes; A.iP.array.set([p.x, p.y, p.z, size], i * 4); A.iC.array.set([r, g, b, a], i * 4); A.iS.array.set([shape, rot], i * 2);
  }
  end() { this.g.instanceCount = this.n; for (const k of ['iP', 'iC', 'iS']) this.g.attributes[k].needsUpdate = true; }
}

// Rain or snow: streaks wrapped in a box that travels with the camera.
export function makeWeather(count) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const r = rng(9), a = new Float32Array(count * 4); for (let i = 0; i < a.length; i++) a[i] = r();
  g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const u = { uTime: shared.uTime, uAmount: { value: 0 }, uSnow: { value: 0 }, uVel: { value: new THREE.Vector3(0, -40, 0) }, uShift: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(0.62, 0.72, 0.86) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 iR; uniform float uTime, uAmount, uSnow; uniform vec3 uVel, uShift; varying vec2 vQ; varying float vA;
      void main(){ vQ = position.xy; vec3 box = vec3(90.0,60.0,100.0); vec3 p = iR.xyz*box + uShift*(0.85+0.3*iR.w); p.xz += uSnow*2.5*vec2(sin(uTime*1.3+iR.w*40.0), cos(uTime*1.1+iR.w*31.0));
        p = mod(p - cameraPosition + box*0.5, box) - box*0.5; vec4 c = viewMatrix*vec4(p + cameraPosition,1.0); vec3 vv = mat3(viewMatrix)*uVel;
        vec2 d = normalize(vv.xy - c.xy/c.z*vv.z + 1e-4); vec2 sd = vec2(-d.y,d.x); float dist = -c.z;
        float len = mix(2.6+2.4*iR.w, 0.22+0.2*iR.w, uSnow), wid = mix(0.055, 0.22+0.2*iR.w, uSnow);
        c.xy += d*position.y*len + sd*position.x*wid; vA = step(iR.w, uAmount)*smoothstep(3.0,9.0,dist)*smoothstep(50.0,22.0,dist); gl_Position = projectionMatrix*c; if(vA < 0.01) gl_Position = vec4(2.0,2.0,2.0,1.0); }`,
    fragmentShader: `uniform float uSnow; uniform vec3 uColor; varying vec2 vQ; varying float vA; void main(){ float s = smoothstep(0.5,0.1,abs(vQ.x))*smoothstep(0.5,0.0,abs(vQ.y)); float f = smoothstep(0.5,0.15,length(vQ)); gl_FragColor = vec4(uColor*mix(s*0.62, f*0.7, uSnow)*vA, 1.0); }` }));
  m.frustumCulled = false; m.userData = u;
  return m;
}

// Long bright threads that show where the fast current runs.
export function makeCurrent() {
  const f = newFrame(), r = rng(33), pos = [], uv = [], idx = [], T = 11, S = 330;
  for (let t = 0; t < T; t++) {
    const ph = (t / T) * Math.PI * 2, rad = 2.2 + r() * 3.2, base = pos.length / 3;
    for (let i = 0; i <= S; i++) {
      const s = 100 + (i / S) * 1640; frameAt(s, f); const a = ph + s * 0.02, w = 0.16;
      const c = f.pos.clone().addScaledVector(f.right, currentX(s) + Math.cos(a) * rad).addScaledVector(f.up, currentY(s) + Math.sin(a) * rad);
      const side = f.right.clone().multiplyScalar(-Math.sin(a)).addScaledVector(f.up, Math.cos(a)).multiplyScalar(w);
      pos.push(c.x + side.x, c.y + side.y, c.z + side.z, c.x - side.x, c.y - side.y, c.z - side.z); uv.push(s, t, s, t + 0.5);
      if (i < S) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uOn: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 p = viewMatrix*vec4(position,1.0); vD = -p.z; gl_Position = projectionMatrix*p; }`,
    fragmentShader: `uniform float uTime, uOn; varying vec2 vUv; varying float vD; void main(){ float lane = floor(vUv.y + 0.001), k = (vUv.y - lane)*4.0 - 1.0; float x = fract(vUv.x/38.0 - uTime*1.0 + lane*0.37); float a = smoothstep(0.35,0.8,x)*smoothstep(1.0,0.84,x)*exp(-k*k*3.5);
      a *= smoothstep(9.0,26.0,vD)*smoothstep(150.0,45.0,vD)*uOn; gl_FragColor = vec4(vec3(0.62,0.80,0.95)*a*0.42, 1.0); }` }));
  m.frustumCulled = false; return m;
}

// Places to gather: strings of wisps, mostly along the current, some leading elsewhere.
export function placeWisps() {
  const r = rng(77), out = []; let s = 95;
  while (s < FORK_START - 30) {
    const n = 5 + ((r() * 4) | 0), on = r() < 0.7 && s > 160, x0 = (r() - 0.5) * 30, y0 = (r() - 0.5) * 16, dx = (r() - 0.5) * 18, dy = (r() - 0.5) * 8;
    for (let i = 0; i < n; i++, s += 7) out.push({ s, x: on ? currentX(s) : clamp(x0 + (dx * i) / n, -18, 18), y: on ? currentY(s) : clamp(y0 + (dy * i) / n, -10, 10), ph: r() * 9, got: false });
    s += 14 + r() * 16;
  }
  for (const side of [1, -1]) for (let i = 0; i < 15; i++) { const q = FORK_START + 20 + i * 24; out.push({ s: q, x: 8 * Math.sin(i * 0.7) * side, y: side * lerp(4, 28, smooth(0, 9, i)), ph: r() * 9, got: false }); }
  return out;
}

export class Lightning extends THREE.Mesh {
  constructor() {
    super(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, glslVersion: THREE.GLSL3, uniforms: { uFlash: shared.uFlash },
      vertexShader: `void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`, fragmentShader: TWO_OUT + `uniform float uFlash; void main(){ gl_FragColor = vec4(vec3(2.6,3.0,3.8)*smoothstep(0.12,0.7,uFlash), 1.0); oGrain = vec4(0.0); }` }));
    this.frustumCulled = false; this.layers.set(1); this.r = rng(4); this.next = 470; this.power = 0; this.gentle = false; this.renderOrder = 50; this.f = newFrame();
  }
  strike(s, camera) {
    const r = this.r, f = frameAt(s + 190 + r() * 110, this.f), side = r() < 0.5 ? -1 : 1;
    const top = f.pos.clone().addScaledVector(f.right, side * (30 + r() * 60)).addScaledVector(f.up, 95 + r() * 30);
    const pos = [], right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const bolt = (a, len, w, depth) => { const p = a.clone(), steps = 16; let dx = 0;
      for (let i = 0; i < steps; i++) { const q = p.clone(); dx = dx * 0.5 + (r() - 0.5) * 17; q.y -= len / steps; q.addScaledVector(right, dx); const w0 = w * (1 - (i / steps) * 0.7), w1 = w * (1 - ((i + 1) / steps) * 0.7);
        const A = p.clone().addScaledVector(right, w0), B = p.clone().addScaledVector(right, -w0), C = q.clone().addScaledVector(right, w1), D = q.clone().addScaledVector(right, -w1);
        for (const v of [A, B, C, B, D, C]) pos.push(v.x, v.y, v.z); if (depth && r() < 0.3) bolt(q, len * 0.38, w * 0.5, 0); p.copy(q); } };
    bolt(top, 170, 1.0, 1);
    this.geometry.dispose(); this.geometry = new THREE.BufferGeometry(); this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shared.uFlashPos.value.copy(top); shared.uFlashPos.value.y -= 45; this.power = this.gentle ? 0.35 : 1;
  }
  update(s, dt, camera, onStrike) {   // one slow swell per strike, never a strobe
    if (s > this.next && s < 1580) { this.strike(s, camera); this.next = s + 95 + this.r() * 120; onStrike(); }
    this.power *= Math.exp(-dt * 2.6);
    shared.uFlash.value += (this.power - shared.uFlash.value) * Math.min(1, dt * 14);
    this.visible = !this.gentle && shared.uFlash.value > 0.12;
  }
  reset() { this.next = 470; this.power = 0; shared.uFlash.value = 0; }
}
