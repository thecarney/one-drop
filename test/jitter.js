// How much the stroke layer changes from one frame to the next, apart from the scene. 1 = steady, 0 = unrelated.
const { open } = require('./shot.js');
(async () => { const { p, close } = await open({ viewport: { width: 480, height: 300 } }); const at = +process.argv[2];
  const r = await p.evaluate((at) => { const S = storm; S.setTier(4); if (at > 0) { S.begin(); S.state.s = at; S.state.speed = 28; } else for (let i = 0; i < 40; i++) S.step(0.05);
    for (let i = 0; i < 3; i++) S.step(0.016); S.state.fade = 0; const gl = document.getElementById('view').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const grab = (s, d) => { S.setBrush(s, d); S.draw(); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const layer = (s, d) => { const a = grab(s, d), b = grab(0, d), o = new Float32Array(W * H); for (let i = 0; i < o.length; i++) o[i] = a[i * 4 + 1] - b[i * 4 + 1]; return o; };
    const corr = (a, b) => { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return ab / Math.sqrt(aa * bb); }, rms = (a) => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length);
    const out = {}, prev = {}; for (let f = 0; f < 12; f++) { S.step(1 / 60); S.state.fade = 0; for (const [n, s, d] of [['first', 1, 1], ['now', 0.7, 0]]) { const L = layer(s, d); (out[n] ||= { c: [], rms: rms(L) }); if (prev[n]) out[n].c.push(+corr(prev[n], L).toFixed(2)); prev[n] = L; } } return out; }, at);
  for (const n in r) console.log('s=' + at, n, 'strength', r[n].rms.toFixed(1), 'worst', Math.min(...r[n].c), 'all', r[n].c.join(' ')); await close(); })().catch((e) => { console.log('ERR', e.message.slice(0, 600)); process.exit(1); });
