// your drop in every chapter, side by side
const { open } = require('./shot.js'); (async () => { const { p, close } = await open({ viewport: { width: 1000, height: 640 } }); await p.addStyleTag({ content: '.card,#levels,#hint,#meter{display:none!important}' }); let i = 0;
 const S = async (f) => { console.log(await p.evaluate(`(() => { const S = storm, go = (n) => { for (let i = 0; i < n; i++) S.step(0.0167); }; ${f}; S.state.fade = 0; S.draw(); return S.state.mode; })()`)); await p.screenshot({ path: `he-${i++}.png` }); };
 await S('S.setTier(1); S.begin(); go(900)'); await S("S.beginFall('snow'); go(1200)"); await S('S.thaw(); go(1500)'); await S('S.melt.s = 553; S.melt.y = -99; go(500)'); await S('S.sink(); go(1300)'); await S('S.wake(); S.river.t = 9; S.river.s = 200; go(400)');
 await close(); })().catch((e) => { console.log('ERR', e.message.slice(0, 900)); process.exit(1); });
