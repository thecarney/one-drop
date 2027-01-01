// the two otters on their own, 40 runs of the rapids: no jumps, no bad numbers, and a good mix of things to do
globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
const { Otters } = await import('../src/otters.js'); const { R, depth } = await import('../src/banks.js');
const moods = {}, n = { frames: 0, bad: 0, jump: 0, turn: 0, front: 0, touch: 0, deep: 0, together: 0, far: 0 }; let kinds = 0;
for (let k = 0; k < 40; k++) { const r = { x: 0, y: -8, puff() {} }, o = new Otters(r), herd = { count: 0, put() { this.count++; }, pose(i, a, b) { if (![...a, ...b].every(Number.isFinite)) n.bad++; } }; let s = R.rapid - 75, t = k, old = null; const seen = new Set();
  while (s < R.deep + 50) { const dt = 1 / 60; t += dt; s += 17 * dt; r.x = 6 * Math.sin(t * 0.5 + k); r.y = -8 + 4 * Math.sin(t * 0.4 + k); herd.count = 0; o.step(dt, s, t, herd); if (!o.on) continue;
    for (const a of o.all) { n.frames++; moods[a.mood] = (moods[a.mood] || 0) + 1; seen.add(a.mood); if (![a.p.x, a.p.y, a.p.z, a.roll, a.ky, a.kp].every(Number.isFinite)) n.bad++; const q = Math.hypot(a.p.x - r.x, a.p.y - r.y, a.p.z); if (a.p.z > 4 && a.p.z < 40) n.front++; if (q < 4.5) n.touch++; if (a.p.y < -depth(s + a.p.z) + 3) n.deep++; if (Math.abs(a.p.x) > 26) n.far++; }
    if (o.all[0].p.distanceTo(o.all[1].p) < 4) n.together++;
    if (old) o.all.forEach((a, i) => { if (Math.hypot(a.p.x - old[i][0], a.p.y - old[i][1], a.p.z - old[i][2]) > 1) n.jump++; if (Math.abs(a.roll + a.spin - old[i][3]) > 0.3 && Math.abs(Math.abs(a.roll + a.spin - old[i][3]) - 6.283) > 0.3) n.turn++; }); old = o.all.map((a) => [a.p.x, a.p.y, a.p.z, a.roll + a.spin]); } kinds += seen.size; }
for (const k in moods) moods[k] = +(moods[k] / n.frames).toFixed(3); console.log(n, moods, 'kinds per ride', kinds / 40);
