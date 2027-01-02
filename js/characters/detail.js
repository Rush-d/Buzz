'use strict';
// Shadows are soft and small, so they are cast by lighter copies of the heavy shapes. The picture keeps full detail.

// Joins points that are closer than `cell` and face the same main way. The points themselves stay where they are, so
// clothes, skin and movement need nothing extra. `cut` splits the list of triangles, so a part can still be hidden.
function thinned(geo, cell, cut = geo.index.count) {
  const { position: p, normal: n, color: c } = geo.attributes,
    full = geo.index.array,
    seen = new Map(),
    to = new Uint32Array(p.count),
    step = x => Math.round(x / cell) + 128;
  for (let i = 0; i < p.count; i++) {
    const x = n.getX(i),
      y = n.getY(i),
      z = n.getZ(i),
      most = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)),
      facing =
        (most === Math.abs(x) ? 0 : most === Math.abs(y) ? 2 : 4) +
        ((most === Math.abs(x) ? x : most === Math.abs(y) ? y : z) > 0),
      tone = c ? (c.getX(i) * 1.99) | ((c.getY(i) * 1.99) << 2) | ((c.getZ(i) * 1.99) << 4) : 0,
      key = (((step(p.getX(i)) * 256 + step(p.getY(i))) * 256 + step(p.getZ(i))) * 8 + facing) * 64 + tone;
    if (!seen.has(key)) seen.set(key, i);
    to[i] = seen.get(key);
  }
  const out = [];
  let kept = 0;
  for (let i = 0; i < full.length; i += 3) {
    if (i === cut) kept = out.length;
    const a = to[full[i]],
      b = to[full[i + 1]],
      d = to[full[i + 2]];
    if (a !== b && b !== d && d !== a) out.push(a, b, d);
  }
  return { index: new T.BufferAttribute(new geo.index.array.constructor(out), 1), kept: kept || out.length };
}
function lightShadows(p) {
  p.group.traverse(m => {
    const geo = m.geometry;
    if (!m.isMesh || !m.castShadow || (geo.index?.count || 0) < 6000) return;
    const own = m === p.suit,
      full = geo.index,
      low = (!own && geo.userData.low) || thinned(geo, 0.08, own ? p.seated : undefined);
    if (!own) geo.userData.low = low;
    m.onBeforeShadow = () => {
      geo.index = low.index;
      if (own) geo.setDrawRange(0, p.desk.visible ? low.kept : low.index.count);
    };
    m.onAfterShadow = () => {
      geo.index = full;
      if (own) geo.setDrawRange(0, p.desk.visible ? p.seated : p.whole);
    };
  });
}
