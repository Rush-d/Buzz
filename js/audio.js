'use strict';
// Presenter voice (Cast), speech fallback and sound effects (AudioSys).

// One Greek presenter. Keep cue indexes stable for round and timer callbacks.
const Cast = {
  lines: VOICE_LINES.map(v => v.text),
  ms: VOICE_LINES.map(v => v.ms),
  round(r, done) {
    const i = {
      speed: 7,
      fastest: 8,
      bomb: 9,
      steal: 10,
      wager: 11,
      final: 12,
      pie: 19,
      survey: 20,
      phrase: 34,
      ally: 35,
      poll: 36,
    }[r.mode];
    if (i == null || !AudioSys.enabled) return AudioSys.speak(r.intro, done);
    this.play(i, done);
  },
  cache: [],
  files: [],
  used: new Set(),
  preview: 4,
  // Recordings download once. A failed download is retried the next time the line is needed.
  load(i) {
    return (this.files[i] ??= fetch(asset('assets/voice/' + String(i).padStart(2, '0') + '.mp3'), { cache: 'no-cache' })
      .then(r => {
        if (!r.ok) throw Error(r.status);
        return r.arrayBuffer();
      })
      .catch(e => {
        this.files[i] = null;
        throw e;
      }));
  },
  preload() {
    this.lines.forEach((_, i) => this.load(i).catch(() => {}));
  },
  stop(advance = false) {
    const old = this.current;
    this.current = null;
    if (!old) return;
    clearTimeout(old.timer);
    old.src?.stop();
    AudioSys.hostTalks(false);
    if (advance) old.done?.();
  },
  play(i, done) {
    this.stop();
    const ctx = AudioSys.ctx;
    if (!AudioSys.enabled || G.role === 'player' || !ctx) return AudioSys.speak(this.lines[i], done);
    AudioSys.seq = (AudioSys.seq || 0) + 1;
    window.speechSynthesis?.cancel();
    const c = (this.current = { done });
    const finish = () => {
      if (this.current === c) this.stop(true);
    };
    c.timer = setTimeout(finish, this.ms[i] + 700);
    this.load(i)
      .then(file => (this.cache[i] ??= ctx.decodeAudioData(file.slice(0))))
      .then(buffer => {
        if (c !== this.current) return;
        const src = (c.src = ctx.createBufferSource());
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.onended = () => {
          if (this.current === c && jokes.has(i)) AudioSys.laugh(bigJokes.has(i));
          finish();
        };
        src.start();
        AudioSys.hostTalks(true);
      })
      .catch(() => {
        if (this.current === c) {
          this.stop();
          AudioSys.speak(this.lines[i], done);
        }
      });
  },
  pick(p, correct, prior) {
    if (!AudioSys.enabled || G.role === 'player') return -1;
    if (!p) {
      // Nobody answered: the "time is up" line, once per match.
      if (this.used.has(21)) return -1;
      this.used.add(21);
      return 21;
    }
    const idx = G.answers.get(p.id)?.idx,
      ok = idx === correct;
    const leads = ok && G.players.every(x => x === p || x.score < p.score) && prior !== p;
    const options = leads
      ? [...(prior ? [3] : []), 6, 4]
      : ok
        ? [4]
        : idx >= 0 && G.curQ.a.length === 4
          ? [...(comedyStats(p).wrong > 1 ? [1] : []), 5]
          : [];
    let i = options.find(n => !this.used.has(n));
    if (i == null && idx >= 0) {
      const pool = ok ? reactionClips.right : reactionClips.wrong;
      const available = pool.filter(n => !this.used.has(n));
      i = available[Math.floor(Math.random() * available.length)];
    }
    if (i == null) return -1;
    this.used.add(i);
    return i;
  },
};
// Dry lines that get a laugh from the audience, and the ones that get a bigger one.
const jokes = new Set([1, 2, 5, 18, 21, 23, 24, 25, 26, 27, 28, 29, 31, 32, 33, 37]);
const bigJokes = new Set([2, 28, 33, 37]);
const SOUND_FILES = [
  ...['opening', 'round', 'win', 'buzz', 'lock', 'correct', 'wrong', 'tick', 'hurry', 'boom', 'splat'],
  ...['applause', 'laugh', 'chuckle', 'gasp'],
];
const reactionClips = { right: [22, 23, 24, 25, 30, 31], wrong: [26, 27, 28, 29, 32, 33] };
const AudioSys = {
  enabled: true,
  ctx: null,
  voice: null,
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    // A guest phone needs only its own two sounds. The presenting device loads the rest in preload().
    if (this.ctx) for (const name of ['lock', 'buzz']) this.loadClip(name).catch(() => {});
    this.findVoice();
  },
  preload() {
    if (this.ctx) for (const name of SOUND_FILES) this.loadClip(name).catch(() => {});
  },
  findVoice() {
    if (!('speechSynthesis' in window)) return;
    const pick = () => {
      const list = window.speechSynthesis.getVoices() || [];
      // Web Speech has no standard gender field. Prefer named Greek male voices.
      const greek = list.filter(v => /^el(?:[-_]|$)/i.test(v.lang || ''));
      const male = greek.find(v =>
        /nestoras|stefanos|dimitris|nikos|andreas|Νέστορας|Στέφανος|Δημήτρης|Νίκος|Ανδρέας|\bmale\b/i.test(v.name)
      );
      this.voice = male || greek.find(v => v.default) || greek[0] || null;
      this.maleVoice = !!male;
    };
    pick();
    window.speechSynthesis.onvoiceschanged = pick;
  },
  speak(text, onEnd) {
    Cast.stop();
    const run = generation,
      seq = (this.seq = (this.seq || 0) + 1);
    let finished = false;
    const done = () => {
      if (finished || generation !== run || seq !== this.seq) return;
      finished = true;
      clearTimeout(watch);
      AudioSys.hostTalks(false);
      if (onEnd) onEnd();
    };
    const watch = setTimeout(done, Math.min(23000, 2200 + text.length * 102));

    // Narration belongs to the host device only. Guest phones remain silent controllers.
    if (G.role === 'player') {
      setTimeout(done, 0);
      return;
    }
    if (!this.enabled || !('speechSynthesis' in window)) {
      setTimeout(done, 420);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'el-GR';
      if (this.voice) u.voice = this.voice;
      u.rate = 1.03;
      u.pitch = this.maleVoice ? 0.94 : 0.86;
      u.volume = 1;
      u.onstart = () => {
        if (this.seq === seq && generation === run) AudioSys.hostTalks(true);
      };
      u.onend = () => {
        done();
      };
      u.onerror = () => {
        setTimeout(done, 1200);
      };
      window.speechSynthesis.speak(u);
    } catch (e) {
      done();
    }
  },
  // Sound effects. Files: assets/sounds, made by tools/sounds/build.py.
  clips: {},
  playing: new Set(),
  // Loads and decodes once. A failed download is retried the next time the sound is needed.
  loadClip(name) {
    return (this.clips[name] ??= fetch(asset(`assets/sounds/${name}.mp3`), { cache: 'no-cache' })
      .then(r => {
        if (!r.ok) throw Error(r.status);
        return r.arrayBuffer();
      })
      .then(file => this.ctx.decodeAudioData(file))
      .catch(e => {
        this.clips[name] = null;
        throw e;
      }));
  },
  // Music and audience go through one volume control, which drops while the presenter talks.
  bed() {
    if (!this.bedGain) {
      this.bedGain = this.ctx.createGain();
      this.bedGain.connect(this.ctx.destination);
    }
    return this.bedGain;
  },
  hostTalks(on) {
    Studio.hostTalking = on;
    if (this.ctx) this.bed().gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, on ? 0.06 : 0.25);
  },
  // delay, from and length are in seconds.
  play(name, { vol = 1, delay = 0, from = 0, length = 0, bed = false } = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const at = ctx.currentTime + delay,
      run = (this.hushes ??= 0);
    this.loadClip(name)
      .then(buffer => {
        // Skip a sound whose download took so long that its moment has passed.
        if (!this.enabled || run !== this.hushes || ctx.currentTime > at + 0.6) return;
        const src = ctx.createBufferSource(),
          gain = ctx.createGain(),
          start = Math.max(at, ctx.currentTime);
        src.buffer = buffer;
        gain.gain.setValueAtTime(vol, start);
        if (length) {
          gain.gain.setValueAtTime(0, start);
          gain.gain.linearRampToValueAtTime(vol, start + 0.12);
          gain.gain.setValueAtTime(vol, start + length * 0.55);
          gain.gain.linearRampToValueAtTime(0, start + length);
        }
        src.connect(gain).connect(bed ? this.bed() : ctx.destination);
        src.onended = () => this.playing.delete(src);
        this.playing.add(src);
        src.start(start, from, length || buffer.duration);
      })
      .catch(() => {});
  },
  // Silences everything except the presenter.
  hush() {
    this.hushes = (this.hushes || 0) + 1;
    this.playing.forEach(src => src.stop());
    this.playing.clear();
  },
  // Silences everything, without running what was due to happen after the presenter's line.
  silence() {
    this.hush();
    this.seq = (this.seq || 0) + 1;
    Cast.stop();
    window.speechSynthesis?.cancel();
    this.hostTalks(false);
  },
  sting(name) {
    this.play(name, { bed: true });
  },
  lockIn() {
    this.play('lock');
  },
  buzz() {
    this.play('buzz');
  },
  correct() {
    this.play('correct');
  },
  wrong() {
    this.play('wrong');
  },
  tick(u) {
    this.play(u ? 'hurry' : 'tick');
  },
  boom() {
    this.play('boom');
  },
  splat() {
    this.play('splat', { delay: 0.25 });
  },

  // Studio audience. Only the presenting device plays it.
  audience(name, options) {
    if (G.role !== 'player') this.play(name, { bed: true, ...options });
  },
  // A different stretch of the recording each time, so it never sounds looped.
  applause(seconds, vol = 1, delay = 0) {
    const length = Math.min(seconds, 8.5);
    this.audience('applause', { vol, delay, length, from: Math.random() * (8.6 - length) });
  },
  laugh(big, delay = 0) {
    this.audience(big ? 'laugh' : 'chuckle', { delay });
  },
  // After a reveal: applause grows with the share of right answers and with a streak.
  react(right, answered, streak) {
    if (right) this.applause(1.7 + right / answered + (streak >= 3 ? 1 : 0), 0.55 + (0.45 * right) / answered, 0.2);
    else if (answered && Math.random() < 0.5) this.audience('gasp', { delay: 0.15 });
  },
};
