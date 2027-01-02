'use strict';
// Pie fight, allies and anonymous vote: a second decision after the question.

// A second decision follows a normal quiz question. Votes stay private until scoring.
const bonusModes = ['pie', 'ally', 'poll'];
function openChoice(resume) {
  clearScheduledTimers();
  G.phase = 'DECIDE';
  G.locked = true;
  G.readLocked = false;
  G.openInputs = null;
  const seats = G.players,
    mode = getActiveRounds()[G.roundIdx].mode;
  const initial = seats.map(p => G.answers.get(p.id)?.idx ?? -1);
  const a = (G.arcade = resume || {
    mode,
    initial,
    choices: seats.map(() => null),
    nonce: Math.random().toString(36).slice(2),
    stage: 'choose',
  });
  G.maxTime = a.stage === 'result' ? 4 : 10;
  G.timer = resume ? Math.max(0.5, resume.remaining) : G.maxTime;
  function tick() {
    if (G.paused || G.arcade !== a || G.phase !== 'DECIDE') return;
    G.timer -= 0.25;
    if (a.stage === 'result') {
      if (G.timer <= 0) {
        clearInterval(G.intv);
        G.arcade = null;
        nextQuestion();
      }
      return;
    }
    if (G.timer <= 8)
      seats.forEach((p, i) => {
        if (!p.isBot || a.initial[i] < 0 || a.choices[i] != null) return;
        const targets = seats.map((_, j) => j).filter(j => validChoice(a, i, j));
        if (mode === 'poll') {
          const counts = tally(a.initial);
          a.choices[i] = Math.random() < 0.35 ? counts.indexOf(Math.max(...counts)) : a.initial[i];
        } else if (targets.length) a.choices[i] = targets[Math.floor(Math.random() * targets.length)];
      });
    const done = seats.every(
      (p, i) =>
        !p.connected ||
        a.initial[i] < 0 ||
        a.choices[i] != null ||
        (mode !== 'poll' && !seats.some((_, j) => validChoice(a, i, j)))
    );
    if (G.timer <= 0 || (done && G.timer <= 8)) finishChoice();
  }
  G.intv = setInterval(tick, 250);
  sendStateSync();
}
function tally(picks) {
  return [0, 1, 2, 3].map(v => picks.filter(x => x === v).length);
}
function validChoice(a, i, v) {
  if (!Number.isInteger(v) || v < 0 || !G.players[i]?.connected || a.initial[i] < 0) return false;
  return a.mode === 'poll' ? v < 4 : v !== i && G.players[v]?.connected && a.initial[v] >= 0;
}
function arcadeInput(i, v) {
  const a = G.arcade;
  if (!a || G.phase !== 'DECIDE' || a.stage !== 'choose' || G.paused || a.choices[i] != null || !validChoice(a, i, v)) return;
  a.choices[i] = v;
  const snap = buildSnapshot(),
    conn = G.conns.get(G.players[i].id);
  if (conn?.open) conn.send({ type: 'STATE_SYNC', snapshot: privateView(snap, G.players[i].id) });
  showArcade(privateView(snap, G.myId));
}
function finishChoice() {
  const a = G.arcade;
  if (G.phase !== 'DECIDE' || a?.stage !== 'choose' || G.paused) return;
  a.stage = 'result';
  G.maxTime = G.timer = 4;
  const correct = G.curQ.c,
    ok = a.initial.map(x => x === correct);
  a.events = [];
  a.points = G.players.map((p, i) => {
    const v = a.choices[i],
      answer = G.answers.get(p.id);
    if (!answer) return 0;
    if (a.mode === 'poll' && v != null) answer.idx = v;
    const right = answer.idx === correct;
    let points = right ? 300 : 0;
    if (right && v != null && a.mode === 'ally' && ok[v]) points += 150;
    if (right && v != null && a.mode === 'pie' && !ok[v]) {
      points += 120;
      a.events.push({ from: i, to: v });
    }
    const stats = comedyStats(p);
    stats.rounds++;
    if (right) {
      stats.right++;
      stats.streak++;
      stats.best = Math.max(stats.best, stats.streak);
      stats.last = 'correct';
    } else {
      stats.wrong++;
      stats.streak = 0;
      stats.last = 'wrong';
      G.wrongIds.add(p.id);
    }
    p.score += points;
    Studio.setPodiumStatus(p.id, p.score);
    Studio.react(p.id, right ? 'correct' : 'wrong');
    return points;
  });
  setBanner('Σωστή απάντηση • ' + G.curQ.a[correct]);
  if (a.points.some(Boolean)) AudioSys.correct();
  else AudioSys.wrong();
  if (a.events.length) {
    AudioSys.splat();
    AudioSys.laugh(true, 0.6);
  }
  if (a.events.length && G.qInRound === getActiveRounds()[G.roundIdx].count) Cast.play(37);
  else AudioSys.speak(G.curQ.a[correct]);
  renderRightRail();
  sendStateSync();
}
function arcadeSnapshot() {
  if (G.phase !== 'DECIDE' || !G.arcade) return null;
  const a = G.arcade;
  return {
    mode: a.mode,
    nonce: a.nonce,
    stage: a.stage,
    remaining: G.timer,
    counts: tally(a.initial),
    answered: a.initial.map(x => x >= 0),
    locked: a.choices.map(x => x != null),
    ...(a.stage === 'result' ? { points: a.points, events: a.events, choices: a.choices } : {}),
  };
}
const arena = document.createElement('section');
arena.id = 'arcade';
arena.hidden = true;
document.body.append(arena);
let arenaKey = '',
  arenaClock;
