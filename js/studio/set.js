'use strict';
// The studio: floor, lecterns, backdrop, lights.

// A real quiz studio: round stage, column-and-glass backdrop, one logo screen
// and a plain white rig. Everything static is merged into a handful of draws.
const FLOOR = -0.75;
const lamp12 = c => new T.MeshBasicMaterial({ color: c });
function canvasMap(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  m.anisotropy = 4;
  return m;
}
function shadeEnv(renderer) {
  const room = new T.Scene(),
    panel = (c, i, x, y, z, w, h, d) => {
      const m = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })
      );
      m.position.set(x, y, z);
      room.add(m);
    };
  panel(0x16264a, 0.55, 0, 0, 0, 30, 20, 30);
  panel(0xfff0dd, 9, -5, 8, 6, 6, 0.2, 4);
  panel(0xfff0dd, 5, 6, 7, 5, 4, 0.2, 4);
  panel(0x9cc4ff, 4, -13, 2, 0, 0.2, 8, 8);
  panel(0x9cc4ff, 4, 13, 2, 0, 0.2, 8, 8);
  panel(0x3a78d0, 2, 0, 3, -13, 16, 3, 0.2);
  const gen = new T.PMREMGenerator(renderer),
    map = gen.fromScene(room, 0.03).texture;
  gen.dispose();
  room.traverse(m => {
    if (m.isMesh) {
      m.geometry.dispose();
      m.material.dispose();
    }
  });
  return map;
}
function initSet(studio) {
  const scene = studio.scene,
    set = group(scene),
    solid = group(set),
    metal = group(set),
    strips = group(set),
    beams = group(set);
  scene.environment = shadeEnv(studio.renderer);
  const navy = 0x0c1a3c,
    slate = 0x1a2c58,
    steelTone = 0x8d9bb5;
  const box = (p, c, w, h, d, x, y, z, ry = 0) => {
    const m = mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z);
    m.rotation.y = ry;
    return m;
  };
  // Two low steps with a line of light on each.
  for (const [r, y, h, c] of [
    [11.2, FLOOR - 0.62, 0.3, navy],
    [10.2, FLOOR - 0.32, 0.32, slate],
  ]) {
    mesh(solid, new T.CylinderGeometry(r, r, h, 96, 1, true), c, 0, y + h / 2, -2);
    mesh(strips, new T.TorusGeometry(r + 0.01, 0.022, 6, 128), 0xffffff, 0, y + h - 0.05, -2).rotation.x = pi / 2;
  }
  mesh(solid, new T.RingGeometry(10.2, 11.2, 96), slate, 0, FLOOR - 0.32, -2).rotation.x = -pi / 2;
  mesh(solid, new T.RingGeometry(11.2, 46, 96), 0x070d1d, 0, FLOOR - 0.62, -2).rotation.x = -pi / 2;
  // Backdrop: fifteen bays on a gentle curve, tall enough for upright phones.
  const glassMat = new T.MeshBasicMaterial({
    map: canvasMap(8, 256, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#16202f');
      q.addColorStop(0.35, '#3a4658');
      q.addColorStop(1, '#a9b6c8');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    }),
  });
  const panes = [],
    paneShape = new T.PlaneGeometry(2.14, 19),
    R = 17,
    H = 19;
  for (let k = -8; k <= 8; k++) {
    const a = k * 0.15,
      x = R * sin(a),
      z = -12 + (R - R * cos(a)),
      c = cos(a),
      s = sin(a),
      at = (u, v) => [x + u * c + v * s * -1, z + u * s + v * c];
    const put = (p, col, w, h, d, u, y, v) => {
      const [px, pz] = at(u, v);
      return box(p, col, w, h, d, px, y, pz, -a);
    };
    put(solid, slate, 0.42, H, 0.55, -1.27, FLOOR + H / 2 - 0.3, 0.15);
    put(strips, 0xffffff, 0.045, H - 1, 0.05, -1.27, FLOOR + H / 2, 0.45);
    for (let y = 1; y < H; y += 2.9) put(metal, steelTone, 2.14, 0.08, 0.2, 0, FLOOR + y, 0.02);
    const [px, pz] = at(0, -0.05),
      turn = new T.Matrix4().makeRotationY(-a).setPosition(px, FLOOR + H / 2 - 0.3, pz);
    panes.push(paneShape.clone().applyMatrix4(turn));
  }
  // All panes in one draw.
  const glass = new T.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['uv', 2],
  ])
    glass.setAttribute(
      name,
      new T.Float32BufferAttribute(
        panes.flatMap(g => [...g.attributes[name].array]),
        size
      )
    );
  glass.setIndex(panes.flatMap((g, k) => [...g.index.array].map(i => i + 4 * k)));
  set.add(new T.Mesh(glass, glassMat));
  // Lighting rig with plain white heads.
  const rigs = [];
  for (const y of [0, 0.5])
    for (const d of [0, 0.5])
      mesh(metal, new T.CylinderGeometry(0.045, 0.045, 34, 6), 0x4b556b, 0, 8.1 + y, -7 + d).rotation.z = pi / 2;
  for (let k = -5; k <= 5; k++) {
    const at = V(k * 2.4, 7.78, -6.7),
      turn = new T.Euler(-0.3, 0, -k * 0.07),
      along = V(0, -1, 0).applyEuler(turn);
    mesh(solid, new T.CylinderGeometry(0.17, 0.25, 0.5, 16), 0x11151f, at.x, at.y, at.z).rotation.copy(turn);
    const lens = mesh(
      strips,
      new T.SphereGeometry(0.2, 14, 8),
      0xffffff,
      at.x + along.x * 0.25,
      at.y + along.y * 0.25,
      at.z + along.z * 0.25
    );
    lens.rotation.copy(turn);
    lens.scale.y = 0.16;
    if (k & 1) rigs.push([at.clone().addScaledVector(along, 4.25), turn]);
  }
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    toneMapped: false,
    uniforms: { tint: { value: new T.Color(0x9cc8ff) }, power: { value: 0.13 } },
    vertexShader:
      'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'varying vec2 u;varying vec3 n,v;uniform vec3 tint;uniform float power;void main(){gl_FragColor=vec4(tint*power*pow(abs(dot(n,v)),2.2)*pow(u.y,2.2),1.);}',
  });
  for (const [at, turn] of rigs)
    attach(beams, new T.Mesh(new T.CylinderGeometry(0.16, 1.2, 8, 28, 1, true), beamMat), at.x, at.y, at.z).rotation.copy(turn);
  const stripMat = lamp12(0xbfe0ff),
    metalMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.35 });
  for (const g of [solid, metal, strips]) bake(g);
  strips.children[0].material = stripMat;
  metal.children[0].material = metalMat;
  solid.children[0].receiveShadow = true;
  // Logo screen, moved to wherever a wide shot has room for it.
  const sign = group(set),
    frame = group(sign);
  box(frame, navy, 8.1, 4.2, 0.35, 0, 0, -0.22);
  for (const y of [-1.98, 1.98]) box(frame, steelTone, 7.9, 0.07, 0.12, 0, y, 0.03);
  for (const x of [-3.9, 3.9]) box(frame, steelTone, 0.07, 4.03, 0.12, x, 0, 0.03);
  bake(frame);
  const logo = canvasMap(1024, 512, (g, w, h) => {
    const q = g.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 590);
    q.addColorStop(0, '#3a72b8');
    q.addColorStop(0.55, '#173a72');
    q.addColorStop(1, '#081a47');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,215,255,.13)';
    g.lineWidth = 2;
    for (let k = 1; k < 9; k++) {
      g.beginPath();
      g.arc(w / 2, h / 2, k * 70, 0, 7);
      g.stroke();
    }
    g.font = 'italic 1000 240px "Noto Sans",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 30;
    g.strokeStyle = '#06122f';
    g.strokeText('BUZZ!', w * 0.493, h * 0.517);
    const f = g.createLinearGradient(0, 150, 0, 365);
    f.addColorStop(0, '#fff3c4');
    f.addColorStop(0.5, '#ffc94a');
    f.addColorStop(1, '#e8951c');
    g.fillStyle = f;
    g.fillText('BUZZ!', w * 0.493, h * 0.517);
  });
  mesh(sign, new T.PlaneGeometry(7.6, 3.8), new T.MeshBasicMaterial({ map: logo }), 0, 0, 0.01);
  // Floor: pools of light are part of the print, so they cost nothing.
  const floorMat = new T.MeshStandardMaterial({
    roughness: 0.34,
    transparent: true,
    opacity: 0.84,
    envMapIntensity: 0.55,
    map: canvasMap(1024, 1024, g => {
      const q = g.createRadialGradient(512, 512, 60, 512, 512, 512);
      q.addColorStop(0, '#2b4272');
      q.addColorStop(1, '#0c1a38');
      g.fillStyle = q;
      g.fillRect(0, 0, 1024, 1024);
      g.strokeStyle = '#9fc9ff';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(512, 512, 440, 0, 7);
      g.stroke();
      g.strokeStyle = '#d8a94a';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(512, 512, 424, 0, 7);
      g.stroke();
    }),
  });
  const floor = attach(scene, new T.Mesh(new T.CircleGeometry(10.2, 96), floorMat), 0, FLOOR, -2);
  floor.rotation.x = -pi / 2;
  floor.receiveShadow = true;
  // Balcony used when five or six players stack on an upright screen.
  const balcony = group(scene);
  box(balcony, navy, 9.4, 4.1, 2.6, 0, 1.55, -1.05);
  box(balcony, slate, 9.6, 0.12, 2.8, 0, 3.61, -1.05);
  bake(balcony);
  const rail = box(balcony, stripMat, 9.5, 0.05, 0.05, 0, 3.5, 0.27);
  rail.castShadow = false;
  balcony.children[0].receiveShadow = true;
  balcony.visible = false;
  // Warm key from the front, cool white from behind: the usual three-point studio rig.
  scene.add(new T.HemisphereLight(0xdbe8ff, 0x1a2c55, 0.5));
  const key = new T.DirectionalLight(0xffecd8, 2.5);
  key.position.set(-5, 10, 11);
  key.target.position.set(0, 1.5, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  const fill = new T.DirectionalLight(0xbfd6ff, 0.55);
  fill.position.set(7, 4, 7);
  const back = new T.DirectionalLight(0xcfe4ff, 1.5),
    side = new T.DirectionalLight(0xcfe4ff, 1.3);
  back.position.set(-5, 7, -7);
  side.position.set(6, 7, -7);
  scene.add(key, key.target, fill, back, side);
  const dust = new T.BufferGeometry(),
    seeds = new Float32Array(320 * 3);
  for (let i = 0; i < 320; i++) seeds.set([Math.random(), Math.random(), (i + 0.5) / 320], 3 * i);
  dust.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const u = { tm: { value: 0 }, ratio: { value: 1 }, px: { value: 0.002 } };
  // Winner sparks, held between the performer and the backdrop.
  const glints = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `uniform float tm,ratio,px;varying vec3 hue;varying vec2 dir;
   void main(){
    float r=position.x,s=position.y,j=position.z,side=j<.5?-1.:1.,age=fract(j*89.+tm*(.79+.31*r)),vx=(s-.5)*.4,vy=1.48+1.18*r;
    vec2 p=vec2(.5+side*.39+age*vx/max(.79,ratio),.95-age*(vy-2.37*age));
    dir=normalize(vec2(vx,vy-4.74*age));hue=mix(vec3(1.,.4,.08),vec3(1.,.9,.6),1.-age)*(1.-smoothstep(.42,.91,age));
    gl_Position=vec4((p-.5)*vec2(2.,-2.),.925,1.);gl_PointSize=clamp((.014+.016*abs(vy-4.74*age))/px,2.,34.);
   }`,
      fragmentShader: `varying vec3 hue;varying vec2 dir;void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;vec2 q=vec2(dot(p,dir),dot(p,vec2(dir.y,-dir.x))*6.);gl_FragColor=vec4(hue,1.-smoothstep(.04,.77,dot(q,q)));}`,
    })
  );
  glints.frustumCulled = false;
  glints.renderOrder = 20;
  scene.add(glints);
  studio.setFx = {
    set,
    sign,
    floor,
    balcony,
    glints,
    beams,
    key,
    back,
    side,
    u,
    glassMat,
    stripMat,
    beamMat,
    hue: new T.Color(0.2, 0.4, 0.8),
    line: new T.Color(0xbfe0ff),
    last: 0,
  };
}
function paintSet(studio, mode, t, view) {
  const fx = studio.setFx,
    out = studio.exporting || mode === 'export';
  fx.set.visible = fx.floor.visible = !out;
  studio.renderer.setClearColor(0x050b1c, out ? 0 : 1);
  fx.balcony.visible = view.tier && !out;
  const won = mode === 'winner';
  fx.glints.visible = won && !calm && !out;
  if (out) return;
  // The studio stays blue. Only the glass and light lines shift, and only for a reason.
  const hot =
    (mode === 'reaction' && studio.feature?.reaction === 'wrong') ||
    (['question', 'bomb', 'focus'].includes(mode) &&
      (studio.theme === 'bomb' || (G.timer > 0 && G.timer <= 4 && G.phase !== 'REVEAL')));
  const gold12 = won || (studio.theme === 'final' && !hot),
    dt = Math.max(0, Math.min(0.1, t - fx.last));
  fx.last = t;
  const k = calm ? 1 : 1 - Math.exp(-dt * 5);
  fx.hue.lerp(tone12.set(hot ? 0x9c2f45 : gold12 ? 0x50588a : 0x3d6290), k);
  fx.line.lerp(tone12.set(hot ? 0xffb3b0 : gold12 ? 0xffd78c : 0xbfe0ff), k);
  fx.glassMat.color.copy(fx.hue);
  fx.stripMat.color.copy(fx.line);
  fx.beamMat.uniforms.tint.value.copy(fx.line);
  fx.u.tm.value = t;
  fx.u.ratio.value = view.aspect;
  fx.u.px.value = 1 / Math.max(1, studio.renderer.domElement.height);
  // The shadow camera only covers what is in frame, which keeps it sharp.
  const half = Math.min(10, Math.max(2.6, view.span * view.aspect * 0.55)),
    s = fx.key.shadow.camera,
    w = view.single ? 2.6 : half;
  if (fx.reach !== w + view.tier) {
    fx.reach = w + view.tier;
    s.left = -w;
    s.right = w;
    s.top = view.tier ? 9 : 5;
    s.bottom = view.tier ? -5 : -4;
    s.near = 3;
    s.far = 28;
    s.updateProjectionMatrix();
  }
  const cx = view.single ? view.x : 0;
  fx.key.target.position.set(cx, view.single ? 2 : 1.2, 0);
  fx.key.position.set(cx - 5, 10, 11);
  // Logo screen: above the players when there is height, beside them when there is width.
  const top = view.y + view.span / 2,
    heads = view.tier ? 8.2 : 4.1,
    halfW = (view.span * view.aspect) / 2,
    line = (studio.podiums.length * 2.12) / 2,
    deep = 1 + 11.4 / view.far;
  fx.sign.visible = !view.single && mode !== 'title' && (top - heads > 2 || halfW - line > 2.3);
  if (top - heads > 2) {
    const wide = Math.min(1, (halfW * 2 * deep * 0.86) / 8.1);
    fx.sign.position.set(0, view.y + ((top + heads) / 2 - view.y) * deep, -11.3);
    fx.sign.scale.setScalar(Math.min(wide, ((top - heads) * deep * 0.8) / 4.2));
    fx.sign.rotation.y = 0;
  } else {
    const near = 1 + 6.6 / view.far,
      room = (halfW - line) * near;
    fx.sign.scale.setScalar(Math.min(0.8, (room * 0.8) / 8.1));
    fx.sign.position.set(((line + halfW) / 2) * near, view.y + 0.9 * near, -6.6);
    fx.sign.rotation.y = -0.3;
  }
}
