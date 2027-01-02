// Plays the game in a headless browser: a full match against bots, and a two-phone room.
// node tools/smoke.mjs [page.html]   Needs Playwright (npm i playwright).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = process.argv[2] && path.resolve(process.argv[2]);
const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  mp3: 'audio/mpeg',
  webp: 'image/webp',
  woff2: 'font/woff2',
};
const server = http
  .createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = name === '/' ? target || path.join(root, 'index.html') : path.join(root, name);
    if (!file.startsWith(root) && file !== target) return res.writeHead(403).end();
    fs.readFile(file, (e, body) =>
      e
        ? res.writeHead(404).end()
        : res.writeHead(200, { 'Content-Type': TYPES[file.split('.').pop()] || 'text/plain' }).end(body)
    );
  })
  .listen(0);
await new Promise(r => server.on('listening', r));
const url = `http://localhost:${server.address().port}/`;
const errors = [];
const watch = (page, who) => {
  page.on('pageerror', e => errors.push(`${who}: ${e.stack}`));
  page.on('response', r => r.status() >= 400 && !r.url().includes('favicon') && errors.push(`${who}: ${r.status()} ${r.url()}`));
};
// Two tabs of one browser talk over BroadcastChannel in place of PeerJS, so no internet is needed.
const fakePeer = () => {
  class Emitter {
    handlers = {};
    on(name, f) {
      (this.handlers[name] ??= []).push(f);
    }
    emit(name, value) {
      (this.handlers[name] || []).forEach(f => f(value));
    }
  }
  const wire = new BroadcastChannel('peer');
  class Peer extends Emitter {
    constructor(id) {
      super();
      this.id = id || 'guest-' + Math.random();
      this.links = new Map();
      wire.addEventListener('message', ({ data: m }) => {
        if (m.to !== this.id) return;
        if (m.hello) {
          const c = this.link(m.from, m.link);
          this.emit('connection', c);
          wire.postMessage({ to: m.from, link: m.link, ready: true });
          c.emit('open');
        } else if (m.ready) this.links.get(m.link).emit('open');
        else this.links.get(m.link)?.emit('data', m.body);
      });
      queueMicrotask(() => this.emit('open', this.id));
    }
    link(other, link) {
      const c = Object.assign(new Emitter(), {
        open: true,
        peer: other,
        send: body => wire.postMessage({ to: other, link, body: JSON.parse(JSON.stringify(body)) }),
        close() {},
      });
      this.links.set(link, c);
      return c;
    }
    connect(id) {
      const link = String(Math.random()),
        c = this.link(id, link);
      wire.postMessage({ to: id, from: this.id, link, hello: true });
      return c;
    }
    destroy() {}
  }
  Object.defineProperty(window, 'Peer', { get: () => Peer, set() {} });
};
// Answers whatever is on screen, like an eager player.
const act = page =>
  page.evaluate(() => {
    const shown = el => el && el.offsetParent !== null && !el.disabled && getComputedStyle(el).pointerEvents !== 'none';
    const tap = sel => {
      const all = [...document.querySelectorAll(sel)].filter(shown);
      all[Math.floor(Math.random() * all.length)]?.click();
    };
    for (const sel of ['#openNow', '#btn-inter-continue', '.wager-btn', '#hud-red-buzzer', '#ctrl-buzzer', '#arcade button'])
      tap(sel);
    tap('#hud-left-col .ans-btn, #ctrl-ans-grid button');
    return {
      view: document.body.dataset.view,
      round: document.getElementById('hud-round-pill')?.textContent.trim() || '',
      question: document.getElementById('q-text').textContent,
      arcade: !document.getElementById('arcade').hidden,
    };
  });

