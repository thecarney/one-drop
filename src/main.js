// Odyssey of water: storm sample. You are a wisp of vapor riding an atmospheric river to the Sierra.
import * as THREE from '../vendor/three.module.min.js';
import { EYE_AT } from './life.js';
import { LENGTH, FORK_START, clamp, lerp, smooth, frameAt, newFrame, reachX, reachY, currentX, currentY, currentOn, applyPalette, shared } from './path.js';
import { makeSky, makeOcean, makeSierra, groundHeight } from './land.js';
import { Clouds, bakePuffs, dryPockets } from './clouds.js';
import { Painter, TIERS } from './paint.js';
import { Sprites, makeWeather, makeCurrent, placeWisps, Lightning } from './fx.js';
import { Sound } from './sound.js';
import { Fall } from './fall.js';
import { Trickle } from './trickle.js';
import { Dam, glims } from './dam.js';
import { River } from './river.js';
import { Delta } from './delta.js';
import { Aqueduct } from './aqueduct.js';
import { line as canalLine } from './canal.js';
import { Aura } from './aura.js';

const $ = (id) => document.getElementById(id), canvas = $('view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Getting ready is cut into small pieces with a breath between them, so the browser never thinks the page has hung and the loading line keeps moving.
// A message, not a timer: timers crawl when the page opens in a background tab.
const post = new MessageChannel(), waiting = []; post.port1.onmessage = () => waiting.shift()?.();
const breathe = () => new Promise((r) => { waiting.push(r); post.port2.postMessage(0); });
const ready = async (part) => { if ($('fill')) $('fill').style.transform = `scaleX(${clamp(part, 0, 1)})`; await breathe(); };
await ready(0.04);
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (e) { document.body.className = 'broken'; throw e; }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.body.className = 'broken'; });

const painter = new Painter(renderer), sound = new Sound();
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 6000);
const world = new THREE.Scene(), glow = new THREE.Scene();
await ready(0.07); const sky = makeSky(), ocean = makeOcean(), sierra = makeSierra(); await ready(0.10);
const puffs = bakePuffs(renderer), clouds = new Clouds(puffs), bolt = new Lightning();
world.add(sky, ocean, sierra, clouds, bolt); bolt.gentle = calm;
const weather = makeWeather(3200), current = makeCurrent(), sprites = new Sprites(1000), aura = new Aura(sprites, camera);
glow.add(weather, current, sprites, aura.front);
await ready(0.13); const fall = new Fall({ world, glow, tex: puffs, sprites, camera, sound, say, sierra, sky, ocean, calm, aura });
const kit = { world, glow, hero: fall.hero, sprites, camera, sound, say, sky, ocean, sierra, calm, aura };
await ready(0.16); const melt = new Trickle(kit);
await ready(0.19); const dam = new Dam(kit);
await ready(0.22); const river = new River(kit);
await ready(0.25); const delta = new Delta(kit);
await ready(0.28); const canal = new Aqueduct(kit);
await ready(0.32);
const MOONLIT = new THREE.Color(0.30, 0.44, 0.72), DUSK = new THREE.Color(0.62, 0.36, 0.30), GOLD = new THREE.Color(0.80, 0.62, 0.38), DAWN = new THREE.Color(0.62, 0.52, 0.46), DEEP = new THREE.Color(0.02, 0.11, 0.16), SILT = new THREE.Color(0.30, 0.62, 0.66), MOTE = new THREE.Color(1.0, 0.85, 0.55), FLURRY = new THREE.Color(0.62, 0.72, 0.86);
for (const c of [fall, melt, dam, river, delta, canal]) c.quiet = () => hold.left > 0, c.beat = (key, text, secs, how) => { if (c.told[key]) return; c.told[key] = true; c.until = 0; beat(text, secs, how); };
const INK = new THREE.Color(0.05, 0.07, 0.12), MIST = new THREE.Color(0.60, 0.66, 0.76);   // fade to dark for words, to pale when a cloud swallows you

const wisps = placeWisps(), F = newFrame(), G = newFrame(), P = new THREE.Vector3(), Q = new THREE.Vector3(), look = new THREE.Vector3();
const vapor = Array.from({ length: 150 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1, size: 1 }));
const hold = { left: 0, slow: 1, pace: 1, title: false };
let st, cold0 = 0;   // cold0: how icy you already were when the fork was decided
function reset() {
  hush();
  cold0 = 0; st = { mode: 'title', s: 8, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, speed: 0, gathered: 0, lost: 0, dry: 0, ride: 0, form: null, endT: 0, t: st?.t || 0, fade: 1, vi: 0, spawn: 0, said: '', cx: 0, cy: 0, roll: 0, pulse: 0, aside: st ? st.aside : 13 };
  for (const w of wisps) w.got = false; fall.hide(); melt.hide(); dam.hide(); river.hide(); delta.hide(); canal.hide(); sky.visible = true; weather.userData.uColor.value.copy(FLURRY); clouds.visible = true; painter.finish.uniforms.fadeColor.value.copy(INK); for (const d of dryPockets) d.hit = false; bolt.reset(); $('hint').classList.remove('show');
}
reset();

