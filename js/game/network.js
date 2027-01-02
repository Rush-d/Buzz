'use strict';
// Rooms over PeerJS: host, guests, heartbeat, and handing the host role over.

function initHostPeer(resume = false) {
  if (G.peer)
    try {
      G.peer.destroy();
    } catch (e) {}
  const id = roomPeerId(G.roomCode, G.hostEpoch),
    st = document.getElementById('lobby-net-status');
  try {
    G.peer = new Peer(id);
    G.peer.on('open', () => {
      if (st) st.textContent = `✅ Δωμάτιο έτοιμο: ${G.roomCode} (h${G.hostEpoch})`;
      acquireWakeLock();
      if (!resume) AudioSys.speak(`Καλώς ήρθατε στο Buzz! Κωδικός δωματίου ${G.roomCode.split('').join(' ')}`);
      startHostHeartbeat();
      sendStateSync();
    });
    G.peer.on('connection', conn => {
      conn.on('data', d => onHostMsg(conn, d));
      conn.on('close', () => {
        for (const [pid, c] of G.conns.entries())
          if (c === conn) {
            G.conns.delete(pid);
            const pl = G.players.find(x => x.id === pid);
            if (pl) pl.connected = false;
            if (G.phase === 'LOBBY') {
              G.players = G.players.filter(p => p !== pl);
              G.players.forEach((p, i) => (p.seatId = i));
              renderPlayers();
            }
            renderRightRail();
            sendStateSync();
            break;
          }
      });
    });
    G.peer.on('error', () => {
      if (st) st.textContent = '⚠️ Εκτός PeerJS. Παίξτε με Bots / Solo!';
    });
  } catch (e) {
    if (st) st.textContent = '⚠️ Παίξτε τοπικά με Bots / Solo!';
  }
}
function startHostHeartbeat() {
  clearInterval(G.hbIntv);
  G.hbIntv = setInterval(() => {
    if (G.role === 'host') bcast({ type: 'PING', ts: Date.now(), hostEpoch: G.hostEpoch, timer: G.timer, maxTime: G.maxTime });
  }, 2000);
}
// The chosen phone takes over as if this one had dropped out. This one then joins again as a player.
function transferHostTo(targetId) {
  const target = G.players.find(p => p.id === targetId && !p.isBot);
  if (!target || !G.conns.get(targetId)?.open) return toast('Επίλεξε συνδεδεμένο παίκτη');
  const snap = buildSnapshot(),
    playing = G.players.some(p => p.isLocal);
  for (const [id, c] of G.conns) if (c.open) c.send({ type: 'HOST_HANDOFF', targetId, snapshot: privateView(snap, id) });
  toast(`🔄 Μεταφορά Host στον/στην ${target.name}...`);
  G.role = 'player';
  clearInterval(G.hbIntv);
  clearScheduledTimers();
  generation++;
  AudioSys.silence();
  showArcade({});
  $('intro').classList.add('hidden');
  $('director-drawer').classList.add('closed');
  G.wakeLock?.release();
  G.wakeLock = null;
  G.conns.clear();
  followNewHost(snap, playing);
}
// Waits for the message to reach every phone and for the new host to open its room.
function followNewHost(snap, playing = true) {
  const code = G.roomCode,
    epoch = (snap.hostEpoch || 0) + 1;
  G.hostConn = null;
  G.hostEpoch = epoch;
  G.seq = -1;
  G.lastHbAt = Date.now();
  saveLocalSnapshot(snap);
  setTimeout(() => {
    if (G.role !== 'player' || G.roomCode !== code || G.hostEpoch !== epoch) return;
    if (!playing) return showView('view-start');
    G.lastHbAt = Date.now();
    connectGuest(code, epoch);
    startGuestWatchdog();
  }, 900);
}
function roomInviteUrl() {
  if (!/^https?:$/.test(location.protocol)) return G.roomCode;
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('room', G.roomCode);
  return u.toString();
}
function renderInviteQR() {
  const box = document.getElementById('lobby-qr');
  if (!box) return;
  box.innerHTML = '';
  if (!/^https?:$/.test(location.protocol)) {
    box.style.display = 'none';
    box.nextElementSibling.textContent =
      'Ανοίξτε το ίδιο αρχείο σε κάθε κινητό και βάλτε τον κωδικό. Απαιτείται σύνδεση στο διαδίκτυο.';
    $('btn-copy-link').textContent = 'Αντιγραφή κωδικού';
    $('btn-share-link').textContent = 'Κοινοποίηση';
    return;
  }
  if (window.QRCode)
    new QRCode(box, {
      text: roomInviteUrl(),
      width: 76,
      height: 76,
      colorDark: '#071329',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M,
    });
  else box.textContent = 'QR';
}
function onHostMsg(conn, d) {
  if (!d || !d.type || G.role !== 'host') return;
  if (!['JOIN_REQ', 'REJOIN'].includes(d.type) && (G.conns.get(d.clientId) !== conn || G.paused)) return;
  if (d.type === 'JOIN_REQ' || d.type === 'REJOIN') {
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(d.clientId)) return;
    d.name = String(d.name || '')
      .replace(/[<>&]/g, '')
      .slice(0, 12);
    const existing = G.players.find(p => p.id === d.clientId);
    if (existing?.isLocal || existing?.isBot) {
      conn.send({ type: 'ROOM_BUSY' });
      return;
    }
    if (existing) {
      existing.connected = true;
      if (G.phase === 'LOBBY') {
        existing.look = styleOf(d.look, existing.seatId);
        existing.name = d.name || existing.name;
        renderPlayers();
      }
      G.conns.set(existing.id, conn);
      sendStateSync();
      renderRightRail();
      return;
    }
    if (G.players.length >= 6 || G.phase !== 'LOBBY') {
      conn.send({ type: 'ROOM_BUSY' });
      return;
    }
    const seatId = G.players.length,
      color = swatch[seatId];
    G.conns.set(d.clientId, conn);
    G.players.push({
      id: d.clientId,
      seatId,
      look: styleOf(d.look, seatId),
      name: (d.name || `Παίκτης ${seatId + 1}`).slice(0, 12),
      color,
      score: 0,
      isBot: false,
      connected: true,
    });
    AudioSys.buzz();
    toast(`🎮 Ο/Η ${d.name} μπήκε!`);
    renderPlayers();
    sendStateSync();
  } else if (d.type === 'BUZZ' && (d.turn == null || d.turn === G.totalQShown)) onBuzz(d.clientId);
  else if (d.type === 'ANSWER') {
    if (
      (d.turn != null && G.curQ?.q !== d.turn) ||
      G.phase !== 'ANSWER_OPEN' ||
      G.readLocked ||
      G.answers.has(d.clientId) ||
      (G.bombHolderId && G.bombHolderId !== d.clientId) ||
      (G.fastestId && G.fastestId !== d.clientId)
    ) {
      conn.send({ type: 'STATE_SYNC', snapshot: privateView(buildSnapshot(), d.clientId) });
      return;
    }
    onAnswer(d.clientId, d.choiceIdx);
  } else if (d.type === 'WAGER') onWager(d.clientId, d.amount);
  else if (d.type === 'TARGET_PLAYER' && G.bombHolderId === d.clientId) {
    G.bombHolderId = d.targetId;
    Studio.bombHolderId = d.targetId;
    Studio.react(d.targetId, 'bomb');
    sendStateSync();
  } else if (d.type === 'QUIZ_CHOICE' && G.phase === 'DECIDE' && G.arcade?.nonce === d.nonce) {
    const i = G.players.findIndex(p => p.id === d.clientId);
    if (i >= 0) arcadeInput(i, d.v);
  } else if (d.type === 'GUESS_LETTER' && G.phase === 'PHRASE_OPEN') handlePhraseLetter(d.clientId, d.letter);
}
function connectGuest(code, epoch = 0) {
  if (G.peer)
    try {
      G.peer.destroy();
    } catch (e) {}
  G.peer = new Peer();
  G.peer.on('open', () => {
    const conn = G.peer.connect(roomPeerId(code, epoch));
    G.hostConn = conn;
    conn.on('open', () => {
      hideReconnectOverlay();
      G.lastHbAt = Date.now();
      conn.send({ type: 'REJOIN', clientId: G.myId, name: G.myName, look: profile7, color: G.selectedColor });
      startGuestWatchdog();
    });
    conn.on('data', d => {
      if (G.hostConn === conn) onGuestMsg(d);
    });
    conn.on('close', () => {
      if (G.hostConn === conn) startHostRecovery();
    });
  });
  G.peer.on('error', () => {
    const st = document.getElementById('join-status');
    if (st && !G.lastHbAt) st.textContent = 'Αναμονή σύνδεσης... Δοκιμάστε ξανά.';
  });
}
function startGuestWatchdog() {
  clearInterval(G.hbIntv);
  G.hbIntv = setInterval(() => {
    if (G.role === 'player' && Date.now() - G.lastHbAt > 6500) startHostRecovery();
  }, 2000);
}
function startHostRecovery() {
  if (G.reconnTimer || G.role !== 'player') return;
  document.getElementById('reconnect-overlay').classList.remove('hidden');
  G.reconnLeft = 15;
  G.reconnTimer = setInterval(() => {
    G.reconnLeft--;
    document.getElementById('reconnect-timer').textContent = `${G.reconnLeft}s`;
    document.getElementById('reconnect-bar').style.width = `${(G.reconnLeft / 15) * 100}%`;
    if (G.reconnLeft % 3 === 0) connectGuest(G.roomCode, G.hostEpoch);
    if (G.reconnLeft <= 0) {
      clearInterval(G.reconnTimer);
      G.reconnTimer = null;
      electNewHostFromSnapshot();
    }
  }, 1000);
}
function hideReconnectOverlay() {
  clearInterval(G.reconnTimer);
  G.reconnTimer = null;
  document.getElementById('reconnect-overlay').classList.add('hidden');
}
function electNewHostFromSnapshot() {
  let snap = null;
  try {
    snap = JSON.parse(localStorage.getItem(snapshotKey(G.roomCode)) || 'null');
  } catch (e) {}
  if (!snap || !snap.seats) return;
  const elected = [...snap.seats]
    .filter(s => !s.isBot && s.id !== snap.hostId && s.connected)
    .sort((a, b) => a.seatId - b.seatId)[0];
  G.hostEpoch = (snap.hostEpoch || 0) + 1;
  G.seq = snap.seq || 0;
  if (elected && elected.id === G.myId) promoteSelfToHost(snap);
  else {
    document.getElementById('reconnect-msg').textContent =
      `Νέος Host: ${elected ? elected.name : '...'}. Σύνδεση (h${G.hostEpoch})...`;
    setTimeout(() => connectGuest(G.roomCode, G.hostEpoch), 1500);
  }
}
function promoteSelfToHost(snap) {
  studioBoot();
  hideReconnectOverlay();
  clearInterval(G.hbIntv);
  clearScheduledTimers();
  G.role = 'host';
  G.showMode = snap.showMode || 'full6';
  G.roomMode = snap.mode || 'family';
  G.hostEpoch = (snap.hostEpoch || 0) + 1;
  G.seq = snap.seq || 0;
  G.players = (snap.seats || []).map(s => ({
    ...s,
    isLocal: s.id === G.myId,
    // The old host is gone until it joins again. The others are on their way.
    connected: s.id !== snap.hostId && s.connected,
  }));
  G.roundIdx = snap.roundIdx || 0;
  G.qInRound = snap.qInRound || 0;
  G.totalQShown = snap.totalQShown || 0;
  G.curQ = snap.question || null;
  snap.seats?.forEach(s => s.stake && G.wagers.set(s.id, s.stake));
  G.usedQ = new Set(snap.usedQ || []);
  G.timer = snap.timer || 12;
  G.maxTime = snap.maxTime || 15;
  G.paused = false;
  G.locked = false;
  toast(`👑 Έγινες ο νέος Host (h${G.hostEpoch})!`, 'glass-gold text-yellow-300');
  renderPlayers();
  showView('view-game-hud');
  initHostPeer(true);
  if (snap.arcade?.stage === 'result') return openChoice({ ...snap.arcade, initial: snap.seats.map(p => p.pick ?? -1) });
  resumeMatch(snap);
}

