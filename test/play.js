// Real input checks: mouse, keys, touch, pause, sound, both endings, layout sizes.
const { open } = require('./shot.js'), which = process.argv[2];
const ok = (n, c, x = '') => console.log(c ? 'ok  ' : 'FAIL', n, x);
(async () => {
  const touch = which === 'touch', vp = touch ? { width: 1366, height: 1024 } : { width: 900, height: 560 };
  const { p, close } = await open({ viewport: vp, hasTouch: touch }); const S = (f, a) => p.evaluate(f, a), run = (n) => S((n) => { for (let i = 0; i < n; i++) storm.step(0.033); return { ...storm.state }; }, n);
  await S(() => storm.setTier(4));
  if (touch) {
    await p.touchscreen.tap(...await S(() => { const r = begin.getBoundingClientRect(); return [r.x + 20, r.y + 20]; })); ok('tap begins', (await S(() => storm.state.mode)) === 'fly');
    const c = await p.context().newCDPSession(p), t = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await t('touchStart', 600, 500); await t('touchMove', 650, 480); await t('touchMove', 900, 400); await p.waitForTimeout(3000); let s = await run(40); ok('drag right and up steers', s.x > 6 && s.y > 1, [s.x.toFixed(1), s.y.toFixed(1)]); await t('touchEnd');
    await t('touchStart', 700, 500); await t('touchMove', 300, 700); await p.waitForTimeout(3000); s = await run(40); ok('second drag left and down', s.x < 2 && s.y < 0, [s.x.toFixed(1), s.y.toFixed(1)]); await t('touchEnd');
    await S(() => { storm.state.fade = 0; storm.draw(); }); await p.screenshot({ path: 'ipad.png' });
    await p.setViewportSize({ width: 1024, height: 1366 }); await p.waitForTimeout(3000); await p.screenshot({ path: 'ipadp.png' }); ok('portrait has no overflow', await S(() => document.documentElement.scrollWidth <= innerWidth));
  } else {
    await p.click('#begin'); ok('click begins', (await S(() => storm.state.mode)) === 'fly');
    await p.mouse.move(850, 280); let s = await run(40); ok('mouse right', s.x > 12, s.x.toFixed(1)); await p.mouse.move(30, 60); s = await run(50); ok('mouse left and up', s.x < -12 && s.y > 6, [s.x.toFixed(1), s.y.toFixed(1)]); ok('bumper holds', Math.abs(s.x) < 25);
    await p.keyboard.down('ArrowRight'); s = await run(60); await p.keyboard.up('ArrowRight'); ok('arrow keys', s.x > 5, s.x.toFixed(1));
    await p.keyboard.press('p'); ok('pause', await S(() => document.body.classList.contains('paused'))); await p.keyboard.press('p'); ok('resume', await S(() => !document.body.classList.contains('paused')));
    await p.keyboard.press('m'); ok('mute', (await p.textContent('#sound')) === 'Sound off');
    const r = await S(() => { const o = {}; for (const [name, side] of [['follow', 0], ['drift', 1]]) { storm.begin(); const s = storm.state; let t = 0, hits = 0, last = 0; while (s.mode === 'fly' && t < 200) { if (!side) { s.tx = storm.currentX(s.s + 9) / 21; s.ty = s.s > 1720 ? 1 : storm.currentY(s.s + 9) / 12; } else { s.tx = 0; s.ty = s.s > 1720 ? -1 : 0; } storm.step(0.033); t += 0.033; if (s.dry > last) hits++; last = s.dry; } o[name] = { seconds: +t.toFixed(1), gathered: s.gathered, hits, form: s.form, total: storm.wisps.length }; } return o; });
    console.log(JSON.stringify(r)); ok('skill matters', r.follow.gathered > r.drift.gathered && r.follow.seconds < r.drift.seconds); ok('both endings', r.follow.form === 'snow' && r.drift.form === 'rain');
    ok('timing: real loop runs', await S(async () => { window.__manual = false; const a = storm.state.t; await new Promise((r) => setTimeout(r, 4000)); window.__manual = true; return storm.state.t > a; }));
  }
  await close();
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
