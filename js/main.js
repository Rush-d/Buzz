'use strict';
// Connects buttons and keys, then starts the game. Loads last.

document.getElementById('btn-open-host').addEventListener('click', openHostLobby);
document.getElementById('btn-open-join').addEventListener('click', () => {
  AudioSys.unlock();
  showView('view-join');
});
document.getElementById('btn-quick-demo').addEventListener('click', startQuickDemo);
document.getElementById('btn-add-bot').addEventListener('click', addBot);
document.getElementById('btn-start-match').addEventListener('click', startMatch);
document.getElementById('btn-rematch').addEventListener('click', startMatch);
document.getElementById('btn-home').addEventListener('click', () => {
  clearScheduledTimers();
  AudioSys.silence();
  Studio.setCam('crane');
  showView('view-start');
});
document.getElementById('btn-pause-home').addEventListener('click', () => {
  clearScheduledTimers();
  AudioSys.silence();
  G.paused = false;
  document.getElementById('pause-overlay').classList.add('hidden');
  Studio.setCam('crane');
  showView('view-start');
});
document.getElementById('btn-top-pause').addEventListener('click', togglePause);
document.getElementById('btn-pause-resume').addEventListener('click', togglePause);
document.getElementById('btn-reset-pool').addEventListener('click', resetSeen);
$('btn-test-voice').onclick = () => {
  AudioSys.unlock();
  if (!AudioSys.enabled) return toast('Ενεργοποίησε τον ήχο');
  const i = Cast.preview++ % Cast.lines.length;
  Cast.play(i);
  toast('🎙 ' + (i + 1) + '/' + Cast.lines.length + ' · ' + Cast.lines[i]);
};
document.getElementById('btn-lobby-test-audio').addEventListener('click', () => {
  AudioSys.unlock();
  AudioSys.sting('round');
  setTimeout(() => Cast.play(0), 600);
});
document.getElementById('btn-audio').addEventListener('click', () => {
  AudioSys.enabled = !AudioSys.enabled;
  document.getElementById('audio-ico').textContent = AudioSys.enabled ? '🔊' : '🔇';
});
document
  .getElementById('btn-stage-peek')
  .addEventListener('click', () => document.getElementById('ui-root').classList.toggle('stage-peek'));
document
  .getElementById('btn-director-toggle')
  .addEventListener('click', () => document.getElementById('director-drawer').classList.toggle('closed'));
document
  .getElementById('btn-director-close')
  .addEventListener('click', () => document.getElementById('director-drawer').classList.add('closed'));
