'use strict';
// The bomb of the hot potato round.

const tone12 = new T.Color();
function fuseShow(st, t, mode) {
  const id = G.bombHolderId,
    player = id && st.podiums.find(p => p.id === id);
  let f = st.prop;
  if (!player && !f) return;
  if (!f) {
    const root = new T.Group(),
      ball = new T.Group();
    root.add(ball);
    st.scene.add(root);
    function part(geo, mat, x = 0, y = 0, z = 0, parent = ball) {
      const m = new T.Mesh(geo, mat);
      parent.add(m);
      m.position.set(x, y, z);
      return m;
    }
    const lit = (color, shine = 50) => new T.MeshStandardMaterial({ color, roughness: 16 / shine, metalness: 0.35 });
    const bright = color => new T.MeshBasicMaterial({ color });
    const gold = lit(0xf99328),
      heat = bright(0xff4312),
      steel = lit(0x101c35, 52);
    part(new T.SphereGeometry(0.59, 32, 20), steel);
    const ring = (r, w, m, z) => part(new T.TorusGeometry(r, w, 8, 48), m, 0, 0, z);
    ring(0.59, 0.025, gold, 0);
    ring(0.45, 0.034, gold, 0.394);
    ring(0.403, 0.021, heat, 0.438);
    part(new T.CircleGeometry(0.405, 48), bright(0x180615), 0, 0, 0.595);
    ring(0.406, 0.018, heat, 0.595);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    part(new T.PlaneGeometry(0.72, 0.72), new T.MeshBasicMaterial({ map, transparent: true }), 0, 0, 0.61);
    const neck = new T.Group();
    neck.rotation.z = -0.49;
    ball.add(neck);
    part(new T.CylinderGeometry(0.148, 0.17, 0.22, 16), gold, 0, 0.63, 0, neck);
    part(new T.CylinderGeometry(0.17, 0.17, 0.06, 16), heat, 0, 0.72, 0, neck);
    const curve = new T.CatmullRomCurve3([V(0, 0.73, 0), V(-0.08, 1.08, 0), V(0.18, 1.28, 0), V(0.43, 1.18, 0)]);
    part(new T.TubeGeometry(curve, 16, 0.054, 6, false), lit(0xfad699), 0, 0, 0, neck);
    const tip = new T.Group();
    tip.position.copy(curve.getPoint(1));
    neck.add(tip);
    part(new T.SphereGeometry(0.09, 10, 6), bright(0xffffcd), 0, 0, 0, tip);
    const sparks = [],
      box = new T.BoxGeometry(0.033, 0.17, 0.034),
      fire = bright(0xffe98a);
    for (let i = 0; i < 32; i++) sparks.push(part(box, i % 3 ? fire : heat, 0, 0, 0, root));
    const pulse = part(
      new T.RingGeometry(0.52, 0.56, 48),
      new T.MeshBasicMaterial({ color: 0xff9f22, transparent: true, opacity: 0.6, depthWrite: false }),
      0,
      0,
      0,
      root
    );
    const glow = new T.Object3D();
    root.add(glow);
    glow.position.set(0.5, 0.85, 0.76);
    st.prop = f = { root, ball, tip, sparks, pulse, glow, heat, map, from: V(), to: V(), age: 0 };
  }
  const { root, ball, tip, sparks, pulse, glow, heat, map } = f;
  const now = performance.now(),
    blast = (now - (st.blastAt || -1e5)) / 1000;
  const boom = !player && blast < 1.12 && G.phase === 'REVEAL';
  root.visible = !!(player || boom) && document.body.dataset.view === 'view-game-hud' && !st.exporting;
  if (!root.visible) {
    glow.visible = false;
    f.id = null;
    return;
  }
  glow.visible = true;
  if (G.paused) return;
  if (player) {
    f.to.copy(player.group.position);
    f.to.y += 1.13;
    f.to.z = 1.04;
    if (f.id !== id) {
      f.from.copy(f.id ? root.position : f.to);
      if (!f.id) f.from.y += 1.5;
      f.id = id;
      f.start = t;
    }
    const k = calm ? 1 : Math.min(1, (t - f.start) / 0.58);
    root.position.lerpVectors(f.from, f.to, k * k * (3 - 2 * k));
    root.position.y += calm ? 0 : 1.55 * sin(k * pi) + 0.05 * sin(t * 6);
    ball.rotation.z = calm ? 0 : 0.1 * sin(6 * t) + 2 * pi * k;
  }
  const n = Math.max(0, Math.ceil(G.timer)),
    urgent = n <= 4;
  if (n !== f.n) {
    f.n = n;
    const c = map.image.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#fffae6';
    c.font = '900 91px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(n), 64, 69);
    map.needsUpdate = true;
  }
  const beat = calm ? 0 : Math.pow(0.5 + 0.5 * sin(t * (urgent ? 15 : 7)), 3);
  ball.visible = !boom;
  ball.scale.setScalar(1 + beat * 0.09);
  heat.color.setRGB(1, 0.08 + 0.48 * beat, 0.028);
  glow.intensity = boom ? Math.max(0, 8 - 10 * blast) : 1.17 + beat;
  pulse.scale.setScalar(boom ? 1 + blast * 6 : 1.21 + beat * 0.46);
  pulse.material.opacity = boom ? Math.max(0, 1 - blast) : 0.23 + 0.46 * beat;
  tip.updateWorldMatrix(true, false);
  const base = root.worldToLocal(tip.getWorldPosition(V()));
  sparks.forEach((s, i) => {
    s.visible = boom || i < 10;
    if (!s.visible) return;
    const a = i * 2.4,
      r = boom ? blast * (1.9 + (i % 7)) : 0.06 + 0.34 * ((t * 3 + i * 0.37) % 1);
    if (boom) s.position.set(0, -blast * blast * 3, 0.5);
    else s.position.copy(base);
    s.position.x += r * cos(a);
    s.position.y += r * sin(a);
    s.rotation.z = a - pi / 2;
    s.scale.setScalar(boom ? Math.max(0, 3 - 3 * blast) : 0.7);
  });
}
