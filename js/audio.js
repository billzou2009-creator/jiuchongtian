/* ═══════════════════════════════════════════════════════════
   audio.js — WebAudio 合成音效与程序化配乐
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;

  const Audio = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    noiseBuf: null,
    enabled: true,
    _musicTimer: null,
    _mood: null,
    _root: 110,
    _step: 0,
    _nextTime: 0,
    _bpm: 96,

    init() {
      this.enabled = SQ.Save.data ? SQ.Save.data.sound !== false : true;
    },

    unlock() {
      if (!this.ctx) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return;
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.75;
          this.master.connect(this.ctx.destination);
          this.sfxBus = this.ctx.createGain();
          this.sfxBus.gain.value = 0.9;
          this.sfxBus.connect(this.master);
          this.musicBus = this.ctx.createGain();
          this.musicBus.gain.value = this.enabled ? 0.3 : 0;
          this.musicBus.connect(this.master);
          this._makeNoise();
        } catch (e) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },

    _makeNoise() {
      const ctx = this.ctx;
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    },

    setEnabled(on) {
      this.enabled = !!on;
      if (this.musicBus && this.ctx) {
        this.musicBus.gain.setTargetAtTime(on ? 0.3 : 0, this.ctx.currentTime, 0.05);
      }
      if (SQ.Save.data) { SQ.Save.setSound(on); }
      if (!on) this.stopMusic(true);
      else if (this._mood) { const m = this._mood; this._mood = null; this.music(m, this._root); }
    },

    toggle() {
      this.setEnabled(!this.enabled);
      return this.enabled;
    },

    _now() { return this.ctx ? this.ctx.currentTime : 0; },

    _env(node, t, a, d, peak) {
      const g = node.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
      g.exponentialRampToValueAtTime(0.0001, t + a + d);
    },

    _tone(type, freq, t, dur, vol, opts) {
      if (!this.ctx) return;
      opts = opts || {};
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
      if (opts.detune) o.detune.value = opts.detune;
      this._env(g, t, opts.a || 0.004, dur, vol);
      let node = o;
      if (opts.filter) {
        const f = this.ctx.createBiquadFilter();
        f.type = opts.filter;
        f.frequency.setValueAtTime(opts.ff || 900, t);
        if (opts.ffTo) f.frequency.exponentialRampToValueAtTime(opts.ffTo, t + dur);
        f.Q.value = opts.q || 1;
        node.connect(f); f.connect(g);
      } else {
        node.connect(g);
      }
      g.connect(opts.bus || this.sfxBus);
      o.start(t);
      o.stop(t + dur + 0.05);
    },

    _noise(t, dur, vol, opts) {
      if (!this.ctx || !this.noiseBuf) return;
      opts = opts || {};
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = opts.filter || 'bandpass';
      f.frequency.setValueAtTime(opts.freq || 1200, t);
      if (opts.freqTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqTo), t + dur);
      f.Q.value = opts.q || 0.9;
      const g = this.ctx.createGain();
      this._env(g, t, opts.a || 0.003, dur, vol);
      src.connect(f); f.connect(g); g.connect(opts.bus || this.sfxBus);
      src.start(t);
      src.stop(t + dur + 0.05);
    },

    play(name, p) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      p = p || {};
      const t = this._now() + 0.001;
      switch (name) {
        case 'swing':
          this._noise(t, 0.09, 0.16, { filter: 'bandpass', freq: p.pitch || 1600, freqTo: 500, q: 1.4 });
          break;
        case 'heavySwing':
          this._noise(t, 0.16, 0.22, { filter: 'lowpass', freq: 900, freqTo: 180 });
          this._tone('triangle', 120, t, 0.14, 0.12, { to: 70 });
          break;
        case 'hit':
          this._noise(t, 0.07, 0.24, { filter: 'bandpass', freq: 2200, freqTo: 700, q: 0.8 });
          this._tone('sine', 160, t, 0.08, 0.25, { to: 70 });
          break;
        case 'heavy':
          this._noise(t, 0.14, 0.3, { filter: 'lowpass', freq: 1400, freqTo: 200 });
          this._tone('sine', 110, t, 0.2, 0.34, { to: 42 });
          break;
        case 'crit':
          this._tone('square', 880, t, 0.06, 0.09, { to: 1500 });
          this._noise(t, 0.1, 0.3, { filter: 'bandpass', freq: 3200, freqTo: 900 });
          break;
        case 'block':
          this._tone('square', 1700, t, 0.05, 0.07);
          this._tone('sine', 2400, t, 0.1, 0.05);
          this._noise(t, 0.05, 0.1, { filter: 'highpass', freq: 3000 });
          break;
        case 'hurt':
          this._tone('sawtooth', 320, t, 0.16, 0.16, { to: 95, filter: 'lowpass', ff: 1400, ffTo: 300 });
          break;
        case 'jump':
          this._tone('sine', 320, t, 0.11, 0.1, { to: 620 });
          break;
        case 'land':
          this._noise(t, 0.08, 0.12, { filter: 'lowpass', freq: 600, freqTo: 180 });
          break;
        case 'skill':
          this._tone('triangle', 380, t, 0.2, 0.11, { to: 900, filter: 'bandpass', ff: 500, ffTo: 1800 });
          this._noise(t, 0.16, 0.1, { filter: 'bandpass', freq: 900, freqTo: 2400 });
          break;
        case 'fire':
          this._noise(t, 0.35, 0.2, { filter: 'lowpass', freq: 800, freqTo: 220 });
          this._tone('sawtooth', 180, t, 0.22, 0.09, { to: 90, filter: 'lowpass', ff: 700, ffTo: 200 });
          break;
        case 'ice':
          this._tone('sine', 1800, t, 0.25, 0.08, { to: 2600 });
          this._tone('sine', 2400, t, 0.18, 0.05, { to: 3200 });
          this._noise(t, 0.18, 0.08, { filter: 'highpass', freq: 2600 });
          break;
        case 'wind':
          this._noise(t, 0.25, 0.14, { filter: 'bandpass', freq: 1800, freqTo: 500, q: 0.6 });
          break;
        case 'arrow':
          this._noise(t, 0.12, 0.08, { filter: 'bandpass', freq: 3000, freqTo: 900, q: 2 });
          break;
        case 'explode':
          this._noise(t, 0.5, 0.34, { filter: 'lowpass', freq: 1200, freqTo: 90 });
          this._tone('sine', 90, t, 0.5, 0.32, { to: 28 });
          break;
        case 'ult':
          this._tone('sawtooth', 70, t, 1.2, 0.16, { to: 55, filter: 'lowpass', ff: 600, ffTo: 200 });
          this._tone('triangle', 440, t, 0.9, 0.1, { to: 880 });
          this._noise(t, 1.0, 0.2, { filter: 'bandpass', freq: 300, freqTo: 4000 });
          setTimeout(() => { if (this.ctx) this._noise(this._now(), 0.6, 0.22, { filter: 'lowpass', freq: 2000, freqTo: 100 }); }, 260);
          break;
        case 'charge':
          this._tone('sine', 200, t, 0.5, 0.05, { to: 800 });
          break;
        case 'roar':
          this._tone('sawtooth', 85, t, 0.9, 0.18, { to: 45, filter: 'lowpass', ff: 500, ffTo: 150 });
          this._tone('sawtooth', 92, t + 0.05, 0.85, 0.12, { to: 48, detune: 20 });
          this._noise(t, 0.9, 0.16, { filter: 'lowpass', freq: 500, freqTo: 100 });
          break;
        case 'pickup':
          this._tone('sine', 880, t, 0.1, 0.12, { to: 1320 });
          this._tone('sine', 1320, t + 0.08, 0.16, 0.09, { to: 1760 });
          break;
        case 'click':
          this._tone('sine', 520, t, 0.05, 0.05, { to: 700 });
          break;
        case 'victory': {
          const scale = [0, 2, 4, 7, 9, 12];
          scale.forEach((s, i) => {
            this._tone('triangle', 440 * Math.pow(2, s / 12), t + i * 0.11, 0.55, 0.1, { a: 0.01 });
          });
          break;
        }
        case 'defeat': {
          const scale = [0, -3, -5, -8];
          scale.forEach((s, i) => {
            this._tone('triangle', 330 * Math.pow(2, s / 12), t + i * 0.18, 0.7, 0.1, { a: 0.01 });
          });
          break;
        }
        case 'star':
          this._tone('sine', 1046, t, 0.18, 0.08, { to: 1568 });
          break;
        case 'wave':
          this._tone('triangle', 330, t, 0.3, 0.07, { to: 495 });
          break;
        default: break;
      }
    },

    /* ── 程序化配乐 ── */
    music(mood, root) {
      if (!this.enabled) { this._mood = mood || 'menu'; this._root = root || 110; return; }
      this.unlock();
      if (!this.ctx) return;
      const nextRoot = root || 110;
      if (this._mood === mood && this._root === nextRoot && this._musicTimer) return;
      this.stopMusic(true);
      this._mood = mood || 'menu';
      this._root = nextRoot;
      this._step = 0;
      this._bpm = mood === 'boss' ? 116 : (mood === 'battle' ? 100 : 74);
      this._nextTime = this._now() + 0.1;
      const stepDur = 60 / this._bpm / 2;
      const tick = () => {
        if (!this.ctx || !this._mood) return;
        const now = this._now();
        while (this._nextTime < now + 0.28) {
          this._schedule(this._step, this._nextTime);
          this._step++;
          this._nextTime += stepDur;
        }
      };
      tick();
      this._musicTimer = setInterval(tick, 90);
    },

    stopMusic(keepMood) {
      if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
      if (!keepMood) this._mood = null;
    },

    _schedule(step, t) {
      const mood = this._mood;
      if (!mood) return;
      const root = this._root;
      const bus = this.musicBus;
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      // 五声音阶
      const penta = [0, 2, 4, 7, 9, 12, 14, 16];
      const chords = mood === 'boss'
        ? [[0, 7, 12], [-2, 5, 10], [-4, 3, 8], [0, 7, 12]]
        : [[0, 7, 12], [0, 7, 12], [-4, 3, 8], [-2, 5, 10]];
      const chord = chords[bar];

      // 低音
      if (s === 0 || s === 8 || (mood === 'boss' && s === 12)) {
        const n = chord[0];
        this._tone('triangle', root * Math.pow(2, n / 12), t, mood === 'boss' ? 0.32 : 0.5, 0.085, { a: 0.01, bus, filter: 'lowpass', ff: 420 });
      }
      // 铺底
      if (s === 0) {
        const nb = chord[1];
        this._tone('sine', root * 2 * Math.pow(2, nb / 12), t, 1.7, 0.035, { a: 0.35, bus });
        this._tone('sine', root * 3 * Math.pow(2, chord[2] / 12), t, 1.5, 0.018, { a: 0.4, bus });
      }
      // 旋律拨弦
      const melodyOn = mood === 'menu'
        ? [0, 6, 10]
        : (mood === 'boss' ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 11, 14]);
      if (melodyOn.indexOf(s) >= 0 && (mood !== 'menu' || Math.random() < 0.8)) {
        const idx = (s + bar * 3) % penta.length;
        let semis = chord[0] + penta[idx];
        if (mood === 'boss' && Math.random() < 0.35) semis += 12;
        const f = root * 4 * Math.pow(2, semis / 12);
        this._tone('triangle', f, t, 0.22, 0.028 + Math.random() * 0.012, { a: 0.004, bus, filter: 'lowpass', ff: 2600 });
      }
      // 鼓
      if (mood !== 'menu') {
        if (s === 0 || s === 8 || (mood === 'boss' && (s === 6 || s === 14))) {
          this._tone('sine', 130, t, 0.12, 0.13, { to: 42, bus });
        }
        if (mood === 'boss' && s % 2 === 0) {
          this._noise(t, 0.03, 0.028, { filter: 'highpass', freq: 6000, bus });
        }
        if (s === 4 || s === 12) {
          this._noise(t, 0.09, 0.04, { filter: 'bandpass', freq: 1800, q: 0.7, bus });
        }
      } else if (s === 0) {
        this._noise(t, 0.5, 0.015, { filter: 'bandpass', freq: 1200, q: 0.5, bus });
      }
    }
  };

  SQ.Audio = Audio;
})();