document.getElementById('btn-copy-link').addEventListener('click', async () => {
  const url = roomInviteUrl();
  try {
    await navigator.clipboard.writeText(url);
    toast('📋 Η πρόσκληση αντιγράφηκε!');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      toast('📋 Η πρόσκληση αντιγράφηκε!');
    } catch (e2) {
      toast('Άνοιξε την πρόσκληση από το μενού κοινοποίησης.');
    }
    ta.remove();
  }
});
document.getElementById('btn-share-link').addEventListener('click', async () => {
  const url = roomInviteUrl();
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'BUZZ! 2026',
        text: `Έλα στο δωμάτιο ${G.roomCode}!`,
        ...(/^https?:/.test(url) ? { url } : {}),
      });
    } catch (e) {}
  } else {
    try {
      await navigator.clipboard.writeText(url);
      toast('📋 Ο σύνδεσμος πρόσκλησης αντιγράφηκε!');
    } catch (e) {
      toast('Χρησιμοποίησε το κουμπί Link.');
    }
  }
});
document.querySelectorAll('.dir-cam-btn').forEach(b => b.addEventListener('click', () => Studio.setCam(b.dataset.cam)));
document.getElementById('dir-repeat-audio').addEventListener('click', () => {
  if (G.curQ)
    AudioSys.speak(G.curQ.q + (G.surveySet && getActiveRounds()[G.roundIdx]?.mode === 'survey' ? '' : ' ' + G.curQ.a.join('. ')));
});
document.getElementById('dir-pause-btn').addEventListener('click', togglePause);
document.getElementById('dir-add-time').addEventListener('click', () => {
  G.timer += 10;
  G.maxTime = Math.max(G.maxTime, G.timer);
  updateTimerUI();
  toast('⏱️ +10 δευτερόλεπτα!');
  sendStateSync();
});
document.getElementById('dir-arm-now').addEventListener('click', () => {
  if (!G.curQ || G.phase !== 'READING') return;
  G.readLocked = false;
  G.phase = getActiveRounds()[G.roundIdx].mode === 'fastest' ? 'BUZZ_OPEN' : 'ANSWER_OPEN';
  document.getElementById('hud-read-lock').classList.add('hidden');
  document.querySelectorAll('#hud-left-col .ans-btn').forEach(b => (b.disabled = false));
  toast('🚨 Το Buzzer άνοιξε!');
  sendStateSync();
  startTimer();
});
document.getElementById('dir-reveal-now').addEventListener('click', () => {
  if (!['ANSWER_OPEN', 'BUZZ_OPEN', 'READING', 'PHRASE_OPEN'].includes(G.phase)) return;
  clearScheduledTimers();
  reveal();
});
document.getElementById('dir-skip-q').addEventListener('click', () => {
  clearScheduledTimers();
  nextQuestion();
});
document.querySelectorAll('.show-mode-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    G.showMode = btn.dataset.mode;
    document.querySelectorAll('.show-mode-btn').forEach(b => {
      const active = b.dataset.mode === G.showMode;
      b.className = active
        ? 'show-mode-btn rounded-xl px-2.5 py-1 text-[11px] font-black bg-cyan-500/30 border border-cyan-300 text-white'
        : 'show-mode-btn rounded-xl px-2.5 py-1 text-[11px] font-bold bg-white/5 border border-white/15 text-slate-300';
    });
  })
);
document.querySelectorAll('.wager-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    if (G.paused || G.phase !== 'WAGER') return;
    G.localWager = Number(btn.dataset.wager);
    G.players.forEach(p => G.wagers.set(p.id, G.localWager));
    document.getElementById('wager-bar').classList.add('hidden');
    document.getElementById('hud-left-col').classList.remove('hidden');
    beginActiveQuestion(getActiveRounds()[G.roundIdx], getActiveRounds());
  })
);
document.querySelectorAll('#hud-left-col .ans-btn').forEach(btn =>
  btn.addEventListener('click', () => {
    AudioSys.unlock();
    const idx = Number(btn.dataset.idx);
    const local = G.players.find(p => p.isLocal);
    if (!local || btn.disabled || G.paused || G.readLocked || G.phase !== 'ANSWER_OPEN') return;
    if (!['survey', 'bomb'].includes(getActiveRounds()[G.roundIdx].mode)) highlightLocalSelection(idx);
    navigator.vibrate?.(22);
    onAnswer(local.id, idx);
  })
);
document.getElementById('hud-red-buzzer').addEventListener('click', () => {
  AudioSys.unlock();
  const local = G.players.find(p => p.isLocal);
  if (local) onBuzz(local.id);
});
document.getElementById('btn-join-go').addEventListener('click', () => {
  AudioSys.unlock();
  const code = document.getElementById('join-code-input').value.trim().toUpperCase();
  const name = document.getElementById('join-name-input').value.trim() || 'Παίκτης';
  if (code.length !== 4) {
    document.getElementById('join-status').textContent = 'Βάλε σωστό κωδικό!';
    return;
  }
  G.role = 'player';
  G.seq = -1;
  G.roomCode = code;
  G.myName = name;
  G.hostEpoch = 0;
  document.getElementById('join-status').textContent = 'Σύνδεση...';
  connectGuest(code, 0);
});
document.getElementById('ctrl-buzzer').addEventListener('click', () => {
  AudioSys.unlock();
  AudioSys.buzz();
  if (navigator.vibrate) navigator.vibrate(60);
  if (G.hostConn && G.hostConn.open)
    G.hostConn.send({ type: 'BUZZ', clientId: G.myId, turn: G.remoteTurn, clientTs: Date.now() });
});
document.querySelectorAll('.ctrl-ans').forEach(b =>
  b.addEventListener('click', () => {
    AudioSys.unlock();
    AudioSys.lockIn();
    if (navigator.vibrate) navigator.vibrate(35);
    const pick = Number(b.dataset.idx);
    document.querySelectorAll('.ctrl-ans').forEach((x, i) => {
      x.disabled = true;
      if (i === pick) x.classList.add('ans-selected');
      else x.classList.add('ans-dimmed');
    });
    if (G.hostConn?.open) {
      $('ctrl-feedback').textContent = 'Στέλνεται…';
      G.hostConn.send({ type: 'ANSWER', clientId: G.myId, choiceIdx: pick, turn: G.turn14 });
    } else startHostRecovery();
  })
);

window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!document.getElementById('view-game-hud').classList.contains('hidden')) togglePause();
  } else if (e.code === 'Space') {
    if (G.paused) {
      e.preventDefault();
      togglePause();
      return;
    }
    const fastWrap = document.getElementById('hud-fastest-wrap');
    if (fastWrap && !fastWrap.classList.contains('hidden')) {
      e.preventDefault();
      const local = G.players.find(p => p.isLocal);
      if (local) onBuzz(local.id);
    }
  }
});

window.addEventListener('load', () => {
  loadSeen();
  initColorChips();
  if (!location.search.includes('room=')) studioBoot();
  const rm = new URLSearchParams(location.search).get('room');
  if (rm) {
    document.getElementById('join-code-input').value = rm.toUpperCase();
    showView('view-join');
  }
});