const browser = await chromium.launch({ args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-webgl'] });
async function open(context, who, query = '') {
  const page = await context.newPage();
  watch(page, who);
  await page.clock.install();
  await page.goto(url + query);
  return page;
}
async function play(pages, label) {
  const rounds = [],
    questions = new Set();
  let bonus = false;
  for (let i = 0; i < 2400; i++) {
    let s;
    for (const p of pages) {
      await p.clock.runFor(400);
      const now = await act(p);
      s ??= now;
    }
    if (s.round && rounds.at(-1) !== s.round) rounds.push(s.round);
    questions.add(s.question);
    bonus ||= s.arcade;
    if (s.view === 'view-podium') {
      console.log(
        `${label}: reached the podium after ${questions.size} questions${bonus ? ', bonus rounds played' : ''}\n  ${rounds.join(' > ')}`
      );
      return;
    }
  }
  errors.push(`${label}: match did not finish; stuck at ${JSON.stringify(await act(pages[0]))}`);
}
async function solo() {
  const page = await open(await browser.newContext(), 'solo');
  await page.click('#btn-test-voice');
  await page.click('#btn-quick-demo');
  await play([page], 'Solo with bots');
}
async function phones() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(fakePeer);
  // Each phone has its own player id, although the tabs share storage.
  await context.addInitScript(() => {
    const get = Storage.prototype.getItem;
    const mine = 'cl-' + Math.random().toString(36).slice(2);
    Storage.prototype.getItem = function (k) {
      return /client/i.test(k) ? mine : get.call(this, k);
    };
  });
  // This host's phone never gets the 3D files. The match must run the same.
  await context.route(/three\.min|models\/|characters\/(?!looks)|studio\/(?!loader)/, r => r.abort());
  return context;
}
async function room() {
  const context = await phones();
  const host = await open(context, 'host');
  await host.click('#btn-open-host');
  await host.clock.runFor(1000);
  const code = (await host.textContent('#lobby-code')).trim();
  const guest = await open(context, 'guest', '?room=' + code);
  await guest.clock.runFor(500);
  await guest.evaluate(() => document.getElementById('btn-join-go').click());
  for (let i = 0; i < 4; i++) for (const p of [host, guest]) await p.clock.runFor(300);
  const seats = await host.locator('#lobby-players > div').count();
  if (seats < 2) errors.push(`room: guest did not join (${seats} seats)`);
  await host.evaluate(() => document.getElementById('btn-start-match').click());
  await play([host, guest], `Room ${code} with two phones`);
  if ((await guest.evaluate(() => document.body.dataset.view)) === 'view-join') errors.push('guest never left the join screen');
}
// The host's phone disappears in the middle of a turn, or hands the role over with the "→ Host" button.
// Another phone must carry on with the same turn.
async function takeover(mode, button = false) {
  const context = await phones(),
    label = `${button ? 'handover' : 'takeover'} in ${mode}`;
  const host = await open(context, label);
  await host.click('#btn-open-host');
  await host.evaluate(m => (G.showMode = m), mode);
  await host.clock.runFor(1000);
  const code = (await host.textContent('#lobby-code')).trim();
  const guests = [];
  for (let i = 0; i < 2; i++) {
    const guest = await open(context, label, '?room=' + code);
    await guest.clock.runFor(300);
    await guest.evaluate(() => document.getElementById('btn-join-go').click());
    for (let k = 0; k < 4; k++) for (const p of [host, guest]) await p.clock.runFor(200);
    guests.push(guest);
  }
  await host.evaluate(() => {
    AudioSys.enabled = false;
    startMatch();
  });
  await host.clock.runFor(900);
  const look = () => ({ phase: G.phase, turn: G.totalQShown, question: G.curQ?.q, mask: G.phraseSet && getPhraseMask() });
  if (mode === 'phrase') await host.evaluate(() => handlePhraseLetter(G.players[1].id, G.phraseSet.phrase[0]));
  const before = await host.evaluate(look);
  for (const p of guests) await p.clock.runFor(200);
  const [boss, other] = button ? guests.reverse() : guests;
  if (button) {
    const id = await boss.evaluate(() => G.myId);
    await host.evaluate(id => document.querySelector(`.dir-handoff-btn[data-pid="${id}"]`).click(), id);
    guests.push(host);
  } else await host.close();
  for (let i = 0; i < 60 && (await boss.evaluate(() => G.role)) !== 'host'; i++)
    for (const p of guests) await p.clock.runFor(500);
  await boss.clock.runFor(900);
  const after = await boss.evaluate(look);
  for (let i = 0; i < 4; i++) for (const p of guests) await p.clock.runFor(300);
  const online = await boss.evaluate(() => G.players.map(p => p.connected).join());
  if (online !== `${button},true,true`) errors.push(`${label}: wrong phones online (${online})`);
  // A bet is asked again with a new question, because the phones never knew the old one.
  const wanted = { phrase: ['phase', 'turn', 'mask'], wager: ['phase', 'turn'] }[mode] ?? ['turn', 'question'];
  if (!after.turn || wanted.some(k => before[k] !== after[k]))
    errors.push(`${label}: turn was not resumed: ${JSON.stringify([before, after])}`);
  for (let i = 0; i < 12; i++) for (const p of guests) await p.clock.runFor(500);
  if (await other.evaluate(() => !document.getElementById('reconnect-overlay').classList.contains('hidden')))
    errors.push(`${label}: the other phone is still reconnecting`);
  const roles = await Promise.all(guests.map(p => p.evaluate(() => G.role + ' ' + document.body.dataset.view)));
  if (button && roles.join() !== 'host view-game-hud,player view-controller,player view-controller')
    errors.push(`${label}: wrong roles (${roles.join()})`);
  await play(guests, label[0].toUpperCase() + label.slice(1));
}
try {
  await Promise.all([
    solo(),
    room(),
    ...['speed', 'wager', 'phrase', 'bomb'].map(m => takeover(m)),
    ...['speed', 'bomb'].map(m => takeover(m, true)),
  ]);
} finally {
  await browser.close();
  server.close();
}
if (errors.length) {
  console.error('\n' + [...new Set(errors)].join('\n'));
  process.exit(1);
}
console.log('No errors.');