// --- Steering: mouse position, touch drag, arrow keys or WASD, or a gamepad stick ---
const keys = new Set(); let drag = null, usingKeys = false;
const steerKeys = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, KeyA: 1, KeyD: 1, KeyW: 1, KeyS: 1 };
addEventListener('keydown', (e) => {
  if (steerKeys[e.code] && !e.target.closest?.('#panel')) { keys.add(e.code); usingKeys = true; e.preventDefault(); }
  if (e.code === 'KeyM' && !e.repeat) mute();
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) setPaused(!paused);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); drag = null; });
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: st.tx, oy: st.ty }; usingKeys = false; try { canvas.setPointerCapture(e.pointerId); } catch {} } });
addEventListener('pointermove', (e) => {   // the whole window, so passing over a button never stops you
  if (!steering() || e.target.closest?.('#panel')) return;
  if (e.pointerType === 'mouse') { usingKeys = false; st.tx = clamp((e.clientX / innerWidth - 0.5) * 2.5, -1.15, 1.15); st.ty = clamp((0.5 - e.clientY / innerHeight) * 2.5, -1.15, 1.15); }
  else if (drag && drag.id === e.pointerId) { const k = 2.6 / Math.min(innerWidth, innerHeight * 1.2); st.tx = clamp(drag.ox + (e.clientX - drag.x) * k, -1.15, 1.15); st.ty = clamp(drag.oy - (e.clientY - drag.y) * k, -1.15, 1.15); }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
const steering = () => st.mode === 'fly' || st.mode === 'fall' || st.mode === 'melt' || st.mode === 'dam' || st.mode === 'swim' || st.mode === 'tide' || st.mode === 'canal' || (st.mode === 'home' && canal.free);
function readSticks(dt) {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS');
  for (const g of navigator.getGamepads?.() || []) if (g) {
    const dz = (v) => (Math.abs(v) > 0.18 ? v : 0); const gx = dz(g.axes[0] || 0), gy = dz(g.axes[1] || 0);
    if (gx || gy) { x += gx; y -= gy; usingKeys = true; }
    if (g.buttons[0]?.pressed) { if (!st.padDown && (st.mode === 'title' || st.mode === 'done')) begin(); st.padDown = true; } else st.padDown = false;
  }
  if (usingKeys) { st.tx = clamp(st.tx + x * dt * 1.7, -1.15, 1.15); st.ty = clamp(st.ty + y * dt * 1.7, -1.15, 1.15); }
}

// --- Words on screen are few ---
const low = () => { const c = [canal, delta, river, dam, melt].find((c) => c.land.visible) || (st.form ? fall : null); if (!c?.P) return false; Q.copy(c.P).project(camera); return Math.abs(Q.x) < 0.5 && Q.y < -0.42; };   // the drop is down where the words go, so they move up
function say(text) { if (st.said === text) return; st.said = text; const el = $('hint'); el.classList.remove('show'); if (text) setTimeout(() => { if (st.said === text) { el.textContent = text; el.classList.toggle('high', low()); el.classList.add('show'); } }, 350); }
// A moment that matters: the world slows, the bars close in, and one line stands in the middle of the picture. Nothing to press; it lets go by itself
function beat(text, secs = 4, { slow = 0.28, title = false } = {}) { say(''); Object.assign(hold, { left: secs, slow, title }); const el = $('beat'); el.textContent = text; el.classList.toggle('title', title); document.body.classList.add('beat'); }
function hush() { hold.left = 0; hold.pace = 1; hold.title = false; document.body.classList.remove('beat'); }
let paused = false, testing = false;
function setPaused(p) { if (testing || (!steering() && p)) return; paused = p; document.body.classList.toggle('paused', p); sound.pause(p); last = 0; }
function mute() { const on = sound.toggle(); $('sound').setAttribute('aria-pressed', String(on)); $('sound').textContent = on ? 'Sound on' : 'Sound off'; }
function begin() { if (testing) return; reset(); st.mode = 'fly'; fresh(); st.fade = calm ? 0.6 : 0.35; document.body.className = 'fly'; sound.start(); canvas.focus(); }
function beginFall(form) { if (testing) return; begin(); dropAs(form); }
for (const form of ['snow', 'rain']) $('to-' + form).addEventListener('click', () => beginFall(form));
$('to-melt').addEventListener('click', () => { if (testing) return; begin(); thaw(); });
$('to-dam').addEventListener('click', () => { if (testing) return; begin(); sink(); });
$('to-river').addEventListener('click', () => { if (testing) return; begin(); wake(); });
$('to-delta').addEventListener('click', () => { if (testing) return; begin(); braid(); });
$('to-aqueduct').addEventListener('click', () => { if (testing) return; begin(); skim(); });
$('back').addEventListener('click', () => { if (testing) return; const way = back; begin(); skim(); canal.resume(way); }); let back = 0;
$('begin').addEventListener('click', begin); $('again').addEventListener('click', begin);
for (const b of document.querySelectorAll('.pick')) b.addEventListener('click', () => { if (testing) return; setPaused(false); reset(); painter.fresh = true; document.body.className = 'title ready'; $('begin').focus({ preventScroll: true }); });
$('sound').addEventListener('click', mute); $('pause').addEventListener('click', () => setPaused(!paused)); $('resume').addEventListener('click', () => setPaused(false));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

// --- Simulation ---
function dropAs(form) {
  st.form = form; st.mode = 'fall'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(MIST); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.start(form);
}
function thaw() {   // spring: the snow you rest in begins to run
  st.form = 'snow'; st.mode = 'melt'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(MIST); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.hide(); melt.start();
}
function melting(dt) {
  if (st.mode === 'melt') readSticks(dt); const done = melt.step(dt, st.tx, st.ty), w = weather.userData;
  if (melt.landed && st.mode === 'melt') { st.mode = 'lake'; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'lake') { st.mode = 'slip'; st.endT = 0; say('You slip over the edge'); painter.finish.uniforms.fadeColor.value.copy(DEEP); }
  if (st.mode === 'slip') { st.endT += dt; melt.wet = 0; st.fade = smooth(1.2, 3.2, st.endT); if (st.endT > 3.5) return sink(); } else st.fade += ((st.mode === 'done' ? 0.3 : 0) - st.fade) * Math.min(1, dt * (st.mode === 'done' ? 0.6 : 1.0));
  w.uSnow.value = 1; w.uAmount.value = 0.07; w.uColor.value.copy(MOTE); w.uVel.value.set(1.5, 0.4, -1); w.uShift.value.addScaledVector(w.uVel.value, dt);
  melt.glow(dt, st.t); sound.update(clamp((melt.speed - 8) / 14, 0, 1) * 0.35, 0, 1, smooth(40, 140, melt.s) * (0.25 + 0.35 * smooth(140, 560, melt.s) + 0.4 * smooth(800, 900, melt.s)) * (1 - 0.9 * smooth(1080, 1290, melt.s)));
}
function sink() {   // out of the leaf, and down
  st.form = 'snow'; st.mode = 'dam'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(DEEP); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.hide(); melt.hide(); dam.start();
}
function sinking(dt) {
  if (st.mode === 'dam') readSticks(dt); const held = st.watch && dam.t > 6.2, done = dam.step(dt, held ? 0 : st.tx, held ? 0 : st.ty), w = weather.userData, S = dam.S, s = dam.s, inside = smooth(S.intake - 10, S.intake + 40, s) * (1 - smooth(S.mouth - 20, S.mouth, s)); if (dam.jump) painter.fresh = true;
  if (dam.landed && st.mode === 'dam') { st.mode = 'river'; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'river') { st.mode = 'night'; st.endT = 0; say('Night passes'); }
  if (st.mode === 'night') { st.endT += dt; if (st.endT > 1.9) painter.finish.uniforms.fadeColor.value.lerp(DAWN, Math.min(1, dt * 1.6)); st.fade = smooth(0.2, 1.9, st.endT); if (st.endT > 3.8) return wake(); }
  else st.fade += (0 - st.fade) * Math.min(1, dt * 0.8);
  w.uSnow.value = 1; w.uAmount.value = dam.over ? 0 : 0.30 * (1 - inside); w.uColor.value.copy(SILT); w.uVel.value.set(0.4, 0.5, -0.4); w.uShift.value.addScaledVector(w.uVel.value, dt);
  dam.glow(dt, st.t); if (dam.over) sound.update(0, 0, 1, 0.30); else sound.under(1 - 0.7 * inside, clamp((dam.speed - 14) / 40, 0, 1) * smooth(S.intake - 80, S.intake, s) * (1 - smooth(S.below, S.below + 40, s)), smooth(S.intake - 90, S.scroll, s) * (1 - smooth(S.below + 10, S.mouth + 10, s)));
}
function wake() {   // morning, below the dam
  st.form = 'snow'; st.mode = 'swim'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(DAWN); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.hide(); melt.hide(); dam.hide(); river.start();
}
function swimming(dt) {
  if (st.mode === 'swim') readSticks(dt); const done = river.step(dt, st.tx, st.ty); if (river.crossed) painter.fresh = true;
  if (river.landed && st.mode === 'swim') { st.mode = 'valley'; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'valley') { st.mode = 'plain'; st.endT = 0; say('Days pass, and the land turns flat'); painter.finish.uniforms.fadeColor.value.copy(GOLD); }
  if (st.mode === 'plain') { st.endT += dt; st.fade = smooth(0.6, 2.6, st.endT); if (st.endT > 3.8) return braid(river.school.length, river.grow, river.caught); } else st.fade += (0 - st.fade) * Math.min(1, dt * 0.9); weather.userData.uAmount.value = 0; river.glow(dt, st.t); sound.river(river.over, clamp((river.speed - 14) / 24, 0, 1), river.white(), river.s);
}
function braid(friends, grow, caught) {   // where the rivers meet the tide
  st.form = 'snow'; st.mode = 'tide'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(GOLD); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.hide(); melt.hide(); dam.hide(); river.hide(); delta.start(friends, grow, caught);
}
function braiding(dt) {
  if (st.mode === 'tide') readSticks(dt); const done = delta.step(dt, st.watch && delta.part < 0 ? 0 : st.tx, st.watch && delta.part < 0 ? 0 : st.ty); if (delta.crossed) painter.fresh = true;
  if (delta.landed && st.mode === 'tide') { st.mode = 'arrive'; st.inked = delta.way > 0; if (st.inked) painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (st.mode === 'arrive' && !st.inked && delta.cut <= 0 && st.fade < 0.02) { st.inked = true; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'arrive') { if (delta.way > 0) { st.mode = 'done'; const n = delta.school.length + 1; finish('You reach the sea', `${n > 1 ? `${n} salmon go on together` : 'Your salmon goes on'}, and in a few years some will come home. The sun lifts you, and somewhere a storm is gathering.`); } else { st.mode = 'downhill'; st.endT = 0; painter.finish.uniforms.fadeColor.value.copy(DUSK); } }
  if (st.mode === 'downhill') { st.endT += dt; if (st.endT > 2.2) return skim(delta.caught + delta.drawn); }
  st.fade += ((st.mode === 'done' ? 0.3 : 0) - st.fade) * Math.min(1, dt * (st.mode === 'done' ? 0.6 : 0.9)); if (delta.cut > 0) st.fade = Math.max(st.fade, smooth(0, 1, delta.cut)); if (st.mode === 'downhill') st.fade = smooth(0, 2, st.endT); weather.userData.uAmount.value = 0; delta.glow(dt, st.t); sound.river(delta.over, clamp((delta.speed - 14) / 24, 0, 1), delta.swell() * (0.45 + 0.40 * Math.sin(st.t * 0.55)), 0, delta.way > 0 ? 'sea' : delta.way < 0 ? 'cut' : 'delta');
}
function skim(caught) {   // downhill from here, all night
  st.form = 'snow'; st.mode = 'canal'; st.fade = 1; st.tx = st.ty = 0; drag = null; painter.finish.uniforms.fadeColor.value.copy(DUSK); painter.fresh = true; bolt.reset(); bolt.visible = false; clouds.visible = current.visible = false; say(''); fall.hide(); melt.hide(); dam.hide(); river.hide(); delta.hide(); canal.start(caught);
}
const ENDINGS = [null, ['You become a harvest', 'You climb from root to blossom, and by summer there is fruit. The leaves will breathe you out again, up to where the storms begin.'], ['You wait underground', 'You sink between sand and gravel and join the water already there. In a dry year, somebody will be glad you were saved.'], ['You reach the town', 'Settled, filtered and treated, you run from a tap, ready for a drink, a bath, a garden. Then down the drain, to be cleaned once more, and on your way.'], ['You light up a city', 'Lifted over the mountains and let go, you reach millions of taps, gardens and kitchens, at the far end of a very long river that people made.']];
function skimming(dt) {
  if (st.mode === 'canal' || (st.mode === 'home' && canal.free)) readSticks(dt); const done = canal.step(dt, st.watch ? 0 : st.tx, st.watch ? 0 : st.ty); if (canal.crossed) painter.fresh = true;
  if (canal.landed && st.mode === 'canal') { st.mode = 'home'; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'home') { st.mode = 'done'; finish(...ENDINGS[canal.goal], canal.goal < 4 ? canal.goal : 0); }
  st.fade += ((st.mode === 'done' ? 0.3 : 0) - st.fade) * Math.min(1, dt * (st.mode === 'done' ? 0.6 : 0.9)); if (canal.cut > 0) { painter.finish.uniforms.fadeColor.value.copy(MOONLIT); st.fade = Math.max(st.fade, smooth(0, 1, canal.cut)); } weather.userData.uAmount.value = 0; canal.glow(dt, st.t); sound.river(canal.over, clamp((canal.speed - 20) / 36, 0, 1), 0.55 * clamp(canal.boost / 24, 0, 1), 0, canal.s < 1000 ? 'dusk' : canal.s < 3000 ? 'night' : 'dawn');
}
function finish(title, text, way = 0) { back = way; $('back').hidden = !way; hush(); $('fate').textContent = title; $('other').textContent = text; document.body.className = 'done'; $('again').focus({ preventScroll: true }); }
function falling(dt) {
  if (st.mode === 'fall') readSticks(dt); const snow = st.form === 'snow', done = fall.step(dt, st.tx, st.ty), w = weather.userData, open = smooth(120, 230, fall.s);
  if (fall.landed && st.mode === 'fall') { st.mode = 'landed'; painter.finish.uniforms.fadeColor.value.copy(INK); }
  if (done && st.mode === 'landed') { if (snow) { st.mode = 'winter'; st.endT = 0; say('Winter passes'); } else { st.mode = 'done'; finish('You join the rising creek', 'It is running high and heading for the river. Next time, climb into the cold to fall as snow.'); } }
  if (st.mode === 'winter') { st.endT += dt; if (st.endT > 1.2) painter.finish.uniforms.fadeColor.value.copy(MIST); st.fade = smooth(1.4, 3.4, st.endT); fall.glow(dt, st.t); if (st.endT > 3.7) thaw(); return; }
  st.fade += ((st.mode === 'done' ? 0.3 : 0) - st.fade) * Math.min(1, dt * (st.mode === 'done' ? 0.6 : 1.1));
  w.uSnow.value = snow ? 1 : 0; w.uAmount.value = snow ? 0.55 : 0.75; if (snow) w.uVel.value.set(-2.5, -4.5, 1.5); else w.uVel.value.copy(fall.F.fwd).multiplyScalar(fall.landed ? 40 : 22).add(P.set(0, -14, 0)); w.uShift.value.addScaledVector(w.uVel.value, dt);
  fall.glow(dt, st.t); sound.update(snow ? 0.12 : clamp((fall.speed - 18) / 30, 0, 1), snow ? 0 : 0.8, snow ? open : 0.55 * smooth(640, 760, fall.s));
}
// Some moments are only to watch. Black bars close in, as at the cinema, and open again when the drop is yours
const watching = () => (st.mode === 'title' || st.mode === 'done' ? false : hold.left > 0 || !steering() || (st.mode === 'melt' && melt.t < 4.8) || (st.mode === 'swim' && river.t < 6.4) || (st.mode === 'tide' && (delta.t < 5.6 || delta.part >= 0 || delta.house >= 0 || (delta.gaze >= 0 && delta.gaze < 7.4))) || (st.mode === 'canal' && (canal.t < 6 || (canal.across >= 0 && canal.across < 8.6))) || (st.mode === 'dam' && (dam.t < 6.2 || (dam.s > dam.S.scroll - 110 && dam.since < 6.8))));
function step(real) {
  const was = hold.left > 0; if (was) { hold.left -= real; if (hold.left <= 0) { hold.left = 0; document.body.classList.remove('beat'); } } hold.pace += ((hold.left > 0 ? hold.slow : 1) - hold.pace) * Math.min(1, real * 4); if (hold.pace > 0.995) hold.pace = 1; const dt = real * hold.pace;
  if (!was) return advance(dt); if (hold.title) st.fade *= Math.exp(dt - real);   // a chapter's name comes up with the light
  const x = st.tx, y = st.ty, mode = st.mode; st.tx = st.ty = 0; advance(dt); if (st.mode === mode) { st.tx = clamp(x + st.tx, -1.15, 1.15); st.ty = clamp(y + st.ty, -1.15, 1.15); } if (hold.left <= 0 && !watching()) aura.call();
}
function advance(dt) {
  st.t += dt; shared.uTime.value = st.t; const only = watching(); if (only !== st.watch) { st.watch = only; document.body.classList.toggle('scene', only); }
  if (canal.land.visible) return skimming(dt); if (delta.land.visible) return braiding(dt); if (river.land.visible) return swimming(dt); if (dam.land.visible) return sinking(dt); if (melt.land.visible) return melting(dt);
  if (st.form && ['fall', 'landed', 'winter', 'done'].includes(st.mode)) return falling(dt);
  if (st.mode === 'title') { st.s = 8 + 6 * Math.sin(st.t * 0.12); st.x = 4 * Math.sin(st.t * 0.4); st.y = 1.5 + 1.6 * Math.sin(st.t * 0.63); st.fade += (0 - st.fade) * Math.min(1, dt * 0.9); }
  else if (st.mode === 'fly') fly(dt);
  else ending(dt);
  aura.off(); bolt.update(st.mode === 'fly' ? st.s : -1, dt, camera, () => sound.thunder(0.5 + Math.random()));
  placeCamera(dt); applyPalette(st.s); drawGlow(dt);
  const storm = smooth(320, 560, st.s) * (1 - smooth(1560, 1720, st.s)), hi = smooth(-6, 14, st.y), w = weather.userData, fork = smooth(FORK_START - 40, FORK_START + 120, st.s);
  w.uSnow.value = st.form ? (st.form === 'snow' ? 1 : 0) : fork * hi > 0.5 ? 1 : 0;
  w.uAmount.value = Math.max(storm * 0.8, fork * Math.abs(hi - 0.5) * 1.3) * (st.form ? 1.4 : 1);
  w.uVel.value.set(-9, w.uSnow.value ? -5 : -46, st.form === 'rain' ? 0 : 6); w.uShift.value.addScaledVector(w.uVel.value, dt);
  sound.update(clamp((st.speed - 15) / 35, 0, 1), storm, smooth(1600, 1850, st.s));
}

function fly(dt) {
  readSticks(dt); st.fade += (0 - st.fade) * Math.min(1, dt * 1.6);
  const rx = reachX(), ry = reachY(st.s);
  const wind = 0.6 * Math.sin(st.t * 0.9) * smooth(400, 700, st.s);
  // A spring pulls you to where you steer; past the edge the wind leans on you, bumper style.
  let ax = (st.tx * rx - st.x) * 9 - st.vx * 5.2 + wind, ay = (st.ty * ry - st.y) * 9 - st.vy * 5.2;
  const ox = Math.abs(st.x) - rx * 0.92, oy = Math.abs(st.y) - ry * 0.92; if (ox > 0) ax -= Math.sign(st.x) * ox * 26; if (oy > 0) ay -= Math.sign(st.y) * oy * 26;
  st.vx += ax * dt; st.vy += ay * dt; st.x += st.vx * dt; st.y += st.vy * dt;
  // The fast current carries you while you hold its line.
  const on = currentOn(st.s), off = Math.hypot(st.x - currentX(st.s), st.y - currentY(st.s));
  st.ride += ((off < 6.5 ? on : 0) - st.ride) * Math.min(1, dt * 2.4);
  st.dry = Math.max(0, st.dry - dt * 0.55);
  for (const d of dryPockets) if (Math.abs(d.s - st.s) < d.r && Math.hypot(d.x - st.x, d.y - st.y) < d.r) {
    if (!d.hit) { d.hit = true; st.dry = 1; const n = Math.min(4, st.gathered); st.gathered -= n; sound.dry(); if (!st.toldDry) { st.toldDry = true; say('Dry air. It drinks you up.'); st.sayUntil = st.t + 3.5; } }
  }
  const want = 27 + 17 * st.ride - 9 * st.dry; st.speed += (want - st.speed) * Math.min(1, dt * 1.6); st.s += st.speed * dt;
  for (const w of wisps) if (!w.got && Math.abs(w.s - st.s) < 3.5 && Math.hypot(w.x - st.x, w.y - st.y) < 4.8) { w.got = true; w.at = st.t; st.gathered++; st.pulse = 1; sound.chime(); }
  if (st.sayUntil > st.t) {} else if (st.s < 95) say(matchMedia('(pointer: coarse)').matches ? 'Drag to steer' : 'Steer with the mouse or arrow keys');
  else if (st.s < 210) say('Gather the other wisps'); else if (st.s < 365) say('The bright threads are the fast wind');
  else if (st.s > FORK_START && st.s < LENGTH - 60) say(st.y > 9 ? 'Colder. You are turning to ice.' : st.y < -9 ? 'Warmer. You are growing heavy.' : 'Climb into the cold, or stay low and warm'); else say('');
  if (st.s >= LENGTH) { st.form = st.y >= 0 ? 'snow' : 'rain'; st.mode = 'ending'; st.endT = 0; st.pulse = 1; say(''); sound.chime(); }
}

function ending(dt) {
  st.endT += dt; const t = st.endT, snow = st.form === 'snow';
  st.speed += ((snow ? 7 : 15) - st.speed) * Math.min(1, dt * 0.7); if (t < 14) st.s += st.speed * dt * (1 - smooth(9, 14, t));
  if (snow) { st.vx = 4 * Math.sin(t * 0.9); st.vy = -2.6 - 1.2 * Math.sin(t * 1.7); } else { st.vx *= 1 - dt; st.vy = Math.max(-38, st.vy - 9 * dt); }
  st.x += st.vx * dt; if (t < 11) st.y += st.vy * dt * (snow ? 1 : smooth(0, 1.2, t));
  frameAt(st.s, F); P.copy(F.pos).addScaledVector(F.right, st.x).addScaledVector(F.up, st.y); const floor = groundHeight(P.x, P.z) + 12; if (P.y < floor) st.y += floor - P.y;
  if (t > 1.1) painter.finish.uniforms.fadeColor.value.copy(MIST); st.fade = smooth(1.3, 3.1, t); if (t > 3.2) dropAs(st.form);
}

function placeCamera(dt) {
  const k = Math.min(1, dt * (st.form === 'rain' ? 9 : 5)), end = st.form ? smooth(0, 5, st.endT) : 0; st.cx += (st.x * 0.8 - st.cx) * k; st.cy += (st.y * 0.86 - st.cy) * k;
  frameAt(st.s - 17, F); camera.position.copy(F.pos).addScaledVector(F.right, st.cx).addScaledVector(F.up, st.cy + 4.2);
  const g = groundHeight(camera.position.x, camera.position.z) + 9; if (st.s > 1900 && camera.position.y < g) camera.position.y = g;
  frameAt(st.s + 34, G); look.copy(G.pos).addScaledVector(G.right, st.x * 0.92).addScaledVector(G.up, st.y * 0.9 + smooth(FORK_START - 60, LENGTH, st.s) * 7 * (1 - end) - (st.form === 'rain' ? end * 24 : 0));
  st.aside += ((st.mode === 'title' ? 13 : 0) - st.aside) * Math.min(1, dt * 1.2); look.addScaledVector(G.right, -st.aside * Math.min(1, camera.aspect));
  camera.up.set(0, 1, 0); camera.lookAt(look); st.roll += ((calm ? 0 : -st.vx * 0.008) - st.roll) * k; camera.rotateZ(st.roll);
  const fov = 62 + (calm ? 0 : clamp((st.speed - 27) * 0.65, -3, 12)); camera.fov += (fov - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sky.position.copy(camera.position); ocean.position.set(camera.position.x, 0, camera.position.z); ocean.visible = st.s < 1000; sierra.visible = st.s > 1480; clouds.update(st.s - 17); current.visible = st.s < 1740;
}

function drawGlow(dt) {
  frameAt(st.s, F); P.copy(F.pos).addScaledVector(F.right, st.x).addScaledVector(F.up, st.y); st.pulse *= Math.exp(-dt * 4);
  const grow = clamp(st.gathered / 45, 0, 1), dry = st.dry, cold = st.form === 'snow' ? 1 : st.form ? 0 : smooth(FORK_START, LENGTH, st.s) * smooth(4, 20, st.y), breath = 1 + 0.07 * Math.sin(st.t * 2.4);
  sprites.begin();
  // Vapor streaming off you
  st.spawn += dt * (st.form ? 14 : 46); while (st.spawn > 1) { st.spawn--; const v = vapor[st.vi++ % vapor.length], a = Math.random() * 6.28, q = 0.2 + Math.random() * 0.9; v.p.copy(P).addScaledVector(F.right, Math.cos(a) * q).addScaledVector(F.up, Math.sin(a) * q * 0.7);
    v.v.copy(F.fwd).multiplyScalar(st.speed * (0.5 + Math.random() * 0.34)).addScaledVector(F.right, Math.cos(a) * 1.3 + st.vx * 0.3).addScaledVector(F.up, Math.sin(a) + st.vy * 0.3); v.age = 0; v.life = 0.7 + Math.random() * 0.8; v.size = 0.7 + Math.random() * (0.8 + grow); }
  for (const v of vapor) { if (v.age > v.life) continue; v.age += dt; v.p.addScaledVector(v.v, dt); const k = v.age / v.life, near = smooth(2.5, 8, v.p.distanceTo(camera.position)); sprites.add(v.p, v.size * (0.6 + 1.5 * k), 0.62, 0.78, 0.95, 0.10 * (1 - k) * Math.min(1, k * 6) * near * (1 - 0.6 * dry) * (1 - 0.8 * cold0), 3); }
  // Wisps still waiting, then the ones circling you
  for (const w of wisps) { if (w.got || w.s < st.s - 14 || w.s > st.s + 210) continue; frameAt(w.s, G); Q.copy(G.pos).addScaledVector(G.right, w.x + 0.4 * Math.sin(st.t * 1.7 + w.ph)).addScaledVector(G.up, w.y + 0.4 * Math.cos(st.t * 1.4 + w.ph));
    const far = smooth(210, 90, w.s - st.s) * smooth(-14, -4, w.s - st.s); sprites.add(Q, 1.35 + 0.2 * Math.sin(st.t * 3 + w.ph), 0.72, 0.9, 1.0, 0.85 * far); }
  const n = Math.min(st.gathered, 60);
  for (let i = 0; i < n; i++) { const a = st.t * (1.0 + (i % 5) * 0.16) + i * 2.4, q = 1.5 + (i % 7) * 0.36 + i * 0.016; Q.copy(P).addScaledVector(F.right, Math.cos(a) * q).addScaledVector(F.up, Math.sin(a) * q * 0.72).addScaledVector(F.fwd, Math.sin(a * 0.7 + i) * 2.0); sprites.add(Q, 0.36 + (i % 3) * 0.08, 0.80, 0.93, 1.0, 0.62 - 0.3 * cold0); }
  // You
  const R = lerp(1.0, 0.95, cold), B = lerp(1, 0.55, dry), size = (1.05 + grow * 0.5) * breath * (1 + st.pulse * 0.25), morph = st.form ? smooth(0, 1.4, st.endT) : 0, ice = st.form === 'rain' ? morph : st.form ? Math.max(cold0, morph) : (cold0 = cold * 0.75);   // the glow gives way to the crystal or drop
  sprites.add(P, size * 2.6, 0.45 * R, 0.62 * lerp(1, 0.8, dry), 0.85 * B, 0.26 * (1 - 0.6 * ice), 3);
  sprites.add(P, size, R, 0.97 * lerp(1, 0.8, dry), B, 0.9 * (1 - ice));
  for (let i = 1; i < 9; i++) { const a = st.t * 2.6 - i * 0.55, q = 0.30 * i * (1 + grow * 0.35); Q.copy(P).addScaledVector(F.right, Math.cos(a) * q - st.vx * 0.012 * i).addScaledVector(F.up, Math.sin(a) * q * 0.75 - st.vy * 0.012 * i).addScaledVector(F.fwd, -i * 0.4); sprites.add(Q, size * (1.25 - i * 0.09), 0.66, 0.84 * lerp(1, 0.8, dry), B, (0.24 - i * 0.021) * (1 - ice)); }
  fall.become(st.form || 'snow', P, ice, st.t);
  sprites.end();
}

// --- Quality: measured once before the title appears and remembered on this device. In flight it only ever steps down. ---
let tier = 2, pinned = false, acc = 0, frames = 0, slow = 0, wait = 2, before = 0, capped = false;
const SAVED = 'storm-quality', screenKey = () => `${Math.max(innerWidth, innerHeight)}x${Math.min(innerWidth, innerHeight)}@${devicePixelRatio}`;
const remember = () => { try { localStorage.setItem(SAVED, JSON.stringify({ tier, screen: screenKey(), day: Date.now(), v: 2 })); } catch {} };
function recall() { try { const q = JSON.parse(localStorage.getItem(SAVED)); if (q.v === 2 && q.screen === screenKey() && Date.now() - q.day < 7 * 864e5 && TIERS[q.tier]) return q.tier; } catch {} return -1; }
function resize() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); painter.resize(w, h, tier); $('quality').textContent = TIERS[tier].name + (pinned ? ', locked' : ''); }
addEventListener('resize', () => { resize(); draw(); });
function setTier(t) { tier = t; slow = 0; acc = frames = 0; wait = 1; resize(); }
let worst = 0, skip = 1; const fresh = () => { worst = 0; skip = 1; acc = frames = 0; $('fps').textContent = $('worst').textContent = '--'; };
function tune(ms) {
  if (ms > 250) return; acc += ms; frames++; if (acc < 1200) return; const avg = acc / frames; acc = frames = 0; $('fps').textContent = String(Math.round(1000 / avg)); if (skip) skip--; else { worst = Math.max(worst, avg); $('worst').textContent = String(Math.round(1000 / worst)); }
  if (pinned || capped || wait-- > 0) return;
  if (before) { const no = avg > before * 0.92; before = 0; if (no) { capped = true; setTier(tier - 1); remember(); return; } remember(); }   // no faster, so something else is holding the speed down: put it back
  slow = avg > 20.5 ? slow + 1 : 0; if (slow > 2 && tier < TIERS.length - 1) { before = avg; setTier(tier + 1); }
}
// Time the heaviest view with nothing on screen yet, and keep the sharpest level that leaves some room. Medium is the goal, so it only has to fit.
const frameTime = () => { const gl = renderer.getContext(), px = new Uint8Array(4), one = () => { step(0.016); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (let i = 0; i < 6; i++) { const t = performance.now(); one(); const ms = performance.now() - t; if (i > 1 && ms > 100) return ms; } const t = performance.now(); let n = 0;   // hopelessly slow: no need to ask again
  while (n < 10 && performance.now() - t < 400) { one(); n++; } return (performance.now() - t) / n; };
function measure(time = frameTime) { for (const _ of measuring(time)); }
function* measuring(time = frameTime) {   // pauses between levels
  const stage = () => { reset(); st.mode = 'fly'; st.s = 1000; st.gathered = 30; st.speed = 30; }, fits = (t) => { setTier(t); stage(); return time(t) < (t < 2 ? 13 : 16);  };
  let t = 2; if (fits(t)) { yield; while (t > 0 && fits(t - 1)) { t--; yield; } } else { yield; t++; while (t < TIERS.length - 1 && !fits(t)) { t++; yield; } }
  capped = false; before = 0; reset(); setTier(t); remember();
}
function screenRate() { return new Promise((done) => { const t = []; const tick = (now) => { t.push(now); if (t.length < 70) return requestAnimationFrame(tick); const gaps = t.slice(1).map((v, i) => v - t[i]).slice(20).sort((a, b) => a - b); done(Math.round(1000 / gaps[gaps.length >> 1])); }; requestAnimationFrame(tick); }); }
const LOOKS = 51;
function warmUp() { for (const _ of warming()); }
function* warming() { for (const f of ['snow', 'rain']) { reset(); dropAs(f); fall.s = 400; step(0.016); draw(); yield; } reset(); st.mode = 'fly'; thaw(); for (const at of [300, 900]) { melt.s = at; step(0.016); draw(); yield; } sink(); for (const at of [60, 300, 600, dam.S.scroll + 60, dam.S.runner, dam.S.top + 30]) { dam.s = at; step(0.016); draw(); yield; } wake(); for (const at of [120, 1300, 1760]) for (const y of [-6, 5]) { river.t = 9; river.s = at; river.y = y; river.air = y > 0 ? 0.1 : 0; river.lift = y > 0 ? 1 : 0; step(0.016); draw(); yield; } braid(); step(0.016); draw(); yield; for (const [at, w] of [[300, 0], [890, 0], [1400, 1], [2100, 1], [1400, -1], [1600, -1], [1900, -1], [2140, -1]]) { delta.t = 9; delta.way = w; delta.s = at; step(0.016); draw(); yield; } skim(); for (const [at, w] of [[0, 0], [830, 0], [1300, 0], [1800, 0], [3100, 0], [3700, 0], [3700, 1], [4300, 2], [4700, 0], [1500, 3]]) for (const y of [1, -8]) { canal.t = 9; canal.way = w; canal.s = at; canal.y = y; canal.lift = y > 0 ? 1 : 0; step(0.016); draw(); yield; } for (const w of [2, 3]) { skim(); Object.assign(canal, { t: 9, way: w, s: w === 2 ? 4650 : 1700, landed: true, rest: 8 }); step(0.016); draw(); yield; if (w === 2) { canal.under.q = 560; step(0.016); draw(); yield; } else for (const n of [1, 2, 3]) { canal.works.enter(n); step(0.016); draw(); yield; } } reset(); }   // one look at everything, so no chapter starts with a hitch
// Hand every shader to the graphics driver at once and wait for it without holding up the page. Drawing first would make the page wait for each one in turn, which takes many seconds on a first visit.
async function shaders(from, to) {
  renderer.setRenderTarget(painter.raw); renderer.compile(world, camera); await breathe();
  renderer.setRenderTarget(null); renderer.compile(glow, camera); await breathe(); painter.compile?.();   // browsers keep files for ten minutes, so an older neighbour may turn up
 
  const all = [...renderer.info.programs]; for (let left = all; left.length;) { left = left.filter((q) => !q.isReady()); await ready(lerp(to, from, left.length / all.length)); if (left.length) await new Promise((r) => setTimeout(r, 30)); }
}
async function getReady() {
  testing = true;   // nothing can start or pause until the title is up
  await shaders(0.34, 0.66); painter.resize(innerWidth >> 3, innerHeight >> 3, tier); let n = 0;   // small pictures: this is only to get everything loaded
  for (const _ of warming()) await ready(lerp(0.66, 0.92, Math.min(1, ++n / LOOKS)));
  const t = recall(); if (t >= 0) setTier(t); else { n = 0; for (const _ of measuring()) await ready(0.92 + 0.02 * ++n); }
  await ready(1); testing = false;
}

// --- Speed test: draw the heaviest views at every level and time them properly ---
const chip = () => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); };
async function speedTest() {
  if (testing) return; testing = true; const gl = renderer.getContext(), px = new Uint8Array(4), out = $('results'), was = tier, rows = [];
  $('test').disabled = true; out.textContent = 'Testing. This takes a few seconds.'; const rest = (n) => new Promise((r) => setTimeout(r, n)); await rest(120);
  await rest(400); const allows = await screenRate(); let code = 0, count = 0;
  for (let t = 0; t < TIERS.length; t++) {
    setTier(t); const got = [];
    for (const at of [1000, 1900, 'snow', 'rain', 'melt', 'dam', 'river', 'delta', 'aqueduct']) {
      reset(); st.mode = 'fly'; if (at > 0) { st.s = at; st.gathered = 30; st.speed = 30; } else if (at === 'melt') { thaw(); melt.s = 300; } else if (at === 'dam') { sink(); dam.s = 170; dam.t = 20; } else if (at === 'river') { wake(); river.s = 640; river.t = 9; } else if (at === 'delta') { braid(); delta.s = 600; delta.t = 9; } else if (at === 'aqueduct') { skim(); canal.s = 1700; canal.t = 9; } else { dropAs(at); fall.s = at === 'snow' ? 500 : 420; } const one = () => { const c0 = performance.now(); step(0.016); st.fade = 0; draw(); code += performance.now() - c0; count++; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      for (let i = 0; i < 3; i++) one(); const t0 = performance.now(); let n = 0; while (n < 20 && performance.now() - t0 < 1500) { one(); n++; } got.push((performance.now() - t0) / n); await rest(30);
    }
    rows.push(`${TIERS[t].name}: storm ${got[0].toFixed(1)}, Sierra ${got[1].toFixed(1)}, snow ${got[2].toFixed(1)}, rain ${got[3].toFixed(1)}, melt ${got[4].toFixed(1)}, dam ${got[5].toFixed(1)}, river ${got[6].toFixed(1)}, delta ${got[7].toFixed(1)}, aqueduct ${got[8].toFixed(1)}`); out.textContent = rows.join('\n');
  }
  reset(); document.body.className = 'title ready'; setTier(was); out.textContent = `${rows.join('\n')}\nMilliseconds per frame. Under 16 holds 60 frames a second.\nThis screen or browser allows ${allows} frames a second.\nGame code: ${(code / count).toFixed(1)} of those milliseconds.\nGraphics: ${chip()}\nScreen ${innerWidth} x ${innerHeight}`; $('test').disabled = false; last = 0; testing = false;
}

// --- Brush controls, to compare looks while flying ---
const NOW = { strength: 0.8, drift: 0.1 }, FIRST = { strength: 1, drift: 1 };
let brush = { ...NOW }, first = false;
try { const b = JSON.parse(localStorage.getItem('storm-brush')); for (const k in NOW) if (b[k] >= 0 && b[k] <= 1) brush[k] = b[k]; } catch {}
function applyBrush() {
  const b = first ? FIRST : brush, u = painter.finish.uniforms; u.strength.value = b.strength; u.drift.value = b.drift;
  for (const k of ['strength', 'drift']) { $(k).value = Math.round(b[k] * 100); $(k + 'Out').textContent = Math.round(b[k] * 100) + '%'; }
  $('first').setAttribute('aria-pressed', String(first)); $('first').textContent = first ? 'Back to my settings' : 'Show the first version';
  if (paused) draw();
}
for (const k of ['strength', 'drift']) $(k).addEventListener('input', (e) => { const v = e.target.value / 100; if (first) { brush = { ...FIRST }; first = false; } brush[k] = v; try { localStorage.setItem('storm-brush', JSON.stringify(brush)); } catch {} applyBrush(); });
const swap = () => { first = !first; applyBrush(); };
$('first').addEventListener('click', swap);
$('brush').addEventListener('click', () => { const open = $('panel').hidden; $('panel').hidden = !open; $('brush').setAttribute('aria-expanded', String(open)); });
function choose(v) {   // a level you pick stays put until you pick another or go back to Auto
  pinned = v !== 'auto'; if (pinned) setTier(+v); else if (st.mode === 'title') measure(); else { const q = recall(); capped = false; setTier(q < 0 ? tier : q); }
  for (const b of $('levels').children) b.setAttribute('aria-pressed', String(b.dataset.t === v)); fresh(); if (paused) draw();
}
$('levels').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choose(b.dataset.t); canvas.focus(); } });
addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !e.repeat) swap(); });

$('test').addEventListener('click', speedTest);
let last = 0;
function draw() { EYE_AT.copy(camera.position); painter.finish.uniforms.fade.value = st.fade; painter.render(world, camera, glow, calm ? 0 : st.t); }
function loop(now) { requestAnimationFrame(loop); if (paused || testing || window.__manual) { last = 0; return; } const ms = last ? now - last : 16; last = now; tune(ms); step(Math.min(ms / 1000, 0.05)); draw(); }
applyBrush(); resize();
if (!window.__manual) await getReady();
step(0.016); draw(); document.body.classList.remove('loading'); document.body.classList.add('ready'); requestAnimationFrame(loop);

// Hooks for automated checks
window.storm = { painter, low, canal, lineAt: canalLine, skim, delta, braid, dam, sink, river, wake, glims, applyBrush, setBrush(s, d) { painter.finish.uniforms.strength.value = s; painter.finish.uniforms.drift.value = d; }, fall, melt, thaw, beginFall, get state() { return st; }, step, draw, begin, setTier, tune, speedTest, measure, recall, warmUp, get tier() { return tier; }, frameAt, currentX, currentY, wisps };
