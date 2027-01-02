'use strict';
// The single game state (G), and the snapshot the host sends to every phone.

const CLIENT_ID_KEY = 'buzz2026_client_id';
function getClientId() {
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = 'cl-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return 'cl-' + Math.random().toString(36).slice(2, 12);
  }
}

const G = {
  role: null,
  roomMode: 'family',
  roomCode: '',
  hostEpoch: 0,
  seq: 0,
  peer: null,
  conns: new Map(),
  hostConn: null,
  myId: getClientId(),
  myName: '',
  mySeatId: 0,
  selectedColor: BUZZ_COLORS[0],
  players: [],
  showMode: 'full6',
  roundIdx: 0,
  qInRound: 0,
  totalQShown: 0,
  usedQ: new Set(),
  phase: 'LOBBY',
  curQ: null,
  timer: 0,
  maxTime: 18,
  intv: null,
  hbIntv: null,
  paused: false,
  locked: false,
  readLocked: false,
  fastestId: null,
  bombHolderId: null,
  localPickIdx: null,
  answers: new Map(),
  wrongIds: new Set(),
  lastHbAt: 0,
  reconnTimer: null,
  reconnLeft: 15,
  wakeLock: null,
  nextQTimeout: null,
  interIntv: null,
  botTimeouts: [],
  wagers: new Map(),

  phraseSet: null,
  phraseGuessed: new Set(),
  // Players who must wait a moment after a mistake (bomb, hidden phrase).
  waiting: new Set(),
};

function clearScheduledTimers() {
  clearInterval(G.intv);
  G.intv = null;
  clearTimeout(G.nextQTimeout);
  G.nextQTimeout = null;
  clearInterval(G.interIntv);
  G.interIntv = null;
  G.botTimeouts.forEach(t => clearTimeout(t));
  G.botTimeouts = [];
}
function roomPeerId(code, epoch) {
  return `buzz-room-${code.toLowerCase()}-h${epoch}`;
}
function snapshotKey(code) {
  return `buzz_room_${code.toUpperCase()}`;
}
function getPhraseMask() {
  if (!G.phraseSet) return '';
  return G.phraseSet.phrase
    .split('')
    .map(ch => (ch === ' ' ? '  ' : G.phraseGuessed.has(ch) ? ch : '_'))
    .join(' ');
}
function buildSnapshot() {
  const rounds = getActiveRounds(),
    r = rounds[G.roundIdx] || ROUNDS[0];
  return {
    roomCode: G.roomCode,
    hostEpoch: G.hostEpoch,
    seq: ++G.seq,
    mode: G.roomMode,
    phase: G.phase,
    showMode: G.showMode,
    hostId: G.myId,
    retry: !!G.retry,
    wagerCat: G.phase === 'WAGER' ? G.curQ?.cat : undefined,
    roundIdx: G.roundIdx,
    qInRound: G.qInRound,
    totalQShown: G.totalQShown,
    hostLine: G.phase === 'REVEAL' ? $('hud-banner').textContent : '',
    round: { id: r.mode, short: r.short, name: r.name, theme: r.theme },
    question:
      G.curQ && !['WAGER', 'INTERMISSION', 'PODIUM', 'LOBBY'].includes(G.phase)
        ? {
            cat: G.curQ.cat,
            q: G.curQ.q,
            a: G.curQ.a,
            c: G.curQ.c,
            rank: G.curQ.rank,
            shares: G.curQ.shares,
            source: G.curQ.source,
          }
        : null,
    arcade: arcadeSnapshot(),
    phrase:
      G.phase === 'PHRASE_OPEN' && G.phraseSet
        ? {
            mask: getPhraseMask(),
            guessed: [...G.phraseGuessed],
            hint: G.phraseSet.hint,
            // Lets a phone that takes over find the phrase without sending it in plain sight.
            id: questionId({ q: G.phraseSet.phrase }),
          }
        : null,
    timer: G.timer,
    maxTime: G.maxTime,
    paused: G.paused,
    readLocked: G.readLocked,
    fastestId: G.fastestId,
    bombHolderId: G.bombHolderId,
    usedQ: [...G.usedQ],
    seats: G.players.map((p, i) => ({
      id: p.id,
      seatId: p.seatId ?? i,
      look: styleOf(p.look, i),
      name: p.name,
      color: p.color,
      score: p.score,
      isBot: !!p.isBot,
      connected: p.connected !== false,
      pick: G.answers.get(p.id)?.idx,
      answered: G.answers.has(p.id),
      stake: r.mode === 'wager' ? G.wagers.get(p.id) : undefined,
      waiting: G.waiting.has(p.id),
      wrong: G.wrongIds.has(p.id),
    })),
  };
}
function saveLocalSnapshot(snap) {
  if (snap && snap.roomCode)
    try {
      localStorage.setItem(snapshotKey(snap.roomCode), JSON.stringify(snap));
    } catch (e) {}
}
function bcast(msg) {
  G.conns.forEach(c => {
    if (c && c.open) c.send(msg);
  });
}
function sendStateSync() {
  mobileState();
  const snap = buildSnapshot();
  if (snap.arcade) showArcade(privateView(snap, G.myId));
  else {
    guideHost(snap);
    showBeat(snap);
  }
  saveLocalSnapshot(snap);
  for (const [id, c] of G.conns) if (c.open) c.send({ type: 'STATE_SYNC', seq: snap.seq, snapshot: privateView(snap, id) });
  const epEl = document.getElementById('dir-epoch');
  if (epEl) epEl.textContent = G.hostEpoch;
  const rcEl = document.getElementById('dir-room-code');
  if (rcEl) rcEl.textContent = G.roomCode;
}
async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator && G.role === 'host') G.wakeLock = await navigator.wakeLock.request('screen');
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && G.role === 'host') acquireWakeLock();
});
