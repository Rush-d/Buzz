'use strict';
// What a player can choose: colours, names and valid outfits. Needed before any 3D is loaded.

// One colour for each seat.
const swatch = ['#2a9aff', '#ff753b', '#10db98', '#ffbe20', '#ee66c7', '#70f6ee'];
const fabrics = [
    0x1b3f9c, 0xb41f3c, 0x0b6a5c, 0x572897, 0x191c29, 0xf2e5d4, 0xd9497f, 0x1f9fb0, 0xd98e1f, 0xc9501f, 0x77829a, 0x69422a,
  ],
  accents = [
    0xd8342f, 0xf0b23a, 0xf0b23a, 0xf2a93b, 0xc8203f, 0x24459c, 0x3b2a78, 0xff8a3d, 0x24459c, 0x1d3a7a, 0xc8203f, 0xe0a030,
  ],
  skins = [0xffd0a6, 0xe89c68, 0xb56745, 0x7a3a29],
  looks = ['Άλεξ', 'Ίριδα', 'Σάββας', 'Ελ Τίγρε', 'Νεφέλη', 'Λέων'],
  dyes = [null, 0x191324, 0x693425, 0xe9942c, 0xffdc83, 0xf1eddf, 0xad251a, 0xe13c9a, 0x5949fa, 0x0d908b];
function styleOf(a, i = 0) {
  if (a?.accessory === 2 && a.eyes === undefined) a = { ...a, accessory: 0, eyes: 4 };
  const sel = (key, max, n) => (Number.isInteger(a?.[key]) && a[key] >= 0 && a[key] < max ? a[key] : n);
  return {
    face: sel('face', 6, i),
    hair: sel('hair', 10, 0),
    cut: sel('cut', 11, 0),
    suit: sel('suit', 12, i),
    accessory: sel('accessory', 9, 0),
    eyes: sel('eyes', 7, 0),
    tone: sel('tone', 5, 0),
  };
}
