/* ═══════════════════════════════════════════════════════════
   fx.js — 5×5 逐帧特效引擎（自动去网格/羽化防方框/帧间平滑插值）/ 残影 / 震屏 / 飘字
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;

  const HERO_VFX_IDS = { chixiao: true, qinglan: true, xuantie: true, bailu: true };
  const BOSS_HD_VFX_IDS = {
    bossLava: true, bossFrost: true, bossVoid: true,
    bossChilian: true, bossGuixu: true, bossLinyu: true,
    bossTaixu: true, bossZhuoyuan: true, bossZhongyan: true
  };
  const ROW9_TO_ROW5 = [0, 0, 0, 1, 2, 3, 4, 4, 4];
  const VFX_SHEET_IDS = [
    'chixiao', 'qinglan', 'xuantie', 'bailu', 'hit', 'boss',
    'bossLava', 'bossFrost', 'bossVoid',
    'bossChilian', 'bossGuixu', 'bossLinyu', 'bossTaixu', 'bossZhuoyuan', 'bossZhongyan',
    'eliteMelee', 'eliteRanged', 'mobMelee', 'mobMagic'
  ];

  const FX = {
    texts: [],
    ghosts: [],
    customs: [],
    flashes: [],
    spriteFxs: [],
    vfxMap: {},
    vfxHdMap: {},
    _vfxInited: false,
    shake: 0,
    shakeT: 0,
    _shakeOut: { x: 0, y: 0 },
    flashColor: '255,255,255',
    flashAlpha: 0,

    initVfx() {
      if (this._vfxInited) return;
      this._vfxInited = true;
      const inline = window.SQ_INLINE_VFX || {};
      const loadFirst = (srcs, idx, onLoaded) => {
        if (idx >= srcs.length) return;
        const im = new Image();
        im.onload = () => onLoaded(im);
        im.onerror = () => loadFirst(srcs, idx + 1, onLoaded);
        im.src = srcs[idx];
      };
      VFX_SHEET_IDS.forEach(id => {
        const load5 = () => {
          const key = id + '_anim5';
          const srcs = inline[key]
            ? [inline[key]]
            : [`vfx/${key}.webp`, `vfx/${key}.png`, `vfx/${key}.jpg`];
          loadFirst(srcs, 0, (im) => {
            if (!this.vfxMap[id] || this.vfxMap[id]._grid !== 9) {
              this.vfxMap[id] = this._prepVfxSheet(im, 5);
            }
          });
        };
        if (HERO_VFX_IDS[id]) {
          if (inline[id + '_hd0'] || inline[id + '_hd1'] || inline[id + '_hd2']) for (let part = 0; part < 3; part++) {
            const kHd = `${id}_hd${part}`;
            const srcsHd = inline[kHd] ? [inline[kHd]] : [`vfx/${kHd}.webp`, `vfx/${kHd}.png`, `vfx/${kHd}.jpg`];
            loadFirst(srcsHd, 0, (im) => {
              if (!this.vfxHdMap[id]) this.vfxHdMap[id] = [null, null, null];
              this.vfxHdMap[id][part] = this._prepVfxSheet(im, 3);
            });
          }
          const key9 = id + '_anim9';
          const srcs9 = inline[key9]
            ? [inline[key9]]
            : [`vfx/${key9}.webp`, `vfx/${key9}.png`, `vfx/${key9}.jpg`];
          const try9 = (idx) => {
            if (idx >= srcs9.length) { load5(); return; }
            const im = new Image();
            im.onload = () => { this.vfxMap[id] = this._prepVfxSheet(im, 9); };
            im.onerror = () => try9(idx + 1);
            im.src = srcs9[idx];
          };
          try9(0);
        } else if (BOSS_HD_VFX_IDS[id] && (id === 'bossLava' || id === 'bossFrost' || id === 'bossVoid' || id === 'bossChilian' || id === 'bossGuixu' || id === 'bossLinyu' || id === 'bossTaixu' || id === 'bossZhuoyuan' || id === 'bossZhongyan' || inline[id + '_hd0'] || inline[id + '_hd1'] || inline[id + '_hd2'])) {
          for (let part = 0; part < 3; part++) {
            const kHd = `${id}_hd${part}`;
            const srcsHd = inline[kHd] ? [inline[kHd]] : [`vfx/${kHd}.webp`, `vfx/${kHd}.png`, `vfx/${kHd}.jpg`];
            loadFirst(srcsHd, 0, (im) => {
              if (!this.vfxHdMap[id]) this.vfxHdMap[id] = [null, null, null];
              this.vfxHdMap[id][part] = this._prepVfxSheet(im, 3);
            });
          }
          load5();
        } else {
          load5();
        }
      });
    },

    /* 贴图智能预处理：
       1) 自动识别并压黑深灰底噪（hit_anim5 / boss_anim5 等）
       2) 自动清除 5×5 格子边缘细网格线（qinglan_anim5）
       3) 对每个格子外圈做平滑柔边羽化，彻底消除贴图触边产生的方框硬切（chixiao / xuantie）
       4) 轻微提亮中亮部色彩饱和度，使技能光效在亮暗背景上都更通透醒目 */
    _prepVfxSheet(im, grid) {
      grid = grid || 5;
      try {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const c = document.createElement('canvas');
        c.width = iw; c.height = ih;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(im, 0, 0);
        const imgData = ctx.getImageData(0, 0, iw, ih);
        const d = imgData.data;

        // 采样四角与边缘中点估算底色亮度
        const samplePts = [
          [2, 2], [iw - 3, 2], [2, ih - 3], [iw - 3, ih - 3],
          [Math.floor(iw * 0.2) + 4, 4], [Math.floor(iw * 0.8) - 4, ih - 5]
        ];
        let base = 0;
        for (const [sx, sy] of samplePts) {
          const idx = (sy * iw + sx) * 4;
          const v = Math.max(d[idx], d[idx + 1], d[idx + 2]);
          if (v < 95 && v > base) base = v;
        }
        const cut = base > 8 ? (base + 12) : 6;
        const invRange = 1 / Math.max(1, 255 - cut);
        // 预计算 256 级亮度增益查找表 + 列羽化权重，避免百万次 Math.pow 开销
        const gainLut = new Float32Array(256);
        for (let m = cut + 1; m < 256; m++) {
          gainLut[m] = (Math.pow((m - cut) * invRange, 0.88) * 255) / m;
        }

        const cw = iw / grid, ch = ih / grid;
        const trimX = Math.max(2, cw * 0.032);
        const trimY = Math.max(2, ch * 0.032);
        const featherX = cw * 0.11;
        const featherY = ch * 0.11;
        const vxArr = new Float32Array(iw);
        for (let x = 0; x < iw; x++) {
          const lx = x - Math.floor(x / cw) * cw;
          const dxEdge = Math.min(lx, cw - 1 - lx);
          if (dxEdge < trimX) vxArr[x] = 0;
          else if (dxEdge < trimX + featherX) {
            const t = (dxEdge - trimX) / featherX;
            vxArr[x] = t * t * (3 - 2 * t);
          } else vxArr[x] = 1;
        }

        for (let y = 0; y < ih; y++) {
          const ly = y - Math.floor(y / ch) * ch;
          const dyEdge = Math.min(ly, ch - 1 - ly);
          let vy = 1;
          if (dyEdge < trimY) vy = 0;
          else if (dyEdge < trimY + featherY) {
            const t = (dyEdge - trimY) / featherY;
            vy = t * t * (3 - 2 * t);
          }
          const rowOff = y * iw;
          if (vy === 0) {
            for (let x = 0; x < iw; x++) {
              const idx = (rowOff + x) << 2;
              d[idx] = d[idx + 1] = d[idx + 2] = 0;
            }
            continue;
          }
          for (let x = 0; x < iw; x++) {
            const idx = (rowOff + x) << 2;
            const mask = vxArr[x] * vy;
            if (mask <= 0.001) {
              d[idx] = d[idx + 1] = d[idx + 2] = 0;
              continue;
            }
            const r = d[idx], g = d[idx + 1], b = d[idx + 2];
            const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
            if (mx <= cut) {
              d[idx] = d[idx + 1] = d[idx + 2] = 0;
              continue;
            }
            const gain = gainLut[mx] * mask;
            const nr = (r * gain + 0.5) | 0;
            const ng = (g * gain + 0.5) | 0;
            const nb = (b * gain + 0.5) | 0;
            d[idx] = nr > 255 ? 255 : nr;
            d[idx + 1] = ng > 255 ? 255 : ng;
            d[idx + 2] = nb > 255 ? 255 : nb;
          }
        }
        ctx.putImageData(imgData, 0, 0);
        c._grid = grid;
        return c;
      } catch (e) { im._grid = grid; return im; }
    },

    /* 播放 5×5 逐帧技能/普攻特效：row 0~4 对应 5 行，每行 5 帧，黑底自动叠加透明 */
    spriteFx(sheet, row, x, y, o) {
      if (!this._vfxInited) this.initVfx();
      o = o || {};
      if (this.spriteFxs.length > 80) this.spriteFxs.shift();
      this.spriteFxs.push({
        sheet,
        row: Math.max(0, Math.min(8, row | 0)),
        x, y,
        dir: o.dir || 1,
        size: o.size || 150,
        rot: o.rot || 0,
        life: o.life || 0.28,
        max: o.life || 0.28,
        alpha: o.alpha == null ? 0.98 : o.alpha,
        vx: o.vx || 0,
        vy: o.vy || 0,
        anchorY: o.anchorY == null ? 0.5 : o.anchorY
      });
    },

    reset() {
      this.texts.length = 0;
      this.ghosts.length = 0;
      this.customs.length = 0;
      this.flashes.length = 0;
      this.spriteFxs.length = 0;
      this.shake = 0;
      this.flashAlpha = 0;
    },

    addShake(n) { this.shake = Math.min(34, Math.max(this.shake, n)); },

    flash(color, alpha, dur) {
      if (typeof color === 'string' && color.trim().charAt(0) === '#') return;
      this.flashes.push({ color: color || '255,255,255', alpha: alpha || 0.4, life: dur || 0.25, max: dur || 0.25 });
    },

    /* 旧程序化粒子/光环/刀光已移除，保留空壳方法兼容现有调用点 */
    particle() {},
    burst() {},
    sparks() {},
    ring() {},
    slash() {},
    dust() {},

    hitSpark(x, y, color, big, dir) {
      this.spriteFx('hit', big ? 1 : 0, x, y, { dir: dir || 1, size: big ? 168 : 104, life: big ? 0.30 : 0.22 });
      if (big) {
        this.flash('255,220,180', 0.1, 0.08);
      }
    },

    text(x, y, str, o) {
      o = o || {};
      if (this.texts.length >= 60) this.texts.shift();
      this.texts.push({
        x, y,
        str: String(str),
        color: o.color || '#fff1cf',
        size: o.size || 18,
        life: o.life || 0.75, max: o.life || 0.75,
        vy: o.vy == null ? -68 : o.vy,
        crit: !!o.crit,
        stroke: o.stroke || 'rgba(0,0,0,0.65)',
        drift: o.drift == null ? 0 : o.drift
      });
    },

    ghost(snapshot, o) {
      o = o || {};
      this.ghosts.push(Object.assign({}, snapshot, {
        life: o.life || 0.28, max: o.life || 0.28,
        alpha: o.alpha == null ? 0.5 : o.alpha,
        tint: o.tint || null
      }));
    },

    custom(draw, life) {
      this.customs.push({ draw, life: life || 0.5, max: life || 0.5 });
    },

    /* ── 更新 ── */
    update(dt) {
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        t.y += t.vy * dt;
        t.vy += 120 * dt;
        if (t.life <= 0) this.texts.splice(i, 1);
      }
      for (let i = this.ghosts.length - 1; i >= 0; i--) {
        const g = this.ghosts[i];
        g.life -= dt;
        if (g.life <= 0) this.ghosts.splice(i, 1);
      }
      for (let i = this.customs.length - 1; i >= 0; i--) {
        const c = this.customs[i];
        c.life -= dt;
        if (c.life <= 0) this.customs.splice(i, 1);
      }
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const f = this.flashes[i];
        f.life -= dt;
        if (f.life <= 0) this.flashes.splice(i, 1);
      }
      for (let i = this.spriteFxs.length - 1; i >= 0; i--) {
        const sf = this.spriteFxs[i];
        sf.life -= dt;
        sf.x += sf.vx * dt;
        sf.y += sf.vy * dt;
        if (sf.life <= 0) this.spriteFxs.splice(i, 1);
      }
      this.shake = Math.max(0, this.shake - dt * 60);
    },

    shakeOffset() {
      const out = this._shakeOut;
      const s = this.shake;
      if (s <= 0) { out.x = 0; out.y = 0; return out; }
      out.x = (Math.random() - 0.5) * s * 2;
      out.y = (Math.random() - 0.5) * s * 1.4;
      return out;
    },

    /* ── 绘制（世界坐标） ── */
    drawWorld(ctx) {
      // 残影
      if (this.ghosts.length && SQ.Rig) {
        for (const g of this.ghosts) {
          const a = Math.max(0, g.life / g.max) * g.alpha;
          SQ.Rig.drawGhost(ctx, g, a);
        }
      }
      // 自定义（Boss 激光预警/地面法阵等机制提示）
      for (const c of this.customs) {
        ctx.save();
        c.draw(ctx, Math.max(0, c.life / c.max));
        ctx.restore();
      }

      // 5×5 / 9×9 逐帧技能/普攻特效贴图：高质量抗锯齿 + 帧间平滑混合 + 爆发弹性缩放
      if (this.spriteFxs.length) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.globalCompositeOperation = 'lighter';
        for (const sf of this.spriteFxs) {
          const hdArr = this.vfxHdMap[sf.sheet];
          const hdPart = Math.min(2, Math.floor(sf.row / 3));
          const hdIm = hdArr && hdArr[hdPart];
          const im = hdIm || this.vfxMap[sf.sheet] || (sf.sheet && (sf.sheet.indexOf('boss') === 0 || sf.sheet.indexOf('elite') === 0) ? this.vfxMap.boss : null);
          if (!im) continue;
          const grid = im._grid || 5;
          const iw = im.naturalWidth || im.width;
          const ih = im.naturalHeight || im.height;
          const cw = iw / grid, ch = ih / grid;
          const padX = cw * 0.03, padY = ch * 0.03;
          const rowIdx = hdIm ? (sf.row % 3) : (grid === 9 ? Math.min(8, sf.row) : (ROW9_TO_ROW5[sf.row] != null ? ROW9_TO_ROW5[sf.row] : Math.min(4, sf.row)));
          const p = U.clamp(1 - sf.life / sf.max, 0, 0.999);
          const f = p * (grid - 1);
          const col0 = Math.floor(f);
          const col1 = Math.min(grid - 1, col0 + 1);
          const blend = f - col0;

          // 柔和淡入淡出 + 爆发张力缩放
          const fadeIn = p < 0.08 ? (p / 0.08) : 1;
          const fadeOut = p > 0.78 ? ((1 - p) / 0.22) : 1;
          const baseAlpha = sf.alpha * fadeIn * fadeOut;
          if (baseAlpha <= 0.01) continue;

          const punch = 0.86 + 0.18 * U.easeOutCubic(Math.min(1, p * 2.2)) + p * 0.08;
          const sz = sf.size * punch;

          ctx.save();
          ctx.translate(sf.x, sf.y);
          ctx.scale(sf.dir || 1, 1);
          if (sf.rot) ctx.rotate(sf.rot);

          // 主帧
          const a0 = baseAlpha * (col0 === col1 ? 1 : (1 - blend * 0.82));
          if (a0 > 0.01) {
            ctx.globalAlpha = a0;
            ctx.drawImage(
              im,
              col0 * cw + padX, rowIdx * ch + padY, cw - padX * 2, ch - padY * 2,
              -sz * 0.5, -sz * sf.anchorY, sz, sz
            );
          }
          // 过渡下一帧（帧间柔化，消除 5 帧跳变卡顿感）
          if (col1 !== col0 && blend > 0.05) {
            ctx.globalAlpha = baseAlpha * blend * 0.92;
            ctx.drawImage(
              im,
              col1 * cw + padX, rowIdx * ch + padY, cw - padX * 2, ch - padY * 2,
              -sz * 0.5, -sz * sf.anchorY, sz, sz
            );
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // 飘字
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const t of this.texts) {
        const lifeT = t.life / t.max;
        const pop = t.crit ? U.easeOutBack(Math.min(1, (1 - lifeT) * 6)) : 1;
        const a = Math.min(1, lifeT * 2.2);
        const size = t.size * (t.crit ? (0.6 + pop * 0.4) : 1);
        ctx.font = (t.crit ? '700 ' : '600 ') + size + 'px "Songti SC","STSong","Noto Serif SC",serif';
        ctx.lineWidth = Math.max(2, size * 0.16);
        ctx.strokeStyle = t.stroke;
        ctx.strokeText(t.str, t.x, t.y);
        ctx.fillStyle = U.hexToRgba(t.color, a);
        ctx.fillText(t.str, t.x, t.y);
        if (t.crit) {
          ctx.font = '600 ' + (size * 0.36) + 'px "PingFang SC",sans-serif';
          ctx.fillStyle = U.hexToRgba(t.color, a * 0.7);
          ctx.fillText('暴击', t.x, t.y - size * 0.85);
        }
      }
      ctx.restore();
    },

    drawOverlay(ctx, w, h) {
      if (this.flashes.length) {
        ctx.save();
        for (const f of this.flashes) {
          const a = (f.life / f.max) * f.alpha;
          ctx.fillStyle = 'rgba(' + f.color + ',' + Math.max(0, a) + ')';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
    }
  };

  SQ.FX = FX;
})();
