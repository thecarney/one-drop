const { open } = require('./shot.js');
(async () => { const { p, close } = await open(); const y = +process.argv[2], tag = y > 0 ? 'snow' : 'rain';
  await p.addStyleTag({ content: '*{transition:none!important}' });
  await p.evaluate((y) => { const S = storm; S.begin(); S.state.s = 1990; S.state.gathered = 25; for (let i = 0; i < 40; i++) { S.state.ty = y; S.step(0.04); } S.state.fade = 0; S.draw(); }, y); await p.screenshot({ path: `${tag}1.png` });
  const n = await p.evaluate((y) => { const S = storm; let n = 0; while (S.state.mode === 'fly' && n++ < 900) { S.state.ty = y; S.step(0.04); } for (let i = 0; i < 70; i++) S.step(0.04); S.draw(); return [n, S.state.form]; }, y); await p.screenshot({ path: `${tag}2.png` });
  await p.evaluate(() => { for (let i = 0; i < 90; i++) storm.step(0.04); storm.draw(); }); await p.waitForTimeout(400); await p.screenshot({ path: `${tag}3.png` }); console.log(n, await p.evaluate(() => [storm.state.mode, document.getElementById('fate').textContent])); await close(); })();