function showArcade(s) {
  const a = s.arcade;
  if (!a) {
    arena.hidden = true;
    arenaKey = '';
    clearInterval(arenaClock);
    return;
  }
  const { mode, stage, nonce } = a,
    host = G.role === 'host',
    result = stage === 'result';
  const me = s.seats.findIndex(p => p.id === G.myId),
    q = s.question,
    player = s.seats[me];
  const key = [nonce, stage, s.paused, host, me, a.locked[me], s.seats.map(p => p.connected).join()].join('/');
  arena.hidden = false;
  if (key === arenaKey) return;
  clearInterval(arenaClock);
  arenaKey = key;
  arena.scrollTop = 0;
  arena.innerHTML =
    '<main><header><span></span><b></b><button type="button"></button></header><div class="arcTime"><i></i></div><h2></h2><p></p><div class="arcBoard"></div><footer aria-live="polite"></footer></main>';
  const pause = arena.querySelector('button');
  pause.hidden = !host;
  pause.onclick = togglePause;
  pause.innerHTML = s.paused
    ? '▶'
    : '<span style="border-inline:4px solid white;display:inline-block;width:12px;height:15px;vertical-align:middle"></span>';
  pause.ariaLabel = 'Παύση ή συνέχεια';
  arena.querySelector('header span').textContent = s.round.short;
  const board = arena.querySelector('.arcBoard'),
    title = arena.querySelector('h2'),
    hint = arena.querySelector('p'),
    feedback = arena.querySelector('footer');
  const name = i => s.seats[i]?.name || '';
  const ready = me >= 0 && a.answered[me] && !a.locked[me];
  function action(v) {
    if (!ready || arenaKey !== key || s.paused || result) return;
    board.querySelectorAll('button').forEach(el => (el.disabled = true));
    if (host) arcadeInput(me, v);
    else if (G.hostConn?.open) G.hostConn.send({ type: 'QUIZ_CHOICE', clientId: G.myId, nonce, v });
    navigator.vibrate?.(18);
  }
  if (s.paused) {
    title.textContent = 'Παύση';
    hint.textContent = 'Περίμενε τη συνέχεια';
    return;
  }
  title.textContent = result
    ? '✓ ' + q.a[q.c]
    : mode === 'poll'
      ? 'Κρατάς ή αλλάζεις;'
      : mode === 'pie'
        ? 'Ποιος έκανε λάθος;'
        : 'Ποιος το ξέρει κι αυτός;';
  hint.textContent = q.q;
  feedback.textContent = !player
    ? 'Προβολή στούντιο'
    : result
      ? '+' + a.points[me] + ' βαθμοί'
      : !a.answered[me]
        ? 'Δεν έδωσες απάντηση'
        : a.locked[me]
          ? '✓ Επιλογή κλειδωμένη'
          : mode === 'poll'
            ? 'Πάτα την τελική σου απάντηση'
            : mode === 'pie'
              ? 'Σωστά εσύ, λάθος ο στόχος · +120'
              : 'Αν βρείτε και οι δύο τη σωστή απάντηση · +150';
  if (!result && mode === 'poll') {
    board.classList.add('pollGrid');
    q.a.forEach((text, i) => {
      const el = document.createElement('button');
      el.dataset.answer = i;
      const label = document.createElement('strong'),
        count = document.createElement('b');
      label.textContent = text;
      count.textContent = a.counts[i] + (a.counts[i] === 1 ? ' ψήφος' : ' ψήφοι');
      el.style.setProperty(
        '--share',
        (100 * a.counts[i]) /
          Math.max(
            1,
            a.counts.reduce((x, y) => x + y, 0)
          ) +
          '%'
      );
      el.append(label, count);
      board.append(el);
      el.disabled = !ready;
      el.onclick = () => action(i);
      if ((player?.choice ?? player?.pick) === i) {
        el.classList.add('aimed');
        label.textContent = '✓ ' + text;
      }
    });
  } else {
    const cards = s.seats.map((p, i) => {
      const el = document.createElement('button');
      el.className = 'arcCard';
      el.dataset.seat = i;
      el.innerHTML = '<i></i><strong></strong><small></small>';
      setArt(el.firstChild, p.look?.face ?? 6);
      el.querySelector('strong').textContent = name(i) + (i === me ? ' · εσύ' : '');
      el.disabled = result || !ready || i === me || !a.answered[i] || !p.connected;
      el.querySelector('small').textContent = result
        ? '+' + a.points[i]
        : !p.connected
          ? 'Εκτός'
          : !a.answered[i]
            ? 'Χωρίς απάντηση'
            : i === me
              ? 'Εσύ'
              : mode === 'pie'
                ? 'Στόχος'
                : 'Σύμμαχος';
      if (!result && player?.choice === i) el.classList.add('aimed');
      el.onclick = () => action(i);
      board.append(el);
      return el;
    });
    if (result)
      a.events.forEach(({ from, to }, k) => {
        const src = cards[from],
          dst = cards[to],
          r = src.getBoundingClientRect(),
          d = dst.getBoundingClientRect();
        const pie = document.createElement('em');
        pie.className = 'arcPie';
        dst.append(pie);
        const x = r.left - d.left,
          y = r.top - d.top;
        if (!calm)
          pie.animate(
            [
              { transform: 'translate(' + x + 'px,' + y + 'px) rotate(-190deg)' },
              { transform: 'translate(' + x / 2 + 'px,' + (y / 2 - 68) + 'px) rotate(-95deg)' },
              { transform: 'none' },
            ],
            { duration: 500, delay: 100 * k, fill: 'backwards' }
          );
        setTimeout(
          () => {
            if (!dst.isConnected) return;
            pie.remove();
            dst.classList.add('creamed');
            if (to === me) navigator.vibrate?.(50);
          },
          calm ? 0 : 500 + k * 100
        );
      });
  }
  if (result && player && mode === 'poll' && player.pick != null) feedback.textContent += ' · ' + q.a[player.pick];
  if (result && player && mode !== 'poll' && a.choices[me] != null)
    feedback.textContent += ' · ' + name(a.choices[me]) + (a.points[a.choices[me]] ? ' ✓' : ' ✕');
  if (!result && ready && mode !== 'poll' && !board.querySelector('button:enabled'))
    feedback.textContent = 'Χωρίς αντίπαλο · Μετράει η απάντησή σου';
  const end = performance.now() + s.timer * 1000;
  function clock() {
    const left = Math.max(0, (end - performance.now()) / 1000);
    arena.querySelector('header b').textContent = Math.ceil(left) + '″';
    arena.querySelector('.arcTime i').style.width = Math.min(100, (left / s.maxTime) * 100) + '%';
    if (!left) clearInterval(arenaClock);
  }
  arenaClock = setInterval(clock, 100);
  clock();
}

function privateView(s, id) {
  if (!bonusModes.includes(s.round.id) || s.arcade?.stage === 'result') return s;
  return {
    ...s,
    question: s.question ? { ...s.question, c: undefined } : null,
    seats: s.seats.map((p, i) => ({
      ...p,
      pick: p.id === id ? p.pick : undefined,
      choice: p.id === id ? G.arcade?.choices[i] : undefined,
    })),
  };
}
