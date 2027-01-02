'use strict';
// The match: rounds, next question, timer, bots, answers, scoring, end.

function startMatch() {
  if (!G.players.some(p => p.connected && !p.isBot)) return toast('Διάλεξε «Παίζω κι εγώ» ή σύνδεσε παίκτη.');
  $('view-game-hud').classList.toggle('presenter', !G.players.some(p => p.isLocal));
  generation++;
  Cast.stop();
  Cast.used.clear();
  lastRound = lastBeat = '';
  previous.clear();
  bloopers.length = recentLines.length = 0;
  lastLead = null;
  lineIndex = 0;
  G.lastTheft = null;
  PLAYER_COMEDY.clear();
  G.curQ = null;
  G.answers.clear();
  G.fastestId = null;
  G.readLocked = false;
  AudioSys.unlock();
  if (!G.players.length) return toast('Σύνδεσε παίκτη ή πρόσθεσε bot.');
  Studio.setCam('crane');
  G.players.forEach(p => {
    p.score = 0;
    Studio.setPodiumStatus(p.id, 0, 'ΕΤΟΙΜΟΣ', '#94a3b8');
  });
  clearScheduledTimers();
  G.roundIdx = 0;
  G.totalQShown = 0;
  G.wrongIds.clear();
  G.paused = false;
  document.getElementById('pause-overlay').classList.add('hidden');
  document.getElementById('top-pause-ico').textContent = '⏸️';
  document.getElementById('top-pause-txt').textContent = 'Παύση';
  G.bombHolderId = null;
  Studio.bombHolderId = null;
  Studio.confettiOn = false;
  Studio.confetti.visible = false;
  acquireWakeLock();
  AudioSys.silence();
  AudioSys.sting('opening');
  startRound();
}

function showIntermission(nextRound, onContinue) {
  clearScheduledTimers();
  closeQuestionSpotlight();
  G.phase = 'INTERMISSION';
  G.curQ = null;
  G.arcade = null;
  G.fastestId = null;
  G.readLocked = false;
  G.answers.clear();
  Studio.setCam('host');
  const ov = document.getElementById('intermission-overlay');
  document.getElementById('inter-badge').textContent = G.roundIdx === 0 ? 'ΕΝΑΡΞΗ ΕΚΠΟΜΠΗΣ' : `ΤΕΛΟΣ ΓΥΡΟΥ ${G.roundIdx}`;
  document.getElementById('inter-title').textContent = nextRound.name;
  document.getElementById('inter-desc').textContent = nextRound.intro;
  const scoresEl = document.getElementById('inter-scores');
  scoresEl.innerHTML = '';
  [...G.players]
    .sort((a, b) => b.score - a.score)
    .forEach((p, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
      const row = document.createElement('div');
      row.className = 'rounded-2xl px-3.5 py-2 bg-slate-900/85 border border-white/15 flex items-center justify-between';
      row.innerHTML = `<div class="flex items-center gap-2"><span>${medal}</span><span class="w-3 h-3 rounded-full" style="background:${p.color}"></span><span class="font-bold text-sm text-white">${p.name}</span></div><span class="font-black text-base text-yellow-400 tabular-nums">${p.score}</span>`;
      scoresEl.appendChild(row);
    });
  ov.classList.remove('hidden');
  let remaining = 5500;
  const bar = document.getElementById('inter-bar');
  bar.style.width = '100%';
  let advanced = false;
  const finish = () => {
    if (advanced || G.paused || G.phase !== 'INTERMISSION') return;
    advanced = true;
    clearInterval(G.interIntv);
    G.interIntv = null;
    ov.classList.add('hidden');
    onContinue();
  };
  document.getElementById('btn-inter-continue').onclick = finish;
  G.interIntv = setInterval(() => {
    if (G.paused) return;
    remaining -= 100;
    bar.style.width = `${Math.max(0, (remaining / 5500) * 100)}%`;
    if (remaining <= 0) finish();
  }, 100);
  sendStateSync();
  AudioSys.sting('round');
  G.botTimeouts.push(setTimeout(() => Cast.round(nextRound), 500));
}

