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

const html = fs
  .readFileSync('index.html', 'utf8')
  .replace(/load\(\[([\s\S]*?)\]\);\n<\/script>/g, (_, list) => {
    const files = [...list.matchAll(/^\s+'([^'?]+)[^']*',$/gm)].map(m => m[1]);
    return (
      '</script>\n' +
      files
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
