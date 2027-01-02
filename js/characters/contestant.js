'use strict';
// A contestant: building, name and score panel, and how they move and react.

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
function labelTex(str, w = 512, h = 192, col = '#fff1bc', bg = '#090d1e') {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);
  c.fillStyle = col;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'italic 1000 ' + h * 0.77 + 'px "Noto Sans",sans-serif';
  c.fillText(str, w * 0.48, h * 0.5, w * 0.9);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map });
}
function performer(parent, i, look = {}, seat = i) {
  if (i === 4 && look.face === undefined) return presenter(parent);
  const root = group(parent),
    fig = group(root, 0, FEET, 0),
    body = group(fig),
    head = group(body, 0, 2.27, -0.02),
    crown = group(head, 0, 0.52, 0.08),
    name = names12[i],
    shape = wardrobe[name];
  fig.scale.setScalar(STAND);
  crown.scale.setScalar(0.7);
  const cut = look.cut || own12[i][0],
    eyes = look.eyes || own12[i][1],
    hat = hats[look.accessory || 0],
    cast = i > 3 ? i + 1 : i;
  const skin = look.tone ? skins[look.tone - 1] : faces12[cast][0],
    hair = dyes[look.hair] ?? faces12[cast][1],
    tones = palette12(look.suit ?? i, skin, hair, cut);
  const pull = hat && tuck[hat],
    trim = [
      [
        name,
        tones,
        pull &&
          (p => {
            if (Math.abs(p.x) < 0.7 || p.y > 0.22 || hat === 'phones') pull(p);
          }),
      ],
    ];
  if (hat) trim.push([hat, tones]);
  if (specs[eyes]) trim.push([specs[eyes], tones]);
  const rig = face(crown, cast, {
    skin,
    hair,
    name,
    eye: shape.eye,
    brow: shape.brow,
    trim: dress(trim),
    masked: eyes === 6,
    build: V(...shape.nose),
  });
  const [sh, waist, hip, bust, arm] = builds[i],
    wide = 0.5 * (sh - 1),
    { shoulder, wrist } = castPack.meta,
    dir = V(wrist[0] - shoulder[0], wrist[1] - shoulder[1], 0).normalize(),
    joints = jointed(fig, body, wide);
  const ramp = (a, b, x) => smooth((x - a) / (b - a));
  // Torso and sleeve are reshaped apart and blended by the same weights that move them.
  const fit = (p, n, w) => {
    const s = p.x < 0 ? -1 : 1,
      x = p.x * s,
      y = p.y,
      k = w[1],
      f = y < 1.12 ? hip + (waist - hip) * ramp(0.55, 1.02, y) : waist + (sh - waist) * ramp(1.12, 1.62, y),
      wx = f + (1 - f) * ramp(1.72, 1.95, y);
    let tz = p.z * (1 - (1 - wx) * 0.45);
    if (p.z > 0) tz += bust * Math.exp(-(((x - 0.2) / 0.17) ** 2) - ((y - 1.43) / 0.17) ** 2) * ramp(0, 0.2, p.z);
    const rx = x - shoulder[0],
      ry = y - shoulder[1],
      a = rx * dir.x + ry * dir.y,
      px = rx - a * dir.x,
      py = ry - a * dir.y;
    const ax = shoulder[0] + wide + a * dir.x + px * arm,
      ay = shoulder[1] + a * dir.y + py * arm,
      az = p.z * arm;
    p.set(s * (x * wx * (1 - k) + ax * k), y * (1 - k) + ay * k, tz * (1 - k) + az * k);
  };
  if (cut === 5 && sh >= 1) tones[4] = tones[9] = tones[6];
  const gloves = [...tones];
  gloves[4] = skin;
  if (cut === 7) gloves[4] = tones[2];
  const grow = 1.08 * (0.55 + 0.45 * arm),
    hands = joints.arms.map(({ s, rest: [at, turn] }) => [
      'hand',
      gloves,
      (p, n) => {
        p.x *= s;
        n.x *= s;
        p.multiplyScalar(grow).applyQuaternion(turn).add(at);
        n.applyQuaternion(turn);
        return s > 0 ? 4 : 7;
      },
      s < 0,
    ]);
  const gloves12 = [...tones];
  gloves12[4] = skin;
  const neck = (p, n, w) => {
    const k = sh < 1 ? 0.84 : sh > 1.1 ? 1.12 : 1;
    p.x *= k;
    p.z = (p.z + 0.03) * k - 0.03;
  };
  const { suit, frame } = joints.wear(
    dress(
      [
        [outfits[cut][0], tones, fit],
        ['neck', gloves12, neck],
        ...hands,
        [
          'legs',
          tones,
          p => {
            const k = hip + (1 - hip) * ramp(0.1, -0.5, p.y);
            p.x *= k;
          },
        ],
      ],
      true
    )
  );
  const whole = suit.geometry.index.count,
    seated = whole - garment('legs').idx.length;
  const { arms } = joints;
  const desk = group(root),
    light = new T.MeshBasicMaterial({ color: swatch[seat] });
  desk.position.z = 0.577;
  // Slim lectern: dark body, steel top, one screen, the player's colour only on its edges.
  const body12 = group(desk),
    steel = group(desk),
    lines = group(desk);
  const slab = (p, c, w0, w1, h, d, y, z) =>
    mesh(
      p,
      new T.ExtrudeGeometry(
        new T.Shape(
          [
            [-w0, 0],
            [w0, 0],
            [w1, h],
            [-w1, h],
          ].map(a => new T.Vector2(...a))
        ),
        { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }
      ),
      c,
      0,
      y,
      z
    );
  slab(body12, 0x0c1a3c, 0.55, 0.74, 1.38, 0.52, -0.68, -0.27);
  slab(steel, 0x8d9bb5, 0.64, 0.64, 0.05, 0.66, -0.745, -0.34);
  const top = mesh(steel, new T.BoxGeometry(1.68, 0.07, 0.8), 0x8d9bb5, 0, 0.765, 0.01);
  top.rotation.x = 0.07;
  mesh(steel, new T.CylinderGeometry(0.285, 0.315, 0.06, 28), 0xaebbd2, 0, 0.82, 0);
  mesh(steel, new T.BoxGeometry(1.06, 0.99, 0.04), 0x8d9bb5, 0, 0.1, 0.285);
  for (const s of [-1, 1])
    mesh(lines, new T.BoxGeometry(0.035, 1.4, 0.04), 0xffffff, s * 0.68, 0.03, 0.29).rotation.z = -s * 0.137;
  bake(body12);
  bake(steel);
  bake(lines);
  steel.children[0].material = steel12;
  lines.children[0].material = light;
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 372;
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const screen = new T.MeshBasicMaterial({ map, toneMapped: false });
  mesh(desk, new T.PlaneGeometry(0.98, 0.91), screen, 0, 0.1, 0.308);
  desk.userData.screen = screen;
  const cap = ball(
    desk,
    new T.MeshStandardMaterial({ color: 0xd8141f, roughness: 0.2, emissive: 0x4a0004 }),
    0,
    0.86,
    0,
    0.245,
    0.107,
    0.245
  );
  root.traverse(m => {
    if (m.isMesh && m.material !== light) m.castShadow = m.receiveShadow = true;
  });
  const { disposeFace } = rig;
  rig.made.suit = suit;
  return {
    group: root,
    fig,
    suit,
    whole,
    seated,
    body,
    head,
    arms,
    desk,
    cap,
    light,
    wide,
    host: false,
    i,
    seat,
    ...rig,
    disposeFace() {
      disposeFace();
      frame.dispose();
    },
  };
}
const steel12 = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.34 });
function paintScore(p, name, score) {
  const map = p.desk.userData.screen.map,
    c = map.image.getContext('2d'),
    q = c.createLinearGradient(0, 0, 0, 372);
  q.addColorStop(0, '#1c56ad');
  q.addColorStop(1, '#0a2458');
  c.fillStyle = q;
  c.fillRect(0, 0, 400, 372);
  c.fillStyle = 'rgba(4,12,34,.55)';
  c.fillRect(0, 0, 400, 112);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.font = '700 62px "Noto Sans",sans-serif';
  c.fillText(name || '', 200, 60, 360);
  c.font = '800 148px "Noto Sans",sans-serif';
  c.fillText(String(score), 200, 246, 360);
  map.needsUpdate = true;
}
const clamp01 = x => Math.max(0, Math.min(x, 1)),
  smooth = x => clamp01(x) ** 2 * (3 - 2 * clamp01(x)),
  down7 = V(0, -1, 0);
