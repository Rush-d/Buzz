// Quick checks, no installs needed: node tools/check.mjs
// --fix updates the ?v= stamps in index.html after a big file changes.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const problems = [],
  read = f => fs.readFileSync(f, 'utf8'),
  bad = text => problems.push(text);
const walk = d =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));

// 1. Every file is loaded, exists, parses, and has an up to date stamp.
let html = read('index.html');
const listed = [...html.matchAll(/^\s+'((?:css|js|questions|vendor|assets)\/[^'?]+)(?:\?v=(\w+))?',$/gm)];
const files = listed.map(m => m[1]);
for (const [, file, stamp] of listed) {
  if (!fs.existsSync(file)) {
    bad(`index.html loads ${file}, which does not exist`);
    continue;
  }
  if (file.endsWith('.js'))
    try {
      new vm.Script(read(file), { filename: file });
    } catch (e) {
      bad(`${file}: ${e.stack.split('\n').slice(0, 3).join(' ')}`);
    }
  if (!stamp) continue;
  const now = createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8);
  if (now === stamp) continue;
  if (process.argv.includes('--fix')) html = html.replace(`${file}?v=${stamp}`, `${file}?v=${now}`);
  else bad(`${file} changed: run "node tools/check.mjs --fix"`);
}
// The wardrobe files share one stamp, and each must parse.
const PARTS = 'assets/models/parts';
const parts = walk(PARTS).sort(),
  hash = createHash('sha256');
for (const file of parts) {
  hash.update(read(file));
  try {
    new vm.Script(read(file), { filename: file });
  } catch (e) {
    bad(`${file}: ${e.message}`);
  }
}
const partStamp = html.match(/parts\/\*\.js\?v=(\w+)/)?.[1],
  partNow = hash.digest('hex').slice(0, 8);
if (partStamp !== partNow) {
  if (process.argv.includes('--fix')) html = html.replace(`parts/*.js?v=${partStamp}`, `parts/*.js?v=${partNow}`);
  else bad(`${PARTS} changed: run "node tools/check.mjs --fix"`);
}
if (html !== read('index.html')) fs.writeFileSync('index.html', html);
for (const file of ['css', 'js', 'questions'].flatMap(walk))
  if (!files.includes(file)) bad(`${file} is not loaded by index.html`);
if (new Set(files).size !== files.length) bad('index.html loads a file twice');

// 2. Questions.
const box = vm.createContext({ pools: {}, SETS: {} });
vm.runInContext('function addQuestions(pool, list) { (pools[pool] ??= []).push(...list); }', box);
const tidy = s =>
  String(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const seen = new Map(),
  menu = [...html.match(/<select id="pool8"[\s\S]*?<\/select>/)[0].matchAll(/value="(\w+)"/g)].map(m => m[1]);
for (const file of walk('questions')) {
  box.pools = {};
  try {
    vm.runInContext(read(file), box, { filename: file });
  } catch {
    continue;
  }
  for (const [pool, list] of Object.entries(box.pools)) {
    if (!menu.includes(pool)) bad(`${file}: pool "${pool}" is missing from the pool8 menu in index.html`);
    list.forEach((q, i) => {
      const at = `${file} #${i + 1} "${q?.q}"`;
      if (!q?.cat || !q.q) return bad(`${at}: needs cat and q`);
      if (!Array.isArray(q.a) || q.a.length !== 4 || q.a.some(a => typeof a !== 'string' || !a.trim()))
        return bad(`${at}: needs four answers`);
      if (new Set(q.a.map(a => a.trim())).size !== 4) bad(`${at}: two answers are the same`);
      if (![0, 1, 2, 3].includes(q.c)) bad(`${at}: c must be 0, 1, 2 or 3`);
      if (![1, 2, 3].includes(q.level)) bad(`${at}: level must be 1, 2 or 3`);
      if (seen.has(tidy(q.q))) bad(`${at}: same question as ${seen.get(tidy(q.q))}`);
      seen.set(tidy(q.q), at);
    });
    const levels = [1, 2, 3].map(n => list.filter(q => q.level === n).length);
    console.log(`${pool}: ${list.length} questions (${levels[0]} accessible, ${levels[1]} medium, ${levels[2]} hard)`);
  }
}
const sets = vm.runInContext('({SURVEY_SETS, PHRASE_SETS})', box);
for (const s of sets.SURVEY_SETS) {
  const at = `surveys.js "${s.q}"`;
  if (s.answers.length !== 5 || new Set(s.answers).size !== 5) bad(`${at}: needs five different answers`);
  if (!s.source || !/^https:/.test(s.url)) bad(`${at}: needs the source and url of the published figures`);
  if (s.shares && (s.shares.length !== 5 || s.shares.some((n, i) => i && n >= s.shares[i - 1])))
    bad(`${at}: needs five shares, highest first, without ties`);
  if (seen.has(tidy(s.q))) bad(`${at}: same question twice`);
  seen.set(tidy(s.q), at);
}
console.log(`surveys: ${sets.SURVEY_SETS.length}, phrases: ${sets.PHRASE_SETS.length}`);
for (const s of sets.PHRASE_SETS)
  if (!/^[Α-Ω ]+$/.test(s.phrase)) bad(`phrases.js "${s.phrase}": use capital Greek letters without accents`);

// 3. Each presenter line has its recording.
const voices = vm.runInNewContext(read('js/voice-lines.js') + ';VOICE_LINES').length;
for (let i = 0; i < voices; i++) {
  const f = `assets/voice/${String(i).padStart(2, '0')}.mp3`;
  if (!fs.existsSync(f)) bad(`${f} is missing`);
}

// 4. Each sound effect has its file, and no file is left over.
const sounds = vm.runInNewContext(read('js/audio.js') + ';SOUND_FILES', { VOICE_LINES: [] }).map(n => `assets/sounds/${n}.mp3`);
for (const f of sounds) if (!fs.existsSync(f)) bad(`${f} is missing`);
for (const f of walk('assets/sounds')) if (!sounds.includes(f)) bad(`${f} is not in SOUND_FILES in js/audio.js`);

if (problems.length) {
  console.error('\n' + problems.join('\n'));
  process.exit(1);
}
console.log('All good.');
