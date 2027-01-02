'use strict';
// Presenter comments, crowd reactions, and starting the 3D studio.

let generation = 0,
  lastLead = null,
  lineIndex = 0;
const bloopers = [],
  recentLines = [];
function banter(correct) {
  const entries = G.players.filter(p => G.answers.has(p.id));
  const pick = p => G.answers.get(p.id).idx;
  const label = p => p.name;
  const voc = p => (p.isLocal ? 'Φίλε μου' : p.name.replace(/(ας|ης|ές)$/u, s => s.slice(0, -1)).replace(/ος$/u, 'ε'));
  const next = lines => lines[lineIndex++ % lines.length];
  const wrong = entries.filter(p => pick(p) !== correct),
    right = entries.filter(p => pick(p) === correct);
  const sorted = G.players.slice().sort((a, b) => b.score - a.score);
  const leader = sorted[0],
    rival = sorted[1];
  const previous = lastLead;
  if (leader && (!rival || leader.score > rival.score)) lastLead = leader;
  const options = [];
  function add(kind, line) {
    if (!recentLines.includes(kind)) options.push([kind, line]);
  }
  if (previous && previous !== lastLead && wrong.includes(previous))
    add(
      'lead',
      (leader.isLocal ? 'Πέρασες μπροστά! ' : 'Νέα κορυφή! ' + label(leader) + '! ') + voc(previous) + ', θα το αφήσεις έτσι;'
    );
  const memory = bloopers.find(m => m.n < G.totalQShown - 1 && entries.includes(m.player));
  if (memory) {
    const m = memory.player;
    add(
      'memory',
      right.includes(m)
        ? next([
            voc(m) + ', μετά το «' + memory.answer + '» δεν το περίμενα. Παίρνω πίσω τα μισά!',
            voc(m) + ', σωστό! Να σβήσω το «' + memory.answer + '» από τα πρακτικά;',
          ])
        : next([
            voc(m) + ', ακόμα σκέφτομαι εκείνο το «' + memory.answer + '». Εσύ το ξεπέρασες;',
            voc(m) + ', το «' + memory.answer + '» πάντως παραμένει το αγαπημένο μου.',
          ])
    );
  }
  const steal = G.lastTheft;
  if (steal)
    add('steal', voc(steal.from) + ', πού πήγαν οι ' + steal.points + ' βαθμοί σου; Για κοίτα δίπλα. ' + label(steal.to) + '!');
  const twins = wrong.find(a => wrong.some(b => a !== b && pick(a) === pick(b)));
  if (twins) {
    const b = wrong.find(b => b !== twins && pick(b) === pick(twins));
    add('copy', label(twins) + ' και ' + label(b) + ', και οι δύο «' + G.curQ.a[pick(b)] + '»; Ποιος αντέγραψε ποιον;');
  }
  if (rival && leader.score > 0 && leader.score - rival.score <= 150)
    add('rival', label(leader) + ' και ' + label(rival) + ', μια ανάσα διαφορά. Ποιος θα λυγίσει πρώτος;');
  const trigger = wrong.find(p => G.maxTime - G.answers.get(p.id).timeLeft < 1.6);
  if (trigger) add('trigger', voc(trigger) + ', τόσο γρήγορα λάθος; Άσε με τουλάχιστον να τελειώσω!');
  const solo = right.length === 1 && wrong.length >= 2 ? right[0] : null;
  if (solo) add('solo', voc(solo) + ', εσύ το βρήκες. Οι υπόλοιποι οργανωθήκατε για να το χάσετε;');
  const late = right.find(p => G.answers.get(p.id).timeLeft <= 2);
  if (late) add('late', voc(late) + ', πιο αργά δεν γινόταν. Θα απαντούσες στους τίτλους τέλους!');
  if (entries.length > 1 && right.length === entries.length) add('all', 'Όλοι σωστά; Σκηνοθέτη, ποιος τους έδωσε το χαρτί μου;');
  if (wrong.length) {
    const p = wrong.find(p => !p.isBot) || wrong[0],
      answer = G.curQ.a[pick(p)];
    add(
      'miss',
      next([
        voc(p) + ', «' + answer + '»; Θα δεχτώ ένσταση. Από την απάντηση.',
        voc(p) + ', το «' + answer + '» το είπες με σιγουριά. Αυτό με τρόμαξε.',
        voc(p) + ', «' + answer + '»; Σκηνοθέτη, το γράψαμε αυτό;',
      ])
    );
    bloopers.unshift({ player: p, answer, n: G.totalQShown });
    bloopers.splice(8);
  }
  if (!options.length) return narratorReactReveal();
  const [kind, line] = options[0];
  recentLines.unshift(kind);
  recentLines.splice(3);
  if (kind === 'memory' && bloopers.includes(memory)) bloopers.splice(bloopers.indexOf(memory), 1);
  return line;
}
function crowd(seconds) {
  const c = AudioSys.ctx;
  if (!c || !AudioSys.enabled || G.role === 'player') return;
  const rate = c.sampleRate,
    n = Math.floor(rate * seconds),
    buf = c.createBuffer(2, n, rate);
  for (let k = 0; k < 2; k++) {
    const a = buf.getChannelData(k);
    for (let j = 0; j < seconds * 220; j++) {
      const start = Math.floor(Math.random() * n),
        len = rate * (0.023 + Math.random() * 0.055),
        vol = (0.03 + 0.09 * Math.random()) * Math.min(1, start / (rate * 0.13), (n - start) / (rate * 0.55));
      let last = 0;
      for (let i = 0; i < len && i + start < n; i++) {
        const x = Math.random() * 2 - 1;
        a[start + i] += vol * (x + 0.48 * last) * (1 - i / len) ** 3;
        last = x;
      }
    }
  }
  const source = c.createBufferSource(),
    filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1550;
  filter.Q.value = 0.75;
  source.buffer = buf;
  source.connect(filter).connect(c.destination);
  source.start();
  AudioSys.cheer = source;
}
function studioBoot() {
  if (Studio.ready) return;
  Studio.ready = true;
  Cast.preload();
  try {
    Studio.init();
  } catch (e) {
    console.warn('Lite stage', e.message);
    document.body.classList.add('lite');
    Studio.confetti = {};
    Studio.podiums = [];
    for (const fn of ['syncPodiums', 'setPodiumStatus', 'react', 'spawnPopup', 'setCam', 'loop']) Studio[fn] = () => {};
  }
}
function mobileState() {
  const local = G.players.find(p => p.isLocal),
    r = getActiveRounds()[G.roundIdx];
  if (!r) return;
  $('hud-red-buzzer').disabled = G.phase !== 'BUZZ_OPEN' || G.paused || !local;
  document
    .querySelectorAll('#keys button')
    .forEach(
      b =>
        (b.disabled =
          !local || G.paused || G.phase !== 'PHRASE_OPEN' || G.waiting.has(local.id) || G.phraseGuessed?.has(b.textContent))
    );
  document
    .querySelectorAll('.wager-btn')
    .forEach(b => (b.disabled = !local || G.phase !== 'WAGER' || G.paused || G.wagers.has(local.id)));
  const enabled =
    local &&
    !G.paused &&
    G.phase === 'ANSWER_OPEN' &&
    !G.answers.has(local.id) &&
    !G.waiting.has(local.id) &&
    (r.mode !== 'fastest' || G.fastestId === local.id) &&
    (r.mode !== 'bomb' || G.bombHolderId === local.id);
  document.querySelectorAll('#hud-left-col button').forEach(b => {
    b.disabled = !enabled;
  });
}
$('roundPicker').onclick = () => $('rounds').showModal();
document.querySelectorAll('.show-mode-btn').forEach(b =>
  b.addEventListener('click', () => {
    $('chosen').textContent = b.textContent;
    $('rounds').close();
  })
);
for (const mode of ['family', 'versus'])
  $('pick-mode-' + mode).onclick = () => {
    G.roomMode = mode;
    for (const m of ['family', 'versus']) $('pick-mode-' + m).setAttribute('aria-pressed', mode === m);
    $('rule').textContent =
      mode === 'family' ? 'Με αφήγηση • Ποινή μόνο στο Ρίσκο' : 'Άμεση απάντηση • Λιγότερος χρόνος • Ποινές';
  };
$('join-code-input').oninput = e => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
$('join-name-input').onkeydown = e => {
  if (e.key === 'Enter') $('btn-join-go').click();
};
$('btn-home').ariaLabel = 'Αρχική';
$('btn-audio').ariaLabel = 'Ήχος';
$('btn-director-toggle').ariaLabel = 'Σκηνοθεσία';
$('btn-audio').addEventListener('click', () => {
  if (AudioSys.enabled) {
    if (G.phase === 'READING' && G.curQ) queueMicrotask(() => G.openInputs?.());
    AudioSys.cheer?.stop();
    window.speechSynthesis?.cancel();
    Studio.hostTalking = false;
    queueMicrotask(() => Cast.stop(true));
  } else AudioSys.unlock();
});
