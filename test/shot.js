const { chromium } = require('playwright-core'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', process.env.SITE || '.'), mime = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
exports.open = async (opt = {}) => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 1120, height: 700 }, ...opt }); const p = await c.newPage();
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.route(/fonts\.g/, (r) => r.abort()); await p.addInitScript(() => { window.__manual = true; });
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.storm, null, { timeout: 60000 });
  return { b, p, close: async () => { await b.close(); srv.close(); } };
};
if (require.main === module) (async () => {
  const pts = process.argv.slice(2), { p, close } = await exports.open();
  await p.addStyleTag({content:".card{transition:none!important}"}); for (const a of pts) { const [s, y = 0, x = 0] = a.split(',').map(Number);
    await p.evaluate(([s, x, y]) => { const S = window.storm; if (s < 0) { for (let i = 0; i < 60; i++) S.step(0.05); S.state.fade = 0; } else { S.begin(); const t = S.state; t.s = s - 25; t.gathered = 18; t.speed = 30; for (let i = 0; i < 25; i++) { t.tx = x; t.ty = y; S.step(0.033); } t.fade = 0; } S.draw(); }, [s, x, y]);
    await p.screenshot({ path: `${__dirname}/s${a}.png`, timeout: 120000 }); }
  await close();
})();
