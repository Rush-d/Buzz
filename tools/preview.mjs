// Renders characters up close, in the real studio light, without starting a match.
//   node tools/preview.mjs out.png                                       everyone
//   node tools/preview.mjs out.png '[{"i":1,"react":"correct"}]'         contestant 1, happy
// i: contestant 0 to 5, or 9 for the presenter. Optional: y (height aimed at), span (how much fits),
// a (turn), react, look (outfit choices), desk (true shows the lectern). Needs Playwright.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out = 'preview.png', list = '[{"i":9},{"i":0},{"i":1},{"i":2},{"i":3},{"i":4},{"i":5}]'] = process.argv.slice(2);
const page_ = path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html');
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
page.on('pageerror', e => console.error(e.message));
await page.goto(pathToFileURL(page_).href + '?room=PREVIEW');
const png = await page.evaluate(async shots => {
  await openStudio();
  await fetchParts(shots.filter(q => q.i !== 9).map(q => styleOf(q.look || {}, q.i)));
  const W = 480,
    H = 520,
    cols = Math.min(4, shots.length),
    R = Studio.renderer;
  Studio.exporting = true;
  R.setPixelRatio(1);
  R.setSize(W, H, false);
  Studio.dims = '';
  Studio.draw(W, H, 'host');
  Studio.draw = () => {};
  Studio.host.group.visible = false;
  const sheet = document.createElement('canvas');
  sheet.width = W * cols;
  sheet.height = H * Math.ceil(shots.length / cols);
  const g = sheet.getContext('2d'),
    cam = new T.PerspectiveCamera(22, W / H, 0.5, 90);
  shots.forEach((q, k) => {
    const host = q.i === 9;
    const a = host ? performer(Studio.scene, 4) : performer(Studio.scene, q.i, styleOf(q.look || {}, q.i), q.i);
    if (a.desk) a.desk.visible = !!q.desk;
    a.reaction = q.react || 'idle';
    a.reacted = performance.now() - (q.react === 'wrong' ? 1000 : 5000);
    moveActor(a, 1);
    a.group.rotation.y = q.a || 0;
    const y = q.y ?? 2.75;
    cam.position.set(0, y + 0.05, (q.span ?? 1.75) / 2 / Math.tan((11 * Math.PI) / 180));
    cam.lookAt(0, y, 0);
    R.setViewport(0, 0, W, H);
    R.render(Studio.scene, cam);
    g.drawImage(R.domElement, (k % cols) * W, Math.floor(k / cols) * H);
    removeStar(a);
  });
  return sheet.toDataURL('image/png');
}, JSON.parse(list));
fs.writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));
await browser.close();
console.log(out);
