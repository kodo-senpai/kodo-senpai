import fs from 'node:fs';
import { PNG } from 'pngjs';
import gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc;

const dir = process.argv[2] || 'frames';
const out = process.argv[3] || 'contrib-3d.gif';
const fps = Number(process.argv[4] || 20);
const scale = Number(process.argv[5] || 1);

const files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort();
const frames = [];
let w = 0, h = 0;
for (const f of files) {
  const png = PNG.sync.read(fs.readFileSync(`${dir}/${f}`));
  if (!w) { w = png.width; h = png.height; }
  frames.push(png);
}
const ow = Math.round(w * scale), oh = Math.round(h * scale);

function down(png) {
  if (scale === 1) return new Uint8Array(png.data.buffer.slice(0));
  const src = png.data, dst = new Uint8Array(ow * oh * 4);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const x0 = Math.min(w - 1, Math.floor(x / scale)), y0 = Math.min(h - 1, Math.floor(y / scale));
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = Math.min(w - 1, x0 + dx), sy = Math.min(h - 1, y0 + dy);
        const i = (sy * w + sx) * 4;
        r += src[i]; g += src[i + 1]; b += src[i + 2]; n++;
      }
      const o = (y * ow + x) * 4;
      dst[o] = r / n; dst[o + 1] = g / n; dst[o + 2] = b / n; dst[o + 3] = 255;
    }
  }
  return dst;
}

const rgbFrames = frames.map(down);
const sample = [];
for (const i of [0, 15, 30, 45, 60, 75, 90, 105, 119]) {
  if (!rgbFrames[i]) continue;
  const f = rgbFrames[i];
  for (let p = 0; p < f.length; p += 4 * 7) sample.push(f[p], f[p + 1], f[p + 2], 255);
}
const palette = quantize(new Uint8Array(sample), 256, { format: 'rgb565' });
const gif = GIFEncoder();
for (let i = 0; i < rgbFrames.length; i++) {
  const idx = applyPalette(rgbFrames[i], palette, 'rgb565');
  gif.writeFrame(idx, ow, oh, { palette, delay: Math.round(1000 / fps), repeat: 0 });
  if (i % 20 === 0) console.log('encoded', i);
}
gif.finish();
fs.writeFileSync(out, gif.bytes());
console.log('wrote', out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB', ow + 'x' + oh, rgbFrames.length, 'frames');
