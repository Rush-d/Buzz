'use strict';
// Seats, roles, per-round instructions, room opening, bots, quick demo.

function localSeat() {
  return {
    id: G.myId,
    isLocal: true,
    isBot: false,
    connected: true,
    name: (nick7 || 'Οικοδεσπότης').replace(/[<>&]/g, ''),
    seatId: 0,
    look: profile7,
    color: swatch[0],
    score: 0,
  };
}
function setSeat(play) {
  if (G.phase !== 'LOBBY' || G.role !== 'host') return;
  const others = G.players.filter(p => !p.isLocal);
  if (play && others.length >= 6) return toast('Έξι θέσεις γεμάτες. Δεν υπάρχει κενή θέση.');
  G.players = play ? [localSeat(), ...others] : others;
  G.players.forEach((p, i) => {
    p.seatId = i;
    p.color = swatch[i];
  });
  renderPlayers();
  sendStateSync();
}
document.getElementById('seatIn').onclick = () => setSeat(true);
document.getElementById('seatOut').onclick = () => setSeat(false);
function roles() {
  const play = G.players.some(p => p.isLocal);
  $('seatIn').setAttribute('aria-pressed', play);
  $('seatOut').setAttribute('aria-pressed', !play);
  $('seatHelp').textContent = play
    ? 'Παίζεις από εδώ και μαζεύεις βαθμούς.'
    : 'Δεν παίζεις. Οι άλλοι απαντούν από τα κινητά τους.';
  $('btn-start-match').textContent = play ? 'Έναρξη • Παίζω κι εγώ' : 'Έναρξη • Μόνο παρουσίαση';
}
const directions = {
  speed: 'Πάτησε απάντηση. Η ταχύτητα δίνει πόντους.',
  fastest: 'Πάτα BUZZ! Μόνο ο πρώτος απαντά.',
  bomb: 'Σωστή απάντηση: +100 και η βόμβα φεύγει!',
  steal: 'Πάτησε απάντηση για να κλέψεις πόντους.',
  wager: 'Πάτησε απάντηση για το ποντάρισμα.',
  final: 'Διάλεξε απάντηση για 600 πόντους!',
  pie: 'Σωστή απάντηση +300. Αν πετύχεις παίκτη που έκανε λάθος, κερδίζεις άλλα 120!',
  ally: 'Σωστή απάντηση +300. Διάλεξε σύμμαχο. Αν το βρει κι εκείνος, παίρνεις άλλα 150!',
  poll: 'Ψήφισε, δες την κατανομή και άλλαξε γνώμη αν θέλεις. Σωστή τελική απάντηση +300.',
  survey: 'Ποια απάντηση ήρθε πρώτη; 500, 300, 200, 100 ή 0 βαθμοί.',
  phrase: 'Διάλεξε γράμμα. Κάθε εμφάνιση +100, η λύση +200.',
};
function guide(s, guest) {
  const phase = s.phase,
    m = s.round.id,
    me = s.seats.find(x => x.id === G.myId);
  const name = id => s.seats.find(x => x.id === id)?.name || '…';
  if (s.paused) return 'Παύση • Περίμενε τη συνέχεια';
  if (phase === 'LOBBY') return 'Μπήκες! Περίμενε την έναρξη.';
  if (phase === 'PODIUM') return 'Τέλος παιχνιδιού • ' + (me?.score || 0) + ' πόντοι';
  if (phase === 'INTERMISSION') return 'Επόμενος γύρος • ' + s.round.short;
  if (phase === 'WAGER')
    return !me
      ? 'Οι παίκτες ποντάρουν.'
      : me.stake
        ? '✓ Πόνταρες ' + me.stake + ' • Περιμένουμε τους άλλους'
        : 'Πόνταρε! Αν αργήσεις, παίζεις ' + WAGERS[0] + '.';
  if (phase === 'READING') return !s.question ? s.round.short + ' • ' + directions[m] : 'Άκου την ερώτηση. Περίμενε το σήμα.';
  if (phase === 'REVEAL')
    return (s.hostLine || 'Τέλος χρόνου!') + (guest && s.question?.rank ? ' • Πηγή: ' + s.question.source : '');

  if (!me) return 'Μόνο παρουσίαση • Οι παίκτες απαντούν στα κινητά.';
  if (me.answered) return '✓ Καταχωρήθηκε • Περιμένουμε τους άλλους';
  if (m === 'fastest' && s.fastestId)
    return s.fastestId === me.id ? 'Κέρδισες το BUZZ! Πάτα απάντηση.' : 'Απαντά ο παίκτης ' + name(s.fastestId) + '.';
  if (m === 'bomb' && s.bombHolderId !== me.id) return 'Βόμβα • ' + name(s.bombHolderId) + ' απαντά. Περίμενε.';
  if (me.waiting) return m === 'phrase' ? 'Λάθος γράμμα! Περίμενε λίγο.' : 'Λάθος! Μια ανάσα και ξανά.';
  if (m === 'bomb' && s.retry) return 'Λάθος! Δοκίμασε ξανά πριν σκάσει!';
  if (m === 'wager') return 'Διάλεξε απάντηση • ' + me.stake + ' πόντοι';
  if (m === 'phrase') return (guest ? s.phrase?.hint + ' • ' : '') + directions.phrase;
  return directions[m] || '';
}
function guideHost(s) {
  if (document.body.dataset.view !== 'view-game-hud') return;
  const skip = s.phase === 'READING' && s.question && !s.paused;
  $('openNow').hidden = !skip;
  if (['ANSWER_OPEN', 'BUZZ_OPEN', 'READING', 'WAGER', 'PHRASE_OPEN'].includes(s.phase)) setBanner(guide(s, false));
}
document.getElementById('openNow').onclick = () => {
  if (G.phase === 'READING' && !G.paused && G.curQ) {
    Cast.stop();
    window.speechSynthesis?.cancel();
    G.openInputs?.();
  }
};

