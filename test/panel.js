const { open } = require('./shot.js'); const ok = (n, c, x = '') => console.log(c ? 'ok  ' : 'FAIL', n, x);
(async () => { const { p, close } = await open({ viewport: { width: 1100, height: 700 } }); const u = () => p.evaluate(() => [storm.painter.finish.uniforms.strength.value, storm.painter.finish.uniforms.drift.value]);
  await p.evaluate(() => storm.setTier(4)); ok('defaults', (await u()).join() === '0.8,0.1', await u()); await p.click('#begin'); await p.click('#brush'); ok('panel opens', await p.isVisible('#panel'));
  await p.focus('#strength'); const tx = await p.evaluate(() => storm.state.tx); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowLeft'); await p.evaluate(() => { for (let i = 0; i < 10; i++) storm.step(0.03); }); ok('slider moves without steering', (await u())[0] === 0.6 && (await p.evaluate(() => storm.state.tx)) === tx, await u());
  await p.keyboard.press('b'); ok('B shows first version', (await u()).join() === '1,1'); await p.keyboard.press('b'); ok('B returns', (await u()).join() === '0.6,0.1');
  await p.click('#levels [data-t="0"]'); ok('quality pins', (await p.evaluate(() => storm.tier)) === 0); await p.click('#levels [data-t="4"]');
  await p.evaluate(() => { for (let i = 0; i < 40; i++) storm.step(0.04); storm.state.fade = 0; storm.draw(); }); await p.screenshot({ path: 'panel.png' });
  await p.reload(); await p.waitForFunction(() => window.storm); ok('settings remembered', (await u())[0] === 0.6); await close(); })().catch((e) => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
