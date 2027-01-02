'use strict';
// Cover art, stage messages, scoreboard, button icons and answer keys.

// 0 to 5 are the contestants, 6 is the host.
const portraits = [...Array(7)].map((_, i) => asset(`assets/portraits/${i}.webp`));
function closeQuestionSpotlight() {}

function setArt(e, i) {
  e.style.backgroundImage = 'url(' + portraits[i] + ')';
}
function proscenium(id) {
  const box = $(id);
  box.classList.add('theatre');
  box.insertAdjacentHTML(
    'afterbegin',
    '<div class="vault"></div><div class="fan"></div><div class="fan opposite"></div><div class="castStill"></div>'
  );
}
$('view-game-hud').children[0].insertAdjacentHTML(
  'afterend',
  '<section id="stage"><div id="moment" aria-live="polite"></div></section>'
);
$('view-podium').insertAdjacentHTML('afterbegin', '<section id="victoryStage"></section>');
document.querySelector('.marquee').insertAdjacentHTML('afterbegin', '<section id="coverCast"></section>');
for (const id of ['stage', 'victoryStage', 'coverCast']) proscenium(id);
function still(id, indices) {
  let box = $(id).querySelector('.castStill');
  box.replaceChildren();
  for (const i of indices) {
    const e = document.createElement('i');
    setArt(e, i);
    box.append(e);
  }
}
still('coverCast', [6]);
function burst(el) {
  if (calm) return;
  for (let i = 0; i < 36; i++) {
    const chip = document.createElement('i');
    chip.className = 'foil';
    chip.style.background = ['#ffe167', '#4ff5ff', '#ff4281', '#fff'][i % 4];
    el.append(chip);
    const dir = i % 2 ? 1 : -1;
    chip.style.left = dir > 0 ? '1%' : '99%';
    const speed = 22 + Math.random() * 48,
      up = 65 + Math.random() * 78;
    const frames = Array.from({ length: 21 }, (_, j) => {
      const u = j / 20;
      return {
        transform:
          'translate(' +
          dir * speed * u +
          'cqw,' +
          (154 * u * u - 2 * up * u) +
          'cqh) rotate(' +
          u * 670 +
          'deg) rotateY(' +
          u * 980 +
          'deg)',
        opacity: Math.min(1, 5 * (1 - u)),
      };
    });
    chip.animate(frames, { duration: 1450 + Math.random() * 800, delay: Math.random() * 140, fill: 'both' }).onfinish = () =>
      chip.remove();
  }
}
let lastBeat = '',
  lastRound = '',
  previous = new Map(),
  oldTop;
