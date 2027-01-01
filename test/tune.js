// Pretend devices: each quality level has a fixed cost. Counts how often the picture quality changes.
const { open } = require('./shot.js'); const ok = (n, c, x = '') => console.log(c ? 'ok  ' : 'FAIL', n, JSON.stringify(x));
(async () => { const { p, close } = await open({ viewport: { width: 300, height: 220 } });
  const measure = (cost) => p.evaluate((c) => { localStorage.removeItem('storm-quality'); let n = 0; storm.measure((t) => { n++; return c[t]; }); return [storm.tier, storm.recall(), n, storm.state.mode]; }, cost);
  const fly = (cost, secs, floor = 16.7) => p.evaluate(([c, secs, floor]) => { let t = 0; const seen = [storm.tier]; while (t < secs * 1000) { const ms = Math.max(floor, c[storm.tier]); storm.tune(ms); t += ms; if (seen.at(-1) !== storm.tier) seen.push(storm.tier); } return seen; }, [cost, secs, floor]);
  let r = await measure([10, 9, 8, 6, 4]); ok('fast device picks highest', r[0] === 0 && r[1] === 0, r);
  const ipad = [40, 28, 18, 11, 8]; r = await measure(ipad); ok('tablet like the test iPad picks low before the title', r[0] === 3 && r[1] === 3 && r[3] === 'title', r); r = await fly(ipad, 120); ok('and never changes in flight', r.length === 1, r);
  r = await measure([90, 70, 50, 30, 20]); ok('slow device picks lowest', r[0] === 4, r);
  await measure([20, 16, 11, 8, 6]); r = await fly([50, 40, 30, 14, 10], 60); ok('steps down once if it slows', r.join() === '2,3' && await p.evaluate(() => storm.recall()) === 3, r);
  await measure([20, 16, 11, 8, 6]); r = await fly([20, 16, 11, 8, 6], 60, 33.3); ok('30-a-second power saving mode keeps its quality', r.at(-1) === 2 && r.length === 3, r);
  await close(); })().catch((e) => { console.log('ERR', e.message.slice(0, 500)); process.exit(1); });