function startRound() {
  const r = getActiveRounds()[G.roundIdx];
  if (!r) return endMatch();
  clearScheduledTimers();
  G.qInRound = 0;
  Studio.theme = r.theme;
  if (G.roundIdx > 0) showIntermission(r, () => nextQuestion());
  else {
    G.phase = 'READING';
    $('director-drawer').classList.add('closed');
    G.readLocked = true;
    Studio.setCam('host');
    if (Studio.camera && !document.body.classList.contains('lite')) {
      Studio.camera.position.copy(Studio.targetCamPos);
      Studio.curLook.copy(Studio.targetLook);
    }
    showView('view-game-hud');
    $('intro').textContent = r.name;
    $('intro').classList.remove('hidden');
    AudioSys.applause(4, 1, 1.9);
    sendStateSync();
    const firstRun = generation;
    let started = false;
    const enter = () => {
      if (firstRun !== generation || started || G.phase !== 'READING' || G.curQ) return;
      if (G.paused) {
        G.botTimeouts.push(setTimeout(enter, 200));
        return;
      }
      started = true;
      $('intro').classList.add('hidden');
      nextQuestion();
    };
    G.botTimeouts.push(setTimeout(enter, AudioSys.enabled ? 12500 : 640));
    const readIntro = () => Cast.round(r, enter);
    // The presenter starts on the last note of the opening music.
    if (AudioSys.enabled) G.botTimeouts.push(setTimeout(() => !started && Cast.play(0, readIntro), 2300));
    else readIntro();
  }
}

function nextQuestion() {
  if (G.role !== 'host') return;
  if (G.paused) {
    G.nextQTimeout = setTimeout(nextQuestion, 200);
    return;
  }
  clearScheduledTimers();
  Cast.stop();
  $('intro').classList.add('hidden');
  const rounds = getActiveRounds(),
    r = rounds[G.roundIdx];
  if (!r) return endMatch();
  if (G.qInRound >= r.count) {
    G.roundIdx++;
    return startRound();
  }
  G.retry = false;
  G.openInputs = null;
  G.arcade = null;
  G.bombHolderId = Studio.bombHolderId = null;
  G.qInRound++;
  G.totalQShown++;
  G.locked = false;
  G.fastestId = null;
  G.localPickIdx = null;
  G.paused = false;
  G.answers.clear();
  G.wrongIds.clear();
  G.maxTime = G.roomMode === 'family' ? r.timeFam : r.timeVer;
  G.timer = G.maxTime;
  clearInterval(G.intv);
  G.intv = null;
  $('keys').replaceChildren();
  setBanner(null);
  $('hud-read-lock').classList.add('hidden');
  updateTimerUI();
  Studio.podiums.forEach(p => {
    p.reaction = 'idle';
    p.comedyPose = null;
    Studio.setPodiumStatus(p.id, G.players.find(x => x.id === p.id)?.score || 0, 'ΕΤΟΙΜΟΣ', '#94a3b8');
  });
  $('fifth').classList.toggle('hidden', r.mode !== 'survey');
  G.lastTheft = null;
  document.getElementById('hud-lock-pill').classList.add('hidden');
  document.getElementById('wager-bar').classList.add('hidden');
  document.getElementById('hud-fastest-wrap').classList.add('hidden');
  document.getElementById('tv-extra-board').classList.add('hidden');
  document.getElementById('hud-left-col').classList.remove('hidden');
  showView('view-game-hud');
  document.getElementById('hud-round-pill').textContent = r.short;
  document.getElementById('hud-q-pill').textContent = `${G.totalQShown}/${rounds.reduce((s, x) => s + x.count, 0)}`;

  if (r.mode === 'survey') {
    G.surveySet = SURVEY_SETS[Math.floor(Math.random() * SURVEY_SETS.length)];
    AudioSys.speak(G.surveySet.q);
    G.surveyFound = G.surveySet.answers.map(() => false);
    G.phase = 'ANSWER_OPEN';
    G.readLocked = false;
    G.curQ = { cat: G.surveySet.cat, q: G.surveySet.q, a: G.surveySet.answers, c: 0 };
    document.getElementById('q-cat').textContent = G.surveySet.cat;
    document.getElementById('q-text').textContent = G.surveySet.q;
    const board = document.getElementById('tv-extra-board');
    board.classList.remove('hidden');
    board.innerHTML = G.surveySet.answers
      .map(
        (ans, idx) =>
          `<span class="px-3 py-1 rounded-xl bg-slate-900/90 border border-cyan-400/40 text-xs font-black text-cyan-200">${idx + 1}. ???</span>`
      )
      .join('');
    document.querySelectorAll('#hud-left-col .ans-btn').forEach((btn, i) => {
      btn.disabled = false;
      btn.classList.remove('ans-correct', 'ans-wrong', 'ans-wrong-pick', 'ans-selected', 'ans-dimmed');
      btn.querySelector('.ans-label').textContent = `${BUZZ_SHAPES[i]} ${G.surveySet.answers[i]}`;
      btn.querySelector('.ans-state').textContent = '';
    });
    Studio.setCam('question');
    renderRightRail();
    sendStateSync();
    startTimer();
    return;
  }

  if (r.mode === 'phrase') {
    G.phraseSet = PHRASE_SETS[Math.floor(Math.random() * PHRASE_SETS.length)];
    G.phraseGuessed = new Set();
    G.phase = 'PHRASE_OPEN';
    G.readLocked = false;
    G.curQ = null;
    document.getElementById('q-cat').textContent = G.phraseSet.cat;
    document.getElementById('q-text').textContent = `🎡 ${getPhraseMask()}`;
    document.getElementById('hud-left-col').classList.add('hidden');
    setBanner(`Κατηγορία: ${G.phraseSet.hint}`);
    AudioSys.speak('Βρες τη φράση. ' + G.phraseSet.hint);
    if (G.players.some(p => p.isLocal)) buildLetterGrid([], true);
    Studio.setCam('question');
    renderRightRail();
    sendStateSync();
    startTimer();
    return;
  }

  G.curQ = pickQ();
  if (r.mode === 'wager') {
    G.wagers.clear();
    G.readLocked = false;
    G.phase = 'WAGER';
    Cast.play(11);
    document.getElementById('q-cat').textContent = r.short;
    document.getElementById('q-text').textContent = 'Πόσους βαθμούς ποντάρετε για την επόμενη ερώτηση;';
    document.getElementById('wager-bar').classList.remove('hidden');
    document.getElementById('hud-left-col').classList.add('hidden');
    Studio.setCam('host');
    renderRightRail();
    sendStateSync();
    return;
  }
  beginActiveQuestion(r, rounds);
}

