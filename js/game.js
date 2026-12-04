/* ═══════════════════════════════════════════════════════════
   game.js — 世界、关卡流程、相机、渲染
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;
  const FX = SQ.FX;
  const GROUND = 620;

  const Game = {
    canvas: null, ctx: null,
    dpr: 1, w: 0, h: 0,
    mode: 'menu',
    level: null, levelId: 1,
    player: null, enemies: [], boss: null,
    projectiles: [], pickups: [], hazards: [],
    bg: null,
    cam: { x: 0, y: 0 },
    score: 0, time: 0, clock: 0,
    waveIdx: 0, spawnQueue: [], spawnTimer: 0, waveClearT: 0,
    arena: null, bossStarted: false, bossDefeated: false, victoryT: 0,
    rushIndex: 0, rushWait: 0, rushCleared: 0, rushPackActive: false,
    isTraining: false, trainingReturn: 'title',
    trainingOpts: { noCd: true, infEnergy: true, dummyAttack: false },
    trainingStats: { total: 0, maxHit: 0, hits: [] },
    locked: false, paused: false,
    hitstopT: 0, freezeTime: 0, pullT: 0,
    maxCombo: 0, damageTaken: 0,
    timers: [],
    result: null,
    lastFrame: 0,
    started: false,
    deathTimer: 0,
    _shake: { x: 0, y: 0 },
    _hudT: 0,
    _lastAbility: '',

    init() {
      this.canvas = document.getElementById('game');
      this.ctx = this.canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('orientationchange', () => {
        setTimeout(() => this.resize(), 120);
        setTimeout(() => this.resize(), 360);
      });
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => this.resize());
      }
      SQ.Input.onPause = () => this.togglePause();
      SQ.game = this;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.mode === 'battle' && !this.paused && !this.locked) this.pause();
      });
      window.addEventListener('blur', () => {
        if (this.mode === 'battle' && !this.paused && !this.locked) this.pause();
      });
      requestAnimationFrame(t => this.frame(t));
    },

    resize() {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const vv = window.visualViewport;
      this.dpr = dpr;
      this.w = Math.max(320, Math.round(vv ? vv.width : window.innerWidth));
      this.h = Math.max(240, Math.round(vv ? vv.height : window.innerHeight));
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.canvas.style.width = this.w + 'px';
      this.canvas.style.height = this.h + 'px';
      if (this.ctx) {
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
      }
      const v = this.view();
      if (this.level) {
        if (this.player) this.player.x = U.clamp(this.player.x, 30, this.level.width - 30);
        if (this.arena) {
          this.cam.x = U.clamp(this.cam.x, 0, Math.max(0, this.level.width - v.w));
        }
        this.cam.y = GROUND - v.h * this.groundFrac();
      }
    },

    view() {
      const aspect = this.w / Math.max(1, this.h);
      // 竖屏手机保留足够横向视野看清前后敌人与首领；横屏手机/平板/桌面按比例平滑扩展
      let viewW;
      if (aspect < 0.85) {
        viewW = U.clamp(530 + (aspect - 0.45) * 260, 510, 650);
      } else {
        viewW = U.clamp(500 * aspect, 640, 1140);
      }
      const scale = this.w / viewW;
      return { w: viewW, h: this.h / scale, scale };
    },

    groundFrac() {
      const aspect = this.w / Math.max(1, this.h);
      // 竖屏手机抬高地面，避免底部虚拟摇杆和技能按键遮挡角色脚下与敌人
      if (aspect < 0.72) return 0.65;
      if (aspect < 1.0) return 0.72;
      return 0.78;
    },

    groundScreenY() {
      return this.h * this.groundFrac();
    },

    /* ───────── 关卡开始 ───────── */
    startLevel(levelId, charId, opts) {
      opts = opts || {};
      const level = SQ.DATA.getLevel(levelId);
      this.isTraining = false;
      this.level = level;
      this.levelId = level.id;
      this.mode = 'battle';
      this.paused = false;
      this.locked = true;
      this.score = 0;
      this.time = 0;
      this.waveIdx = 0;
      this.spawnQueue = [];
      this.spawnTimer = 0;
      this.arena = null;
      this.bossStarted = false;
      this.bossDefeated = false;
      this.victoryT = 0;
      this.rushIndex = 0;
      this.rushWait = 0;
      this.rushCleared = 0;
      this.rushPackActive = false;
      this.hitstopT = 0;
      this.freezeTime = 0;
      this.pullT = 0;
      this.maxCombo = 0;
      this.damageTaken = 0;
      this.result = null;
      this.deathTimer = 0;
      this.timers.length = 0;
      this.enemies = [];
      this.boss = null;
      this.projectiles = [];
      this.pickups = [];
      this.hazards = [];
      FX.reset();
      SQ.Input.reset();
      SQ.Input.enabled = true;

      let cp = null;
      if (level.bossRush) {
        if (opts.freshRush) SQ.Save.clearRushCheckpoint();
        else if (opts.resumeRush) cp = SQ.Save.getRushCheckpoint();
      }
      const useChar = (cp && cp.charId && SQ.DATA.CHARACTERS[cp.charId]) ? cp.charId : charId;
      const startX = cp ? Math.max(130, this.rushTrigger(cp.rushCleared) - 220) : 130;
      this.player = new SQ.Player(useChar, startX);
      this.bg = new SQ.Background(level);
      const v = this.view();
      if (cp) {
        this.rushCleared = cp.rushCleared;
        this.rushIndex = cp.rushCleared;
        this.score = cp.score || 0;
        this.time = cp.time || 0;
        this.maxCombo = cp.maxCombo || 0;
        this.damageTaken = cp.damageTaken || 0;
        this.player.hp = U.clamp(cp.hp, 1, this.player.maxHp);
        this.player.energy = U.clamp(cp.energy || 0, 0, this.player.maxEnergy);
        this.player.energy2 = U.clamp(cp.energy2 || 0, 0, this.player.maxEnergy2);
        if (this.bg && this.bg.setChapter) {
          this.bg.setChapter(Math.min(9, Math.floor(cp.rushCleared / 3) + 1));
        }
        this.cam.x = U.clamp(startX - v.w * 0.42, 0, Math.max(0, level.width - v.w));
      } else {
        this.cam.x = 0;
      }
      this.cam.y = GROUND - v.h * this.groundFrac();
      this.player.y = GROUND;

      SQ.UI.enterBattle(level, this.player);
      SQ.UI.showLevelIntro(level);
      SQ.Audio.music('battle', 104 + Math.floor((level.id - 1) / 9) * 4);

      this.schedule(cp ? 1.5 : 2.5, () => {
        if (this.mode !== 'battle') return;
        this.locked = false;
        SQ.UI.hideLevelIntro();
        if (cp) {
          SQ.UI.showToast('已续战 · 第 ' + (cp.rushCleared + 1) + ' / ' + level.rush.length + ' 段', 'boss');
          SQ.UI.showTip('已从暂存点续战，向右前行迎战下一段', 3.6);
        } else {
          SQ.UI.showTip(this.level.id === 1 ? (U.isTouch() ? '左侧摇杆移动 · 右侧按钮出招' : 'A / D 移动　空格跳跃　J 攻击') : '', 4.2);
        }
        if (this.level.bossRush) SQ.UI.showArrow(true);
      });
      this.schedule(0.4, () => { if (this.player) this.player.spawnT = 0; });
      this.updateHUD(true);
    },

    /* ───────── 演武场（练功木桩） ───────── */
    startTraining(charId, returnTo) {
      const level = {
        id: 1,
        training: true,
        chapterId: 2,
        chapter: '演武场',
        name: '练功木桩',
        desc: '自由切磋 · 连招与秒伤测试',
        theme: 'bamboo',
        width: 1120,
        par: 9999,
        waves: [],
        bossAt: 99999,
        boss: { kind: 'elite', name: '演武木桩', title: '练功木人' }
      };
      this.isTraining = true;
      this.trainingReturn = returnTo || 'title';
      this.trainingStats = { total: 0, maxHit: 0, hits: [] };
      this.level = level;
      this.levelId = 0;
      this.mode = 'battle';
      this.paused = false;
      this.locked = false;
      this.score = 0;
      this.time = 0;
      this.waveIdx = 0;
      this.spawnQueue = [];
      this.spawnTimer = 0;
      this.arena = { x: 80, w: 960 };
      this.bossStarted = false;
      this.bossDefeated = false;
      this.victoryT = 0;
      this.rushIndex = 0;
      this.rushWait = 0;
      this.rushCleared = 0;
      this.rushPackActive = false;
      this.hitstopT = 0;
      this.freezeTime = 0;
      this.pullT = 0;
      this.maxCombo = 0;
      this.damageTaken = 0;
      this.result = null;
      this.deathTimer = 0;
      this.timers.length = 0;
      this.enemies = [];
      this.boss = null;
      this.projectiles = [];
      this.pickups = [];
      this.hazards = [];
      FX.reset();
      SQ.Input.reset();
      SQ.Input.enabled = true;

      const useChar = (charId && SQ.DATA.CHARACTERS[charId]) ? charId : (SQ.Save.data.char || 'chixiao');
      this.player = new SQ.Player(useChar, 390);
      this.player.hasUlt2 = true;
      this.player.spawnT = 0;
      if (this.trainingOpts.infEnergy) {
        this.player.energy = 100;
        this.player.energy2 = 100;
      }
      const dummy = new SQ.Enemy('thug', 680, level, { isDummy: true });
      this.enemies.push(dummy);

      this.bg = new SQ.Background(level);
      const v = this.view();
      this.cam.x = U.clamp(535 - v.w / 2, 0, Math.max(0, level.width - v.w));
      this.cam.y = GROUND - v.h * this.groundFrac();
      this.player.y = GROUND;

      SQ.UI.enterBattle(level, this.player);
      SQ.Audio.music('battle', 108);
      SQ.UI.showTip('演武场已就绪 · 自由切磋、换角与测秒伤', 3.4);
      this.updateHUD(true);
    },

    switchTrainingChar(charId) {
      if (!this.isTraining || !SQ.DATA.CHARACTERS[charId] || !this.player) return;
      const oldX = this.player.x;
      const oldFacing = this.player.facing;
      const pl = new SQ.Player(charId, oldX);
      pl.facing = oldFacing;
      pl.hasUlt2 = true;
      pl.spawnT = 0;
      if (this.trainingOpts.infEnergy) { pl.energy = 100; pl.energy2 = 100; }
      this.player = pl;
      this.projectiles.length = 0;
      FX.burst(pl.x, pl.y - 54, { count: 18, color: [pl.color, pl.accent, '#ffffff'], speed: 240, life: 0.45, size: 2.8, grav: 120 });
      SQ.Audio.play('pickup');
      SQ.UI.refreshTrainingPlayer(pl);
      this.updateHUD(true);
    },

    setTrainingOpt(key, val) {
      if (!(key in this.trainingOpts)) return;
      this.trainingOpts[key] = !!val;
      if (this.player) {
        if (key === 'noCd' && val) this.player.cooldowns = [0, 0, 0];
        if (key === 'infEnergy' && val) { this.player.energy = 100; this.player.energy2 = 100; }
      }
      this.updateHUD(true);
    },

    resetTrainingStats() {
      this.trainingStats = { total: 0, maxHit: 0, hits: [] };
      if (this.player) { this.player.combo = 0; this.player.comboTimer = 0; }
      this.updateHUD(true);
    },

    getTrainingDps() {
      const hits = this.trainingStats.hits;
      if (!hits.length) return 0;
      const span = Math.max(1.0, Math.min(5.0, this.time - hits[0].t + 0.35));
      let sum = 0;
      for (let i = 0; i < hits.length; i++) sum += hits[i].dmg;
      return Math.round(sum / span);
    },

    /* ───────── 计时工具 ───────── */
    schedule(delay, fn) {
      this.timers.push({ t: delay, fn, dead: false });
    },

    inputLocked() {
      return this.locked || this.paused || this.mode !== 'battle';
    },

    togglePause() {
      if (this.mode !== 'battle') return;
      if (this.player && this.player.dead) return;
      this.paused = !this.paused;
      SQ.UI.showPause(this.paused);
      if (this.paused) SQ.Audio.play('click');
    },

    pause() {
      if (this.mode !== 'battle' || this.paused) return;
      this.paused = true;
      SQ.UI.showPause(true);
    },

    resume() {
      this.paused = false;
      SQ.UI.showPause(false);
    },

    quitToMap() {
      const wasTraining = this.isTraining;
      const ret = this.trainingReturn || 'map';
      this.isTraining = false;
      this.mode = 'menu';
      this.paused = false;
      this.player = null;
      this.level = null;
      this.bg = null;
      FX.reset();
      SQ.UI.hideBattle();
      if (wasTraining && ret === 'title') SQ.UI.showTitle();
      else SQ.UI.showMap();
      SQ.Audio.music('menu', 110);
    },

    retry() {
      const charId = this.player ? this.player.charId : SQ.Save.data.char;
      if (this.isTraining) {
        this.startTraining(charId, this.trainingReturn);
        return;
      }
      const canResume = !!(this.level && this.level.bossRush && SQ.Save.getRushCheckpoint());
      this.startLevel(this.levelId, charId, canResume ? { resumeRush: true } : {});
    },

    /* ───────── 主循环 ───────── */
    frame(t) {
      requestAnimationFrame(tt => this.frame(tt));
      const now = t || performance.now();
      let dt = (now - (this.lastFrame || now)) / 1000;
      this.lastFrame = now;
      if (!isFinite(dt) || dt <= 0) dt = 0.016;
      dt = Math.min(dt, 1 / 30);
      this.update(dt);
      this.draw(dt);
    },

    update(dt) {
      this.clock += dt;
      if (this.mode === 'battle' && !this.paused) {
        this.updateBattle(dt);
      } else if (this.mode === 'result' || this.mode === 'gameover') {
        // 结算时让特效和残影慢慢散去
        FX.update(dt * 0.6);
        this.updateCamera(dt);
      }
    },

    updateBattle(dt) {
      SQ.Input.update(dt);
      if (this.hitstopT > 0) {
        this.hitstopT -= dt;
        this.updateCamera(dt);
        this.updateHUD();
        return;
      }
      if (this.deathTimer > 0) this.deathTimer -= dt;

      // 全局计时器
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        if (tm.dead) continue;
        tm.t -= dt;
        if (tm.t <= 0) {
          tm.dead = true;
          try { tm.fn(); } catch (e) { console.error(e); }
          this.timers.splice(i, 1);
        }
      }
      this.freezeTime = Math.max(0, this.freezeTime - dt);
      if (this.player) this.player.slowT = Math.max(0, (this.player.slowT || 0) - dt);

      if (this.pullT > 0 && this.player && !this.player.dead) {
        this.pullT -= dt;
        const target = this.boss || this.player;
        const dir = Math.sign(target.x - this.player.x) || 1;
        this.player.vx += dir * 520 * dt;
      }

      if (this.player) this.player.update(dt);

      for (const e of this.enemies) e.update(dt);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dead && e.deadT > 1.8) this.enemies.splice(i, 1);
      }
      if (this.boss) this.boss.update(dt);

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.update(dt);
        if (p.dead) this.projectiles.splice(i, 1);
      }

      if (this.isTraining && this.player && !this.player.dead) {
        if (this.trainingOpts.noCd) {
          this.player.cooldowns[0] = 0;
          this.player.cooldowns[1] = 0;
          this.player.cooldowns[2] = 0;
        }
        if (this.trainingOpts.infEnergy && !this.player.ultActive) {
          this.player.energy = 100;
          this.player.energy2 = 100;
          this.player.hasUlt2 = true;
        }
        if (this.player.hp < this.player.maxHp * 0.2) {
          this.player.hp = this.player.maxHp;
        }
        const hits = this.trainingStats.hits;
        while (hits.length && this.time - hits[0].t > 5.0) hits.shift();
      }

      this.updatePickups(dt);
      this.updateHazards(dt);
      this.updateWaves(dt);
      this.updateCamera(dt);
      FX.update(dt);
      this.time += dt;
      this.updateHUD();
    },

    /* ───────── 关卡流程 ───────── */
    updateWaves(dt) {
      if (this.isTraining) return;
      if (this.level && this.level.bossRush) { this.updateBossRush(dt); return; }
      if (this.bossDefeated) {
        this.victoryT -= dt;
        return;
      }
      if (!this.arena && !this.bossStarted) {
        const level = this.level;
        if (this.waveIdx < level.waves.length) {
          const wave = level.waves[this.waveIdx];
          if (this.player.x >= wave.at) this.startWave(wave);
        } else if (this.player.x >= level.bossAt) {
          this.startBoss();
        }
      }

      if (this.arena && !this.bossStarted) {
        // 刷怪
        if (this.spawnQueue.length) {
          this.spawnTimer -= dt;
          if (this.spawnTimer <= 0 && this.countAliveEnemies() < 7) {
            this.spawnTimer = 0.48;
            const type = this.spawnQueue.shift();
            this.spawnEnemy(type);
          }
        } else if (this.waveClearT > 0) {
          this.waveClearT -= dt;
          if (this.waveClearT <= 0) this.clearWave();
        } else if (this.countAliveEnemies() === 0) {
          this.waveClearT = 0.55;
        }
      }
    },

    rushTrigger(i) {
      return this.level.firstTrigger + i * this.level.segmentGap;
    },

    updateBossRush(dt) {
      if (this.bossDefeated) {
        this.victoryT -= dt;
        return;
      }
      if (this.rushWait > 0) {
        this.rushWait -= dt;
        return;
      }
      if (this.boss || this.rushPackActive) return;
      if (!this.level.rush || this.rushIndex >= this.level.rush.length) return;
      if (this.player.x >= this.rushTrigger(this.rushIndex)) this.startRushBoss(this.rushIndex);
    },

    startRushBoss(index) {
      const level = this.level;
      const seg = level.rush[index];
      if (!seg) return;
      if (this.bg && this.bg.setChapter) {
        const chNow = Math.min(9, Math.floor(index / 3) + 1);
        this.bg.setChapter(chNow);
        if (index % 3 === 2 && chNow < 9 && this.bg.preloadChapter) {
          this.bg.preloadChapter(chNow + 1);
        }
      }
      const trigger = this.rushTrigger(index);
      const isPack = seg.kind === 'elitePack';
      const w = isPack ? 720 : 580;
      const x = U.clamp(trigger - (isPack ? 90 : 40), 0, Math.max(0, level.width - w));
      this.arena = { x, w };
      this.bossStarted = true;
      this.rushIndex = index;
      this.freezeTime = 0;
      SQ.UI.showArrow(false);
      this.cam.x = U.clamp(x + w * 0.5 - this.view().w / 2, 0, Math.max(0, level.width - this.view().w));
      SQ.Audio.music('boss', 96 + Math.min(24, (seg.chapterId - 1) * 3));
      SQ.Audio.play('roar');
      if (isPack) {
        this.rushPackActive = true;
        this.boss = null;
        this.locked = false;
        this.player.invuln = Math.max(this.player.invuln, 0.35);
        this.player.iframes = Math.max(this.player.iframes, 0.35);
        const spots = [0.58, 0.70, 0.80, 0.90];
        seg.bosses.forEach((def, k) => {
          const eb = new SQ.Boss(def, level, { rushIndex: index, rushPack: true, packSlot: k });
          eb.place(x + w * spots[k % spots.length]);
          eb.active = true;
          eb.invuln = 0.25;
          this.enemies.push(eb);
        });
        FX.flash('#ffd08a', 0.14, 0.4);
        SQ.UI.hideBossIntro();
        SQ.UI.showToast(seg.chapterTitle + ' · 镇关四首（第 ' + seg.pack + ' 批）', 'boss');
        SQ.UI.setTip('第 ' + (index + 1) + ' / ' + level.rush.length + ' 段 · 同时迎战四位镇关首领', 3.0);
      } else {
        const def = seg.bosses[0];
        this.rushPackActive = false;
        this.locked = true;
        const boss = new SQ.Boss(def, level, { rushIndex: index, rushPack: false });
        boss.place(x + w * 0.74);
        boss.active = false;
        boss.invuln = 0.2;
        this.boss = boss;
        FX.flash(boss.color, 0.16, 0.45);
        SQ.UI.showBossIntro(boss, level, false);
        this.schedule(2.5, () => {
          if (this.mode !== 'battle' || this.boss !== boss) return;
          boss.active = true;
          this.locked = false;
          this.player.invuln = 0;
          this.player.iframes = 0;
          SQ.UI.hideBossIntro();
          SQ.UI.showToast(seg.chapterTitle + '守关大首领 · ' + boss.name, 'boss');
          SQ.UI.setTip('第 ' + (index + 1) + ' / ' + level.rush.length + ' 段 · 强化大首领单挑', 3.2);
        });
      }
      this.updateHUD(true);
    },

    startWave(wave) {
      const level = this.level;
      const w = wave.width || 620;
      const x = U.clamp(wave.at - 110, 20, Math.max(20, level.width - w - 20));
      this.arena = { x, w };
      this.spawnQueue = U.shuffle(wave.enemies.slice());
      this.spawnTimer = 0.1;
      this.waveClearT = 0;
      this.waveIdx++;
      SQ.UI.showToast('第 ' + this.waveIdx + ' 波 · 敌袭', 'wave');
      SQ.UI.setTip('');
      SQ.UI.showArrow(false);
      SQ.Audio.play('wave');
    },

    clearWave() {
      const level = this.level;
      this.arena = null;
      this.waveClearT = 0;
      this.score += 120;
      SQ.UI.showToast('清剿完成', 'clear');
      SQ.UI.showArrow(this.waveIdx < level.waves.length);
      SQ.Audio.play('pickup');
      if (this.waveIdx >= level.waves.length) {
        SQ.UI.setTip('前方有强大的气息……', 5);
      }
      this.updateHUD(true);
    },

    spawnEnemy(type, xOverride) {
      const G = this;
      let x = xOverride;
      if (x == null) {
        const ar = this.arena || { x: 200, w: 600 };
        const side = Math.random() < 0.5 ? -1 : 1;
        x = side < 0 ? ar.x - 40 : ar.x + ar.w + 40;
        x = U.clamp(x, 30, this.level.width - 30);
        this.spawnSide = side;
      }
      const e = new SQ.Enemy(type, x, this.level);
      e.facing = x < this.player.x ? 1 : -1;
      e.invuln = 0.15;
      this.enemies.push(e);
      FX.ring(x, GROUND, { r0: 4, r1: 50, color: e.color, life: 0.4, width: 3, squash: 0.25, alpha: 0.7 });
      FX.dust(x, GROUND, e.facing, 4);
      if (this.enemies.length > 18) this.enemies.splice(0, this.enemies.length - 18);
      return e;
    },

    spawnMinions(n, type) {
      if (this.level && this.level.bossRush) return;
      const ar = this.arena || { x: 200, w: 600 };
      for (let i = 0; i < n; i++) {
        const x = U.clamp(ar.x + 80 + Math.random() * (ar.w - 160), ar.x + 40, ar.x + ar.w - 40);
        const e = this.spawnEnemy(type || 'thug', x);
        e.aggro = true;
      }
    },

    startBoss() {
      const level = this.level;
      const def = level.boss;
      const w = 640;
      const x = U.clamp(level.bossAt - 280, 0, Math.max(0, level.width - w));
      this.arena = { x, w };
      this.bossStarted = true;
      this.locked = true;
      this.spawnQueue = [];
      let boss;
      if (def.kind === 'elite') boss = new SQ.Boss(def, level);
      else boss = new SQ.Boss(def, level);
      boss.place(x + w * 0.74);
      boss.active = false;
      boss.invuln = 0.2;
      this.boss = boss;
      this.cam.x = U.clamp(x + w * 0.5 - this.view().w / 2, 0, Math.max(0, level.width - this.view().w));
      SQ.UI.showBossIntro(boss, level, false);
      SQ.Audio.play('roar');
      SQ.Audio.music('boss', 96 + Math.floor((level.id - 1) / 9) * 4);
      FX.flash(boss.color, 0.16, 0.5);
      this.schedule(2.7, () => {
        if (this.mode !== 'battle' || this.boss !== boss) return;
        boss.active = true;
        this.locked = false;
        SQ.UI.hideBossIntro();
        SQ.UI.showToast(boss.title + ' · ' + boss.name, 'boss');
        SQ.UI.setTip(def.kind === 'major' ? '看到起手红光就拉开距离' : '首领已现身', 4);
      });
      this.updateHUD(true);
    },

    onBossDeath(boss) {
      if (this.bossDefeated) return;
      // 第十章：万首回廊（每章 4 精英 + 4 精英 + 1 强化大首领，共 27 段）
      if (this.level && this.level.bossRush) {
        const total = this.level.rush.length;
        this.score += boss.score;
        if (this.rushPackActive && boss.rushPack) {
          const remain = this.countAliveEnemies();
          FX.text(boss.x, boss.y - 120, boss.name + ' · 击破', { color: '#ffe6ac', size: 17, life: 1.0 });
          if (remain > 0) {
            this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 10);
            this.player.energy2 = Math.min(this.player.maxEnergy2, this.player.energy2 + 10);
            SQ.UI.showToast(boss.name + ' 已破 · 余 ' + remain + ' 首', 'boss');
            this.updateHUD(true);
            return;
          }
          this.rushPackActive = false;
        }
        this.player.invuln = 999;
        this.player.iframes = 999;
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 25);
        this.player.energy2 = Math.min(this.player.maxEnergy2, this.player.energy2 + 25);
        this.locked = true;
        this.freezeTime = 1.1;
        this.projectiles.length = 0;
        FX.text(boss.x, boss.y - 130, '第 ' + (this.rushCleared + 1) + ' / ' + total + ' 段已破', { color: '#ffe6ac', size: 19, life: 1.2 });
        this.rushCleared++;
        this.rushIndex = this.rushCleared;
        if (this.rushCleared >= total) {
          SQ.Save.clearRushCheckpoint();
          this.bossDefeated = true;
          this.victoryT = 2.2;
          SQ.Audio.stopMusic();
          SQ.Audio.play('victory');
          SQ.UI.showArrow(false);
          this.schedule(2.0, () => this.finishLevel());
        } else {
          this.boss = null;
          this.bossStarted = false;
          this.arena = null;
          this.rushWait = 1.4;
          let savedCp = false;
          if (this.rushCleared % 3 === 0) {
            if (this.bg && this.bg.setChapter) {
              this.bg.setChapter(Math.min(9, Math.floor(this.rushIndex / 3) + 1));
            }
            SQ.Save.saveRushCheckpoint({
              charId: this.player.charId,
              rushCleared: this.rushCleared,
              hp: this.player.hp,
              energy: this.player.energy,
              energy2: this.player.energy2,
              score: this.score,
              time: this.time,
              maxCombo: this.maxCombo,
              damageTaken: this.damageTaken
            });
            savedCp = true;
          }
          const nextSeg = this.level.rush[this.rushIndex];
          const nextHint = savedCp
            ? ('已自动暂存（第 ' + this.rushCleared + ' / ' + total + ' 段）· 退出后可续战')
            : (nextSeg && nextSeg.kind === 'major' ? '前方守关大首领压阵 · 整备前行' : '回廊稍作喘息 · 继续向前');
          SQ.UI.showArrow(true);
          SQ.UI.showToast(savedCp ? ('第 ' + this.rushCleared + ' / ' + total + ' 段 · 已自动暂存') : ('第 ' + this.rushCleared + ' / ' + total + ' 段 · 已破'), 'boss');
          SQ.UI.setTip(nextHint, savedCp ? 3.2 : 2.4);
          this.schedule(1.1, () => {
            if (this.mode !== 'battle') return;
            this.locked = false;
            this.player.invuln = 0;
            this.player.iframes = 0;
            SQ.UI.hideBossIntro();
          });
        }
        this.updateHUD(true);
        return;
      }
      this.bossDefeated = true;
      this.victoryT = 2.2;
      this.score += boss.score;
      this.player.invuln = 999;
      this.locked = true;
      this.freezeTime = 4;
      this.projectiles.length = 0;
      for (const e of this.enemies) {
        if (!e.dead) {
          e.hitstun = 99;
          e.vx = 0;
        }
      }
      SQ.Audio.stopMusic();
      SQ.Audio.play('victory');
      SQ.UI.showArrow(false);
      for (let i = 0; i < 6; i++) {
        this.schedule(0.1 + i * 0.18, () => {
          FX.burst(boss.x + U.rand(-90, 90), boss.y - U.rand(30, 130), {
            count: 22, color: ['#ffd98a', '#ffffff', boss.color], speed: 380, life: 0.9, size: 3.4, grav: 300, shape: 'shard'
          });
        });
      }
      this.schedule(2.0, () => this.finishLevel());
    },

    finishLevel() {
      if (this.mode !== 'battle') return;
      const level = this.level;
      const p = this.player;
      const hpRatio = p.hp / p.maxHp;
      const okClear = true;
      const okStar2 = hpRatio >= 0.30;
      const okStar3 = hpRatio >= 0.75 && this.time <= level.par;
      const stars = okStar3 ? 3 : (okStar2 ? 2 : 1);
      const hadUlt2 = SQ.Save.hasUlt2();
      const timeBonus = Math.max(0, Math.round((level.par - this.time) * 28));
      const hpBonus = Math.round(p.hp * 7);
      const starBonus = stars * 380;
      this.score += timeBonus + hpBonus + starBonus;
      const result = {
        levelId: level.id,
        levelName: level.name,
        chapter: level.chapter,
        stars,
        starChecks: [
          { ok: okClear, label: '成功通关本关' },
          { ok: okStar2, label: '剩余生命 ≥ 30%' },
          { ok: okStar3, label: `剩余生命 ≥ 75% 且用时 ≤ ${U.formatTime(level.par)}` }
        ],
        time: this.time,
        score: this.score,
        hp: Math.max(0, Math.round(p.hp)),
        maxHp: p.maxHp,
        maxCombo: this.maxCombo,
        damageTaken: Math.round(this.damageTaken),
        isFinal: level.id === SQ.DATA.MAX_LEVEL,
        chapterEnd: level.id % 9 === 0,
        chapterTitle: SQ.DATA.chapterOf(level.id).title,
        chapterName: SQ.DATA.chapterOf(level.id).name,
        nextChapter: level.id % 9 === 0 && level.id < SQ.DATA.MAX_LEVEL ? SQ.DATA.chapterOf(level.id).id + 1 : null,
        nextChapterTitle: level.id % 9 === 0 && level.id < SQ.DATA.MAX_LEVEL ? SQ.DATA.CHAPTERS[SQ.DATA.chapterOf(level.id).id].title : null,
        nextLevel: Math.min(SQ.DATA.MAX_LEVEL, level.id + 1),
        unlockedNext: level.id < SQ.DATA.MAX_LEVEL
      };
      // 修为点结算：新获星级(每颗新星+1) + 章节大首领首通(+2 / 万首回廊+6)；无新星重战保底 +1
      const prevStars = SQ.Save.starsOf(level.id);
      const isFirstClear = prevStars === 0;
      const starGain = Math.max(0, stars - prevStars);
      const firstBonus = isFirstClear ? (level.bossRush ? 6 : (level.id % 9 === 0 ? 2 : 0)) : 0;
      const repeatBonus = (!isFirstClear && starGain === 0) ? 1 : 0;
      const pointsEarned = starGain + firstBonus + repeatBonus;
      SQ.Save.addPoints(pointsEarned);
      result.pointsEarned = pointsEarned;
      result.firstClear = isFirstClear;
      result.starGain = starGain;
      result.firstBonus = firstBonus;
      result.repeatBonus = repeatBonus;
      result.pointsTotal = SQ.Save.data.points;
      SQ.Save.recordClear(level.id, stars, this.time, this.score);
      if (level.id === SQ.DATA.MAX_LEVEL) SQ.Save.data.ending = true;
      if (level.id === 18 && !hadUlt2) {
        result.ult2Unlocked = true;
        result.ult2Name = p.char.ult2 ? p.char.ult2.name : '第二奥义';
      }
      SQ.Save.save();
      this.result = result;
      this.mode = 'result';
      this.paused = false;
      SQ.Input.reset();
      SQ.UI.showResult(result);
      SQ.UI.refreshMeta();
    },

    onEnemyKilled(e) {
      this.score += e.score || 40;
      this.updateHUD(true);
    },

    onPlayerHurt(pl, dmg) {
      this.damageTaken += dmg;
      SQ.UI.hurtFlash();
      FX.flash('190,40,30', 0.16, 0.3);
      FX.addShake(7);
      this.hitstopT = Math.max(this.hitstopT, 0.05);
    },

    onPlayerDeath() {
      if (this.deathTimer > 0 || this.mode !== 'battle') return;
      this.deathTimer = 2.2;
      this.locked = true;
      SQ.Audio.stopMusic();
      SQ.Audio.play('defeat');
      FX.flash('120,20,20', 0.35, 0.9);
      SQ.UI.showArrow(false);
      this.schedule(2.0, () => {
        if (this.mode !== 'battle') return;
        this.mode = 'gameover';
        this.paused = false;
        SQ.UI.showGameOver(this.level);
      });
    },

    onUltStart(pl, ultDef) {
      const ult = ultDef || pl.char.ult;
      this.freezeTime = Math.max(this.freezeTime, 0.55);
      this.hitstopT = Math.max(this.hitstopT, 0.1);
      FX.flash(pl.color, 0.24, 0.4);
      FX.addShake(9);
      SQ.UI.showSkillCallout(ult.name, pl.char.name + ' · 奥义', true);
      SQ.UI.setTip('', 0);
      this.updateHUD(true);
    },

    showSkill(name, sub, isUlt) {
      SQ.UI.showSkillCallout(name, sub, isUlt);
    },

    showPhase(text) {
      SQ.UI.showPhase(text);
    },

    toastShort(text, kind) {
      SQ.UI.toast(text, kind);
    },

    recordMaxCombo(n) {
      if (n > this.maxCombo) this.maxCombo = n;
    },

    flash(color, alpha, dur) {
      FX.flash(color, alpha, dur);
    },

    shake(n) { FX.addShake(n); },
    hitstop(t) { this.hitstopT = Math.max(this.hitstopT, t); },
    freezeEnemies(t) { this.freezeTime = Math.max(this.freezeTime, t); },

    /* ───────── 战斗接口（供实体调用） ───────── */
    aliveEnemies() {
      return this.enemies.filter(e => !e.dead);
    },

    countAliveEnemies() {
      let n = 0;
      for (let i = 0; i < this.enemies.length; i++) if (!this.enemies[i].dead) n++;
      return n;
    },

    playerBounds() {
      if (this.arena) {
        return { min: this.arena.x + 46, max: this.arena.x + this.arena.w - 46 };
      }
      return { min: 30, max: this.level ? this.level.width - 40 : 3000 };
    },

    bounds() {
      return this.arena ? { min: this.arena.x + 20, max: this.arena.x + this.arena.w - 20 }
        : { min: 20, max: this.level ? this.level.width - 20 : 3000 };
    },

    hurtEnemy(e, dmg, opts) {
      if (!e || e.dead) return 0;
      const real = e.takeDamage(dmg, opts);
      if (real > 0) {
        if (this.isTraining) {
          this.trainingStats.total += real;
          if (real > this.trainingStats.maxHit) this.trainingStats.maxHit = real;
          this.trainingStats.hits.push({ t: this.time, dmg: real });
        }
        this.score += Math.round(real * 0.6);
        // 命中充能：基础气 + 低比例伤害加成，单次上限 4.2 点；避免几刀就满大招
        this.player.gainEnergy(Math.min(4.2, 0.7 + real * 0.05));
        if (this.player.passives && this.player.passives.lifesteal) {
          this.player.lifesteal(real * 0.12);
        }
        this.maxCombo = Math.max(this.maxCombo, this.player.combo);
        SQ.Audio.play(opts && opts.heavy ? 'heavy' : 'hit');
        if (e.isBoss) this.shake(4);
      }
      return real;
    },

    hurtEnemiesInRadius(x, y, r, dmg, opts) {
      opts = opts || {};
      let hits = 0;
      const targets = this.aliveEnemies().slice();
      if (this.boss && !this.boss.dead) targets.push(this.boss);
      for (const e of targets) {
        if (e.dead) continue;
        const ey = e.y - 50 * (e.scale || 1);
        const er = (e.isBoss ? 34 : 24) * (e.scale || 1);
        if (U.dist(x, y, e.x, ey) < r + er) {
          const dir = Math.sign(e.x - x) || 1;
          const real = this.hurtEnemy(e, dmg, Object.assign({}, opts, { dir }));
          if (real > 0) hits++;
        }
      }
      return hits;
    },

    hurtPlayer(dmg, srcX, opts) {
      if (!this.player || this.player.dead) return 0;
      return this.player.takeDamage(dmg, srcX, opts);
    },

    damagePlayerInRadius(x, r, dmg, opts) {
      const p = this.player;
      if (!p || p.dead) return 0;
      if (Math.abs(p.x - x) < r + 20 && p.y > GROUND - 130) return this.hurtPlayer(dmg, x, opts);
      return 0;
    },

    spawnProjectile(o) {
      const p = new SQ.Projectile(o);
      this.projectiles.push(p);
      return p;
    },

    spawnShockwave(x, dir, opts) {
      opts = opts || {};
      return this.spawnProjectile({
        x: U.clamp(x + dir * 30, 20, this.level.width - 20), y: GROUND - 14,
        vx: dir * (opts.speed || 560), vy: 0, r: opts.big ? 46 : 34,
        damage: opts.damage || 10, owner: opts.owner || 'player',
        life: opts.life || 1.9, color: opts.color || '#ffd08a',
        type: 'shockwave', pierce: 99, big: !!opts.big, knock: 220, heavy: true
      });
    },

    spawnFirePillar(x, damage, hostile) {
      const G = this;
      const height = U.rand(200, 280);
      FX.custom((ctx, p) => {
        const k = 1 - p;
        const grow = U.easeOutCubic(Math.min(1, k * 4));
        const fade = p < 0.3 ? p / 0.3 : 1;
        const w = 40 * grow;
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(x, GROUND, x, GROUND - height);
        grad.addColorStop(0, U.hexToRgba(hostile ? '#ff6a2a' : '#ffb04a', 0.65 * fade));
        grad.addColorStop(0.45, U.hexToRgba('#ff7a33', 0.32 * fade));
        grad.addColorStop(1, 'rgba(255,220,150,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.5, GROUND);
        for (let i = 0; i <= 6; i++) {
          const yy = GROUND - (height * i / 6) * grow;
          const wob = Math.sin(this.clock * 18 + i * 1.7 + x) * w * 0.22;
          ctx.lineTo(x - w * (0.5 - i * 0.06) + wob, yy);
        }
        for (let i = 6; i >= 0; i--) {
          const yy = GROUND - (height * i / 6) * grow;
          const wob = Math.cos(this.clock * 16 + i * 1.3 + x) * w * 0.22;
          ctx.lineTo(x + w * (0.5 - i * 0.06) + wob, yy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,200,' + (0.5 * fade) + ')';
        ctx.beginPath();
        ctx.ellipse(x, GROUND, w * 1.2, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }, 0.75);
      FX.ring(x, GROUND, { r0: 6, r1: 84, color: '#ffb04a', life: 0.35, width: 5, squash: 0.3 });
      FX.burst(x, GROUND - 8, { count: 24, color: ['#ff7a33', '#ffd08a', '#ffb04a'], speed: 380, life: 0.6, size: 3.4, grav: 300, lift: 200 });
      this.shake(6);
      SQ.Audio.play('fire');
      if (hostile) {
        this.damagePlayerInRadius(x, 58, damage, { knock: 260 });
      } else {
        this.hurtEnemiesInRadius(x, GROUND - 45, 66, damage, { heavy: true, knock: 230, launch: -260, source: 'player', hitstop: 0.05 });
      }
    },

    spawnSwordRain(x, damage, big) {
      const startY = this.cam.y - 140;
      const dur = 0.34;
      const col = '#a8fff4';
      FX.custom((ctx, p) => {
        const k = 1 - p;
        const yy = U.lerp(startY, GROUND - 4, U.easeInCubic(k));
        ctx.globalCompositeOperation = 'lighter';
        // 剑身
        const bladeLen = big ? 150 : 120;
        const grad = ctx.createLinearGradient(x, yy - bladeLen, x, yy);
        grad.addColorStop(0, 'rgba(95,227,207,0)');
        grad.addColorStop(0.55, 'rgba(140,255,240,0.55)');
        grad.addColorStop(1, 'rgba(235,255,252,0.95)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - 2.5, yy - bladeLen, 5, bladeLen);
        ctx.strokeStyle = 'rgba(220,255,250,0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x, yy - bladeLen);
        ctx.lineTo(x, yy);
        ctx.stroke();
        // 剑尖
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x, yy + 12);
        ctx.lineTo(x - 7, yy - 6);
        ctx.lineTo(x + 7, yy - 6);
        ctx.closePath();
        ctx.fill();
        // 尾迹
        ctx.fillStyle = 'rgba(120,240,225,0.16)';
        ctx.fillRect(x - 16, yy - bladeLen * 0.75, 32, bladeLen * 0.75);
      }, dur);
      this.schedule(dur, () => {
        FX.ring(x, GROUND, { r0: 6, r1: big ? 110 : 82, color: col, life: 0.36, width: 5, squash: 0.32 });
        FX.ring(x, GROUND - 30, { r0: 4, r1: 60, color: '#eafffb', life: 0.24, width: 3 });
        FX.burst(x, GROUND - 6, { count: 24, color: ['#5fe3cf', '#c6fff5', '#ffffff'], speed: 380, life: 0.55, size: 3, grav: 700, shape: 'shard' });
        FX.slash(x, GROUND - 26, { r: 80, a0: -0.35, a1: 0.35, dir: 1, color: '#eafffb', life: 0.2, width: 7 });
        // 地面剑痕
        FX.custom((c2, p2) => {
          c2.globalCompositeOperation = 'lighter';
          c2.strokeStyle = 'rgba(150,255,240,' + (p2 * 0.6) + ')';
          c2.lineWidth = 2;
          c2.beginPath();
          c2.moveTo(x, GROUND - 2); c2.lineTo(x, GROUND + 6);
          c2.stroke();
        }, 0.8);
        this.hurtEnemiesInRadius(x, GROUND - 45, big ? 84 : 66, damage, { heavy: true, knock: 160, source: 'player', hitstop: 0.035 });
        this.shake(6);
        SQ.Audio.play('wind');
      });
    },

    spawnFallingRock(x, damage) {
      const startY = this.cam.y - 120;
      this.spawnProjectile({
        x, y: startY, vx: U.rand(-10, 10), vy: 1100, gravity: 900,
        r: 26, damage, owner: 'player', life: 4, color: '#e0b05c',
        type: 'meteor', blast: 96, knock: 260
      });
      // 预警圈
      FX.ring(x, GROUND, { r0: 46, r1: 14, color: '#e0b05c', life: 0.5, width: 2, squash: 0.25, alpha: 0.7 });
      FX.ring(x, GROUND, { r0: 10, r1: 46, color: '#ffe6ac', life: 0.8, width: 1.2, squash: 0.25, alpha: 0.4 });
    },

    spawnMeteor(x, damage, fire, ice) {
      this.spawnProjectile({
        x, y: this.cam.y - 120, vx: 0, vy: 760, gravity: 700,
        r: fire ? 20 : 14, damage, owner: 'enemy', life: 4,
        color: fire ? '#ff8a3a' : (ice ? '#bff0ff' : '#c9a6ff'),
        type: fire ? 'meteor' : (ice ? 'ice' : 'meteor'), blast: 66, knock: 200
      });
      FX.ring(x, GROUND, { r0: 8, r1: 60, color: fire ? '#ff8a3a' : '#c9a6ff', life: 0.5, width: 2, squash: 0.28, alpha: 0.7 });
    },

    spawnIceZones(n, damage) {
      const ar = this.arena || { x: 200, w: 600 };
      for (let i = 0; i < n; i++) {
        const x = ar.x + 80 + Math.random() * (ar.w - 160);
        this.hazards.push({ x, t: 4.5, max: 4.5, damage, tick: 0.6 });
      }
      this.toastShort('冰面 · 减速', 'boss');
    },

    updateHazards(dt) {
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const h = this.hazards[i];
        h.t -= dt;
        h.tick -= dt;
        if (h.t <= 0) { this.hazards.splice(i, 1); continue; }
        const p = this.player;
        if (p && !p.dead && Math.abs(p.x - h.x) < 62 && h.tick <= 0) {
          h.tick = 0.7;
          p.slowT = Math.max(p.slowT || 0, 0.6);
          if (p.invuln <= 0) this.hurtPlayer(h.damage, h.x, { knock: 40 });
        }
      }
    },

    telegraphBeam(x, y, dir, dur) {
      const G = this;
      FX.custom((ctx, p) => {
        const a = 0.25 + 0.25 * Math.sin(this.clock * 22);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(200,150,255,' + a + ')';
        ctx.lineWidth = 2;
        ctx.setLineDash([16, 10]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dir * 1400, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(200,150,255,' + (a * 0.35) + ')';
        ctx.fillRect(Math.min(x, x + dir * 1400), y - 2, Math.abs(dir * 1400), 4);
      }, dur);
    },

    fireBeam(x, y, dir, damage) {
      const G = this;
      const len = 1400;
      FX.custom((ctx, p) => {
        const k = 1 - p;
        const grow = U.easeOutCubic(Math.min(1, k * 6));
        const fade = Math.min(1, p * 2.4);
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(x, y, x + dir * len, y);
        grad.addColorStop(0, 'rgba(230,210,255,' + 0.9 * fade + ')');
        grad.addColorStop(0.6, 'rgba(160,110,255,' + 0.5 * fade + ')');
        grad.addColorStop(1, 'rgba(120,80,220,0)');
        ctx.fillStyle = grad;
        const h = 22 * grow;
        ctx.fillRect(Math.min(x, x + dir * len), y - h / 2, Math.abs(dir * len), h);
        ctx.fillStyle = 'rgba(255,255,255,' + 0.7 * fade + ')';
        ctx.fillRect(Math.min(x, x + dir * len), y - 2.5, Math.abs(dir * len), 5);
      }, 0.45);
      const p = this.player;
      if (p && !p.dead) {
        const onLine = Math.abs((p.y - 55) - y) < 62 && (dir > 0 ? p.x > x : p.x < x) && Math.abs(p.x - x) < len;
        if (onLine) this.hurtPlayer(damage, x, { knock: 280 });
      }
      this.shake(12);
      FX.flash('180,140,255', 0.14, 0.35);
      SQ.Audio.play('explode');
    },

    startVoidPull(dur) {
      this.pullT = dur;
      FX.flash('80,40,120', 0.12, 0.4);
    },

    spawnPickup(x, y, type) {
      this.pickups.push({ x, y, vy: -220, type, life: 12, phase: Math.random() * 6 });
    },

    updatePickups(dt) {
      const p = this.player;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const it = this.pickups[i];
        it.life -= dt;
        it.vy += 900 * dt;
        it.y += it.vy * dt;
        if (it.y > GROUND - 18) { it.y = GROUND - 18; it.vy = 0; }
        it.phase += dt;
        if (!p || p.dead) continue;
        if (U.dist(it.x, it.y, p.x, p.y - 50) < 44) {
          if (it.type === 'heal') p.heal(Math.round(p.maxHp * 0.1));
          FX.burst(it.x, it.y, { count: 12, color: it.type === 'heal' ? ['#8ef0b8', '#ffffff'] : ['#ffd98a', '#ffffff'], speed: 200, life: 0.5, size: 2.4, grav: -40 });
          SQ.Audio.play('pickup');
          this.pickups.splice(i, 1);
          continue;
        }
        if (it.life <= 0) this.pickups.splice(i, 1);
      }
    },

    /* ───────── 相机 / HUD ───────── */
    updateCamera(dt) {
      if (!this.level) return;
      const v = this.view();
      let targetX;
      if (this.arena) {
        const ar = this.arena;
        let focusX = this.player ? this.player.x : ar.x + ar.w / 2;
        if (this.boss && !this.boss.dead) {
          focusX = (focusX + this.boss.x) / 2;
        } else {
          const foes = this.aliveEnemies();
          if (foes.length && v.w < ar.w + 40) {
            const near = foes
              .map(e => ({ e, d: Math.abs(e.x - this.player.x) }))
              .sort((a, b) => a.d - b.d)
              .slice(0, 3);
            let sx = 0;
            for (const n of near) sx += n.e.x;
            focusX = this.player.x * 0.68 + (sx / near.length) * 0.32;
          }
        }
        if (v.w >= ar.w + 20) targetX = ar.x + ar.w / 2 - v.w / 2;
        else {
          const minX = ar.x - 30;
          const maxX = ar.x + ar.w + 30 - v.w;
          targetX = U.clamp(focusX - v.w / 2, minX, maxX);
        }
      } else {
        targetX = (this.player ? this.player.x : 0) - v.w * 0.42;
      }
      targetX = U.clamp(targetX, 0, Math.max(0, this.level.width - v.w));
      this.cam.x = U.damp(this.cam.x, targetX, 7.5, dt);
      this.cam.y = GROUND - v.h * this.groundFrac();
    },

    updateHUD(force) {
      this._hudT = (this._hudT || 0) + 1;
      if (SQ.UI && SQ.UI.updateHUD) SQ.UI.updateHUD(this, force);
    },

    /* ───────── 渲染 ───────── */
    draw(dt) {
      if (!this.level || !this.player) return;
      const ctx = this.ctx;
      const v = this.view();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);

      if (this.bg) this.bg.draw(ctx, this.w, this.h, this.cam, v.scale, dt);

      const sh = FX.shakeOffset();
      ctx.setTransform(
        this.dpr * v.scale, 0, 0, this.dpr * v.scale,
        (sh.x - this.cam.x * v.scale) * this.dpr,
        (sh.y - this.cam.y * v.scale) * this.dpr
      );

      // 地面危险区
      for (const h of this.hazards) {
        const a = Math.min(1, h.t / 1.5) * 0.5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(h.x, GROUND - 8, 4, h.x, GROUND - 8, 60);
        g.addColorStop(0, 'rgba(170,240,255,' + (a * 0.5) + ')');
        g.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(h.x, GROUND - 4, 62, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 掉落物
      for (const it of this.pickups) this.drawPickup(ctx, it);

      // 敌人
      for (const e of this.enemies) {
        if (!e.dead) this.drawEnemyShadowUI(ctx, e);
        e.draw(ctx);
      }

      if (this.boss) this.boss.draw(ctx);

      if (this.player) {
        // 受伤闪白
        this.player.draw(ctx);
      }

      // 投射物
      for (const p of this.projectiles) p.draw(ctx);

      // 特效（残影/粒子/飘字）
      FX.drawWorld(ctx);

      // 前摇提示
      for (const e of this.enemies) {
        if (!e.dead && e.state === 'windup') this.drawTelegraph(ctx, e);
      }
      if (this.boss && this.boss.active && !this.boss.dead) {
        if (this.boss.ability) {
          const ab = this.boss.ability;
          if (ab.name === 'scythe' || ab.name === 'beam' || ab.name === 'erupt') {
            // 首领起手的地面警示
            const a = 0.15 + 0.12 * Math.sin(this.clock * 18);
            ctx.save();
            ctx.strokeStyle = 'rgba(255,120,90,' + a + ')';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(this.boss.x, GROUND, 80 + Math.sin(this.clock * 6) * 6, 16, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 虚空牵引视觉
      if (this.pullT > 0 && this.boss && !this.boss.dead) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(200,150,255,0.3)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const k = (this.clock * 0.6 + i * 0.25) % 1;
          const sx = U.lerp(this.player.x, this.boss.x, k);
          const sy = U.lerp(this.player.y - 50, this.boss.y - 70, k);
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + k * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 屏幕空间：前景剪影与光效
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.bg && this.bg.drawForeground) this.bg.drawForeground(ctx, this.w, this.h, this.cam, v.scale);
      FX.drawOverlay(ctx, this.w, this.h);
      this.drawScreenFX(ctx);
    },

    drawEnemyShadowUI(ctx, e) {
      if (e.dead) return;
      if (e.isBoss) {
        const w = 78;
        const x = e.x - w / 2;
        const y = e.y - 122 * e.scale;
        ctx.save();
        ctx.font = '700 12px "Songti SC","STSong",serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe6b3';
        ctx.strokeStyle = 'rgba(0,0,0,0.82)';
        ctx.lineWidth = 3;
        ctx.strokeText(e.name, e.x, y - 6);
        ctx.fillText(e.name, e.x, y - 6);
        ctx.fillStyle = 'rgba(16,5,5,0.82)';
        ctx.fillRect(x - 1, y - 1, w + 2, 7);
        ctx.fillStyle = e.phase2 ? '#ff5247' : '#ff9a4a';
        ctx.fillRect(x, y, w * U.clamp(e.hp / e.maxHp, 0, 1), 5);
        ctx.restore();
        return;
      }
      if (e.hpShow > 0 && e.hp < e.maxHp) {
        const w = 52 * Math.max(1, e.scale * 0.8);
        const x = e.x - w / 2;
        const y = e.y - 118 * e.scale;
        ctx.save();
        ctx.fillStyle = 'rgba(16,5,5,0.72)';
        ctx.fillRect(x - 1, y - 1, w + 2, 5);
        ctx.fillStyle = 'rgba(255,120,96,0.92)';
        ctx.fillRect(x, y, w * U.clamp(e.hp / e.maxHp, 0, 1), 3);
        ctx.restore();
      }
    },

    drawTelegraph(ctx, e) {
      const t = this.clock;
      const y = e.y - 134 * e.scale;
      ctx.save();
      const a = 0.45 + 0.35 * Math.sin(t * 20);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ff6a4a';
      ctx.font = '700 20px "Songti SC",serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', e.x, y);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,90,60,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y - 2, 34, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },

    drawPickup(ctx, it) {
      const bob = Math.sin(it.phase * 3) * 4;
      const col = it.type === 'heal' ? '#8ef0b8' : '#ffd98a';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(it.x, it.y + bob, 2, it.x, it.y + bob, 26);
      g.addColorStop(0, U.hexToRgba(col, 0.45));
      g.addColorStop(1, U.hexToRgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(it.x, it.y + bob, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(it.x, it.y + bob, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a1016';
      ctx.font = '700 9px "PingFang SC",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.type === 'heal' ? '愈' : '气', it.x, it.y + bob + 0.5);
      ctx.restore();
    },

    drawScreenFX(ctx) {
      // 低血量红边
      if (this.player && !this.player.dead && this.mode === 'battle') {
        const ratio = this.player.hp / this.player.maxHp;
        if (ratio < 0.3) {
          const a = (0.3 - ratio) * 0.9 + Math.sin(this.clock * 5) * 0.04;
          const g = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.7);
          g.addColorStop(0, 'rgba(120,10,10,0)');
          g.addColorStop(1, 'rgba(150,20,15,' + Math.max(0, a) + ')');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, this.w, this.h);
        }
      }
    }
  };

  Game.GROUND = GROUND;
  SQ.Game = Game;
  SQ.GROUND_Y = GROUND;
})();
