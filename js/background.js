/* ═══════════════════════════════════════════════════════════
   background.js — 九重关动态背景、地面、天气与前景渲染
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;

  const THEMES = {
    village: {
      sky: ['#060910', '#241f2e'],
      ground: '#070a0f', groundTop: '#1a1512',
      line: 'rgba(255,150,90,0.35)', accent: '#ff9a5e',
      weather: 'ember', weatherColor: '#ffb07a'
    },
    bamboo: {
      sky: ['#05100e', '#143028'],
      ground: '#050c09', groundTop: '#0e1c14',
      line: 'rgba(120,240,200,0.3)', accent: '#7fe3c4',
      weather: 'leaf', weatherColor: '#9fe8b8'
    },
    lava: {
      sky: ['#080303', '#2e0c05'],
      ground: '#0a0403', groundTop: '#2a0a04',
      line: 'rgba(255,110,40,0.55)', accent: '#ff7a33',
      weather: 'ember', weatherColor: '#ff9a4a'
    },
    ruins: {
      sky: ['#06060f', '#242034'],
      ground: '#08070c', groundTop: '#1b1719',
      line: 'rgba(210,180,130,0.3)', accent: '#c9a97a',
      weather: 'dust', weatherColor: '#cfc4a8'
    },
    ice: {
      sky: ['#040c14', '#0e3044'],
      ground: '#050c12', groundTop: '#123242',
      line: 'rgba(140,220,255,0.4)', accent: '#8fd8ff',
      weather: 'snow', weatherColor: '#dff4ff'
    },
    frostTemple: {
      sky: ['#040810', '#11263a'],
      ground: '#050b12', groundTop: '#152c3c',
      line: 'rgba(170,225,255,0.4)', accent: '#b9d9ff',
      weather: 'snow', weatherColor: '#eaf7ff'
    },
    bloodmoon: {
      sky: ['#07020a', '#360810'],
      ground: '#080204', groundTop: '#24080b',
      line: 'rgba(240,90,100,0.4)', accent: '#ff6a7a',
      weather: 'petal', weatherColor: '#ff8a90'
    },
    skyfortress: {
      sky: ['#070814', '#2b2a52'],
      ground: '#06060d', groundTop: '#1d1b30',
      line: 'rgba(180,160,255,0.4)', accent: '#b79cff',
      weather: 'rain', weatherColor: '#b9c8ff'
    },
    sanctum: {
      sky: ['#020206', '#130a20'],
      ground: '#05030a', groundTop: '#170b25',
      line: 'rgba(200,160,255,0.4)', accent: '#c9a6ff',
      weather: 'ash', weatherColor: '#d8c4ff'
    }
  };

  const CHAPTER_THEMES = ['', 'village', 'bamboo', 'lava', 'ruins', 'ice', 'frostTemple', 'bloodmoon', 'skyfortress', 'sanctum'];

  function Background(level) {
    this.level = level;
    // 第十章「万首回廊」从第一章背景起，每过 3 段切换下一章背景（共 9 章）
    this.aiChapter = level.bossRush ? 1 : Math.min(level.chapterId || 1, 9);
    this.themeKey = level.bossRush ? CHAPTER_THEMES[1] : (level.theme || CHAPTER_THEMES[this.aiChapter] || 'village');
    this.theme = THEMES[this.themeKey] || THEMES.village;
    this.time = 0;
    this._framePos = 0;
    this._weather = [];
    this._w = 0;
    this._h = 0;
    this.aiBg = null;
    this.aiBgFrames = [];
    this.aiBg2x2Sheets = [];
    this.aiBgGrid = 2;
    this._loadGen = 0;
    this._prevBg = null;
    this._fadeT = 0;
    this._preloaded = {};
    this._loadChapterAssets(this.aiChapter);
  }

  Background.prototype._loadChapterAssets = function (chId) {
    const gen = ++this._loadGen;
    this.aiBg = null;
    this.aiBgFrames = [];
    this.aiBg2x2Sheets = [];
    this.aiBgGrid = 2;
    this._framePos = 0;
    const inlineBgs = window.SQ_INLINE_BGS || {};
    const seqCount = 15;
    const sheets2x2 = new Array(seqCount);
    const syncPrefix = () => {
      const list = [];
      for (let i = 0; i < seqCount; i++) {
        if (sheets2x2[i]) list.push(sheets2x2[i]);
        else break;
      }
      if (list.length) {
        this.aiBg2x2Sheets = list;
        this.aiBg = list[0];
        this.aiBgGrid = 2;
      }
    };
    const cached = this._preloaded[chId];
    if (cached && cached.length) {
      for (let i = 0; i < cached.length; i++) {
        if (cached[i]) {
          sheets2x2[i] = cached[i];
          this._stabilizeSheet(cached[i], 2, i === 0);
        }
      }
      syncPrefix();
      if (this.aiBg2x2Sheets.length >= seqCount) return;
    }
    const loadFirst = (srcs, idx, onOk, onFail) => {
      if (gen !== this._loadGen) return;
      if (idx >= srcs.length) { if (onFail) onFail(); return; }
      const im = new Image();
      im.onload = () => { if (gen === this._loadGen) onOk(im); };
      im.onerror = () => { if (gen === this._loadGen) loadFirst(srcs, idx + 1, onOk, onFail); };
      im.src = srcs[idx];
    };
    const loadOne = (si, onDone) => {
      if (sheets2x2[si]) { if (onDone) onDone(); return; }
      const sk = 'ch' + chId + '_2x2_' + si;
      if (window.SQ_OFFLINE && !inlineBgs[sk]) { if (onDone) onDone(); return; }
      const srcs = inlineBgs[sk]
        ? [inlineBgs[sk]]
        : [`backgrounds/${sk}.webp`, `backgrounds/${sk}.png`, `backgrounds/${sk}.jpg`];
      loadFirst(srcs, 0, (im) => {
        sheets2x2[si] = im;
        this._stabilizeSheet(im, 2, si === 0);
        syncPrefix();
        if (onDone) onDone();
      }, () => { if (onDone) onDone(); });
    };
    // 首张优先立即出画，其余 14 张并行加载，彻底避免串行等待与跳帧
    loadOne(0, () => {
      if (gen !== this._loadGen) return;
      for (let si = 1; si < seqCount; si++) loadOne(si);
    });
  };

  /* 提前预载下一章素材（第十章万首回廊切章 0 延迟） */
  Background.prototype.preloadChapter = function (chId) {
    const target = Math.max(1, Math.min(9, chId | 0));
    if (this._preloaded[target]) return;
    const inlineBgs = window.SQ_INLINE_BGS || {};
    const arr = new Array(15);
    this._preloaded[target] = arr;
    for (let si = 0; si < 15; si++) {
      const sk = 'ch' + target + '_2x2_' + si;
      if (window.SQ_OFFLINE && !inlineBgs[sk]) continue;
      const im = new Image();
      im.onload = () => { arr[si] = im; };
      im.src = inlineBgs[sk] || `backgrounds/${sk}.webp`;
    }
  };

  Background.prototype.setChapter = function (chId) {
    const nextCh = Math.max(1, Math.min(9, chId | 0));
    if (nextCh === this.aiChapter) return;
    const oldCh = this.aiChapter;
    if (this.aiBg) {
      this._prevBg = {
        aiBg: this.aiBg,
        aiBgFrames: this.aiBgFrames.slice(),
        aiBg2x2Sheets: this.aiBg2x2Sheets.slice(),
        aiBgGrid: this.aiBgGrid,
        time: this.time,
        framePos: this._framePos
      };
      this._fadeT = 1.0;
    }
    this.aiChapter = nextCh;
    this.themeKey = CHAPTER_THEMES[nextCh] || 'village';
    this.theme = THEMES[this.themeKey] || THEMES.village;
    if (this._w && this._h) this._initWeather(this._w, this._h);
    this._loadChapterAssets(nextCh);
    if (this._preloaded[oldCh]) delete this._preloaded[oldCh];
  };

  /* 自动防抖配准：将同一章节所有分帧与首帧做像素级平移对齐，彻底消除 AI 切帧抖动 */
  const _stabCache = new WeakMap();
  const _stabRefByCh = {};
  let _stabCvs = null, _stabCtx = null;
  const STAB_W = 192, STAB_H = 108;

  function _sampleCellLuma(im, grid, cell) {
    if (!_stabCvs) {
      _stabCvs = document.createElement('canvas');
      _stabCvs.width = STAB_W;
      _stabCvs.height = STAB_H;
      _stabCtx = _stabCvs.getContext('2d', { willReadFrequently: true });
    }
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;
    const cw = iw / grid, ch = ih / grid;
    const px = (cell % grid) * cw, py = Math.floor(cell / grid) * ch;
    _stabCtx.clearRect(0, 0, STAB_W, STAB_H);
    _stabCtx.drawImage(im, px, py, cw, ch, 0, 0, STAB_W, STAB_H);
    const data = _stabCtx.getImageData(0, 0, STAB_W, STAB_H).data;
    const luma = new Uint8Array(STAB_W * STAB_H);
    for (let i = 0, j = 0; i < data.length; i += 4, j++) {
      luma[j] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    }
    return luma;
  }

  function _findShift(ref, cur) {
    const mx = 10, my = 8;
    const x0 = 14, x1 = STAB_W - 14, y0 = 12, y1 = STAB_H - 12;
    let bestDx = 0, bestDy = 0, bestErr = 1e15;
    for (let dy = -my; dy <= my; dy += 2) {
      for (let dx = -mx; dx <= mx; dx += 2) {
        let err = 0;
        for (let y = y0; y < y1; y += 3) {
          const rRow = y * STAB_W;
          const cRow = (y + dy) * STAB_W + dx;
          for (let x = x0; x < x1; x += 3) {
            const d = cur[cRow + x] - ref[rRow + x];
            err += d < 0 ? -d : d;
          }
        }
        if (err < bestErr) { bestErr = err; bestDx = dx; bestDy = dy; }
      }
    }
    const cDx = bestDx, cDy = bestDy;
    bestErr = 1e15;
    for (let dy = cDy - 2; dy <= cDy + 2; dy++) {
      if (dy < -my || dy > my) continue;
      for (let dx = cDx - 2; dx <= cDx + 2; dx++) {
        if (dx < -mx || dx > mx) continue;
        let err = 0;
        for (let y = y0; y < y1; y += 2) {
          const rRow = y * STAB_W;
          const cRow = (y + dy) * STAB_W + dx;
          for (let x = x0; x < x1; x += 2) {
            const d = cur[cRow + x] - ref[rRow + x];
            err += d < 0 ? -d : d;
          }
        }
        if (err < bestErr) { bestErr = err; bestDx = dx; bestDy = dy; }
      }
    }
    return { dx: bestDx, dy: bestDy };
  }

  Background.prototype._stabilizeSheet = function (im, grid, isFirst) {
    if (!im || _stabCache.has(im)) return;
    const total = grid * grid;
    const offsets = new Array(total);
    try {
      const iw = im.naturalWidth || im.width;
      const ih = im.naturalHeight || im.height;
      const cw = iw / grid, ch = ih / grid;
      const refKey = this.aiChapter + '_' + grid;
      let ref = _stabRefByCh[refKey];
      if (!ref || isFirst) {
        ref = _sampleCellLuma(im, grid, 0);
        _stabRefByCh[refKey] = ref;
      }
      const maxOx = cw * 0.04, maxOy = ch * 0.04;
      for (let c = 0; c < total; c++) {
        if (isFirst && c === 0) {
          offsets[c] = { ox: 0, oy: 0 };
          continue;
        }
        const cur = _sampleCellLuma(im, grid, c);
        const s = _findShift(ref, cur);
        let ox = s.dx * (cw / STAB_W);
        let oy = s.dy * (ch / STAB_H);
        if (ox > maxOx) ox = maxOx; else if (ox < -maxOx) ox = -maxOx;
        if (oy > maxOy) oy = maxOy; else if (oy < -maxOy) oy = -maxOy;
        offsets[c] = { ox, oy };
      }
    } catch (e) {
      for (let c = 0; c < total; c++) offsets[c] = { ox: 0, oy: 0 };
    }
    _stabCache.set(im, offsets);
  };

  function _drawStabilizedCell(ctx, im, grid, cell, dx, dy, dw, dh) {
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;
    const cw = iw / grid, ch = ih / grid;
    const px = (cell % grid) * cw, py = Math.floor(cell / grid) * ch;
    const offs = _stabCache.get(im);
    const o = (offs && offs[cell]) ? offs[cell] : { ox: 0, oy: 0 };
    const padX = cw * 0.025, padY = ch * 0.025;
    const sw = cw - padX * 2, sh = ch - padY * 2;
    let sx = px + padX + o.ox;
    let sy = py + padY + o.oy;
    if (sx < px + 1) sx = px + 1;
    if (sx > px + cw - sw - 1) sx = px + cw - sw - 1;
    if (sy < py + 1) sy = py + 1;
    if (sy > py + ch - sh - 1) sy = py + ch - sh - 1;
    ctx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  Background.prototype._initWeather = function (w, h) {
    const n = this.theme.weather === 'snow' ? 110
      : this.theme.weather === 'rain' ? 90
        : this.theme.weather === 'ember' ? 60
          : this.theme.weather === 'leaf' ? 26
            : this.theme.weather === 'petal' ? 34
              : this.theme.weather === 'ash' ? 55 : 40;
    this._weather = [];
    for (let i = 0; i < n; i++) {
      this._weather.push({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 12, vy: 0,
        s: Math.random(), p: Math.random() * 6.28
      });
    }
  };

  Background.prototype.draw = function (ctx, w, h, cam, scale, dt) {
    const step = dt || 0;
    this.time += step;
    const total2x2 = (this.aiBg2x2Sheets && this.aiBg2x2Sheets.length) ? this.aiBg2x2Sheets.length * 4 : 0;
    if (total2x2 >= 4) {
      this._framePos = (this._framePos + step * 4.5) % total2x2;
    }
    if (this._fadeT > 0 && this.aiBg) {
      this._fadeT = Math.max(0, this._fadeT - step / 1.2);
      if (this._fadeT <= 0) this._prevBg = null;
    }
    if (!this._w) { this._w = w; this._h = h; this._initWeather(w, h); }
    if (Math.abs(w - this._w) > 2 || Math.abs(h - this._h) > 2) {
      this._w = w; this._h = h;
      if (!this._weather.length) this._initWeather(w, h);
    }
    const horizon = (SQ.GROUND_Y - cam.y) * scale;
    const camX = cam.x;

    if (this.aiBg || this._prevBg) {
      this._drawAIBackdrop(ctx, w, h, cam, scale);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon + 40, h * 0.6));
      sky.addColorStop(0, this.theme.sky[0]);
      sky.addColorStop(1, this.theme.sky[1]);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }
    this._drawGround(ctx, w, h, horizon, camX, scale);
    this._drawDetails(ctx, w, h, horizon, camX, scale);
    this._drawWeather(ctx, w, h, camX, scale, dt);
  };

  Background.prototype._drawBackdropLayer = function (ctx, w, h, cam, st, alphaMul) {
    const im = st.aiBg;
    if (!im) return;
    const iw = im.naturalWidth || im.width;
    const ih = im.naturalHeight || im.height;
    const grid = st.aiBgGrid || 5;
    const cw = iw / grid, ch = ih / grid;
    const aspect = cw / Math.max(1, ch);
    const viewAspect = w / Math.max(1, h);
    const tNow = st.time != null ? st.time : this.time;
    const zoom = grid === 1 ? (1.07 + Math.sin(tNow * 0.35) * 0.012) : 1.08;
    let dw, dh;
    if (viewAspect > aspect) {
      dw = w * zoom;
      dh = dw / aspect;
    } else {
      dh = h * zoom;
      dw = dh * aspect;
    }
    // 真实镜头横向视差跟随，跑图纵深感更强
    const par = -((cam.x / Math.max(1, this.level.width)) - 0.5) * Math.min(w * 0.06, 52);
    const dx = (w - dw) * 0.5 + par;
    const dy = (h - dh) * 0.5 - h * 0.01;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (st.aiBg2x2Sheets && st.aiBg2x2Sheets.length >= 2) {
      const sheets = st.aiBg2x2Sheets;
      const total = sheets.length * 4;
      const fExact = (st.framePos != null ? st.framePos : this._framePos) % total;
      const f0 = Math.floor(fExact) % total;
      const f1 = (f0 + 1) % total;
      const t = fExact - Math.floor(fExact);
      const blend = t * t * (3 - 2 * t);
      const im0 = sheets[Math.floor(f0 / 4)], c0 = f0 % 4;
      const im1 = sheets[Math.floor(f1 / 4)], c1 = f1 % 4;
      ctx.globalAlpha = 0.98 * alphaMul;
      _drawStabilizedCell(ctx, im0, 2, c0, dx, dy, dw, dh);
      if (blend > 0.015) {
        ctx.globalAlpha = 0.98 * blend * alphaMul;
        _drawStabilizedCell(ctx, im1, 2, c1, dx, dy, dw, dh);
      }
    } else if (grid === 1) {
      const frames = st.aiBgFrames;
      if (frames && frames.length >= 2) {
        const n = frames.length;
        const span = (n - 1) * 2;
        const pos = (tNow * 1.15) % span;
        const ping = pos <= (n - 1) ? pos : (span - pos);
        const i0 = Math.min(n - 1, Math.floor(ping));
        const i1 = Math.min(n - 1, i0 + 1);
        const t = ping - i0;
        const blend = t * t * (3 - 2 * t);
        const im0 = frames[i0], im1 = frames[i1];
        ctx.globalAlpha = alphaMul;
        ctx.drawImage(im0, 0, 0, im0.naturalWidth || im0.width, im0.naturalHeight || im0.height, dx, dy, dw, dh);
        if (i1 !== i0 && blend > 0.01) {
          ctx.globalAlpha = blend * alphaMul;
          ctx.drawImage(im1, 0, 0, im1.naturalWidth || im1.width, im1.naturalHeight || im1.height, dx, dy, dw, dh);
        }
      } else {
        ctx.globalAlpha = alphaMul;
        ctx.drawImage(im, 0, 0, iw, ih, dx, dy, dw, dh);
      }
    } else {
      const total = grid * grid;
      const fps = 4.5;
      const fExact = (tNow * fps) % total;
      const f0 = Math.floor(fExact) % total;
      const f1 = (f0 + 1) % total;
      const t = fExact - Math.floor(fExact);
      const blend = t * t * (3 - 2 * t);
      ctx.globalAlpha = 0.98 * alphaMul;
      _drawStabilizedCell(ctx, im, grid, f0, dx, dy, dw, dh);
      if (blend > 0.015) {
        ctx.globalAlpha = 0.98 * blend * alphaMul;
        _drawStabilizedCell(ctx, im, grid, f1, dx, dy, dw, dh);
      }
    }
    ctx.restore();
  };

  /* 动态章节背景：支持 1×1 整幅高清原画（微视差+呼吸光影）或 5×5 / 2×2 帧间插值 + 切章平滑淡入淡出 */ 
  Background.prototype._drawAIBackdrop = function (ctx, w, h, cam) {
    if (this.aiBg) {
      this._drawBackdropLayer(ctx, w, h, cam, this, 1);
    }
    if (this._prevBg && this._fadeT > 0.005) {
      const f = this._fadeT * this._fadeT * (3 - 2 * this._fadeT);
      this._drawBackdropLayer(ctx, w, h, cam, this._prevBg, f);
    }

    // 地平线章节主题微光，增强景深与层次感
    const rim = ctx.createRadialGradient(w * 0.5, h * 0.62, Math.min(w, h) * 0.08, w * 0.5, h * 0.62, Math.max(w, h) * 0.62);
    rim.addColorStop(0, U.hexToRgba(this.theme.accent, 0.09));
    rim.addColorStop(1, U.hexToRgba(this.theme.accent, 0));
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(2,4,9,0.08)');
    g.addColorStop(0.45, 'rgba(2,4,9,0.06)');
    g.addColorStop(0.68, 'rgba(2,4,9,0.28)');
    g.addColorStop(0.82, 'rgba(2,4,9,0.70)');
    g.addColorStop(1, 'rgba(2,4,9,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const v = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.26)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  };

  Background.prototype._drawGround = function (ctx, w, h, horizon, camX, scale) {
    const T = this.theme;
    const g = ctx.createLinearGradient(0, horizon, 0, h);
    g.addColorStop(0, T.groundTop);
    g.addColorStop(0.18, T.ground);
    g.addColorStop(1, '#020305');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon, w, Math.max(0, h - horizon) + 2);

    ctx.save();
    ctx.strokeStyle = T.line;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 0.5);
    ctx.lineTo(w, horizon + 0.5);
    ctx.stroke();
    const glow = ctx.createLinearGradient(0, horizon, 0, horizon + 18 * scale);
    glow.addColorStop(0, U.hexToRgba(T.accent, 0.1));
    glow.addColorStop(1, U.hexToRgba(T.accent, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, horizon, w, 18 * scale);
    ctx.restore();

    ctx.save();
    const mist = ctx.createLinearGradient(0, horizon - 16 * scale, 0, horizon + 34 * scale);
    mist.addColorStop(0, U.hexToRgba(T.accent, 0));
    mist.addColorStop(0.55, U.hexToRgba(T.accent, 0.045));
    mist.addColorStop(1, U.hexToRgba(T.accent, 0));
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizon - 16 * scale, w, 50 * scale);
    ctx.restore();

    const startWorld = Math.floor((camX - 80) / 48) * 48;
    const endWorld = camX + w / scale + 80;
    ctx.save();
    for (let wx = startWorld; wx < endWorld; wx += 34) {
      const sx = (wx - camX) * scale;
      const seed = Math.abs(Math.sin(wx * 0.173));
      const gh = (7 + seed * 20) * scale;
      const sway = (seed - 0.5) * 9 * scale;
      ctx.strokeStyle = U.hexToRgba(T.accent, 0.1 + seed * 0.08);
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, horizon + 2 * scale);
      ctx.quadraticCurveTo(sx + sway * 0.5, horizon - gh * 0.5, sx + sway, horizon - gh);
      ctx.moveTo(sx + 3 * scale, horizon + 2 * scale);
      ctx.quadraticCurveTo(sx + 5 * scale, horizon - gh * 0.4, sx + 7 * scale + sway * 0.4, horizon - gh * 0.7);
      ctx.moveTo(sx - 3 * scale, horizon + 2 * scale);
      ctx.quadraticCurveTo(sx - 6 * scale, horizon - gh * 0.35, sx - 8 * scale + sway * 0.3, horizon - gh * 0.6);
      ctx.stroke();
    }
    for (let wx = startWorld; wx < endWorld; wx += 138) {
      const sx = (wx - camX) * scale;
      const seed = Math.abs(Math.sin(wx * 0.091 + 1.7));
      const rw = (4 + seed * 11) * scale;
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(sx, horizon + (6 + seed * 14) * scale, rw, rw * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = U.hexToRgba(T.accent, 0.05);
      ctx.beginPath();
      ctx.ellipse(sx - rw * 0.2, horizon + (5 + seed * 14) * scale, rw * 0.6, rw * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let wx = startWorld; wx < endWorld; wx += 96) {
      const sx = (wx - camX) * scale;
      const seed = Math.abs(Math.sin(wx * 0.37));
      const variant = Math.floor(seed * 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      if (variant === 0) {
        ctx.beginPath();
        ctx.moveTo(sx, horizon + 20 * scale);
        ctx.lineTo(sx + 14 * scale, horizon + 32 * scale);
        ctx.lineTo(sx + 8 * scale, horizon + 46 * scale);
        ctx.stroke();
      } else if (variant === 1) {
        ctx.beginPath();
        ctx.moveTo(sx + 20 * scale, horizon + 18 * scale);
        ctx.lineTo(sx + 34 * scale, horizon + 26 * scale);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  Background.prototype._drawDetails = function (ctx, w, h, horizon, camX, scale) {
    const theme = this.themeKey || this.level.theme;
    const par = camX * 0.55 * scale;
    const tileW = 700 * scale;
    const start = -(((par % tileW) + tileW) % tileW) - tileW;
    ctx.save();
    if (theme === 'village' || theme === 'bamboo') {
      for (let tile = start; tile < w + tileW; tile += tileW) {
        for (let i = 0; i < 8; i++) {
          const x = tile + (i / 8) * tileW + 20 * scale;
          const gh = (12 + ((i * 13) % 18)) * scale;
          ctx.strokeStyle = theme === 'bamboo' ? 'rgba(90,180,130,0.28)' : 'rgba(120,110,80,0.25)';
          ctx.lineWidth = 1.2 * scale;
          ctx.beginPath();
          ctx.moveTo(x, horizon + 4 * scale);
          ctx.quadraticCurveTo(x + 3 * scale, horizon - gh * 0.5, x + 8 * scale, horizon - gh);
          ctx.moveTo(x, horizon + 4 * scale);
          ctx.quadraticCurveTo(x - 4 * scale, horizon - gh * 0.4, x - 7 * scale, horizon - gh * 0.8);
          ctx.stroke();
        }
      }
    } else if (theme === 'lava' || theme === 'sanctum') {
      for (let tile = start; tile < w + tileW; tile += tileW) {
        ctx.strokeStyle = theme === 'lava' ? 'rgba(255,100,30,0.35)' : 'rgba(170,110,255,0.3)';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.moveTo(tile + 80 * scale, horizon + 6 * scale);
        ctx.lineTo(tile + 110 * scale, horizon + 24 * scale);
        ctx.lineTo(tile + 100 * scale, horizon + 44 * scale);
        ctx.moveTo(tile + 420 * scale, horizon + 8 * scale);
        ctx.lineTo(tile + 460 * scale, horizon + 30 * scale);
        ctx.stroke();
      }
      if (theme === 'lava') {
        for (let tile = start; tile < w + tileW; tile += tileW) {
          const y0 = horizon + 34 * scale;
          const grad = ctx.createLinearGradient(0, y0 - 8 * scale, 0, y0 + 12 * scale);
          grad.addColorStop(0, 'rgba(255,150,60,0)');
          grad.addColorStop(0.5, 'rgba(255,130,40,0.55)');
          grad.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 7 * scale;
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const x = tile + (i / 24) * tileW;
            const y = y0 + Math.sin(i * 1.7 + this.time * 0.6 + tile) * 3 * scale;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,180,80,0.45)';
          for (let b = 0; b < 4; b++) {
            const bx = tile + ((b * 0.27 + 0.1) % 1) * tileW;
            const by = y0 - 2 * scale + Math.sin(this.time * 2 + b) * 2 * scale;
            ctx.beginPath(); ctx.arc(bx, by, 1.4 * scale, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    } else if (theme === 'ice' || theme === 'frostTemple') {
      for (let tile = start; tile < w + tileW; tile += tileW) {
        ctx.strokeStyle = 'rgba(170,230,255,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tile + 100 * scale, horizon + 4 * scale);
        ctx.lineTo(tile + 130 * scale, horizon + 26 * scale);
        ctx.lineTo(tile + 120 * scale, horizon + 40 * scale);
        ctx.stroke();
      }
    } else if (theme === 'ruins' || theme === 'bloodmoon' || theme === 'skyfortress') {
      for (let tile = start; tile < w + tileW; tile += tileW) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.beginPath();
        ctx.ellipse(tile + 200 * scale, horizon + 12 * scale, 20 * scale, 3 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  Background.prototype._drawWeather = function (ctx, w, h, camX, scale, dt) {
    const T = this.theme;
    if (!this._weather.length) return;
    const type = T.weather;
    ctx.save();
    if (type === 'ember' || type === 'ash') ctx.globalCompositeOperation = 'lighter';
    for (const p of this._weather) {
      const sp = 0.4 + p.s;
      if (type === 'snow') {
        p.x += (Math.sin(this.time * 0.8 + p.p) * 14 - camX * 0.02) * dt;
        p.y += (26 + sp * 42) * dt;
      } else if (type === 'rain') {
        p.x -= 90 * dt;
        p.y += (520 + sp * 260) * dt;
      } else if (type === 'leaf') {
        p.x += (Math.sin(this.time * 0.6 + p.p) * 22 + 24) * dt;
        p.y += (26 + sp * 26) * dt;
      } else if (type === 'petal') {
        p.x += (Math.sin(this.time * 0.5 + p.p) * 18 + 12) * dt;
        p.y += (22 + sp * 24) * dt;
      } else if (type === 'ember') {
        p.x += Math.sin(this.time * 0.9 + p.p) * 16 * dt;
        p.y -= (18 + sp * 34) * dt;
      } else if (type === 'dust') {
        p.x += (Math.sin(this.time * 0.4 + p.p) * 8 + 6) * dt;
        p.y -= (4 + sp * 8) * dt;
      } else if (type === 'ash') {
        p.x += Math.sin(this.time * 0.3 + p.p) * 8 * dt;
        p.y += (8 + sp * 14) * dt;
      }
      if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }
      if (p.y < -20) { p.y = h + 10; p.x = Math.random() * w; }
      if (p.x > w + 20) p.x = -20;
      if (p.x < -20) p.x = w + 20;

      const a = 0.2 + p.s * 0.6;
      if (type === 'snow') {
        ctx.fillStyle = 'rgba(230,248,255,' + a + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, 0.8 + p.s * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'rain') {
        ctx.strokeStyle = U.hexToRgba(T.weatherColor, 0.16 + p.s * 0.18);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 4, p.y + 14); ctx.stroke();
      } else if (type === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(this.time * 1.2 + p.p);
        ctx.fillStyle = 'rgba(140,220,170,' + (0.16 + p.s * 0.24) + ')';
        ctx.beginPath(); ctx.ellipse(0, 0, 4 + p.s * 3, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (type === 'petal') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(this.time * 1.6 + p.p);
        ctx.fillStyle = 'rgba(255,120,130,' + (0.18 + p.s * 0.3) + ')';
        ctx.beginPath(); ctx.ellipse(0, 0, 3 + p.s * 2, 1.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (type === 'ember') {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 4 + p.p);
        ctx.fillStyle = U.hexToRgba(T.weatherColor, (0.25 + p.s * 0.45) * (0.6 + pulse * 0.4));
        ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.s * 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.15;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4 + p.s * 5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (type === 'dust') {
        ctx.fillStyle = 'rgba(210,200,170,' + (0.12 + p.s * 0.18) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, 0.8 + p.s * 1.4, 0, Math.PI * 2); ctx.fill();
      } else if (type === 'ash') {
        ctx.fillStyle = 'rgba(200,180,230,' + (0.12 + p.s * 0.22) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, 0.6 + p.s * 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  };

  Background.prototype.drawForeground = function (ctx, w, h, cam, scale) {
    const T = this.theme;
    const horizon = (SQ.GROUND_Y - cam.y) * scale;
    ctx.save();
    const grad = ctx.createLinearGradient(0, h * 0.8, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.8, w, h * 0.2);

    const clusters = [
      { x: -20 + Math.sin(cam.x * 0.0011) * 10, s: 1.15 },
      { x: w * 0.18 + Math.cos(cam.x * 0.0009) * 14, s: 0.8 },
      { x: w * 0.87 + Math.sin(cam.x * 0.0013) * 12, s: 1.0 },
      { x: w + 24, s: 1.2 }
    ];
    for (let ci = 0; ci < clusters.length; ci++) {
      const c = clusters[ci];
      const baseY = h + 4;
      const bladeH = Math.min(h * 0.28, 230) * c.s;
      const n = 7;
      for (let i = 0; i < n; i++) {
        const off = (i - n / 2) * 16 * scale * c.s + (ci % 2 ? 7 : -7);
        const sway = Math.sin(this.time * 1.1 + i * 0.7 + ci) * 5 * scale;
        const bh = bladeH * (0.55 + ((i * 37) % 10) / 22);
        ctx.strokeStyle = 'rgba(2, 6, 8, 0.88)';
        ctx.lineWidth = (3 + (i % 3)) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.x + off, baseY);
        ctx.quadraticCurveTo(c.x + off + sway * 0.6, baseY - bh * 0.55, c.x + off + sway + (i - n / 2) * 5 * scale, baseY - bh);
        ctx.stroke();
        ctx.strokeStyle = U.hexToRgba(T.accent, 0.07);
        ctx.lineWidth = 1.1 * scale;
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(1, 4, 6, 0.9)';
      ctx.beginPath();
      ctx.ellipse(c.x + 18 * scale * c.s, baseY - 8 * scale, 42 * scale * c.s, 16 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if ((this.themeKey || this.level.theme) !== 'lava') {
      for (let i = 0; i < 3; i++) {
        const fx = ((this.time * (5 + i * 2) + i * w * 0.37) % (w + 400)) - 200;
        const fy = horizon + 20 * scale + i * 12 * scale;
        const fg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 140 * scale);
        fg.addColorStop(0, U.hexToRgba(T.accent, 0.025));
        fg.addColorStop(1, U.hexToRgba(T.accent, 0));
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 140 * scale, 18 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  SQ.Background = Background;
  SQ.BG_THEMES = THEMES;
})();