function handlePhraseLetter(pid, letter) {
  if (G.paused || !GREEK_LETTERS.includes(letter)) return;
  if (G.phase !== 'PHRASE_OPEN' || !G.phraseSet || G.phraseGuessed.has(letter)) return;
  G.phraseGuessed.add(letter);
  const p = G.players.find(x => x.id === pid);
  const hits = G.phraseSet.phrase.split('').filter(c => c === letter).length;
  AudioSys.speak(letter + (hits ? '! ' + hits + ' φορές.' : '! Δεν υπάρχει.'));
  if (hits > 0) {
    if (p) {
      p.score += hits * 100;
      Studio.spawnPopup(pid, `+${hits * 100} ✓`, '#4ade80');
      Studio.react(pid, 'correct');
    }
    AudioSys.correct();
  } else {
    Studio.react(pid, 'wrong');
    AudioSys.wrong();
  }
  document.getElementById('q-text').textContent = `🎡 ${getPhraseMask()}`;
  const solved = G.phraseSet.phrase.split('').every(c => c === ' ' || G.phraseGuessed.has(c));
  if (solved) {
    clearInterval(G.intv);
    G.locked = true;
    G.phase = 'REVEAL';
    setBanner(`🏆 Λύθηκε: ${G.phraseSet.phrase}`);
    AudioSys.speak('Σωστά! ' + G.phraseSet.phrase);
    AudioSys.applause(2.4, 0.8);
    sendStateSync();
    renderRightRail();
    G.nextQTimeout = setTimeout(() => nextQuestion(), 3200);
    return;
  }
  renderRightRail();
  sendStateSync();
}

