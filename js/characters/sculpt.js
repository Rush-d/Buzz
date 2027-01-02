'use strict';
// Geometry toolkit: materials, lathes, lofts, clay sculpting, and the cache (fired).

const T = THREE,
  V = (...xyz) => new T.Vector3(...xyz),
  pi = Math.PI,
  { sin, cos, pow } = Math;
const swatch = ['#2a9aff', '#ff753b', '#10db98', '#ffbe20', '#ee66c7', '#70f6ee'];
const gold = 0xffbc36,
  ink = 0x130f28,
  white = 0xfffbef;
const sphere = new T.SphereGeometry(1, 20, 14),
  bead = new T.SphereGeometry(1, 10, 8);
const mats = new Map();
function material(c) {
  if (c.isMaterial) return c;
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.6, side: T.DoubleSide }));
  return mats.get(c);
}
function attach(p, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z);
  p.add(obj);
  return obj;
}
function group(p, ...pos) {
  return attach(p, new T.Group(), ...pos);
}
function mesh(p, geo, c, ...pos) {
  return attach(p, new T.Mesh(geo, material(c)), ...pos);
}
function ball(p, c, x, y, z, w, h = w, d = w, r = 0) {
  const m = mesh(p, Math.max(w, h, d) < 0.085 ? bead : sphere, c, x, y, z);
  m.scale.set(w, h, d);
  m.rotation.z = r;
  return m;
}
function ring(p, c, x, y, z, r, w) {
  return mesh(p, new T.TorusGeometry(r, w, 8, 36), c, x, y, z);
}
function arc(p, c, r, pts) {
  const path = new T.CatmullRomCurve3(pts.map(a => V(...a)));
  return mesh(p, new T.TubeGeometry(path, Math.max(10, pts.length * 3), r, 7, false), c);
}
// Horizontal contours define the jaw, cheeks, skull and tailored jacket.
function loft(p, c, rows, n = 36) {
  const pts = [],
    idx = [],
    q = new T.CatmullRomCurve3(rows.map(([y, w, d]) => V(w, y, d)));
  for (let j = 0; j <= (rows.length - 1) * 3; j++) {
    const t = j / 3,
      k = Math.min(rows.length - 2, Math.floor(t)),
      o = (rows[k][3] || 0) * (1 - t + k) + (rows[k + 1][3] || 0) * (t - k);
    const a = q.getPoint(t / (rows.length - 1));
    for (let i = 0; i < n; i++) {
      const h = (i * 2 * pi) / n,
        b = j * n + i,
        e = j * n + ((i + 1) % n);
      pts.push(a.x * sin(h), a.y, a.z * cos(h) + o);
      if (j) idx.push(b - n, e - n, b, e - n, e, b);
    }
  }
  return surface(p, c, pts, idx);
}
function surface(p, c, pts, idx) {
  let g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(p, g, c);
}
function patch(p, c, ...pts) {
  const idx = [];
  for (let i = 2; i < pts.length; i++) idx.push(0, i - 1, i);
  return surface(p, c, pts.flat(), idx);
}
// One shaded draw for the rigid details of each bone.
const batched = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMapIntensity: 0.6, side: T.DoubleSide });
function bake(p) {
  let vertices = [],
    normals = [],
    colors = [],
    indices = [],
    v = V(),
    m = new T.Matrix3();
  for (const child of [...p.children]) {
    if (!child.isMesh || child.userData.live) continue;
    const geo = child.geometry,
      { position, normal, color } = geo.attributes,
      base = vertices.length / 3,
      co = child.material.color;
    child.updateMatrix();
    m.getNormalMatrix(child.matrix);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(child.matrix).toArray(vertices, vertices.length);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(m).toArray(normals, normals.length);
      if (color) colors.push(color.getX(i) * co.r, color.getY(i) * co.g, color.getZ(i) * co.b);
      else co.toArray(colors, colors.length);
    }
    if (geo.index) {
      for (const i of geo.index.array) indices.push(i + base);
    } else for (let i = 0; i < position.count; i++) indices.push(i + base);
    p.remove(child);
  }
  if (!vertices.length) return;
  let geo = new T.BufferGeometry();
  for (let [n, a] of [
    ['position', vertices],
    ['normal', normals],
    ['color', colors],
  ])
    geo.setAttribute(n, new T.Float32BufferAttribute(a, 3));
  geo.setIndex(indices);
  mesh(p, geo, batched);
}
// Clay kernel. A form is a signed distance function, so noses, knuckles and
// locks of hair melt into each other instead of reading as stuck-on balls.
const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  },
  smax = (a, b, k) => -smin(-a, -b, k);