function showBeat(s, guest = false) {
  showArcade(s);
  const fused = s.round?.id === 'bomb' && !!s.bombHolderId;
  $(guest ? 'view-controller' : 'view-game-hud').classList.toggle('fuse10', fused && (!guest || s.bombHolderId === G.myId));
  const local = s.seats.find(p => p.id === G.myId),
    leaders = s.seats.slice().sort((a, b) => b.score - a.score),
    first = leaders[0];
  const phase = s.phase,
    key = s.roomCode + '-' + s.totalQShown,
    newRound = key !== lastRound;
  const box = guest ? $('personal') : $('moment'),
    stage = guest ? $('view-controller') : $('stage');
  if (newRound || phase === 'LOBBY') {
    previous = new Map(s.seats.map(p => [p.id, p.score]));
    oldTop = first?.score ? first.id : null;
    lastRound = key;
  }
  const focus = local || first,
    delta = focus ? focus.score - (previous.get(focus.id) || 0) : 0;
  let tone = '',
    text = '',
    id = focus?.id;
  if (phase === 'PODIUM' && first) {
    text = local === first ? 'ΠΡΩΤΗ ΘΕΣΗ!' : '★  ' + first.name + '  ·  ' + first.score;
    tone = 'gold';
    still('victoryStage', [first.look?.face ?? first.seatId]);
    id = first.id;
  } else if (phase === 'REVEAL' && s.question && s.round.id !== 'bomb') {
    const won = local ? local.answered && !local.wrong : delta > 0;
    tone = won ? 'win' : 'miss';
    text = local ? (won ? 'ΣΩΣΤΑ!' : local.wrong ? 'ΛΑΘΟΣ' : 'ΕΚΤΟΣ ΧΡΟΝΟΥ') : first?.name || '';
    if (s.question.rank && local?.answered)
      text = ['ΤΟ ΠΙΟ ΔΗΜΟΦΙΛΕΣ!', '2η ΘΕΣΗ', '3η ΘΕΣΗ', '4η ΘΕΣΗ', 'ΤΕΛΕΥΤΑΙΟ!'][s.question.rank[local.pick]];
    if (!local && delta === 0) {
      text = 'Η ΑΠΑΝΤΗΣΗ';
      tone = 'gold';
    }
    if (first?.id === id && oldTop && first.id !== oldTop && first.score > leaders[1]?.score) text = 'ΝΕΑ ΚΟΡΥΦΗ!';
    if (delta) text += '  ' + (delta > 0 ? '+' : '') + delta;
  } else if (s.bombHolderId && s.round.id === 'bomb') {
    tone = 'miss';
    text = local?.id === s.bombHolderId ? 'Η ΒΟΜΒΑ ΣΕ ΣΕΝΑ!' : '';
  } else if (local?.answered) {
    tone = 'lock';
    text = '✓  ΚΛΕΙΔΩΣΕ';
  } else if (s.fastestId && phase === 'ANSWER_OPEN') {
    tone = 'gold';
    text = local?.id === s.fastestId ? 'ΔΙΚΗ ΣΟΥ Η ΣΕΙΡΑ!' : 'BUZZ!  ' + (s.seats.find(p => p.id === s.fastestId)?.name || '');
  } else if (phase === 'BUZZ_OPEN') {
    tone = 'gold';
    text = 'BUZZ!';
  }
  const beat = key + phase + text;
  if (beat !== lastBeat) {
    lastBeat = beat;
    box.textContent = text;
    stage.dataset.tone = tone;
    if (text && !calm)
      box.animate([{ opacity: 0, scale: '.68' }, { opacity: 1, scale: '1.09', offset: 0.65 }, { scale: '1' }], { duration: 380 });
    if (tone === 'win' || phase === 'PODIUM') burst(phase === 'PODIUM' && !guest ? $('victoryStage') : stage);
    if (!guest) still('stage', !s.question && phase === 'READING' ? [6] : s.seats.map(p => p.look?.face ?? p.seatId));
  }
  if (guest && local) {
    const badge = $('ctrl-avatar-badge');
    badge.textContent = '';
    setArt(badge, local.look?.face ?? local.seatId);
    if (photo7) badge.style.backgroundImage = 'url(' + photo7 + ')';
    document.querySelectorAll('.ctrl-ans').forEach((b, i) => {
      if (local.pick === i && local.answered) b.classList.add('ans-selected');
      if (local.wrong && local.pick === i) {
        b.classList.remove('ans-wrong');
        b.classList.add('ans-wrong-pick');
      } else b.classList.remove('ans-wrong-pick');
    });
  }
}
$('view-controller').children[0].insertAdjacentHTML('afterend', '<div id="personal" aria-live="polite"></div>');
function scoreboard() {
  const rail = $('hud-right-col');
  rail.replaceChildren();
  const max = Math.max(...G.players.map(p => p.score));
  G.players.forEach((p, i) => {
    const el = document.createElement('div'),
      delta = p.score - (previous.get(p.id) ?? p.score);
    el.style.setProperty('--seat', swatch[i]);
    el.className = 'seat';
    const status = !p.connected
      ? '×'
      : G.wrongIds.has(p.id)
        ? '✕'
        : G.answers.has(p.id)
          ? '✓'
          : p.score === max && max
            ? '★'
            : '';
    const name = document.createElement('span');
    name.textContent = status + ' ' + (p.isLocal ? 'Εσύ' : p.name);
    const score = document.createElement('strong');
    score.textContent = p.score;
    el.append(name, score);
    if (G.phase === 'REVEAL' && delta) {
      let pts = document.createElement('small');
      pts.textContent = (delta > 0 ? '+' : '') + delta;
      el.append(pts);
    }
    rail.append(el);
  });
}
const icon = (id, lines) => {
  const el = $(id);
  if (!el) return;
  el.insertAdjacentHTML(
    'beforeend',
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">' +
      lines +
      '</svg>'
  );
};
icon('btn-home', '<path d="M3 11 12 3 21 11V21H15V14H9V21H3Z"/>');
icon('btn-director-toggle', '<path d="M3 6H21M3 12H21M3 18H21"/>');
icon('btn-top-pause', '<path stroke-width="4" d="M8 5V19M16 5V19"/>');
icon('btn-test-voice', '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v4"/>');
icon('btn-reset-pool', '<path d="M4 10A8.3 8.3 0 112 15M4 4v6h6"/>');
icon(
  'btn-audio',
  '<path d="M3 9H7L13 4V20L7 15H3Z"/><path class="waves" d="M16 8Q20 12 16 16M19 5Q25 12 19 19"/><path class="mute" d="M16 9L22 15M16 15L22 9"/>'
);
$('btn-audio').addEventListener('click', () => $('btn-audio').classList.toggle('muted', AudioSys.enabled));

(() => {
  const letters = 'ABCDE';
  for (const key of document.querySelectorAll('#hud-left-col .ans-btn,#ctrl-ans-grid .ans-btn')) {
    const index = Number(key.dataset.idx);
    key.dataset.key = letters[index];
    const label = key.querySelector('.ans-label');
    if (label) {
      new MutationObserver(() => {
        const text = label.textContent;
        if (text.startsWith(BUZZ_SHAPES[index] + ' ')) label.textContent = text.slice(2);
      }).observe(label, { childList: true });
    }
  }
  const rail = document.getElementById('hud-right-col');
  const values = [];
  new MutationObserver(() => {
    [...rail.children].forEach((el, i) => {
      const score = el.querySelector('strong'),
        delta = el.querySelector('small');
      if (!score) return;
      const now = Number(score.textContent),
        before = values[i];
      values[i] = now;
      if (delta?.textContent.startsWith('-')) el.dataset.debit = '';
      if (Number.isFinite(before) && before !== now && !calm) {
        score.animate([{ transform: 'scale(1.38)', color: now > before ? '#72ffd7' : '#ff8294' }, { transform: 'scale(1)' }], {
          duration: 540,
          easing: 'ease-out',
        });
      }
    });
  }).observe(rail, { childList: true });
})();
(() => {
  const bar = document.getElementById('ctrl-q-bar');
  const control = document.getElementById('view-controller');
  new MutationObserver(() => {
    const pct = parseFloat(bar.style.width);
    control.dataset.urgent = pct > 0 && pct <= 25;
  }).observe(bar, { attributes: true, attributeFilter: ['style'] });
})();
