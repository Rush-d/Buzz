'use strict';
// Scene, cameras, render loop, reactions on stage.

function removeStar(p) {
  if (!p) return;
  p.disposeFace?.();
  p.group.parent?.remove(p.group);
  p.group.traverse(m => {
    if (!m.isMesh) return;
    if (!m.geometry.userData.shared12 && m.geometry !== sphere && m.geometry !== bead) m.geometry.dispose();
    if (m.material.isShaderMaterial) m.material.dispose();
    if (m.material.map) {
      m.material.map.dispose();
      m.material.dispose();
    }
  });
  p.light.dispose();
}
// Takes over from the stand-in methods in loader.js once the 3D is here.
const liveStudio = {
  actors: [],
  focusPos: V(),
  targetCamPos: V(0, 2.38, 6),
  targetLook: V(0, 2.25, 0),
  curLook: V(),
  async init() {
    const canvas = $('studio-canvas');
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    const scene = (this.scene = new T.Scene());
    this.camera = new T.PerspectiveCamera(26, 1, 0.5, 90);
    const r = this.renderer;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    initSet(this);
    await breathe();
    this.host = performer(scene, 4);
    this.host.group.visible = false;
  },
  // Shaders are prepared in the background, where the phone allows it, so the first picture does not freeze the page.
  async start() {
    await this.renderer.compileAsync(this.scene, this.camera);
    this.loop();
  },
  // Get the contestants of a quick game ready between title frames so that it opens without a hitch.
  async warm(looks) {
    await fetchParts(looks);
    const queue = looks.flatMap(look => partsOf(look).flatMap(f => (f === 'base' ? ['hand', 'legs', 'neck'] : [f])));
    for (const name of new Set(queue)) {
      await new Promise(r => setTimeout(r, 60));
      garment(name);
      if (names12.includes(name)) faceShape(name);
    }
  },
  // Contestants step in together, once everything they wear has arrived.
  syncPodiums(list) {
    const wish = (this.wish = [...list]),
      looks = wish.map((pl, i) => styleOf(pl.look, i));
    if (looks.every(partsReady)) {
      this.seat(wish, looks);
      return;
    }
    const again = () => this.wish === wish && this.syncPodiums(wish);
    fetchParts(looks).then(again, () => setTimeout(again, 3000));
  },
  async seat(list, looks) {
    // New figures are built one at a time, so the page stays responsive.
    for (const [i, look] of looks.entries()) {
      const hash = JSON.stringify(look);
      if (this.actors[i]?.hash === hash) continue;
      await breathe();
      if (this.wish !== list) return;
      const old = this.actors[i];
      this.actors[i] = performer(this.scene, look.face, look, i);
      this.actors[i].hash = hash;
      this.actors[i].group.visible = false;
      removeStar(old);
    }
    this.actors.forEach(x => (x.group.visible = false));
    this.podiums = list.map((pl, i) => {
      const p = this.actors[i];
      p.id = pl.id;
      p.name = pl.name;
      p.score = pl.score;
      p.reaction = 'idle';
      p.group.position.x = (i - (list.length - 1) / 2) * 2.12;
      return p;
    });
  },
  preview(look) {
    this.tryOn = look = { ...look };
    if (!partsReady(look)) {
      const again = () => this.tryOn === look && this.preview(look);
      fetchParts([look]).then(again, () => setTimeout(again, 3000));
      return;
    }
    this.tryOn = null;
    removeStar(this.model);
    this.model = performer(this.scene, look.face, look, 0);
    this.model.desk.visible = false;
    this.model.group.visible = false;
    this.turn = this.turn || 0;
    this.model.inspect12(this.mode12 || 0);
  },
  setPodiumStatus(id, score) {
    const p = this.podiums.find(p => p.id === id);
    if (p) p.score = score;
  },
  react(id, type) {
    const p = this.podiums.find(x => x.id === id);
    if (!p) return;
    p.reaction = type;
    p.reacted = performance.now();
    this.focusPos.copy(p.group.position);
    if (['winner', 'buzz', 'bomb'].includes(type)) this.feature = p;
  },
  spawnPopup(id, text, color) {
    const p = this.podiums.find(x => x.id === id);
    if (p) {
      p.callout = text;
      p.callColor = color;
    }
  },
  setCam(mode) {
    this.camMode = mode;
    this.since = performance.now();
    if (['reaction', 'hero', 'focus'].includes(mode))
      this.feature =
        this.podiums.find(
          x =>
            x.group.position.distanceTo(this.focusPos) < 0.05 ||
            (Math.abs(x.group.position.x - this.focusPos.x) < 0.01 && Math.abs(x.group.position.y + 2.4 - this.focusPos.y) < 0.05)
        ) || this.feature;
  },
  draw(width, height, mode, portrait = -1) {
    const start = mode === 'title',
      editing = mode === 'edit',
      hosted = mode === 'host' || start || portrait === 4;
    const single = portrait >= 0 || editing || hosted || ['hero', 'reaction', 'winner', 'focus', 'bomb'].includes(mode);
    if (hosted) {
      const g = this.host.group;
      g.position.set(0, 0, 0);
      g.rotation.y = 0;
      g.scale.setScalar(1);
    }
    this.near12 = single;
    const target = hosted
      ? this.host
      : editing || portrait === 5
        ? this.model
        : portrait >= 0
          ? this.actors[portrait]
          : this.feature || this.podiums[0];
    const aspect = width / height,
      t = performance.now() / 1000,
      age = t - (this.since || 0) / 1000;
    let x = single && target ? target.group.position.x : 0,
      y = single ? 2.42 : 1.55;
    const ease = calm ? 1 : 1 - Math.exp(-age * 3.1),
      playing = mode === 'hero' || mode === 'reaction',
      drift = calm || portrait >= 0 ? 0 : 1;
    let span = single
      ? Math.max(3.43, 2.61 / aspect)
      : Math.max(aspect > 1.9 ? 5.6 : 4.96, (this.podiums.length * 2.12 + 0.09) / aspect);
    const tier = !single && this.podiums.length > 4 && aspect < 1.26;
    if (tier) {
      span = Math.max(9.34, 7.36 / aspect);
      y = 3.63;
    } else if (!single) y = -0.668 + span * 0.351;
    if (start) {
      span = Math.max(3.21, 4.42 / aspect);
      y = 3.99 - span * 0.5;
      x = -0.204 * span * aspect;
    }
    if (editing) {
      span = this.zoom12 ? Math.max(2.05, 1.95 / aspect) : Math.max(3.5, 2.78 / aspect);
      y = this.zoom12 ? 2.92 : 2.24;
    }
    if (mode === 'winner') {
      span = Math.max(4.32, 3.8 / aspect);
      y = 2.004;
    }
    if (mode === 'crane') {
      span *= 1.22;
    }
    if (mode === 'q_intro' && !calm) span *= 1 + 0.152 * Math.exp(-age * 3.44);
    if (playing) {
      span = Math.max(2.91, 2.61 / aspect) * (1 + 0.23 * (1 - ease));
      y = 2.66;
    }
    if (mode === 'host') {
      span = Math.max(3.05, 2.38 / aspect) * (1 + 0.11 * (1 - ease));
      y = 2.46;
    }
    if (mode === 'winner') {
      span = Math.max(3.78, 2.62 / aspect) * (1 + 0.16 * (1 - ease));
      y = 2.36;
    }
    if (portrait >= 0) {
      span = 3.71;
      y = portrait === 4 ? 2.23 : 2.34;
    }
    if (single && target && !editing && !hosted && portrait < 0) x = (target.seat - (this.podiums.length - 1) / 2) * 2.12;
    const camera = this.camera;
    camera.aspect = aspect;
    let offset = editing ? 0 : single ? (hosted ? -0.5 : target?.group.position.x * 0.153 || 0) : 0;
    if (playing) offset = drift * (ease - 0.44) * 1.61;
    if (mode === 'winner') offset = drift * 1.52 * sin(age * 0.68);
    if (mode === 'host') offset = drift * (-0.79 + 0.72 * ease);
    if (!single && !tier) offset = 0.47 * drift * sin(t * 0.71);
    const sway = drift * (start ? 0.052 : 0.025) * sin(t * 0.72);
    camera.position.set(
      x + offset + sway,
      y + (single ? 0.108 : mode === 'crane' ? 2.4 : 0.49),
      span / (2 * Math.tan((13 * pi) / 180))
    );
    camera.lookAt(x, y, 0);
    camera.rotation.z =
      drift *
      (mode === 'reaction' ? 0.074 * Math.exp(-age * 1.65) : mode === 'focus' ? 0.023 * sin(age * 34) * Math.exp(-age * 6) : 0);
    camera.updateProjectionMatrix();
    this.host.group.visible = hosted;
    this.host.title = start;
    if (hosted) moveActor(this.host, t);
    if (this.model) {
      this.model.group.visible = this.model === target && single;
      if (this.model.group.visible) {
        this.model.group.rotation.y = portrait === 5 ? 0 : this.turn;
        moveActor(this.model, t);
      }
    }
    this.actors.forEach(p => {
      p.group.visible = single ? p === target : this.podiums.includes(p);
      const upper = p.seat >= 3,
        count = upper ? this.podiums.length - 3 : 3;
      p.group.position.set(
        tier ? ((p.seat % 3) - (count - 1) / 2) * 2.22 : (p.seat - (this.podiums.length - 1) / 2) * 2.12,
        tier && !upper ? 4.35 : 0,
        tier && !upper ? -0.5 : 0
      );
      if (!p.group.visible) return;
      const val = G.players.find(a => a.id === p.id)?.score ?? p.score;
      if (p.screenVal !== val || p.screenName !== p.name) {
        paintScore(p, p.name, val);
        p.screenVal = val;
        p.screenName = p.name;
      }
      moveActor(p, t);
    });
    const far = camera.position.z,
      halfW = (span * aspect) / 2,
      line = this.podiums.length * 1.06;
    // On a wide screen the host joins the shot, standing beside the contestants.
    if (!single && !tier && halfW - line > 2.9 && mode !== 'crane') {
      const h = this.host;
      h.group.visible = true;
      h.group.position.set(-Math.min(line + 2.3, halfW - 1.6), FEET, 0.2);
      h.group.rotation.y = 0.3;
      h.group.scale.setScalar(STAND);
      moveActor(h, t);
    }
    // A phone redraws the shadows of a group shot every second picture. Close-ups always get fresh ones.
    const shade = this.renderer.shadowMap;
    shade.autoUpdate = !small || single || this.exporting;
    shade.needsUpdate = this.shotWas !== mode || !(this.skip = !this.skip);
    this.shotWas = mode;
    paintSet(this, mode, t, { single, tier, aspect, span, far, x, y });
    fuseShow(this, t, mode);
    this.show(!single && !this.exporting && !small && !(this.lean > 0));
  },
  // Floor reflection: the same scene drawn upside down, seen through a polished stage.
  show(mirror) {
    const r = this.renderer,
      s = this.scene,
      fx = this.setFx;
    if (!mirror) return r.render(s, this.camera);
    const map = r.shadowMap;
    fx.floor.visible = false;
    s.scale.y = -1;
    s.position.y = 2 * FLOOR;
    const fresh = map.autoUpdate;
    map.autoUpdate = false;
    r.render(s, this.camera);
    s.scale.y = 1;
    s.position.y = 0;
    fx.floor.visible = true;
    map.autoUpdate = fresh;
    r.autoClear = false;
    r.clearDepth();
    r.render(s, this.camera);
    r.autoClear = true;
  },
  // Step quality down if the device cannot hold about 25 frames a second.
  pace(now) {
    const gap = now - (this.beat || now);
    this.beat = now;
    if (gap <= 0 || gap > 400) return;
    this.mean = (this.mean || 20) * 0.96 + gap * 0.04;
    this.ticks = (this.ticks || 0) + 1;
    if (this.ticks < 90 || this.mean < 40 || (this.lean || 0) >= 3) return;
    this.lean = (this.lean || 0) + 1;
    this.ticks = 0;
    this.mean = 20;
    // First the floor reflection and some sharpness, then more sharpness, and shadows only at the very end.
    this.dims = '';
    if (this.lean === 3) this.setFx.key.castShadow = false;
  },
  loop() {
    requestAnimationFrame(() => this.loop());
    if (document.hidden || !this.renderer || this.exporting || !arena.hidden) return;
    const view = document.body.dataset.view,
      start = view === 'view-start',
      editing = $('greenroom')?.open;
    if (!editing && !['view-game-hud', 'view-podium', 'view-start'].includes(view)) return;
    const now = performance.now();
    this.pace(now);
    if (now - (this.last || 0) < (calm ? 85 : start ? 41 : small ? 30 : 15)) return;
    this.last = now;
    let mode = editing ? 'edit' : start ? 'title' : view === 'view-podium' ? 'winner' : this.camMode;
    if (mode === 'q_intro' && now - this.since > 900) mode = this.theme === 'final' ? 'final' : 'question';
    const slot = editing ? $('mirror7') : start ? $('coverCast') : view === 'view-podium' ? $('victoryStage') : $('stage');
    if (!slot) return;
    // Portraits stand in until the contestants in this shot are ready.
    const waiting =
      mode === 'edit' ? !this.model : !['title', 'host'].includes(mode) && !this.podiums.length && G.players.length > 0;
    document.body.classList.toggle('lite', waiting);
    if (waiting) return;
    const box = slot.getBoundingClientRect(),
      width = Math.round(box.width),
      height = Math.round(box.height);
    if (width < 1 || height < 1) return;
    const ratio =
      [1, 0.85, 0.7, 0.7][this.lean || 0] *
      Math.min(devicePixelRatio || 1, small ? 1.65 : 1.35, Math.sqrt(1000000 / (width * height)));
    const canvas = this.renderer.domElement;
    if (canvas.parentElement !== slot) slot.prepend(canvas);
    if (this.dims !== width + 'x' + height) {
      this.dims = width + 'x' + height;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
    }
    if (this.onAir !== mode || this.liveSlot !== slot) {
      this.onAir = mode;
      this.liveSlot = slot;
      if (slot.id === 'stage') {
        let slug = $('shot9');
        if (!slug) {
          slug = document.createElement('div');
          slug.id = 'shot9';
          slot.appendChild(slug);
        }
        const close = ['reaction', 'hero', 'focus'].includes(mode);
        slug.textContent = close ? this.feature?.name || '' : mode === 'host' ? 'BUZZ!  /  LIVE' : '';
        if (!calm && slug.textContent)
          slug.animate(
            [
              { opacity: 0, translate: '-24px' },
              { opacity: 1, translate: '0px' },
            ],
            { duration: 245 }
          );
        if (!calm && ['reaction', 'hero', 'winner', 'focus'].includes(mode))
          canvas.animate([{ filter: 'brightness(1.46) saturate(.8)' }, { filter: 'brightness(1)' }], { duration: 260 });
      }
    }
    this.draw(width, height, mode);
  },
};
