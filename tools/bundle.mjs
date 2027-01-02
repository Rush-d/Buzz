// Packs the whole game into one HTML file to send or open without a server:
// node tools/bundle.mjs [output]   (default: dist/squizz.html)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist/squizz.html'));
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const TYPES = { webp: 'image/webp', mp3: 'audio/mpeg', woff2: 'font/woff2' };
const data = f => `data:${TYPES[f.split('.').pop()]};base64,${fs.readFileSync(f).toString('base64')}`;
const inline = {};
for (const dir of ['portraits', 'voice', 'sounds'])
  for (const f of fs.readdirSync(`assets/${dir}`)) inline[`assets/${dir}/${f}`] = data(`assets/${dir}/${f}`);

const page = fs.readFileSync('index.html', 'utf8');
const stage = page.match(/const STAGE_FILES = \[([\s\S]*?)\];/)[1];
const html = page
  .replace(/load\(\[([\s\S]*?)\]\);\n<\/script>/g, (_, list) => {
    const files = [...list.matchAll(/^\s+'([^'?]+)[^']*',$/gm)].map(m => m[1]);
    // In one file there is nothing to load later: the 3D and the whole wardrobe follow the game.
    const later = list.includes('js/main.js')
      ? [
          ...[...stage.matchAll(/^\s+'([^'?]+)[^']*',$/gm)].map(m => m[1]),
          ...fs.readdirSync('assets/models/parts').map(f => `assets/models/parts/${f}`),
        ]
      : [];
    return (
      '</script>\n' +
      [...files, ...later]
        .map(f => {
          const text = fs.readFileSync(f, 'utf8');
          if (f.endsWith('.css'))
            return `<style>${text.replace(/url\(\.\.\/(assets\/[^)]+)\)/g, (_, a) => `url(${data(a)})`)}</style>`;
          return `<script>${text.replace(/<\/script/gi, '<\\/script')}</script>`;
        })
        .join('\n')
    );
  })
  .replace('</head>', () => `<script>window.INLINE_ASSETS=${JSON.stringify(inline)}</script>\n</head>`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`${out} (${(html.length / 1e6).toFixed(1)} MB)`);
