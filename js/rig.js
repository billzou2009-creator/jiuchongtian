/* ═══════════════════════════════════════════════════════════
   rig.js — 战斗角色 5×5 精灵自动抠图、动态骨骼变形与残影绘制
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;

  const STYLES = {
    chixiao:   { color: '#ff6a3d', accent: '#ffd08a', trim: '#ff9a5a', outfit: 'monk' },
    qinglan:   { color: '#5fe3cf', accent: '#d8fff8', trim: '#8ef4e2', outfit: 'robe' },
    xuantie:   { color: '#e0b05c', accent: '#ffe6ac', trim: '#c9a26a', outfit: 'armor' },
    bailu:     { color: '#b78cf5', accent: '#f0e4ff', trim: '#9a6ee0', outfit: 'assassin' },

    thug:      { color: '#a8b0ab', accent: '#d9e0da', trim: '#8a958f', outfit: 'thug' },
    blade:     { color: '#e2604c', accent: '#ffc0aa', trim: '#c94836', outfit: 'blade' },
    archer:    { color: '#83c98c', accent: '#d6ffd9', trim: '#5da467', outfit: 'archer' },
    shield:    { color: '#8fa9c4', accent: '#e6f2ff', trim: '#6f8aa6', outfit: 'shield' },
    bomber:    { color: '#e9a33e', accent: '#ffe1a0', trim: '#c9862c', outfit: 'bomber' },
    flyer:     { color: '#b98cf0', accent: '#eadcff', trim: '#8f6ac0', outfit: 'flyer', fly: true },
    mage:      { color: '#8f7ce8', accent: '#d8d0ff', trim: '#6f5cc0', outfit: 'mage' },
    assassin:  { color: '#d94f6e', accent: '#ffc3d2', trim: '#a83950', outfit: 'assassin' },
    spear:     { color: '#c8a86b', accent: '#fff0c2', trim: '#a88240', outfit: 'blade' },
    hammer:    { color: '#9c7858', accent: '#ffdcb0', trim: '#d98a4a', outfit: 'armor' },
    monk:      { color: '#d69c4a', accent: '#ffe6a8', trim: '#b87628', outfit: 'monk' },
    flame:     { color: '#e66435', accent: '#ffc88a', trim: '#ff5228', outfit: 'archer' },
    frost:     { color: '#6ec4e8', accent: '#e0f8ff', trim: '#4ea8d4', outfit: 'mage' },
    reaper:    { color: '#8c5ad6', accent: '#ead8ff', trim: '#b878ff', outfit: 'assassin' },

    bossLava:     { color: '#5e2a18', accent: '#ffd08a', trim: '#ff7a33', outfit: 'lava',  boss: true },
    bossFrost:    { color: '#7fc4e0', accent: '#eaffff', trim: '#8fdcff', outfit: 'frost', boss: true },
    bossVoid:     { color: '#6a4a9c', accent: '#f4e6ff', trim: '#c9a6ff', outfit: 'void',  boss: true },
    bossChilian:  { color: '#7a2012', accent: '#ffd584', trim: '#ff5e2b', outfit: 'lava',  boss: true, fallback: 'bossLava' },
    bossGuixu:    { color: '#1b5d6e', accent: '#b8fff8', trim: '#48e6dc', outfit: 'void',  boss: true, fallback: 'bossVoid' },
    bossLinyu:    { color: '#3b6491', accent: '#d8f4ff', trim: '#7cc8ff', outfit: 'frost', boss: true, fallback: 'bossFrost' },
    bossTaixu:    { color: '#4d367a', accent: '#fff0b8', trim: '#f2c86b', outfit: 'void',  boss: true, fallback: 'bossVoid' },
    bossZhuoyuan: { color: '#3b251c', accent: '#b8f2ff', trim: '#52c8ff', outfit: 'lava',  boss: true, fallback: 'bossLava' },
    bossZhongyan: { color: '#241c30', accent: '#f5edff', trim: '#d8c4ff', outfit: 'void',  boss: true, fallback: 'bossVoid' },
    eliteBlade:    { color: '#c4302b', accent: '#ffd0b8', trim: '#ff5247', outfit: 'blade',    boss: true, fallback: 'blade' },
    eliteArcher:   { color: '#2e9e68', accent: '#c8ffe4', trim: '#52e69c', outfit: 'archer',   boss: true, fallback: 'archer' },
    eliteShield:   { color: '#5c7fa6', accent: '#ffe6b0', trim: '#d9b25c', outfit: 'shield',   boss: true, fallback: 'shield' },
    eliteAssassin: { color: '#b5284c', accent: '#ffc4d6', trim: '#ff4270', outfit: 'assassin', boss: true, fallback: 'assassin' },
    eliteMage:     { color: '#6b48c4', accent: '#e2d4ff', trim: '#a67cff', outfit: 'mage',     boss: true, fallback: 'mage' },
    eliteBomber:   { color: '#d97a26', accent: '#ffe09e', trim: '#ff9633', outfit: 'bomber',   boss: true, fallback: 'bomber' },
    eliteFlyer:    { color: '#8f46c9', accent: '#f0d4ff', trim: '#c46bff', outfit: 'flyer',    boss: true, fly: true, fallback: 'flyer' }
  };

  /* ═══════════════ 9×9 主角 / 5×5 敌首领全身精灵自动抠图与缓存 ═══════════════ */
  const HERO_IDS = { chixiao: true, qinglan: true, xuantie: true, bailu: true };
  const BOSS_HD_IDS = {
    bossLava: true, bossFrost: true, bossVoid: true,
    bossChilian: true, bossGuixu: true, bossLinyu: true,
    bossTaixu: true, bossZhuoyuan: true, bossZhongyan: true
  };
  const SPRITE_IDS = [
    'chixiao', 'qinglan', 'xuantie', 'bailu',
    'thug', 'blade', 'archer', 'shield', 'bomber', 'flyer', 'mage', 'assassin',
    'spear', 'hammer', 'monk', 'flame', 'frost', 'reaper',
    'bossLava', 'bossFrost', 'bossVoid',
    'bossChilian', 'bossGuixu', 'bossLinyu', 'bossTaixu', 'bossZhuoyuan', 'bossZhongyan',
    'eliteBlade', 'eliteArcher', 'eliteShield', 'eliteAssassin', 'eliteMage', 'eliteBomber', 'eliteFlyer'
  ];

  const Sprites = {
    map: {},
    _inited: false,
    init() {
      if (this._inited) return;
      this._inited = true;
      const inline = window.SQ_INLINE_SPRITES || {};
      const loadFirst = (srcs, idx, onLoaded) => {
        if (idx >= srcs.length) return;
        const im = new Image();
        im.onload = () => onLoaded(im);
        im.onerror = () => loadFirst(srcs, idx + 1, onLoaded);
        im.src = srcs[idx];
      };
      const parseGrid = (entry, im, grid, rows) => {
        const iw = im.naturalWidth || im.width;
        const ih = im.naturalHeight || im.height;
        const cw = iw / grid, ch = ih / grid;
        const seqs = {};
        rows.forEach(row => { seqs[row] = []; });
        for (let r = 0; r < grid; r++) {
          for (let c = 0; c < grid; c++) {
            const f = this._cutoutRect(im, c * cw, r * ch, cw, ch);
            f.key = rows[r] + c;
            seqs[rows[r]].push(f);
          }
        }
        if (grid === 9) { entry.seqs9 = seqs; entry.has9 = true; }
        else { entry.seqs = seqs; entry.has5 = true; }
        const f0 = seqs.idle[0];
        if (f0 && (grid === 9 || (!entry.has9 && !entry.hasHd))) {
          entry.canvas = f0.canvas;
          entry.flash = f0.flash;
          entry.w = f0.w;
          entry.h = f0.h;
          entry.ready = true;
        }
      };
      SPRITE_IDS.forEach(id => {
        const entry = { ready: false, has5: false, has9: false, hasHd: false, canvas: null, flash: null, w: 0, h: 0, seqs: null, seqs9: null, seqsHd: null };
        this.map[id] = entry;

        const load5 = () => {
          const anim5Key = `${id}_anim5`;
          const anim5Srcs = inline[anim5Key]
            ? [inline[anim5Key]]
            : [`sprites/${id}_anim5.webp`, `sprites/${id}_anim5.png`, `sprites/${id}_anim5.jpg`];
          loadFirst(anim5Srcs, 0, (im) => {
            try { parseGrid(entry, im, 5, ['idle', 'run', 'attack', 'air', 'ult']); } catch (err) {}
          });
        };

        if (HERO_IDS[id]) {
          const anim9Key = `${id}_anim9`;
          const anim9Srcs = inline[anim9Key]
            ? [inline[anim9Key]]
            : [`sprites/${id}_anim9.webp`, `sprites/${id}_anim9.png`, `sprites/${id}_anim9.jpg`];
          const try9 = (idx) => {
            if (idx >= anim9Srcs.length) { load5(); return; }
            const im = new Image();
            im.onload = () => {
              try { parseGrid(entry, im, 9, ['idle', 'run', 'atk0', 'atk1', 'atk2', 'air', 'dash', 'cast', 'ult']); } catch (err) { load5(); }
            };
            im.onerror = () => try9(idx + 1);
            im.src = anim9Srcs[idx];
          };
          // 优先加载 3 张 3×3 高清分表（单帧 341px），同时兼容 anim9 / anim5
          const hdGroups = [
            { suffix: '_hd0', rows: ['idle', 'run', 'air'] },
            { suffix: '_hd1', rows: ['atk0', 'atk1', 'atk2'] },
            { suffix: '_hd2', rows: ['dash', 'cast', 'ult'] }
          ];
          let hdLoadedCount = 0;
          if (inline[id + '_hd0'] || inline[id + '_hd1'] || inline[id + '_hd2']) hdGroups.forEach(grp => {
            const k = id + grp.suffix;
            const srcs = inline[k] ? [inline[k]] : [`sprites/${k}.webp`, `sprites/${k}.png`, `sprites/${k}.jpg`];
            loadFirst(srcs, 0, (im) => {
              try {
                const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
                const cw = iw / 3, ch = ih / 3;
                entry.seqsHd = entry.seqsHd || {};
                grp.rows.forEach((rowName, r) => {
                  entry.seqsHd[rowName] = [];
                  for (let c = 0; c < 3; c++) {
                    const f = this._cutoutRect(im, c * cw, r * ch, cw, ch);
                    f.key = rowName + c;
                    entry.seqsHd[rowName].push(f);
                  }
                });
                hdLoadedCount++;
                entry.hasHd = true;
                if (grp.rows[0] === 'idle' && entry.seqsHd.idle[0]) {
                  const f0 = entry.seqsHd.idle[0];
                  entry.canvas = f0.canvas; entry.flash = f0.flash; entry.w = f0.w; entry.h = f0.h; entry.ready = true;
                }
              } catch (err) {}
            });
          });
          try9(0);
        } else if (BOSS_HD_IDS[id] && (id === 'bossLava' || id === 'bossFrost' || id === 'bossVoid' || id === 'bossChilian' || id === 'bossGuixu' || id === 'bossLinyu' || id === 'bossTaixu' || id === 'bossZhuoyuan' || id === 'bossZhongyan' || inline[id + '_hd0'] || inline[id + '_hd1'] || inline[id + '_hd2'])) {
          // 9 大守关 Boss 优先加载 3 张 3×3 高清分表，未就绪时自动回退 5×5
          const hdGroups = [
            { suffix: '_hd0', rows: ['idle', 'run', 'air'] },
            { suffix: '_hd1', rows: ['atk0', 'atk1', 'atk2'] },
            { suffix: '_hd2', rows: ['dash', 'cast', 'ult'] }
          ];
          hdGroups.forEach(grp => {
            const k = id + grp.suffix;
            const srcs = inline[k] ? [inline[k]] : [`sprites/${k}.webp`, `sprites/${k}.png`, `sprites/${k}.jpg`];
            loadFirst(srcs, 0, (im) => {
              try {
                const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
                const cw = iw / 3, ch = ih / 3;
                entry.seqsHd = entry.seqsHd || {};
                grp.rows.forEach((rowName, r) => {
                  entry.seqsHd[rowName] = [];
                  for (let c = 0; c < 3; c++) {
                    const f = this._cutoutRect(im, c * cw, r * ch, cw, ch);
                    f.key = rowName + c;
                    entry.seqsHd[rowName].push(f);
                  }
                });
                entry.hasHd = true;
                if (grp.rows[0] === 'idle' && entry.seqsHd.idle[0]) {
                  const f0 = entry.seqsHd.idle[0];
                  entry.canvas = f0.canvas; entry.flash = f0.flash; entry.w = f0.w; entry.h = f0.h; entry.ready = true;
                }
              } catch (err) {}
            });
          });
          load5();
        } else {
          load5();
        }
      });
    },
    _cutoutRect(im, sx, sy, sw, sh) {
      const maxH = 512;
      const sc = sh > maxH ? (maxH / sh) : 1;
      const w = Math.max(1, Math.round(sw * sc));
      const h = Math.max(1, Math.round(sh * sc));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // 采样外圈 16 个边界点判断是否白底（避免动作触碰两角时漏抠整帧）
      const sampleIdxs = [];
      for (let i = 0; i < 4; i++) {
        const px = Math.min(w - 1, Math.round((i / 3) * (w - 1)));
        const py = Math.min(h - 1, Math.round((i / 3) * (h - 1)));
        sampleIdxs.push(px, (h - 1) * w + px, py * w, py * w + (w - 1));
      }
      let whiteBorderHits = 0;
      for (const si of sampleIdxs) {
        const p = si * 4;
        if (d[p + 3] > 200) {
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
          if ((r + g + b) > 645 && (mx - mn) < 42) whiteBorderHits++;
        }
      }

      if (whiteBorderHits >= 4) {
        const total = w * h;
        const visited = new Uint8Array(total);
        const q = new Int32Array(total);
        let head = 0, tail = 0;

        // 1) 外围白底洪泛抠除（放宽阈值吃掉 JPEG/WebP 浅灰与浅粉/浅青压缩白晕）
        const isOuterBg = (p) => {
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
          const lum = (r + g + b) / 3;
          const sat = mx - mn;
          return (lum > 206 && sat < 44) || mn > 212;
        };
        const push = (idx) => {
          if (visited[idx]) return;
          if (isOuterBg(idx * 4)) {
            visited[idx] = 1;
            q[tail++] = idx;
          }
        };
        for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
        for (let y = 0; y < h; y++) { push(y * w); push(y * w + (w - 1)); }
        while (head < tail) {
          const cur = q[head++];
          const cx = cur % w, cy = (cur - cx) / w;
          d[cur * 4 + 3] = 0;
          if (cx > 0) push(cur - 1);
          if (cx < w - 1) push(cur + 1);
          if (cy > 0) push(cur - w);
          if (cy < h - 1) push(cur + w);
        }

        // 2) 内部封闭白洞深度抠除（腿间/腋下/臂弯/飘带/武器围合处的残留白块与浅灰狭缝）
        // 通过“是否被深色墨线包围”精准区分背景白洞与角色自身浅色衣物/银发
        const isHolePix = (p) => {
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
          const lum = (r + g + b) / 3;
          const sat = mx - mn;
          return (lum > 192 && sat < 34) || mn > 204;
        };
        const holeSeen = new Uint8Array(total);
        const comp = new Int32Array(total);
        for (let i = 0; i < total; i++) {
          if (holeSeen[i] || d[i * 4 + 3] === 0) continue;
          const p0 = i * 4;
          if (!isHolePix(p0)) continue;
          let chHead = 0, chTail = 0;
          let borderCnt = 0, darkBorderCnt = 0, sumLum = 0, maxLum = 0;
          holeSeen[i] = 1;
          comp[chTail++] = i;
          while (chHead < chTail) {
            const cur = comp[chHead++];
            const cp = cur * 4;
            const clum = (d[cp] + d[cp + 1] + d[cp + 2]) / 3;
            sumLum += clum;
            if (clum > maxLum) maxLum = clum;
            const cx = cur % w, cy = (cur - cx) / w;
            const nb = [
              cx > 0 ? cur - 1 : -1,
              cx < w - 1 ? cur + 1 : -1,
              cy > 0 ? cur - w : -1,
              cy < h - 1 ? cur + w : -1
            ];
            for (let k = 0; k < 4; k++) {
              const ni = nb[k];
              if (ni < 0 || d[ni * 4 + 3] === 0) continue;
              if (holeSeen[ni]) continue;
              const np = ni * 4;
              if (isHolePix(np)) {
                holeSeen[ni] = 1;
                comp[chTail++] = ni;
              } else {
                borderCnt++;
                const nlum = (d[np] + d[np + 1] + d[np + 2]) / 3;
                if (nlum < 145) darkBorderCnt++;
              }
            }
          }
          const avgLum = sumLum / Math.max(1, chTail);
          const darkRatio = borderCnt > 0 ? (darkBorderCnt / borderCnt) : 0;
          // 命中条件：
          // a) 极亮纯白区域且面积 >= 3（典型封闭白底）
          // b) 较亮中性灰白狭缝（>= 3px）且周围 >= 42% 为深色墨线轮廓（腋下/腿缝/臂弯压缩灰白洞）
          // c) 大片纯白封闭区（>= 10px 且均亮 > 224）
          const shouldClear =
            (chTail >= 3 && maxLum > 232 && darkRatio >= 0.35) ||
            (chTail >= 3 && avgLum > 200 && darkRatio >= 0.42) ||
            (chTail >= 10 && avgLum > 224);
          if (shouldClear) {
            for (let k = 0; k < chTail; k++) d[comp[k] * 4 + 3] = 0;
          }
        }

        // 3) 8 邻域辅助检查
        const hasTrans8 = (idx, x, y, thresh) => {
          for (let dy = -1; dy <= 1; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            const row = ny * w;
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              if (d[(row + nx) * 4 + 3] <= thresh) return true;
            }
          }
          return false;
        };

        // 4) 第一圈硬蚀边：清除贴着透明边界的所有浅灰/浅白/浅色白晕像素
        const eatList = [];
        for (let y = 0; y < h; y++) {
          const row = y * w;
          for (let x = 0; x < w; x++) {
            const idx = row + x;
            const p = idx * 4;
            if (d[p + 3] === 0) continue;
            if (!hasTrans8(idx, x, y, 0)) continue;
            const r = d[p], g = d[p + 1], b = d[p + 2];
            const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
            const lum = (r + g + b) / 3;
            const sat = mx - mn;
            if ((lum > 172 && sat < 58) || mn > 192) {
              eatList.push(idx);
            }
          }
        }
        for (let i = 0; i < eatList.length; i++) d[eatList[i] * 4 + 3] = 0;

        // 5) 第二圈与第三圈渐进柔边 + 白底反混合去污染（将残留白晕压暗还原为锐利墨线边缘）
        for (let pass = 0; pass < 2; pass++) {
          const alphaThresh = pass === 0 ? 16 : 190;
          const lumCut = pass === 0 ? 128 : 168;
          const updates = [];
          for (let y = 0; y < h; y++) {
            const row = y * w;
            for (let x = 0; x < w; x++) {
              const idx = row + x;
              const p = idx * 4;
              const curA = d[p + 3];
              if (curA === 0) continue;
              if (!hasTrans8(idx, x, y, alphaThresh)) continue;
              const r = d[p], g = d[p + 1], b = d[p + 2];
              const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
              const lum = (r + g + b) / 3;
              const sat = mx - mn;
              if ((lum > lumCut && sat < 68) || mn > 182) {
                const keep = Math.max(0, Math.min(1, (224 - lum) / (224 - lumCut)));
                const newA = Math.min(curA, Math.round(keep * keep * 255));
                const darken = pass === 0 ? (0.28 + 0.72 * keep) : (0.58 + 0.42 * keep);
                updates.push(p, newA, Math.round(r * darken), Math.round(g * darken), Math.round(b * darken));
              }
            }
          }
          for (let i = 0; i < updates.length; i += 5) {
            const p = updates[i];
            d[p + 3] = updates[i + 1];
            d[p] = updates[i + 2];
            d[p + 1] = updates[i + 3];
            d[p + 2] = updates[i + 4];
          }
        }

        ctx.putImageData(imgData, 0, 0);
      }

      // 自动扫描实体像素最底边与下盘水平重心，用于脚底贴地与防左右微晃
      let minY = h, maxY = -1;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let rowHits = 0;
        for (let x = 0; x < w; x++) {
          if (d[(row + x) * 4 + 3] > 60) rowHits++;
        }
        if (rowHits >= 3) {
          if (y < minY) minY = y;
          maxY = y;
        }
      }
      let footPad = 0, footCx = 0;
      if (maxY >= 0 && maxY >= minY) {
        footPad = U.clamp((h - 1 - maxY) / h, 0, 0.22);
        const footTop = Math.max(minY, Math.floor(maxY - (maxY - minY) * 0.28));
        let sumX = 0, cntX = 0;
        for (let y = footTop; y <= maxY; y++) {
          const row = y * w;
          for (let x = 0; x < w; x++) {
            if (d[(row + x) * 4 + 3] > 60) { sumX += x; cntX++; }
          }
        }
        if (cntX > 0) {
          footCx = U.clamp((sumX / cntX) / w - 0.5, -0.12, 0.12);
        }
      }

      const fl = document.createElement('canvas');
      fl.width = w; fl.height = h;
      const fctx = fl.getContext('2d');
      fctx.drawImage(c, 0, 0);
      fctx.globalCompositeOperation = 'source-in';
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, w, h);

      return { canvas: c, flash: fl, w, h, footPad, footCx };
    },
    pickFrame(entry, anim, t, p, combo, skill, vx) {
      if (entry.hasHd && entry.seqsHd) {
        const s = entry.seqsHd;
        const idle = s.idle || [];
        const pick = (arr, idx, fb) => {
          if (!arr || !arr.length) return fb || idle[0] || entry;
          return arr[Math.max(0, Math.min(arr.length - 1, idx))];
        };
        if (anim === 'run') {
          const spd = Math.min(1.3, Math.abs(vx || 0) / 260);
          return pick(s.run, Math.floor(t * (7 + spd * 4)) % 3);
        }
        if (anim === 'dash') return pick(s.dash, Math.floor(U.clamp(p, 0, 0.999) * 3), pick(s.run, 1));
        if (anim === 'jump') return pick(s.air, Math.min(1, Math.floor(t * 7)), pick(idle, 0));
        if (anim === 'fall') return pick(s.air, 2, pick(idle, 0));
        if (anim === 'hover') return pick(s.air, 1, pick(idle, 0));
        if (anim === 'attack') {
          const row = s['atk' + ((combo || 0) % 3)] || s.atk0;
          return pick(row, Math.floor(U.clamp(p, 0, 0.999) * 3), pick(idle, 0));
        }
        if (anim === 'cast' || anim === 'guard') {
          return pick(s.cast, Math.floor(U.clamp(p, 0, 0.999) * 3), pick(idle, 0));
        }
        if (anim === 'ult') return pick(s.ult, Math.floor(U.clamp(p, 0, 0.999) * 3), pick(idle, 0));
        if (anim === 'hurt') return pick(s.air, 2, pick(idle, 1));
        if (anim === 'dead' || anim === 'guardIdle') return pick(idle, 0);
        return pick(idle, Math.floor(t * 4) % 3);
      }
      if (entry.has9 && entry.seqs9) {
        const s = entry.seqs9;
        const idle = s.idle || [];
        const pick = (arr, idx, fb) => {
          if (!arr || !arr.length) return fb || idle[0] || entry;
          return arr[Math.max(0, Math.min(arr.length - 1, idx))];
        };
        if (anim === 'run') {
          const spd = Math.min(1.3, Math.abs(vx || 0) / 260);
          return pick(s.run, Math.floor(t * (11 + spd * 6)) % 9);
        }
        if (anim === 'dash') return pick(s.dash, Math.floor(U.clamp(p, 0, 0.999) * 9), pick(s.run, 2));
        if (anim === 'jump') return pick(s.air, Math.min(6, Math.floor(t * 14)), pick(idle, 0));
        if (anim === 'fall') return pick(s.air, Math.min(8, 7 + Math.floor(t * 6) % 2), pick(idle, 0));
        if (anim === 'hover') return pick(s.air, 4, pick(idle, 0));
        if (anim === 'attack') {
          const row = s['atk' + ((combo || 0) % 3)] || s.atk0;
          return pick(row, Math.floor(U.clamp(p, 0, 0.999) * 9), pick(idle, 0));
        }
        if (anim === 'cast' || anim === 'guard') {
          return pick(s.cast, Math.floor(U.clamp(p, 0, 0.999) * 9), pick(idle, 0));
        }
        if (anim === 'ult') return pick(s.ult, Math.floor(U.clamp(p, 0, 0.999) * 9), pick(idle, 0));
        if (anim === 'hurt') return pick(idle, 1);
        if (anim === 'dead' || anim === 'guardIdle') return pick(idle, 0);
        return pick(idle, Math.floor(t * 8) % 9);
      }
      const s = entry.seqs || {};
      const idle = s.idle || [];
      const pick = (arr, idx, fb) => {
        if (!arr || !arr.length) return fb || idle[0] || entry;
        return arr[Math.max(0, Math.min(arr.length - 1, idx))];
      };
      if (anim === 'run') {
        if (!s.run) return pick(idle, 0);
        const spd = Math.min(1.3, Math.abs(vx || 0) / 260);
        return pick(s.run, Math.floor(t * (8 + spd * 5)) % 5);
      }
      if (anim === 'dash') return pick(s.run, 1, pick(idle, 0));
      if (anim === 'jump') return pick(s.air, Math.min(4, Math.floor(t * 9)), pick(idle, 0));
      if (anim === 'fall') return pick(s.air, 4, pick(idle, 0));
      if (anim === 'hover') return pick(s.air, 2, pick(idle, 0));
      if (anim === 'attack') return pick(s.attack, Math.floor(U.clamp(p, 0, 0.999) * 5), pick(idle, 0));
      if (anim === 'cast' || anim === 'ult') {
        const arr = (skill === 'groundSlam' || skill === 'slam') ? (s.ult || s.air) : (s.ult || s.attack);
        return pick(arr, Math.floor(U.clamp(p, 0, 0.999) * 5), pick(idle, 0));
      }
      if (anim === 'hurt') return pick(s.air, 3, pick(idle, 1));
      if (anim === 'dead' || anim === 'guardIdle' || anim === 'guard') return pick(idle, 0);
      return pick(idle, Math.floor(t * 5) % 5);
    },
    get(id) {
      if (!this._inited) this.init();
      const e = this.map[id];
      if (e && e.ready && e.canvas) return e;
      const fb = STYLES[id] && STYLES[id].fallback;
      if (fb) {
        const fe = this.map[fb];
        if (fe && fe.ready && fe.canvas) return fe;
      }
      return null;
    }
  };
  SQ.Sprites = Sprites;

  const Rig = {
    STYLES,

    styleOf(a) { return STYLES[a.appearance] || a.style || STYLES.thug; },

    pose(a) {
      if (a && a.anim === 'dead') {
        const k = U.easeOutCubic(U.clamp((a.animTime || 0) / 0.75, 0, 1));
        return { rot: -1.48 * k };
      }
      return { rot: 0 };
    },

    /* ═══════════════ 主绘制 ═══════════════ */
    draw(ctx, a, opts) {
      opts = opts || {};
      const st = this.styleOf(a);
      const color = opts.color || a.color || st.color;
      const accent = opts.accent || a.accent || st.accent;
      const scale = a.scale || 1;
      const alpha = (opts.alpha == null ? 1 : opts.alpha) * (a.alpha == null ? 1 : a.alpha);
      if (alpha <= 0.01) return;

      const flash = a.hurtFlash > 0;
      const trim = flash ? '#ffffff' : (st.trim || accent);

      ctx.save();
      ctx.globalAlpha = alpha;

      // 地面投影
      if (!opts.noShadow) {
        const shY = a.shadowY == null ? a.y + 2 : a.shadowY;
        const shW = 33 * scale;
        const hAbove = Math.max(0, shY - a.y);
        const shrink = U.clamp(1 - hAbove / 520, 0.4, 1);
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(a.x, shY, shW * shrink, 5.4 * scale * shrink, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.ellipse(a.x, shY, shW * 1.55 * shrink, 8.4 * scale * shrink, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 角色周身微光
      if (!opts.noGlow && !flash) {
        const gcy = a.y - 52 * scale;
        const gr = (st.boss ? 74 : 48) * scale;
        const gg = ctx.createRadialGradient(a.x, gcy, 4, a.x, gcy, gr);
        gg.addColorStop(0, U.hexToRgba(accent, st.boss ? 0.09 : 0.055));
        gg.addColorStop(1, U.hexToRgba(accent, 0));
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(a.x, gcy, gr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(a.x, a.y);
      ctx.scale((a.facing || 1) * scale, scale);

      const sp = Sprites.get(a.appearance);
      if (sp) {
        this._drawSpriteBody(ctx, a, { st, flash, trim, color, accent }, sp, opts);
      } else {
        // 贴图首帧解码前的极简光影占位
        ctx.fillStyle = U.hexToRgba(color, 0.35);
        ctx.beginPath();
        ctx.ellipse(0, -48, 18, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    },

    /* ── 12 段分层骨骼网格变形绘制 ── */
    _drawWarpedSprite(ctx, src, sp, drawW, drawH, deformFn) {
      const strips = 12;
      const sh = sp.h / strips;
      const dh = drawH / strips;
      for (let i = 0; i < strips; i++) {
        const u = (i + 0.5) / strips;
        const d = deformFn(u);
        const sx = d.sx == null ? 1 : d.sx;
        const sw = drawW * sx;
        const x = -sw * 0.5 + (d.dx || 0);
        const y = -drawH + i * dh + (d.dy || 0);
        ctx.drawImage(src, 0, i * sh, sp.w, sh + 0.5, x, y, sw, dh + 0.75);
      }
    },

    /* ── 5×5 全身精灵动态绘制 ── */
    _drawSpriteBody(ctx, a, c, sp, opts) {
      const st = c.st;
      const t = a.animTime || 0;
      const ph = a.phase || 0;
      const anim = a.anim || 'idle';
      const dur = a.animDur || 0.45;
      const p = dur ? U.clamp(t / dur, 0, 1) : 0;
      const skill = a.currentSkillId || '';
      const frame = Sprites.pickFrame(sp, anim, t, p, (a.comboIndex || 0) % 3, skill, a.vx || 0);
      const realPose = !!(frame.key && frame.key !== 'idle');
      const targetH = (st.boss ? 132 : (st.outfit === 'armor' || st.outfit === 'shield' ? 116 : 110)) * 1.45;
      const drawH = targetH;
      const drawW = drawH * (frame.w / Math.max(1, frame.h));

      let sx = 1, sy = 1, rot = 0, ox = 0, oy = 0;
      let pivotY = 0;
      let flipX = 1;
      let afterimages = 0;
      let afterStepX = -12, afterStepY = 0;
      let deformFn = () => ({ dx: 0, dy: 0, sx: 1 });

      // 落地缓冲压缩
      if ((a.landT || 0) > 0 && (anim === 'idle' || anim === 'run')) {
        const lk = U.clamp(a.landT / 0.2, 0, 1);
        const sq = Math.sin(lk * Math.PI);
        sx *= 1 + sq * 0.18;
        sy *= 1 - sq * 0.16;
      }

      if (anim === 'idle' || anim === 'guardIdle') {
        const b = Math.sin(t * 2.5 + ph);
        const wind = Math.sin(t * 3.8 + ph);
        sx *= 1 - b * 0.022;
        sy *= 1 + b * 0.026;
        deformFn = (u) => {
          const inv = 1 - u;
          return {
            dx: inv * inv * (b * 1.8 + wind * 2.2),
            dy: -inv * b * 1.4,
            sx: 1 + Math.sin(u * Math.PI) * b * 0.032
          };
        };
      } else if (anim === 'hover') {
        const f = Math.sin(t * 3.4 + ph);
        oy = f * 7 - 4;
        rot = 0.06 + Math.cos(t * 2.6 + ph) * 0.04;
        deformFn = (u) => ({
          dx: Math.sin(t * 5 + u * 3.2) * (2.5 + u * 4.5),
          dy: 0,
          sx: 1 + Math.sin(u * Math.PI) * 0.03
        });
      } else if (anim === 'run') {
        const spd = U.clamp(Math.abs(a.vx || 0) / 300, 0.35, 1.25);
        const cyc = t * (12.5 + spd * 3.5);
        const s = Math.sin(cyc);
        const c2 = Math.cos(cyc);
        const bounce = Math.abs(s);
        oy -= bounce * (6.5 * spd);
        rot = 0.14 * spd + s * 0.045;
        sx *= 1 + (1 - bounce) * 0.055;
        sy *= 1 - (1 - bounce) * 0.05 + bounce * 0.045;
        deformFn = (u) => {
          const upper = Math.max(0, 1 - u * 1.55);
          const leg = Math.max(0, (u - 0.56) / 0.44);
          const stride = Math.sin(cyc + (u > 0.78 ? 0.55 : 0)) * leg * 11 * spd;
          const cloakLag = -upper * upper * (6 * spd + c2 * 3.5);
          return {
            dx: upper * 9 * spd + stride + cloakLag,
            dy: leg * Math.max(0, c2) * -3.5,
            sx: 1 + leg * Math.abs(s) * 0.12
          };
        };
      } else if (anim === 'jump') {
        const isDouble = (a.jumps || 0) >= 2;
        if (isDouble && t < 0.42) {
          const fp = U.easeOutCubic(U.clamp(t / 0.4, 0, 1));
          pivotY = -drawH * 0.5;
          rot = fp * Math.PI * 2;
          sx = 0.94; sy = 1.06;
          afterimages = 2; afterStepX = -8; afterStepY = 8;
        } else {
          const stretch = Math.exp(-t * 5) * 0.18;
          sx = 0.9 - stretch * 0.4;
          sy = 1.12 + stretch;
          rot = -0.07;
          deformFn = (u) => {
            const leg = Math.max(0, (u - 0.55) / 0.45);
            return { dx: leg * 8 - (1 - u) * 3, dy: -leg * 6, sx: 1 };
          };
        }
      } else if (anim === 'fall') {
        sx = 1.05; sy = 0.95; rot = 0.08;
        deformFn = (u) => {
          const top = 1 - u;
          return { dx: -top * top * 7, dy: -top * 3, sx: 1 };
        };
      } else if (anim === 'dash') {
        const k = Math.sin(U.clamp(p, 0, 1) * Math.PI * 0.85 + 0.15);
        sx = 1.24 + k * 0.1;
        sy = 0.82;
        rot = 0.24;
        oy = -3;
        afterimages = 3; afterStepX = -20; afterStepY = 0;
        deformFn = (u) => {
          const inv = 1 - u;
          return { dx: inv * 24 - u * 6, dy: 0, sx: 1 + inv * 0.08 };
        };
      } else if (anim === 'guard') {
        sx = 1.1; sy = 0.88; rot = -0.06;
        deformFn = (u) => ({ dx: (1 - u) * -4, dy: u * 2, sx: 1.04 });
      } else if (anim === 'attack') {
        const combo = (a.comboIndex || 0) % 3;
        const windEnd = combo === 2 ? 0.30 : 0.22;
        const hitEnd = combo === 2 ? 0.58 : 0.48;
        const wind = Math.min(1, p / windEnd);
        const hit = p > windEnd ? Math.min(1, (p - windEnd) / (hitEnd - windEnd)) : 0;
        const rec = p > hitEnd ? (p - hitEnd) / (1 - hitEnd) : 0;
        const k = U.easeOutCubic(hit) * (1 - rec * 0.88);
        const w2 = U.easeOutCubic(wind) * (1 - hit);

        if (combo === 0) {
          ox = -w2 * 14 + k * 24;
          rot = -w2 * 0.18 + k * 0.22;
          sx = 1 - w2 * 0.08 + k * 0.18;
          sy = 1 + w2 * 0.06 - k * 0.1;
          if (k > 0.35) { afterimages = 1; afterStepX = -16; }
          deformFn = (u) => {
            const inv = 1 - u;
            const torso = Math.sin(u * Math.PI);
            return { dx: -w2 * inv * 14 + k * (inv * 22 + torso * 10), dy: 0, sx: 1 + k * torso * 0.12 };
          };
        } else if (combo === 1) {
          ox = -w2 * 10 + k * 18;
          oy = -k * 10;
          rot = w2 * 0.14 - k * 0.24;
          sx = 1 + k * 0.14;
          sy = 1 + k * 0.08 - w2 * 0.08;
          const twist = p > windEnd && p < hitEnd ? Math.cos((p - windEnd) / (hitEnd - windEnd) * Math.PI * 0.65) : 1;
          flipX = Math.abs(twist) < 0.25 ? 0.25 : twist;
          if (k > 0.3) { afterimages = 2; afterStepX = -14; afterStepY = 4; }
          deformFn = (u) => {
            const inv = 1 - u;
            return { dx: -w2 * inv * 10 + k * inv * 18, dy: -k * inv * 6, sx: 1 + k * 0.08 };
          };
        } else {
          const leap = Math.sin(U.clamp(p / hitEnd, 0, 1) * Math.PI);
          oy = -leap * 32 + (p > hitEnd ? Math.sin(rec * Math.PI) * 5 : 0);
          ox = -w2 * 12 + k * 32;
          rot = -w2 * 0.32 + k * 0.38;
          sx = 1 - w2 * 0.1 + k * 0.22;
          sy = 1 + w2 * 0.14 - k * 0.14;
          if (k > 0.25) { afterimages = 2; afterStepX = -18; afterStepY = -10; }
          deformFn = (u) => {
            const inv = 1 - u;
            return { dx: -w2 * inv * 18 + k * inv * 28, dy: k * u * 4, sx: 1 + k * 0.14 };
          };
        }
      } else if (anim === 'cast') {
        if (skill === 'spinKick' || skill === 'returnSlash') {
          const spinAng = t * 24;
          flipX = Math.cos(spinAng);
          if (Math.abs(flipX) < 0.18) flipX = flipX >= 0 ? 0.18 : -0.18;
          oy = -Math.sin(p * Math.PI) * 14;
          rot = Math.sin(spinAng) * 0.14;
          sx = 1.12; sy = 0.94;
          afterimages = 2; afterStepX = -10;
        } else if (skill === 'groundSlam' || skill === 'slam') {
          const up = p < 0.42 ? U.easeOutCubic(p / 0.42) : (1 - U.easeInCubic(U.clamp((p - 0.42) / 0.16, 0, 1)));
          const slam = p >= 0.55 ? Math.sin(U.clamp((p - 0.55) / 0.45, 0, 1) * Math.PI) : 0;
          oy = -up * 44;
          rot = -up * 0.2 + slam * 0.28;
          sx = 1 - up * 0.08 + slam * 0.24;
          sy = 1 + up * 0.12 - slam * 0.2;
          if (p > 0.42 && p < 0.65) { afterimages = 2; afterStepX = 0; afterStepY = -14; }
        } else {
          const w = p < 0.35 ? U.easeOutCubic(p / 0.35) : 0;
          const out = p >= 0.35 ? U.easeOutCubic(Math.min(1, (p - 0.35) / 0.22)) : 0;
          const rec = p > 0.65 ? (p - 0.65) / 0.35 : 0;
          const k = out * (1 - rec * 0.65);
          const shake = w * Math.sin(t * 48) * 2.2;
          ox = -w * 12 + k * 20 + shake;
          rot = -w * 0.18 + k * 0.22;
          sx = 1 - w * 0.08 + k * 0.16;
          sy = 1 + w * 0.08 - k * 0.1;
          if (k > 0.35) { afterimages = 1; afterStepX = -14; }
          deformFn = (u) => {
            const inv = 1 - u;
            return { dx: -w * inv * 14 + k * inv * 20, dy: 0, sx: 1 + k * 0.08 };
          };
        }
      } else if (anim === 'ult') {
        const rise = U.easeOutCubic(Math.min(1, p * 2.2));
        const vib = Math.sin(t * 36) * 1.8;
        oy = -rise * 22 + Math.sin(t * 9) * 3.5;
        ox = vib;
        sx = 1.06 + Math.sin(t * 18) * 0.04;
        sy = 1.08 - Math.sin(t * 18) * 0.04;
        rot = -0.1 * rise;
        afterimages = 2; afterStepX = 0; afterStepY = 10;
        deformFn = (u) => ({ dx: Math.sin(t * 12 + u * 4) * 3.5, dy: 0, sx: 1 + Math.sin(u * Math.PI) * 0.06 });
      } else if (anim === 'hurt') {
        const k = Math.sin(U.clamp(p, 0, 1) * Math.PI);
        const vib = Math.sin(t * 55) * 3.2 * k;
        ox = -k * 12 + vib;
        rot = -0.24 * k;
        sx = 0.92; sy = 1.06;
        deformFn = (u) => {
          const mid = Math.sin(u * Math.PI);
          return { dx: -mid * 16 * k, dy: 0, sx: 1 - mid * 0.08 * k };
        };
      } else if (anim === 'dead') {
        const k = U.easeOutCubic(U.clamp(t / 0.65, 0, 1));
        pivotY = -drawH * 0.32;
        rot = -1.52 * k;
        ox = -k * 18;
        oy = k * 14;
      }

      // 精英脚底威压环
      if (a.elite && !c.flash && !opts.noGlow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const pulse = 0.75 + Math.sin(t * 4.5) * 0.25;
        ctx.strokeStyle = U.hexToRgba(c.trim, 0.38 * pulse);
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, -3, 28, 6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 地面姿态自动贴地（消除底部透明留白造成的悬空）并对齐下盘重心（消除切帧左右微晃）
      const isGroundedAnim = !st.fly && anim !== 'jump' && anim !== 'fall' && anim !== 'hover' && anim !== 'ult' && anim !== 'dead';
      if (isGroundedAnim && frame.footPad) {
        oy += frame.footPad * drawH;
      }
      if ((anim === 'idle' || anim === 'run' || anim === 'guard' || anim === 'guardIdle' || anim === 'hurt') && frame.footCx) {
        ox -= frame.footCx * drawW;
      }

      const src = c.flash ? frame.flash : frame.canvas;
      const drawRot = realPose && !pivotY ? rot * 0.42 : rot;
      const drawSx = realPose ? (1 + (sx - 1) * 0.45) : sx;
      const drawSy = realPose ? (1 + (sy - 1) * 0.45) : sy;

      // 动态残影
      if (afterimages > 0 && !c.flash && !opts.noTrail) {
        for (let i = afterimages; i >= 1; i--) {
          ctx.save();
          ctx.globalAlpha = 0.28 / i;
          ctx.translate(ox + afterStepX * i, oy + afterStepY * i);
          if (pivotY) ctx.translate(0, pivotY);
          ctx.rotate(drawRot);
          ctx.scale(drawSx * flipX, drawSy);
          if (pivotY) ctx.translate(0, -pivotY);
          ctx.drawImage(frame.flash, -drawW * 0.5, -drawH, drawW, drawH);
          ctx.restore();
        }
      }

      // 主体绘制
      ctx.save();
      ctx.translate(ox, oy);
      if (pivotY) ctx.translate(0, pivotY);
      ctx.rotate(drawRot);
      ctx.scale(drawSx * flipX, drawSy);
      if (pivotY) ctx.translate(0, -pivotY);
      if (realPose) {
        ctx.drawImage(src, -drawW * 0.5, -drawH, drawW, drawH);
      } else {
        this._drawWarpedSprite(ctx, src, frame, drawW, drawH, deformFn);
      }
      ctx.restore();
    },

    /* ═══════════════ 残影快照 ═══════════════ */
    snapshot(a) {
      return {
        x: a.x, y: a.y, facing: a.facing, scale: a.scale,
        appearance: a.appearance, color: a.color, accent: a.accent,
        strokeWidth: a.strokeWidth, anim: a.anim, animTime: a.animTime,
        animDur: a.animDur, comboIndex: a.comboIndex,
        shadowY: a.shadowY, vx: a.vx, elite: a.elite,
        jumps: a.jumps, currentSkillId: a.currentSkillId, landT: a.landT
      };
    },

    drawGhost(ctx, g, alpha) {
      const st = this.styleOf(g);
      const fake = {
        x: g.x, y: g.y, facing: g.facing, scale: g.scale, appearance: g.appearance,
        color: g.color, accent: g.accent, strokeWidth: g.strokeWidth,
        hurtFlash: 0, shadowY: g.shadowY, elite: g.elite, vx: g.vx,
        animTime: g.animTime, animDur: g.animDur, anim: g.anim,
        comboIndex: g.comboIndex, currentSkillId: g.currentSkillId
      };
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      ctx.globalCompositeOperation = 'lighter';
      this.draw(ctx, fake, {
        alpha: alpha * 0.5, noShadow: true, noGlow: true, noTrail: true,
        color: g.color || st.color, accent: g.accent || st.accent
      });
      ctx.restore();
    }
  };

  SQ.Rig = Rig;
})();
