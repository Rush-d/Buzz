'use strict';
// Screens, pause, player lists and the director panel.

function showView(id) {
  if (document.body.dataset.view !== id) {
    $('ui-root').scrollTop = 0;
    document.body.dataset.view = id;
  }
  if (id === 'view-start') {
    clearInterval(arenaClock);
    arena.hidden = true;
    arenaKey = '';
    generation++;
    Cast.stop();
    AudioSys.token = 0;
    window.speechSynthesis?.cancel();
    clearInterval(G.hbIntv);
    G.role = null;
    G.hostConn = null;
    G.phase = 'LOBBY';
    G.paused = false;
    G.lastHbAt = 0;
    hideReconnectOverlay();
    G.peer?.destroy();
    G.peer = null;
    G.conns.clear();
    G.wakeLock?.release();
    $('hud-room-pill').classList.add('hidden');
    $('director-drawer').classList.add('closed');
    $('intro').classList.add('hidden');
  }

  ['view-start', 'view-lobby', 'view-join', 'view-game-hud', 'view-controller', 'view-podium'].forEach(v =>
    document.getElementById(v).classList.toggle('hidden', v !== id)
  );
  const inGame = id === 'view-game-hud';
  document.getElementById('guest-stand-bg').classList.toggle('hidden', id !== 'view-controller');
  document.getElementById('hud-mode-pill').classList.toggle('hidden', id === 'view-start');
  document.getElementById('hud-mode-pill').textContent = G.roomMode === 'family' ? 'FAMILY' : 'VERSUS';
  document.getElementById('hud-round-pill').classList.toggle('hidden', !inGame);
  document.getElementById('hud-q-pill').classList.toggle('hidden', !inGame);
  document.getElementById('btn-top-pause').classList.toggle('hidden', !inGame);
  document.getElementById('btn-stage-peek').classList.toggle('hidden', !inGame);
  document.getElementById('btn-director-toggle').classList.toggle('hidden', G.role !== 'host' || id === 'view-start');
  document.getElementById('btn-home').classList.toggle('hidden', id === 'view-start');
  if (!inGame) {
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('intermission-overlay').classList.add('hidden');
    closeQuestionSpotlight();
  }
}
function togglePause() {
  if (G.phase === 'LOBBY' || G.phase === 'PODIUM') return;
  G.paused = !G.paused;
  document.getElementById('pause-overlay').classList.toggle('hidden', !G.paused);
  document.getElementById('top-pause-ico').textContent = G.paused ? '▶️' : '⏸️';
  document.getElementById('top-pause-txt').textContent = G.paused ? 'Συνέχεια' : 'Παύση';
  document.getElementById('dir-pause-btn').textContent = G.paused ? '▶️ Συνέχεια' : '⏸️ Παύση';
  sendStateSync();
  if (!G.paused && ['BUZZ_OPEN', 'ANSWER_OPEN'].includes(G.phase) && getActiveRounds()[G.roundIdx]?.mode !== 'survey')
    scheduleBots();
}
function makeCode() {
  const ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 4 }, () => ch[Math.floor(Math.random() * ch.length)]).join('');
}
function getActiveRounds() {
  const f = ROUNDS.find(r => r.mode === G.showMode);
  return f ? [{ ...f, count: f.count === 1 ? 1 : 4 }] : fullShow;
}
function renderPlayers() {
  roles();
  document.getElementById('lobby-count').textContent = G.players.length;
  const box = document.getElementById('lobby-players');
  box.innerHTML = '';
  G.players.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'rounded-2xl p-2 bg-slate-900/80 border border-white/15 flex items-center gap-2';
    el.innerHTML = `<span class="w-3 h-3 rounded-full shrink-0" style="background:${p.color}"></span><div class="min-w-0 flex-1"><div class="font-bold text-xs truncate">${p.name}</div><div class="text-[9px] text-slate-400">Seat ${i + 1} • ${looks[p.look?.face ?? i]}</div></div>`;
    if (p.isLocal) {
      el.classList.add('mine');
      el.querySelector('.truncate').textContent = p.name + ' • Εσύ';
    }
    if (!p.connected) el.querySelector('.truncate').textContent = p.name + ' • Εκτός';
    box.appendChild(el);
  });
  Studio.syncPodiums(G.players);
  renderRightRail();
  renderDirectorSeats();
}
function renderRightRail() {
  scoreboard();
}
function renderDirectorSeats() {
  const list = document.getElementById('dir-seats-list');
  if (!list) return;
  list.innerHTML = '';
  G.players.forEach(p => {
    const row = document.createElement('div');
    row.className = 'rounded-xl p-2 bg-slate-900/90 border border-white/10 flex items-center justify-between gap-1.5';
    row.innerHTML = `<div class="flex items-center gap-1.5 min-w-0"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${p.color}"></span><span class="text-[11px] font-bold truncate">${p.name}</span></div><div class="flex gap-1 shrink-0"><button data-pid="${p.id}" class="dir-buzz-btn rounded-lg bg-red-500/30 hover:bg-red-500/60 px-2 py-1 text-[9px] font-black">BUZZ</button>${!p.isBot && !p.isLocal ? `<button data-pid="${p.id}" class="dir-handoff-btn rounded-lg bg-cyan-500/30 hover:bg-cyan-500/60 px-2 py-1 text-[9px] font-black">→ Host</button>` : ''}</div>`;
    list.appendChild(row);
  });
  list.querySelectorAll('.dir-buzz-btn').forEach(b => b.addEventListener('click', () => onBuzz(b.dataset.pid)));
  list.querySelectorAll('.dir-handoff-btn').forEach(b => b.addEventListener('click', () => transferHostTo(b.dataset.pid)));
}
