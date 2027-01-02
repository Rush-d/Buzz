'use strict';
// Unpacks the Blender models and dresses a body: outfits, hats, glasses, palettes.

// The cast and the shared wardrobe. Every part was modelled in Blender on one body
// and one skull, so any outfit, hat or pair of glasses fits any contestant.
// Raw deflate, so the models stay small inside the page and load without waiting.
function inflate(src, size) {
  const out = new Uint8Array(size);
  let at = 0,
    pos = 0,
    bit = 0,
    have = 0;
  const bits = n => {
    while (have < n) {
      bit |= src[pos++] << have;
      have += 8;
    }
    const v = bit & ((1 << n) - 1);
    bit >>>= n;
    have -= n;
    return v;
  };
  const tree = lens => {
    const count = new Uint16Array(16),
      offs = new Uint16Array(16),
      symbol = new Uint16Array(lens.length);
    for (const l of lens) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    lens.forEach((l, i) => {
      if (l) symbol[offs[l]++] = i;
    });
    return { count, symbol };
  };
  const next = t => {
    let code = 0,
      first = 0,
      index = 0;
    for (let l = 1; l < 16; l++) {
      code |= bits(1);
      const c = t.count[l];
      if (code - c < first) return t.symbol[index + code - first];
      index += c;
      first = (first + c) << 1;
      code <<= 1;
    }
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258],
    LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193,
      12289, 16385, 24577,
    ],
    DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  for (let last = 0; !last;) {
    last = bits(1);
    const type = bits(2);
    let lit, dist;
    if (!type) {
      bit = have = 0;
      const n = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      out.set(src.subarray(pos, pos + n), at);
      at += n;
      pos += n;
      continue;
    }
    if (type === 1) {
      lit = tree([...Array(288)].map((_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = tree(Array(30).fill(5));
    } else {
      const nl = bits(5) + 257,
        nd = bits(5) + 1,
        nc = bits(4) + 4,
        cl = Array(19).fill(0);
      [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15].slice(0, nc).forEach(k => (cl[k] = bits(3)));
      const code = tree(cl),
        lens = [];
      while (lens.length < nl + nd) {
        const q = next(code);
        if (q < 16) lens.push(q);
        else {
          const v = q === 16 ? lens.at(-1) : 0;
          for (let n = q === 16 ? 3 + bits(2) : q === 17 ? 3 + bits(3) : 11 + bits(7); n--;) lens.push(v);
        }
      }
      lit = tree(lens.slice(0, nl));
      dist = tree(lens.slice(nl));
    }
    for (let q; (q = next(lit)) !== 256;)
      if (q < 256) out[at++] = q;
      else {
        const n = LB[(q -= 257)] + bits(LX[q]),
          d = next(dist),
          back = DB[d] + bits(DX[d]);
        for (let k = 0; k < n; k++, at++) out[at] = out[at - back];
      }
  }
  return out;
}
// Models travel as text so the game also opens straight from a folder. The browser unpacks them off the main thread
// where it can; inflate() above covers older phones.
function unbase(s) {
  const text = atob(s),
    out = new Uint8Array(text.length);
  for (let i = 0; i < out.length; i++) out[i] = text.charCodeAt(i);
  return out;
}
async function unpack(text, size) {
  const raw = unbase(text);
  try {
    const open = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(open).arrayBuffer());
  } catch {
    return inflate(raw, size);
  }
}
async function unpackHost() {
  if (!castPack.data) return;
  castPack.bytes = await unpack(castPack.data, castPack.size);
  castPack.data = null;
}
// A wardrobe file holds one item, or a contestant's hair and face, or the parts everybody has ("base").
const unpacked = new Set();
async function fetchPart(file) {
  await stageScript(PART_FILES.replace('*', file));
  const names = file === 'base' ? ['hand', 'legs', 'neck'] : [file, file + 'Face'].filter(n => wardrobe[n]);
  for (const n of names) {
    const d = wardrobe[n];
    if (d.d) d.bytes = await unpack(d.d, d.v * (d.s ? 12 : 9) + d.t * 6);
    d.d = null;
  }
  unpacked.add(file);
}
function partsOf(look) {
  const [cut, eyes] = own12[look.face];
  return ['base', names12[look.face], outfits[look.cut || cut][0], hats[look.accessory], specs[look.eyes || eyes]].filter(
    Boolean
  );
}
const partsReady = look => partsOf(look).every(f => unpacked.has(f));
const fetchParts = looks => Promise.all([...new Set(looks.flatMap(partsOf))].filter(f => !unpacked.has(f)).map(fetchPart));

// Undo "difference from the one before", kept small by storing signs in the lowest bit.
const unzig = z => (z & 1 ? -((z + 1) >> 1) : z >> 1);
// Triangles are stored as distance back from the newest point.
function readTriangles(b, at, m) {
  const idx = new Uint16Array(m);
  for (let q = 0, high = 0; q < m; q++) {
    const v = high - (b[at + q] | (b[at + m + q] << 8));
    idx[q] = v;
    if (v === high) high++;
  }
  return idx;
}
function castPart(name) {
  return fired('cast' + name, () => {
    const { meta, bytes: b } = castPack,
      d = meta[name],
      n = d.v,
      m = d.t * 3,
      g = new T.BufferGeometry();
    let at = 0;
    for (const k of ['body', 'trim', 'head', 'mic']) {
      if (k === name) break;
      at += meta[k].v * (meta[k].s ? 21 : 13) + meta[k].t * 6;
    }
    const pos = new Float32Array(n * 3),
      nor = new Int8Array(n * 3);
    for (let c = 0; c < 3; c++)
      for (let q = 0, v = 0, u = 0; q < n; q++) {
        v = (v + unzig(b[at + c * n + q] | (b[at + (c + 3) * n + q] << 8))) & 65535;
        pos[q * 3 + c] = d.lo[c] + ((d.hi[c] - d.lo[c]) * v) / 65535;
        nor[q * 3 + c] = u += b[at + (c + 6) * n + q];
      }
    const four = plane => {
      const a = new Uint8Array(n * 4);
      for (let c = 0; c < 4; c++) for (let q = 0; q < n; q++) a[q * 4 + c] = b[at + (plane + c) * n + q];
      return a;
    };
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
    g.setAttribute('color', new T.BufferAttribute(four(9), 4, true));
    if (d.s) {
      g.setAttribute('skinIndex', new T.BufferAttribute(four(13), 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(four(17), 4, true));
    }
    g.setIndex(new T.BufferAttribute(readTriangles(b, at + n * (d.s ? 21 : 13), m), 1));
    g.userData.shared12 = true;
    return g;
  });
}
// A wardrobe part: 12-bit positions stored as steps, octahedral normals, baked shading.
function garment(name) {
  return fired('wear' + name, () => {
    const d = wardrobe[name],
      n = d.v,
      m = d.t * 3,
      skinned = d.s,
      b = d.bytes,
      pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      idx = readTriangles(b, 9 * n, m);
    for (let c = 0; c < 3; c++)
      for (let q = 0, v = 0; q < n; q++) {
        v += unzig(b[c * n + q] | (b[(c + 3) * n + q] << 8));
        pos[q * 3 + c] = d.lo[c] + ((d.hi[c] - d.lo[c]) * v) / 4095;
      }
    for (let q = 0, u = 0, w = 0; q < n; q++) {
      u = ((u + b[6 * n + q]) << 24) >> 24;
      w = ((w + b[7 * n + q]) << 24) >> 24;
      let x = u / 127,
        y = w / 127;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      const l = Math.hypot(x, y, z);
      nor[q * 3] = x / l;
      nor[q * 3 + 1] = y / l;
      nor[q * 3 + 2] = z / l;
    }
    const zone = new Uint8Array(n),
      rough = new Uint8Array(n);
    let t = 0;
    for (const [count, z, r] of d.p)
      for (const end = t + count * 3; t < end; t++) {
        zone[idx[t]] = z;
        rough[idx[t]] = r * 255;
      }
    return { n, pos, nor, ao: b.subarray(8 * n, 9 * n), idx, zone, rough, w: skinned && b.subarray(9 * n + 2 * m) };
  });
}
const tint12 = ao => [0.3 + 0.7 * ao, 0.24 + 0.76 * ao, 0.24 + 0.76 * ao];
// Skin for the face shader, which adds colour itself and wants the shading alone.
function faceShape(name) {
  return fired('face' + name, () => {
    const g = new T.BufferGeometry();
    if (name === 'host') {
      const h = castPart('head'),
        c = h.attributes.color,
        rgb = new Float32Array(c.count * 3);
      for (let q = 0; q < c.count; q++) for (let k = 0; k < 3; k++) rgb[q * 3 + k] = c.getComponent(q, k) ** 2;
      g.copy(h);
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    } else {
      const s = garment(name + 'Face'),
        rgb = new Float32Array(s.n * 3);
      for (let q = 0; q < s.n; q++) rgb.set(tint12(s.ao[q] / 255), q * 3);
      g.setAttribute('position', new T.BufferAttribute(s.pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(s.nor, 3));
      g.setAttribute('color', new T.BufferAttribute(rgb, 3));
      g.setIndex(new T.BufferAttribute(s.idx, 1));
    }
    g.userData.shared12 = true;
    return g;
  });
}
const tailored = new T.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 0.6 });
tailored.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.rgb*vColor.rgb;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vColor.a;');
  // Necks, ears and hands carry their own gloss value, which marks them as skin.
  fleshy(shader, '1.-step(.004,abs(vColor.a-.549))');
};
tailored.customProgramCacheKey = () => 'tailored';
// Join parts into one draw, colouring each zone from the contestant's palette.
// Each part is [name, palette, move], where move may reshape a vertex in place.
function dress(parts, skinned) {
  const all = parts.map(([name, tones, move, flip]) => ({ g: garment(name), tones, move, flip })),
    n = all.reduce((a, p) => a + p.g.n, 0),
    m = all.reduce((a, p) => a + p.g.idx.length, 0);
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    col = new Uint8Array(n * 4),
    idx = new Uint32Array(m),
    ji = skinned && new Uint8Array(n * 4),
    jw = skinned && new Float32Array(n * 4),
    p = V(),
    q = V(),
    c = new T.Color();
  let o = 0,
    e = 0;
  for (const { g, tones, move, flip } of all) {
    const shades = tones.map(t => (t === undefined ? null : c.set(t).toArray()));
    for (let k = 0; k < g.n; k++) {
      p.fromArray(g.pos, k * 3);
      q.fromArray(g.nor, k * 3);
      const at = (o + k) * 4,
        w = skinned && g.w ? [g.w[k] / 255, g.w[g.n + k] / 255, g.w[2 * g.n + k] / 255] : null,
        joint = move?.(p, q, w);
      p.toArray(pos, (o + k) * 3);
      q.toArray(nor, (o + k) * 3);
      const ao = tint12(g.ao[k] / 255),
        shade = shades[g.zone[k]];
      for (let r = 0; r < 3; r++) col[at + r] = Math.sqrt(shade[r] * ao[r]) * 255;
      col[at + 3] = g.rough[k];
      if (!skinned) continue;
      if (joint) {
        ji[at] = joint;
        jw[at] = 1;
      } else {
        const [low, arm, el] = w,
          s = p.x > 0 ? 2 : 5;
        ji.set([1, 0, s, s + 1], at);
        jw.set([(1 - low) * (1 - arm), low * (1 - arm), arm * (1 - el), arm * el], at);
      }
    }
    for (let k = 0; k < g.idx.length; k += 3) {
      idx[e + k] = g.idx[k] + o;
      idx[e + k + 1] = g.idx[k + (flip ? 2 : 1)] + o;
      idx[e + k + 2] = g.idx[k + (flip ? 1 : 2)] + o;
    }
    o += g.n;
    e += g.idx.length;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 4, true));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  if (skinned) {
    geo.setAttribute('skinIndex', new T.BufferAttribute(ji, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(jw, 4));
  }
  return geo;
}
// Joints sit inside the suit, in the pose it was modelled in.
function jointed(root, body, wide = 0) {
  const m = castPack.meta,
    bones = [root, body],
    inverse = [new T.Matrix4(), new T.Matrix4()],
    arms = [],
    unit = V(1, 1, 1);
  for (const s of [1, -1]) {
    const at = [m.shoulder, m.elbow, m.wrist].map(p => V((p[0] + wide) * s, p[1], p[2])),
      turn = new T.Quaternion().setFromUnitVectors(down7, at[2].clone().sub(at[0]).normalize());
    const [upper, lower, hand] = at.map(p => {
      inverse.push(new T.Matrix4().compose(p, turn, unit).invert());
      const g = group(body);
      bones.push(g);
      return g;
    });
    arms.push({ s, upper, lower, hand, rest: [at[2], turn] });
  }
  return {
    arms,
    wear(geo) {
      const suit = new T.SkinnedMesh(geo, tailored),
        frame = new T.Skeleton(bones, inverse);
      root.add(suit);
      suit.bind(frame, new T.Matrix4());
      suit.frustumCulled = false;
      return { suit, frame };
    },
  };
}
// index: outfit, its parts, trouser and shoe colours (null keeps the jacket's own)
const outfits = [
  null,
  ['hoodie', 0x26324f, 0xece4d6],
  ['varsity', 0x26324f, 0xece4d6],
  ['suit', null, 0x22130f],
  ['tux', 0x12141d, 0x0d0d12],
  ['blazer', null, 0x22130f],
  ['roll', null, 0x22130f],
  ['champion', null, 0xd9a52e],
  ['biker', 0x15161f, 0x0f0f14],
  ['knit', 0x3a3f55, 0x3b2418],
  ['vest', null, 0x22130f],
];
const hats = [null, 'phones', 'cap', 'crown', 'beanie', 'tophat', 'sweat', 'bow', 'wreath'],
  specs = [null, null, 'round', 'square', 'sun', 'stars', null];
