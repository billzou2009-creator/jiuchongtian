/* ═══════════════════════════════════════════════════════════
   entities.js — 玩家 / 敌人 / 首领 / 投射物
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;
  const U = SQ.U;
  const FX = SQ.FX;
  const GROUND = SQ.GROUND_Y || 620;
  const GRAV = 2600;

  function circleRect(cx, cy, r, x, y, w, h) {
    const nx = U.clamp(cx, x, x + w);
    const ny = U.clamp(cy, y, y + h);
    return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) <= r * r;
  }

  /* ═══════════════════ 玩家 ═══════════════════ */
  class Player {
    constructor(charId, x) {
      const ch = SQ.DATA.CHARACTERS[charId] || SQ.DATA.CHARACTERS.chixiao;
      this.char = ch;
      this.charId = ch.id;
      this.isPlayer = true;
      this.appearance = ch.id;
      this.color = ch.color;
      this.accent = ch.accent;
      this.scale = 1.08;
      this.strokeWidth = 6.3;
      this.x = x;
      this.y = GROUND;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      const up = (SQ.Save && SQ.Save.upgrades) ? SQ.Save.upgrades() : { vit: 0, atk: 0, guard: 0, spirit: 0 };
      const pas = (SQ.Save && SQ.Save.passives) ? SQ.Save.passives() : {};
      const sl = (SQ.Save && SQ.Save.skillLevels) ? SQ.Save.skillLevels() : { s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 };
      this.up = up;
      this.passives = pas;
      this.skillLevels = sl;
      this.baseMaxHp = ch.hp;
      this.maxHp = ch.hp + up.vit * 18;
      this.hp = this.maxHp;
      this.damage = ch.damage * (1 + up.atk * 0.04);
      this.guard = up.guard * 0.015;
      this.spirit = 1 + up.spirit * 0.025 + Math.max(0, (sl.ult || 1) - 1) * 0.02;
      this.spirit2 = 1 + Math.max(0, (sl.ult2 || 1) - 1) * 0.025;
      this.crit = ch.crit + (pas.crit ? 0.10 : 0);
      this.moveSpeed = ch.speed * (1 + (pas.speed ? 0.10 : 0));
      this._lsT = 0;
      this._lsAcc = 0;
      this._enGainT = 0;
      this._en2GainT = 0;
      this.hasUlt2 = (SQ.Save && SQ.Save.hasUlt2) ? SQ.Save.hasUlt2() : false;
      this.energy2 = 0;
      this.maxEnergy2 = 100;
      this.energy = 0;
      this.maxEnergy = 100;
      this.anim = 'idle';
      this.animTime = 0;
      this.animDur = 0;
      this.comboIndex = 0;
      this.phase = Math.random() * 6;
      this.action = null;
      this.timers = [];
      this.cooldowns = [0, 0, 0];
      this.comboStep = 0;
      this.comboGrace = 0;
      this.onGround = true;
      this.jumps = 0;
      this.maxJumps = 2;
      this.landT = 0;
      this.currentSkillId = '';
      this.invuln = 1.0;
      this.iframes = 0;
      this.hurtFlash = 0;
      this.hitstun = 0;
      this.shield = 0;
      this.shieldTime = 0;
      this.dead = false;
      this.deadT = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.damageDone = 0;
      this.dustT = 0;
      this.trailT = 0;
      this.sparkleT = 0;
      this.ultActive = false;
      this.chargeGlow = 0;
      this.spawnT = 0.6;
      this.scoredWave = 0;
    }

    skillLevel(i) {
      const sl = this.skillLevels || { s0: 1, s1: 1, s2: 1, ult: 1, ult2: 1 };
      return U.clamp(sl['s' + i] || 1, 1, 10);
    }
    skillDmgMul(i) {
      return 1 + (this.skillLevel(i) - 1) * 0.12;
    }
    skillCd(i) {
      const sk = this.char.skills[i];
      const base = sk ? sk.cd : 4;
      return Math.max(1.2, +(base * (1 - (this.skillLevel(i) - 1) * 0.035)).toFixed(2));
    }
    ultLevel() {
      const sl = this.skillLevels || { ult: 1 };
      return U.clamp(sl.ult || 1, 1, 10);
    }
    ultDmgMul() {
      return 1 + (this.ultLevel() - 1) * 0.14;
    }
    ult2Level() {
      const sl = this.skillLevels || { ult2: 1 };
      return U.clamp(sl.ult2 || 1, 1, 10);
    }
    ult2DmgMul() {
      return 1 + (this.ult2Level() - 1) * 0.18;
    }

    setAnim(name, dur, force) {
      if (force || this.anim !== name) {
        this.anim = name;
        this.animTime = 0;
        this.animDur = dur || 0;
      } else if (dur) {
        this.animDur = dur;
      }
    }

    timer(delay, fn) {
      this.timers.push({ t: delay, fn, dead: false });
    }

    gainEnergy(v) {
      if (this.dead || this.ultActive) return;
      // 同一瞬间命中多个敌人时合并计气，避免多段/群体技瞬间充满大招
      const now = SQ.Game.time || 0;
      if (this._lastEnergyTime != null && now - this._lastEnergyTime < 0.18) return;
      this._lastEnergyTime = now;
      const add = v * this.spirit;
      const before = this.energy;
      this.energy = U.clamp(this.energy + add, 0, this.maxEnergy);
      const gained = this.energy - before;
      let gained2 = 0;
      if (this.hasUlt2) {
        const before2 = this.energy2;
        this.energy2 = U.clamp(this.energy2 + add * 0.62 * (this.spirit2 || 1), 0, this.maxEnergy2);
        gained2 = this.energy2 - before2;
      }
      if (gained > 0.5 && this._enGainT <= 0) {
        this._enGainT = 0.32;
        FX.text(this.x, this.y - 138, '+' + Math.round(gained) + ' 气', { color: '#9be8ff', size: 13, life: 0.6 });
      }
      if (gained2 > 0.5 && this._en2GainT <= 0) {
        this._en2GainT = 0.5;
        FX.text(this.x, this.y - 156, '+' + Math.round(gained2) + ' 气Ⅱ', { color: '#d8c8ff', size: 12, life: 0.6 });
      }
    }

    heal(v) {
      if (this.dead) return;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + v);
      if (this.hp > before) {
        FX.text(this.x, this.y - 118, '+' + Math.round(this.hp - before), { color: '#8ef0b8', size: 17, life: 0.8 });
        FX.burst(this.x, this.y - 60, { count: 10, color: '#8ef0b8', speed: 110, life: 0.6, size: 2.6, grav: -80 });
      }
    }

    lifesteal(v) {
      if (this.dead || v <= 0) return;
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + v);
      const gained = this.hp - before;
      if (gained <= 0) return;
      this._lsAcc = (this._lsAcc || 0) + gained;
      if (this._lsT <= 0) {
        FX.text(this.x, this.y - 116, '+' + Math.round(this._lsAcc), { color: '#8ef0b8', size: 14, life: 0.65 });
        FX.burst(this.x, this.y - 52, { count: 3, color: '#8ef0b8', speed: 60, life: 0.32, size: 1.8, grav: -60 });
        this._lsAcc = 0;
        this._lsT = 0.55;
      }
    }

    peek(a) { return SQ.Input.buffer[a] > 0; }

    update(dt) {
      const G = SQ.game;
      this.animTime += dt;
      if (this.dead) {
        this.deadT += dt;
        this.setAnim('dead');
        this.vy += GRAV * dt * 0.9;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.vx *= 0.85; }
        return;
      }

      // 计时器
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const tm = this.timers[i];
        if (tm.dead) continue;
        tm.t -= dt;
        if (tm.t <= 0) { tm.dead = true; try { tm.fn(); } catch (e) { console.error(e); } this.timers.splice(i, 1); }
      }
      if (this.timers.length > 40) this.timers.splice(0, this.timers.length - 40);

      for (let i = 0; i < 3; i++) this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
      this.invuln = Math.max(0, this.invuln - dt);
      this.iframes = Math.max(0, this.iframes - dt);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      this.hitstun = Math.max(0, this.hitstun - dt);
      this.landT = Math.max(0, (this.landT || 0) - dt);
      this._lsT = Math.max(0, (this._lsT || 0) - dt);
      this._enGainT = Math.max(0, (this._enGainT || 0) - dt);
      this._en2GainT = Math.max(0, (this._en2GainT || 0) - dt);
      this.comboGrace = Math.max(0, this.comboGrace - dt);
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      this.spawnT = Math.max(0, this.spawnT - dt);
      if (this.comboTimer <= 0 && this.combo > 0) this.combo = 0;
      if (this.shield > 0) {
        this.shieldTime -= dt;
        if (this.shieldTime <= 0) { this.shield = 0; FX.burst(this.x, this.y - 50, { count: 16, color: this.accent, speed: 200, life: 0.5, grav: 0 }); }
      }
      this.chargeGlow = U.damp(this.chargeGlow, (this.energy >= 100 && !this.ultActive) ? 1 : 0, 6, dt);

      if (this.action) {
        this.updateAction(dt);
        // 普攻命中后允许用技能/奥义立刻取消收招硬直，触屏连招更跟手
        if (this.action && this.action.type === 'attack' && this.action.hitDone && this.hitstun <= 0 && !G.inputLocked()) {
          const I = SQ.Input;
          if (this.peek('ult') && this.energy >= 100) {
            I.consume('ult'); this.endAction(); this.startUlt();
          } else if (this.peek('ult2') && this.energy2 >= 100 && (this.hasUlt2 || SQ.Save.hasUlt2())) {
            I.consume('ult2'); this.endAction(); this.startUlt2();
          } else {
            for (let i = 0; i < 3; i++) {
              if (this.peek('skill' + i) && this.cooldowns[i] <= 0) {
                I.consume('skill' + i); this.endAction(); this.startSkill(i); break;
              }
            }
          }
        }
      }

      if (!this.action && this.hitstun <= 0 && !G.inputLocked()) {
        this.handleInput(dt);
      }

      this.physics(dt);
      this.updateAnim();
      this.trails(dt);
    }

    handleInput(dt) {
      const I = SQ.Input;
      const axis = I.axisX();

      if (this.peek('ult') && this.energy >= 100) {
        I.consume('ult');
        this.startUlt();
        return;
      }
      if (this.peek('ult2') && this.energy2 >= 100) {
        I.consume('ult2');
        if (!this.hasUlt2 && !SQ.Save.hasUlt2()) { SQ.Game.toastShort('通关第二章解锁第二奥义', 'ult'); return; }
        this.startUlt2();
        return;
      }
      for (let i = 0; i < 3; i++) {
        if (this.peek('skill' + i)) {
          if (this.cooldowns[i] <= 0) { I.consume('skill' + i); this.startSkill(i); return; }
          I.consume('skill' + i);
          this.flashCooldown(i);
        }
      }
      if (this.peek('attack') || I.isHeld('attack')) {
        I.consume('attack');
        this.startAttack(axis);
        return;
      }
      if (this.peek('jump')) {
        if (this.tryJump()) I.consume('jump');
        else I.consume('jump');
      }
      this.move(axis, dt);
    }

    flashCooldown(i) {
      const G = SQ.game;
      G.toastShort('技能冷却中', 'cooldown');
    }

    move(axis, dt) {
      const speed = this.moveSpeed;
      const accel = this.onGround ? 3200 : 1900;
      if (Math.abs(axis) > 0.08) {
        this.vx = U.approach(this.vx, axis * speed, accel * dt);
        this.facing = axis > 0 ? 1 : -1;
      } else {
        this.vx = U.approach(this.vx, 0, (this.onGround ? 3600 : 900) * dt);
      }
    }

    tryJump() {
      if (this.dead || this.hitstun > 0) return false;
      if (this.jumps >= this.maxJumps) return false;
      this.vy = this.jumps === 0 ? -960 : -865;
      this.jumps++;
      this.onGround = false;
      this.setAnim('jump', 0, true);
      FX.dust(this.x, this.y, -this.facing, 4);
      SQ.Audio.play('jump');
      return true;
    }

    startAttack(axis) {
      if (this.dead || this.hitstun > 0) return;
      let step = this.comboGrace > 0 ? this.comboStep : 0;
      if (step >= 3) step = 0;
      const atk = this.char.attacks[step];
      const speedMul = this.charId === 'bailu' ? 0.88 : (this.charId === 'xuantie' ? 1.08 : 1);
      const dur = atk.dur * speedMul;
      this.action = { type: 'attack', index: step, t: 0, dur, hitAt: atk.hit * speedMul, hitDone: false };
      this.comboStep = step + 1;
      this.comboGrace = 0;
      this.comboIndex = step;
      if (Math.abs(axis) > 0.2) this.facing = axis > 0 ? 1 : -1;
      this.setAnim('attack', dur, true);
      this.vx = this.onGround ? this.facing * (step === 2 ? 140 : 85) : this.vx * 0.35;
      SQ.Audio.play(step === 2 ? 'heavySwing' : 'swing', { pitch: 1400 + step * 200 });
      FX.spriteFx(this.charId, step, this.x + this.facing * 72, this.y - 60, {
        dir: this.facing, size: step === 2 ? 255 : 190, life: step === 2 ? 0.30 : 0.22, rot: 0
      });
      FX.slash(this.x + this.facing * 36, this.y - 60, {
        r: atk.range * 0.76, a0: -1.0, a1: 0.9, dir: this.facing,
        color: this.color, life: 0.18, width: step === 2 ? 20 : 14, grow: 18, white: 0.3
      });
      // 第二道反向弧光，让普攻更有“刀风”
      FX.slash(this.x + this.facing * 44, this.y - 52, {
        r: atk.range * 0.5, a0: 0.15, a1: 1.25, dir: this.facing,
        color: this.accent, life: 0.13, width: step === 2 ? 5 : 3, grow: 10, alpha: 0.55, white: 0.12
      });
      // 拳锋/剑锋光环
      const hx0 = this.x + this.facing * 34, hy0 = this.y - 58;
      FX.ring(hx0, hy0, {
        r0: 5, r1: step === 2 ? 30 : 18, color: this.accent,
        life: 0.16, width: 2.2, alpha: 0.7, squash: 0.9
      });
      this.attackFlair(hx0, hy0, { heavy: step === 2, index: step });
    }

    updateAction(dt) {
      const a = this.action;
      a.t += dt;
      if (a.update) a.update(dt, this);
      if (a.type === 'attack' && !a.hitDone && a.t >= a.hitAt) {
        a.hitDone = true;
        this.doMeleeHit(a);
      }
      if (a.t >= a.dur) this.endAction();
    }

    endAction() {
      const a = this.action;
      if (!a) return;
      this.action = null;
      this.currentSkillId = '';
      if (a.type === 'attack') {
        this.comboGrace = 0.55;
        this.updateAnim();
      }
      if (a.type === 'ult' || a.type === 'ult2') {
        // 大招结束：解除大招锁定，否则之后命中永远不再涨气
        this.ultActive = false;
        this.invuln = 0;
        this.iframes = 0;
        this.comboStep = 0;
        this.comboGrace = 0;
        this.chargeGlow = 0;
      }
      this.animTime = 0;
      this.updateAnim();
    }

    bodyRect() {
      return { x: this.x - 22, y: this.y - 104, w: 44, h: 104 };
    }

    attackFlair(x, y, o) {
      o = o || {};
      const id = this.charId;
      const heavy = !!o.heavy;
      const crit = !!o.crit;
      const hit = !!o.hit;
      const palettes = {
        chixiao: ['#ff7a33', '#ffd08a', '#ffb066'],
        qinglan: ['#5fe3cf', '#c6fff5', '#8ef4e2'],
        xuantie: ['#e0b05c', '#ffe6ac', '#c9a26a'],
        bailu: ['#b78cf5', '#eadcff', '#d94f6e']
      };
      const colors = palettes[id] || ['#ffffff', this.accent];
      const shape = id === 'chixiao' ? 'ember' : (id === 'xuantie' ? 'shard' : 'spark');
      const n = hit ? (heavy ? 16 : 7) : (heavy ? 10 : 5);
      FX.burst(x, y, {
        count: n, color: colors, speed: heavy ? 390 : 250,
        life: heavy ? 0.45 : 0.3, size: heavy ? 3.1 : 2.2,
        grav: id === 'chixiao' ? -50 : (id === 'xuantie' ? 650 : 120),
        shape, spread: Math.PI * 1.5,
        angle: this.facing > 0 ? 0 : Math.PI
      });
      if (!hit) {
        FX.ring(x, y, {
          r0: 4, r1: heavy ? 34 : 24, color: colors[0],
          life: heavy ? 0.22 : 0.16, width: heavy ? 3 : 2, squash: 0.85
        });
      }
      if (id === 'qinglan' || id === 'bailu') {
        FX.slash(x, y, {
          r: heavy ? 36 : 20, a0: -1.15, a1: 1.15, dir: this.facing,
          color: id === 'qinglan' ? '#5fe3cf' : '#b78cf5',
          life: 0.15, width: heavy ? 6 : 3, grow: 10, alpha: 0.85, white: 0.25
        });
      } else if (id === 'chixiao') {
        FX.burst(x, y, { count: heavy ? 8 : 3, color: '#ffd08a', speed: 110, life: 0.45, size: 2, grav: -150, shape: 'ember' });
      } else if (id === 'xuantie' && heavy) {
        FX.burst(x, y, { count: 8, color: ['#c9a26a', '#ffe6ac'], speed: 320, life: 0.45, size: 2.6, grav: 750, shape: 'shard' });
      }
      if (crit) {
        FX.burst(x, y, { count: 10, color: ['#ffffff', '#ffe08a'], speed: 420, life: 0.3, size: 2, grav: 0, shape: 'spark' });
      }
    }

    _groundCrack(x, color) {
      const dir = this.facing;
      FX.custom((ctx, life) => {
        ctx.save();
        ctx.globalAlpha = life * 0.85;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          const sx = x + k * 14;
          ctx.beginPath();
          ctx.moveTo(sx, GROUND);
          ctx.lineTo(sx + dir * (12 + Math.abs(k) * 8), GROUND - 4);
          ctx.lineTo(sx + dir * (25 + Math.abs(k) * 10), GROUND - 1);
          ctx.lineTo(sx + dir * (40 + Math.abs(k) * 12), GROUND - 5);
          ctx.stroke();
        }
        ctx.restore();
      }, 0.55);
    }

    doMeleeHit(a) {
      const G = SQ.game;
      const atk = this.char.attacks[a.index];
      const backPad = 24;
      const rect = {
        x: this.facing > 0 ? this.x - backPad : this.x - atk.range,
        y: this.y - atk.height,
        w: atk.range + backPad,
        h: atk.height
      };
      const targets = G.aliveEnemies().slice();
      if (G.boss && !G.boss.dead) targets.push(G.boss);
      let hits = 0;
      for (const e of targets) {
        if (e.dead) continue;
        const ey = e.y - 50 * (e.scale || 1);
        const er = 24 * (e.scale || 1);
        if (!circleRect(e.x, ey, er, rect.x, rect.y, rect.w, rect.h)) continue;
        const crit = Math.random() < this.crit;
        let dmg = atk.damage * this.damage * (crit ? 1.78 : 1);
        if (a.index === 2 && this.passives.heavy) dmg *= 1.35;
        const res = G.hurtEnemy(e, dmg, {
          dir: this.facing, knock: atk.knock, launch: atk.launch || 0,
          heavy: !!atk.heavy, crit, source: 'player', hitstop: atk.heavy ? 0.075 : 0.038
        });
        if (res > 0) {
          hits++;
          const hx = e.x, hy = ey;
          FX.hitSpark(hx, hy, this.accent, !!crit, this.facing);
          this.attackFlair(hx, hy, { heavy: !!atk.heavy, crit, hit: true, index: a.index });
          FX.slash(hx, hy, {
            r: atk.heavy ? 34 : 22, a0: -1.25, a1: 1.25, dir: this.facing,
            color: this.color, life: 0.14, width: atk.heavy ? 6 : 3.5, grow: 12, alpha: 0.8, white: 0.3
          });
          if (crit) {
            FX.burst(hx, hy, { count: 10, color: ['#ffffff', '#ffe08a'], speed: 420, life: 0.32, size: 2.2, grav: 0, shape: 'spark' });
            FX.flash('255,235,190', 0.05, 0.08);
          }
        }
      }
      if (hits > 0) {
        this.combo += hits;
        this.comboTimer = 2.4;
        this.damageDone += hits * 10;
        G.recordMaxCombo(this.combo);
        G.shake(atk.heavy ? 11 : 4);
        G.hitstop(atk.heavy ? 0.09 : 0.038);
        if (atk.heavy) {
          FX.ring(this.x + this.facing * 42, GROUND - 4, { r0: 12, r1: 94, color: this.color, life: 0.34, width: 3.5, squash: 0.28 });
          FX.ring(this.x + this.facing * 42, this.y - 58, { r0: 8, r1: 44, color: this.accent, life: 0.24, width: 2.2, squash: 0.9 });
          FX.dust(this.x + this.facing * 30, GROUND, this.facing, 7);
          G.flash(this.accent, 0.055, 0.1);
        }
      } else if (!this.onGround) {
        // 空中挥空的小气流
        FX.ring(this.x + this.facing * 40, this.y - 55, { r0: 4, r1: 34, color: this.accent, life: 0.18, width: 2, alpha: 0.5 });
      }

      // 角色第三段附加效果
      if (a.index === 2) {
        if (atk.wave) {
          G.spawnProjectile({
            x: this.x + this.facing * 40, y: this.y - 58, vx: this.facing * 760, vy: 0,
            r: 26, damage: 12 * this.damage, owner: 'player', life: 0.6,
            color: this.accent, type: 'swordWave', pierce: 3, knock: 90
          });
        }
        if (atk.quake) {
          G.spawnShockwave(this.x, -1, { damage: 9 * this.damage, speed: 560, color: this.accent, small: true });
          G.spawnShockwave(this.x, 1, { damage: 9 * this.damage, speed: 560, color: this.accent, small: true });
        }
        if (this.charId === 'chixiao') {
          FX.burst(this.x + this.facing * 40, this.y - 55, { count: 18, color: ['#ff7a33', '#ffd08a', '#ffb066'], speed: 440, life: 0.45, size: 3.0, grav: 420 });
          FX.burst(this.x + this.facing * 45, this.y - 50, { count: 6, color: '#ffd08a', speed: 120, life: 0.55, size: 2.3, grav: -130, shape: 'ember' });
          FX.ring(this.x + this.facing * 55, this.y - 58, { r0: 8, r1: 68, color: '#ff9a4a', life: 0.28, width: 4 });
        }
        if (this.charId === 'qinglan') {
          FX.slash(this.x + this.facing * 48, this.y - 58, { r: 64, a0: -1.35, a1: 1.35, dir: this.facing, color: this.color, life: 0.24, width: 9, grow: 22, white: 0.3 });
          FX.burst(this.x + this.facing * 55, this.y - 58, { count: 12, color: ['#5fe3cf', '#c6fff5'], speed: 340, life: 0.35, size: 2.4, grav: 60, shape: 'spark' });
        }
        if (this.charId === 'xuantie') {
          this._groundCrack(this.x + this.facing * 42, '#e0b05c');
          FX.burst(this.x, this.y - 6, { count: 14, color: ['#c9a26a', '#ffe6ac', '#8a7a5a'], speed: 300, life: 0.45, size: 2.8, grav: 800, shape: 'shard' });
          FX.ring(this.x, GROUND - 4, { r0: 16, r1: 84, color: '#ffe6ac', life: 0.3, width: 3.5, squash: 0.28 });
        }
        if (this.charId === 'bailu') {
          FX.slash(this.x + this.facing * 34, this.y - 58, { r: 100, a0: -1.3, a1: 1.2, dir: this.facing, color: this.color, life: 0.22, width: 10, white: 0.25 });
          FX.slash(this.x + this.facing * 46, this.y - 52, { r: 70, a0: -0.6, a1: 1.5, dir: this.facing, color: this.accent, life: 0.18, width: 5, grow: 18, white: 0.15 });
          FX.ghost(SQ.Rig.snapshot(this), { life: 0.3, alpha: 0.4, tint: '#b78cf5' });
          FX.burst(this.x + this.facing * 38, this.y - 55, { count: 14, color: ['#b78cf5', '#eadcff', '#d94f6e'], speed: 330, life: 0.4, size: 2.8, grav: 40, shape: 'spark' });
        }
      }
    }

    startSkill(i) {
      if (this.dead || this.action || this.hitstun > 0) return;
      const G = SQ.game;
      const sk = this.char.skills[i];
      if (this.cooldowns[i] > 0) return;
      const skLv = this.skillLevel(i);
      this.cooldowns[i] = this.skillCd(i);
      this.currentSkillId = sk.id;
      this.action = { type: 'skill', id: sk.id, index: i, t: 0, dur: 0.5, anim: 'cast' };
      this.comboGrace = 0;
      this.comboStep = 0;
      this.vx *= 0.2;
      this.setAnim('cast', 0.5, true);
      SQ.Audio.play('skill');
      G.showSkill(sk.name, 'Lv.' + skLv + ' · 技能 ' + (i + 1), false);

      const mult = this.damage * this.skillDmgMul(i);
      const self = this;

      switch (sk.id) {
        case 'fireFist': {
          this.action.dur = 0.56;
          this.setAnim('cast', 0.56, true);
          this.timer(0.16, () => {
            G.spawnProjectile({
              x: self.x + self.facing * 38, y: self.y - 58, vx: self.facing * 820, vy: 0,
              r: 25, damage: 30 * mult, owner: 'player', life: 0.9, color: '#ff7a33',
              type: 'fireFist', pierce: 3, knock: 150, heavy: true, explodes: false
            });
            FX.spriteFx('chixiao', 3, self.x + self.facing * 72, self.y - 58, { dir: self.facing, size: 240, life: 0.36, vx: self.facing * 260 });
            FX.burst(self.x + self.facing * 40, self.y - 58, { count: 16, color: ['#ff7a33', '#ffd08a'], speed: 340, life: 0.4, size: 3.2, grav: 0 });
            FX.ring(self.x + self.facing * 40, self.y - 58, { r0: 6, r1: 56, color: '#ffb066', life: 0.28, width: 4 });
            G.shake(4);
            SQ.Audio.play('fire');
          });
          break;
        }
        case 'spinKick': {
          this.action.dur = 0.68;
          this.setAnim('cast', 0.68, true);
          const spin = () => {
            G.hurtEnemiesInRadius(self.x, self.y - 52, 160, 17 * mult, {
              dir: self.facing, knock: 230, launch: -130, heavy: true, source: 'player', hitstop: 0.05
            });
            FX.spriteFx('chixiao', 4, self.x, self.y - 52, { dir: self.facing, size: 310, life: 0.32 });
            FX.slash(self.x, self.y - 55, { r: 148, a0: -2.4, a1: 2.4, dir: 1, color: '#ffb066', life: 0.24, width: 15, grow: 24 });
            FX.ring(self.x, self.y - 40, { r0: 24, r1: 168, color: '#ff7a33', life: 0.3, width: 4, squash: 0.55 });
            FX.burst(self.x, self.y - 40, { count: 14, color: ['#ff7a33', '#ffd08a'], speed: 300, life: 0.35, size: 3, grav: 300 });
            G.shake(5);
            SQ.Audio.play('heavySwing');
          };
          this.timer(0.1, spin);
          this.timer(0.34, spin);
          break;
        }
        case 'fireDash': {
          this.action.dur = 0.58;
          this.action.anim = 'dash';
          this.setAnim('dash', 0.58, true);
          this.invuln = Math.max(this.invuln, 0.55);
          this.iframes = 0.55;
          this.action.hitSet = new Set();
          this.action.trail = 0;
          SQ.Audio.play('fire');
          FX.spriteFx('chixiao', 5, this.x + this.facing * 40, this.y - 54, { dir: this.facing, size: 250, life: 0.40, vx: this.facing * 420 });
          this.action.update = (dt, pl) => {
            if (pl.action.t < 0.38) {
              pl.vx = pl.facing * 980;
              pl.vy = 0;
              pl.y = GROUND;
              pl.action.trail -= dt;
              if (pl.action.trail <= 0) {
                pl.action.trail = 0.028;
                FX.ghost(SQ.Rig.snapshot(pl), { life: 0.26, alpha: 0.55, tint: '#ff8a4a' });
                FX.burst(pl.x, pl.y - 40, { count: 3, color: ['#ff7a33', '#ffd08a'], speed: 130, life: 0.3, size: 3, grav: -60 });
              }
              const targets = G.aliveEnemies().concat(G.boss && !G.boss.dead ? [G.boss] : []);
              for (const e of targets) {
                if (pl.action.hitSet.has(e)) continue;
                if (Math.abs(e.x - pl.x) < 86 && Math.abs(e.y - pl.y) < 125) {
                  pl.action.hitSet.add(e);
                  G.hurtEnemy(e, 24 * mult, { dir: pl.facing, knock: 260, launch: -220, heavy: true, source: 'player', hitstop: 0.06 });
                  FX.hitSpark(e.x, e.y - 55, '#ffb066', true, pl.facing);
                }
              }
            } else {
              pl.vx = U.approach(pl.vx, 0, 2600 * dt);
            }
          };
          break;
        }
        case 'swordWave': {
          this.action.dur = 0.5;
          this.setAnim('cast', 0.5, true);
          this.timer(0.12, () => {
            G.spawnProjectile({
              x: self.x + self.facing * 42, y: self.y - 58, vx: self.facing * 900, vy: 0,
              r: 30, damage: 25 * mult, owner: 'player', life: 0.85, color: '#7ff0e0',
              type: 'swordWave', pierce: 6, knock: 130, heavy: true
            });
            FX.spriteFx('qinglan', 3, self.x + self.facing * 78, self.y - 58, { dir: self.facing, size: 245, life: 0.34, vx: self.facing * 320 });
            FX.slash(self.x + self.facing * 50, self.y - 58, { r: 86, a0: -1.15, a1: 1.15, dir: self.facing, color: '#c6fff5', life: 0.26, width: 12, grow: 26 });
            FX.burst(self.x + self.facing * 55, self.y - 58, { count: 14, color: ['#5fe3cf', '#c6fff5'], speed: 380, life: 0.35, size: 2.6, grav: 0 });
            G.shake(3);
            SQ.Audio.play('wind');
          });
          break;
        }
        case 'returnSlash': {
          this.action.dur = 0.7;
          this.setAnim('cast', 0.7, true);
          this.timer(0.12, () => {
            G.hurtEnemiesInRadius(self.x, self.y - 50, 195, 18 * mult, {
              dir: self.facing, knock: 120, heavy: true, source: 'player', hitstop: 0.05
            });
            // 把敌人拉向自己
            for (const e of G.aliveEnemies()) {
              if (Math.abs(e.x - self.x) < 240) {
                e.vx += (self.x - e.x) * 2.6;
                e.hitstun = Math.max(e.hitstun, 0.18);
              }
            }
            FX.spriteFx('qinglan', 4, self.x, self.y - 54, { dir: self.facing, size: 340, life: 0.36 });
            FX.slash(self.x, self.y - 55, { r: 185, a0: -2.8, a1: 2.8, dir: 1, color: '#c6fff5', life: 0.3, width: 15, grow: 32 });
            FX.ring(self.x, self.y - 40, { r0: 32, r1: 200, color: '#5fe3cf', life: 0.38, width: 4 });
            FX.burst(self.x, self.y - 50, { count: 20, color: ['#5fe3cf', '#c6fff5'], speed: 320, life: 0.45, size: 3, grav: 0 });
            G.shake(5);
            SQ.Audio.play('wind');
          });
          break;
        }
        case 'windStep': {
          this.action.dur = 0.42;
          this.action.anim = 'dash';
          this.setAnim('dash', 0.42, true);
          this.invuln = Math.max(this.invuln, 0.5);
          this.iframes = 0.5;
          this.timer(0.05, () => {
            const from = self.x;
            const to = U.clamp(self.x + self.facing * 220, G.playerBounds().min, G.playerBounds().max);
            for (let k = 1; k <= 4; k++) {
              const gx = U.lerp(from, to, k / 4);
              FX.ghost({
                x: gx, y: self.y, facing: self.facing, scale: self.scale, appearance: self.appearance,
                color: self.color, accent: self.accent, strokeWidth: self.strokeWidth,
                anim: 'dash', animTime: 0.2, animDur: 0.5, pose: SQ.Rig.pose({ anim: 'dash', animTime: 0.2, animDur: 0.5, vx: 1 })
              }, { life: 0.3, alpha: 0.5 });
            }
            self.x = to;
            FX.spriteFx('qinglan', 5, to, self.y - 56, { dir: self.facing, size: 250, life: 0.34 });
            FX.slash(to, self.y - 58, { r: 80, a0: -1.1, a1: 1.1, dir: self.facing, color: '#c6fff5', life: 0.22, width: 10 });
            // 沿途伤害
            G.hurtEnemiesInRadius(U.lerp(from, to, 0.5), self.y - 52, 185, 16 * mult, {
              dir: self.facing, knock: 120, source: 'player', hitstop: 0.03
            });
            FX.burst(to, self.y - 40, { count: 12, color: ['#5fe3cf', '#c6fff5'], speed: 260, life: 0.4, size: 2.6, grav: 200 });
            SQ.Audio.play('wind');
          });
          break;
        }
        case 'groundSlam': {
          this.action.dur = 0.8;
          this.setAnim('cast', 0.8, true);
          this.timer(0.3, () => {
            G.spawnShockwave(self.x, -1, { damage: 22 * mult, speed: 620, color: '#ffd08a', big: true });
            G.spawnShockwave(self.x, 1, { damage: 22 * mult, speed: 620, color: '#ffd08a', big: true });
            FX.spriteFx('xuantie', 3, self.x, GROUND - 10, { dir: self.facing, size: 340, life: 0.44, anchorY: 0.85 });
            FX.ring(self.x, GROUND, { r0: 20, r1: 220, color: '#ffe6ac', life: 0.42, width: 8, squash: 0.22 });
            FX.burst(self.x, GROUND - 4, { count: 26, color: ['#e0b05c', '#7a6140', '#ffe6ac'], speed: 380, life: 0.6, size: 3.4, grav: 900, shape: 'shard', spread: Math.PI });
            G.shake(14);
            G.hitstop(0.06);
            SQ.Audio.play('heavy');
          });
          break;
        }
        case 'stoneGuard': {
          this.action.dur = 0.55;
          this.setAnim('guard', 0.55, true);
          this.timer(0.18, () => {
            const shieldRatio = Math.min(0.85, 0.42 + (skLv - 1) * 0.045);
            self.shield = Math.max(self.shield, Math.round(self.maxHp * shieldRatio));
            self.shieldTime = 6 + (skLv - 1) * 0.35;
            FX.spriteFx('xuantie', 4, self.x, self.y - 54, { dir: self.facing, size: 245, life: 0.48 });
            FX.ring(self.x, self.y - 45, { r0: 10, r1: 88, color: '#ffe6ac', life: 0.5, width: 5 });
            FX.burst(self.x, self.y - 50, { count: 22, color: ['#e0b05c', '#ffe6ac'], speed: 220, life: 0.7, size: 3, grav: -60, shape: 'shard' });
            SQ.Audio.play('block');
            G.toastShort('磐石护体', 'guard');
          });
          break;
        }
        case 'rockCharge': {
          this.action.dur = 0.72;
          this.action.anim = 'dash';
          this.setAnim('dash', 0.72, true);
          this.iframes = 0.3;
          this.action.hitSet = new Set();
          this.action.update = (dt, pl) => {
            if (pl.action.t < 0.42) {
              pl.vx = pl.facing * 760;
              pl.byteTrail = (pl.byteTrail || 0) - dt;
              if (pl.byteTrail <= 0) {
                pl.byteTrail = 0.05;
                FX.dust(pl.x, pl.y, -pl.facing, 3);
                FX.ghost(SQ.Rig.snapshot(pl), { life: 0.22, alpha: 0.4, tint: '#ffe6ac' });
              }
              const targets = G.aliveEnemies().concat(G.boss && !G.boss.dead ? [G.boss] : []);
              for (const e of targets) {
                if (pl.action.hitSet.has(e)) continue;
                if (Math.abs(e.x - pl.x) < 96 && Math.abs(e.y - pl.y) < 125) {
                  pl.action.hitSet.add(e);
                  G.hurtEnemy(e, 28 * mult, { dir: pl.facing, knock: 300, launch: -200, heavy: true, source: 'player', hitstop: 0.06 });
                  FX.hitSpark(e.x, e.y - 55, '#ffe6ac', true, pl.facing);
                }
              }
            } else pl.vx = U.approach(pl.vx, 0, 2800 * dt);
          };
          FX.spriteFx('xuantie', 5, this.x + this.facing * 40, this.y - 54, { dir: this.facing, size: 265, life: 0.42, vx: this.facing * 360 });
          SQ.Audio.play('heavySwing');
          break;
        }
        case 'daggers': {
          this.action.dur = 0.42;
          this.setAnim('cast', 0.42, true);
          this.timer(0.1, () => {
            for (let k = -1; k <= 1; k++) {
              const crit = Math.random() < self.char.crit;
              G.spawnProjectile({
                x: self.x + self.facing * 34, y: self.y - 56 + k * 4,
                vx: self.facing * 860, vy: k * 130,
                r: 9, damage: 13 * mult * (crit ? 1.7 : 1), owner: 'player', life: 0.7,
                color: '#d8c4ff', type: 'dagger', pierce: 1, knock: 50, crit
              });
            }
            FX.spriteFx('bailu', 3, self.x + self.facing * 64, self.y - 58, { dir: self.facing, size: 220, life: 0.32, vx: self.facing * 240 });
            FX.burst(self.x + self.facing * 34, self.y - 56, { count: 10, color: ['#b78cf5', '#eadcff'], speed: 260, life: 0.3, size: 2.4, grav: 0 });
            SQ.Audio.play('swing', { pitch: 2200 });
          });
          break;
        }
        case 'shadowStrike': {
          this.action.dur = 0.5;
          this.setAnim('cast', 0.5, true);
          this.iframes = 0.45;
          this.timer(0.07, () => {
            const targets = G.aliveEnemies().concat(G.boss && !G.boss.dead ? [G.boss] : []);
            let target = null, best = 1e9;
            for (const e of targets) {
              const d = Math.abs(e.x - self.x);
              if (d < best) { best = d; target = e; }
            }
            if (target) {
              const side = target.facing || 1;
              self.x = U.clamp(target.x + side * (target.isBoss ? 90 : 48), G.playerBounds().min, G.playerBounds().max);
              self.facing = -side;
              FX.ghost(SQ.Rig.snapshot(self), { life: 0.3, alpha: 0.5, tint: '#b78cf5' });
              FX.spriteFx('bailu', 4, target.x, target.y - 56, { dir: self.facing, size: 250, life: 0.34 });
              FX.slash(target.x, target.y - 55, { r: 70, a0: -1.2, a1: 1.2, dir: self.facing, color: '#eadcff', life: 0.25, width: 12 });
              G.hurtEnemy(target, 42 * mult, { dir: self.facing, knock: 120, heavy: true, crit: true, source: 'player', hitstop: 0.08 });
              FX.hitSpark(target.x, target.y - 58, '#eadcff', true, self.facing);
              G.shake(6);
              SQ.Audio.play('crit');
            } else {
              self.x = U.clamp(self.x + self.facing * 180, G.playerBounds().min, G.playerBounds().max);
              FX.ghost(SQ.Rig.snapshot(self), { life: 0.25, alpha: 0.4 });
            }
          });
          break;
        }
        case 'smoke': {
          this.action.dur = 0.46;
          this.setAnim('cast', 0.46, true);
          this.invuln = Math.max(this.invuln, 1.0);
          this.iframes = 1.0;
          this.timer(0.08, () => {
            FX.spriteFx('bailu', 5, self.x, self.y - 52, { dir: self.facing, size: 290, life: 0.50 });
            FX.burst(self.x, self.y - 40, { count: 55, color: ['#6b4a9a', '#3b2a5a', '#b78cf5'], speed: 260, life: 1.0, size: 9, grav: -30, shape: 'smoke', additive: false, grow: 26, spread: Math.PI * 2 });
            FX.ring(self.x, self.y - 40, { r0: 20, r1: 170, color: '#b78cf5', life: 0.6, width: 4 });
            for (const e of G.aliveEnemies()) {
              if (Math.abs(e.x - self.x) < 230) {
                e.slowT = Math.max(e.slowT, 3.2);
                e.hitstun = Math.max(e.hitstun, 0.2);
              }
            }
            SQ.Audio.play('wind');
            G.toastShort('烟幕 · 短暂无敌', 'guard');
          });
          break;
        }
        default: break;
      }
    }

    startUlt() {
      if (this.dead || this.action || this.energy < 100) return;
      const G = SQ.game;
      this.energy = 0;
      this.ultActive = true;
      this.action = { type: 'ult', t: 0, dur: 2.0 };
      this.setAnim('ult', 2.0, true);
      this.animDur = 2.0;
      this.invuln = 99;
      this.iframes = 99;
      this.vx = 0;
      this.comboStep = 0;
      this.comboGrace = 0;
      G.onUltStart(this, this.char.ult);
      SQ.Audio.play('ult');
      const mult = this.damage * this.ultDmgMul();
      const self = this;

      switch (this.char.ult.id) {
        case 'fentian': {
          this.timer(0.25, () => {
            G.freezeEnemies(0.5);
            G.shake(12);
            FX.flash('255,140,70', 0.2, 0.32);
            FX.spriteFx('chixiao', 6, self.x, GROUND - 8, { dir: self.facing, size: 480, life: 0.88, anchorY: 0.88 });
          });
          const offs = [-330, -220, -110, 0, 110, 220, 330];
          offs.forEach((o, i) => {
            this.timer(0.42 + i * 0.11, () => {
              const px = U.clamp(self.x + o, G.bounds().min + 30, G.bounds().max - 30);
              G.spawnFirePillar(px, 32 * mult);
              FX.spriteFx('chixiao', 6, px, GROUND - 8, { dir: i % 2 ? 1 : -1, size: 340, life: 0.62, anchorY: 0.88 });
            });
          });
          break;
        }
        case 'wanjian': {
          this.timer(0.26, () => {
            G.freezeEnemies(0.48);
            G.shake(7);
            FX.flash('120,245,225', 0.16, 0.3);
            FX.spriteFx('qinglan', 4, self.x, self.y - 58, { dir: self.facing, size: 430, life: 0.65 });
            FX.spriteFx('qinglan', 6, self.x + self.facing * 90, GROUND - 8, { dir: self.facing, size: 460, life: 0.78, anchorY: 0.88 });
          });
          for (let i = 0; i < 14; i++) {
            this.timer(0.35 + i * 0.1, () => {
              const targets = G.aliveEnemies();
              if (G.boss && !G.boss.dead) targets.push(G.boss);
              let px;
              if (targets.length) {
                const target = targets[i % targets.length];
                // 跟踪落下：按目标当前位置 + 少量速度预判落点
                px = target.x + (target.vx || 0) * 0.18 + U.rand(-24, 24);
              } else {
                px = self.x + U.rand(-380, 380);
              }
              px = U.clamp(px, G.bounds().min + 20, G.bounds().max - 20);
              G.spawnSwordRain(px, 20 * mult, i % 3 === 0);
              FX.spriteFx('qinglan', 6, px, GROUND - 8, { dir: i % 2 ? 1 : -1, size: i % 3 === 0 ? 340 : 240, life: 0.50, anchorY: 0.88 });
            });
          }
          break;
        }
        case 'tianbeng': {
          this.timer(0.35, () => {
            G.freezeEnemies(0.5);
            FX.flash('255,220,140', 0.2, 0.3);
            FX.spriteFx('xuantie', 6, self.x, GROUND - 8, { dir: self.facing, size: 500, life: 0.85, anchorY: 0.88 });
            FX.spriteFx('xuantie', 3, self.x - 160, GROUND - 8, { dir: -1, size: 340, life: 0.55, anchorY: 0.85 });
            FX.spriteFx('xuantie', 3, self.x + 160, GROUND - 8, { dir: 1, size: 340, life: 0.55, anchorY: 0.85 });
            G.spawnShockwave(self.x, -1, { damage: 26 * mult, speed: 700, color: '#ffe6ac', big: true });
            G.spawnShockwave(self.x, 1, { damage: 26 * mult, speed: 700, color: '#ffe6ac', big: true });
            G.shake(22);
            G.hitstop(0.1);
            SQ.Audio.play('explode');
          });
          for (let i = 0; i < 9; i++) {
            this.timer(0.4 + i * 0.12, () => {
              const px = U.clamp(self.x + U.rand(-420, 420), G.bounds().min + 20, G.bounds().max - 20);
              G.spawnFallingRock(px, 30 * mult);
              this.timer(0.36, () => {
                FX.spriteFx('xuantie', 6, px, GROUND - 8, { dir: i % 2 ? 1 : -1, size: 280, life: 0.46, anchorY: 0.85 });
              });
            });
          }
          break;
        }
        case 'shadowKill': {
          this.timer(0.24, () => {
            G.freezeEnemies(0.5);
            FX.flash('180,130,255', 0.18, 0.3);
            FX.spriteFx('bailu', 5, self.x, self.y - 55, { dir: self.facing, size: 390, life: 0.62 });
          });
          let n = 0;
          const strike = (idx) => {
            const targets = G.aliveEnemies().concat(G.boss && !G.boss.dead ? [G.boss] : []);
            if (!targets.length) return;
            const target = targets[n % targets.length];
            n++;
            const side = target.facing || 1;
            self.x = U.clamp(target.x + side * (target.isBoss ? 80 : 46), G.playerBounds().min, G.playerBounds().max);
            self.facing = -side;
            FX.ghost(SQ.Rig.snapshot(self), { life: 0.3, alpha: 0.5, tint: '#c9a6ff' });
            const isFinal = idx === 9;
            FX.spriteFx('bailu', isFinal ? 6 : (idx % 2 === 0 ? 6 : 4), target.x, target.y - 55, {
              dir: self.facing, size: isFinal ? 440 : 270, life: isFinal ? 0.54 : 0.32
            });
            G.hurtEnemy(target, 24 * mult, { dir: self.facing, knock: 60, heavy: true, source: 'player', hitstop: isFinal ? 0.07 : 0.035 });
          };
          for (let i = 0; i < 10; i++) this.timer(0.32 + i * 0.16, () => strike(i));
          break;
        }
        default: break;
      }
    }

    startUlt2() {
      if (this.dead || this.action || this.energy2 < 100 || !this.char.ult2) return;
      if (!this.hasUlt2 && !SQ.Save.hasUlt2()) return;
      const G = SQ.game;
      const self = this;
      const ult2Lv = this.ult2Level();
      const mult = this.damage * this.ult2DmgMul();
      this.energy2 = 0;
      this.ultActive = true;
      this.action = { type: 'ult2', t: 0, dur: 2.0 };
      this.setAnim('ult', 2.0, true);
      this.animDur = 2.0;
      this.invuln = 99;
      this.iframes = 99;
      this.vx = 0;
      this.comboStep = 0;
      this.comboGrace = 0;
      G.onUltStart(this, this.char.ult2);
      SQ.Audio.play('ult');

      switch (this.char.ult2.id) {
        case 'yuhuo': {
          // 赤霄第二奥义 · 浴火：烈焰旋涡聚爆 → 四段火凤连爆贯穿 → 涅槃回血与终爆
          this.timer(0.18, () => {
            G.freezeEnemies(0.5);
            FX.flash('255,150,70', 0.22, 0.36);
            G.shake(12);
            FX.spriteFx('chixiao', 4, self.x, self.y - 54, { dir: self.facing, size: 390, life: 0.56 });
            G.hurtEnemiesInRadius(self.x, self.y - 50, 230, 42 * mult, { dir: self.facing, knock: 100, heavy: true, source: 'player', hitstop: 0.03 });
          });
          this.timer(0.46, () => {
            const dir = self.facing;
            FX.spriteFx('chixiao', 7, self.x + dir * 70, self.y - 68, { dir, size: 420, life: 0.68, vx: dir * 680 });
            SQ.Audio.play('explode');
            for (let k = 0; k < 4; k++) {
              this.timer(k * 0.13, () => {
                const fxX = U.clamp(self.x + dir * (100 + k * 145), G.bounds().min + 30, G.bounds().max - 30);
                FX.spriteFx('chixiao', 7, fxX, GROUND - 64, { dir, size: 440 + k * 24, life: 0.72 });
                const targets = G.aliveEnemies();
                if (G.boss && !G.boss.dead) targets.push(G.boss);
                for (const e of targets) {
                  const dx = (e.x - self.x) * dir;
                  if (dx > -40 && dx < 820) {
                    G.hurtEnemy(e, 48 * mult, { dir, knock: 130, heavy: true, source: 'player', hitstop: 0.02 });
                  }
                }
                G.shake(12);
                SQ.Audio.play('fire');
              });
            }
            FX.flash('255,180,95', 0.22, 0.32);
          });
          this.timer(1.18, () => {
            const healPct = Math.min(0.36, 0.22 + (ult2Lv - 1) * 0.015);
            self.heal(Math.round(self.maxHp * healPct));
            FX.spriteFx('chixiao', 8, self.x, GROUND - 40, { dir: self.facing, size: 520, life: 0.82 });
            G.hurtEnemiesInRadius(self.x, GROUND - 60, 310, 68 * mult, { dir: self.facing, knock: 220, launch: -180, heavy: true, source: 'player', hitstop: 0.05 });
            G.shake(16);
            FX.text(self.x, self.y - 140, '+' + Math.round(healPct * 100) + '% 生命', { color: '#8ef0b8', size: 15, life: 0.9 });
            SQ.Audio.play('explode');
          });
          break;
        }
        case 'wuxiangjian': {
          // 青岚第二奥义 · 无相剑：三重青风剑阵连斩 → 巨型无相灵剑天降崩灭
          this.timer(0.16, () => {
            G.freezeEnemies(0.55);
            FX.flash('110,240,220', 0.2, 0.35);
            FX.spriteFx('qinglan', 7, self.x, GROUND - 32, { dir: self.facing, size: 540, life: 0.86 });
            FX.spriteFx('qinglan', 3, self.x - 110, self.y - 62, { dir: -1, size: 300, life: 0.52, vx: -140 });
            FX.spriteFx('qinglan', 3, self.x + 110, self.y - 62, { dir: 1, size: 300, life: 0.52, vx: 140 });
          });
          for (let k = 0; k < 3; k++) {
            this.timer(0.20 + k * 0.16, () => {
              G.hurtEnemiesInRadius(self.x + self.facing * 80, GROUND - 60, 340, 38 * mult, { dir: self.facing, heavy: true, source: 'player', knock: 70, hitstop: 0.02 });
              G.shake(8);
              SQ.Audio.play('wind');
            });
          }
          this.timer(0.74, () => {
            const sx = U.clamp(self.x + self.facing * 120, G.bounds().min + 40, G.bounds().max - 40);
            FX.spriteFx('qinglan', 8, sx, GROUND - 6, { dir: self.facing, size: 580, life: 0.96, anchorY: 0.88 });
            FX.spriteFx('qinglan', 5, sx - 90, GROUND - 68, { dir: -1, size: 380, life: 0.55, vx: -280 });
            FX.spriteFx('qinglan', 5, sx + 90, GROUND - 68, { dir: 1, size: 380, life: 0.55, vx: 280 });
            G.hurtEnemiesInRadius(sx, GROUND - 70, 390, 148 * mult, { dir: self.facing, heavy: true, source: 'player', knock: 220, launch: -180, hitstop: 0.06 });
            G.spawnShockwave(sx, -1, { damage: 44 * mult, speed: 780, color: '#7ff0e0', big: true });
            G.spawnShockwave(sx, 1, { damage: 44 * mult, speed: 780, color: '#7ff0e0', big: true });
            FX.flash('180,255,245', 0.24, 0.34);
            G.shake(20); G.hitstop(0.1);
            SQ.Audio.play('explode');
          });
          break;
        }
        case 'zhenyue': {
          // 玄铁第二奥义 · 镇岳：高额金刚护盾 + 两段震岳 → 崩岳裂地终结重震
          const shieldPct = Math.min(0.84, 0.48 + (ult2Lv - 1) * 0.04);
          this.shield = Math.max(this.shield, Math.round(this.maxHp * shieldPct));
          this.shieldTime = Math.max(this.shieldTime, 14 + (ult2Lv - 1) * 0.4);
          FX.text(this.x, this.y - 130, '+' + Math.round(shieldPct * 100) + '% 护盾', { color: '#ffe6ac', size: 15 });
          this.timer(0.12, () => {
            G.freezeEnemies(0.45);
            G.shake(10);
            FX.flash('245,205,120', 0.18, 0.3);
            FX.spriteFx('xuantie', 7, self.x, self.y - 54, { dir: self.facing, size: 420, life: 0.92 });
            G.hurtEnemiesInRadius(self.x, GROUND - 50, 270, 48 * mult, { dir: self.facing, heavy: true, source: 'player', knock: 120, hitstop: 0.03 });
            SQ.Audio.play('heavy');
          });
          this.timer(0.58, () => {
            FX.spriteFx('xuantie', 7, self.x, self.y - 54, { dir: -self.facing, size: 460, life: 0.64 });
            G.hurtEnemiesInRadius(self.x, GROUND - 50, 310, 58 * mult, { dir: self.facing, heavy: true, source: 'player', knock: 150, hitstop: 0.04 });
            G.shake(14);
            SQ.Audio.play('heavy');
          });
          this.timer(1.16, () => {
            G.freezeEnemies(0.35);
            G.shake(24); G.hitstop(0.11);
            FX.flash('255,225,150', 0.26, 0.34);
            FX.spriteFx('xuantie', 8, self.x, GROUND - 8, { dir: self.facing, size: 580, life: 0.94, anchorY: 0.88 });
            FX.spriteFx('xuantie', 5, self.x - 90, self.y - 58, { dir: -1, size: 380, life: 0.58, vx: -420 });
            FX.spriteFx('xuantie', 5, self.x + 90, self.y - 58, { dir: 1, size: 380, life: 0.58, vx: 420 });
            G.hurtEnemiesInRadius(self.x, GROUND - 60, 350, 128 * mult, { dir: self.facing, heavy: true, source: 'player', knock: 260, launch: -200, hitstop: 0.06 });
            G.spawnShockwave(self.x, -1, { damage: 64 * mult, speed: 780, color: '#ffe6ac', big: true });
            G.spawnShockwave(self.x, 1, { damage: 64 * mult, speed: 780, color: '#ffe6ac', big: true });
            SQ.Audio.play('explode');
          });
          break;
        }
        case 'wuyue': {
          // 白露第二奥义 · 雾月：暗影迷雾三连锁魂影袭 → 全屏绯红月蚀处决一斩
          this.timer(0.12, () => {
            G.freezeEnemies(0.6);
            FX.flash('45,18,90', 0.44, 0.65);
            G.shake(8);
            FX.spriteFx('bailu', 7, self.x, self.y - 58, { dir: self.facing, size: 520, life: 0.88 });
          });
          for (let k = 0; k < 3; k++) {
            this.timer(0.18 + k * 0.17, () => {
              const targets = G.aliveEnemies();
              if (G.boss && !G.boss.dead) targets.push(G.boss);
              for (const e of targets) {
                const dir = Math.sign(e.x - self.x) || self.facing;
                G.hurtEnemy(e, 36 * mult, { dir, knock: 40, heavy: true, crit: true, source: 'player', hitstop: 0.02 });
                FX.spriteFx('bailu', 4, e.x, e.y - 60, { dir, size: 210 + k * 25, life: 0.36 });
              }
              SQ.Audio.play('crit');
            });
          }
          this.timer(0.78, () => {
            const targets = G.aliveEnemies();
            if (G.boss && !G.boss.dead) targets.push(G.boss);
            for (const e of targets) {
              const dir = Math.sign(e.x - self.x) || self.facing;
              const low = e.hp <= e.maxHp * 0.35;
              G.hurtEnemy(e, (low ? 235 : 168) * mult, { dir, knock: 180, heavy: true, crit: true, source: 'player', hitstop: 0.04 });
              FX.spriteFx('bailu', 6, e.x, e.y - 55, { dir, size: 300, life: 0.44 });
              if (low) FX.text(e.x, e.y - 120, '月蚀处决', { color: '#ffcf7a', size: 19, life: 0.9 });
            }
            const cx = self.x + self.facing * 90;
            FX.spriteFx('bailu', 8, cx, GROUND - 82, { dir: self.facing, size: 620, life: 0.82 });
            G.shake(20); G.hitstop(0.09);
            FX.flash('185,130,255', 0.26, 0.35);
            SQ.Audio.play('explode');
          });
          break;
        }
        default: break;
      }
    }

    takeDamage(dmg, srcX, opts) {
      const G = SQ.game;
      opts = opts || {};
      if (this.dead || this.invuln > 0 || this.iframes > 0) return 0;
      if (this.action && (this.action.type === 'ult' || this.action.type === 'ult2')) return 0;
      dmg = dmg * Math.max(0.32, 1 - this.char.defense - this.guard - (this.passives.guard ? 0.08 : 0));
      let absorbed = 0;
      if (this.shield > 0) {
        absorbed = Math.min(this.shield, dmg);
        this.shield -= absorbed;
        dmg -= absorbed;
        FX.ring(this.x, this.y - 50, { r0: 40, r1: 70, color: '#ffe6ac', life: 0.25, width: 4 });
        FX.sparks(this.x, this.y - 55, '#ffe6ac', 8, srcX < this.x ? 1 : -1);
        SQ.Audio.play('block');
        G.shake(3);
        if (dmg <= 0) return absorbed;
      }
      dmg = Math.max(1, Math.round(dmg));
      this.hp -= dmg;
      this.hurtFlash = 0.2;
      this.invuln = 0.68;
      this.hitstun = 0.22;
      this.combo = 0;
      this.comboTimer = 0;
      const dir = this.x < srcX ? -1 : 1;
      this.vx = dir * 170;
      if (this.onGround) { this.vy = -175; this.onGround = false; }
      FX.text(this.x, this.y - 112, '-' + dmg, { color: '#ff8a70', size: 18, life: 0.7, crit: false });
      FX.hitSpark(this.x, this.y - 55, '#ff6a55', true, -dir);
      G.onPlayerHurt(this, dmg);
      SQ.Audio.play('hurt');
      if (this.hp <= 0) {
        this.hp = 0;
        this.die();
      }
      return dmg + absorbed;
    }

    die() {
      if (this.dead) return;
      this.dead = true;
      this.hp = 0;
      this.action = null;
      this.ultActive = false;
      this.combo = 0;
      this.setAnim('dead', 0, true);
      FX.burst(this.x, this.y - 55, { count: 30, color: [this.color, this.accent, '#ffffff'], speed: 320, life: 0.9, size: 3.2, grav: 700 });
      FX.ring(this.x, this.y - 45, { r0: 10, r1: 150, color: this.color, life: 0.6, width: 4 });
      SQ.game.onPlayerDeath();
    }

    physics(dt) {
      const G = SQ.game;
      this.vy += GRAV * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND) {
        if (!this.onGround) {
          if (this.vy > 320) this.landT = 0.2;
          if (this.vy > 500) {
            FX.dust(this.x, GROUND, this.facing, 6);
            SQ.Audio.play('land');
          }
        }
        this.y = GROUND;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 0;
      } else {
        this.onGround = false;
      }
      const b = G.playerBounds();
      if (this.x < b.min) { this.x = b.min; if (this.vx < 0) this.vx = 0; }
      if (this.x > b.max) { this.x = b.max; if (this.vx > 0) this.vx = 0; }
    }

    updateAnim() {
      if (this.dead) { this.setAnim('dead'); return; }
      if (this.action) {
        const a = this.action;
        if (a.type === 'attack') { this.setAnim('attack', a.dur); this.comboIndex = a.index; }
        else if (a.type === 'ult') this.setAnim('ult', a.dur);
        else this.setAnim(a.anim || 'cast', a.dur);
        return;
      }
      if (this.hitstun > 0) { this.setAnim('hurt', 0.32); return; }
      if (!this.onGround) { this.setAnim(this.vy < 0 ? 'jump' : 'fall'); return; }
      if (Math.abs(this.vx) > 28) { this.setAnim('run'); return; }
      this.setAnim('idle');
    }

    trails() {}

    draw(ctx) {
      // 护盾光环
      if (this.shield > 0) {
        const t = performance.now() * 0.002;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,230,172,' + (0.35 + Math.sin(t * 3) * 0.12) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y - 54, 44 + Math.sin(t * 2) * 2, 58, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(224,176,92,0.06)';
        ctx.fill();
        ctx.restore();
      }
      if (this.energy >= 100 && !this.ultActive) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(this.x, this.y - 50, 6, this.x, this.y - 50, 80);
        g.addColorStop(0, 'rgba(255,210,130,0.10)');
        g.addColorStop(1, 'rgba(255,210,130,0)');
        ctx.fillStyle = g;
        ctx.fillRect(this.x - 90, this.y - 150, 180, 170);
        ctx.restore();
      }
      SQ.Rig.draw(ctx, this);
    }
  }

  /* ═══════════════════ 小怪 ═══════════════════ */
  class Enemy {
    constructor(type, x, level, opts) {
      opts = opts || {};
      const cfg = SQ.DATA.ENEMIES[type] || SQ.DATA.ENEMIES.thug;
      this.cfg = cfg;
      this.type = type;
      this.level = level;
      this.isBoss = false;
      this.appearance = cfg.appearance;
      this.color = opts.color || (SQ.Rig.STYLES[cfg.appearance] && SQ.Rig.STYLES[cfg.appearance].color) || '#aab';
      this.accent = (SQ.Rig.STYLES[cfg.appearance] && SQ.Rig.STYLES[cfg.appearance].accent) || '#dde';
      this.scale = cfg.scale * (opts.scale || 1);
      this.strokeWidth = cfg.stroke;
      this.x = x;
      this.y = GROUND;
      this.shadowY = GROUND;
      this.vx = 0;
      this.vy = 0;
      this.facing = -1;
      const chIdx = Math.floor((level.id - 1) / 9);
      const liIdx = (level.id - 1) % 9;
      const earlyHp = level.id === 1 ? 0.65 : (level.id === 2 ? 0.78 : 1);
      const earlyDmg = level.id === 1 ? 0.62 : (level.id === 2 ? 0.76 : 1);
      const postCh1Hp = chIdx >= 1 ? (1.28 + (chIdx - 1) * 0.08) : 1;
      const postCh1Dmg = chIdx >= 1 ? (1.45 + (chIdx - 1) * 0.11) : 1;
      const hpBase = level.id <= 2 ? 1.48 : 1.72;
      const dmgBase = chIdx === 0 ? (level.id <= 2 ? 2.15 : 2.48) : 4.2;
      const hpGrow = level.id <= 2 ? (1 + chIdx * 0.38 + liIdx * 0.032) : (1 + chIdx * 0.48 + liIdx * 0.045);
      const dmgGrow = level.id <= 2 ? (1 + chIdx * 0.36 + liIdx * 0.03) : (1 + chIdx * 0.45 + liIdx * 0.042);
      this.maxHp = Math.round(cfg.hp * hpGrow * hpBase * earlyHp * postCh1Hp * (opts.hpMul || 1));
      this.hp = this.maxHp;
      this.damage = cfg.damage * dmgGrow * dmgBase * earlyDmg * postCh1Dmg * (opts.dmgMul || 1);
      this.speed = cfg.speed * 1.08 * (opts.speedMul || 1);
      this.dead = false;
      this.deadT = 0;
      this.state = 'move';
      this.stateT = 0;
      this.attackCd = 0.45 + Math.random() * 0.75;
      this.anim = 'idle';
      this.animTime = 0;
      this.animDur = 0;
      this.phase = Math.random() * 6;
      this.hurtFlash = 0;
      this.hitstun = 0;
      this.invuln = 0.2;
      this.slowT = 0;
      this.flying = cfg.kind === 'flyer';
      this.hoverY = this.flying ? GROUND - (cfg.hover || 120) : GROUND;
      if (this.flying) this.y = this.hoverY;
      this.blinkCd = cfg.blink ? 2 + Math.random() * 2 : 0;
      this.diveHit = false;
      this.wander = Math.random() * 6.28;
      this.hpShow = 0;
      this.score = cfg.score;
      this.frozen = 0;
      this.isDummy = !!opts.isDummy;
      if (this.isDummy) {
        this.anchorX = x;
        this.maxHp = 999999;
        this.hp = 999999;
        this.damage = 14;
        this.speed = 0;
        this.scale = 1.12;
        this.flying = false;
        this.y = GROUND;
        this.invuln = 0;
        this.dummyTilt = 0;
        this.dummyTiltV = 0;
        this.dummyAtkCd = 2.6;
        this.state = 'idle';
      }
    }

    setAnim(name, dur, force) {
      if (force || this.anim !== name) { this.anim = name; this.animTime = 0; this.animDur = dur || 0; }
      else if (dur) this.animDur = dur;
    }

    alive() { return !this.dead; }

    update(dt) {
      const G = SQ.game;
      this.animTime += dt;
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      this.invuln = Math.max(0, this.invuln - dt);
      this.hpShow = Math.max(0, this.hpShow - dt);
      if (this.slowT > 0) this.slowT = Math.max(0, this.slowT - dt);
      if (this.isDummy) {
        this.updateDummy(dt);
        return;
      }

      if (this.dead) {
        this.deadT += dt;
        this.vy += GRAV * dt * 0.8;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.vx *= 0.85; }
        this.setAnim('dead');
        return;
      }
      if (this.hitstun > 0) {
        this.hitstun -= dt;
        this.physics(dt);
        this.setAnim('hurt', 0.3);
        return;
      }
      if (G.freezeTime > 0) {
        this.physics(dt);
        this.setAnim('idle');
        return;
      }
      if (this.frozen > 0) {
        this.frozen -= dt;
        this.physics(dt);
        return;
      }

      const p = G.player;
      const dx = p.x - this.x;
      this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.abs(dx);
      const cfg = this.cfg;
      const slow = this.slowT > 0 ? 0.45 : 1;
      this.attackCd -= dt;
      this.stateT += dt;

      if (this.state === 'move') {
        this.guarding = cfg.kind === 'shield';
        this.locomote(dt, p, dist, dx, slow);
        if (this.attackCd <= 0 && this.canAttack(dist, p)) this.startWindup();
      } else if (this.state === 'windup') {
        this.vx = U.approach(this.vx, 0, 2200 * dt);
        this.setAnim('cast', cfg.windup, true);
        if (this.stateT >= cfg.windup) this.beginActive();
      } else if (this.state === 'active') {
        this.activeUpdate(dt, p, dist, dx);
        if (this.stateT >= cfg.active) { this.state = 'recover'; this.stateT = 0; this.setAnim('idle', 0, true); }
      } else if (this.state === 'recover') {
        this.vx = U.approach(this.vx, 0, 2400 * dt);
        if (this.stateT >= cfg.recover) {
          this.state = 'move';
          this.stateT = 0;
          this.attackCd = cfg.attackCd * (0.62 + Math.random() * 0.38);
          this.guarding = false;
        }
      }

      this.physics(dt);
      this.separate(dt);
      this.updateAnim();
    }

    locomote(dt, p, dist, dx, slow) {
      const cfg = this.cfg;
      const dir = dx >= 0 ? 1 : -1;
      if (cfg.kind === 'ranged' || cfg.kind === 'caster' || cfg.kind === 'flame' || cfg.kind === 'frost') {
        const prefer = cfg.prefer || 300;
        if (dist < prefer * 0.62) this.vx = U.approach(this.vx, -dir * this.speed * slow, 1600 * dt);
        else if (dist > prefer * 1.15) this.vx = U.approach(this.vx, dir * this.speed * slow, 1600 * dt);
        else this.vx = U.approach(this.vx, dir * this.speed * slow * 0.25, 1200 * dt);
        if ((cfg.kind === 'caster' || cfg.kind === 'frost') && this.blinkCd > 0) {
          this.blinkCd -= dt;
          if (dist < 120 && this.blinkCd <= 0) {
            FX.burst(this.x, this.y - 45, { count: 14, color: ['#8f7ce8', '#d8d0ff'], speed: 200, life: 0.4, size: 3, grav: 0 });
            this.x = U.clamp(this.x - dir * 170, this.bounds().min, this.bounds().max);
            FX.burst(this.x, this.y - 45, { count: 14, color: ['#8f7ce8', '#d8d0ff'], speed: 200, life: 0.4, size: 3, grav: 0 });
            this.blinkCd = 3;
            SQ.Audio.play('wind');
          }
        }
      } else if (cfg.kind === 'flyer') {
        const targetY = this.hoverY + Math.sin(SQ.game.time * 2.2 + this.wander) * 12;
        this.y = U.damp(this.y, targetY, 4, dt);
        if (dist > 120) this.vx = U.approach(this.vx, dir * this.speed * slow, 1200 * dt);
        else this.vx = U.approach(this.vx, 0, 1400 * dt);
        this.vy = 0;
      } else if ((cfg.kind === 'assassin' || cfg.kind === 'reaper') && this.blinkCd > 0) {
        this.blinkCd -= dt;
        if (dist > 210 && this.blinkCd <= 0 && !this.dead) {
          FX.ghost(SQ.Rig.snapshot(this), { life: 0.3, alpha: 0.4 });
          const offset = cfg.kind === 'reaper' ? 105 : 60;
          this.x = U.clamp(p.x - p.facing * offset, this.bounds().min, this.bounds().max);
          this.facing = p.facing;
          this.blinkCd = cfg.blink || 3.4;
          this.attackCd = Math.min(this.attackCd, 0.24);
          this.hitstun = 0;
          FX.burst(this.x, this.y - 45, { count: 14, color: [this.color, this.accent], speed: 220, life: 0.4, size: 3, grav: 0 });
          SQ.Audio.play('wind');
        }
        if (dist > cfg.range * 0.8) this.vx = U.approach(this.vx, dir * this.speed * slow, 2200 * dt);
        else this.vx = U.approach(this.vx, 0, 2400 * dt);
      } else {
        const stop = cfg.range * 0.72;
        if (dist > stop) this.vx = U.approach(this.vx, dir * this.speed * slow, 1800 * dt);
        else this.vx = U.approach(this.vx, 0, 2200 * dt);
      }
    }

    canAttack(dist, p) {
      const cfg = this.cfg;
      if (cfg.kind === 'ranged' || cfg.kind === 'caster' || cfg.kind === 'flame' || cfg.kind === 'frost') return dist < cfg.range * 0.85 && dist > 85;
      if (cfg.kind === 'bomber') return dist < 78;
      if (cfg.kind === 'flyer') return dist < 150;
      return dist < cfg.range * 1.05 && Math.abs(p.y - this.y) < 120;
    }

    startWindup() {
      this.state = 'windup';
      this.stateT = 0;
      this.vx *= 0.2;
      this.diveHit = false;
      if (this.cfg.kind === 'bomber') this.setAnim('cast', this.cfg.windup, true);
      SQ.Audio.play('charge');
    }

    beginActive() {
      const G = SQ.game;
      const p = G.player;
      const cfg = this.cfg;
      const dx = p.x - this.x;
      const dir = dx >= 0 ? 1 : -1;
      const dist = Math.abs(dx);
      this.state = 'active';
      this.stateT = 0;
      this.setAnim('attack', 0.45, true);
      this.animTime = 0.1;

      if (cfg.kind === 'melee') {
        this.vx = dir * 120;
        this.strike(dist, dir);
      } else if (cfg.kind === 'dash') {
        this.vx = dir * (cfg.lunge || 560);
        this.strike(dist, dir, 1.15);
        FX.dust(this.x, this.y, -dir, 5);
      } else if (cfg.kind === 'shield') {
        this.strike(dist, dir, 1.05);
        G.shake(5);
      } else if (cfg.kind === 'ranged') {
        const sy = this.y - 62;
        const tx = p.x, ty = p.y - 55;
        let ang = Math.atan2(ty - sy, tx - (this.x + dir * 20));
        const sp = cfg.projSpeed || 420;
        G.spawnProjectile({
          x: this.x + dir * 16, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
          r: 6, damage: this.damage, owner: 'enemy', life: 2.2, color: '#d6ffd9',
          type: 'arrow', knock: 60
        });
        FX.ring(this.x + dir * 16, sy, { r0: 3, r1: 24, color: '#d6ffd9', life: 0.2, width: 2 });
        SQ.Audio.play('arrow');
      } else if (cfg.kind === 'caster') {
        const sy = this.y - 74;
        const ang = Math.atan2((p.y - 55) - sy, p.x - this.x);
        G.spawnProjectile({
          x: this.x + dir * 18, y: sy, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230,
          r: 12, damage: this.damage, owner: 'enemy', life: 3.4, color: '#b9a6ff',
          type: 'darkOrb', homing: true, target: p, knock: 60
        });
        FX.burst(this.x + dir * 18, sy, { count: 12, color: ['#8f7ce8', '#d8d0ff'], speed: 160, life: 0.5, size: 2.4, grav: 0 });
        SQ.Audio.play('skill');
      } else if (cfg.kind === 'bomber') {
        // 自爆
        const bx = this.x, by = this.y - 40;
        FX.spriteFx('hit', 4, bx, by, { dir: 1, size: 240, life: 0.42 });
        FX.burst(bx, by, { count: 40, color: ['#ffb347', '#ff6a3d', '#ffe1a0'], speed: 430, life: 0.7, size: 4, grav: 500 });
        FX.ring(bx, by, { r0: 10, r1: cfg.blast, color: '#ffb347', life: 0.4, width: 6, fill: true });
        G.shake(12);
        SQ.Audio.play('explode');
        if (Math.abs(p.x - bx) < cfg.blast && p.y > GROUND - 110) {
          G.hurtPlayer(this.damage, bx, { knock: 260 });
        }
        this.die(true);
        return;
      } else if (cfg.kind === 'flyer') {
        this.vx = dir * 540;
        this.vy = (p.y - 40 - (this.y - 40)) / 0.35;
        this.diveHit = false;
        SQ.Audio.play('wind');
      } else if (cfg.kind === 'assassin') {
        // 闪现到身后
        this.x = U.clamp(p.x - p.facing * 62, this.bounds().min, this.bounds().max);
        this.facing = p.facing;
        FX.ghost(SQ.Rig.snapshot(this), { life: 0.28, alpha: 0.4 });
        this.strike(40, p.facing, 1.1);
        this.vx = 0;
      } else if (cfg.kind === 'spear') {
        // 长枪直刺冲锋
        this.vx = dir * (cfg.lunge || 520);
        FX.spriteFx('mobMelee', 0, this.x + dir * 72, this.y - 56, { dir, size: 220, life: 0.28, vx: dir * 160 });
        if (Math.abs(p.x - this.x) < cfg.range + 34 && Math.abs((p.y - 55) - (this.y - 55)) < 96) {
          G.hurtPlayer(this.damage, this.x, { knock: 240 });
        }
        SQ.Audio.play('heavySwing');
      } else if (cfg.kind === 'heavy') {
        // 重锤砸地 + 冲击波
        this.vx = 0;
        FX.spriteFx('mobMelee', 1, this.x + dir * 34, GROUND - 8, { dir, size: 270, life: 0.42, anchorY: 0.85 });
        G.spawnShockwave(this.x + dir * 24, dir, { damage: this.damage * 0.82, speed: 460, color: '#ffd08a', owner: 'enemy' });
        if (Math.abs(p.x - this.x) < cfg.range + 42 && p.y > GROUND - 95) {
          G.hurtPlayer(this.damage * 1.12, this.x, { knock: 290 });
        }
        G.shake(9);
        SQ.Audio.play('heavy');
      } else if (cfg.kind === 'whirl') {
        // 狂僧旋风突进
        this.vx = dir * 360;
        this._whirlTick = 0;
        FX.spriteFx('mobMelee', 2, this.x, this.y - 56, { dir, size: 230, life: 0.44, vx: dir * 220 });
        SQ.Audio.play('wind');
      } else if (cfg.kind === 'flame') {
        // 火铳手三发扇形烈焰弹
        const sy = this.y - 60;
        const baseAng = Math.atan2((p.y - 55) - sy, p.x - this.x);
        const sp = cfg.projSpeed || 460;
        FX.spriteFx('mobMagic', 0, this.x + dir * 48, sy, { dir, size: 195, life: 0.30 });
        for (let k = -1; k <= 1; k++) {
          const ang = baseAng + k * 0.16;
          G.spawnProjectile({
            x: this.x + dir * 22, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
            r: 8, damage: this.damage * 0.72, owner: 'enemy', life: 1.6, color: '#ff8a3a',
            type: 'fireFist', knock: 80
          });
        }
        SQ.Audio.play('fire');
      } else if (cfg.kind === 'frost') {
        // 寒冰巫双发冰锥 + 脚下凝结寒冰阵
        const sy = this.y - 68;
        const baseAng = Math.atan2((p.y - 55) - sy, p.x - this.x);
        const sp = cfg.projSpeed || 390;
        FX.spriteFx('mobMagic', 1, this.x + dir * 36, sy, { dir, size: 210, life: 0.36 });
        for (let k = -1; k <= 1; k += 2) {
          const ang = baseAng + k * 0.1;
          G.spawnProjectile({
            x: this.x + dir * 18, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
            r: 9, damage: this.damage * 0.78, owner: 'enemy', life: 2.0, color: '#8fdcff',
            type: 'ice', knock: 70
          });
        }
        if (G.hazards.length < 5) {
          G.hazards.push({ x: U.clamp(p.x, this.bounds().min + 40, this.bounds().max - 40), t: 3.4, max: 3.4, damage: this.damage * 0.42, tick: 0.7 });
          FX.spriteFx('mobMagic', 2, p.x, GROUND - 8, { dir: 1, size: 190, life: 0.42, anchorY: 0.85 });
        }
        SQ.Audio.play('ice');
      } else if (cfg.kind === 'reaper') {
        // 勾魂使锁链镰刀远距横扫
        this.vx = dir * 220;
        FX.spriteFx('mobMelee', 3, this.x + dir * 78, this.y - 58, { dir, size: 255, life: 0.34 });
        FX.spriteFx('mobMagic', 3, this.x + dir * 82, this.y - 58, { dir, size: 240, life: 0.34 });
        if (Math.abs(p.x - this.x) < cfg.range + 30 && Math.abs((p.y - 55) - (this.y - 55)) < 110) {
          G.hurtPlayer(this.damage * 1.05, this.x, { knock: -110 });
        }
        SQ.Audio.play('heavySwing');
      }
    }

    strike(dist, dir, mul) {
      const G = SQ.game;
      const p = G.player;
      const range = (this.cfg.range + 26) * (mul || 1);
      if (Math.abs(p.x - this.x) < range && Math.abs((p.y - 55) - (this.y - 55)) < 110) {
        G.hurtPlayer(this.damage, this.x, { knock: 190 });
      }
      FX.spriteFx('hit', 3, this.x + dir * 42, this.y - 56, { dir, size: 142, life: 0.22 });
      FX.slash(this.x + dir * 30, this.y - 55, {
        r: this.cfg.range * 0.85, a0: -1.0, a1: 0.9, dir,
        color: this.accent, life: 0.18, width: 8
      });
    }

    activeUpdate(dt, p, dist, dx) {
      const cfg = this.cfg;
      if (cfg.kind === 'dash' || cfg.kind === 'shield' || cfg.kind === 'spear' || cfg.kind === 'reaper') {
        this.vx *= Math.pow(0.02, dt);
      } else if (cfg.kind === 'whirl') {
        this._whirlTick = (this._whirlTick || 0) - dt;
        if (this._whirlTick <= 0) {
          this._whirlTick = 0.2;
          if (Math.abs(p.x - this.x) < cfg.range + 26 && Math.abs((p.y - 55) - (this.y - 55)) < 100) {
            SQ.game.hurtPlayer(this.damage * 0.65, this.x, { knock: 130 });
          }
        }
      } else if (cfg.kind === 'flyer') {
        if (!this.diveHit && Math.abs(p.x - this.x) < 46 && Math.abs((p.y - 50) - (this.y - 50)) < 70) {
          this.diveHit = true;
          SQ.game.hurtPlayer(this.damage, this.x, { knock: 220 });
          FX.hitSpark(p.x, p.y - 55, this.accent, false, this.facing);
        }
        if (this.y > GROUND - 30) this.vy = -200;
      } else {
        this.vx = U.approach(this.vx, 0, 2600 * dt);
      }
    }

    physics(dt) {
      const G = SQ.game;
      if (this.flying) {
        this.x += this.vx * dt;
        if (this.y < GROUND) {
          this.y += this.vy * dt;
          if (this.y > GROUND - 20) { this.y = GROUND - 20; this.vy = 0; }
        }
      } else {
        this.vy += GRAV * dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND) {
          this.y = GROUND;
          this.vy = 0;
        }
      }
      const b = this.bounds();
      if (this.x < b.min) { this.x = b.min; if (this.vx < 0) this.vx = 0; }
      if (this.x > b.max) { this.x = b.max; if (this.vx > 0) this.vx = 0; }
    }

    bounds() {
      const G = SQ.game;
      if (G.arena) return { min: G.arena.x - 120, max: G.arena.x + G.arena.w + 120 };
      return { min: 40, max: G.level.width - 40 };
    }

    separate(dt) {
      const G = SQ.game;
      const p = G.player;
      if (p && !p.dead && Math.abs(this.y - p.y) < 70) {
        const d = this.x - p.x;
        const min = 72;
        if (Math.abs(d) < min) {
          const dir = d === 0 ? (this.facing > 0 ? -1 : 1) : Math.sign(d);
          const push = (min - Math.abs(d));
          this.x += dir * push * Math.min(1, dt * 8);
          if (this.state === 'move') this.vx *= 0.7;
        }
      }
      for (const o of G.enemies) {
        if (o === this || o.dead) continue;
        const d = o.x - this.x;
        if (Math.abs(d) < 56 && Math.abs(this.y - o.y) < 24) {
          const push = (56 - Math.abs(d)) * 0.5;
          this.x -= Math.sign(d || 1) * push * dt * 6;
        }
      }
    }

    updateAnim() {
      if (this.dead) { this.setAnim('dead'); return; }
      if (this.hitstun > 0) { this.setAnim('hurt', 0.3); return; }
      if (this.state === 'windup') { this.setAnim('cast', this.cfg.windup); return; }
      if (this.state === 'active') { this.setAnim('attack', 0.45); return; }
      if (this.flying) { this.setAnim('hover', 0, true); return; }
      if (Math.abs(this.vx) > 25) { this.setAnim('run'); return; }
      this.setAnim('idle');
    }

    takeDamage(dmg, opts) {
      opts = opts || {};
      if (this.dead) return 0;
      if (this.invuln > 0 && !opts.force) return 0;
      const G = SQ.game;
      const p = G.player;
      let blocked = false;
      const front = p && ((p.x > this.x && this.facing > 0) || (p.x < this.x && this.facing < 0));
      if (this.cfg.block && this.state === 'move' && front && !opts.heavy) {
        dmg *= (1 - this.cfg.block);
        blocked = true;
      }
      dmg = Math.max(1, dmg);
      this.hp -= dmg;
      this.hpShow = 2.2;
      this.hurtFlash = 0.13;
      FX.text(this.x + U.rand(-26, 26), this.y - 96 * this.scale - U.rand(0, 18), Math.round(dmg), {
        color: opts.crit ? '#ffe08a' : '#fff1cf', size: opts.crit ? 23 : 16, crit: !!opts.crit, life: 0.65
      });
      if (this.isDummy) {
        this.hp = this.maxHp;
        this.hpShow = 0;
        const dir = opts.dir || 1;
        this.dummyTiltV = (this.dummyTiltV || 0) + dir * (opts.heavy ? 6.8 : 4.2);
        this.vx = dir * Math.min(180, (opts.knock || 60) * 0.45);
        if (opts.launch && this.y >= GROUND - 2) this.vy = Math.max(-240, opts.launch * 0.35);
        this.hitstun = Math.max(this.hitstun, opts.heavy ? 0.16 : 0.08);
        FX.sparks(this.x, this.y - 62 * this.scale, '#e6b872', opts.heavy ? 9 : 5, dir);
        return dmg;
      }
      if (blocked) {
        FX.sparks(this.x + (p.x > this.x ? 18 : -18), this.y - 55, '#bcd8f0', 7, p.x > this.x ? -1 : 1);
        SQ.Audio.play('block');
      } else {
        FX.sparks(this.x, this.y - 55 * this.scale, this.color, opts.heavy ? 9 : 5, (opts.dir || 1));
        const k = 1 - this.cfg.poise * 0.85;
        this.vx = (opts.dir || 1) * (opts.knock || 60) * k;
        if (opts.launch) this.vy = opts.launch * (1 - this.cfg.poise * 0.5);
        this.hitstun = Math.max(this.hitstun, opts.heavy ? 0.26 : 0.11);
        this.state = 'move';
        this.stateT = 0;
        this.guarding = false;
      }
      if (this.hp <= 0) this.die();
      return dmg;
    }

    updateDummy(dt) {
      const G = SQ.game;
      const p = G.player;
      this.hp = this.maxHp;
      this.dead = false;
      this.facing = (p && p.x >= this.x) ? 1 : -1;
      if (this.hitstun > 0) this.hitstun = Math.max(0, this.hitstun - dt);
      // 弹簧回摆
      const kSpring = 48, damp = 7.5;
      this.dummyTiltV += (-kSpring * this.dummyTilt - damp * this.dummyTiltV) * dt;
      this.dummyTilt = U.clamp(this.dummyTilt + this.dummyTiltV * dt, -0.45, 0.45);
      // 物理回弹到演武桩锚点
      this.vy += GRAV * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; }
      this.vx = U.approach(this.vx, 0, 1400 * dt);
      if (this.hitstun <= 0 && Math.abs(this.x - this.anchorX) > 2) {
        this.x = U.damp(this.x, this.anchorX, 3.8, dt);
      }
      // 可选：木桩反击练习
      const canAtk = !!(G.trainingOpts && G.trainingOpts.dummyAttack);
      if (!canAtk) {
        this.state = 'idle';
        this.stateT = 0;
        this.dummyAtkCd = 1.6;
        return;
      }
      this.stateT += dt;
      if (this.state === 'idle') {
        this.dummyAtkCd -= dt;
        if (this.dummyAtkCd <= 0 && p && !p.dead && Math.abs(p.x - this.x) < 165) {
          this.state = 'windup';
          this.stateT = 0;
          SQ.Audio.play('charge');
        }
      } else if (this.state === 'windup') {
        if (this.stateT >= 0.65) {
          this.state = 'active';
          this.stateT = 0;
          this.dummyTiltV += this.facing * 5.2;
          FX.slash(this.x + this.facing * 42, this.y - 62, {
            r: 86, a0: -1.1, a1: 1.0, dir: this.facing, color: '#e6b872', life: 0.22, width: 10
          });
          if (p && !p.dead && Math.abs(p.x - this.x) < 125 && Math.abs((p.y - 55) - (this.y - 55)) < 110) {
            G.hurtPlayer(this.damage, this.x, { knock: 180 });
          }
          SQ.Audio.play('heavySwing');
        }
      } else if (this.state === 'active') {
        if (this.stateT >= 0.32) {
          this.state = 'idle';
          this.stateT = 0;
          this.dummyAtkCd = 2.2;
        }
      }
    }

    drawDummy(ctx) {
      const s = this.scale || 1.12;
      ctx.save();
      ctx.translate(this.x, this.y);
      // 地面底座阴影
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 34 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // 底座石盘
      ctx.fillStyle = '#3a3430';
      ctx.strokeStyle = 'rgba(235,200,126,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -3 * s, 26 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 受击摇摆主体
      ctx.rotate(this.dummyTilt || 0);
      const flash = this.hurtFlash > 0;
      // 主桩木身
      const grad = ctx.createLinearGradient(-13 * s, 0, 13 * s, 0);
      grad.addColorStop(0, flash ? '#fff2d8' : '#5e3d24');
      grad.addColorStop(0.45, flash ? '#ffffff' : '#9c6b3f');
      grad.addColorStop(1, flash ? '#f5d8a8' : '#4a2e1a');
      ctx.fillStyle = grad;
      U.roundRect(ctx, -12 * s, -102 * s, 24 * s, 98 * s, 8 * s);
      ctx.fill();
      ctx.strokeStyle = flash ? '#fff' : '#2a180d';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 顶部圆木头
      ctx.beginPath();
      ctx.arc(0, -108 * s, 14 * s, 0, Math.PI * 2);
      ctx.fillStyle = flash ? '#ffffff' : '#8c5e35';
      ctx.fill();
      ctx.stroke();
      // 红色束腰绸带与靶心
      ctx.fillStyle = flash ? '#ffd6c8' : '#b83227';
      ctx.fillRect(-13 * s, -66 * s, 26 * s, 14 * s);
      ctx.strokeStyle = '#f2cf88';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -59 * s, 5 * s, 0, Math.PI * 2);
      ctx.stroke();
      // 咏春木人桩双臂与横桩腿
      ctx.strokeStyle = flash ? '#fff6e0' : '#7b4f2b';
      ctx.lineWidth = 7 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10 * s, -82 * s); ctx.lineTo(-30 * s, -74 * s);
      ctx.moveTo(10 * s, -74 * s); ctx.lineTo(30 * s, -66 * s);
      ctx.moveTo(8 * s, -32 * s); ctx.lineTo(24 * s, -22 * s); ctx.lineTo(24 * s, -6 * s);
      ctx.stroke();
      // 头顶标识
      ctx.font = '700 11px "PingFang SC",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,232,182,0.88)';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeText('演武木桩', 0, -130 * s);
      ctx.fillText('演武木桩', 0, -130 * s);
      ctx.restore();
    }

    die(silent) {
      if (this.dead) return;
      this.dead = true;
      this.deadT = 0;
      this.state = 'dead';
      const p = SQ.game.player;
      this.vx = (p.x < this.x ? 1 : -1) * 180;
      this.vy = -320;
      this.setAnim('dead', 0, true);
      if (!silent) {
        FX.burst(this.x, this.y - 45 * this.scale, {
          count: 18, color: [this.color, this.accent, '#ffffff'],
          speed: 260, life: 0.7, size: 3, grav: 900, shape: 'shard'
        });
        FX.ring(this.x, this.y - 40, { r0: 5, r1: 70, color: this.color, life: 0.4, width: 3 });
        SQ.game.onEnemyKilled(this);
      }
    }

    draw(ctx) {
      if (this.isDummy) { this.drawDummy(ctx); return; }
      SQ.Rig.draw(ctx, this);
    }
  }

  /* ═══════════════════ 首领 ═══════════════════ */
  class Boss {
    constructor(def, level, opts) {
      opts = opts || {};
      this.def = def;
      this.level = level;
      this.isRush = !!(level && level.bossRush);
      this.rushPack = !!opts.rushPack;
      this.packSlot = opts.packSlot || 0;
      this.rushIndex = opts.rushIndex || 0;
      this.isBoss = true;
      this.elite = def.kind === 'elite';
      this.appearance = null;
      this.color = def.color || '#ff7a33';
      this.accent = '#ffd08a';
      this.scale = def.scale || 1.4;
      this.strokeWidth = 7;
      this.name = def.name;
      this.title = def.title;
      this.line = def.line || '';
      this.score = def.score || 400;
      this.dead = false;
      this.deadT = 0;
      this.hurtFlash = 0;
      this.invuln = 0;
      this.active = false;
      this.state = 'idle';
      this.stateT = 0;
      this.cooldown = 1.2;
      this.phase2 = false;
      this.phaseRatio = 0.5;
      this.phaseLine = '';
      this.anim = 'idle';
      this.animTime = 0;
      this.animDur = 0;
      this.phase = Math.random() * 6;
      this.shadowY = GROUND;
      this.ability = null;
      this.charging = 0;
      this.chargeHit = false;
      this.float = false;

      const chIdx = level ? Math.floor((level.id - 1) / 9) : 0;
      const rushP = this.isRush ? U.clamp(this.rushIndex / 26, 0, 1) : 0;
      if (this.elite) {
        const base = SQ.DATA.ENEMIES[def.base] || SQ.DATA.ENEMIES.blade;
        this.base = base;
        const eliteApp = 'elite' + base.id.charAt(0).toUpperCase() + base.id.slice(1);
        this.appearance = (SQ.Rig && SQ.Rig.STYLES && SQ.Rig.STYLES[eliteApp]) ? eliteApp : base.appearance;
        this.color = def.color || (SQ.Rig.STYLES[base.appearance] && SQ.Rig.STYLES[base.appearance].color) || this.color;
        this.accent = (SQ.Rig.STYLES[base.appearance] && SQ.Rig.STYLES[base.appearance].accent) || '#ffe6ac';
        this.scale = def.scale || base.scale * 1.32;
        this.strokeWidth = base.stroke + 1.3;
        if (this.isRush) {
          const chScale = Math.floor(this.rushIndex / 3);
          const baseHp = Math.max(def.hp || 500, 1750 + chScale * 380);
          const baseDmg = Math.max(def.damage || 14, 28 + chScale * 3.0);
          if (this.rushPack) {
            // 四首齐出：高血高攻终局强度
            this.maxHp = Math.round(baseHp * (1.45 + rushP * 0.85));
            this.damage = baseDmg * (4.2 + rushP * 1.8);
            this.speed = base.speed * 1.24;
          } else {
            this.maxHp = Math.round(baseHp * (3.2 + rushP * 1.5));
            this.damage = baseDmg * (6.8 + rushP * 2.4);
            this.speed = base.speed * 1.32;
          }
        } else {
          const earlyHp = level && level.id === 1 ? 0.68 : (level && level.id === 2 ? 0.80 : 1);
          const earlyDmg = level && level.id === 1 ? 0.65 : (level && level.id === 2 ? 0.78 : 1);
          const eliteHpMul = chIdx >= 1 ? (1.65 + chIdx * 0.34) : 1.45;
          const eliteDmgMul = chIdx >= 1 ? (4.5 + chIdx * 1.05) : 2.75;
          this.maxHp = Math.round((def.hp || 500) * eliteHpMul * earlyHp);
          this.damage = (def.damage || 14) * eliteDmgMul * earlyDmg;
          this.speed = base.speed * (chIdx < 2 ? 1.06 : 1.16);
        }
        this.range = base.range * 1.18;
        this.phaseRatio = 0.5;
        this.phaseLine = '困兽犹斗';
        this.x = 0;
        this.y = GROUND;
        this.vx = 0;
        this.vy = 0;
        this.facing = -1;
        this.specialCd = this.rushPack ? (2.5 + this.packSlot * 0.65) : (this.isRush ? 2.2 : (chIdx < 2 ? 3.4 : 2.7));
        this.attackCd = this.rushPack ? (0.62 + this.packSlot * 0.2) : (this.isRush ? 0.52 : (chIdx < 2 ? 0.72 : 0.58));
      } else {
        const cfg = SQ.DATA.BOSSES[def.bossId];
        this.cfg = cfg;
        this.name = cfg.name;
        this.title = cfg.title;
        this.line = cfg.line;
        this.score = cfg.score || 800;
        this.appearance = cfg.appearance;
        this.color = cfg.bodyColor || cfg.color;
        this.auraColor = cfg.color;
        this.accent = SQ.Rig.STYLES[cfg.appearance].accent;
        this.scale = cfg.scale;
        this.strokeWidth = cfg.stroke;
        if (this.isRush) {
          // 守关大首领孤身压阵：终局高压血量、攻击与攻势
          const chScale = Math.floor(this.rushIndex / 3);
          const baseHp = Math.max(cfg.hp, 3400 + chScale * 520);
          const baseDmg = Math.max(cfg.damage, 30 + chScale * 2.6);
          this.maxHp = Math.round(baseHp * (2.85 + rushP * 1.35));
          this.damage = baseDmg * (5.6 + rushP * 2.2);
          this.speed = 212;
        } else {
          this.maxHp = Math.round(cfg.hp * (1.60 + chIdx * 0.26));
          this.damage = cfg.damage * (2.95 + chIdx * 0.68);
          this.speed = chIdx < 2 ? 152 : 172;
        }
        this.phaseRatio = cfg.phase2 || 0.5;
        this.phaseLine = cfg.phaseLine || '';
        this.float = !!cfg.float;
        this.x = 0;
        this.y = this.float ? GROUND - cfg.float : GROUND;
        this.vx = 0;
        this.vy = 0;
        this.facing = -1;
        this.abilityCount = 0;
        this.lastAbility = '';
      }
      this.hp = this.maxHp;
      this.maxHpShown = this.maxHp;
    }

    place(x) {
      this.x = x;
      this.y = this.float ? GROUND - (this.cfg && this.cfg.float ? this.cfg.float : 26) : GROUND;
      this.facing = -1;
    }

    setAnim(name, dur, force) {
      if (force || this.anim !== name) { this.anim = name; this.animTime = 0; this.animDur = dur || 0; }
      else if (dur) this.animDur = dur;
    }

    vfxSheet() {
      return (this.cfg && this.cfg.vfx) || 'boss';
    }

    beginAbility(name, dur) {
      this.currentSkillId = name;
      this.ability = { name, t: 0, dur, steps: [], idx: 0 };
      this.state = 'ability';
      this.vx = 0;
      this.setAnim('cast', dur, true);
    }

    addStep(t, fn) {
      if (!this.ability) return;
      this.ability.steps.push({ t, fn });
    }

    addAnim(t, name, dur) {
      this.addStep(t, () => { this.setAnim(name, dur, true); });
    }

    update(dt) {
      this.animTime += dt;
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      this.invuln = Math.max(0, this.invuln - dt);
      if (this.dead) {
        this.deadT += dt;
        this.vy += GRAV * dt * 0.8;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; this.vx *= 0.9; }
        this.setAnim('dead');
        return;
      }
      if (!this.active) return;
      if (this.hitstun > 0) {
        this.hitstun -= dt;
        this.vx = U.approach(this.vx, 0, 2000 * dt);
        this.physics(dt);
        this.setAnim('hurt', 0.3);
        return;
      }
      if (this.state === 'phase') {
        this.stateT += dt;
        this.vx = 0;
        if (this.stateT > 1.5) {
          this.state = 'idle';
          this.cooldown = 0.4;
          this.phase2 = true;
          this.invuln = 0;
          this.setAnim('idle', 0, true);
        }
        this.physics(dt);
        return;
      }
      if (this.elite) this.updateElite(dt);
      else this.updateMajor(dt);
      this.physics(dt);
    }

    physics(dt) {
      const G = SQ.game;
      if (!this.flying) {
        this.vy += GRAV * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND) { this.y = GROUND; this.vy = 0; }
      }
      this.x += this.vx * dt;
      const ar = G.arena || { x: 40, w: G.level.width - 120 };
      const min = ar.x + 70, max = ar.x + ar.w - 70;
      if (this.x < min) { this.x = min; if (this.vx < 0) this.vx = 0; }
      if (this.x > max) { this.x = max; if (this.vx > 0) this.vx = 0; }
      if (this.float && this.cfg) {
        const baseY = GROUND - this.cfg.float;
        this.y = baseY + Math.sin(SQ.game.time * 2.1) * 6;
      }
      if (this.charging > 0) {
        this.charging -= dt;
        const p = G.player;
        if (!this.chargeHit && Math.abs(p.x - this.x) < 62 && Math.abs(p.y - this.y) < 120) {
          this.chargeHit = true;
          G.hurtPlayer(this.damage * 1.2, this.x, { knock: 320 });
          FX.hitSpark(p.x, p.y - 55, this.accent, true, this.facing);
        }
      }
    }

    /* 精英首领 */
    updateElite(dt) {
      const G = SQ.game;
      const p = G.player;
      const dx = p.x - this.x;
      const dist = Math.abs(dx);
      this.facing = dx >= 0 ? 1 : -1;
      this.stateT += dt;
      this.attackCd -= dt;
      this.specialCd -= dt;

      // 四首混战时彼此轻推散开，避免重叠在同一位置
      if (this.rushPack) {
        for (const o of G.enemies) {
          if (o === this || o.dead) continue;
          const sd = o.x - this.x;
          if (Math.abs(sd) < 68) {
            this.x -= Math.sign(sd || (this.packSlot % 2 ? 1 : -1)) * (68 - Math.abs(sd)) * Math.min(1, dt * 5);
          }
        }
      }
      if (this.state === 'idle') {
        const spd = this.speed * (this.phase2 ? 1.22 : 1);
        if (dist > this.range * 0.85) this.vx = U.approach(this.vx, this.facing * spd, 1600 * dt);
        else this.vx = U.approach(this.vx, 0, 2400 * dt);
        const wind = this.isRush ? 0.40 : 0.42;
        if (this.attackCd <= 0 && dist < this.range * 1.25) {
          this.state = 'windup'; this.stateT = 0; this.vx = 0;
          this.setAnim('cast', wind, true);
          SQ.Audio.play('charge');
        }
        if (this.specialCd <= 0 && this.state === 'idle') this.eliteSpecial();
      } else if (this.state === 'windup') {
        const wind = this.isRush ? 0.40 : 0.42;
        this.vx = U.approach(this.vx, 0, 2400 * dt);
        if (this.stateT >= wind) {
          this.state = 'active'; this.stateT = 0;
          this.setAnim('attack', 0.45, true);
          this.animTime = 0.1;
          FX.spriteFx(this.def.base === 'archer' || this.def.base === 'mage' ? 'eliteRanged' : 'eliteMelee', 2, this.x + this.facing * 56, this.y - 62, { dir: this.facing, size: 220, life: 0.3 });
          if (dist < this.range * 1.55) {
            G.hurtPlayer(this.damage, this.x, { knock: 240 });
          }
          G.shake(6);
          SQ.Audio.play('heavySwing');
        }
      } else if (this.state === 'active') {
        this.vx = U.approach(this.vx, 0, 2200 * dt);
        if (this.stateT >= 0.4) {
          this.state = 'recover'; this.stateT = 0;
          this.attackCd = this.rushPack ? (0.68 + Math.random() * 0.35) : (this.isRush ? (0.42 + Math.random() * 0.28) : (0.58 + Math.random() * 0.40));
          this.setAnim('idle', 0, true);
        }
      } else if (this.state === 'recover') {
        this.vx = U.approach(this.vx, 0, 2200 * dt);
        if (this.stateT >= (this.isRush ? 0.30 : 0.40)) { this.state = 'idle'; this.stateT = 0; }
      }
      if (this.state !== 'windup' && this.state !== 'active') {
        if (dist > this.range * 0.85) this.setAnim(Math.abs(this.vx) > 20 ? 'run' : 'idle');
        else this.setAnim('idle');
      }
    }

    eliteSpecial() {
      const G = SQ.game;
      const p = G.player;
      this.specialCd = this.rushPack ? (3.0 + Math.random() * 1.1) : (this.isRush ? (2.2 + Math.random() * 0.8) : (3.3 + Math.random() * 1.1));
      const base = this.def.base;
      if (base === 'archer') {
        this.setAnim('cast', 0.5, true);
        G.toastShort(this.name + ' · 灵羽三连射', 'boss');
        FX.spriteFx('eliteRanged', 0, this.x + this.facing * 54, this.y - 70, { dir: this.facing, size: 250, life: 0.36 });
        for (let k = -1; k <= 1; k++) {
          const sy = this.y - 70;
          const ang = Math.atan2((p.y - 55) - sy, p.x - this.x) + k * 0.16;
          G.spawnProjectile({
            x: this.x + this.facing * 20, y: sy,
            vx: Math.cos(ang) * 540, vy: Math.sin(ang) * 540,
            r: 8, damage: this.damage * 0.82, owner: 'enemy', life: 2.4,
            color: '#52e69c', type: 'arrow', knock: 70
          });
        }
        SQ.Audio.play('arrow');
      } else if (base === 'shield') {
        this.setAnim('cast', 0.6, true);
        this.state = 'windup'; this.stateT = 0.2;
        G.spawnShockwave(this.x, -1, { damage: this.damage * 0.92, speed: 550, color: '#ffe6b0', owner: 'enemy' });
        G.spawnShockwave(this.x, 1, { damage: this.damage * 0.92, speed: 550, color: '#ffe6b0', owner: 'enemy' });
        FX.spriteFx('eliteMelee', 1, this.x, GROUND - 8, { dir: this.facing, size: 320, life: 0.44, anchorY: 0.85 });
        G.shake(12);
        SQ.Audio.play('heavy');
        G.toastShort(this.name + ' · 重盾震地', 'boss');
      } else if (base === 'assassin') {
        FX.ghost(SQ.Rig.snapshot(this), { life: 0.3, alpha: 0.5 });
        this.x = U.clamp(p.x - p.facing * 52, G.arena.x + 50, G.arena.x + G.arena.w - 50);
        this.facing = p.facing;
        G.hurtPlayer(this.damage * 1.12, this.x, { knock: 180 });
        FX.spriteFx('eliteMelee', 2, p.x, p.y - 56, { dir: this.facing, size: 270, life: 0.34 });
        SQ.Audio.play('crit');
        G.toastShort(this.name + ' · 血月影袭', 'boss');
      } else if (base === 'mage') {
        this.setAnim('cast', 0.6, true);
        FX.spriteFx('eliteRanged', 1, this.x, this.y - 54, { dir: this.facing, size: 290, life: 0.48 });
        for (let k = -1; k <= 1; k++) {
          const sy = this.y - 78 + k * 14;
          const ang = Math.atan2((p.y - 55) - sy, p.x - this.x) + k * 0.2;
          G.spawnProjectile({
            x: this.x + this.facing * 24, y: sy,
            vx: Math.cos(ang) * 280, vy: Math.sin(ang) * 280,
            r: 12, damage: this.damage * 0.78, owner: 'enemy', life: 3.0,
            color: '#b896ff', type: 'darkOrb', homing: true, target: p, knock: 70
          });
        }
        SQ.Audio.play('skill');
        G.toastShort(this.name + ' · 鬼符咒阵', 'boss');
      } else if (base === 'bomber') {
        this.setAnim('cast', 0.6, true);
        FX.spriteFx('eliteMelee', 3, this.x + this.facing * 45, this.y - 56, { dir: this.facing, size: 280, life: 0.42 });
        for (let k = -1; k <= 1; k++) {
          const tx = p.x + k * 95;
          const sx = this.x + this.facing * 24, sy = this.y - 78;
          const flight = 0.78;
          G.spawnProjectile({
            x: sx, y: sy, vx: (tx - sx) / flight, vy: -0.5 * 1400 * flight, gravity: 1400,
            r: 14, damage: this.damage * 0.9, owner: 'enemy', life: 2.0,
            color: '#ff9633', type: 'lavaRock', blast: 82, knock: 190
          });
        }
        G.shake(8);
        SQ.Audio.play('explode');
        G.toastShort(this.name + ' · 连环爆炎', 'boss');
      } else if (base === 'flyer') {
        this.setAnim('dash', 0.55, true);
        this.vx = this.facing * 680;
        this.charging = 0.42;
        this.chargeHit = false;
        FX.spriteFx('eliteMelee', 4, this.x + this.facing * 50, this.y - 62, { dir: this.facing, size: 290, life: 0.4, vx: this.facing * 320 });
        for (let k = -1; k <= 1; k++) {
          const ang = (this.facing > 0 ? 0 : Math.PI) + k * 0.22;
          G.spawnProjectile({
            x: this.x + this.facing * 20, y: this.y - 64,
            vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520,
            r: 9, damage: this.damage * 0.72, owner: 'enemy', life: 1.8,
            color: '#d48cff', type: 'ice', knock: 70
          });
        }
        SQ.Audio.play('wind');
        G.toastShort(this.name + ' · 魔翼俯冲', 'boss');
      } else {
        this.setAnim('cast', 0.5, true);
        this.vx = this.facing * 520;
        this.state = 'windup'; this.stateT = 0.1;
        G.spawnShockwave(this.x, this.facing, { damage: this.damage * 0.85, speed: 560, color: '#ff5247', owner: 'enemy' });
        FX.spriteFx('eliteMelee', 0, this.x + this.facing * 60, this.y - 58, { dir: this.facing, size: 300, life: 0.38, vx: this.facing * 240 });
        SQ.Audio.play('heavySwing');
        G.toastShort(this.name + ' · 破空斩', 'boss');
      }
    }

    /* 三大首领 */
    updateMajor(dt) {
      const G = SQ.game;
      const p = G.player;
      const dx = p.x - this.x;
      this.facing = dx >= 0 ? 1 : -1;
      const dist = Math.abs(dx);
      this.cooldown -= dt;

      if (this.ability) {
        const ab = this.ability;
        ab.t += dt;
        while (ab.idx < ab.steps.length && ab.steps[ab.idx].t <= ab.t) {
          const st = ab.steps[ab.idx++];
          try { st.fn(); } catch (e) { console.error(e); }
        }
        if (ab.t >= ab.dur) {
          this.ability = null;
          this.currentSkillId = '';
          this.state = 'idle';
          this.cooldown = this.isRush ? (this.phase2 ? 0.24 : 0.48) : (this.phase2 ? 0.42 : 0.78);
          this.setAnim('idle', 0, true);
        }
      } else {
        const speed = this.speed * (this.phase2 ? 1.3 : 1);
        if (dist > 300) this.vx = U.approach(this.vx, this.facing * speed, 500 * dt);
        else if (dist < 150) this.vx = U.approach(this.vx, -this.facing * speed * 0.7, 500 * dt);
        else this.vx = U.approach(this.vx, 0, 800 * dt);
        this.setAnim(Math.abs(this.vx) > 15 ? 'run' : 'idle');
        if (this.cooldown <= 0) this.chooseAbility(dist);
      }
    }

    chooseAbility(dist) {
      const id = this.def.bossId;
      const POOLS = {
        lava:     this.phase2 ? ['slam', 'rocks', 'erupt', 'lavaLeap', 'rain'] : ['slam', 'rocks', 'erupt'],
        frost:    this.phase2 ? ['charge', 'icicles', 'nova', 'wolfPounce', 'blizzard'] : ['charge', 'icicles', 'nova'],
        void:     this.phase2 ? ['scythe', 'beam', 'pull', 'voidRift', 'summon'] : ['scythe', 'beam', 'summon'],
        chilian:  this.phase2 ? ['hammerTriple', 'furnaceBreath', 'moltenCage', 'slam', 'rocks'] : ['hammerTriple', 'furnaceBreath', 'slam'],
        guixu:    this.phase2 ? ['crescentFlurry', 'thornRing', 'mirrorCross', 'pull', 'scythe'] : ['crescentFlurry', 'thornRing', 'scythe'],
        linyu:    this.phase2 ? ['frostSlash', 'icePillars', 'frostSweep', 'nova', 'blizzard'] : ['frostSlash', 'icePillars', 'nova'],
        taixu:    this.phase2 ? ['starLance', 'astralOrbit', 'starfallBarrage', 'astralDive', 'beam'] : ['starLance', 'astralOrbit', 'beam'],
        zhuoyuan: this.phase2 ? ['twinFurnace', 'azureCleave', 'blueStarNova', 'furnaceBreath', 'erupt'] : ['twinFurnace', 'azureCleave', 'erupt'],
        zhongyan: this.phase2 ? ['eclipseSlash', 'silverLightning', 'maskBarrage', 'blackSun', 'beam'] : ['eclipseSlash', 'silverLightning', 'maskBarrage']
      };
      const pool = POOLS[id] || (this.phase2 ? ['scythe', 'rain', 'beam', 'pull'] : ['scythe', 'rain', 'beam']);
      let pick = U.choice(pool);
      let guard = 0;
      while (pick === this.lastAbility && guard++ < 8) pick = U.choice(pool);
      this.lastAbility = pick;
      this.castAbility(pick);
    }

    castAbility(name) {
      const G = SQ.game;
      const p = G.player;
      this.abilityCount++;
      if (name === 'slam') {
        this.beginAbility('slam', 1.9);
        this.addAnim(0, 'cast', 1.2);
        this.addStep(0.72, () => {
          this.setAnim('attack', 0.5, true);
          this.animTime = 0.15;
          const col = this.auraColor || '#ff8a3a';
          G.spawnShockwave(this.x, -1, { damage: this.damage * 1.15, speed: 560, color: col, big: true, owner: 'enemy' });
          G.spawnShockwave(this.x, 1, { damage: this.damage * 1.15, speed: 560, color: col, big: true, owner: 'enemy' });
          FX.spriteFx(this.vfxSheet(), 3, this.x, GROUND - 10, { dir: this.facing, size: 360, life: 0.5, anchorY: 0.85 });
          FX.ring(this.x, GROUND, { r0: 18, r1: 250, color: '#ff9a4a', life: 0.5, width: 11, squash: 0.2 });
          FX.burst(this.x, GROUND - 5, { count: 30, color: ['#ff7a33', '#ffd08a', '#6a2a10'], speed: 420, life: 0.7, size: 4, grav: 900, shape: 'shard', spread: Math.PI });
          G.shake(17);
          G.hitstop(0.08);
          SQ.Audio.play('explode');
        });
      } else if (name === 'rocks') {
        this.beginAbility('rocks', 2.1);
        this.addAnim(0, 'cast', 1.4);
        [0.6, 0.85, 1.1, 1.35].forEach((t, i) => {
          this.addStep(t, () => {
            const px = p.x + U.rand(-60, 60);
            const dir = px > this.x ? 1 : -1;
            const sx = this.x + dir * 50;
            const sy = this.y - 130;
            const flight = 0.95;
            const vx = (px - sx) / flight;
            const vy = -0.5 * 1400 * flight;
            FX.spriteFx(this.vfxSheet(), 5, sx, sy, { dir, size: 190, life: 0.34 });
            G.spawnProjectile({
              x: sx, y: sy, vx, vy, gravity: 1400,
              r: 16, damage: this.damage * 0.95, owner: 'enemy', life: 2.4,
              color: this.auraColor || '#ff8a3a', type: 'lavaRock', blast: 80, knock: 200
            });
            this.setAnim('attack', 0.4, true);
            this.animTime = 0.1;
            SQ.Audio.play('heavySwing');
          });
        });
      } else if (name === 'erupt') {
        this.beginAbility('erupt', 2.6);
        this.addAnim(0, 'cast', 1.2);
        const px = p.x;
        for (let i = 0; i < 4; i++) {
          const ex = U.clamp(px + (i - 1.5) * 90 + U.rand(-30, 30), G.arena.x + 60, G.arena.x + G.arena.w - 60);
          const delay = 0.8 + i * 0.22;
          this.addStep(delay, () => {
            FX.spriteFx(this.vfxSheet(), 3, ex, GROUND - 8, { dir: this.facing, size: 290, life: 0.48, anchorY: 0.88 });
            G.spawnFirePillar(ex, this.damage * 1.15, true);
          });
        }
        this.addStep(1.0, () => { G.shake(8); });
      } else if (name === 'summon') {
        this.beginAbility('summon', 1.8);
        this.addAnim(0, 'cast', 1.3);
        this.addStep(0.55, () => {
          G.spawnMinions(2, (this.def.bossId === 'void' || this.def.bossId === 'guixu' || this.def.bossId === 'taixu' || this.def.bossId === 'zhongyan') ? 'mage' : 'thug');
          FX.spriteFx(this.vfxSheet(), 6, this.x, this.y - 60, { dir: this.facing, size: 420, life: 0.62 });
          FX.ring(this.x, GROUND, { r0: 30, r1: 200, color: this.accent, life: 0.6, width: 6, squash: 0.25 });
          G.toastShort('召唤爪牙', 'boss');
        });
      } else if (name === 'rain') {
        this.beginAbility('rain', 2.8);
        this.addAnim(0, 'cast', 1.6);
        this.addStep(0.22, () => {
          FX.spriteFx(this.vfxSheet(), 6, this.x, this.y - 66, { dir: this.facing, size: 440, life: 0.6 });
        });
        for (let i = 0; i < 7; i++) {
          this.addStep(0.45 + i * 0.22, () => {
            const px = G.player.x + U.rand(-150, 150);
            FX.spriteFx(this.vfxSheet(), 3, px, GROUND - 8, { dir: this.facing, size: 230, life: 0.44, anchorY: 0.88 });
            G.spawnMeteor(px, this.damage * 0.85, this.def.bossId === 'lava' || this.def.bossId === 'chilian' || this.def.bossId === 'zhuoyuan');
          });
        }
      } else if (name === 'charge') {
        this.beginAbility('charge', 1.7);
        this.addAnim(0, 'cast', 0.7);
        this.addStep(0.55, () => {
          this.setAnim('dash', 0.9, true);
          const dir = this.facing;
          this.vx = dir * 1150;
          this.charging = 0.55;
          this.chargeHit = false;
          FX.spriteFx(this.vfxSheet(), 7, this.x + dir * 40, this.y - 60, { dir, size: 340, life: 0.48, vx: dir * 420 });
          SQ.Audio.play('wind');
        });
        this.addStep(1.1, () => { this.vx *= 0.2; });
        this.addStep(1.5, () => { this.vx = 0; this.charging = 0; });
      } else if (name === 'icicles') {
        this.beginAbility('icicles', 2.0);
        this.addAnim(0, 'cast', 1.2);
        [0.6, 0.78, 0.96].forEach((t, idx) => {
          this.addStep(t, () => {
            const p2 = G.player;
            const baseAng = Math.atan2((p2.y - 55) - (this.y - 80), p2.x - this.x);
            for (let k = -3; k <= 3; k++) {
              const ang = baseAng + k * 0.13;
              G.spawnProjectile({
                x: this.x + this.facing * 20, y: this.y - 80,
                vx: Math.cos(ang) * 600, vy: Math.sin(ang) * 600,
                r: 10, damage: this.damage * 0.62, owner: 'enemy', life: 1.8,
                color: '#bff0ff', type: 'ice', knock: 80
              });
            }
            this.setAnim('attack', 0.4, true);
            this.animTime = 0.1;
            FX.spriteFx(this.vfxSheet(), 5, this.x + this.facing * 40, this.y - 70, { dir: this.facing, size: 300, life: 0.4 });
            SQ.Audio.play('ice');
          });
        });
      } else if (name === 'nova') {
        this.beginAbility('nova', 2.0);
        this.addAnim(0, 'cast', 1.0);
        this.addStep(0.75, () => {
          const p2 = G.player;
          FX.spriteFx(this.vfxSheet(), 4, this.x, this.y - 40, { dir: this.facing, size: 380, life: 0.52 });
          FX.ring(this.x, this.y - 30, { r0: 20, r1: 260, color: '#dff6ff', life: 0.55, width: 10, squash: 0.55 });
          FX.ring(this.x, this.y - 30, { r0: 10, r1: 200, color: '#8fdcff', life: 0.7, width: 4, squash: 0.55 });
          FX.burst(this.x, this.y - 40, { count: 40, color: ['#bff0ff', '#eaffff'], speed: 420, life: 0.7, size: 3, grav: 200, shape: 'shard' });
          G.shake(14);
          if (Math.abs(p2.x - this.x) < 240 && Math.abs(p2.y - this.y) < 90) G.hurtPlayer(this.damage * 1.15, this.x, { knock: 320 });
          SQ.Audio.play('ice');
        });
      } else if (name === 'blizzard') {
        this.beginAbility('blizzard', 2.6);
        this.addAnim(0, 'cast', 1.6);
        this.addStep(0.6, () => {
          FX.spriteFx(this.vfxSheet(), 8, this.x, GROUND - 8, { dir: this.facing, size: 480, life: 0.76, anchorY: 0.88 });
          FX.ring(this.x, GROUND, { r0: 24, r1: 260, color: '#bff0ff', life: 0.65, width: 7, squash: 0.24 });
          G.spawnIceZones(4, this.damage * 0.5);
          G.toastShort('冰封 · 减速', 'boss');
        });
        for (let i = 0; i < 5; i++) {
          this.addStep(0.9 + i * 0.25, () => { G.spawnMeteor(G.player.x + U.rand(-200, 200), this.damage * 0.7, false, true); });
        }
      } else if (name === 'scythe') {
        this.beginAbility('scythe', 1.7);
        this.addAnim(0, 'cast', 0.6);
        this.addStep(0.42, () => {
          const p2 = G.player;
          const side = p2.x > this.x ? -1 : 1;
          this.x = U.clamp(p2.x + side * 80, G.arena.x + 70, G.arena.x + G.arena.w - 70);
          this.facing = -side;
          FX.burst(this.x, this.y - 60, { count: 26, color: ['#c9a6ff', '#120a22'], speed: 260, life: 0.6, size: 4, grav: 0, shape: 'smoke', additive: false, grow: 20 });
          FX.ghost(SQ.Rig.snapshot(this), { life: 0.35, alpha: 0.5, tint: '#c9a6ff' });
        });
        this.addStep(0.95, () => {
          this.setAnim('attack', 0.6, true);
          this.animTime = 0.2;
          FX.spriteFx(this.vfxSheet(), this.abilityCount % 2 === 0 ? 0 : 2, this.x + this.facing * 60, this.y - 72, { dir: this.facing, size: 360, life: 0.42 });
          FX.slash(this.x + this.facing * 30, this.y - 70, { r: 170, a0: -1.7, a1: 1.3, dir: this.facing, color: '#e6d8ff', life: 0.28, width: 18, grow: 30 });
          FX.ring(this.x + this.facing * 50, this.y - 70, { r0: 20, r1: 150, color: '#c9a6ff', life: 0.3, width: 5 });
          if (Math.abs(G.player.x - this.x) < 165 && Math.abs(G.player.y - this.y) < 160) G.hurtPlayer(this.damage * 1.2, this.x, { knock: 280 });
          G.shake(10);
          SQ.Audio.play('heavySwing');
        });
      } else if (name === 'beam') {
        this.beginAbility('beam', 2.0);
        this.addAnim(0, 'cast', 0.9);
        const dir = this.facing;
        this.addStep(0.65, () => {
          G.telegraphBeam(this.x, this.y - 40, dir, 0.55);
        });
        this.addStep(1.25, () => {
          FX.spriteFx(this.vfxSheet(), 7, this.x + dir * 160, this.y - 48, { dir, size: 400, life: 0.52 });
          G.fireBeam(this.x, this.y - 40, dir, this.damage * 1.2);
          this.setAnim('attack', 0.5, true);
          this.animTime = 0.15;
          G.shake(12);
          SQ.Audio.play('explode');
        });
      } else if (name === 'pull') {
        this.beginAbility('pull', 2.4);
        this.addAnim(0, 'cast', 1.6);
        this.addStep(0.4, () => {
          FX.spriteFx(this.vfxSheet(), 6, this.x, this.y - 58, { dir: this.facing, size: 460, life: 0.72 });
          FX.ring(this.x, this.y - 30, { r0: 260, r1: 20, color: this.accent, life: 0.75, width: 8, squash: 0.65 });
          G.startVoidPull(1.2);
          G.toastShort('虚空牵引', 'boss');
        });
        for (let i = 0; i < 4; i++) {
          this.addStep(0.8 + i * 0.3, () => { G.spawnMeteor(G.player.x + U.rand(-80, 80), this.damage * 0.75, false, true); });
        }
      } else if (name === 'lavaLeap') {
        // 炎岳二阶：火山坠击（跃空追踪重砸）
        this.beginAbility('lavaLeap', 2.1);
        this.addAnim(0, 'cast', 0.45);
        this.addStep(0.25, () => {
          G.toastShort(this.name + ' · 火山坠击', 'boss');
          this.vy = -1050;
          this.vx = U.clamp((G.player.x - this.x) * 1.4, -760, 760);
          FX.burst(this.x, GROUND - 8, { count: 22, color: ['#ff7a33', '#ffd08a'], speed: 320, life: 0.5, size: 3.5, grav: 700, shape: 'shard' });
          SQ.Audio.play('heavySwing');
        });
        this.addStep(0.95, () => {
          this.vx = 0; this.vy = 0; this.y = GROUND;
          this.setAnim('attack', 0.55, true);
          FX.spriteFx(this.vfxSheet(), 8, this.x, GROUND - 8, { dir: this.facing, size: 480, life: 0.68, anchorY: 0.88 });
          FX.ring(this.x, GROUND, { r0: 20, r1: 280, color: '#ff8a3a', life: 0.55, width: 12, squash: 0.22 });
          G.spawnShockwave(this.x, -1, { damage: this.damage * 1.15, speed: 620, color: '#ff8a3a', big: true, owner: 'enemy' });
          G.spawnShockwave(this.x, 1, { damage: this.damage * 1.15, speed: 620, color: '#ff8a3a', big: true, owner: 'enemy' });
          G.damagePlayerInRadius(this.x, 150, this.damage * 1.25, { knock: 320 });
          G.shake(20); G.hitstop(0.08);
          SQ.Audio.play('explode');
        });
      } else if (name === 'wolfPounce') {
        // 凛寒二阶：霜狼三连扑袭
        this.beginAbility('wolfPounce', 2.4);
        this.addAnim(0, 'cast', 0.4);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 凛冬三连扑', 'boss'); });
        [0.42, 1.0, 1.58].forEach((t, idx) => {
          this.addStep(t, () => {
            const dir = G.player.x >= this.x ? 1 : -1;
            this.facing = dir;
            this.setAnim('dash', 0.48, true);
            this.vx = dir * (1080 + idx * 90);
            this.charging = 0.4;
            this.chargeHit = false;
            FX.ghost(SQ.Rig.snapshot(this), { life: 0.35, alpha: 0.55, tint: '#8fdcff' });
            FX.spriteFx(this.vfxSheet(), 7, this.x + dir * 40, this.y - 60, { dir, size: 320, life: 0.42, vx: dir * 380 });
            SQ.Audio.play('wind');
          });
          this.addStep(t + 0.4, () => { this.vx *= 0.15; this.charging = 0; });
        });
      } else if (name === 'voidRift') {
        // 玄冥二阶：幽冥三裂隙（延迟预警爆破）
        this.beginAbility('voidRift', 2.4);
        this.addAnim(0, 'cast', 1.4);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 幽冥裂隙', 'boss'); });
        [0.4, 0.78, 1.16].forEach((t) => {
          this.addStep(t, () => {
            const rx = U.clamp(G.player.x + U.rand(-55, 55), G.arena.x + 60, G.arena.x + G.arena.w - 60);
            FX.ring(rx, GROUND - 4, { r0: 95, r1: 18, color: '#c9a6ff', life: 0.62, width: 3.5, squash: 0.25 });
            FX.ring(rx, GROUND - 4, { r0: 14, r1: 95, color: '#e6d8ff', life: 0.62, width: 2, squash: 0.25 });
            G.schedule(0.62, () => {
              if (G.mode !== 'battle' || this.dead) return;
              FX.spriteFx(this.vfxSheet(), 4, rx, GROUND - 48, { dir: this.facing, size: 320, life: 0.52 });
              FX.burst(rx, GROUND - 40, { count: 28, color: ['#c9a6ff', '#ffffff', '#5a2a9a'], speed: 360, life: 0.55, size: 3.2, grav: 120, shape: 'shard' });
              G.damagePlayerInRadius(rx, 88, this.damage * 1.12, { knock: 250 });
              G.shake(9);
              SQ.Audio.play('explode');
            });
          });
        });
      } else if (name === 'hammerTriple') {
        // 赤炼：熔锤三连震（一步一砸逼近）
        this.beginAbility('hammerTriple', 2.5);
        this.addAnim(0, 'cast', 0.45);
        this.addStep(0.18, () => { G.toastShort(this.name + ' · 熔锤三连震', 'boss'); });
        [0.52, 1.12, 1.78].forEach((t, idx) => {
          this.addStep(t - 0.18, () => {
            const dir = G.player.x >= this.x ? 1 : -1;
            this.facing = dir;
            this.vx = dir * 480;
          });
          this.addStep(t, () => {
            this.vx = 0;
            this.setAnim('attack', 0.48, true);
            this.animTime = 0.14;
            const isFinal = idx === 2;
            const hx = this.x + this.facing * 52;
            FX.spriteFx(this.vfxSheet(), isFinal ? 8 : 3, hx, GROUND - 8, { dir: this.facing, size: isFinal ? 440 : 320, life: 0.5, anchorY: 0.86 });
            FX.ring(hx, GROUND, { r0: 14, r1: isFinal ? 220 : 140, color: '#ff7a33', life: 0.42, width: isFinal ? 10 : 6, squash: 0.24 });
            G.damagePlayerInRadius(hx, isFinal ? 135 : 98, this.damage * (isFinal ? 1.25 : 0.92), { knock: isFinal ? 310 : 210 });
            if (isFinal) {
              G.spawnShockwave(hx, -1, { damage: this.damage * 0.95, speed: 580, color: '#ff8a3a', big: true, owner: 'enemy' });
              G.spawnShockwave(hx, 1, { damage: this.damage * 0.95, speed: 580, color: '#ff8a3a', big: true, owner: 'enemy' });
            }
            G.shake(isFinal ? 16 : 9);
            SQ.Audio.play(isFinal ? 'explode' : 'heavy');
          });
        });
      } else if (name === 'furnaceBreath') {
        // 赤炼 / 灼渊：炉心炽焰齐射（三波扇形火弹）
        this.beginAbility('furnaceBreath', 2.2);
        this.addAnim(0, 'cast', 1.5);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 炉心喷焰', 'boss'); });
        [0.55, 0.98, 1.42].forEach((t) => {
          this.addStep(t, () => {
            const dir = G.player.x >= this.x ? 1 : -1;
            this.facing = dir;
            const sy = this.y - 88;
            const baseAng = Math.atan2((G.player.y - 55) - sy, G.player.x - this.x);
            FX.spriteFx(this.vfxSheet(), 5, this.x + dir * 52, sy, { dir, size: 280, life: 0.36 });
            for (let k = -2; k <= 2; k++) {
              const ang = baseAng + k * 0.14;
              G.spawnProjectile({
                x: this.x + dir * 32, y: sy, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520,
                r: 10, damage: this.damage * 0.68, owner: 'enemy', life: 1.8,
                color: this.auraColor || '#ff7a33', type: 'fireFist', knock: 120
              });
            }
            this.setAnim('attack', 0.35, true);
            G.shake(6);
            SQ.Audio.play('fire');
          });
        });
      } else if (name === 'moltenCage') {
        // 赤炼二阶：炼狱火笼（两侧向内合拢火柱）
        this.beginAbility('moltenCage', 2.5);
        this.addAnim(0, 'cast', 1.6);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 炼狱火笼', 'boss'); });
        const cx = G.player.x;
        [260, 170, 85].forEach((off, idx) => {
          this.addStep(0.55 + idx * 0.45, () => {
            [-off, off].forEach(d => {
              const ex = U.clamp(cx + d, G.arena.x + 40, G.arena.x + G.arena.w - 40);
              FX.spriteFx(this.vfxSheet(), 3, ex, GROUND - 8, { dir: this.facing, size: 260, life: 0.46, anchorY: 0.88 });
              G.spawnFirePillar(ex, this.damage * 1.02, true);
            });
          });
        });
      } else if (name === 'crescentFlurry') {
        // 无相：双月连斩（去程 + 折返弯月灵刃）
        this.beginAbility('crescentFlurry', 2.0);
        this.addAnim(0, 'cast', 0.5);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 归墟双月斩', 'boss'); });
        [0.48, 0.95].forEach((t, idx) => {
          this.addStep(t, () => {
            const dir = G.player.x >= this.x ? 1 : -1;
            this.facing = dir;
            this.setAnim('attack', 0.42, true);
            FX.spriteFx(this.vfxSheet(), idx === 0 ? 0 : 2, this.x + dir * 56, this.y - 68, { dir, size: 340, life: 0.38 });
            G.spawnProjectile({
              x: this.x + dir * 36, y: this.y - 62 - idx * 24, vx: dir * 720, vy: 0,
              r: 28, damage: this.damage * 0.92, owner: 'enemy', life: 1.4,
              color: '#d8b6ff', type: 'swordWave', knock: 160
            });
            SQ.Audio.play('wind');
          });
        });
      } else if (name === 'thornRing') {
        // 无相：荆棘古环八向刃阵
        this.beginAbility('thornRing', 2.0);
        this.addAnim(0, 'cast', 1.1);
        this.addStep(0.25, () => { G.toastShort(this.name + ' · 荆棘灵环', 'boss'); });
        this.addStep(0.72, () => {
          const sy = this.y - 78;
          FX.spriteFx(this.vfxSheet(), 4, this.x, sy, { dir: this.facing, size: 420, life: 0.55 });
          FX.ring(this.x, sy, { r0: 20, r1: 220, color: '#d8b6ff', life: 0.48, width: 7 });
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            G.spawnProjectile({
              x: this.x, y: sy, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
              r: 11, damage: this.damage * 0.72, owner: 'enemy', life: 2.0,
              color: '#d8b6ff', type: 'dagger', knock: 90
            });
          }
          G.shake(10);
          SQ.Audio.play('skill');
        });
      } else if (name === 'mirrorCross') {
        // 无相二阶：无相交锋（两端瞬移交叉斩击）
        this.beginAbility('mirrorCross', 2.3);
        this.addAnim(0, 'cast', 0.4);
        this.addStep(0.18, () => { G.toastShort(this.name + ' · 无相交锋', 'boss'); });
        [0.45, 1.15].forEach((t, idx) => {
          this.addStep(t, () => {
            FX.ghost(SQ.Rig.snapshot(this), { life: 0.45, alpha: 0.55, tint: '#d8b6ff' });
            const leftSide = idx === 0;
            this.x = leftSide ? G.arena.x + 88 : G.arena.x + G.arena.w - 88;
            this.facing = leftSide ? 1 : -1;
            this.setAnim('attack', 0.5, true);
            FX.spriteFx(this.vfxSheet(), 7, this.x + this.facing * 50, this.y - 64, { dir: this.facing, size: 380, life: 0.46 });
            G.spawnProjectile({
              x: this.x + this.facing * 32, y: this.y - 58, vx: this.facing * 780, vy: 0,
              r: 32, damage: this.damage * 1.0, owner: 'enemy', life: 1.6,
              color: '#eadcff', type: 'swordWave', knock: 190
            });
            G.shake(8);
            SQ.Audio.play('heavySwing');
          });
        });
      } else if (name === 'frostSlash') {
        // 凛狱：霜王巨剑斩（宽幅寒冰剑气 + 地面冰浪）
        this.beginAbility('frostSlash', 1.9);
        this.addAnim(0, 'cast', 0.7);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 霜王巨剑斩', 'boss'); });
        this.addStep(0.72, () => {
          const dir = G.player.x >= this.x ? 1 : -1;
          this.facing = dir;
          this.setAnim('attack', 0.55, true);
          FX.spriteFx(this.vfxSheet(), 0, this.x + dir * 68, this.y - 68, { dir, size: 420, life: 0.46 });
          G.spawnProjectile({
            x: this.x + dir * 40, y: this.y - 60, vx: dir * 740, vy: 0,
            r: 34, damage: this.damage * 1.05, owner: 'enemy', life: 1.5,
            color: '#b9e8ff', type: 'swordWave', knock: 220
          });
          G.spawnShockwave(this.x, dir, { damage: this.damage * 0.92, speed: 520, color: '#8fdcff', big: true, owner: 'enemy' });
          G.shake(12);
          SQ.Audio.play('ice');
        });
      } else if (name === 'icePillars') {
        // 凛狱：寒狱冰刺（沿地面由近及远连环冰刺）
        this.beginAbility('icePillars', 2.4);
        this.addAnim(0, 'cast', 1.2);
        const dir = G.player.x >= this.x ? 1 : -1;
        this.facing = dir;
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 寒狱冰刺', 'boss'); });
        for (let i = 0; i < 5; i++) {
          this.addStep(0.55 + i * 0.22, () => {
            const px = U.clamp(this.x + dir * (110 + i * 95), G.arena.x + 40, G.arena.x + G.arena.w - 40);
            FX.spriteFx(this.vfxSheet(), 3, px, GROUND - 8, { dir, size: 280, life: 0.48, anchorY: 0.88 });
            FX.burst(px, GROUND - 16, { count: 18, color: ['#b9e8ff', '#ffffff', '#6fb6e0'], speed: 340, life: 0.5, size: 3, grav: 500, shape: 'shard' });
            G.damagePlayerInRadius(px, 64, this.damage * 0.96, { knock: 200 });
            G.shake(6);
            SQ.Audio.play('ice');
          });
        }
      } else if (name === 'frostSweep') {
        // 凛狱二阶：极寒剑舞（边线三连高低错落冰剑气）
        this.beginAbility('frostSweep', 2.5);
        this.addAnim(0, 'cast', 0.45);
        this.addStep(0.2, () => {
          G.toastShort(this.name + ' · 极寒剑舞', 'boss');
          FX.ghost(SQ.Rig.snapshot(this), { life: 0.4, alpha: 0.5, tint: '#b9e8ff' });
          const toLeft = G.player.x > G.arena.x + G.arena.w * 0.5;
          this.x = toLeft ? G.arena.x + 80 : G.arena.x + G.arena.w - 80;
          this.facing = toLeft ? 1 : -1;
        });
        [0.58, 1.05, 1.52].forEach((t, idx) => {
          this.addStep(t, () => {
            this.setAnim('attack', 0.4, true);
            const yOff = idx === 1 ? 115 : 52;
            FX.spriteFx(this.vfxSheet(), idx === 2 ? 2 : 0, this.x + this.facing * 60, this.y - yOff, { dir: this.facing, size: 360, life: 0.4 });
            G.spawnProjectile({
              x: this.x + this.facing * 38, y: this.y - yOff, vx: this.facing * 760, vy: 0,
              r: 30, damage: this.damage * 0.9, owner: 'enemy', life: 1.6,
              color: '#b9e8ff', type: 'swordWave', knock: 180
            });
            SQ.Audio.play('ice');
          });
        });
      } else if (name === 'starLance') {
        // 太虚：贯夜星矛（三连超高速狙击星矛）
        this.beginAbility('starLance', 2.2);
        this.addAnim(0, 'cast', 1.4);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 贯夜星矛', 'boss'); });
        [0.55, 0.95, 1.35].forEach((t) => {
          this.addStep(t, () => {
            const sy = this.y - 95;
            const ang = Math.atan2((G.player.y - 55) - sy, G.player.x - this.x);
            FX.spriteFx(this.vfxSheet(), 5, this.x + this.facing * 45, sy, { dir: this.facing, size: 280, life: 0.34 });
            G.spawnProjectile({
              x: this.x + this.facing * 24, y: sy, vx: Math.cos(ang) * 860, vy: Math.sin(ang) * 860,
              r: 12, damage: this.damage * 0.92, owner: 'enemy', life: 1.6,
              color: '#eadcff', type: 'ice', knock: 170
            });
            this.setAnim('attack', 0.32, true);
            SQ.Audio.play('crit');
          });
        });
      } else if (name === 'astralOrbit') {
        // 太虚：星轨轮舞（10枚环形星弹扩散）
        this.beginAbility('astralOrbit', 2.1);
        this.addAnim(0, 'cast', 1.2);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 星轨轮舞', 'boss'); });
        this.addStep(0.72, () => {
          const sy = this.y - 82;
          FX.spriteFx(this.vfxSheet(), 6, this.x, sy, { dir: this.facing, size: 460, life: 0.65 });
          FX.ring(this.x, sy, { r0: 24, r1: 260, color: '#ffe6a8', life: 0.55, width: 6 });
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2 + 0.15;
            G.spawnProjectile({
              x: this.x, y: sy, vx: Math.cos(ang) * 340, vy: Math.sin(ang) * 340,
              r: 11, damage: this.damage * 0.68, owner: 'enemy', life: 2.4,
              color: i % 2 ? '#ffe6a8' : '#c9a6ff', type: 'darkOrb', knock: 90
            });
          }
          G.shake(9);
          SQ.Audio.play('skill');
        });
      } else if (name === 'starfallBarrage') {
        // 太虚二阶：星骸坠落（密集星矛雨）
        this.beginAbility('starfallBarrage', 2.7);
        this.addAnim(0, 'cast', 1.6);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 星骸坠落', 'boss'); });
        for (let i = 0; i < 8; i++) {
          this.addStep(0.45 + i * 0.2, () => {
            const px = U.clamp(G.player.x + U.rand(-140, 140), G.arena.x + 40, G.arena.x + G.arena.w - 40);
            G.spawnMeteor(px, this.damage * 0.78, false, false);
          });
        }
      } else if (name === 'astralDive') {
        // 太虚二阶：天外贯冲（高空瞬移斜向穿刺）
        this.beginAbility('astralDive', 2.0);
        this.addAnim(0, 'cast', 0.45);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 天外贯冲', 'boss'); });
        this.addStep(0.55, () => {
          const dir = G.player.x >= this.x ? 1 : -1;
          this.facing = dir;
          this.setAnim('dash', 0.65, true);
          this.vx = dir * 1240;
          this.charging = 0.5;
          this.chargeHit = false;
          FX.spriteFx(this.vfxSheet(), 7, this.x + dir * 50, this.y - 68, { dir, size: 400, life: 0.5, vx: dir * 460 });
          SQ.Audio.play('wind');
        });
        this.addStep(1.08, () => {
          this.vx = 0; this.charging = 0;
          FX.ring(this.x, GROUND - 10, { r0: 14, r1: 190, color: '#eadcff', life: 0.45, width: 7, squash: 0.28 });
          G.damagePlayerInRadius(this.x, 125, this.damage * 1.05, { knock: 260 });
          G.shake(12);
          SQ.Audio.play('explode');
        });
      } else if (name === 'twinFurnace') {
        // 灼渊：双炉齐发（6颗高抛蓝金熔弹）
        this.beginAbility('twinFurnace', 2.3);
        this.addAnim(0, 'cast', 1.4);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 万炉齐发', 'boss'); });
        [0.52, 0.86, 1.2].forEach((t, idx) => {
          this.addStep(t, () => {
            FX.spriteFx(this.vfxSheet(), 5, this.x, this.y - 135, { dir: this.facing, size: 320, life: 0.42 });
            [-1, 1].forEach(side => {
              const tx = U.clamp(G.player.x + side * (70 + idx * 65), G.arena.x + 50, G.arena.x + G.arena.w - 50);
              const sx = this.x + side * 36, sy = this.y - 130;
              const flight = 0.92;
              G.spawnProjectile({
                x: sx, y: sy, vx: (tx - sx) / flight, vy: -0.5 * 1400 * flight, gravity: 1400,
                r: 16, damage: this.damage * 0.85, owner: 'enemy', life: 2.2,
                color: side > 0 ? '#67e8f9' : '#ff9b4a', type: 'lavaRock', blast: 82, knock: 210
              });
            });
            SQ.Audio.play('fire');
          });
        });
      } else if (name === 'azureCleave') {
        // 灼渊：青金焚天斩（前踏巨剑横扫 + 双火柱）
        this.beginAbility('azureCleave', 2.1);
        this.addAnim(0, 'cast', 0.65);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 青金焚天斩', 'boss'); });
        this.addStep(0.72, () => {
          const dir = G.player.x >= this.x ? 1 : -1;
          this.facing = dir;
          this.setAnim('attack', 0.55, true);
          FX.spriteFx(this.vfxSheet(), 0, this.x + dir * 72, this.y - 72, { dir, size: 440, life: 0.48 });
          G.spawnProjectile({
            x: this.x + dir * 42, y: this.y - 64, vx: dir * 760, vy: 0,
            r: 34, damage: this.damage * 1.05, owner: 'enemy', life: 1.4,
            color: '#67e8f9', type: 'swordWave', knock: 220
          });
          [140, 260].forEach(d => {
            const ex = U.clamp(this.x + dir * d, G.arena.x + 40, G.arena.x + G.arena.w - 40);
            G.spawnFirePillar(ex, this.damage * 0.95, true);
          });
          G.shake(14);
          SQ.Audio.play('explode');
        });
      } else if (name === 'blueStarNova') {
        // 灼渊二阶：蓝星聚爆（短牵引 + 全屏蓝星震爆）
        this.beginAbility('blueStarNova', 2.4);
        this.addAnim(0, 'cast', 1.1);
        this.addStep(0.2, () => {
          G.toastShort(this.name + ' · 蓝星聚爆', 'boss');
          G.startVoidPull(0.75);
          FX.ring(this.x, this.y - 75, { r0: 240, r1: 18, color: '#67e8f9', life: 0.78, width: 7 });
        });
        this.addStep(1.02, () => {
          this.setAnim('ult', 0.7, true);
          FX.spriteFx(this.vfxSheet(), 8, this.x, GROUND - 8, { dir: this.facing, size: 520, life: 0.78, anchorY: 0.88 });
          FX.ring(this.x, this.y - 60, { r0: 24, r1: 310, color: '#67e8f9', life: 0.6, width: 12 });
          G.spawnShockwave(this.x, -1, { damage: this.damage * 1.12, speed: 660, color: '#67e8f9', big: true, owner: 'enemy' });
          G.spawnShockwave(this.x, 1, { damage: this.damage * 1.12, speed: 660, color: '#67e8f9', big: true, owner: 'enemy' });
          G.damagePlayerInRadius(this.x, 210, this.damage * 1.22, { knock: 340 });
          G.shake(20); G.hitstop(0.08);
          SQ.Audio.play('explode');
        });
      } else if (name === 'eclipseSlash') {
        // 终焉：无光三连斩（瞬步逼近三连黑剑斩）
        this.beginAbility('eclipseSlash', 2.4);
        this.addAnim(0, 'cast', 0.4);
        this.addStep(0.16, () => { G.toastShort(this.name + ' · 无光三连斩', 'boss'); });
        [0.45, 0.98, 1.56].forEach((t, idx) => {
          this.addStep(t - 0.16, () => {
            FX.ghost(SQ.Rig.snapshot(this), { life: 0.35, alpha: 0.5, tint: '#f0e4ff' });
            const side = idx % 2 === 0 ? -1 : 1;
            this.x = U.clamp(G.player.x + side * 92, G.arena.x + 70, G.arena.x + G.arena.w - 70);
            this.facing = -side;
          });
          this.addStep(t, () => {
            const isFinal = idx === 2;
            this.setAnim('attack', 0.45, true);
            FX.spriteFx(this.vfxSheet(), isFinal ? 2 : 0, this.x + this.facing * 64, this.y - 72, { dir: this.facing, size: isFinal ? 430 : 340, life: 0.42 });
            FX.slash(this.x + this.facing * 32, this.y - 70, { r: isFinal ? 195 : 155, a0: -1.6, a1: 1.3, dir: this.facing, color: '#f0e4ff', life: 0.28, width: isFinal ? 20 : 14, grow: 26 });
            if (Math.abs(G.player.x - this.x) < (isFinal ? 185 : 155) && Math.abs(G.player.y - this.y) < 160) {
              G.hurtPlayer(this.damage * (isFinal ? 1.22 : 0.92), this.x, { knock: isFinal ? 300 : 180 });
            }
            G.shake(isFinal ? 15 : 8);
            SQ.Audio.play(isFinal ? 'explode' : 'heavySwing');
          });
        });
      } else if (name === 'silverLightning') {
        // 终焉：银电天罚（五道预警同步天雷）
        this.beginAbility('silverLightning', 2.3);
        this.addAnim(0, 'cast', 1.2);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 银电天罚', 'boss'); });
        this.addStep(0.48, () => {
          const xs = [];
          for (let i = 0; i < 5; i++) {
            const lx = U.clamp(G.arena.x + 80 + (G.arena.w - 160) * (i / 4) + U.rand(-28, 28), G.arena.x + 50, G.arena.x + G.arena.w - 50);
            xs.push(lx);
            FX.ring(lx, GROUND - 4, { r0: 66, r1: 12, color: '#f0e4ff', life: 0.65, width: 3, squash: 0.25 });
          }
          G.schedule(0.65, () => {
            if (G.mode !== 'battle' || this.dead) return;
            xs.forEach(lx => {
              FX.spriteFx(this.vfxSheet(), 3, lx, GROUND - 8, { dir: 1, size: 320, life: 0.48, anchorY: 0.88 });
              FX.custom((ctx, p) => {
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.strokeStyle = 'rgba(240,228,255,' + p + ')';
                ctx.lineWidth = 7 * p;
                ctx.beginPath();
                ctx.moveTo(lx, GROUND - 480);
                ctx.lineTo(lx - 14, GROUND - 320);
                ctx.lineTo(lx + 16, GROUND - 160);
                ctx.lineTo(lx, GROUND);
                ctx.stroke();
                ctx.restore();
              }, 0.38);
              G.damagePlayerInRadius(lx, 56, this.damage * 1.05, { knock: 220 });
            });
            G.shake(16); G.flash('240,228,255', 0.2, 0.28);
            SQ.Audio.play('explode');
          });
        });
      } else if (name === 'maskBarrage') {
        // 终焉：万面齐啸（追踪暗影鬼面弹幕）
        this.beginAbility('maskBarrage', 2.2);
        this.addAnim(0, 'cast', 1.3);
        this.addStep(0.2, () => { G.toastShort(this.name + ' · 万面齐啸', 'boss'); });
        [0.52, 0.98].forEach((t) => {
          this.addStep(t, () => {
            FX.spriteFx(this.vfxSheet(), 6, this.x, this.y - 82, { dir: this.facing, size: 380, life: 0.52 });
            for (let k = -1; k <= 1; k++) {
              const sy = this.y - 95 + k * 24;
              const ang = Math.atan2((G.player.y - 55) - sy, G.player.x - this.x) + k * 0.22;
              G.spawnProjectile({
                x: this.x + this.facing * 24, y: sy, vx: Math.cos(ang) * 320, vy: Math.sin(ang) * 320,
                r: 13, damage: this.damage * 0.78, owner: 'enemy', life: 3.2,
                color: '#f0e4ff', type: 'darkOrb', homing: true, target: G.player, knock: 110
              });
            }
            SQ.Audio.play('skill');
          });
        });
      } else if (name === 'blackSun') {
        // 终焉二阶：黑日降临（牵引 + 震爆 + 双向终焉射线）
        this.beginAbility('blackSun', 2.7);
        this.addAnim(0, 'cast', 1.2);
        this.addStep(0.2, () => {
          G.toastShort(this.name + ' · 黑日降临', 'boss');
          G.startVoidPull(0.85);
          FX.spriteFx(this.vfxSheet(), 8, this.x, GROUND - 8, { dir: this.facing, size: 520, life: 0.9, anchorY: 0.88 });
          G.telegraphBeam(this.x, this.y - 44, -1, 0.85);
          G.telegraphBeam(this.x, this.y - 44, 1, 0.85);
        });
        this.addStep(1.1, () => {
          this.setAnim('ult', 0.75, true);
          G.fireBeam(this.x, this.y - 44, -1, this.damage * 1.15);
          G.fireBeam(this.x, this.y - 44, 1, this.damage * 1.15);
          G.damagePlayerInRadius(this.x, 190, this.damage * 1.2, { knock: 320 });
          G.shake(22); G.hitstop(0.1);
          SQ.Audio.play('explode');
        });
      }
    }

    takeDamage(dmg, opts) {
      opts = opts || {};
      if (this.dead || this.invuln > 0 || !this.active) return 0;
      dmg = Math.max(1, dmg);
      this.hp -= dmg;
      this.hurtFlash = 0.12;
      FX.text(this.x + U.rand(-10, 10), this.y - 120 * this.scale, Math.round(dmg), {
        color: opts.crit ? '#ffe08a' : '#fff1cf', size: opts.crit ? 24 : 17, crit: !!opts.crit, life: 0.7
      });
      FX.sparks(this.x, this.y - 60 * this.scale, this.accent, opts.heavy ? 9 : 5, (opts.dir || 1));
      if (!this.phase2 && this.hp <= this.maxHp * this.phaseRatio) this.startPhase2();
      if (this.hp <= 0) this.die();
      return dmg;
    }

    startPhase2() {
      if (this.phase2 || this.dead) return;
      const G = SQ.game;
      this.state = 'phase';
      this.stateT = 0;
      this.invuln = 1.6;
      const chIdx = this.level ? Math.floor((this.level.id - 1) / 9) : 0;
      this.damage *= (this.isRush || chIdx >= 2) ? 1.25 : 1.15;
      this.ability = null;
      this.vx = 0;
      this.setAnim('ult', 1.5, true);
      FX.spriteFx(this.elite ? 'eliteRanged' : this.vfxSheet(), this.elite ? 3 : 8, this.x, this.elite ? (this.y - 68) : (GROUND - 8), { dir: this.facing, size: this.elite ? 340 : 500, life: 0.78, anchorY: this.elite ? 0.5 : 0.88 });
      FX.ring(this.x, this.y - 60, { r0: 20, r1: 300, color: this.accent, life: 0.8, width: 10 });
      FX.burst(this.x, this.y - 60, { count: 46, color: [this.auraColor || this.color, this.accent, '#ffffff'], speed: 380, life: 0.9, size: 4, grav: 300, shape: 'shard' });
      G.shake(18);
      G.flash(this.auraColor || this.color, 0.22, 0.4);
      G.hitstop(0.12);
      SQ.Audio.play('roar');
      G.showPhase(this.phaseLine || '第二阶段');
      if (this.def.bossId === 'lava' || this.def.bossId === 'chilian') G.spawnMinions(2, 'thug');
    }

    die() {
      if (this.dead) return;
      const G = SQ.game;
      this.dead = true;
      this.deadT = 0;
      this.hp = 0;
      this.state = 'dead';
      this.ability = null;
      this.vx = 0;
      this.vy = -260;
      this.setAnim('dead', 0, true);
      FX.spriteFx(this.elite ? 'eliteRanged' : this.vfxSheet(), 4, this.x, this.y - 66, { dir: this.facing, size: 480, life: 0.82 });
      FX.burst(this.x, this.y - 70, { count: 60, color: [this.auraColor || this.color, this.accent, '#ffffff'], speed: 480, life: 1.1, size: 4, grav: 500, shape: 'shard' });
      FX.ring(this.x, this.y - 60, { r0: 20, r1: 340, color: this.accent, life: 0.9, width: 12 });
      G.shake(24);
      G.flash(this.auraColor || this.color, 0.4, 0.6);
      G.hitstop(0.2);
      SQ.Audio.play('explode');
      G.onBossDeath(this);
    }

    draw(ctx) {
      // 精英额外威压
      if (this.elite && !this.dead) {
        const tt = SQ.game.time;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const er = 44 * this.scale;
        const eg = ctx.createRadialGradient(this.x, this.y - 6, 4, this.x, this.y - 6, er);
        eg.addColorStop(0, 'rgba(255, 220, 140, 0.18)');
        eg.addColorStop(1, 'rgba(255, 200, 110, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(this.x, this.y - 4, er, er * 0.26, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 225, 150, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y - 3, er * 0.7, er * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const a = tt * 1.2 + i * 2.1;
          const px = this.x + Math.cos(a) * er * 0.55;
          const py = this.y - 30 * this.scale + Math.sin(a * 1.7) * 18;
          ctx.fillStyle = 'rgba(255, 230, 170, 0.55)';
          ctx.beginPath(); ctx.arc(px, py, 1.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      // 首领脚下光环
      if (!this.dead) {
        const t = SQ.game.time;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const r = 60 * this.scale;
        const g = ctx.createRadialGradient(this.x, GROUND, 4, this.x, GROUND, r);
        g.addColorStop(0, U.hexToRgba(this.auraColor || this.color, this.phase2 ? 0.26 : 0.12));
        g.addColorStop(1, U.hexToRgba(this.auraColor || this.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(this.x, GROUND, r, r * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = U.hexToRgba(this.accent, 0.18);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(this.x, GROUND, r * (0.7 + Math.sin(t * 2) * 0.05), r * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (!this.dead && this.auraColor) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cy = this.y - 75 * this.scale;
        const r = 130 * this.scale;
        const g2 = ctx.createRadialGradient(this.x, cy, 8, this.x, cy, r);
        g2.addColorStop(0, U.hexToRgba(this.auraColor, 0.09));
        g2.addColorStop(1, U.hexToRgba(this.auraColor, 0));
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.arc(this.x, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      SQ.Rig.draw(ctx, this);
    }
  }

  /* ═══════════════════ 投射物 ═══════════════════ */
  class Projectile {
    constructor(o) {
      Object.assign(this, {
        x: 0, y: 0, vx: 0, vy: 0, r: 10, damage: 10,
        owner: 'enemy', life: 2, color: '#fff', type: 'orb',
        pierce: 0, gravity: 0, homing: false, target: null,
        knock: 60, launch: 0, heavy: false, crit: false,
        blast: 0, hitSet: new Set(), dead: false, trail: 0,
        rot: 0, angle: 0, delay: 0
      }, o);
      this.maxLife = this.life;
      this.angle = Math.atan2(this.vy, this.vx);
    }

    update(dt) {
      const G = SQ.game;
      if (this.dead) return;
      if (this.delay > 0) { this.delay -= dt; return; }
      this.life -= dt;
      if (this.life <= 0) { this.dead = true; this.explode(); return; }
      if (this.homing && this.target && this.target.hp > 0) {
        const ang = Math.atan2((this.target.y - 55) - this.y, this.target.x - this.x);
        const sp = Math.hypot(this.vx, this.vy) || 260;
        this.vx = U.damp(this.vx, Math.cos(ang) * sp, 3, dt);
        this.vy = U.damp(this.vy, Math.sin(ang) * sp, 3, dt);
      }
      if (this.gravity) this.vy += this.gravity * dt;
      const ox = this.x, oy = this.y;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.angle = Math.atan2(this.vy, this.vx);
      this.rot = (this.rot || 0) + dt * (this.type === 'meteor' || this.type === 'lavaRock' ? 4 : 0);


      // 地面碰撞
      if (this.gravity && this.y >= GROUND - this.r * 0.4) {
        this.y = GROUND - this.r * 0.4;
        this.groundImpact();
        return;
      }
      if (!this.gravity && (this.y < -400 || this.y > GROUND + 150 || this.x < -300 || this.x > G.level.width + 300)) {
        this.dead = true;
        return;
      }

      if (this.owner === 'player') {
        const targets = G.aliveEnemies().slice();
        if (G.boss && !G.boss.dead) targets.push(G.boss);
        for (const e of targets) {
          if (this.dead) break;
          if (this.hitSet.has(e)) continue;
          const ey = e.y - 50 * (e.scale || 1);
          const er = (e.isBoss ? 34 : 24) * (e.scale || 1);
          if (U.dist(this.x, this.y, e.x, ey) < this.r + er) {
            this.hitSet.add(e);
            G.hurtEnemy(e, this.damage, {
              dir: Math.sign(this.vx) || 1, knock: this.knock, launch: this.launch,
              heavy: this.heavy, crit: this.crit, source: 'player', hitstop: 0.04
            });
            FX.hitSpark(this.x, this.y, this.color, this.heavy, Math.sign(this.vx));
            this.pierce--;
            if (this.pierce < 0) { this.dead = true; this.explode(); break; }
          }
        }
      } else {
        const p = G.player;
        if (!p.dead) {
          if (this.type === 'shockwave') {
            if (p.y > GROUND - 26 && Math.abs(p.x - this.x) < this.r + 18 && p.invuln <= 0) {
              G.hurtPlayer(this.damage, this.x, { knock: 240 });
              this.hitSet.add(p);
              this.dead = true;
            }
          } else if (U.dist(this.x, this.y, p.x, p.y - 55) < this.r + 22) {
            G.hurtPlayer(this.damage, this.x, { knock: this.knock || 80 });
            this.dead = true;
            this.explode();
          }
        }
      }
      if (this.type === 'shockwave') {
        this.r += 90 * dt;
        if (this.y > GROUND - 20) this.y = GROUND - 14;
      }
    }

    groundImpact() {
      const G = SQ.game;
      if (this.blast) {
        FX.burst(this.x, GROUND - 10, { count: 26, color: [this.color, '#ffd08a', '#5a2a10'], speed: 380, life: 0.6, size: 3.4, grav: 800, shape: 'shard', spread: Math.PI });
        FX.ring(this.x, GROUND, { r0: 10, r1: this.blast, color: this.color, life: 0.4, width: 5, squash: 0.3 });
        if (Math.abs(G.player.x - this.x) < this.blast && G.player.y > GROUND - 100) {
          G.hurtPlayer(this.damage, this.x, { knock: 220 });
        }
        G.shake(7);
        SQ.Audio.play('explode');
      } else {
        FX.dust(this.x, GROUND, 1, 6);
      }
      this.dead = true;
    }

    explode() { /* 由子类/类型决定 */ }

    draw(ctx) {
      if (this.dead) return;
      const t = SQ.game.time;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (this.type === 'swordWave') {
        const s = Math.sign(this.vx) || 1;
        ctx.translate(this.x, this.y);
        ctx.scale(s, 1);
        ctx.rotate(this.angle * 0.15);
        ctx.strokeStyle = U.hexToRgba(this.color, 0.9);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, this.r + 12, -1.15, 1.15);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.r + 12, -0.95, 0.95);
        ctx.stroke();
        ctx.fillStyle = U.hexToRgba(this.color, 0.14);
        ctx.beginPath();
        ctx.arc(0, 0, this.r + 6, -1.15, 1.15);
        ctx.closePath();
        ctx.fill();
      } else if (this.type === 'arrow') {
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.strokeStyle = '#eafff0';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(3, -4); ctx.moveTo(10, 0); ctx.lineTo(3, 4); ctx.stroke();
      } else if (this.type === 'dagger') {
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.strokeStyle = '#eadcff';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = U.hexToRgba(this.color, 0.3);
        ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'shockwave') {
        const s = Math.sign(this.vx) || 1;
        const h = this.big ? 54 : 34;
        ctx.translate(this.x, GROUND);
        ctx.scale(s, 1);
        ctx.strokeStyle = U.hexToRgba(this.color, 0.85);
        ctx.lineWidth = this.big ? 7 : 4;
        ctx.beginPath();
        ctx.arc(0, 0, this.r, -Math.PI * 0.72, -Math.PI * 0.28);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.r - 4, -Math.PI * 0.68, -Math.PI * 0.32);
        ctx.stroke();
        ctx.fillStyle = U.hexToRgba(this.color, 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, this.r, Math.PI, Math.PI * 2);
        ctx.lineTo(0, 0);
        ctx.fill();
      } else if (this.type === 'ice') {
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(14, 0); ctx.lineTo(-6, -5); ctx.lineTo(-12, 0); ctx.lineTo(-6, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-4, -2); ctx.lineTo(-4, 2); ctx.fill();
        ctx.fillStyle = U.hexToRgba(this.color, 0.22);
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'lavaRock' || this.type === 'meteor') {
        const vlen = Math.hypot(this.vx, this.vy) || 1;
        const bx = -this.vx / vlen, by = -this.vy / vlen;
        // 尾焰
        const tail = ctx.createLinearGradient(0, 0, bx * this.r * 4, by * this.r * 4);
        tail.addColorStop(0, U.hexToRgba(this.color, 0.5));
        tail.addColorStop(1, U.hexToRgba(this.color, 0));
        ctx.strokeStyle = tail;
        ctx.lineWidth = this.r * 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx * this.r * 0.8, by * this.r * 0.8);
        ctx.lineTo(bx * this.r * 3.6, by * this.r * 3.6);
        ctx.stroke();
        // 岩石
        ctx.translate(this.x, this.y);
        const rot = this.rot || 0;
        ctx.fillStyle = '#25110a';
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2 + rot;
          const rr = this.r * (i % 2 ? 0.74 : 1.08);
          if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = U.hexToRgba(this.color, 0.85);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // 裂缝
        ctx.strokeStyle = U.hexToRgba(this.color, 0.9);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-this.r * 0.5, -this.r * 0.1);
        ctx.lineTo(0, this.r * 0.1);
        ctx.lineTo(this.r * 0.45, -this.r * 0.35);
        ctx.stroke();
        // 内芯
        ctx.fillStyle = U.hexToRgba(this.color, 0.24);
        ctx.beginPath(); ctx.arc(0, 0, this.r * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (this.type === 'fireFist') {
        ctx.translate(this.x, this.y);
        ctx.scale(Math.sign(this.vx) || 1, 1);
        ctx.fillStyle = 'rgba(255,120,40,0.28)';
        ctx.beginPath(); ctx.arc(0, 0, this.r * 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7a33';
        ctx.beginPath(); ctx.arc(6, 0, this.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd08a';
        ctx.beginPath(); ctx.arc(10, -3, this.r * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,200,120,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, this.r + 8, -0.8, 0.8); ctx.stroke();
      } else {
        // orb / darkOrb
        const pulse = 1 + Math.sin(t * 12) * 0.08;
        ctx.fillStyle = U.hexToRgba(this.color, 0.18);
        ctx.beginPath(); ctx.arc(this.x, this.y, this.r * 2.2 * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = U.hexToRgba(this.color, 0.8);
        ctx.beginPath(); ctx.arc(this.x, this.y, this.r * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(this.x - this.r * 0.2, this.y - this.r * 0.2, this.r * 0.35, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  SQ.Player = Player;
  SQ.Enemy = Enemy;
  SQ.Boss = Boss;
  SQ.Projectile = Projectile;
  SQ.circleRect = circleRect;
})();