function openHostLobby() {
  AudioSys.unlock();
  studioBoot();
  G.role = 'host';
  G.players = [localSeat()];
  G.curQ = null;
  G.readLocked = false;
  G.roundIdx = 0;
  G.answers.clear();
  G.roomCode = makeCode();
  G.hostEpoch = 0;
  G.phase = 'LOBBY';
  document.getElementById('lobby-code').textContent = G.roomCode;
  document.getElementById('lobby-mode-label').textContent = G.roomMode.toUpperCase();
  document.getElementById('hud-room-code').textContent = G.roomCode;
  document.getElementById('hud-room-pill').classList.remove('hidden');
  renderInviteQR();
  showView('view-lobby');
  Studio.setCam('crane');
  renderPlayers();
  initHostPeer(false);
}
function addBot() {
  if (G.players.length >= 6) return toast('Μέγιστο: 6 παίκτες');
  AudioSys.unlock();
  const seatId = G.players.length,
    arch = ARCHETYPES[seatId % 4];
  G.players.push({
    id: 'bot-' + Date.now() + Math.random(),
    seatId,
    name: seatId >= 4 ? looks[seatId] : arch.defaultName,
    color: swatch[seatId],
    score: 0,
    isBot: true,
    connected: true,
  });
  AudioSys.buzz();
  renderPlayers();
  sendStateSync();
}
function startQuickDemo() {
  AudioSys.unlock();
  studioBoot();
  G.role = 'host';
  G.roomCode = '';
  G.hostEpoch = 0;
  G.players = [
    {
      id: G.myId,
      seatId: 0,
      look: profile7,
      name: nick7 || 'Εσύ',
      color: '#0088ff',
      score: 0,
      isBot: false,
      isLocal: true,
      connected: true,
    },
    {
      id: 'b1',
      seatId: 1,
      look: styleOf({}, profile7.face === 1 ? 0 : 1),
      name: profile7.face === 1 ? 'Άλεξ' : 'Μαρία',
      color: '#ff7700',
      score: 0,
      isBot: true,
      connected: true,
    },
    {
      id: 'b2',
      seatId: 2,
      look: styleOf({}, profile7.face === 2 ? 0 : 2),
      name: 'Κώστας',
      color: '#00cc55',
      score: 0,
      isBot: true,
      connected: true,
    },
    {
      id: 'b3',
      seatId: 3,
      look: styleOf({}, profile7.face === 3 ? 0 : 3),
      name: profile7.face === 3 ? 'Άλεξ' : 'Ελ Τίγρε',
      color: '#ffcc00',
      score: 0,
      isBot: true,
      connected: true,
    },
  ];
  renderPlayers();
  startMatch();
}
function initColorChips() {
  const box = document.getElementById('join-colors');
  box.innerHTML = '';
  BUZZ_COLORS.forEach((hex, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `w-8 h-8 rounded-full border-2 ${i === 0 ? 'border-white scale-110' : 'border-transparent opacity-75'}`;
    b.style.background = hex;
    b.addEventListener('click', () => {
      G.selectedColor = hex;
      box.querySelectorAll('button').forEach(x => {
        x.classList.remove('border-white', 'scale-110');
        x.classList.add('border-transparent', 'opacity-75');
      });
      b.classList.add('border-white', 'scale-110');
      b.classList.remove('border-transparent', 'opacity-75');
    });
    box.appendChild(b);
  });
}