function onGuestMsg(d) {
  if (!d || !d.type) return;
  G.lastHbAt = Date.now();
  if (d.type === 'ROOM_BUSY') {
    G.role = null;
    clearInterval(G.hbIntv);
    G.peer?.destroy();
    $('join-status').textContent = 'Το δωμάτιο είναι γεμάτο ή ο γύρος έχει ξεκινήσει.';
    return;
  }
  if (d.type === 'PING') {
    if (d.hostEpoch !== undefined) G.hostEpoch = d.hostEpoch;
    if (d.maxTime > 0 && d.timer !== undefined) {
      const bar = document.getElementById('ctrl-q-bar');
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, (d.timer / d.maxTime) * 100))}%`;
    }
    return;
  }
  if (d.type === 'HOST_HANDOFF') {
    if (d.targetId === G.myId) promoteSelfToHost(d.snapshot);
    else {
      toast('🔄 Αλλαγή Host... επανασύνδεση');
      followNewHost(d.snapshot);
    }
    return;
  }
  if (d.type === 'LOCK_ACK') {
    if (navigator.vibrate) navigator.vibrate(d.accepted ? 40 : [30, 30, 30]);
    const fb = document.getElementById('ctrl-feedback');
    fb.textContent = d.accepted
      ? '✓ ΚΛΕΙΔΩΣΕ!'
      : d.reason === 'too_early'
        ? '⏳ Περίμενε να τελειώσει η ανάγνωση!'
        : 'Κλειδώθηκε από άλλον παίκτη';
    if (d.accepted) AudioSys.lockIn();
    return;
  }
  if (d.type === 'STATE_SYNC') {
    if (G.role !== 'player') return;
    const snap = d.snapshot;
    if (!snap || snap.hostEpoch < G.hostEpoch || (snap.hostEpoch === G.hostEpoch && snap.seq <= G.seq)) return;
    G.remoteTurn = snap.totalQShown;
    G.turn14 = snap.question?.q;
    saveLocalSnapshot(snap);
    G.roomMode = snap.mode;
    G.hostEpoch = snap.hostEpoch;
    G.seq = snap.seq;
    if (snap.arcade) {
      showArcade(snap);
      return;
    }
    const me = snap.seats.find(s => s.id === G.myId);
    if (me) {
      G.mySeatId = me.seatId;
      document.getElementById('ctrl-name').textContent = me.name;
      document.getElementById('ctrl-score').textContent = me.score;
      document.getElementById('ctrl-avatar-badge').textContent = ARCHETYPES[me.seatId % 4].short;
      document.getElementById('ctrl-avatar-badge').style.background = me.color;
      document.getElementById('ctrl-seat-card').style.borderColor = me.color;
    }
    document.getElementById('hud-room-code').textContent = G.roomCode;
    document.getElementById('hud-room-pill').classList.remove('hidden');
    showView('view-controller');

    const isPhrase = !!snap.phrase;

    document.getElementById('ctrl-phrase-wrap').classList.toggle('hidden', !isPhrase);
    document.getElementById('ctrl-buzzer-wrap').classList.toggle('hidden', isPhrase);
    document.getElementById('ctrl-ans-grid').classList.toggle('hidden', isPhrase);

    if (isPhrase) {
      document.getElementById('ctrl-phrase-mask').textContent = snap.phrase.mask;
      buildLetterGrid(snap.phrase.guessed || []);
    }

    const qBox = document.getElementById('ctrl-versus-qbox'),
      betting = snap.phase === 'WAGER';
    $('ctrl-wager-wrap').classList.toggle('hidden', !betting);
    document.querySelectorAll('#ctrl-wager-wrap button').forEach(b => {
      b.disabled = snap.paused || !me || !!me.stake;
      b.classList.toggle('ans-selected', Number(b.dataset.wager) === me?.stake);
    });
    if (betting) $('ctrl-q-text').textContent = 'Κατηγορία: ' + snap.wagerCat + '. Πόσα ποντάρεις;';
    qBox.classList.toggle('hidden', (!snap.question && !betting) || ['LOBBY', 'INTERMISSION', 'PODIUM'].includes(snap.phase));
    if (snap.question) {
      document.getElementById('ctrl-q-text').textContent = snap.question.q;
      const pct = snap.maxTime > 0 ? Math.max(0, Math.min(100, (snap.timer / snap.maxTime) * 100)) : 0;
      const bar = document.getElementById('ctrl-q-bar');
      if (bar) bar.style.width = `${pct}%`;
      document.querySelectorAll('.ctrl-ans-lbl').forEach((el, i) => (el.textContent = answerLabel(snap, i)));
    }
    const st = document.getElementById('ctrl-status');
    st.textContent = `${snap.round.short} • ${snap.mode.toUpperCase()}`;
    const bz = document.getElementById('ctrl-buzzer'),
      bzSub = document.getElementById('ctrl-buzzer-sub'),
      isFast = snap.round.id === 'fastest',
      isBomb = snap.round.id === 'bomb',
      isReading = snap.phase === 'READING' || snap.readLocked;
    const canBuzz = snap.phase === 'BUZZ_OPEN' && !snap.paused && isFast && !isReading && !snap.fastestId,
      canAns =
        !snap.paused &&
        !me?.answered &&
        !me?.waiting &&
        snap.phase === 'ANSWER_OPEN' &&
        !isReading &&
        (isBomb ? snap.bombHolderId === G.myId : isFast ? snap.fastestId === G.myId : snap.phase === 'ANSWER_OPEN');
    bz.disabled = !canBuzz;
    bzSub.textContent = isReading ? 'ΑΝΑΓΝΩΣΗ...' : canBuzz ? 'ΠΑΤΑ ΤΩΡΑ!' : snap.fastestId === G.myId ? 'ΕΣΥ!' : 'ΑΝΑΜΟΝΗ';
    document.querySelectorAll('.ctrl-ans').forEach(b => {
      b.disabled = !canAns;
      b.classList.remove('ans-selected', 'ans-dimmed');
    });
    bz.classList.toggle(
      'hidden',
      !isFast || !snap.question || ['LOBBY', 'INTERMISSION', 'PODIUM', 'REVEAL'].includes(snap.phase) || !!snap.fastestId
    );
    $('ctrl-ans-grid').classList.toggle(
      'hidden',
      isPhrase || !snap.question || ['LOBBY', 'INTERMISSION', 'PODIUM'].includes(snap.phase) || (isFast && !snap.fastestId)
    );
    $('ctrl-feedback').textContent = guide(snap, true);
    $('ctrl-buzzer-wrap').classList.remove('hidden');
    if (isPhrase) bz.classList.add('hidden');

    if (isPhrase)
      document
        .querySelectorAll('#ctrl-letter-grid button')
        .forEach(b => (b.disabled = snap.paused || me?.waiting || snap.phrase.guessed.includes(b.textContent)));
    $('ctrl5').classList.toggle('hidden', snap.round.id !== 'survey');
    document.querySelectorAll('.ctrl-ans').forEach((b, i) => {
      b.classList.remove('ans-correct', 'ans-wrong');
      if (i >= snap.question?.a.length) b.disabled = true;
      if (snap.phase === 'REVEAL' && snap.question && snap.round.id !== 'bomb')
        b.classList.add(i === snap.question.c ? 'ans-correct' : 'ans-wrong');
    });
    showBeat(snap, true);
  }
}
