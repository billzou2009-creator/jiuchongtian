/* ═══════════════════════════════════════════════════════════
   ui.js — 菜单 / 选角 / 地图 / HUD / 触控
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;
  const D = SQ.DATA;
  const FX = SQ.FX;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  /* ───────── 高清立绘自动加载器（支持 portraits/ 与离线内联，缺图自动回退骨骼） ───────── */
  const PORTRAIT_IDS = [
    'chixiao', 'qinglan', 'xuantie', 'bailu',
    'thug', 'blade', 'archer', 'shield', 'bomber', 'flyer', 'mage', 'assassin',
    'spear', 'hammer', 'monk', 'flame', 'frost', 'reaper',
    'bossLava', 'bossFrost', 'bossVoid',
    'bossChilian', 'bossGuixu', 'bossLinyu', 'bossTaixu', 'bossZhuoyuan', 'bossZhongyan'
  ];
  const Portraits = {
    map: {},
    _inited: false,
    init() {
      if (this._inited) return;
      this._inited = true;
      const inline = window.SQ_INLINE_PORTRAITS || {};
      PORTRAIT_IDS.forEach(id => {
        const entry = { img: null, ready: false };
        this.map[id] = entry;
        const tryLoad = (srcs, idx) => {
          if (idx >= srcs.length) return;
          const im = new Image();
          im.onload = () => {
            entry.img = im;
            entry.ready = true;
            if (SQ.UI && SQ.UI.onPortraitReady) SQ.UI.onPortraitReady(id);
          };
          im.onerror = () => tryLoad(srcs, idx + 1);
          im.src = srcs[idx];
        };
        if (inline[id]) tryLoad([inline[id]], 0);
        else tryLoad((id.indexOf('boss') === 0 ? [`portraits/${id}.jpg`, `portraits/${id}.webp`, `portraits/${id}.png`] : [`portraits/${id}.webp`, `portraits/${id}.png`, `portraits/${id}.jpg`]).map(u => u + '?v=93'), 0);
      });
    },
    get(id) {
      const e = this.map[id];
      return (e && e.ready && e.img) ? e.img : null;
    },
    draw(ctx, id, w, h, time, opts) {
      opts = opts || {};
      const im = this.get(id);
      if (im) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.clearRect(0, 0, w, h);
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale, dh = ih * scale;
        const dx = (w - dw) * 0.5;
        const dy = (h - dh) * (opts.focusTop ? 0.16 : 0.24);
        ctx.drawImage(im, dx, dy, dw, dh);
        const vg = ctx.createLinearGradient(0, h * 0.55, 0, h);
        vg.addColorStop(0, 'rgba(6,8,14,0)');
        vg.addColorStop(1, 'rgba(6,8,14,0.72)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, h * 0.55, w, h * 0.45);
        ctx.restore();
        return true;
      }
      ctx.clearRect(0, 0, w, h);
      const st = (SQ.Rig && SQ.Rig.STYLES && SQ.Rig.STYLES[id]) || SQ.Rig.STYLES.chixiao;
      const g = ctx.createRadialGradient(w * 0.5, h * 0.54, 4, w * 0.5, h * 0.54, w * 0.54);
      g.addColorStop(0, U.hexToRgba(st.color || '#e8c37a', 0.2));
      g.addColorStop(1, U.hexToRgba(st.color || '#e8c37a', 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const isBoss = !!st.boss;
      const a = {
        x: w * 0.5, y: h * (isBoss ? 0.90 : 0.92), facing: 1,
        scale: (h * (isBoss ? 0.48 : 0.54)) / 104,
        appearance: id, color: st.color, accent: st.accent,
        strokeWidth: isBoss ? 8.2 : 5.6, anim: 'idle', animTime: time || 0.8, phase: 1.2, hurtFlash: 0
      };
      SQ.Rig.draw(ctx, a, { noShadow: true });
      return false;
    }
  };
  SQ.Portraits = Portraits;

  /* ───────── 首页高清背景（优先 home_hd0..hd7 多帧高清动态序列，其次 home_hd，回退 home_anim5） ───────── */
  const TitleBG = {
    _started: false,
    _active: true,
    _rafId: 0,
    _img: null,
    _frames: [],
    _isHd: false,
    _canvas: null,
    _ctx: null,
    _last: 0,
    init() {
      if (this._started) return;
      this._started = true;
      this._canvas = document.getElementById('title-bg');
      if (!this._canvas) return;
      this._ctx = this._canvas.getContext('2d');
      const inline = window.SQ_INLINE_BGS || {};
      const fbSrc = inline.home_anim5 || 'backgrounds/home_anim5.webp';
      const onReady = (im, isHd) => {
        if (!this._img) {
          this._img = im;
          this._isHd = isHd;
          this.resize();
          const screen = document.getElementById('screen-title');
          if (screen) screen.classList.add('has-bg');
          if (this._active) this.setActive(true);
        }
      };
      const loadFirst = (srcs, idx, onOk, onFail) => {
        if (idx >= srcs.length) { if (onFail) onFail(); return; }
        const im = new Image();
        im.onload = () => onOk(im);
        im.onerror = () => loadFirst(srcs, idx + 1, onOk, onFail);
        im.src = srcs[idx];
      };
      const im = new Image();
      im.onload = () => onReady(im, false);
      im.src = fbSrc;
      window.addEventListener('resize', () => this.resize());
    },
    setActive(on) {
      this._active = !!on;
      if (this._active && this._img && !this._rafId) {
        this._last = 0;
        this._rafId = requestAnimationFrame((t) => this.loop(t));
      } else if (!this._active && this._rafId) {
        cancelAnimationFrame(this._rafId);
        this._rafId = 0;
      }
    },
    resize() {
      if (!this._canvas) return;
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      this._canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
      this._canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
      if (this._ctx) {
        this._ctx.imageSmoothingEnabled = true;
        this._ctx.imageSmoothingQuality = 'high';
      }
    },
    loop(now) {
      this._rafId = 0;
      if (!this._active || !this._img || !this._ctx) return;
      if (!this._last || now - this._last > 32) {
        this._last = now;
        const w = this._canvas.width, h = this._canvas.height;
        const iw = this._img.naturalWidth || this._img.width;
        const ih = this._img.naturalHeight || this._img.height;
        this._ctx.imageSmoothingEnabled = true;
        this._ctx.imageSmoothingQuality = 'high';
        this._ctx.clearRect(0, 0, w, h);
        if (this._isHd) {
          const aspect = iw / Math.max(1, ih);
          const viewAspect = w / Math.max(1, h);
          const zoom = 1.06 + Math.sin(now * 0.00032) * 0.016;
          let dw, dh;
          if (viewAspect > aspect) { dw = w * zoom; dh = dw / aspect; }
          else { dh = h * zoom; dw = dh * aspect; }
          const dx = (w - dw) / 2 + Math.sin(now * 0.00024) * w * 0.01;
          const dy = (h - dh) / 2 + Math.cos(now * 0.0002) * h * 0.007;
          const frames = this._frames;
          if (frames && frames.length >= 2) {
            const n = frames.length;
            const span = (n - 1) * 2;
            const pos = (now * 0.0011) % span;
            const ping = pos <= (n - 1) ? pos : (span - pos);
            const i0 = Math.min(n - 1, Math.floor(ping));
            const i1 = Math.min(n - 1, i0 + 1);
            const t = ping - i0;
            const blend = t * t * (3 - 2 * t);
            const im0 = frames[i0], im1 = frames[i1];
            this._ctx.globalAlpha = 1;
            this._ctx.drawImage(im0, 0, 0, im0.naturalWidth || im0.width, im0.naturalHeight || im0.height, dx, dy, dw, dh);
            if (i1 !== i0 && blend > 0.01) {
              this._ctx.globalAlpha = blend;
              this._ctx.drawImage(im1, 0, 0, im1.naturalWidth || im1.width, im1.naturalHeight || im1.height, dx, dy, dw, dh);
            }
            this._ctx.globalAlpha = 1;
          } else {
            this._ctx.globalAlpha = 1;
            this._ctx.drawImage(this._img, 0, 0, iw, ih, dx, dy, dw, dh);
          }
        } else {
          const cw = iw / 5, ch = ih / 5;
          const fExact = (now / 115) % 25;
          const f0 = Math.floor(fExact) % 25;
          const f1 = (f0 + 1) % 25;
          const blend = fExact - Math.floor(fExact);
          const sx0 = (f0 % 5) * cw, sy0 = Math.floor(f0 / 5) * ch;
          const sx1 = (f1 % 5) * cw, sy1 = Math.floor(f1 / 5) * ch;
          const aspect = cw / Math.max(1, ch);
          const viewAspect = w / Math.max(1, h);
          let dw, dh;
          if (viewAspect > aspect) { dw = w * 1.04; dh = dw / aspect; }
          else { dh = h * 1.04; dw = dh * aspect; }
          const dx = (w - dw) / 2, dy = (h - dh) / 2;
          this._ctx.globalAlpha = 1;
          this._ctx.drawImage(this._img, sx0, sy0, cw, ch, dx, dy, dw, dh);
          if (blend > 0.02) {
            this._ctx.globalAlpha = blend;
            this._ctx.drawImage(this._img, sx1, sy1, cw, ch, dx, dy, dw, dh);
          }
          this._ctx.globalAlpha = 1;
        }
      }
      this._rafId = requestAnimationFrame((t) => this.loop(t));
    }
  };
  SQ.TitleBG = TitleBG;

  const ENEMY_LORE = {
    thug: { seal: '贼', tag: '近战 · 钝击', skill: '狼牙重砸', skillDesc: '贴身挥棒重击，破绽大但近身压迫感强。', lore: '盘踞荒村与山道的亡命之徒，手持铁箍狼牙棒，势大力沉但破绽明显。' },
    blade: { seal: '刀', tag: '突进 · 快攻', skill: '疾风突斩', skillDesc: '短蓄力后高速前冲拔刀横斩。', lore: '身法诡谲的亡命刀客，擅长红光蓄力后瞬间突进挥斩。' },
    archer: { seal: '弓', tag: '远程 · 狙击', skill: '穿云冷箭', skillDesc: '保持中远距离精准射箭，迫使对手近身或跳跃躲避。', lore: '隐匿暗处的林间猎手，保持距离持续放箭压制走位。' },
    shield: { seal: '盾', tag: '重甲 · 格挡', skill: '铁壁格挡', skillDesc: '移动时正面举盾大幅减伤，需重击破防或绕背输出。', lore: '身披重铁甲的守关盾卫，正面举盾可大幅减免伤害，需破防或绕背。' },
    bomber: { seal: '爆', tag: '爆破 · 范围', skill: '引火自爆', skillDesc: '冲至身前点燃黑铁炸弹，触发大范围高额爆炸伤害。', lore: '癫狂的火药狂徒，怀抱燃引黑铁炸弹冲阵，靠近后引爆高额范围伤害。' },
    flyer: { seal: '鸦', tag: '滞空 · 俯冲', skill: '暗翼俯冲', skillDesc: '悬停半空伺机斜向俯冲突袭，近战需把握起跳时机。', lore: '生有蝠翼的暗影魔鸦，盘旋半空伺机俯冲利爪突袭。' },
    mage: { seal: '术', tag: '法术 · 瞬移', skill: '追踪鬼球', skillDesc: '发射追踪暗影法球，被近身时可瞬移拉开身位。', lore: '身披符文黑袍的邪术士，发射追踪法球并能瞬移拉开距离。' },
    assassin: { seal: '影', tag: '瞬步 · 刺杀', skill: '影步背刺', skillDesc: '瞬间闪现至目标背后挥出高伤双刃连斩。', lore: '隐于血月下的暗影刺客，擅用瞬步绕后双刃连斩。' },
    spear: { seal: '枪', tag: '长兵 · 突刺', skill: '穿云直刺', skillDesc: '超长攻击距离带冲锋突刺与击退，专克贴脸硬拼。', lore: '身披旧式札甲的关隘长枪卫，红缨铁枪一寸长一寸强，擅长远距突刺封路。' },
    hammer: { seal: '锤', tag: '重装 · 震地', skill: '裂地重锤', skillDesc: '高霸体慢抬手砸地，正面重伤并迸发前行冲击波。', lore: '身躯魁梧的巨锤力士，双臂能抡起百斤八角铁锤，落锤处岩土皆裂。' },
    monk: { seal: '僧', tag: '狂战 · 旋风', skill: '月牙旋风', skillDesc: '挥舞禅杖高速旋身突进，沿途造成连续多段伤害。', lore: '破戒堕入魔道的武僧，颈挂重铁念珠，月牙禅杖卷起狂风横扫敌阵。' },
    flame: { seal: '铳', tag: '火器 · 扇射', skill: '三连烈焰', skillDesc: '架起青铜火铳喷吐三发扇形火弹，封锁跳跃与走位。', lore: '头戴竹笠的火器营枪手，腰悬火药袋，擅长中远程炽焰齐射压制。' },
    frost: { seal: '巫', tag: '控场 · 冰阵', skill: '寒霜冰阵', skillDesc: '双发冰锥齐射并在主角脚下凝结减速冰面，贴身会瞬移拉开。', lore: '戴着寒木假面的冰原术士，举杖可唤来刺骨冰锥与封路寒阵。' },
    reaper: { seal: '镰', tag: '瞬步 · 勾魂', skill: '幽镰横扫', skillDesc: '瞬步切入中远距离甩出紫焰锁链镰刀，附带回拉压迫感。', lore: '游走血月与无光之地的冥府勾魂使，链镰所及处紫焰缠魂、难逃生天。' }
  };
  const MAJOR_BOSS_GALLERY = [
    { id: 'bossLava', bossKey: 'lava', seal: '熔', tag: '重装 · 熔岩巨像', lore: '镇守荒村尽头的火山巨像，黑曜裂岩之下涌动沸腾熔核，重拳砸地皆可移山。' },
    { id: 'bossFrost', bossKey: 'frost', seal: '霜', tag: '兽形 · 寒霜狼王', lore: '盘踞竹海冰渊的极寒狼王，霜晶护肩、胸嵌冰核，利爪撕风之际凛冬降临。' },
    { id: 'bossVoid', bossKey: 'void', seal: '冥', tag: '虚空 · 无面之尊', lore: '地心深处的无面魔尊，双角黑袍缀满紫冥符印，幽紫长镰挥落处万物归墟。' },
    { id: 'bossChilian', bossKey: 'chilian', seal: '炼', tag: '魔炉 · 熔心巨像', lore: '身负铁栅熔炉的角盔重甲巨像，挥舞炽焰巨锤砸碎古城断壁，炉火焚骨。' },
    { id: 'bossGuixu', bossKey: 'guixu', seal: '归', tag: '归墟 · 无相魔君', lore: '悬于冰原尽头的归墟之主，头悬荆棘古环，双弯月灵刃斩开青冥虚影。' },
    { id: 'bossLinyu', bossKey: 'linyu', seal: '狱', tag: '霜影 · 冰甲亡王', lore: '霜王殿中枯坐千年的冠盔冰甲亡王，霜王巨剑挥出万丈寒狱冰刺。' },
    { id: 'bossTaixu', bossKey: 'taixu', seal: '虚', tag: '天外 · 星骸神使', lore: '血月之巅降临的天外之影，星轨金轮绕背，御使紫金星矛贯破长夜。' },
    { id: 'bossZhuoyuan', bossKey: 'zhuoyuan', seal: '灼', tag: '万炉 · 龙首古祖', lore: '天守云巅的龙首万炉之祖，背负双座喷焰铁炉，胸燃蓝星、青金巨剑焚天灭地。' },
    { id: 'bossZhongyan', bossKey: 'zhongyan', seal: '终', tag: '无光 · 终焉之神', lore: '九章尽头的墨衣黑日终焉之神，白面环伺、银电撕空，以无光黑剑斩断万象。' }
  ];

  const UI = {
    screen: 'title',
    selectMode: 'map',
    galleryTab: 'heroes',
    selectedChar: 'chixiao',
    selectedGalleryId: 'chixiao',
    selectedLevel: 1,
    previewT: 0,
    previewActive: false,
    _previewLast: 0,
    hudCache: {},
    _tipTimer: null,
    _toastTimer: null,
    _calloutTimer: null,
    _hurtT: 0,
    growthReturn: 'map',
    _stick: { id: null, ox: 0, oy: 0, size: 128 },

    init() {
      this.selectedChar = SQ.Save.data.char || 'chixiao';
      if (!D.CHARACTERS[this.selectedChar]) this.selectedChar = 'chixiao';
      this.selectedLevel = Math.min(SQ.DATA.MAX_LEVEL, SQ.Save.data.unlocked || 1);
      this.chapter = 1;
      Portraits.init();
      TitleBG.init();
      this.buildEmbers();
      this.buildRoster();
      this.buildChapterTabs();
      this.buildMap();
      this.bindTitle();
      this.bindSelect();
      this.bindMap();
      this.bindGrowth();
      this.bindBattle();
      this.bindModals();
      this.bindTouch();
      this.cacheHUD();
      this.refreshMeta();
      this.updateDetail(this.selectedChar);
      this.updateMapDetail(this.selectedLevel);
      this.showTitle();
      this.updateSoundUI();
    },

    cacheHUD() {
      const u1 = document.querySelector('.act-ult:not(.act-ult2)');
      const u2 = document.querySelector('.act-ult2');
      const energyFill = $('#energy-fill');
      const energy2Fill = $('#energy2-fill');
      this.hudEls = {
        hud: document.getElementById('hud'),
        zone: $('#hud-zone'),
        hpBar: $('.hp-bar'),
        hpFill: $('#hp-fill'),
        hpGhost: $('#hp-ghost'),
        hpText: $('#hp-text'),
        energyBar: energyFill ? energyFill.parentElement : null,
        energyFill,
        energyLabel: $('#energy-label'),
        energy2Bar: $('#energy2-bar'),
        energy2Fill,
        energy2Label: $('#energy2-label'),
        u1,
        u1Pct: u1 ? u1.querySelector('.ult-pct') : null,
        u2,
        u2Pct: u2 ? u2.querySelector('.ult-pct') : null,
        skills: [0, 1, 2].map(i => {
          const btn = document.querySelector('.act-skill[data-skill="' + i + '"]');
          return { btn, cdText: btn ? btn.querySelector('.cd-text') : null };
        }),
        score: $('#hud-score'),
        progFill: $('#progress-fill'),
        progDot: $('#progress-dot'),
        comboHud: $('#combo-hud'),
        comboCount: $('#combo-count'),
        bossHud: $('#boss-hud'),
        bossTitle: $('#boss-hud-title'),
        bossName: $('#boss-hud-name'),
        bossKicker: $('#boss-kicker'),
        bossHp: $('#boss-hp'),
        bossHpGhost: $('#boss-hp-ghost'),
        bossPhase: $('#boss-hud-phase')
      };
    },

    /* ───────── 基础切换 ───────── */
    showScreen(name) {
      this.screen = name;
      ['title', 'select', 'map', 'battle'].forEach(s => {
        const el = $('#screen-' + s);
        if (!el) return;
        el.classList.toggle('active', s === name);
      });
      TitleBG.setActive(name === 'title');
      this.setPreviewActive(name === 'select');
    },

    hideModals() {
      ['help', 'pause', 'result', 'gameover', 'ending', 'growth'].forEach(id => {
        const el = $('#screen-' + id);
        if (el) el.classList.remove('active');
      });
    },

    showTitle() {
      this.hideModals();
      this.showScreen('title');
      this.refreshMeta();
      this.ensureMenuMusic();
    },

    showMap() {
      this.hideModals();
      this.showScreen('map');
      const next = Math.min(SQ.DATA.MAX_LEVEL, Math.max(1, SQ.Save.data.unlocked || 1));
      this.chapter = D.chapterOf(next).id;
      this.selectedLevel = next;
      this.buildChapterTabs();
      this.buildMap();
      this.buildMapStates();
      this.updateMapDetail(this.selectedLevel);
      this.refreshMeta();
      this.ensureMenuMusic();
    },

    onPortraitReady(id) {
      if (this.screen === 'battle' && SQ.Game && SQ.Game.player && SQ.Game.player.char.id === id) {
        this.drawAvatar(SQ.Game.player.char);
      }
      if (this.screen === 'battle' && SQ.Game && SQ.Game.boss && SQ.Game.boss.appearance === id) {
        this.drawBossHudAvatar(SQ.Game.boss);
      }
      if (this.screen === 'map') this.updateMapDetail(this.selectedLevel);
    },

    showSelect(mode) {
      this.selectMode = mode || 'map';
      this.galleryTab = 'heroes';
      this.selectedGalleryId = this.selectedChar;
      this.hideModals();
      this.showScreen('select');
      this.previewActive = true;
      const tabs = $('#gallery-tabs');
      if (tabs) {
        tabs.classList.toggle('hidden', this.selectMode !== 'gallery');
        tabs.querySelectorAll('.gtab').forEach(b => b.classList.toggle('active', b.dataset.tab === 'heroes'));
      }
      const label = $('#select-mode-label');
      if (label) label.textContent = this.selectMode === 'gallery' ? '全图鉴' : '出战';
      const confirm = $('#confirm-label');
      if (confirm) confirm.textContent = this.selectMode === 'gallery' ? '选择此角色' : '踏入九重';
      this.buildRoster();
      this.updateDetail(this.selectedChar);
      this.buildRosterStates();
      this.ensureMenuMusic();
    },

    enterBattle(level, player) {
      this.hideModals();
      this.resetTouch();
      this.showScreen('battle');
      $('#level-intro').classList.remove('show');
      $('#boss-intro').classList.remove('show');
      $('#wave-toast').classList.remove('show');
      $('#skill-callout').classList.remove('show');
      $('#arrow-hint').classList.add('hidden');
      $('#battle-tip').classList.remove('show');
      $('#boss-hud').classList.add('hidden');
      $('#combo-hud').classList.remove('show');
      $('#boss-hud').classList.remove('phase2');
      this.hudCache = {};
      const char = player.char;
      $('#hud-char-name').textContent = char.name;
      $('#hud-char-title').textContent = char.epithet;
      $('#hud-level-name').textContent = level.name;
      $('#hud-chapter').textContent = level.chapter;
      const zones = D.ZONE_NAMES[level.theme] || [];
      $('#hud-zone').textContent = zones[0] || '';
      $('#progress-fill').style.width = '0%';
      $('#progress-dot').style.left = '0%';
      $('#hp-text').textContent = player.hp + ' / ' + player.maxHp;
      $('#hp-fill').style.width = '100%';
      $('#hp-ghost').style.width = '100%';
      $('#energy-fill').style.width = '0%';
      const e2f = $('#energy2-fill');
      if (e2f) e2f.style.width = '0%';
      const e2l = $('#energy2-label');
      if (e2l) e2l.textContent = '气Ⅱ 0';
      const has2 = !!(player.hasUlt2 || SQ.Save.hasUlt2());
      const e2bar = $('#energy2-bar');
      if (e2bar) { e2bar.classList.toggle('hidden', !has2); e2bar.classList.remove('gain'); }
      const e1l = $('#energy-label');
      if (e1l) e1l.textContent = '气 0';
      $('#hud-score').textContent = '0';
      const hud = $('#hud');
      hud.classList.remove('boss-active');
      hud.classList.toggle('training-mode', !!level.training);
      this.refreshTrainingPlayer(player);
      const tp = $('#training-panel');
      if (tp) tp.classList.toggle('hidden', !level.training);
      if (level.training) this.syncTrainingUI(SQ.Game);
      // 重置进度条
      $('#progress-fill').style.width = '0%';
      $('#progress-dot').style.left = '0%';
      this.previewActive = false;
    },

    refreshTrainingPlayer(player) {
      if (!player || !player.char) return;
      const char = player.char;
      const has2 = !!(player.hasUlt2 || SQ.Save.hasUlt2());
      $('#hud-char-name').textContent = char.name;
      $('#hud-char-title').textContent = char.epithet;
      const hud = $('#hud');
      if (hud) {
        hud.style.setProperty('--accent', char.color);
        hud.style.setProperty('--accent-soft', U.hexToRgba(char.color, 0.25));
      }
      $$('.act-skill').forEach((btn, i) => {
        const sk = char.skills[i];
        if (!sk) return;
        btn.querySelector('.glyph').textContent = sk.glyph;
        btn.querySelector('.key').textContent = sk.key;
        btn.style.setProperty('--cd', 0);
        btn.classList.remove('cooling');
        btn.querySelector('.cd-text').textContent = '';
      });
      const ult = $('.act-ult');
      if (ult) {
        ult.querySelector('.glyph').textContent = char.ult.glyph;
        ult.classList.remove('ready');
        ult.style.setProperty('--ult-pct', 0);
        ult.querySelector('.ult-pct').textContent = '0%';
      }
      const ult2 = document.querySelector('.act-ult2');
      if (ult2) {
        const u2 = char.ult2;
        ult2.querySelector('.glyph').textContent = u2 ? u2.glyph : '?';
        ult2.querySelector('.ult-pct').textContent = '0%';
        ult2.style.setProperty('--ult-pct', 0);
        ult2.classList.remove('ready');
        ult2.classList.toggle('hidden', !has2);
      }
      const e2bar = $('#energy2-bar');
      if (e2bar) e2bar.classList.toggle('hidden', !has2);
      this.drawAvatar(char);
      this.hudCache = {};
      $$('#training-panel [data-tchar]').forEach(b => {
        b.classList.toggle('active', b.dataset.tchar === char.id);
      });
    },

    syncTrainingUI(game) {
      if (!game) return;
      const opts = game.trainingOpts || {};
      $$('#training-panel [data-topt]').forEach(b => {
        b.classList.toggle('on', !!opts[b.dataset.topt]);
      });
      if (game.player) {
        $$('#training-panel [data-tchar]').forEach(b => {
          b.classList.toggle('active', b.dataset.tchar === game.player.charId);
        });
      }
      const dps = $('#tp-dps');
      const tot = $('#tp-total');
      const mx = $('#tp-max');
      if (dps) dps.textContent = U.formatNum(game.getTrainingDps ? game.getTrainingDps() : 0);
      if (tot) tot.textContent = U.formatNum(game.trainingStats ? game.trainingStats.total : 0);
      if (mx) mx.textContent = U.formatNum(game.trainingStats ? game.trainingStats.maxHit : 0);
    },

    hideBattle() {
      $('#screen-battle').classList.remove('active');
      const tp = $('#training-panel');
      if (tp) tp.classList.add('hidden');
      const hud = $('#hud');
      if (hud) hud.classList.remove('training-mode');
    },

    /* ───────── 标题 ───────── */
    buildEmbers() {
      const box = $('.embers');
      if (!box) return;
      let html = '';
      for (let i = 0; i < 22; i++) {
        const left = Math.random() * 100;
        const dur = 9 + Math.random() * 12;
        const delay = -Math.random() * 18;
        const drift = (Math.random() * 120 - 60).toFixed(0);
        const size = 1.5 + Math.random() * 2.5;
        html += `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s;--drift:${drift}px"></i>`;
      }
      box.innerHTML = html;
    },

    bindTitle() {
      const goMap = () => { SQ.Audio.play('click'); this.showMap(); };
      $('#btn-continue').addEventListener('click', goMap);
      $('#btn-roster').addEventListener('click', () => { SQ.Audio.play('click'); this.showSelect('gallery'); });
      const dojoBtn = $('#btn-dojo');
      if (dojoBtn) dojoBtn.addEventListener('click', () => { SQ.Audio.play('click'); SQ.Game.startTraining(SQ.Save.data.char, 'title'); });
      $('#btn-help').addEventListener('click', () => { SQ.Audio.play('click'); this.openHelp(); });
      $('#btn-newrun').addEventListener('click', () => {
        SQ.Audio.play('click');
        if (window.confirm('要抹去九重关的全部进度，重新开始吗？')) {
          SQ.Save.reset();
          this.selectedChar = 'chixiao';
          this.selectedLevel = 1;
          this.refreshMeta();
          this.showMap();
          this.toast('已重开九重关');
        }
      });
      const crackBtn = $('#btn-crack');
      if (crackBtn) {
        crackBtn.addEventListener('click', () => {
          SQ.Save.unlockAll();
          SQ.Audio.play('star');
          this.selectedLevel = SQ.DATA.MAX_LEVEL;
          this.refreshMeta();
          this.updateDetail(this.selectedChar);
          this.buildChapterTabs();
          this.buildMap();
          this.buildMapStates();
          this.updateMapDetail(this.selectedLevel);
          this.toast('破解版已开启：全部82关、双奥义、满级技能与全被动已解锁！');
        });
      }
      $('#btn-sound').addEventListener('click', () => this.toggleSound());
      const tagline = $('.title-record');
      if (tagline) tagline.addEventListener('click', () => {});
    },

    refreshMeta() {
      const d = SQ.Save.data;
      const total = SQ.Save.totalStars();
      const cleared = d.cleared || 0;
      const char = D.CHARACTERS[d.char] || D.CHARACTERS.chixiao;
      const next = Math.min(SQ.DATA.MAX_LEVEL, Math.max(1, d.unlocked || 1));
      const lv = D.getLevel(next);
      $('#title-stars').textContent = total;
      $('#title-clear').textContent = cleared;
      $('#title-char').textContent = char.name;
      const chapter = D.chapterOf(next);
      const sub = cleared >= SQ.DATA.MAX_LEVEL ? '十章已尽 · 可再战' : (chapter.title + ' · ' + lv.chapter + ' · ' + lv.name);
      $('#continue-sub').textContent = sub;
      const btn = $('#btn-continue');
      const bodyB = btn.querySelector('.btn-body b');
      if (bodyB) bodyB.textContent = cleared > 0 ? '继续闯关' : '开始闯关';
      $('#btn-newrun').classList.toggle('hidden', cleared === 0 && !d.cracked);
      const crackBtn = $('#btn-crack');
      if (crackBtn) {
        crackBtn.classList.toggle('hidden', !window.SQ_OFFLINE);
        crackBtn.classList.toggle('unlocked', !!d.cracked);
        crackBtn.textContent = d.cracked ? '破解版 · 已全解 ✓' : '破解版 · 一键全解';
      }
      // 地图汇总
      const st = $('#map-stars-total');
      if (st) st.textContent = total;
      const sm = $('#map-stars-max');
      if (sm) sm.textContent = SQ.DATA.MAX_LEVEL * 3;
      const mc = $('#map-cleared');
      if (mc) mc.textContent = '已破 ' + cleared + ' / ' + SQ.DATA.MAX_LEVEL + ' 关';
      const chipName = $('#map-char-name');
      if (chipName) chipName.textContent = char.name;
      const chipSeal = $('#map-char-seal');
      if (chipSeal) chipSeal.textContent = char.seal;
      const gp = $('#map-growth-points');
      if (gp) gp.textContent = d.points || 0;
    },

    ensureMenuMusic() {
      if (!SQ.Audio.ctx) return;
      if (SQ.Audio.enabled && this.screen !== 'battle' && SQ.Game.mode === 'menu') {
        SQ.Audio.music('menu', 110);
      }
    },

    /* ───────── 选角 ───────── */
    buildRoster() {
      const wrap = $('#roster');
      if (!wrap) return;
      const tab = this.galleryTab || 'heroes';
      const tabLabel = (key, label) => {
        const b = document.querySelector(`#gallery-tabs [data-tab="${key}"]`);
        if (b) b.textContent = label;
      };
      tabLabel('heroes', `主角 · ${D.CHAR_LIST.length}`);
      tabLabel('enemies', `敌兵 · ${Object.keys(D.ENEMIES).length}`);
      tabLabel('bosses', `首领 · ${MAJOR_BOSS_GALLERY.length}`);
      wrap.classList.toggle('roster-enemies', tab === 'enemies');
      wrap.classList.toggle('roster-bosses', tab === 'bosses');
      let items = [];
      if (tab === 'heroes') {
        items = D.CHAR_LIST.map(id => {
          const c = D.CHARACTERS[id];
          return { id, name: c.name, sub: c.epithet, seal: c.seal, tag: c.tag, color: c.color };
        });
      } else if (tab === 'enemies') {
        items = Object.keys(D.ENEMIES).map(id => {
          const e = D.ENEMIES[id];
          const st = SQ.Rig.STYLES[id] || {};
          const info = ENEMY_LORE[id] || { seal: e.name.charAt(0), tag: '敌兵' };
          return { id, name: e.name, sub: '敌兵', seal: info.seal, tag: info.tag, color: st.color || '#c9a26a' };
        });
      } else {
        items = MAJOR_BOSS_GALLERY.map(b => {
          const cfg = D.BOSSES[b.bossKey] || {};
          return { id: b.id, name: cfg.name || b.id, sub: cfg.title || '首领', seal: b.seal, tag: b.tag, color: cfg.color || '#c9a6ff' };
        });
      }
      wrap.innerHTML = items.map(it => `
        <button class="char-card" data-char="${it.id}" style="--accent:${it.color}">
          <span class="card-aura"></span>
          <span class="card-top">
            <span class="card-seal">${it.seal}</span>
            <span class="card-pick">${tab === 'heroes' ? '已选' : '查看'}</span>
          </span>
          <canvas class="card-canvas" width="320" height="400"></canvas>
          <span class="card-foot"><b>${it.name}</b><span>${it.sub}</span></span>
          <span class="card-tag">${it.tag}</span>
        </button>`).join('');
      $$('.char-card').forEach(card => {
        card.addEventListener('click', () => {
          SQ.Audio.play('click');
          const id = card.dataset.char;
          this.selectedGalleryId = id;
          if (tab === 'heroes') this.selectedChar = id;
          this.buildRosterStates();
          this.updateDetail(id);
        });
      });
      this.rosterCanvases = $$('.char-card').map(c => ({
        char: c.dataset.char,
        canvas: c.querySelector('canvas'),
        ctx: c.querySelector('canvas').getContext('2d')
      }));
      this.buildRosterStates();
    },

    buildRosterStates() {
      const activeId = this.galleryTab === 'heroes' ? this.selectedChar : this.selectedGalleryId;
      $$('.char-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.char === activeId);
      });
      const st = SQ.Rig.STYLES[activeId];
      const c = D.CHARACTERS[activeId];
      const detail = $('#char-detail');
      if (detail) detail.style.setProperty('--accent', (c && c.color) || (st && st.color) || '#e8c37a');
    },

    updateDetail(id) {
      const tab = this.galleryTab || 'heroes';
      const btnConfirm = $('#btn-select-confirm');
      const ultBox = document.querySelector('.detail-ult:not(.detail-ult2)');
      const ult2Box = $('#detail-ult2');
      const extra = $('#detail-extra');
      if (tab !== 'heroes') {
        if (btnConfirm) btnConfirm.classList.add('hidden');
        if (ultBox) ultBox.classList.add('hidden');
        if (ult2Box) ult2Box.classList.add('hidden');
        if (tab === 'enemies') {
          const e = D.ENEMIES[id] || D.ENEMIES.thug;
          const info = ENEMY_LORE[e.id] || { seal: '敌', tag: '敌兵', lore: '' };
          const st = SQ.Rig.STYLES[e.id] || {};
          $('#detail-seal').textContent = info.seal;
          $('#detail-name').textContent = e.name;
          $('#detail-epithet').textContent = '小兵 · 镇关原型';
          $('#detail-lore').textContent = info.lore;
          $('#detail-tag').textContent = info.tag;
          $('#detail-stats').innerHTML = `
            <div class="stat-row"><span>生命</span><i class="stat-track"><b style="width:${Math.min(100, Math.round(e.hp / 1.4))}%"></b></i><em>${e.hp}</em></div>
            <div class="stat-row"><span>攻击</span><i class="stat-track"><b style="width:${Math.min(100, e.damage * 4)}%"></b></i><em>${e.damage}</em></div>
            <div class="stat-row"><span>移速</span><i class="stat-track"><b style="width:${Math.min(100, Math.round(e.speed / 3))}%"></b></i><em>${e.speed}</em></div>
            <div class="stat-row"><span>韧性</span><i class="stat-track"><b style="width:${Math.round((e.poise || 0) * 100)}%"></b></i><em>${Math.round((e.poise || 0) * 100)}</em></div>`;
          $('#detail-skills').innerHTML = `
            <div class="skill-cell"><span class="skill-key">技</span><span class="skill-glyph">${info.seal}</span><div class="skill-copy"><b>${info.skill || '作战特点'}</b><span>${info.skillDesc || ''}</span></div></div>
            <div class="skill-cell"><span class="skill-key">数</span><span class="skill-glyph">战</span><div class="skill-copy"><b>基础参数</b><span>攻击距离 ${e.range} · 冷却 ${e.attackCd.toFixed(1)}s · 击败得分 ${e.score}</span></div></div>`;
          if (extra) extra.innerHTML = `<div class="extra-combo"><small>首领化</small><p>各章节中的镇关精英首领会以此兵种为原型，获得更高体格、强化伤害与专属名号。</p></div>`;
          const detail = $('#char-detail');
          detail.style.setProperty('--accent', st.color || '#c9a26a');
          detail.dataset.seal = info.seal;
          return;
        }
        const bInfo = MAJOR_BOSS_GALLERY.find(x => x.id === id) || MAJOR_BOSS_GALLERY[0];
        const cfg = D.BOSSES[bInfo.bossKey] || {};
        $('#detail-seal').textContent = bInfo.seal;
        $('#detail-name').textContent = cfg.name || bInfo.id;
        $('#detail-epithet').textContent = cfg.title || '重装首领';
        $('#detail-lore').textContent = bInfo.lore;
        $('#detail-tag').textContent = bInfo.tag;
        $('#detail-stats').innerHTML = `
          <div class="stat-row"><span>生命</span><i class="stat-track"><b style="width:100%"></b></i><em>${cfg.hp || 1000}</em></div>
          <div class="stat-row"><span>伤害</span><i class="stat-track"><b style="width:${Math.min(100, (cfg.damage || 15) * 4)}%"></b></i><em>${cfg.damage || 15}</em></div>
          <div class="stat-row"><span>体型</span><i class="stat-track"><b style="width:${Math.min(100, Math.round((cfg.scale || 1.8) * 48))}%"></b></i><em>${cfg.scale || 1.8}x</em></div>
          <div class="stat-row"><span>赏金</span><i class="stat-track"><b style="width:92%"></b></i><em>${cfg.score || 1000}</em></div>`;
        $('#detail-skills').innerHTML = `<div class="skill-cell"><span class="skill-key">言</span><span class="skill-glyph">${bInfo.seal}</span><div class="skill-copy"><b>登场台词</b><span>「${cfg.line || ''}」</span></div></div>
          <div class="skill-cell"><span class="skill-key">怒</span><span class="skill-glyph">二</span><div class="skill-copy"><b>二阶段变身</b><span>「${cfg.phaseLine || ''}」</span></div></div>`;
        if (extra) extra.innerHTML = `<div class="extra-combo"><small>高阶化身</small><p>随章节推进，此首领体系将在深层关卡与第十章「万首回廊」中以更强形态再度现身。</p></div>`;
        const detail = $('#char-detail');
        detail.style.setProperty('--accent', cfg.color || '#c9a6ff');
        detail.dataset.seal = bInfo.seal;
        return;
      }
      if (btnConfirm) btnConfirm.classList.remove('hidden');
      if (ultBox) ultBox.classList.remove('hidden');
      if (ult2Box) ult2Box.classList.remove('hidden');
      const c = D.CHARACTERS[id];
      if (!c) return;
      $('#detail-seal').textContent = c.seal;
      $('#detail-name').textContent = c.name;
      $('#detail-epithet').textContent = c.epithet;
      $('#detail-lore').textContent = c.lore;
      $('#detail-tag').textContent = c.tag;
      const stats = $('#detail-stats');
      stats.innerHTML = Object.keys(c.stats).map(k => `
        <div class="stat-row"><span>${k}</span><i class="stat-track"><b style="width:${c.stats[k]}%"></b></i><em>${c.stats[k]}</em></div>
      `).join('');
      const skills = $('#detail-skills');
      skills.innerHTML = c.skills.map((s, idx) => {
        const lv = SQ.Save.skillLevel('s' + idx);
        const cd = Math.max(1.2, s.cd * (1 - (lv - 1) * 0.035));
        return `
        <div class="skill-cell">
          <span class="skill-key">${s.key}</span>
          <span class="skill-glyph">${s.glyph}</span>
          <div class="skill-copy"><b>${s.name}<small>Lv.${lv} · ${cd.toFixed(1)}s</small></b><span>${s.desc}</span></div>
        </div>
      `;
      }).join('');
      const ultLv = SQ.Save.skillLevel('ult');
      const ult2Lv = SQ.Save.skillLevel('ult2');
      $('#detail-ult-seal').textContent = c.ult.glyph;
      $('#detail-ult-name').textContent = c.ult.name + '  Lv.' + ultLv;
      $('#detail-ult-desc').textContent = c.ult.desc;
      const hasUlt2 = SQ.Save.hasUlt2();
      const u2 = c.ult2 || { glyph: '锁', name: '第二奥义', desc: '通关第二章后解锁' };
      const box = $('#detail-ult2');
      if (box) {
        box.classList.toggle('locked', !hasUlt2);
        box.classList.toggle('unlocked', hasUlt2);
        $('#detail-ult2-seal').textContent = hasUlt2 ? u2.glyph : '锁';
        $('#detail-ult2-name').textContent = hasUlt2 ? (u2.name + '  Lv.' + ult2Lv) : ('第二奥义  Lv.' + ult2Lv);
        $('#detail-ult2-desc').textContent = hasUlt2 ? u2.desc : '通关第二章后解锁';
        $('#detail-ult2-state').textContent = hasUlt2 ? 'O · 第二奥义' : '未解锁';
      }
      const diff = c.difficulty || 2;
      if (extra) {
        extra.innerHTML = `
          <div class="extra-diff"><small>上手难度</small><span class="diff-dots">${'●'.repeat(diff)}${'○'.repeat(3 - diff)}</span><em>${diff === 1 ? '轻松' : diff === 2 ? '进阶' : '高手'}</em></div>
          <div class="extra-combo"><small>推荐连招</small><p>${c.comboTip || ''}</p></div>
        `;
      }
      const detail = $('#char-detail');
      detail.style.setProperty('--accent', c.color);
      detail.dataset.seal = c.seal;
    },

    bindSelect() {
      $('#btn-select-back').addEventListener('click', () => {
        SQ.Audio.play('click');
        if (this.selectMode === 'map') this.showMap();
        else this.showTitle();
      });
      $('#btn-select-confirm').addEventListener('click', () => {
        SQ.Audio.play('click');
        SQ.Save.setChar(this.selectedChar);
        this.refreshMeta();
        if (this.selectMode === 'map') this.showMap();
        else { this.showTitle(); this.toast('已选择 ' + D.CHARACTERS[this.selectedChar].name); }
      });
      const tabs = $('#gallery-tabs');
      if (tabs) {
        tabs.addEventListener('click', (e) => {
          const btn = e.target.closest('.gtab');
          if (!btn) return;
          const nextTab = btn.dataset.tab;
          if (this.galleryTab === nextTab) return;
          SQ.Audio.play('click');
          this.galleryTab = nextTab;
          tabs.querySelectorAll('.gtab').forEach(b => b.classList.toggle('active', b.dataset.tab === nextTab));
          this.selectedGalleryId = nextTab === 'heroes' ? this.selectedChar : (nextTab === 'enemies' ? 'thug' : 'bossLava');
          this.buildRoster();
          this.updateDetail(this.selectedGalleryId);
        });
      }
    },

    setPreviewActive(on) {
      this.previewActive = !!on;
      if (this.previewActive && !this._previewRaf) {
        this._previewLast = 0;
        const loop = (t) => {
          this._previewRaf = 0;
          if (!this.previewActive || this.screen !== 'select') return;
          if (t - this._previewLast >= 33) {
            this._previewLast = t;
            this.previewT += 0.033;
            for (const item of this.rosterCanvases || []) {
              const ctx = item.ctx;
              const w = item.canvas.width, h = item.canvas.height;
              Portraits.draw(ctx, item.char, w, h, this.previewT + (item.char.charCodeAt(0) % 7), { focusTop: true });
            }
          }
          this._previewRaf = requestAnimationFrame(loop);
        };
        this._previewRaf = requestAnimationFrame(loop);
      } else if (!this.previewActive && this._previewRaf) {
        cancelAnimationFrame(this._previewRaf);
        this._previewRaf = 0;
      }
    },

    /* ───────── 地图 ───────── */
    buildChapterTabs() {
      const wrap = $('#chapter-tabs');
      if (!wrap) return;
      const unlocked = SQ.Save.data.unlocked || 1;
      wrap.innerHTML = D.CHAPTERS.map(c => {
        const locked = c.from > 1 && unlocked < c.from;
        return `<button class="chapter-tab${this.chapter === c.id ? ' active' : ''}${locked ? ' locked' : ''}" data-chapter="${c.id}">
          <span>${c.title}</span><b>${c.name}</b>${locked ? '<i>未解锁</i>' : ''}
        </button>`;
      }).join('');
      $$('.chapter-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          const cid = parseInt(btn.dataset.chapter, 10);
          const ch = D.CHAPTERS.find(c => c.id === cid);
          if (!ch) return;
          if (unlocked < ch.from) {
            this.toast('通关前一章后开启' + ch.name);
            SQ.Audio.play('click');
            return;
          }
          if (this.chapter === cid) return;
          SQ.Audio.play('click');
          this.chapter = cid;
          const next = Math.min(SQ.DATA.MAX_LEVEL, Math.max(1, unlocked));
          this.selectedLevel = Math.min(ch.to, Math.max(ch.from, next));
          this.buildChapterTabs();
          this.buildMap();
          this.buildMapStates();
          this.updateMapDetail(this.selectedLevel);
        });
      });
    },

    buildMap() {
      const grid = $('#map-grid');
      if (!grid) return;
      const list = D.chapterLevels(this.chapter);
      grid.classList.toggle('single', list.length === 1);
      grid.innerHTML = list.map(lv => {
        const color = D.THEME_COLORS[lv.theme] || '#e8c37a';
        const isBoss = lv.boss.kind === 'major';
        return `
        <button class="level-node" data-level="${lv.id}" style="--theme:${color}">
          <span class="node-chapter">${lv.chapter}</span>
          <span class="node-seal">${lv.seal}</span>
          <span class="node-name">${lv.name}</span>
          <span class="node-stars"></span>
          ${isBoss ? '<span class="node-boss-flag">首领</span>' : ''}
          <span class="node-lock hidden"><i></i>未解锁</span>
        </button>`;
      }).join('');
      $$('.level-node').forEach(node => {
        node.addEventListener('click', () => {
          const id = parseInt(node.dataset.level, 10);
          if (node.classList.contains('locked')) {
            this.toast('尚未解锁 · 先通过前一重');
            SQ.Audio.play('click');
            return;
          }
          SQ.Audio.play('click');
          this.selectedLevel = id;
          this.buildMapStates();
          this.updateMapDetail(id);
        });
      });
      this.buildMapStates();
    },

    buildMapStates() {
      const unlocked = SQ.Save.data.unlocked || 1;
      $$('.level-node').forEach(node => {
        const id = parseInt(node.dataset.level, 10);
        const lv = D.getLevel(id);
        const stars = SQ.Save.starsOf(id);
        const locked = id > unlocked;
        node.classList.toggle('locked', locked);
        node.classList.toggle('cleared', stars > 0);
        node.classList.toggle('current', id === unlocked && stars === 0);
        node.classList.toggle('selected', id === this.selectedLevel);
        const starEl = node.querySelector('.node-stars');
        if (starEl) {
          starEl.innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('');
        }
        const lock = node.querySelector('.node-lock');
        if (lock) lock.classList.toggle('hidden', !locked);
        const flag = node.querySelector('.node-boss-flag');
        if (flag) flag.textContent = lv.boss.kind === 'major' ? '首领' : '';
        node.disabled = false;
      });
    },

    updateMapDetail(id) {
      const lv = D.getLevel(id);
      const stars = SQ.Save.starsOf(id);
      const best = SQ.Save.data.best[String(id)];
      const locked = id > (SQ.Save.data.unlocked || 1);
      const color = D.THEME_COLORS[lv.theme] || '#e8c37a';
      const panel = $('#map-detail');
      panel.style.setProperty('--theme', color);
      $('#md-chapter').textContent = lv.chapter;
      $('#md-seal').textContent = lv.seal;
      $('#md-name').textContent = lv.name;
      $('#md-desc').textContent = lv.desc;
      $('#md-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('');
      $('#md-goal').textContent = lv.goal;
      $('#md-best').textContent = best ? U.formatTime(best.time) : '—';
      const bcfg = lv.boss.kind === 'major' ? D.BOSSES[lv.boss.bossId] : null;
      const bName = lv.bossRush ? '八十一首' : (bcfg ? bcfg.name : lv.boss.name);
      const bTitle = lv.bossRush ? '全部首领 · 一关连战' : (bcfg ? bcfg.title : lv.boss.title);
      $('#md-boss').textContent = bName + ' · ' + bTitle;
      const castEl = $('#md-cast');
      if (castEl) {
        const bossApp = bcfg ? bcfg.appearance : ('elite' + (lv.boss.base || 'blade').charAt(0).toUpperCase() + (lv.boss.base || 'blade').slice(1));
        const enemySet = [];
        (lv.waves || []).forEach(w => (w.enemies || []).forEach(eid => {
          if (enemySet.indexOf(eid) < 0) enemySet.push(eid);
        }));
        castEl.innerHTML = `
          <div class="md-cast-boss" title="首领 · ${bName}">
            <div class="md-cast-thumb"><canvas data-pid="${bossApp}" width="76" height="76"></canvas></div>
            <div><span class="md-cast-label">镇关首领</span><b style="font-size:12px;color:#ffe6b3">${bName}</b></div>
          </div>
          ${enemySet.length ? `<div class="md-cast-enemies">${enemySet.slice(0, 5).map(eid => `<div class="md-cast-thumb mini" title="${(D.ENEMIES[eid] && D.ENEMIES[eid].name) || eid}"><canvas data-pid="${eid}" width="60" height="60"></canvas></div>`).join('')}</div>` : ''}`;
        castEl.querySelectorAll('canvas[data-pid]').forEach(cv => {
          Portraits.draw(cv.getContext('2d'), cv.dataset.pid, cv.width, cv.height, 0.9, { focusTop: true });
        });
      }
      const reward = $('#md-reward');
      if (locked) reward.textContent = '尚未解锁';
      else if (stars >= 3) reward.textContent = '已满三星 · 再次通关固定 +1 修为点';
      else if (stars > 0) reward.textContent = '再次挑战 · 刷新星级每颗新星 +1 点（未破纪录 +1 点）';
      else if (lv.id === SQ.DATA.MAX_LEVEL) reward.textContent = '每颗新星 +1 点 · 首通万首回廊额外 +6 点';
      else if (lv.id % 9 === 0) reward.textContent = '每颗新星 +1 点 · 章节首领首通额外 +2 点，开启' + SQ.DATA.CHAPTERS[SQ.DATA.chapterOf(lv.id).id].title;
      else reward.textContent = '每颗新星 +1 修为点 · 解锁下一重';
      const cp = (lv.bossRush && !locked) ? SQ.Save.getRushCheckpoint() : null;
      const start = $('#btn-map-start');
      start.disabled = locked;
      start.style.opacity = locked ? 0.45 : 1;
      if (cp) {
        const cpChar = D.CHARACTERS[cp.charId] || D.CHARACTERS.chixiao;
        start.querySelector('b').textContent = `续战万首回廊（第 ${cp.rushCleared + 1} / 27 段）`;
        $('#map-start-sub').textContent = `${cpChar.name} · 暂存生命 ${cp.hp} · 用时 ${U.formatTime(cp.time)}`;
      } else {
        start.querySelector('b').textContent = locked ? '尚未解锁' : (stars > 0 ? '再次挑战' : '进入此关');
        $('#map-start-sub').textContent = lv.chapter + ' · ' + lv.name;
      }
      const freshBtn = $('#btn-map-fresh-rush');
      if (freshBtn) freshBtn.classList.toggle('hidden', !cp);
      this.refreshMeta();
    },

    bindMap() {
      $('#btn-map-back').addEventListener('click', () => { SQ.Audio.play('click'); this.showTitle(); });
      $('#map-char').addEventListener('click', () => { SQ.Audio.play('click'); this.showSelect('map'); });
      const mapDojo = $('#btn-map-dojo');
      if (mapDojo) mapDojo.addEventListener('click', () => { SQ.Audio.play('click'); SQ.Game.startTraining(SQ.Save.data.char, 'map'); });
      $('#btn-map-start').addEventListener('click', () => {
        const id = this.selectedLevel;
        if (id > (SQ.Save.data.unlocked || 1)) { this.toast('尚未解锁'); return; }
        const lv = D.getLevel(id);
        const charId = SQ.Save.data.char || 'chixiao';
        const hasCp = !!(lv && lv.bossRush && SQ.Save.getRushCheckpoint());
        this.hideModals();
        SQ.Audio.play('click');
        SQ.Game.startLevel(id, charId, hasCp ? { resumeRush: true } : {});
      });
      const freshBtn = $('#btn-map-fresh-rush');
      if (freshBtn) {
        freshBtn.addEventListener('click', () => {
          const id = this.selectedLevel;
          const charId = SQ.Save.data.char || 'chixiao';
          this.hideModals();
          SQ.Audio.play('click');
          SQ.Game.startLevel(id, charId, { freshRush: true });
        });
      }
      const growthBtn = $('#btn-map-growth');
      if (growthBtn) growthBtn.addEventListener('click', () => this.openGrowth('map'));
    },

    /* ───────── 修行 / 技能等级 / 洗点 ───────── */
    bindGrowth() {
      const close = () => this.closeGrowth();
      const c1 = $('#btn-growth-close');
      const c2 = $('#btn-growth-ok');
      if (c1) c1.addEventListener('click', close);
      if (c2) c2.addEventListener('click', close);
      const rg = $('#btn-result-growth');
      if (rg) rg.addEventListener('click', () => this.openGrowth('result'));
      const resetBtn = $('#btn-growth-reset');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          const spent = SQ.Save.totalSpentPoints();
          if (spent <= 0) { this.toast('尚未投入修为点'); return; }
          if (window.confirm(`确定重置全部属性、技能等级与被动吗？将免费返还 ${spent} 点修为。`)) {
            const refunded = SQ.Save.resetGrowth();
            SQ.Audio.play('pickup');
            this.renderGrowth();
            this.refreshMeta();
            this.toast(`已免费返还 ${refunded} 点修为`);
          }
        });
      }
      const list = $('#growth-list');
      if (list) {
        list.addEventListener('click', (e) => {
          const btn = e.target.closest('.gr-plus');
          if (!btn || btn.disabled) return;
          const key = btn.dataset.key;
          if (SQ.Save.spendPoint(key)) {
            SQ.Audio.play('pickup');
            this.renderGrowth();
            this.refreshMeta();
          }
        });
      }
      const skGrid = $('#growth-skills');
      if (skGrid) {
        skGrid.addEventListener('click', (e) => {
          const btn = e.target.closest('.sk-up-btn');
          if (!btn || btn.disabled) return;
          if (SQ.Save.upgradeSkill(btn.dataset.slot)) {
            SQ.Audio.play('star');
            this.renderGrowth();
            this.refreshMeta();
          }
        });
      }
      const passives = $('#passive-grid');
      if (passives) {
        passives.addEventListener('click', (e) => {
          const btn = e.target.closest('.pc-unlock');
          if (!btn || btn.disabled) return;
          if (SQ.Save.unlockPassive(btn.dataset.key)) {
            SQ.Audio.play('pickup');
            this.renderGrowth();
            this.refreshMeta();
          }
        });
      }
    },

    openGrowth(from) {
      this.growthReturn = from || 'map';
      this.renderGrowth();
      const el = $('#screen-growth');
      if (el) el.classList.add('active');
    },

    closeGrowth() {
      SQ.Audio.play('click');
      const el = $('#screen-growth');
      if (el) el.classList.remove('active');
    },

    renderGrowth() {
      const d = SQ.Save.data;
      const up = d.upgrades || { vit: 0, atk: 0, guard: 0, spirit: 0 };
      const points = d.points || 0;
      const char = D.CHARACTERS[d.char] || D.CHARACTERS.chixiao;
      const pts = $('#growth-points');
      if (pts) pts.textContent = points;
      const resetBtn = $('#btn-growth-reset');
      if (resetBtn) resetBtn.disabled = SQ.Save.totalSpentPoints() <= 0;
      const name = $('#growth-char');
      if (name) name.textContent = char.name;
      const skChar = $('#growth-skill-char');
      if (skChar) skChar.textContent = char.name;
      const info = [
        ['vit', '体', '体魄', '生命上限 +18 / 点'],
        ['atk', '拳', '拳势', '所有伤害 +4% / 点'],
        ['guard', '护', '护体', '受到伤害 -1.5% / 点'],
        ['spirit', '气', '气海', '回气效率 +2.5% / 点']
      ];
      const list = $('#growth-list');
      if (list) {
        list.innerHTML = info.map(([key, seal, title, desc]) => {
          const maxed = up[key] >= SQ.Save.MAX_UPGRADE;
          const can = points > 0 && !maxed;
          return `<div class="growth-row">
            <div class="gr-seal">${seal}</div>
            <div class="gr-copy"><b>${title}</b><span>${desc}</span></div>
            <div class="gr-rank"><b>${up[key]}</b><small>/${SQ.Save.MAX_UPGRADE}</small></div>
            <button class="gr-plus" data-key="${key}" ${can ? '' : 'disabled'} aria-label="加点 ${title}">+</button>
          </div>`;
        }).join('');
      }
      const skGrid = $('#growth-skills');
      if (skGrid) {
        const maxSk = SQ.Save.MAX_SKILL_LEVEL;
        const hasUlt2 = SQ.Save.hasUlt2();
        const u2 = char.ult2 || { glyph: '绝', name: '第二奥义' };
        const slots = [
          { slot: 's0', glyph: char.skills[0].glyph, title: char.skills[0].name, key: 'K', baseCd: char.skills[0].cd, kind: 'skill' },
          { slot: 's1', glyph: char.skills[1].glyph, title: char.skills[1].name, key: 'L', baseCd: char.skills[1].cd, kind: 'skill' },
          { slot: 's2', glyph: char.skills[2].glyph, title: char.skills[2].name, key: 'I', baseCd: char.skills[2].cd, kind: 'skill' },
          { slot: 'ult', glyph: char.ult.glyph, title: char.ult.name, key: 'U', baseCd: 0, kind: 'ult' },
          { slot: 'ult2', glyph: u2.glyph, title: u2.name, key: 'O', baseCd: 0, kind: 'ult2' }
        ];
        skGrid.innerHTML = slots.map(it => {
          const lv = SQ.Save.skillLevel(it.slot);
          const maxed = lv >= maxSk;
          const cost = SQ.Save.skillUpgradeCost(it.slot);
          const can = !maxed && points >= cost;
          const dmgBonus = (lv - 1) * (it.kind === 'ult2' ? 18 : (it.kind === 'ult' ? 14 : 12));
          let subText = '';
          if (it.kind === 'ult') {
            subText = `一奥义威力 +${dmgBonus}% · 回气 +${(lv - 1) * 2}%`;
          } else if (it.kind === 'ult2') {
            subText = `二奥义威力 +${dmgBonus}% · 气Ⅱ +${((lv - 1) * 2.5).toFixed(1).replace(/\.0$/, '')}%${hasUlt2 ? '' : '（二章解锁）'}`;
          } else {
            subText = `威力 +${dmgBonus}% · 冷却 ${Math.max(1.2, it.baseCd * (1 - (lv - 1) * 0.035)).toFixed(1)}s`;
          }
          const cls = `skill-up-card${lv > 1 ? ' leveled' : ''}${it.kind === 'ult' ? ' is-ult' : ''}${it.kind === 'ult2' ? ' is-ult2' : ''}`;
          return `<div class="${cls}">
            <div class="sk-up-seal">${it.glyph}</div>
            <div class="sk-up-copy">
              <b>${it.title} <em>Lv.${lv}</em></b>
              <span>${subText}</span>
            </div>
            <button class="sk-up-btn" data-slot="${it.slot}" ${can ? '' : 'disabled'}>${maxed ? '已满级' : cost + '点 升级'}</button>
          </div>`;
        }).join('');
      }
      const passiveDefs = D.PASSIVES || {};
      const pgrid = $('#passive-grid');
      if (pgrid) {
        pgrid.innerHTML = Object.keys(passiveDefs).map(key => {
          const def = passiveDefs[key];
          const owned = !!(d.passives && d.passives[key]);
          const can = !owned && points >= def.cost;
          return `<div class="passive-card${owned ? ' unlocked' : ''}">
            <div class="pc-seal">${def.seal}</div>
            <div class="pc-copy"><b>${def.name}</b><span>${def.desc}</span></div>
            <button class="pc-unlock" data-key="${key}" ${owned || !can ? 'disabled' : ''}>${owned ? '已解锁' : def.cost + ' 点解锁'}</button>
          </div>`;
        }).join('');
      }
      const ultLv = SQ.Save.skillLevel('ult');
      const hp = char.hp + up.vit * 18;
      const dmg = Math.round(char.damage * 100 * (1 + up.atk * 0.04));
      const def = Math.min(68, Math.round((char.defense + up.guard * 0.015 + (d.passives && d.passives.guard ? 0.08 : 0)) * 100));
      const spirit = Math.round((1 + up.spirit * 0.025 + (ultLv - 1) * 0.02) * 100);
      const preview = $('#growth-preview');
      if (preview) {
        preview.innerHTML = `
          <div><b>${hp}</b><small>生命上限<br>基础 ${char.hp} + ${up.vit * 18}</small></div>
          <div><b>${dmg}%</b><small>伤害系数<br>基础 ${Math.round(char.damage * 100)}% × ${Math.round((1 + up.atk * 0.04) * 100)}%</small></div>
          <div><b>${def}%</b><small>受伤减免<br>上限 68%</small></div>
          <div><b>${spirit}%</b><small>回气效率<br>含奥义加成</small></div>`;
      }
      const mp = $('#map-growth-points');
      if (mp) mp.textContent = points;
      const rb = $('#btn-result-growth');
      if (rb) rb.textContent = points > 0 ? `修行加点 · ${points}` : '查看修行';
      const rp = document.querySelector('#result-points span');
      if (rp) rp.textContent = `可用 ${points} 点`;
    },

    /* ───────── 战斗 HUD ───────── */
    drawAvatar(char) {
      const canvas = $('#hud-avatar-canvas');
      if (!canvas) return;
      Portraits.draw(canvas.getContext('2d'), char.id, canvas.width, canvas.height, 0.9, { focusTop: true });
    },

    drawBossHudAvatar(boss) {
      const canvas = $('#boss-hud-canvas');
      if (!canvas || !boss) return;
      const app = boss.appearance || boss.base || 'bossVoid';
      Portraits.draw(canvas.getContext('2d'), app, canvas.width, canvas.height, 0.9, { focusTop: true });
    },

    updateHUD(game, force) {
      if (!game || !game.player) return;
      const el = this.hudEls || (this.cacheHUD(), this.hudEls);
      const p = game.player;
      const c = this.hudCache;
      const zones = D.ZONE_NAMES[game.level.theme] || [];
      if (zones.length) {
        const zi = Math.min(zones.length - 1, Math.floor(p.x / game.level.width * zones.length));
        if (c.zone !== zi) {
          c.zone = zi;
          if (el.zone) {
            el.zone.textContent = zones[zi];
            el.zone.classList.remove('change');
            void el.zone.offsetWidth;
            el.zone.classList.add('change');
          }
        }
      }
      const hpPct = U.clamp(p.hp / p.maxHp, 0, 1) * 100;
      if (force || Math.abs((c.hpPct == null ? -1 : c.hpPct) - hpPct) > 0.05) {
        c.hpPct = hpPct;
        el.hpFill.style.width = hpPct + '%';
        el.hpGhost.style.width = hpPct + '%';
        el.hpText.textContent = Math.ceil(Math.max(0, p.hp)) + ' / ' + p.maxHp;
        el.hpBar.classList.toggle('low', hpPct < 30);
      }
      const enPct = U.clamp(p.energy / p.maxEnergy, 0, 1) * 100;
      const en2Pct = p.maxEnergy2 ? U.clamp((p.energy2 || 0) / p.maxEnergy2, 0, 1) * 100 : 0;
      const has2 = !!p.hasUlt2;
      const prevEn = c.enPct;
      const prevEn2 = c.en2Pct;
      if (force || Math.abs((c.enPct == null ? -1 : c.enPct) - enPct) > 0.8) {
        c.enPct = enPct;
        el.energyFill.style.width = enPct + '%';
        if (el.energyLabel) el.energyLabel.textContent = '气 ' + Math.floor(enPct);
        if (el.u1) {
          el.u1.style.setProperty('--ult-pct', enPct.toFixed(0));
          if (el.u1Pct) el.u1Pct.textContent = Math.floor(enPct) + '%';
        }
        if (prevEn != null && enPct > prevEn + 0.3 && el.energyBar) {
          el.energyBar.classList.remove('gain'); void el.energyBar.offsetWidth; el.energyBar.classList.add('gain');
        }
      }
      const ready1 = p.energy >= 100;
      if (force || ready1 !== c.ultReady) {
        c.ultReady = ready1;
        if (el.u1) el.u1.classList.toggle('ready', ready1);
      }
      if (has2) {
        if (force || Math.abs((c.en2Pct == null ? -1 : c.en2Pct) - en2Pct) > 0.8) {
          c.en2Pct = en2Pct;
          if (el.energy2Fill) el.energy2Fill.style.width = en2Pct + '%';
          if (el.energy2Label) el.energy2Label.textContent = '气Ⅱ ' + Math.floor(en2Pct);
          if (el.u2) {
            el.u2.style.setProperty('--ult-pct', en2Pct.toFixed(0));
            if (el.u2Pct) el.u2Pct.textContent = Math.floor(en2Pct) + '%';
          }
          if (prevEn2 != null && en2Pct > prevEn2 + 0.3 && el.energy2Bar) {
            el.energy2Bar.classList.remove('gain'); void el.energy2Bar.offsetWidth; el.energy2Bar.classList.add('gain');
          }
        }
      } else {
        c.en2Pct = null;
      }
      const ready2 = has2 && p.energy2 >= 100;
      if (force || ready2 !== c.ult2Ready) {
        c.ult2Ready = ready2;
        if (el.u2) el.u2.classList.toggle('ready', ready2);
      }
      if (force || has2 !== c.has2) {
        c.has2 = has2;
        if (el.energy2Bar) el.energy2Bar.classList.toggle('hidden', !has2);
        if (el.u2) el.u2.classList.toggle('hidden', !has2);
      }
      // 技能冷却
      for (let i = 0; i < 3; i++) {
        const slot = el.skills[i];
        if (!slot || !slot.btn) continue;
        const cd = p.cooldowns[i];
        const max = p.skillCd ? p.skillCd(i) : p.char.skills[i].cd;
        const frac = cd > 0 ? U.clamp(cd / max, 0, 1) : 0;
        const key = 'cd' + i;
        if (force || Math.abs((c[key] == null ? -1 : c[key]) - frac) > 0.015) {
          c[key] = frac;
          slot.btn.style.setProperty('--cd', frac);
          slot.btn.classList.toggle('cooling', cd > 0.05);
          slot.btn.classList.toggle('ready-glow', cd <= 0.05);
          if (slot.cdText) slot.cdText.textContent = cd > 0.05 ? Math.ceil(cd) : '';
        }
      }
      if (game.isTraining) {
        const dps = game.getTrainingDps ? game.getTrainingDps() : 0;
        const tot = game.trainingStats ? Math.round(game.trainingStats.total) : 0;
        const mx = game.trainingStats ? Math.round(game.trainingStats.maxHit) : 0;
        if (force || dps !== c.tpDps || tot !== c.tpTot || mx !== c.tpMax) {
          c.tpDps = dps; c.tpTot = tot; c.tpMax = mx;
          const dEl = $('#tp-dps'), tEl = $('#tp-total'), mEl = $('#tp-max');
          if (dEl) dEl.textContent = U.formatNum(dps);
          if (tEl) tEl.textContent = U.formatNum(tot);
          if (mEl) mEl.textContent = U.formatNum(mx);
        }
      }
      const score = Math.round(game.score);
      if (force || score !== c.score) {
        c.score = score;
        el.score.textContent = U.formatNum(score);
      }
      const prog = game.level ? U.clamp(p.x / game.level.width, 0, 1) * 100 : 0;
      if (force || Math.abs((c.prog == null ? -1 : c.prog) - prog) > 0.15) {
        c.prog = prog;
        el.progFill.style.width = prog + '%';
        el.progDot.style.left = prog + '%';
      }
      // 连击
      const combo = p.combo || 0;
      const showCombo = combo >= 2 && p.comboTimer > 0 && !p.dead;
      if (force || showCombo !== c.showCombo) {
        c.showCombo = showCombo;
        el.comboHud.classList.toggle('show', showCombo);
      }
      if (combo !== c.combo) {
        c.combo = combo;
        el.comboCount.textContent = combo;
        el.comboHud.classList.remove('pop');
        void el.comboHud.offsetWidth;
        el.comboHud.classList.add('pop');
      }
      // 首领血条
      const boss = game.boss;
      const bossAlive = !!(boss && !boss.dead);
      if (force || bossAlive !== c.bossAlive) {
        c.bossAlive = bossAlive;
        if (el.hud) el.hud.classList.toggle('boss-active', bossAlive);
      }
      if (bossAlive) {
        if (force || !c.bossShown || c.bossId !== boss.name) {
          c.bossShown = true;
          c.bossId = boss.name;
          el.bossHud.classList.remove('hidden');
          el.bossTitle.textContent = boss.title;
          el.bossName.textContent = boss.name;
          this.drawBossHudAvatar(boss);
          el.bossKicker.textContent = boss.elite ? '镇关首领'
            : game.levelId === 9 ? '九重之巅'
              : game.levelId === 12 ? '熔心之巅'
                : game.levelId === 15 ? '归墟尽头'
                  : game.levelId === 18 ? '霜影之巅'
                    : game.levelId === 21 ? '天外之上'
                      : '强敌现身';
        }
        const bp = U.clamp(boss.hp / boss.maxHp, 0, 1) * 100;
        if (force || Math.abs((c.bossHp == null ? -1 : c.bossHp) - bp) > 0.1) {
          c.bossHp = bp;
          el.bossHp.style.width = bp + '%';
          el.bossHpGhost.style.width = bp + '%';
        }
        const phaseText = boss.elite ? '首领' : (boss.phase2 ? '第二阶段' : '第一阶段');
        if (phaseText !== c.bossPhase) {
          c.bossPhase = phaseText;
          el.bossPhase.textContent = phaseText;
          el.bossHud.classList.toggle('phase2', !!boss.phase2);
        }
      } else if (c.bossShown) {
        c.bossShown = false;
        el.bossHud.classList.add('hidden');
      }
    },

    showLevelIntro(level) {
      const ch = D.chapterOf(level.id);
      $('#li-chapter').textContent = level.chapter + (ch.id > 1 ? ' · ' + ch.name : '');
      $('#li-name').textContent = level.name;
      $('#li-desc').textContent = level.desc;
      const el = $('#level-intro');
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
    },

    hideLevelIntro() {
      $('#level-intro').classList.remove('show');
    },

    showBossIntro(boss) {
      $('#bi-kicker').textContent = boss.elite ? '镇关首领' : '强敌现身';
      $('#bi-name').textContent = boss.name;
      $('#bi-title').textContent = boss.title;
      $('#bi-line').textContent = '「' + (boss.line || '') + '」';
      const bcv = $('#bi-portrait-canvas');
      if (bcv) {
        const app = boss.appearance || boss.base || 'bossVoid';
        Portraits.draw(bcv.getContext('2d'), app, bcv.width, bcv.height, 0.9, { focusTop: true });
      }
      const el = $('#boss-intro');
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
    },

    hideBossIntro() {
      $('#boss-intro').classList.remove('show');
    },

    showToast(text, kind) {
      const el = $('#wave-toast');
      el.textContent = text;
      el.className = 'wave-toast show' + (kind === 'boss' ? ' boss' : '');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => { el.classList.remove('show'); }, 1500);
    },

    showSkillCallout(name, sub, isUlt) {
      const el = $('#skill-callout');
      el.querySelector('b').textContent = name;
      el.querySelector('span').textContent = sub || '';
      el.classList.toggle('ult', !!isUlt);
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      clearTimeout(this._calloutTimer);
      this._calloutTimer = setTimeout(() => el.classList.remove('show'), isUlt ? 1900 : 900);
    },

    showPhase(text) {
      this.showToast('第二阶段 · ' + text, 'boss');
      this.showSkillCallout('境界提升', text, false);
    },

    showArrow(show) {
      $('#arrow-hint').classList.toggle('hidden', !show);
    },

    setTip(text, dur) {
      const el = $('#battle-tip');
      clearTimeout(this._tipTimer);
      if (!text) { el.classList.remove('show'); return; }
      el.textContent = text;
      el.classList.add('show');
      this._tipTimer = setTimeout(() => { el.classList.remove('show'); }, (dur || 4) * 1000);
    },

    showTip(text, dur) { this.setTip(text, dur); },

    toast(text, kind) {
      const el = $('#toast');
      el.textContent = text;
      el.classList.add('show');
      clearTimeout(this._toastTimer2);
      this._toastTimer2 = setTimeout(() => el.classList.remove('show'), 1300);
      SQ.Audio.play('click');
    },

    hurtFlash() {
      const el = $('#hurt-flash');
      el.classList.add('on');
      clearTimeout(this._hurtT);
      this._hurtT = setTimeout(() => el.classList.remove('on'), 110);
    },

    /* ───────── 弹窗 ───────── */
    bindModals() {
      $('#btn-help-close').addEventListener('click', () => this.closeHelp());
      $('#btn-help-ok').addEventListener('click', () => this.closeHelp());
      $('#btn-pause-resume').addEventListener('click', () => { SQ.Audio.play('click'); SQ.Game.resume(); });
      $('#btn-pause-restart').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        $('#screen-battle').classList.add('active');
        SQ.Game.paused = false;
        SQ.Game.retry();
      });
      $('#btn-pause-sound').addEventListener('click', () => {
        this.toggleSound();
        this.updateSoundUI();
      });
      $('#btn-pause-map').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.quitToMap();
      });
      $('#btn-pause').addEventListener('click', () => { SQ.Audio.play('click'); SQ.Game.togglePause(); });

      $('#btn-result-next').addEventListener('click', () => {
        SQ.Audio.play('click');
        const r = SQ.Game.result;
        if (!r) return;
        this.hideModals();
        if (r.isFinal) {
          this.showEnding();
        } else {
          SQ.Game.startLevel(r.nextLevel, SQ.Save.data.char);
        }
      });
      $('#btn-result-map').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.quitToMap();
      });
      $('#btn-over-retry').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.retry();
      });
      $('#btn-over-map').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.quitToMap();
      });
      $('#btn-ending-map').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.quitToMap();
      });
      $('#btn-ending-again').addEventListener('click', () => {
        SQ.Audio.play('click');
        this.hideModals();
        SQ.Game.startLevel(1, SQ.Save.data.char);
      });
    },

    openHelp() {
      $('#screen-help').classList.add('active');
    },

    closeHelp() {
      $('#screen-help').classList.remove('active');
    },

    showPause(show) {
      if (show) this.resetTouch();
      const el = $('#screen-pause');
      if (show) {
        $('#pause-level').textContent = SQ.Game.level ? (SQ.Game.level.chapter + ' · ' + SQ.Game.level.name) : '';
        this.updateSoundUI();
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    },

    showResult(r) {
      const el = $('#screen-result');
      el.classList.remove('active');
      void el.offsetWidth;
      const chapterEnd = !!r.chapterEnd;
      const endTitle = r.chapterTitle ? r.chapterTitle + ' · 完' : '章节 · 完';
      const endQuote = r.nextChapterTitle ? '下一章 · ' + r.nextChapterTitle : '十章至此，长夜有尽。';
      $('#result-kicker').textContent = chapterEnd ? endTitle : (r.chapter + ' · 破关');
      $('#result-title').textContent = r.levelName;
      $('#result-quote').textContent = chapterEnd ? endQuote
        : r.stars >= 3 ? '行云流水，无懈可击。'
          : r.stars === 2 ? '略有瑕疵，仍是好手。'
            : '活着走出去了，就够了。';
      const rc = $('#result-criteria');
      if (rc && r.starChecks) {
        rc.innerHTML = r.starChecks.map(c => `<div class="result-crit ${c.ok ? 'ok' : 'miss'}"><i>${c.ok ? '★' : '☆'}</i><span>${c.label}</span></div>`).join('');
      }
      $('#result-grid').innerHTML = `
        <div><small>用时</small><b>${U.formatTime(r.time)}</b></div>
        <div><small>剩余生命</small><b>${Math.round(r.hp / r.maxHp * 100)}%（${r.hp}/${r.maxHp}）</b></div>
        <div><small>最高连击</small><b>${r.maxCombo}</b></div>
        <div><small>总得分</small><b>${U.formatNum(r.score)}</b></div>
      `;
      const rp = $('#result-points');
      if (rp) {
        const tags = [];
        if (r.starGain > 0) tags.push(`新星+${r.starGain}`);
        if (r.firstBonus > 0) tags.push(`首领首通+${r.firstBonus}`);
        if (r.repeatBonus > 0) tags.push(`重战+${r.repeatBonus}`);
        rp.innerHTML = r.pointsEarned
          ? `<b>修为点 +${r.pointsEarned}（${tags.join(' · ')}）</b><span>可用 ${r.pointsTotal || 0} 点</span>`
          : '';
      }
      const gb = $('#btn-result-growth');
      if (gb) gb.textContent = (r.pointsTotal || 0) > 0 ? `修行加点 · ${r.pointsTotal}` : '查看修行';
      const ru = $('#result-unlock');
      if (ru) {
        ru.classList.toggle('hidden', !r.ult2Unlocked);
        ru.innerHTML = r.ult2Unlocked ? `新奥义解锁 <b>${r.ult2Name || '第二奥义'}</b> · 按 <kbd>O</kbd> 释放` : '';
      }
      const stars = $$('#result-stars .star');
      stars.forEach(s => s.classList.remove('on'));
      el.classList.add('active');
      stars.forEach((s, i) => {
        if (i < r.stars) setTimeout(() => { s.classList.add('on'); SQ.Audio.play('star'); }, 220 + i * 180);
      });
      const next = $('#btn-result-next');
      next.innerHTML = r.isFinal ? '观看终章 <span class="btn-arrow">→</span>'
        : chapterEnd ? '进入' + r.nextChapterTitle + ' <span class="btn-arrow">→</span>'
          : '下一重 <span class="btn-arrow">→</span>';
    },

    showGameOver(level) {
      $('#over-level').textContent = level ? level.chapter : '';
      const retryBtn = $('#btn-over-retry');
      const cp = (level && level.bossRush) ? SQ.Save.getRushCheckpoint() : null;
      if (retryBtn) {
        retryBtn.textContent = cp ? `从暂存点续战（第 ${cp.rushCleared + 1} / 27 段）` : '再战此关';
      }
      $('#screen-gameover').classList.add('active');
    },

    showEnding() {
      this.hideModals();
      const d = SQ.Save.data;
      $('#ending-stats').innerHTML = `
        <div><small>总星数</small><b>${SQ.Save.totalStars()} / ${SQ.DATA.MAX_LEVEL * 3}</b></div>
        <div><small>已破关</small><b>${d.cleared} / ${SQ.DATA.MAX_LEVEL}</b></div>
        <div><small>累计得分</small><b>${U.formatNum(d.totalScore || 0)}</b></div>
      `;
      $('#screen-ending').classList.add('active');
      SQ.Audio.music('menu', 110);
      SQ.Audio.play('victory');
      FX.flash('255,230,180', 0.2, 0.8);
    },

    /* ───────── 触控 ───────── */
    resetTouch() {
      if (this._resetStick) this._resetStick();
      $$('.act-btn.pressed').forEach(b => b.classList.remove('pressed'));
      if (SQ.Input) {
        SQ.Input.held.attack = false;
        SQ.Input.setTouch(0, 0, false);
      }
    },

    bindBattle() {
      const activeBtns = new Map();
      $$('.act-btn').forEach(btn => {
        const action = btn.dataset.action;
        const skill = btn.dataset.skill;
        const releaseBtn = () => {
          btn.classList.remove('pressed');
          if (action === 'attack') SQ.Input.held.attack = false;
          if (skill != null) SQ.Input.release('skill' + skill);
          if (action) SQ.Input.release(action);
        };
        const down = (e) => {
          e.preventDefault();
          e.stopPropagation();
          SQ.Audio.unlock();
          activeBtns.set(e.pointerId, releaseBtn);
          btn.classList.add('pressed');
          if (action === 'attack') { SQ.Input.held.attack = true; SQ.Input.press('attack'); }
          else if (action === 'jump') SQ.Input.press('jump');
          else if (action === 'ult') SQ.Input.press('ult');
          else if (action === 'ult2') SQ.Input.press('ult2');
          else if (skill != null) SQ.Input.press('skill' + skill);
        };
        btn.addEventListener('pointerdown', down, { passive: false });
        btn.addEventListener('contextmenu', e => e.preventDefault());
      });
      const endBtn = (e) => {
        const fn = activeBtns.get(e.pointerId);
        if (fn) { activeBtns.delete(e.pointerId); fn(); }
      };
      window.addEventListener('pointerup', endBtn);
      window.addEventListener('pointercancel', endBtn);
      window.addEventListener('blur', () => {
        activeBtns.forEach(fn => fn());
        activeBtns.clear();
      });
      const tp = $('#training-panel');
      if (tp) {
        tp.addEventListener('pointerdown', (e) => e.stopPropagation());
        tp.addEventListener('click', (e) => {
          const cbtn = e.target.closest('[data-tchar]');
          if (cbtn) {
            SQ.Game.switchTrainingChar(cbtn.dataset.tchar);
            return;
          }
          const obtn = e.target.closest('[data-topt]');
          if (obtn) {
            const k = obtn.dataset.topt;
            SQ.Audio.play('click');
            SQ.Game.setTrainingOpt(k, !SQ.Game.trainingOpts[k]);
            this.syncTrainingUI(SQ.Game);
            return;
          }
          if (e.target.closest('#btn-tp-reset')) {
            SQ.Audio.play('click');
            SQ.Game.resetTrainingStats();
            this.syncTrainingUI(SQ.Game);
            return;
          }
          if (e.target.closest('#btn-tp-exit')) {
            SQ.Audio.play('click');
            SQ.Game.quitToMap();
          }
        });
      }
    },

    bindTouch() {
      const zone = $('#move-zone');
      const stick = $('#joystick');
      const knob = $('#stick-knob');
      if (!zone || !stick || !knob) return;
      const S = this._stick;

      const placeStick = (cx, cy) => {
        const size = stick.offsetWidth || 124;
        S.size = size;
        const maxLeft = Math.max(12, Math.min(window.innerWidth * 0.42 - size * 0.35, window.innerWidth - size - 10));
        let left = U.clamp(cx - size / 2, 10, maxLeft);
        let top = U.clamp(cy - size / 2, Math.max(64, window.innerHeight * 0.25), window.innerHeight - size - 10);
        stick.style.left = left + 'px';
        stick.style.top = top + 'px';
        stick.style.bottom = 'auto';
        S.ox = left + size / 2;
        S.oy = top + size / 2;
      };

      const update = (cx, cy) => {
        const size = S.size || 124;
        const rad = size * 0.38;
        let dx = cx - S.ox, dy = cy - S.oy;
        const dist = Math.hypot(dx, dy);
        if (dist > rad) { dx = dx / dist * rad; dy = dy / dist * rad; }
        knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        let ax = dx / rad;
        if (Math.abs(ax) < 0.09) ax = 0;
        SQ.Input.setTouch(ax, dy / rad, true);
      };

      const reset = () => {
        S.id = null;
        stick.classList.add('idle');
        stick.classList.remove('active');
        stick.style.left = '';
        stick.style.top = '';
        stick.style.bottom = '';
        knob.style.transform = '';
        SQ.Input.setTouch(0, 0, false);
      };
      this._resetStick = reset;

      zone.addEventListener('pointerdown', (e) => {
        if (SQ.Game.paused || SQ.Game.mode !== 'battle') return;
        e.preventDefault();
        SQ.Audio.unlock();
        S.id = e.pointerId;
        stick.classList.remove('idle');
        stick.classList.add('active');
        placeStick(e.clientX, e.clientY);
        update(e.clientX, e.clientY);
      }, { passive: false });
      window.addEventListener('pointermove', (e) => {
        if (e.pointerId !== S.id) return;
        if (SQ.Game.paused || SQ.Game.mode !== 'battle') { reset(); return; }
        e.preventDefault();
        update(e.clientX, e.clientY);
      }, { passive: false });
      const end = (e) => {
        if (e.pointerId !== S.id) return;
        reset();
      };
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
      window.addEventListener('blur', reset);
      document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
    },

    toggleSound() {
      const on = SQ.Audio.toggle();
      this.updateSoundUI();
      if (on) {
        if (this.screen !== 'battle') SQ.Audio.music('menu', 110);
        SQ.Audio.play('click');
      }
    },

    updateSoundUI() {
      const on = SQ.Audio.enabled;
      const btn = $('#btn-sound');
      if (btn) {
        btn.classList.toggle('off', !on);
        btn.querySelector('.ico').textContent = on ? '♪' : '✕';
      }
      const pb = $('#btn-pause-sound');
      if (pb) pb.textContent = '音效：' + (on ? '开' : '关');
    }
  };

  SQ.UI = UI;
})();
