/* ═══════════════════════════════════════════════════════════
   util.js — 基础工具 / 存档 / 输入
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  window.SQ = window.SQ || {};

  const U = {
    clamp(v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp(a, b, t) { return a + (b - a) * t; },
    damp(a, b, lambda, dt) { return U.lerp(a, b, 1 - Math.exp(-lambda * dt)); },
    approach(a, b, delta) {
      if (a < b) return Math.min(a + delta, b);
      return Math.max(a - delta, b);
    },
    rand(a, b) { return a + Math.random() * (b - a); },
    randInt(a, b) { return Math.floor(U.rand(a, b + 1)); },
    chance(p) { return Math.random() < p; },
    choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
    dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },
    sign(v) { return v < 0 ? -1 : 1; },
    easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); },
    easeInCubic(t) { return t * t * t; },
    easeOutQuint(t) { return 1 - Math.pow(1 - t, 5); },
    easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    easeOutBack(t) {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    smooth(t) { return t * t * (3 - 2 * t); },
    formatTime(sec) {
      sec = Math.max(0, sec);
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return m + ':' + String(s).padStart(2, '0');
    },
    formatNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); },
    // 确定性随机（背景装饰）
    rng(seed) {
      let s = seed >>> 0;
      return function () {
        s += 0x6D2B79F5;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    },
    hexToRgba(hex, a) {
      if (!hex) return 'rgba(255,255,255,' + a + ')';
      if (hex.startsWith('rgb')) return hex;
      let h = hex.replace('#', '');
      if (h.length === 3) h = h.split('').map(c => c + c).join('');
      const n = parseInt(h, 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    },
    shade(hex, amt) {
      let h = hex.replace('#', '');
      if (h.length === 3) h = h.split('').map(c => c + c).join('');
      let n = parseInt(h, 16);
      let r = U.clamp(((n >> 16) & 255) + amt, 0, 255);
      let g = U.clamp(((n >> 8) & 255) + amt, 0, 255);
      let b = U.clamp((n & 255) + amt, 0, 255);
      return 'rgb(' + r + ',' + g + ',' + b + ')';
    },
    now() { return (window.performance && performance.now()) ? performance.now() : Date.now(); },
    isTouch() {
      return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    },
    escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
  };

  /* ───────── 存档 ───────── */
  const SAVE_KEY = 'stickquest.save.v1';
  const Save = {
    data: null,
    defaults() {
      return {
        version: 3,
        unlocked: 1,          // 已解锁到第几关
        stars: {},            // { '1': 3, ... }
        best: {},             // { '1': { time, score } }
        cleared: 0,
        char: 'chixiao',
        sound: true,
        totalScore: 0,
        plays: 0,
        ending: false,
        ult2Legacy: false,
        points: 0,
        upgrades: { vit: 0, atk: 0, guard: 0, spirit: 0 },
        skillLevels: { s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 },
        passives: { lifesteal: false, speed: false, crit: false, heavy: false, guard: false },
        rushCheckpoint: null
      };
    },
    load() {
      let d = null;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) d = JSON.parse(raw);
      } catch (e) { d = null; }
      const legacy = !!(d && !d.upgrades);
      const prevVer = d ? (d.version || 1) : 3;
      this.data = Object.assign(this.defaults(), d || {});
      this.data.stars = this.data.stars || {};
      this.data.best = this.data.best || {};
      this.data.upgrades = Object.assign({ vit: 0, atk: 0, guard: 0, spirit: 0 }, this.data.upgrades || {});
      this.data.skillLevels = Object.assign({ s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 }, this.data.skillLevels || {});
      for (const k of ['s0', 's1', 's2', 'ult', 'ult2']) {
        this.data.skillLevels[k] = U.clamp(Math.floor(Number(this.data.skillLevels[k]) || 1), 1, this.MAX_SKILL_LEVEL);
      }
      this.data.passives = Object.assign({ lifesteal: false, speed: false, crit: false, heavy: false, guard: false }, this.data.passives || {});
      this.data.points = Math.max(0, Math.floor(Number(this.data.points) || 0));
      if (!this.data.unlocked || this.data.unlocked < 1) this.data.unlocked = 1;
      let migrated = false;
      // 旧存档（version 1）在 15 关已解锁过第二奥义，保留旧解锁
      if (d && prevVer < 2) {
        if ((d.stars && ((d.stars['15'] || 0) > 0)) || (d.cleared || 0) >= 15 || (d.unlocked || 0) >= 16) {
          this.data.ult2Legacy = true;
        }
        migrated = true;
      }
      // 旧存档升级至 v3：仅按已通章节大首领关补发首通差额
      if (d && prevVer < 3) {
        const clearedIds = Object.keys(this.data.stars).filter(k => (this.data.stars[k] || 0) > 0).map(Number);
        let bonus = 0;
        for (const id of clearedIds) {
          bonus += (id === 82 ? 6 : (id % 9 === 0 ? 2 : 0));
        }
        if (bonus > 0) this.data.points += bonus;
        this.data.version = 3;
        migrated = true;
      }
      // 旧版只有九关/十五关：通关上一章末尾后自动开启下一章
      if (this.data.unlocked < 10 && ((this.data.stars['9'] || 0) > 0 || (this.data.cleared || 0) >= 9)) {
        this.data.unlocked = 10;
        migrated = true;
      }
      if (this.data.unlocked < 16 && ((this.data.stars['15'] || 0) > 0 || (this.data.cleared || 0) >= 15)) {
        this.data.unlocked = 16;
        migrated = true;
      }
      // 旧存档没有修行系统：按已经通关的关数补发首次通关点
      if (legacy) {
        this.data.points += this.totalStars();
        migrated = true;
      }
      if (migrated) this.save();
      return this.data;
    },
    MAX_UPGRADE: 30,
    MAX_SKILL_LEVEL: 10,
    upgrades() { return this.data.upgrades; },
    skillLevels() {
      if (!this.data.skillLevels) this.data.skillLevels = { s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 };
      if (this.data.skillLevels.ult2 == null) this.data.skillLevels.ult2 = 1;
      return this.data.skillLevels;
    },
    skillLevel(slot) {
      const sl = this.skillLevels();
      return U.clamp(sl[slot] || 1, 1, this.MAX_SKILL_LEVEL);
    },
    skillUpgradeCost(slot) {
      const lv = this.skillLevel(slot);
      if (lv >= this.MAX_SKILL_LEVEL) return 0;
      return Math.ceil(lv / 2); // Lv1->2:1, 2->3:1, 3->4:2, 4->5:2, ... 9->10:5
    },
    upgradeSkill(slot) {
      const sl = this.skillLevels();
      if (!(slot in sl)) return false;
      const lv = sl[slot] || 1;
      if (lv >= this.MAX_SKILL_LEVEL) return false;
      const cost = this.skillUpgradeCost(slot);
      if (this.data.points < cost) return false;
      this.data.points -= cost;
      sl[slot] = lv + 1;
      this.save();
      return true;
    },
    addPoints(n) {
      this.data.points = Math.max(0, (this.data.points || 0) + Math.floor(n || 0));
      this.save();
    },
    spendPoint(key) {
      const up = this.data.upgrades;
      if (!(key in up)) return false;
      if (this.data.points <= 0 || up[key] >= this.MAX_UPGRADE) return false;
      up[key]++;
      this.data.points--;
      this.save();
      return true;
    },
    totalSpentPoints() {
      let spent = 0;
      const up = this.data.upgrades || {};
      for (const k in up) spent += (up[k] || 0);
      const sl = this.skillLevels();
      for (const k of ['s0', 's1', 's2', 'ult', 'ult2']) {
        const lv = sl[k] || 1;
        for (let i = 1; i < lv; i++) spent += Math.ceil(i / 2);
      }
      const pas = this.data.passives || {};
      const defs = (SQ.DATA && SQ.DATA.PASSIVES) || {};
      for (const k in pas) {
        if (pas[k] && defs[k]) spent += defs[k].cost || 0;
      }
      return spent;
    },
    resetGrowth() {
      const refund = this.totalSpentPoints();
      if (refund <= 0) return 0;
      this.data.points = (this.data.points || 0) + refund;
      this.data.upgrades = { vit: 0, atk: 0, guard: 0, spirit: 0 };
      this.data.skillLevels = { s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 };
      this.data.passives = { lifesteal: false, speed: false, crit: false, heavy: false, guard: false };
      this.save();
      return refund;
    },
    passives() { return this.data.passives; },
    hasUlt2() {
      return !!this.data.ult2Legacy || (this.data.stars['18'] || 0) > 0 || (this.data.cleared || 0) >= 18 || (this.data.unlocked || 0) >= 19;
    },
    unlockPassive(key) {
      const def = SQ.DATA && SQ.DATA.PASSIVES && SQ.DATA.PASSIVES[key];
      if (!def || this.data.passives[key]) return false;
      if (this.data.points < def.cost) return false;
      this.data.points -= def.cost;
      this.data.passives[key] = true;
      this.save();
      return true;
    },
    save() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* 隐私模式忽略 */ }
    },
    reset() {
      this.data = this.defaults();
      this.save();
      return this.data;
    },
    unlockAll() {
      const d = this.data;
      const maxLv = (SQ.DATA && SQ.DATA.MAX_LEVEL) || 82;
      d.unlocked = maxLv;
      d.ult2Legacy = true;
      d.skillLevels = {
        s0: this.MAX_SKILL_LEVEL,
        s1: this.MAX_SKILL_LEVEL,
        s2: this.MAX_SKILL_LEVEL,
        ult: this.MAX_SKILL_LEVEL,
        ult2: this.MAX_SKILL_LEVEL
      };
      const pas = d.passives || {};
      const defs = (SQ.DATA && SQ.DATA.PASSIVES) || { lifesteal: 1, speed: 1, crit: 1, heavy: 1, guard: 1 };
      for (const k in defs) pas[k] = true;
      d.passives = pas;
      d.points = Math.max(d.points || 0, 120);
      d.cracked = true;
      this.save();
      return d;
    },
    starsOf(id) { return this.data.stars[String(id)] || 0; },
    totalStars() {
      let n = 0;
      for (const k in this.data.stars) n += this.data.stars[k] || 0;
      return n;
    },
    recordClear(id, stars, time, score) {
      const d = this.data;
      const key = String(id);
      d.plays++;
      let changed = false;
      if (stars > (d.stars[key] || 0)) { d.stars[key] = stars; changed = true; }
      const best = d.best[key];
      if (!best || time < best.time) { d.best[key] = { time, score }; changed = true; }
      if (stars > 0) {
        d.cleared = Math.max(d.cleared, id);
        if (id < SQ.DATA.MAX_LEVEL) d.unlocked = Math.max(d.unlocked, id + 1);
        else d.ending = true;
      }
      d.totalScore = (d.totalScore || 0) + (score || 0);
      this.save();
      return changed;
    },
    setChar(id) { this.data.char = id; this.save(); },
    setSound(on) { this.data.sound = !!on; this.save(); },
    saveRushCheckpoint(cp) {
      if (!cp || !cp.rushCleared || cp.rushCleared <= 0 || cp.rushCleared >= 27) return;
      this.data.rushCheckpoint = {
        charId: cp.charId || this.data.char || 'chixiao',
        rushCleared: Math.floor(cp.rushCleared),
        hp: Math.max(1, Math.round(cp.hp || 100)),
        energy: Math.max(0, Math.min(100, Math.round(cp.energy || 0))),
        energy2: Math.max(0, Math.min(100, Math.round(cp.energy2 || 0))),
        score: Math.max(0, Math.round(cp.score || 0)),
        time: Math.max(0, Number(cp.time) || 0),
        maxCombo: Math.max(0, Math.round(cp.maxCombo || 0)),
        damageTaken: Math.max(0, Math.round(cp.damageTaken || 0)),
        savedAt: Date.now()
      };
      this.save();
    },
    getRushCheckpoint() {
      const cp = this.data && this.data.rushCheckpoint;
      if (!cp || !cp.rushCleared || cp.rushCleared <= 0 || cp.rushCleared >= 27) return null;
      return cp;
    },
    clearRushCheckpoint() {
      if (this.data && this.data.rushCheckpoint) {
        this.data.rushCheckpoint = null;
        this.save();
      }
    }
  };

  /* ───────── 输入 ───────── */
  const ACTIONS = ['jump', 'attack', 'skill0', 'skill1', 'skill2', 'ult', 'ult2'];
  const Input = {
    left: false, right: false, up: false, down: false,
    touchX: 0, touchY: 0, touchActive: false,
    held: {},
    buffer: {},
    enabled: true,
    onPause: null,
    onAnyKey: null,
    _axis: 0,
    init() {
      ACTIONS.forEach(a => { this.held[a] = false; this.buffer[a] = 0; });
      window.addEventListener('keydown', e => this._key(e, true), { passive: false });
      window.addEventListener('keyup', e => this._key(e, false), { passive: false });
      window.addEventListener('blur', () => { this.left = this.right = this.up = this.down = false; });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { this.left = this.right = this.up = this.down = false; }
      });
      document.addEventListener('contextmenu', e => {
        if (e.target && (e.target.tagName === 'CANVAS' || e.target.closest('.hud'))) e.preventDefault();
      });
    },
    _key(e, down) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      let used = true;
      switch (code) {
        case 'KeyA': case 'ArrowLeft': this.left = down; break;
        case 'KeyD': case 'ArrowRight': this.right = down; break;
        case 'KeyW': case 'ArrowUp': this.up = down; if (down && !e.repeat) this.press('jump'); break;
        case 'Space': if (down && !e.repeat) this.press('jump'); this.up = down; break;
        case 'KeyJ': case 'KeyZ': this.held.attack = down; if (down && !e.repeat) this.press('attack'); break;
        case 'KeyK': case 'KeyX': if (down && !e.repeat) this.press('skill0'); break;
        case 'KeyL': case 'KeyC': if (down && !e.repeat) this.press('skill1'); break;
        case 'KeyI': case 'Semicolon': case 'KeyV': if (down && !e.repeat) this.press('skill2'); break;
        case 'KeyU': case 'KeyB': if (down && !e.repeat) this.press('ult'); break;
        case 'KeyO': if (down && !e.repeat) this.press('ult2'); break;
        case 'Escape': case 'KeyP':
          if (down && !e.repeat && this.onPause) this.onPause();
          break;
        default: used = false;
      }
      if (used) {
        e.preventDefault();
        if (down && this.onAnyKey) this.onAnyKey();
      }
    },
    press(action) {
      if (!this.enabled) return;
      const isSkill = action === 'ult' || action === 'ult2' || action.startsWith('skill');
      this.buffer[action] = isSkill ? 0.34 : 0.22;
      if (action !== 'attack') this.held[action] = true;
      if (this.onAnyKey) this.onAnyKey();
    },
    release(action) { this.held[action] = false; },
    consume(action) {
      if (this.buffer[action] > 0) { this.buffer[action] = 0; return true; }
      return false;
    },
    isHeld(action) { return !!this.held[action]; },
    update(dt) {
      for (const k in this.buffer) {
        if (this.buffer[k] > 0) this.buffer[k] = Math.max(0, this.buffer[k] - dt);
      }
      const kx = (this.right ? 1 : 0) - (this.left ? 1 : 0);
      this._axis = U.clamp(kx + (this.touchActive ? this.touchX : 0), -1, 1);
    },
    axisX() { return this._axis; },
    axisY() { return this.touchActive ? this.touchY : 0; },
    setTouch(x, y, active) {
      this.touchX = U.clamp(x, -1, 1);
      this.touchY = U.clamp(y || 0, -1, 1);
      this.touchActive = !!active;
    },
    reset() {
      this.left = this.right = this.up = this.down = false;
      this.touchActive = false; this.touchX = 0; this.touchY = 0;
      this._axis = 0;
      ACTIONS.forEach(a => { this.held[a] = false; this.buffer[a] = 0; });
    }
  };

  SQ.U = U;
  SQ.Save = Save;
  SQ.Input = Input;
  SQ.SAVE_KEY = SAVE_KEY;
})();