// What each contestant wears until the player changes it: outfit, glasses.
const own12 = [
  [3, 2],
  [5, 1],
  [6, 1],
  [7, 6],
  [8, 1],
  [4, 1],
];
// Shoulders, waist, hips, bust, arm thickness: the same clothes, cut to each build.
const builds = [
  [1, 1, 1, 0, 1],
  [0.86, 0.8, 0.94, 0.055, 0.84],
  [1.02, 1, 1, 0, 1.02],
  [1.15, 1.0, 0.97, 0.03, 1.2],
  [0.85, 0.79, 0.93, 0.05, 0.83],
  [1.05, 0.97, 0.97, 0.01, 1.06],
];
const names12 = ['alex', 'iris', 'savvas', 'tigre', 'nefeli', 'leon'];
const mixed = (c, k, to = 0) => new T.Color(c).lerp(new T.Color(to), k).getHex();
function palette12(suit, skin, hair, cut) {
  const main = fabrics[suit],
    dim = new T.Color(main).getHSL({}).l < 0.03,
    tailor = outfits[cut];
  const dark = cut === 4 || cut === 5 || cut === 6 ? (dim ? 0x3b4157 : 0x14141d) : dim ? 0x3d4560 : mixed(main, 0.55);
  const t = [];
  t[1] = main;
  t[2] = dark;
  t[3] = accents[suit];
  t[4] = skin;
  t[5] = hair;
  t[6] = 0xf6f1e6;
  t[7] = 0xe9b24c;
  t[8] = 0x15151d;
  t[9] = 0xf0e4cd;
  t[10] = 0xb4bccb;
  t[11] = tailor[1] ?? mixed(main, 0.18);
  t[12] = tailor[2];
  return t;
}
// Hair tucks under whatever sits on it. Each hat pulls nearby hair inside its own shell.
const tuck = {
  cap: p => shell12(p, 0.2, 0.765, 0.785, 0.83, smooth((p.y - 0.35 - 0.06 * p.z) / 0.14)),
  beanie: p => shell12(p, 0.25, 0.765, 0.785, 0.83, smooth((p.y - 0.3 - 0.1 * p.z) / 0.14)),
  tophat: p => {
    shell12(p, 0.2, 0.7, 0.95, 0.76, smooth((p.y - 0.44 - 0.1 * p.z) / 0.14));
  },
  crown: p => {
    const k = smooth((p.y - 0.57) / 0.1),
      r = Math.hypot(p.x / 0.635, (p.z + 0.07) / 0.7);
    if (r > 1) {
      p.x *= 1 + (1 / r - 1) * k;
      p.z = (p.z + 0.07) * (1 + (1 / r - 1) * k) - 0.07;
    }
  },
  phones: p => {
    shell12(p, 0.12, 0.855, 0.965, 9, Math.exp(-(((p.z + 0.1) / 0.12) ** 4)) * smooth((p.y + 0.1) / 0.2));
    const d = Math.hypot(p.y + 0.07, p.z + 0.16),
      k = 1 - smooth((d - 0.22) / 0.12);
    if (Math.abs(p.x) > 0.74) p.x += (Math.sign(p.x) * 0.74 - p.x) * k;
  },
  sweat: p => shell12(p, 0.18, 0.74, 0.765, 0.8, Math.exp(-(((p.y - 0.5 + 0.06 * p.z) / 0.17) ** 4))),
  wreath: p => {
    const k = Math.exp(-(((p.y - 0.6) / 0.15) ** 4)),
      r = Math.hypot(p.x / 0.72, (p.z + 0.07) / 0.775);
    if (r > 1) {
      p.x *= 1 + (1 / r - 1) * k;
      p.z = (p.z + 0.07) * (1 + (1 / r - 1) * k) - 0.07;
    }
  },
};
function shell12(p, cy, rx, ry, rz, k) {
  const y = p.y - cy,
    z = p.z + 0.07,
    r = Math.hypot(p.x / rx, y / ry, z / rz);
  if (r > 1) {
    const f = 1 + (1 / r - 1) * k;
    p.set(p.x * f, cy + y * f, z * f - 0.07);
  }
}
const STAND = 0.93,
  FEET = 1.05 * STAND - 0.75;