function beginActiveQuestion(r, rounds) {
  if (r.mode === 'bomb') {
    const eligible = G.players.filter(p => p.connected),
      holder = eligible[Math.floor(Math.random() * eligible.length)] || G.players[0];
    G.bombHolderId = holder.id;
    Studio.bombHolderId = holder.id;
    Studio.react(holder.id, 'bomb');
    setBanner(`💣 Η ΒΟΜΒΑ ΕΙΝΑΙ ΣΤΟΝ/ΣΤΗΝ ${holder.name}!`);
  } else {
    G.bombHolderId = null;
    Studio.bombHolderId = null;
    setBanner(r.mode === 'fastest' ? '🚨 ΠΑΤΑ ΠΡΩΤΟΣ ΤΟ ΚΟΚΚΙΝΟ BUZZER!' : null);
  }
  document.getElementById('hud-fastest-wrap').classList.toggle('hidden', r.mode !== 'fastest');
  showView('view-game-hud');
  Studio.setCam('q_intro');
  document.getElementById('hud-round-pill').textContent = r.short;
  document.getElementById('hud-q-pill').textContent = `${G.totalQShown}/${rounds.reduce((s, x) => s + x.count, 0)}`;
  document.getElementById('q-cat').textContent = G.curQ.cat;
  document.getElementById('q-text').textContent = G.curQ.q;
  updateTimerUI();
  G.readLocked = G.roomMode === 'family' && AudioSys.enabled;
  G.phase = G.readLocked ? 'READING' : r.mode === 'fastest' ? 'BUZZ_OPEN' : 'ANSWER_OPEN';
  document.getElementById('hud-read-lock').classList.toggle('hidden', !G.readLocked);
  document.querySelectorAll('#hud-left-col .ans-btn').forEach((btn, i) => {
    btn.disabled = G.readLocked;
    btn.classList.remove('ans-correct', 'ans-wrong', 'ans-wrong-pick', 'ans-selected', 'ans-dimmed', 'ans-pop-in');
    btn.style.animationDelay = `${i * 55}ms`;
    void btn.offsetWidth;
    btn.classList.add('ans-pop-in');
    btn.querySelector('.ans-label').textContent = `${BUZZ_SHAPES[i]} ${G.curQ.a[i]}`;
    btn.querySelector('.ans-state').textContent = '';
  });
  if (!calm)
    $('q-text').animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 340 }
    );
  renderRightRail();
  sendStateSync();
  const id = G.totalQShown,
    run = generation;
  let armed = false;
  const armInputs = () => {
    if (run !== generation || armed || (G.intv && G.phase !== 'READING' && G.roomMode === 'family')) return;
    if (G.paused) {
      G.botTimeouts.push(setTimeout(armInputs, 250));
      return;
    }
    if (G.totalQShown !== id || G.locked || G.role !== 'host' || !['READING', 'ANSWER_OPEN', 'BUZZ_OPEN'].includes(G.phase))
      return;
    armed = true;
    G.readLocked = false;
    G.phase = r.mode === 'fastest' ? 'BUZZ_OPEN' : 'ANSWER_OPEN';
    document.getElementById('hud-read-lock').classList.add('hidden');
    document.querySelectorAll('#hud-left-col .ans-btn').forEach(b => (b.disabled = false));
    sendStateSync();
    startTimer();
    scheduleBots();
  };
  G.openInputs = armInputs;
  if (G.readLocked) G.botTimeouts.push(setTimeout(armInputs, 12500));
  if (
    G.bombHolderId &&
    !AudioSys.voice &&
    AudioSys.enabled &&
    (!window.speechSynthesis || window.speechSynthesis.getVoices().length > 0)
  ) {
    if (G.readLocked) Cast.play(13, armInputs);
    else {
      Cast.play(13);
      armInputs();
    }
    return;
  }
  const read = (G.bombHolderId ? (G.players.find(p => p.id === G.bombHolderId)?.name || '') + '. ' : '') + G.curQ.q;
  if (G.readLocked) AudioSys.speak(read + ' ' + G.curQ.a.join('. ') + '.', () => setTimeout(armInputs, 450));
  else {
    AudioSys.speak(read);
    armInputs();
  }
}
function setBanner(text) {
  const w = document.getElementById('hud-banner-wrap');
  if (!text) {
    w.classList.add('hidden');
    return;
  }
  w.classList.remove('hidden');
  document.getElementById('hud-banner').textContent = text;
}
function updateTimerUI() {
  if (G.bombHolderId) $('stage').dataset.fuse = Math.ceil(Math.max(0, G.timer));
  $('view-game-hud').dataset.urgent = G.timer <= 4 && G.timer > 0;
  const pct = Math.max(0, G.timer / G.maxTime);
  document.getElementById('q-progress-fill').style.width = `${pct * 100}%`;
  document.getElementById('q-timer-txt').textContent = Math.ceil(Math.max(0, G.timer));
  const ring = document.getElementById('q-ring-circle');
  if (ring) {
    ring.style.strokeDashoffset = 125.66 * (1 - pct);
    ring.style.stroke = pct < 0.3 ? '#ef4444' : pct < 0.6 ? '#facc15' : '#38bdf8';
  }
}
function startTimer() {
  clearInterval(G.intv);
  G.intv = setInterval(() => {
    if (G.paused || G.locked) return;
    G.timer -= 0.25;
    updateTimerUI();
    if (G.bombHolderId && G.timer === 3) Cast.play(17);
    else if (G.bombHolderId && G.timer === 5 && !Cast.current && !window.speechSynthesis?.speaking) Cast.play(14);
    const r = getActiveRounds()[G.roundIdx];
    if (Math.abs(G.timer - Math.round(G.timer)) < 0.13 && G.timer > 0 && (r.mode === 'bomb' || G.timer <= 4)) {
      AudioSys.tick(G.timer <= 4);
    }
    if (G.timer <= 0) {
      clearInterval(G.intv);
      if (G.phase === 'PHRASE_OPEN') {
        setBanner('Η φράση ήταν: ' + G.phraseSet.phrase);
        AudioSys.speak(G.phraseSet.phrase);
        G.locked = true;
        G.phase = 'REVEAL';
        sendStateSync();
        G.nextQTimeout = setTimeout(() => nextQuestion(), 2800);
        return;
      }
      if (r.mode === 'bomb' && G.bombHolderId) {
        const p = G.players.find(x => x.id === G.bombHolderId);
        if (p) {
          const pen = G.roomMode === 'family' ? 0 : 300;
          p.score = Math.max(0, p.score - pen);
          G.wrongIds.add(p.id);
          Studio.react(p.id, 'wrong');
          Studio.spawnPopup(p.id, pen ? `ΜΠΟΥΜ! -${pen}` : 'ΜΠΟΥΜ!', '#ef4444');
          Studio.setPodiumStatus(p.id, p.score, 'ΜΠΟΥΜ!', '#ef4444');
          Studio.blastAt = performance.now();
          if (!calm) {
            const fl = document.createElement('i');
            fl.className = 'boom10';
            $('stage').append(fl);
            setTimeout(() => fl.remove(), 560);
            $('stage').animate(
              [
                { transform: 'translateX(0)' },
                { transform: 'translateX(5px)' },
                { transform: 'translateX(-4px)' },
                { transform: 'translateX(0)' },
              ],
              { duration: 225 }
            );
          }
          AudioSys.boom();
          Cast.play(18);
        }
        G.bombHolderId = null;
        Studio.bombHolderId = null;
        G.locked = true;
        G.phase = 'REVEAL';
        setBanner('ΜΠΟΥΜ! ' + (p?.name || ''));
        renderRightRail();
        sendStateSync();
        clearTimeout(G.nextQTimeout);
        G.nextQTimeout = setTimeout(() => nextQuestion(), 3000);
      } else {
        if (G.curQ && G.answers.size === 0) AudioSys.speak(narratorLine('silence'));
        reveal();
      }
    }
  }, 250);
}
function scheduleBots() {
  G.botTimeouts.forEach(t => clearTimeout(t));
  G.botTimeouts = [];
  const r = getActiveRounds()[G.roundIdx];
  if (!r || r.mode === 'phrase') return;
  G.players
    .filter(p => p.isBot)
    .forEach(bot => {
      const delay = (G.roomMode === 'family' ? 3500 : 2500) + Math.random() * 4000;
      const tid = setTimeout(() => {
        if (G.locked || G.paused || !G.curQ) return;
        if (r.mode === 'fastest') {
          if (!G.fastestId || G.fastestId === bot.id) {
            if (!G.fastestId) onBuzz(bot.id);
            const tid2 = setTimeout(() => {
              if (!G.paused && !G.locked && G.fastestId === bot.id)
                onAnswer(bot.id, Math.random() < 0.62 ? G.curQ.c : Math.floor(Math.random() * 4));
            }, 1100);
            G.botTimeouts.push(tid2);
          }
        } else if (r.mode === 'bomb') {
          if (G.bombHolderId === bot.id) onAnswer(bot.id, Math.random() < 0.68 ? G.curQ.c : Math.floor(Math.random() * 4));
        } else onAnswer(bot.id, Math.random() < 0.62 ? G.curQ.c : Math.floor(Math.random() * 4));
      }, delay);
      G.botTimeouts.push(tid);
    });
}
function onBuzz(pid) {
  const r = getActiveRounds()[G.roundIdx],
    conn = G.conns.get(pid);
  if (G.readLocked) {
    if (conn && conn.open) conn.send({ type: 'LOCK_ACK', accepted: false, reason: 'too_early' });
    return;
  }
  if (G.paused || G.phase !== 'BUZZ_OPEN' || r.mode !== 'fastest' || G.locked || G.fastestId) {
    if (conn && conn.open) conn.send({ type: 'LOCK_ACK', accepted: false, reason: 'locked_by_other' });
    return;
  }
  G.fastestId = pid;
  G.phase = 'ANSWER_OPEN';
  const p = G.players.find(x => x.id === pid);
  if (!p) return;
  closeQuestionSpotlight();
  document.getElementById('hud-fastest-wrap').classList.add('hidden');
  if (conn && conn.open) conn.send({ type: 'LOCK_ACK', accepted: true, reason: 'ok' });
  comedyStats(p).buzzes++;
  AudioSys.buzz();
  Studio.react(pid, 'buzz');
  Studio.setCam('focus');
  Studio.setPodiumStatus(pid, p.score, 'BUZZ! ⚡', '#facc15');
  Studio.setCam('focus');
  setBanner(`⚡ ΠΑΤΗΣΕ ΠΡΩΤΟΣ: ${p.name}!`);
  sendStateSync();
  AudioSys.speak(`${p.name}, απάντησε!`);
}
function highlightLocalSelection(idx) {
  G.localPickIdx = idx;
  document.getElementById('hud-lock-pill').classList.remove('hidden');
  document.querySelectorAll('#hud-left-col .ans-btn').forEach((btn, i) => {
    btn.disabled = true;
    if (i === idx) {
      btn.classList.add('ans-selected');
      btn.querySelector('.ans-state').textContent = '✓ ΕΠΙΛΕΧΘΗΚΕ';
    } else btn.classList.add('ans-dimmed');
  });
  AudioSys.lockIn();
}
function onAnswer(pid, idx) {
  if (
    G.paused ||
    G.phase !== 'ANSWER_OPEN' ||
    !Number.isInteger(idx) ||
    idx < 0 ||
    idx >= G.curQ?.a.length ||
    G.locked ||
    G.readLocked ||
    !G.curQ
  )
    return;
  const r = getActiveRounds()[G.roundIdx],
    pObj = G.players.find(x => x.id === pid),
    conn = G.conns.get(pid);
  if (r.mode === 'survey') {
    if (G.surveySet && !G.surveyFound[idx]) {
      G.surveyFound[idx] = true;
      AudioSys.speak(G.surveySet.answers[idx]);
      if (pObj) {
        pObj.score += 150;
        Studio.react(pid, 'correct');
        Studio.spawnPopup(pid, '+150 5x5', '#4ade80');
      }
      const board = document.getElementById('tv-extra-board');
      board.innerHTML = G.surveySet.answers
        .map(
          (ans, i) =>
            `<span class="px-3 py-1 rounded-xl ${G.surveyFound[i] ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200' : 'bg-slate-900/90 border-cyan-400/40 text-cyan-200'} border text-xs font-black">${i + 1}. ${G.surveyFound[i] ? ans : '???'}</span>`
        )
        .join('');
      AudioSys.correct();
      renderRightRail();
      sendStateSync();
      if (G.surveyFound.every(Boolean)) reveal();
    }
    return;
  }
  if (r.mode === 'bomb') {
    if (pid !== G.bombHolderId) return;
    G.retry = false;
    if (idx === G.curQ.c) {
      if (conn && conn.open) conn.send({ type: 'LOCK_ACK', accepted: true, reason: 'ok' });
      AudioSys.correct();
      Studio.react(pid, 'correct');
      Studio.spawnPopup(pid, 'ΣΩΣΤΟ! ✓', '#4ade80');
      const others = G.players.filter(x => x.id !== pid && x.connected),
        next = others[Math.floor(Math.random() * others.length)] || G.players[0];
      G.bombHolderId = next.id;
      Studio.bombHolderId = next.id;
      Studio.react(next.id, 'bomb');
      G.curQ = pickQ();
      G.localPickIdx = null;
      document.getElementById('q-text').textContent = G.curQ.q;
      document.querySelectorAll('#hud-left-col .ans-btn').forEach((b, i) => {
        b.disabled = false;
        b.classList.remove('ans-selected', 'ans-dimmed');
        b.querySelector('.ans-label').textContent = `${BUZZ_SHAPES[i]} ${G.curQ.a[i]}`;
        b.querySelector('.ans-state').textContent = '';
      });
      G.timer = Math.min(G.maxTime, Math.max(4, G.timer + 0.75));
      $('q-cat').textContent = G.curQ.cat;
      updateTimerUI();
      renderRightRail();
      setBanner(`✅ Σωστό! Η βόμβα πέταξε στον/στην ${next.name}!`);
      if (!AudioSys.voice && (!window.speechSynthesis || window.speechSynthesis.getVoices().length > 0)) Cast.play(15);
      else AudioSys.speak(next.name + '. ' + G.curQ.q);
      sendStateSync();
      scheduleBots();
    } else {
      AudioSys.wrong();
      Studio.react(pid, 'wrong');
      G.retry = true;
      sendStateSync();
      if (G.timer > 3 && !Cast.current) Cast.play(16);
    }
    return;
  }
  if (r.mode === 'fastest' && G.fastestId !== pid) return;
  if (r.mode === 'fastest') G.fastestId = pid;
  if (G.answers.has(pid)) return;
  G.answers.set(pid, { idx, timeLeft: G.timer });
  if (conn && conn.open) conn.send({ type: 'LOCK_ACK', accepted: true, reason: 'ok' });
  if (pObj) {
    Studio.setPodiumStatus(pid, pObj.score, 'ΚΛΕΙΔΩΣΕ ✓', '#38bdf8');
    if (r.mode !== 'fastest') Studio.react(pid, 'locked');
  }
  renderRightRail();
  sendStateSync();
  if (r.mode === 'fastest' || G.players.every(p => !p.connected || G.answers.has(p.id))) {
    clearInterval(G.intv);
    reveal();
  }
}
function reveal() {
  if (!G.locked && G.curQ && bonusModes.includes(getActiveRounds()[G.roundIdx]?.mode)) return openChoice();
  if (G.locked) return;
  clearInterval(G.intv);
  G.readLocked = false;
  $('hud-read-lock').classList.add('hidden');
  $('view-game-hud').dataset.urgent = false;
  G.locked = true;
  G.phase = 'REVEAL';
  const r = getActiveRounds()[G.roundIdx],
    correct = G.curQ ? G.curQ.c : 0;
  let anyOk = false;
  if (r.mode === 'survey') {
    clearInterval(G.intv);
    AudioSys.speak('Βρήκατε ' + G.surveyFound.filter(Boolean).length + ' στα πέντε!');
    if (G.surveyFound.filter(Boolean).length >= 3) AudioSys.applause(2.4, 0.8);
    setBanner('Βρέθηκαν ' + G.surveyFound.filter(Boolean).length + ' από 5 απαντήσεις!');
    document.querySelectorAll('#hud-left-col button').forEach(b => (b.disabled = true));
    sendStateSync();
    G.nextQTimeout = setTimeout(nextQuestion, 2800);
    return;
  }

  document.getElementById('hud-fastest-wrap').classList.add('hidden');
  if (G.curQ) {
    document.querySelectorAll('#hud-left-col .ans-btn').forEach((btn, i) => {
      btn.disabled = true;
      btn.classList.remove('ans-dimmed', 'ans-selected');
      if (i === correct) {
        btn.classList.add('ans-correct');
        btn.querySelector('.ans-state').textContent = '✓ ΣΩΣΤΟ';
      } else if (i === G.localPickIdx && G.localPickIdx !== correct) {
        btn.classList.add('ans-wrong-pick');
        btn.querySelector('.ans-state').textContent = '✕ ΛΑΘΟΣ';
      } else btn.classList.add('ans-wrong');
    });
  }
  G.players.forEach(p => {
    const ans = G.answers.get(p.id);
    if (!ans) return;
    const cs = comedyStats(p);
    cs.rounds++;
    if (ans.idx === correct) {
      cs.right++;
      cs.streak++;
      cs.best = Math.max(cs.best, cs.streak);
      cs.last = 'correct';
      anyOk = true;
      let pts = 300;
      if (r.mode === 'speed') pts = 150 + Math.round((ans.timeLeft / G.maxTime) * 150);
      if (r.mode === 'fastest') pts = 500;
      if (r.mode === 'wager') pts = G.wagers.get(p.id) ?? (p.isLocal ? G.localWager : 250);
      if (r.mode === 'final') pts = 600;
      if (r.mode === 'steal') {
        pts = 400;
        const leader = [...G.players].filter(x => x.id !== p.id).sort((a, b) => b.score - a.score)[0];
        if (leader && leader.score > 0) {
          const stolen = Math.min(200, leader.score);
          G.lastTheft = { from: leader, to: p, points: stolen };
          leader.score -= stolen;
          pts += stolen;
          Studio.spawnPopup(leader.id, `-${stolen} ΚΛΟΠΗ`, '#f87171');
        }
      }
      p.score += pts;
      Studio.react(p.id, 'correct');
      Studio.spawnPopup(p.id, `+${pts}!`, '#4ade80');
      Studio.setPodiumStatus(p.id, p.score, `+${pts} ΣΩΣΤΟ!`, '#4ade80');
    } else {
      cs.wrong++;
      cs.streak = 0;
      cs.last = 'wrong';
      G.wrongIds.add(p.id);
      const pw = G.wagers.get(p.id) ?? (p.isLocal ? G.localWager : 250);
      const pen = G.roomMode === 'family' ? 0 : r.mode === 'wager' ? pw : r.mode === 'fastest' ? 200 : 0;
      p.score = Math.max(0, p.score - pen);
      Studio.react(p.id, 'wrong');
      Studio.setPodiumStatus(p.id, p.score, 'ΛΑΘΟΣ ✕', '#f87171');
    }
  });
  closeQuestionSpotlight();
  Studio.setCam('reveal_wide');
  renderRightRail();
  if (anyOk) AudioSys.correct();
  else AudioSys.wrong();
  // Give the reveal a broadcast rhythm: establish the whole stage, punch in on a reaction, then return wide.
  const dramaPlayer =
    G.players.find(p => p.isLocal && G.answers.has(p.id)) ||
    G.players.find(p => G.answers.has(p.id) && G.answers.get(p.id).idx !== correct) ||
    G.players.find(p => G.answers.has(p.id) && G.answers.get(p.id).idx === correct);
  if (dramaPlayer) {
    G.botTimeouts.push(
      setTimeout(() => {
        if (G.phase === 'REVEAL' && G.answers.has(dramaPlayer.id)) {
          const pp = Studio.podiums.find(x => x.id === dramaPlayer.id);
          if (pp) Studio.focusPos.copy(pp.group.position).add(new THREE.Vector3(0, 2.4, 0));
          Studio.setCam(G.answers.get(dramaPlayer.id).idx === correct ? 'hero' : 'reaction');
        }
      }, 620)
    );
    const beatNo = G.totalQShown;
    G.botTimeouts.push(
      setTimeout(() => {
        if (G.phase === 'REVEAL' && beatNo === G.totalQShown) Studio.setCam('host');
      }, 2640)
    );
    G.botTimeouts.push(
      setTimeout(() => {
        if (G.phase === 'REVEAL' && beatNo === G.totalQShown) Studio.setCam('reveal_wide');
      }, 4770)
    );
  }

  if (G.curQ) {
    const prior = lastLead,
      fallback = banter(correct),
      clip = Cast.pick(dramaPlayer, correct, prior),
      line = clip < 0 ? fallback : Cast.lines[clip];
    setBanner(line);
    G.lineDuration = Math.min(8500, 1100 + (G.curQ.a[correct].length + line.length) * 68);
    const right = G.players.filter(p => G.answers.get(p.id)?.idx === correct);
    AudioSys.react(right.length, G.answers.size, Math.max(0, ...right.map(p => comedyStats(p).streak)));
    if (clip >= 0) {
      G.lineDuration = Cast.ms[clip];
      const answer = G.curQ.a[correct];
      if (AudioSys.voice && G.roomMode === 'family') {
        G.lineDuration += Math.min(4500, 950 + answer.length * 95);
        const turn = G.totalQShown;
        AudioSys.speak(answer + '.', () => {
          if (G.phase === 'REVEAL' && G.totalQShown === turn && AudioSys.enabled) Cast.play(clip);
        });
      } else Cast.play(clip);
    } else AudioSys.speak(G.curQ.a[correct] + '. ' + line);
  }
  sendStateSync();
  clearTimeout(G.nextQTimeout);
  G.nextQTimeout = setTimeout(
    function advance() {
      if (G.paused) {
        G.nextQTimeout = setTimeout(advance, 250);
        return;
      }
      nextQuestion();
    },
    Math.max(
      G.roomMode === 'family' ? 5200 : 4200,
      AudioSys.enabled && (G.roomMode === 'family' || Cast.current) ? G.lineDuration || 0 : 0
    )
  );
}
function endMatch() {
  clearScheduledTimers();
  G.phase = 'PODIUM';
  G.curQ = null;
  const sorted = [...G.players].sort((a, b) => b.score - a.score),
    w = sorted[0];
  document.getElementById('winner-title').textContent = `Νικητής: ${w ? w.name : '---'}!`;
  const rows = document.getElementById('podium-rows');
  rows.innerHTML = '';
  sorted.forEach((p, i) => {
    const m = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
    const el = document.createElement('div');
    el.className = 'rounded-2xl px-4 py-2 bg-slate-900/80 border border-white/15 flex items-center justify-between';
    el.innerHTML = `<div class="flex items-center gap-2"><span>${m}</span><span class="w-3 h-3 rounded-full" style="background:${p.color}"></span><span class="font-bold text-sm">${p.name}</span></div><span class="font-black text-lg text-yellow-400 tabular-nums">${p.score}</span>`;
    rows.appendChild(el);
  });
  if (w) Studio.react(w.id, 'winner');
  Studio.setCam('winner');
  showView('view-podium');
  sendStateSync();
  AudioSys.sting('win');
  AudioSys.applause(7, 1, 1.2);
  if (w) {
    const ws = comedyStats(w);
    const loser = sorted[sorted.length - 1];
    const ls = loser ? comedyStats(loser) : null;
    const recap = ws.best >= 3 ? `και έκανε σερί ${ws.best} σωστών` : `με ${ws.right} σωστές απαντήσεις`;
    const speech = `Συγχαρητήρια! Νικητής ο ${w.name} με ${w.score} βαθμούς, ${recap}! ${loser && loser.id !== w.id && ls && ls.wrong >= 3 ? `Όσο για τον ${loser.name}, ${ls.wrong} λάθη. Θα του στείλουμε εγκυκλοπαίδεια για τις γιορτές.` : 'Οι υπόλοιποι, την επόμενη φορά με διάβασμα!'}`;
    // The winner's music plays alone first.
    G.botTimeouts.push(setTimeout(() => AudioSys.speak(speech), AudioSys.enabled ? 2300 : 0));
  }
}
function buildLetterGrid(guessedSet, local = false) {
  const grid = document.getElementById(local ? 'keys' : 'ctrl-letter-grid');
  grid.innerHTML = '';
  GREEK_LETTERS.forEach(ch => {
    const used = guessedSet.includes(ch);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = used;
    btn.className = `rounded-xl py-2 text-xs font-black border ${used ? 'bg-slate-800/60 border-white/10 text-slate-500' : 'bg-slate-900 hover:bg-emerald-500/30 border-emerald-400/50 text-white'}`;
    btn.textContent = ch;
    btn.addEventListener('click', () => {
      AudioSys.unlock();
      if (local) {
        btn.disabled = true;
        return handlePhraseLetter(G.myId, ch);
      }
      if (G.hostConn && G.hostConn.open) G.hostConn.send({ type: 'GUESS_LETTER', clientId: G.myId, letter: ch });
    });
    grid.appendChild(btn);
  });
}
