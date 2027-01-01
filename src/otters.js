// Two river otters with minds of their own. Each picks what to do next, looks where it is going, and swims there by kicking:
// its body bends because it turns, not the other way round. Places are x and y across the river, and z ahead of you.
import { V, TAU, R, depth, bend, rocks } from './banks.js';
import { clamp, lerp, smooth } from './path.js';
const LONG = 20, near = (v, to, k) => v + (to - v) * Math.min(1, k), rnd = (a, b) => a + Math.random() * (b - a);
const T = V(), D = V(), H = V(), G = V();
export class Otters {
  constructor(river) { this.r = river; this.all = [0, 1].map((i) => ({ i, p: V(), h: V(), side: i ? 1 : -1 })); this.on = false; }
  arrive() { this.on = true; for (const o of this.all) Object.assign(o, { yaw: Math.PI + o.side * 0.25, pitch: 0, dy: 0, dp: 0, v: 9, roll: 0, spin: 0, kick: o.i * 2, power: 0.6, ky: 0, kp: 0, ky2: 0, kp2: 0, look: 0, lift: 0, paws: 0, feet: 0, stroke: 0, twist: 0, beat: 0, wet: 0, mood: 'come', left: 6, home: V(), breath: 5 + o.i * 4 }), o.p.set(this.r.x + o.side * 13, -5 - 2 * o.i, 74 + 12 * o.i); }
  pick(o) {   // what now?
    const pal = this.all[1 - o.i]; o.breath -= 1; let m;
    if (o.breath <= 0) m = 'air'; else if (o.mood === 'come' || (o.mood !== 'look' && Math.random() < 0.38)) m = 'look'; else if (pal.mood !== 'air' && pal.mood !== 'chase' && pal.mood !== 'roll' && Math.random() < 0.5) m = 'chase'; else m = Math.random() < 0.45 ? 'roll' : 'roam';
    o.mood = m; o.left = { air: 7, look: rnd(3.2, 4.6), chase: rnd(4, 6), roll: 2.3, roam: rnd(1.6, 2.8) }[m]; o.breath = m === 'air' ? rnd(3, 5) : o.breath; o.wet = 0; o.spun = 0; o.way = Math.random() < 0.5 ? 1 : -1;
    if (m === 'look') o.side = Math.sign(o.p.x - this.r.x) || o.side; if (m === 'chase') { pal.mood = 'flee'; pal.left = o.left; pal.beat = 0; this.spot(pal); } if (m === 'roam' || m === 'roll') this.spot(o);
  }
  spot(o) { o.home.set(rnd(-13, 13), rnd(-13, -2.5), rnd(11, 30)); if (Math.abs(o.home.x) < 5) o.home.x = 6 * (Math.sign(o.home.x) || 1); }
  step(dt, s, t, herd) {
    const r = this.r, here = s > R.rapid - 70 && s < R.deep + 60; if (!here || dt > 0.2) { if (!here) this.on = false; return; } if (!this.on) this.arrive();
    const go = smooth(R.deep - 90, R.deep + 10, s), under = Math.min(r.y, -1.5);
    for (const o of this.all) {
      const pal = this.all[1 - o.i]; o.left -= dt; if (o.left <= 0) this.pick(o);
      // Where to
      let push = 0.75; if (o.mood === 'come') { T.set(r.x + o.side * 8, under + 1, 15); push = 1; if (o.p.z < 24) o.left = 0; }
      else if (o.mood === 'look') { T.set(r.x + o.side * (6.8 + 0.8 * Math.sin(t * 0.9)), under + 1.6 + 1.2 * Math.sin(t * 0.7 + o.i), 13 + o.i * 2 + 12); push = clamp(0.42 + (13 + o.i * 2 - o.p.z) * 0.06, 0.05, 1); T.x += (T.x - o.p.x) * 1.2; }
      else if (o.mood === 'chase') { T.copy(pal.p).addScaledVector(pal.h, -LONG * 0.45); push = 1.15; if (o.p.distanceTo(T) < 5 && o.left > 1) { const l = o.left; o.mood = 'flee'; pal.mood = 'chase'; pal.left = l; o.beat = 0; this.spot(o); r.puff(this.world(pal.p, s, G), 8, 4, 3, false, 0.3); } }   // got you: now you chase me
      else if (o.mood === 'flee') { T.copy(o.home).setX(o.home.x + r.x * 0.6); push = 1.05; if (o.p.distanceTo(T) < 8) this.spot(o); if (pal.mood !== 'chase') o.left = 0; }
      else if (o.mood === 'air') { if (!o.wet) { T.copy(o.p).addScaledVector(H.set(Math.sin(o.yaw) * 0.3, 0, 1), 9); T.y = 2.5; push = 1; if (o.p.y > -1.5) { o.wet = 0.01; const w = this.world(o.p, s, G); w.y = 0.3; r.puff(w, 14, 5, 5, true, 0.4); } } else { o.wet += dt; T.copy(o.p); T.z += 10; T.y = o.wet < 1.5 ? -0.9 : -14; push = o.wet < 1.5 ? 0.4 : 1.1; if (o.wet > 2.9) o.left = 0; } }
      else { T.copy(o.home).setX(o.home.x + r.x * 0.6); if (o.p.distanceTo(T) < 7) this.spot(o); }
      if (go > 0) { T.lerp(D.set(o.side * 10, -6, 120), go); push = lerp(push, 2.2, go); }
      // Keep clear of you, the other otter, the stones, the bed and the surface
      D.subVectors(T, o.p).normalize(); const clear = (x, y, z, rad, k) => { H.set(o.p.x - x, o.p.y - y, (o.p.z - z) * 0.6); const q = H.length(); if (q < rad) D.addScaledVector(H, (k * (1 - q / rad)) / (q || 1)); };
      clear(r.x, r.y, 0, 11, 3.2); if (o.mood !== 'chase') clear(pal.p.x, pal.p.y, pal.p.z, 8, 1.6); for (const k of rocks) if (Math.abs(k.s - s - o.p.z) < 26) clear(k.u, k.y, k.s - s, k.r + 8, 3);
      const floor = -depth(s + o.p.z) + 4.5; if (o.p.y < floor + 3) D.y += (floor + 3 - o.p.y) * 0.5; if (o.mood !== 'air' && o.p.y > -3) D.y -= (o.p.y + 3) * 0.6; if (o.p.z < 9) D.z += (9 - o.p.z) * 0.25; D.normalize();
      // Turn toward it, no faster than an otter can
      const yaw = Math.atan2(D.x, D.z), dy = Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)), dp = Math.asin(clamp(D.y, -1, 1)) - o.pitch; o.dy = near(o.dy, clamp(dy * 3.2, -2.7, 2.7), dt * 6); o.dp = near(o.dp, clamp(dp * 3.4, -2.3, 2.3), dt * 6); o.yaw += o.dy * dt; o.pitch = clamp(o.pitch + o.dp * dt, -1.25, 1.1);
      o.h.set(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(o.yaw) * Math.cos(o.pitch));
      // Three or four strong kicks, then a glide
      o.beat += dt; const lazy = push < 0.6, on = lazy ? 0.35 : (o.beat % 2.1) < (push > 1 ? 1.75 : 1.25) ? 1 : 0; o.power = near(o.power, on * Math.min(1.25, push), dt * (on ? 7 : 3)); o.kick += dt * (1.6 + 10.5 * o.power); o.v = near(o.v, 4 + 15 * push * (0.55 + 0.45 * o.power), dt * 2.2);
      o.p.addScaledVector(o.h, o.v * dt); o.p.z -= 9.5 * dt; o.p.y = clamp(o.p.y, floor, 0.4);
      // A turn runs down the spine from the shoulders to the tail
      o.ky = near(o.ky, clamp(o.dy * 0.62, -1.5, 1.5), dt * 9); o.ky2 = near(o.ky2, o.ky * 1.15, dt * 3.6); o.kp = near(o.kp, clamp(o.dp * 0.68, -1.4, 1.4), dt * 9); o.kp2 = near(o.kp2, o.kp * 1.15, dt * 3.6);
      if (o.mood === 'roll' && o.spun < TAU) { const d = Math.min(TAU - o.spun, dt * 5.2 * smooth(0, 0.35, 2.3 - o.left + 0.05)); o.spun += d; o.spin = o.spun * o.way; } else if (o.spun >= TAU || o.mood !== 'roll') { if (o.spun >= TAU) { o.spin = 0; o.spun = 0; if (o.mood === 'roll') { o.mood = 'roam'; o.left = 1.2; } } else o.spin = near(o.spin, 0, dt * 4); }
      const bank = clamp(-o.dy * 0.42, -0.95, 0.95) + (o.mood === 'look' ? -o.side * 0.28 : 0), was = o.roll; o.roll = near(o.roll, bank, dt * 4); o.twist = near(o.twist, clamp((o.roll - was) / Math.max(dt, 0.001) * -0.35 + (o.mood === 'roll' ? -0.9 * o.way : 0), -1.1, 1.1), dt * 6);
      // The head goes first: toward you when curious, toward the other in a chase, into the turn otherwise
      let hy = clamp(dy * 0.8, -0.9, 0.9), hp = clamp(dp * 0.7, -0.6, 0.7); const eye = o.mood === 'look' || o.mood === 'come' ? G.set(r.x, r.y, 0) : o.mood === 'chase' ? G.copy(pal.p) : o.mood === 'flee' && Math.sin(t * 2.1 + o.i) > 0.45 ? G.copy(pal.p) : null;
      if (eye) { eye.sub(o.p); const a = Math.atan2(eye.x, eye.z) - o.yaw, e = Math.atan2(eye.y, Math.hypot(eye.x, eye.z)) - o.pitch; hy = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.25, 1.25) * (o.mood === 'look' ? 0.94 + 0.06 * Math.sin(t * 3) : 1); hp = clamp(e, -0.6, 0.7); } if (o.mood === 'air' && o.wet && o.wet < 1.5) { hp = 0.55; hy = 0.7 * Math.sin(o.wet * 4); }
      o.look = near(o.look, hy, dt * 5); o.lift = near(o.lift, hp, dt * 5);
      // Front paws reach out to steer or to touch, and tuck away at speed; the hind feet do the kicking
      const reach = o.mood === 'look' ? 0.75 : o.mood === 'air' && o.wet && o.wet < 1.5 ? 0.6 : clamp(Math.abs(o.dy) * 0.24, 0, 0.6); o.paws = near(o.paws, reach, dt * 5); o.stroke = near(o.stroke, o.mood === 'look' || (o.mood === 'air' && o.wet) ? 0.55 : 0.15 + 0.2 * (1 - Math.min(1, o.power)), dt * 4); o.feet = -0.05 + (0.15 + 0.55 * Math.min(1, o.power)) * Math.sin(o.kick + 0.6);
      const i = herd.count, w = this.world(o.p, s, G), slope = (bend(s + o.p.z + 3) - bend(s + o.p.z - 3)) / 6; H.set(o.h.x + slope * o.h.z, o.h.y, -o.h.z).normalize(); herd.put(w, H, LONG, o.kick, 0.12 + 0.62 * o.power, o.ky, o.kp, o.roll + o.spin); herd.pose(i, [o.look, o.lift, o.paws, o.feet], [o.ky2, o.kp2, o.twist, o.stroke]);
      if (Math.random() < dt * (3 + 22 * o.power) && o.p.y < -1.5) { T.copy(w).addScaledVector(H, -LONG * 0.2); r.puff(T, 1, 2, 4, false, 0.32); }
    }
  }
  world(p, s, out) { return out.set(p.x + bend(s + p.z), p.y, -(s + p.z)); }
}
