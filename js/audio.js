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
    Studio.hostTalking = false;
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
        src.onended = finish;
        src.start();
        Studio.hostTalking = true;
      })
      .catch(() => {
        if (this.current === c) {
          this.stop();
          AudioSys.speak(this.lines[i], done);
        }
      });
  },
  pick(p, correct, prior) {
    if (!p || !AudioSys.enabled || G.role === 'player') return -1;
    const idx = G.answers.get(p.id)?.idx,
      ok = idx === correct;
    const leads = ok && G.players.every(x => x === p || x.score < p.score) && prior !== p;
    const rome = G.curQ.q === romeQ.q && G.curQ.a[idx] === 'Ισπανία';
    const options = rome
      ? [2]
      : leads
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
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.findVoice();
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
      Studio.hostTalking = false;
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
        if (this.seq === seq && generation === run) Studio.hostTalking = true;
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
  tone(f, d, type = 'sine', vol = 0.14, slide = null) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + d);
  },
  lockIn() {
    this.tone(125, 0.1, 'sine', 0.22, 48);
    this.tone(660, 0.08, 'triangle', 0.16);
    setTimeout(() => this.tone(990, 0.12, 'triangle', 0.14), 55);
  },
  buzz() {
    this.tone(88, 0.28, 'sine', 0.24, 39);
    this.tone(180, 0.16, 'sawtooth', 0.22, 85);
    this.tone(440, 0.11, 'square', 0.12, 720);
  },
  correct() {
    this.tone(523.25, 0.11, 'triangle', 0.18);
    setTimeout(() => this.tone(659.25, 0.11, 'triangle', 0.18), 85);
    setTimeout(() => this.tone(783.99, 0.26, 'triangle', 0.22), 170);
  },
  wrong() {
    this.tone(240, 0.18, 'sawtooth', 0.16, 225);
    setTimeout(() => this.tone(215, 0.18, 'sawtooth', 0.16, 195), 170);
    setTimeout(() => this.tone(180, 0.42, 'sawtooth', 0.2, 110), 340);
  },
  tick(u) {
    this.tone(u ? 1120 : 840, 0.05, 'sine', u ? 0.12 : 0.07);
  },
  boom() {
    this.tone(125, 0.55, 'sawtooth', 0.3, 30);
    if (!this.enabled || !this.ctx) return;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.4, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.25));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.26;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
  },
  fanfare() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((n, i) => setTimeout(() => this.tone(n, 0.22, 'triangle', 0.16), i * 105));
  },
};