const egg = (x, y, z, rx, ry, rz) => {
  x /= rx;
  y /= ry;
  z /= rz;
  const a = Math.sqrt(x * x + y * y + z * z);
  if (a < 1e-4) return -Math.min(rx, ry, rz);
  x /= rx;
  y /= ry;
  z /= rz;
  return (a * (a - 1)) / Math.sqrt(x * x + y * y + z * z);
};
// A tapered lock through [x,y,z,radius] points. near() keeps only the part that
// can matter inside a small sphere, which is what makes sculpting quick.
function strand(pts, steps = 14) {
  const q = new T.CatmullRomCurve3(pts.map(a => V(...a))),
    w = new T.CatmullRomCurve3(pts.map(a => V(a[3], 0, 0))),
    bones = [];
  let last;
  for (let j = 0; j <= steps; j++) {
    const t = j / steps,
      p = q.getPoint(t),
      n = [p.x, p.y, p.z, Math.max(0.008, w.getPoint(t).x)];
    if (last) {
      const dx = n[0] - last[0],
        dy = n[1] - last[1],
        dz = n[2] - last[2];
      bones.push([...last, dx, dy, dz, n[3] - last[3], dx * dx + dy * dy + dz * dz]);
    }
    last = n;
  }
  const field = list => (x, y, z) => {
    let d = 9;
    for (let j = 0; j < list.length; j++) {
      const b = list[j],
        px = x - b[0],
        py = y - b[1],
        pz = z - b[2];
      let t = (px * b[4] + py * b[5] + pz * b[6]) / b[8];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ux = px - b[4] * t,
        uy = py - b[5] * t,
        uz = pz - b[6] * t,
        e = Math.sqrt(ux * ux + uy * uy + uz * uz) - b[3] - b[7] * t;
      if (e < d) d = e;
    }
    return d;
  };
  const all = field(bones);
  all.near = (x, y, z, r) => {
    const list = bones.filter(b => field([b])(x, y, z) < r);
    return list.length ? field(list) : null;
  };
  return all;
}
const bone = (x, y, z, a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2],
    t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - a[3] - (b[3] - a[3]) * t;
};
// Normals come from the field itself. Creases are darkened once, at build time.
function finish(whole, pts, idx, local) {
  const normals = [],
    shade = [],
    e = 0.006;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i],
      y = pts[i + 1],
      z = pts[i + 2],
      fn = local ? local[i / 3] : whole;
    let a = fn(x + e, y, z) - fn(x - e, y, z),
      b = fn(x, y + e, z) - fn(x, y - e, z),
      c = fn(x, y, z + e) - fn(x, y, z - e);
    const l = Math.sqrt(a * a + b * b + c * c) || 1;
    a /= l;
    b /= l;
    c /= l;
    normals.push(a, b, c);
    const o = clamp01(fn(x + a * 0.07, y + b * 0.07, z + c * 0.07) / 0.07),
      s = 0.5 + 0.5 * o;
    shade.push(s, s * (0.95 + 0.05 * o), s * (0.92 + 0.08 * o));
  }
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3],
      ux = pts[b] - pts[a],
      uy = pts[b + 1] - pts[a + 1],
      uz = pts[b + 2] - pts[a + 2],
      vx = pts[c] - pts[a],
      vy = pts[c + 1] - pts[a + 1],
      vz = pts[c + 2] - pts[a + 2];
    const n = k => normals[a + k] + normals[b + k] + normals[c + k];
    if ((uy * vz - uz * vy) * n(0) + (uz * vx - ux * vz) * n(1) + (ux * vy - uy * vx) * n(2) < 0) {
      const q = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = q;
    }
  }
  const g = new T.BufferGeometry();
  for (const [n, a] of [
    ['position', pts],
    ['normal', normals],
    ['color', shade],
  ])
    g.setAttribute(n, new T.Float32BufferAttribute(a, 3));
  g.setIndex(idx);
  g.userData.shared12 = true;
  return g;
}
// Surface nets. Blocks far from the surface are skipped
// and the rest only see the locks that reach them, so a full head of hair
// costs a few milliseconds and no download.
function sculpt(whole, lo, hi, h) {
  const B = 4,
    n = lo.map((a, k) => Math.ceil((hi[k] - a) / h / B) * B + 1),
    [nx, ny, nz] = n,
    f = new Float32Array(nx * ny * nz).fill(9),
    at = (i, j, k) => i + nx * (j + ny * k);
  const nb = n.map(a => (a - 1) / B),
    fields = new Array(nb[0] * nb[1] * nb[2]),
    seen = new Uint8Array(nx * ny * nz),
    X = i => lo[0] + i * h,
    Y = j => lo[1] + j * h,
    Z = k => lo[2] + k * h;
  for (let k = 0; k < nz - 1; k += B)
    for (let j = 0; j < ny - 1; j += B)
      for (let i = 0; i < nx - 1; i += B) {
        const cx = X(i + 2),
          cy = Y(j + 2),
          cz = Z(k + 2),
          own = whole.near ? whole.near(cx, cy, cz, h * B * 2.3) : whole,
          mid = own(cx, cy, cz),
          near = Math.abs(mid) < h * B * 1.35;
        fields[i / B + nb[0] * (j / B + (nb[1] * k) / B)] = own;
        for (let c = k; c <= k + B; c++)
          for (let b = j; b <= j + B; b++)
            for (let a = i; a <= i + B; a++) {
              const q = at(a, b, c);
              if (seen[q]) continue;
              if (near) {
                f[q] = own(X(a), Y(b), Z(c));
                seen[q] = 1;
              } else f[q] = mid;
            }
      }
  const ids = new Int32Array(nx * ny * nz).fill(-1),
    pts = [],
    idx = [],
    local = [],
    e = 0.004;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        const o = at(i, j, k),
          c = [o, o + 1, o + nx, o + nx + 1, o + nx * ny, o + nx * ny + 1, o + nx * ny + nx, o + nx * ny + nx + 1];
        for (const q of c) if (f[q] < 0) inside++;
        if (!inside || inside === 8) continue;
        let x = 0,
          y = 0,
          z = 0,
          m = 0;
        for (let a = 0; a < 8; a++)
          for (const bit of [1, 2, 4]) {
            if (a & bit) continue;
            const p = f[c[a]],
              q = f[c[a | bit]];
            if (p < 0 === q < 0) continue;
            const t = p / (p - q);
            m++;
            x += (a & 1) + (bit === 1 ? t : 0);
            y += ((a >> 1) & 1) + (bit === 2 ? t : 0);
            z += (a >> 2) + (bit === 4 ? t : 0);
          }
        const fn = fields[(i >> 2) + nb[0] * ((j >> 2) + nb[1] * (k >> 2))];
        x = X(i + x / m);
        y = Y(j + y / m);
        z = Z(k + z / m);
        const d = fn(x, y, z),
          gx = fn(x + e, y, z) - d,
          gy = fn(x, y + e, z) - d,
          gz = fn(x, y, z + e) - d,
          l = gx * gx + gy * gy + gz * gz || 1,
          step = ((Math.max(-h * 0.5, Math.min(h * 0.5, d)) * e) / l) * Math.min(1, Math.sqrt(l) / e);
        ids[o] = pts.length / 3;
        local.push(fn);
        pts.push(x - gx * step, y - gy * step, z - gz * step);
      }
  const quad = (a, b, c, d) => {
      if (Math.min(ids[a], ids[b], ids[c], ids[d]) >= 0) idx.push(ids[a], ids[b], ids[c], ids[a], ids[c], ids[d]);
    },
    sy = nx,
    sz = nx * ny;
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k),
          s = f[o] < 0;
        if (s !== f[o + 1] < 0) quad(o, o - sy, o - sy - sz, o - sz);
        if (s !== f[o + sy] < 0) quad(o, o - 1, o - 1 - sz, o - sz);
        if (s !== f[o + sz] < 0) quad(o, o - 1, o - 1 - sy, o - sy);
      }
  return finish(whole, pts, idx, local);
}
function mirrored(g) {
  const m = g.clone(),
    p = m.attributes.position,
    n = m.attributes.normal,
    ix = m.index.array;
  for (let i = 0; i < p.count; i++) {
    p.setX(i, -p.getX(i));
    n.setX(i, -n.getX(i));
  }
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    ix[i] = ix[i + 1];
    ix[i + 1] = a;
  }
  m.userData.shared12 = true;
  return m;
}
const kiln = new Map();
function fired(key, make) {
  if (!kiln.has(key)) kiln.set(key, make());
  return kiln.get(key);
}
