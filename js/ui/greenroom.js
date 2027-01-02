'use strict';
// The player card: name, photo, outfit, hat, glasses.

let saved7 = {};
try {
  saved7 = JSON.parse(localStorage.getItem('buzz7style')) || {};
} catch {}
const cleanName = n =>
  String(n || '')
    .replace(/[<>&]/g, '')
    .trim()
    .slice(0, 12);
let profile7 = styleOf(saved7.look),
  nick7 = cleanName(saved7.name),
  draft7,
  photo7 = saved7.sculpted ? saved7.photo || '' : '';
$('join-name-input').value = nick7;
document.body.insertAdjacentHTML(
  'beforeend',
  '<dialog id="greenroom"><header><b>Ο ΠΑΙΚΤΗΣ ΜΟΥ</b><button id="cancel7">✕</button></header><div id="mirror7" class="theatre"><div id="inspect12"><button id="zoom12">Κοντινό</button><button id="mode12">Υλικό</button></div><div class="castStill"></div></div><input id="nick7" placeholder="Όνομα σκηνής" maxlength="12"><nav id="jump8"></nav><div id="options7"></div><button id="keep7">Αποθήκευση</button></dialog>'
);
$('roundPicker').insertAdjacentHTML('beforebegin', '<button id="dress7" class="wardrobe"></button>');
$('join-name-input').insertAdjacentHTML('beforebegin', '<button id="joinDress7" class="wardrobe"></button>');
const room7 = $('greenroom');
$('inspect12').onpointerdown = e => e.stopPropagation();
$('zoom12').onclick = () => {
  Studio.zoom12 = !Studio.zoom12;
  $('zoom12').textContent = Studio.zoom12 ? 'Πορτρέτο' : 'Κοντινό';
};
$('mode12').onclick = () => {
  Studio.mode12 = ((Studio.mode12 || 0) + 1) % 3;
  Studio.model?.inspect12(Studio.mode12);
  $('mode12').textContent = ['Υλικό', 'Πηλός', 'Πλέγμα'][Studio.mode12];
};
room7.addEventListener('close', () => {
  Studio.turn = 0;
  Studio.mode12 = 0;
  Studio.zoom12 = false;
  $('zoom12').textContent = 'Κοντινό';
  $('mode12').textContent = 'Υλικό';
});
function paintProfile() {
  for (const el of document.querySelectorAll('.wardrobe')) {
    el.innerHTML = '<i></i><strong></strong><span>Εμφάνιση　›</span>';
    el.querySelector('strong').textContent = nick7 || 'Ο παίκτης μου';
    el.firstChild.style.backgroundImage = 'url(' + (photo7 || portraits[profile7.face]) + ')';
  }
}
paintProfile();
const choices7 = [
  ['face', 'Πρόσωπο', looks],
  ['hair', 'Μαλλιά', ['Φυσικά', 'Μαύρα', 'Καστανά', 'Χάλκινα', 'Ξανθά', 'Πλατινέ', 'Κόκκινα', 'Ροζ', 'Μωβ', 'Πετρόλ']],
  ['tone', 'Τόνος', ['Αρχικό', 'Ανοιχτό', 'Θερμό', 'Χάλκινο', 'Σκούρο']],
  [
    'cut',
    'Ρούχα',
    [
      'Δικό του',
      'Φούτερ',
      'Varsity',
      'Κοστούμι',
      'Σμόκιν',
      'Σακάκι',
      'Ζιβάγκο',
      'Πρωταθλητής',
      'Δερμάτινο',
      'Πουλόβερ',
      'Γιλέκο',
    ],
  ],
  [
    'suit',
    'Χρώμα',
    ['Μπλε', 'Κόκκινο', 'Πράσινο', 'Μωβ', 'Μαύρο', 'Ιβουάρ', 'Ροζ', 'Τιρκουάζ', 'Μουσταρδί', 'Πορτοκαλί', 'Γκρι', 'Καφέ'],
  ],
  [
    'accessory',
    'Κεφάλι',
    ['Τίποτα', 'Ακουστικά', 'Καπέλο', 'Στέμμα', 'Σκούφος', 'Ημίψηλο', 'Αθλητική κορδέλα', 'Φιόγκος', 'Στεφάνι'],
  ],
  ['eyes', 'Γυαλιά', ['Δικά του', 'Χωρίς', 'Στρογγυλά', 'Τετράγωνα', 'Ηλίου', 'Αστέρια', 'Μάσκα']],
];
function fit7() {
  const lite = document.body.classList.contains('lite');
  if (lite) still('mirror7', [draft7.face]);
  else Studio.preview(draft7);

  const tabs = $('options7');
  const scroll = tabs.scrollTop;
  tabs.replaceChildren();
  $('jump8').replaceChildren();
  const palettes = { tone: [null, ...skins], suit: fabrics, hair: dyes };
  for (const [key, title, values] of choices7) {
    if (lite && key !== 'face') continue;
    const row = document.createElement('section');
    row.className = 'palette ' + key;
    const name = document.createElement('small');
    name.textContent = title + '  ·  ' + values[draft7[key]];
    row.append(name);
    values.forEach((v, n) => {
      const b = document.createElement('button');
      b.title = v;
      b.ariaLabel = v;
      b.setAttribute('aria-pressed', draft7[key] === n);
      if (palettes[key]) {
        const color = palettes[key][n];
        if (color) b.style.background = '#' + color.toString(16).padStart(6, '0');
        else b.textContent = '↺';
      } else if (key === 'face') setArt(b, n);
      else b.textContent = v;
      b.onclick = () => {
        draft7[key] = n;
        fit7();
      };
      row.append(b);
    });
    tabs.append(row);
    const shortcut = document.createElement('button');
    shortcut.textContent = title;
    shortcut.onclick = () => tabs.scrollTo({ top: row.offsetTop, behavior: 'smooth' });
    $('jump8').append(shortcut);
  }
  tabs.scrollTop = scroll;
}

for (const btn of document.querySelectorAll('.wardrobe'))
  btn.onclick = () => {
    studioBoot();
    draft7 = { ...profile7 };
    $('nick7').value = btn.id === 'joinDress7' ? $('join-name-input').value : nick7;
    room7.showModal();
    fit7();
    $('cancel7').focus();
  };
$('cancel7').onclick = () => room7.close();
$('mirror7').onpointerdown = e => {
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  const last = Studio.turn || 0,
    x = e.clientX;
  el.onpointermove = a => {
    if (el.hasPointerCapture(a.pointerId)) Studio.turn = last + (a.clientX - x) * 0.012;
  };
};
$('keep7').onclick = () => {
  profile7 = { ...draft7 };
  nick7 = cleanName($('nick7').value);
  $('join-name-input').value = nick7;
  photo7 = '';
  if (!document.body.classList.contains('lite')) {
    const r = Studio.renderer;
    r.setPixelRatio(1);
    r.setSize(180, 204, false);
    Studio.dims = '';
    Studio.exporting = true;
    Studio.draw(180, 204, 'export', 5);
    Studio.exporting = false;
    photo7 = r.domElement.toDataURL('image/webp', 0.84);
  }
  try {
    localStorage.setItem('buzz7style', JSON.stringify({ name: nick7, look: profile7, photo: photo7, sculpted: true }));
  } catch {}
  paintProfile();
  room7.close();
};
