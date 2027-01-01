// Turns the 3D frame into brushwork: find the flow of each area, paint patches along it
// (anisotropic Kuwahara filter, after Kyprianidis 2010), then lay bristles and canvas on top.
import * as THREE from '../vendor/three.module.min.js';
import { shared, makeGrain, TWO_OUT } from './path.js';

export const SOFT = 1, MIST = 0.5;   // camera layer for clouds and lightning, and their size compared with the rest

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export const TIERS = [
  { name: 'highest', scene: 1080, out: 2048, radius: 6 },
  { name: 'high', scene: 900, out: 1720, radius: 6 },
  { name: 'medium', scene: 760, out: 1440, radius: 5 },
  { name: 'low', scene: 620, out: 1180, radius: 4 },
  { name: 'lowest', scene: 460, out: 860, radius: 3 },
];

export class Painter {
  constructor(renderer) {
    this.keep = new THREE.Color(); this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const rt = (type, depth) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.raw = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.raw.textures[1].type = THREE.UnsignedByteType;
    // Clouds are soft and pile up many layers deep, so they are drawn at a fraction of the size and laid over the solid world
    this.raw.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); shared.uDepth.value = this.raw.depthTexture;
    this.mist = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.mist.textures[1].type = THREE.UnsignedByteType;
    this.lay = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: TWO_OUT + `varying vec2 vUv; uniform sampler2D c, g; void main(){ oColor = texture2D(c, vUv); if(oColor.a < 0.004 && dot(oColor.rgb, vec3(1.0)) < 0.002) discard; oGrain = texture2D(g, vUv); }`,
      uniforms: { c: { value: this.mist.textures[0] }, g: { value: this.mist.textures[1] } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    shared.uGrain.value = makeGrain(); this.tc = rt(THREE.HalfFloatType, false); this.tb2 = rt(THREE.HalfFloatType, false); this.graded = rt(THREE.UnsignedByteType, false);
    this.ta = rt(THREE.HalfFloatType, false); this.tb = rt(THREE.HalfFloatType, false); this.painted = rt(THREE.UnsignedByteType, false);
    const mat = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) });
    const V2 = () => new THREE.Vector2();
    this.grade = mat(`varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c = max(texture2D(t,vUv).rgb, 0.0) * 1.18;
      c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14); c = pow(clamp(c,0.0,1.0), vec3(1.0/2.2)); float l = dot(c, vec3(0.3,0.59,0.11));
      gl_FragColor = vec4(clamp(mix(vec3(l), c, 1.16),0.0,1.0), 1.0); }`, { t: this.raw.textures[0] });
    this.tensor = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 s(float x,float y){ return texture2D(t, vUv+vec2(x,y)*px).rgb; }
      void main(){ vec3 gx = (s(1.,-1.)+2.*s(1.,0.)+s(1.,1.)-s(-1.,-1.)-2.*s(-1.,0.)-s(-1.,1.))*0.25, gy = (s(-1.,1.)+2.*s(0.,1.)+s(1.,1.)-s(-1.,-1.)-2.*s(0.,-1.)-s(1.,-1.))*0.25;
      gl_FragColor = vec4(dot(gx,gx), dot(gy,gy), dot(gx,gy), 1.0); }`, { t: this.graded.texture, px: V2() });
    this.blur = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = vec4(0.0); float w = 0.0;
      for(int i=-5;i<=5;i++){ float k = exp(-float(i*i)/12.0); c += texture2D(t, vUv + d*float(i))*k; w += k; } gl_FragColor = c/w; }`, { t: null, d: V2() });
    this.settle = mat(`varying vec2 vUv; uniform sampler2D t, old; uniform float keep; void main(){ gl_FragColor = mix(texture2D(t,vUv), texture2D(old,vUv), keep); }`, { t: this.tb.texture, old: null, keep: 0 });
    // Eight overlapping wedges around each pixel; the calmest ones win. Written out flat because tablet chips are slow with arrays.
    const each = (f) => [...'01234567'].map(f).join(' '), W = ['a.x', 'b.x', 'a.y', 'b.y', 'a.z', 'b.z', 'a.w', 'b.w'];
    this.kuwahara = mat(`varying vec2 vUv; uniform sampler2D t, tt; uniform vec2 px; uniform float radius;
      void main(){ vec3 g = texture2D(tt, vUv).xyz; float disc = sqrt(max((g.x-g.y)*(g.x-g.y) + 4.0*g.z*g.z, 0.0));
        float l1 = 0.5*(g.x+g.y+disc), l2 = 0.5*(g.x+g.y-disc); vec2 v = vec2(l1-g.x, -g.z); vec2 dir = length(v) > 1e-6 ? normalize(v) : vec2(0.0,1.0);
        float A = (l1+l2) > 1e-6 ? (l1-l2)/(l1+l2) : 0.0; float a0 = radius*clamp(1.0+A, 0.1, 2.0), b0 = radius*clamp(1.0/(1.0+A), 0.1, 2.0);
        float c = dir.x, s = dir.y; mat2 SR = mat2(0.5/a0,0.0,0.0,0.5/b0) * mat2(c,-s,s,c);
        int mx = int(sqrt(a0*a0*c*c + b0*b0*s*s)), my = int(sqrt(a0*a0*s*s + b0*b0*c*c));
        float zeta = 2.0/radius, zc = 0.58, eta = (zeta + cos(zc)) / (sin(zc)*sin(zc));
        ${each((k) => `vec4 m${k} = vec4(0.0);`)} vec4 qa = vec4(0.0), qb = vec4(0.0);
        for(int y=-my-(my&1);y<=my;y+=2) for(int x=-mx-(mx&1);x<=mx;x+=2){ vec2 at = vec2(float(x),float(y)) + 0.5; vec2 p = SR*at; float d = dot(p,p); if(d > 0.25) continue;   // each sample sits between four pixels and averages them
          vec4 col = vec4(texture2D(t, vUv + at*px).rgb, 1.0);
          vec2 r = 0.70710678*vec2(p.x-p.y, p.x+p.y), e = zeta - eta*p*p, f = zeta - eta*r*r;
          vec4 a = max(vec4(p.y+e.x, -p.x+e.y, -p.y+e.x, p.x+e.y), 0.0), b = max(vec4(r.y+f.x, -r.x+f.y, -r.y+f.x, r.x+f.y), 0.0); a *= a; b *= b;
          float gs = exp(-3.125*d) / max(dot(a,vec4(1.0)) + dot(b,vec4(1.0)), 1e-5); a *= gs; b *= gs;
          float e2 = dot(col.rgb, col.rgb); qa += a*e2; qb += b*e2; ${each((k) => `m${k} += col*${W[k]};`)} }
        vec4 o = vec4(0.0); float n, va, w; vec3 mu;
        ${each((k) => `n = max(m${k}.w, 1e-5); mu = m${k}.rgb/n; va = 8000.0*abs(q${W[k]}/n - dot(mu,mu)); va *= va; w = max(1.0/(1.0 + va*va), 1e-12)*step(1e-4, m${k}.w); o += vec4(mu*w, w);`)}
        gl_FragColor = vec4(o.w > 0.0 ? o.rgb/o.w : texture2D(t, vUv).rgb, 1.0); }`, { t: this.graded.texture, tt: this.ta.texture, px: V2(), radius: 5 });
    this.finish = mat(`varying vec2 vUv; uniform sampler2D t, tt, grain, uGrain; uniform vec2 res, texel; uniform float frame, fade, strength, drift; uniform vec3 fadeColor;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 g = texture2D(tt, vUv).xyz; float disc = sqrt(max((g.x-g.y)*(g.x-g.y)+4.0*g.z*g.z,0.0)); float l1 = 0.5*(g.x+g.y+disc);
        vec2 v = vec2(l1-g.x,-g.z); float edge = smoothstep(0.0, 0.0012, disc); float an = mix(texture2D(grain, vUv).g, noise(vUv*vec2(3.2,2.2)), drift)*5.0 - 1.6; vec2 rest = vec2(cos(an), sin(an)); vec2 dir = normalize(mix(rest, length(v)>1e-6 ? normalize(v)*sign(v.x+1e-5) : vec2(1.0,0.0), edge) + 1e-4);
        vec2 p = vUv*res*(1080.0/res.y); float b = 0.0, wb = 0.0;                 // bristles run along the flow
        for(int i=-4;i<=4;i++){ float k = 1.0 - abs(float(i))/5.0; b += texture2D(grain, vUv + dir*float(i)*4.0*(res.y/1080.0)/res).r*k; wb += k; }
        b /= wb; if(drift > 0.0){ float m = 0.0, wm = 0.0; int hop = drift > 0.5 ? 1 : 2; for(int i=-4;i<=4;i+=hop){ float k = 1.0 - abs(float(i))/5.0; m += texture2D(uGrain, ((p + dir*float(i)*4.0)*0.42 + frame*7.3)/64.0).r*k; wm += k; } b = mix(b, m/wm, drift); }
        b = (b - 0.5)*strength; vec2 off = vec2(-dir.y,dir.x)*b*texel*7.0;
        vec3 c = texture2D(t, vUv + off).rgb; float l = dot(c, vec3(0.3,0.59,0.11));
        c *= 1.0 + b*mix(0.26, 0.42, edge)*(1.0 - 0.45*l);
        float weave = (sin(p.x*2.1)*sin(p.y*2.1))*0.5 + (hash(floor(p*0.9))-0.5); c += weave*0.010;
        vec2 e = (vUv-0.5)*vec2(1.0,0.9); c *= 1.0 - 0.75*dot(e,e);
        c = mix(c, fadeColor, fade); gl_FragColor = vec4(c, 1.0); }`,
      { uGrain: shared.uGrain.value, t: this.painted.texture, tt: this.ta.texture, res: V2(), texel: V2(), grain: this.raw.textures[1], strength: 0.7, drift: 0, frame: 0, fade: 1, fadeColor: new THREE.Color(0.05, 0.07, 0.12) });
  }
  resize(w, h, tier) {
    const T = TIERS[tier], out = Math.min(T.out, h * Math.min(window.devicePixelRatio || 1, 2));
    this.r.setPixelRatio(1); this.r.setSize(Math.round((out * w) / h), Math.round(out), false);
    const sh = Math.round(Math.min(T.scene, out)), sw = Math.round((sh * w) / h), hw = sw >> 1, hh = sh >> 1;
    const cw = Math.round(sw * MIST), ch = Math.round(sh * MIST); this.mist.setSize(cw, ch); shared.uMistPx.value.set(1 / cw, 1 / ch); this.raw.setSize(sw, sh); this.graded.setSize(sw, sh); this.painted.setSize(sw, sh); this.ta.setSize(hw, hh); this.tb.setSize(hw, hh); this.tc.setSize(hw, hh); this.tb2.setSize(hw, hh); this.fresh = true; this.sceneH = sh;
    this.tensor.uniforms.px.value.set(1 / sw, 1 / sh); this.kuwahara.uniforms.px.value.set(1 / sw, 1 / sh); this.finish.uniforms.texel.value.set(1 / sw, 1 / sh);
    this.half = [1 / hw, 1 / hh]; this.kuwahara.uniforms.radius.value = T.radius; this.finish.uniforms.res.value.set(w, h);
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  compile() { for (const m of [this.lay, this.grade, this.tensor, this.blur, this.settle, this.kuwahara, this.finish]) { this.quad.material = m; this.r.setRenderTarget(m === this.finish ? null : m === this.lay ? this.raw : this.ta); this.r.compile(this.scene, this.cam); } this.r.setRenderTarget(null); }
  render(scene, camera, overlay, time) {
    shared.uGrainPx.value = (2 * Math.tan((camera.fov * Math.PI) / 360) * 2.0) / this.sceneH;
    const r = this.r; r.autoClear = true; r.setRenderTarget(this.raw); camera.layers.set(0); this.stage = 'solid'; r.render(scene, camera);
    shared.uNearFar.value.set(camera.near, camera.far); r.getClearColor(this.keep); const ka = r.getClearAlpha(); r.setClearColor(0x000000, 0); r.setRenderTarget(this.mist); camera.layers.set(SOFT); this.stage = 'clouds'; r.render(scene, camera); camera.layers.set(0); r.setClearColor(this.keep, ka);
    r.autoClear = false; this.pass(this.lay, this.raw); r.autoClear = true;
    this.pass(this.grade, this.graded); this.pass(this.tensor, this.ta);
    this.blur.uniforms.t.value = this.ta.texture; this.blur.uniforms.d.value.set(this.half[0], 0); this.pass(this.blur, this.tb);
    this.blur.uniforms.t.value = this.tb.texture; this.blur.uniforms.d.value.set(0, this.half[1]); this.pass(this.blur, this.ta);
    // Stroke direction eases from frame to frame instead of twitching
    const s = this.settle.uniforms, old = this.flow || this.tc, next = old === this.tc ? this.tb2 : this.tc;
    s.t.value = this.ta.texture; s.old.value = old.texture; s.keep.value = this.fresh ? 0 : 0.8 * (1 - this.finish.uniforms.drift.value); this.pass(this.settle, next); this.flow = next; this.fresh = false;
    this.kuwahara.uniforms.tt.value = this.finish.uniforms.tt.value = next.texture;
    this.pass(this.kuwahara, this.painted);
    this.finish.uniforms.frame.value = Math.floor(time * 6) % 16; this.pass(this.finish, null);
    r.autoClear = false; this.stage = 'glow'; r.render(overlay, camera); r.autoClear = true;
  }
}