function aimLimb(m, a, b, len) {
  const vec = b.clone().sub(a);
  m.position.copy(a);
  m.scale.y = vec.length() / len;
  m.quaternion.setFromUnitVectors(down7, vec.normalize());
}
function moveActor(p, t) {
  const { i, host, head, body, arms } = p;
  const win = ['winner', 'correct'].includes(p.reaction),
    lost = p.reaction === 'wrong',
    hit = ['locked', 'buzz'].includes(p.reaction),
    alarm = p.reaction === 'bomb',
    talk = !!(host && Studio.hostTalking);
  const u = t + i * 2.7,
    age = Math.max(0, (performance.now() - (p.reacted || 0)) * 0.001);
  const stillPose = calm || Studio.exporting,
    motion = stillPose ? 0 : 1;
  const pulse = (at, width) => motion * Math.exp(-(((age - at) / width) ** 2));
  const level = (at, duration) => (stillPose ? 1 : smooth((age - at) / duration));
  const hitTime = hit ? pulse(0.17, 0.11) : 0;
  const blink = stillPose ? 1 : 1 - 0.975 * pow(Math.max(0, cos(1.71 * u + 0.65 * p.seat)), 154);
  const style = (p.seat + i * 2) % 4,
    sign = style % 2 ? 1 : -1;
  const lift = win ? level(0.14, 0.41) : 0,
    shame = lost ? level(0.15, 0.43) : 0;
  const peek = lost ? level(1.03, 0.44) * (1 - level(2.28, 0.6)) : 0;
  const pump = win ? pulse(0.51, 0.19) + 0.58 * pulse(1.09, 0.17) + 0.4 * pulse(1.71, 0.15) : 0;
  const dip = win ? pulse(0.17, 0.11) : 0;
  const turn = host && G.phase === 'REVEAL' ? 1 : 0;
  const glance = host ? motion * pow(Math.max(0, cos(u * 1.52)), 8) : 0;
  const startle = lost ? pulse(0.19, 0.166) : 0,
    urgent = alarm ? motion * sin(9 * t) : 0;
  const cheer = lift * (0.9 + 0.1 * sin(age * 3) * motion);
  body.position.y =
    0.019 * motion * sin(2.65 * u) + 0.182 * pump - 0.091 * dip - 0.15 * shame + 0.082 * startle - 0.049 * hitTime;
  body.rotation.set(
    0.16 * hitTime + 0.14 * shame - 0.108 * pump - 0.124 * startle,
    host
      ? -0.19 + 0.094 * motion * cos(u)
      : [0.071, -0.26, 0.196, -0.072, 0.2, -0.25][i] * (1 - lift - shame) - 0.029 * p.group.position.x + 0.15 * peek * sign,
    (host ? -0.041 : 0) + sign * (0.095 * pump + 0.072 * shame) + urgent * 0.041
  );
  head.rotation.set(
    0.016 +
      0.32 * shame -
      0.32 * peek +
      0.19 * glance +
      motion * (0.037 * sin(2.2 * u) + 0.035 * talk * sin(10 * t)) -
      0.125 * pump -
      0.185 * startle +
      0.16 * hitTime,
    (host
      ? 0.15 - 0.31 * glance
      : -[0.071, -0.26, 0.196, -0.072, 0.2, -0.25][i] * (1 - lift - shame) - 0.018 * p.group.position.x) +
      motion * (lost ? -0.44 * peek * sign + 0.15 * sin(age * 13) * startle : alarm ? 0.31 * sin(t * 5) : 0.108 * sin(u * 1.52)),
    (host ? 0.035 + 0.109 * turn : [0.062, -0.105, 0.046, -0.032, -0.064, 0.102][i]) +
      sign * (0.19 * shame - 0.136 * peek - 0.104 * pump) +
      motion * 0.024 * sin(u)
  );
  if (!stillPose && !win && !lost && !alarm && !hit && !host) {
    const aside = pow(Math.max(0, cos(0.923 * u + 0.71)), 6),
      dir = p.group.position.x > 0 ? -1 : 1;
    head.rotation.y += dir * 0.343 * aside;
    head.rotation.x -= 0.057 * aside;
  }
  const speech = talk ? 0.48 + 0.48 * Math.abs(sin(12 * t)) + 0.27 * sin(23 * t) : 0;
  p.updateFace(t, blink, cheer, shame, peek, alarm, speech, turn, hitTime, glance, stillPose);
  if (p.suit) p.suit.geometry.setDrawRange(0, p.desk.visible ? p.seated : p.whole);
  if (host) return poseHost(p, t, motion, +talk, glance, turn);
  for (const { s, upper, lower, hand } of arms) {
    const wrist = V(s * 0.45, 1.07 + 0.011 * motion * sin(u + s), 0.6);
    let pole;
    hand.rotation.set(-0.95, s * 0.2, -0.22 * s);
    if (!p.desk.visible) {
      wrist.set(s * 0.84, 0.86 + 0.012 * motion * sin(u + s), 0.16);
      hand.rotation.set(-0.12, s * 0.9, s * 0.12);
      pole = V(s * 0.5, -0.3, -0.9);
    }
    if (p.desk.visible && !win && !lost && !alarm && !hit) {
      const idle = motion * pow(Math.max(0, cos(0.94 * u)), 9);
      if (i === 0 && s === 1) {
        wrist.y += 0.4 * idle;
        wrist.x -= 0.2 * idle;
        hand.rotation.z -= 0.78 * idle;
      }
      if (i === 2) {
        wrist.set(-s * 0.27, 1.42 + 0.085 * s, 0.5 + 0.05 * s);
        hand.rotation.set(0.1, -0.65 * s, -1.496 * s);
        pole = V(s * 0.8, -0.55, 0.1);
      } else if (i === 3) {
        wrist.set(s * 0.56, 1.13, 0.58);
        hand.rotation.set(-1.28, -0.38 * s, -0.57 * s);
      } else if ((i === 1 && s === 1) || (i === 5 && s === -1)) {
        wrist.set(0.6 * s, 1.1, 0.2);
        hand.rotation.set(0.15, 0.16, -0.7 * s);
        pole = V(s, -0.1, -0.3);
      } else if (i === 4 && s === 1) {
        wrist.set(0.33, 1.86, 0.56);
        hand.rotation.set(0.211, 0.3, -2.576);
      } else if (i === 0 && s === -1) wrist.set(-0.4, 1.06, 0.5);
    } else if (win) {
      const high = style === 0 || s === sign || p.reaction === 'winner';
      const raised = high ? 2.7 + 0.3 * pump : 1.6 + 0.235 * pump;
      wrist.lerp(V(s * (high ? 0.95 + 0.09 * pump : 0.38), raised, 0.384 + 0.15 * pump), lift);
      wrist.y -= dip * 0.088;
      hand.rotation.z = lift * s * (high ? 2.92 : 2.43);
      hand.rotation.x = -0.14;
      hand.rotation.y = s * 0.52;
    } else if (lost) {
      if (s === sign) {
        wrist.lerp(V(s * (0.24 + 0.34 * peek), 2.42 - 0.1 * peek, 0.72), shame);
        hand.rotation.set(0.13, 0, -s * shame * 2.74);
      } else {
        wrist.y += 0.27 * shame;
        wrist.z -= 0.14 * shame;
        wrist.x += s * 0.214 * startle;
        wrist.y += 0.366 * startle;
      }
    } else if (hit && s === 1) {
      wrist.lerp(V(0.048, 1.34 - 0.235 * hitTime, 0.6), 0.92 * level(0, 0.146) - 0.39 * level(0.24, 0.4));
    } else if (alarm) {
      wrist.set(s * 0.86, 2.5 + 0.1 * motion * sin(11 * t + s), 0.302);
      hand.rotation.z = s * 2.772;
    }
    if (!stillPose) {
      if (hand.userData.previous && hand.userData.pose !== p.reaction) {
        hand.userData.start = t;
        hand.userData.origin = hand.userData.previous.clone();
        hand.userData.rot = hand.userData.lastRotation.clone();
      }
      if (hand.userData.origin) {
        const blend = smooth((t - hand.userData.start) / (hit ? 0.121 : 0.25));
        wrist.lerp(hand.userData.origin, 1 - blend);
        hand.quaternion.slerp(hand.userData.rot, 1 - blend);
        if (blend === 1) hand.userData.origin = null;
      }
      hand.userData.pose = p.reaction;
      (hand.userData.previous ??= V()).copy(wrist);
      (hand.userData.lastRotation ??= new T.Quaternion()).copy(hand.quaternion);
    }
    wrist.y -= FEET;
    wrist.divideScalar(STAND);
    reach({ s, upper, lower, hand }, p.wide, wrist, pole);
  }
  if (p.cap) {
    p.cap.scale.y = 0.112 - 0.067 * hitTime;
    p.light.color.set(win ? 0x5affa6 : lost ? 0xff305c : hit ? 0xfff1a3 : swatch[p.seat]);
  }
}
