import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = 8126;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(PORT, r));

const sceneFile = process.env.SCENE || 'scene.html';
const W = Number(process.env.RW || 640), H = Number(process.env.RH || 320);

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${W},${H}`]
});
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://localhost:${PORT}/${sceneFile}${process.env.CARD ? '?card=' + process.env.CARD : ''}`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.READY === true', { timeout: 180000 });

const mode = process.argv[2] || 'frames';
if (mode === 'test') {
  const t = Number(process.argv[3] || 0);
  const out = process.env.OUT || 'test.png';
  await page.evaluate(tt => window.renderAt(tt), t);
  await page.screenshot({ path: out });
  console.log('wrote ' + out + ' at t=' + t);
} else {
  const fps = Number(process.argv[3] || 20);
  const dur = Number(process.argv[4] || 5000);
  const outDir = process.argv[5] || 'frames';
  const start = Number(process.argv[6] || 0);
  const endArg = process.argv[7];
  fs.mkdirSync(outDir, { recursive: true });
  const n = Math.round(fps * dur / 1000);
  const end = endArg ? Math.min(n, Number(endArg)) : n;
  const t0 = Date.now();
  for (let i = start; i < end; i++) {
    const t = (i / n) * dur;
    await page.evaluate(tt => window.renderAt(tt), t);
    await page.screenshot({ path: path.join(outDir, `f_${String(i).padStart(4, '0')}.png`) });
    if (i % 10 === 0) console.log('frame', i, '/', end, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  console.log('done', start, '..', end, 'of', n);
}
await browser.close();
server.close();
