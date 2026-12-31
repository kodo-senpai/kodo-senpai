import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8123;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(PORT, r));

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1040,520']
});
const page = await browser.newPage();
await page.setViewport({ width: 1040, height: 520, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${PORT}/scene.html`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.READY === true', { timeout: 120000 });

const mode = process.argv[2] || 'frames';
if (mode === 'test') {
  const t = Number(process.argv[3] || 0);
  await page.evaluate(tt => window.renderAt(tt), t);
  await page.screenshot({ path: 'test.png' });
  console.log('wrote test.png at t=' + t);
} else {
  const fps = Number(process.argv[3] || 20);
  const dur = Number(process.argv[4] || 6000);
  const outDir = process.argv[5] || 'frames';
  fs.mkdirSync(outDir, { recursive: true });
  const n = Math.round(fps * dur / 1000);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * dur;
    await page.evaluate(tt => window.renderAt(tt), t);
    await page.screenshot({ path: path.join(outDir, `f_${String(i).padStart(4, '0')}.png`) });
    if (i % 10 === 0) console.log('frame', i, '/', n);
  }
  console.log('done', n, 'frames');
}
await browser.close();
server.close();
