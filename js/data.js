/* ═══════════════════════════════════════════════════════════
   data.js — 角色 / 敌人 / 首领 / 九重关
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SQ = window.SQ;

  /* ───────── 角色 ───────── */
  const CHARACTERS = {
    chixiao: {
      id: 'chixiao', name: '赤霄', epithet: '炎拳', seal: '炎',
      color: '#ff6a3d', accent: '#ffc07a', themeColor: '#ff5a36',
      tag: '近战 · 爆发', role: '烈焰', difficulty: 2, comboTip: '普攻三段起手 → 旋风腿扫场 → 烈火突进追击',
      lore: '荒村出身的拳师，以火为引，以拳为炉。招式大开大合，越是贴身，越是炽烈。',
      hp: 240, speed: 322, damage: 1.44, defense: 0.06, crit: 0.10,
      stats: { '体魄': 62, '攻速': 82, '爆发': 88, '灵巧': 66 },
      attacks: [
        { damage: 11, range: 122, width: 88, height: 108, dur: 0.32, hit: 0.11, knock: 60 },
        { damage: 13, range: 132, width: 92, height: 112, dur: 0.34, hit: 0.12, knock: 70 },
        { damage: 23, range: 152, width: 110, height: 132, dur: 0.5, hit: 0.22, knock: 170, launch: -260, shake: 6, heavy: true }
      ],
      skills: [
        { id: 'fireFist', name: '烈焰拳', glyph: '烈', key: 'K', cd: 3.5, desc: '轰出贯穿火拳，焚尽一条线。' },
        { id: 'spinKick', name: '旋风腿', glyph: '旋', key: 'L', cd: 6.0, desc: '回旋扫腿，击退周身敌人。' },
        { id: 'fireDash', name: '烈火突进', glyph: '突', key: 'I', cd: 6.8, desc: '燃身突进，撞飞沿途所有敌人。' }
      ],
      ult: { id: 'fentian', name: '焚天', glyph: '焚', desc: '火柱自地底喷涌，焚尽整片战场。' },
      ult2: { id: 'yuhuo', name: '炎凰', glyph: '凰', desc: '化焰为凰，向前贯穿焚尽；收招回复生命。' }
    },
    qinglan: {
      id: 'qinglan', name: '青岚', epithet: '剑心', seal: '岚',
      color: '#5fe3cf', accent: '#c6fff5', themeColor: '#45d6c0',
      tag: '中距 · 剑气', role: '疾风', difficulty: 2, comboTip: '剑气远程消耗 → 回风斩控场 → 风影步拉开',
      lore: '竹海中独自练剑的剑客。剑不出鞘时像一阵风，出鞘时，风已经穿过你的身体。',
      hp: 215, speed: 342, damage: 1.36, defense: 0.05, crit: 0.12,
      stats: { '体魄': 50, '攻速': 88, '爆发': 76, '灵巧': 88 },
      attacks: [
        { damage: 11, range: 148, width: 112, height: 116, dur: 0.3, hit: 0.1, knock: 60 },
        { damage: 13, range: 158, width: 118, height: 118, dur: 0.32, hit: 0.1, knock: 70 },
        { damage: 22, range: 180, width: 136, height: 136, dur: 0.46, hit: 0.2, knock: 150, launch: -200, shake: 5, wave: true }
      ],
      skills: [
        { id: 'swordWave', name: '流云剑气', glyph: '剑', key: 'K', cd: 3.2, desc: '一道剑气平推而出，穿透敌人。' },
        { id: 'returnSlash', name: '回风斩', glyph: '斩', key: 'L', cd: 5.6, desc: '环身回斩，把敌人卷到剑锋上。' },
        { id: 'windStep', name: '风影步', glyph: '步', key: 'I', cd: 6.4, desc: '踏风前掠，留下残影，短暂无敌。' }
      ],
      ult: { id: 'wanjian', name: '万剑归宗', glyph: '万', desc: '万剑自天而落，逐一钉入战场。' },
      ult2: { id: 'wuxiangjian', name: '无相剑域', glyph: '域', desc: '展开剑域，一柄巨剑落定，横扫域内所有敌人。' }
    },
    xuantie: {
      id: 'xuantie', name: '玄铁', epithet: '岩拳', seal: '铁',
      color: '#e0b05c', accent: '#ffe6ac', themeColor: '#d9a94f',
      tag: '重装 · 坚守', role: '磐岩', difficulty: 1, comboTip: '磐石护体抗压 → 震地清场 → 重拳补刀',
      lore: '曾替古城守了三十年城门的重甲武人。拳头比城门还沉，命比城墙还硬。',
      hp: 330, speed: 278, damage: 1.66, defense: 0.20, crit: 0.06,
      stats: { '体魄': 88, '攻速': 46, '爆发': 82, '灵巧': 38 },
      attacks: [
        { damage: 15, range: 134, width: 100, height: 116, dur: 0.44, hit: 0.16, knock: 90 },
        { damage: 17, range: 144, width: 106, height: 120, dur: 0.46, hit: 0.17, knock: 100 },
        { damage: 29, range: 164, width: 124, height: 140, dur: 0.68, hit: 0.3, knock: 220, launch: -160, shake: 9, heavy: true, quake: true }
      ],
      skills: [
        { id: 'groundSlam', name: '震地', glyph: '震', key: 'K', cd: 4.0, desc: '双拳砸地，双向冲击波掀翻敌人。' },
        { id: 'stoneGuard', name: '磐石护体', glyph: '盾', key: 'L', cd: 9.5, desc: '凝岩为甲，六秒内吸收伤害并反弹。' },
        { id: 'rockCharge', name: '裂岩冲', glyph: '冲', key: 'I', cd: 6.8, desc: '肩撞冲锋，撞碎一切阻挡。' }
      ],
      ult: { id: 'tianbeng', name: '天崩地裂', glyph: '崩', desc: '山岩崩落，大地裂开，万物俯首。' },
      ult2: { id: 'zhenyue', name: '镇岳', glyph: '岳', desc: '磐石加身，吸收伤害；收招时以山岳之势反震。' }
    },
    bailu: {
      id: 'bailu', name: '白露', epithet: '影刃', seal: '露',
      color: '#b78cf5', accent: '#eadcff', themeColor: '#a97ef0',
      tag: '高速 · 刺客', role: '暗影', difficulty: 3, comboTip: '飞刃起手 → 影袭切后排 → 烟幕无伤脱离',
      lore: '没人见过她面具下的样子。只知道血月升起时，她会在影子最长的地方出现。',
      hp: 200, speed: 365, damage: 1.28, defense: 0.05, crit: 0.25,
      stats: { '体魄': 41, '攻速': 96, '爆发': 70, '灵巧': 98 },
      attacks: [
        { damage: 9, range: 124, width: 92, height: 106, dur: 0.24, hit: 0.08, knock: 45 },
        { damage: 10, range: 134, width: 96, height: 110, dur: 0.26, hit: 0.08, knock: 50 },
        { damage: 19, range: 150, width: 112, height: 124, dur: 0.4, hit: 0.15, knock: 130, launch: -160, shake: 4, heavy: true }
      ],
      skills: [
        { id: 'daggers', name: '飞刃', glyph: '刃', key: 'K', cd: 3.0, desc: '三枚影刃呈扇形飞出。' },
        { id: 'shadowStrike', name: '影袭', glyph: '影', key: 'L', cd: 6.0, desc: '瞬身至敌人背后，一击穿心。' },
        { id: 'smoke', name: '烟幕', glyph: '烟', key: 'I', cd: 7.5, desc: '掷出烟幕，短暂无敌并拖慢敌人。' }
      ],
      ult: { id: 'shadowKill', name: '影杀阵', glyph: '杀', desc: '在敌阵中来回穿梭，收割所有影子。' },
      ult2: { id: 'wuyue', name: '无月', glyph: '夜', desc: '月隐无光，一斩落下；低血敌人直接处决。' }
    }
  };

  const CHAR_LIST = ['chixiao', 'qinglan', 'xuantie', 'bailu'];

  /* ───────── 敌人 ───────── */
  const ENEMIES = {
    thug: {
      id: 'thug', name: '山贼', appearance: 'thug', kind: 'melee',
      hp: 50, damage: 9, speed: 158, scale: 1.0, stroke: 5.8,
      range: 66, attackCd: 1.8, windup: 0.46, active: 0.16, recover: 0.6,
      score: 35, poise: 0, weight: 1
    },
    blade: {
      id: 'blade', name: '快刀', appearance: 'blade', kind: 'dash',
      hp: 43, damage: 11, speed: 232, scale: 1.0, stroke: 5.6,
      range: 86, attackCd: 1.6, windup: 0.38, active: 0.22, recover: 0.58,
      score: 45, poise: 0.1, weight: 0.95, lunge: 620
    },
    archer: {
      id: 'archer', name: '弓手', appearance: 'archer', kind: 'ranged',
      hp: 36, damage: 8, speed: 120, scale: 1.0, stroke: 5.6,
      range: 460, prefer: 320, attackCd: 2.3, windup: 0.72, active: 0.1, recover: 0.7,
      score: 45, poise: 0, weight: 0.9, projSpeed: 430
    },
    shield: {
      id: 'shield', name: '盾卫', appearance: 'shield', kind: 'shield',
      hp: 116, damage: 13, speed: 104, scale: 1.08, stroke: 6.2,
      range: 76, attackCd: 2.6, windup: 0.62, active: 0.18, recover: 0.9,
      score: 70, poise: 0.65, weight: 1.5, block: 0.68
    },
    bomber: {
      id: 'bomber', name: '爆徒', appearance: 'bomber', kind: 'bomber',
      hp: 28, damage: 24, speed: 228, scale: 1.0, stroke: 5.6,
      range: 62, attackCd: 2.0, windup: 0.95, active: 0.1, recover: 0.4,
      score: 55, poise: 0, weight: 0.8, blast: 108
    },
    flyer: {
      id: 'flyer', name: '飞鸦', appearance: 'flyer', kind: 'flyer',
      hp: 37, damage: 10, speed: 196, scale: 1.0, stroke: 5.4,
      range: 90, attackCd: 2.1, windup: 0.55, active: 0.35, recover: 0.75,
      score: 55, poise: 0.2, weight: 0.9, hover: 128
    },
    mage: {
      id: 'mage', name: '邪术士', appearance: 'mage', kind: 'caster',
      hp: 45, damage: 11, speed: 112, scale: 1.02, stroke: 5.6,
      range: 520, prefer: 330, attackCd: 2.8, windup: 0.8, active: 0.15, recover: 0.8,
      score: 65, poise: 0.1, weight: 1.0, projSpeed: 250, blink: 3.4
    },
    assassin: {
      id: 'assassin', name: '血影', appearance: 'assassin', kind: 'assassin',
      hp: 45, damage: 14, speed: 268, scale: 1.0, stroke: 5.4,
      range: 82, attackCd: 2.4, windup: 0.4, active: 0.18, recover: 0.6,
      score: 70, poise: 0.15, weight: 0.9, blink: 3.2
    },
    spear: {
      id: 'spear', name: '长枪兵', appearance: 'spear', kind: 'spear',
      hp: 58, damage: 12, speed: 182, scale: 1.04, stroke: 5.8,
      range: 138, attackCd: 1.85, windup: 0.44, active: 0.24, recover: 0.62,
      score: 55, poise: 0.2, weight: 1.1, lunge: 520
    },
    hammer: {
      id: 'hammer', name: '重锤力士', appearance: 'hammer', kind: 'heavy',
      hp: 132, damage: 17, speed: 96, scale: 1.16, stroke: 6.6,
      range: 92, attackCd: 2.9, windup: 0.78, active: 0.24, recover: 0.95,
      score: 85, poise: 0.75, weight: 1.7
    },
    monk: {
      id: 'monk', name: '狂僧', appearance: 'monk', kind: 'whirl',
      hp: 68, damage: 11, speed: 224, scale: 1.04, stroke: 5.8,
      range: 96, attackCd: 2.1, windup: 0.42, active: 0.46, recover: 0.68,
      score: 68, poise: 0.3, weight: 1.05
    },
    flame: {
      id: 'flame', name: '火铳手', appearance: 'flame', kind: 'flame',
      hp: 44, damage: 10, speed: 128, scale: 1.0, stroke: 5.6,
      range: 420, prefer: 280, attackCd: 2.5, windup: 0.7, active: 0.16, recover: 0.76,
      score: 65, poise: 0.05, weight: 0.95, projSpeed: 460
    },
    frost: {
      id: 'frost', name: '寒冰巫', appearance: 'frost', kind: 'frost',
      hp: 50, damage: 11, speed: 116, scale: 1.02, stroke: 5.6,
      range: 480, prefer: 320, attackCd: 2.9, windup: 0.76, active: 0.18, recover: 0.82,
      score: 75, poise: 0.1, weight: 1.0, projSpeed: 390, blink: 3.6
    },
    reaper: {
      id: 'reaper', name: '勾魂使', appearance: 'reaper', kind: 'reaper',
      hp: 62, damage: 15, speed: 238, scale: 1.05, stroke: 5.6,
      range: 152, attackCd: 2.25, windup: 0.48, active: 0.24, recover: 0.66,
      score: 80, poise: 0.22, weight: 0.95, blink: 3.8
    }
  };

  const BOSSES = {
  "lava": {
    "id": "lava",
    "name": "炎岳",
    "title": "熔岩巨像",
    "appearance": "bossLava",
    "vfx": "bossLava",
    "hp": 900,
    "damage": 14,
    "scale": 1.9,
    "stroke": 9.2,
    "score": 900,
    "bodyColor": "#5e2a18",
    "phase2": 0.5,
    "line": "凡人，也敢踩上我的山？",
    "phaseLine": "熔岩……在沸腾！",
    "color": "#ff7a33"
  },
  "frost": {
    "id": "frost",
    "name": "凛寒",
    "title": "霜狼王",
    "appearance": "bossFrost",
    "vfx": "bossFrost",
    "hp": 1200,
    "damage": 16,
    "scale": 1.74,
    "stroke": 8.4,
    "score": 1200,
    "bodyColor": "#7fc4e0",
    "phase2": 0.5,
    "line": "我守着这座殿，已经一千年了。",
    "phaseLine": "凛冬，从不宽恕。",
    "color": "#8fdcff"
  },
  "void": {
    "id": "void",
    "name": "玄冥",
    "title": "无面之尊",
    "appearance": "bossVoid",
    "vfx": "bossVoid",
    "hp": 1550,
    "damage": 18,
    "scale": 1.95,
    "stroke": 8.8,
    "score": 1550,
    "bodyColor": "#6a4a9c",
    "phase2": 0.52,
    "line": "摘下面具之前，你连自己是谁都不知道。",
    "phaseLine": "那就让你看看，面具下面是什么。",
    "color": "#c9a6ff",
    "float": 26
  },
  "chilian": {
    "id": "chilian",
    "name": "赤炼",
    "title": "熔心巨像",
    "appearance": "bossChilian",
    "vfx": "bossChilian",
    "hp": 1950,
    "damage": 21,
    "scale": 1.88,
    "stroke": 9.2,
    "score": 1950,
    "bodyColor": "#6b1d12",
    "phase2": 0.48,
    "line": "九重关的火灭了，可地心还在烧。",
    "phaseLine": "这一炉，炼的是你的骨头。",
    "color": "#ff7a33"
  },
  "guixu": {
    "id": "guixu",
    "name": "无相",
    "title": "归墟之主",
    "appearance": "bossGuixu",
    "vfx": "bossGuixu",
    "hp": 2400,
    "damage": 24,
    "scale": 2.04,
    "stroke": 9.0,
    "score": 2400,
    "bodyColor": "#3f2a66",
    "phase2": 0.55,
    "line": "面具只是门。门后，才是真正的无相。",
    "phaseLine": "归墟没有底，也没有回头路。",
    "color": "#d8b6ff",
    "float": 26
  },
  "linyu": {
    "id": "linyu",
    "name": "凛狱",
    "title": "霜王影",
    "appearance": "bossLinyu",
    "vfx": "bossLinyu",
    "hp": 2900,
    "damage": 27,
    "scale": 1.84,
    "stroke": 8.7,
    "score": 2900,
    "bodyColor": "#6f93b0",
    "phase2": 0.5,
    "line": "霜王的王座空了，影子还坐着。",
    "phaseLine": "这一千年，换你来守。",
    "color": "#b9e8ff"
  },
  "taixu": {
    "id": "taixu",
    "name": "太虚",
    "title": "天外之影",
    "appearance": "bossTaixu",
    "vfx": "bossTaixu",
    "hp": 3500,
    "damage": 30,
    "scale": 2.1,
    "stroke": 9.4,
    "score": 3500,
    "bodyColor": "#2e2440",
    "phase2": 0.55,
    "line": "所有面具的第一张，是我。",
    "phaseLine": "天外没有神，只有我。",
    "color": "#eadcff",
    "float": 26
  },
  "zhuoyuan": {
    "id": "zhuoyuan",
    "name": "灼渊",
    "title": "万炉之祖",
    "appearance": "bossZhuoyuan",
    "vfx": "bossZhuoyuan",
    "hp": 4300,
    "damage": 33,
    "scale": 2.04,
    "stroke": 9.4,
    "score": 4300,
    "bodyColor": "#4a160e",
    "phase2": 0.52,
    "line": "炉子是我砌的，火是我点的。你拿什么烧我？",
    "phaseLine": "万炉同开，连灰都不给你留。",
    "color": "#ff9b4a"
  },
  "zhongyan": {
    "id": "zhongyan",
    "name": "终焉",
    "title": "无光之终",
    "appearance": "bossZhongyan",
    "vfx": "bossZhongyan",
    "hp": 5200,
    "damage": 36,
    "scale": 2.16,
    "stroke": 9.6,
    "score": 5200,
    "bodyColor": "#18111f",
    "phase2": 0.55,
    "line": "九章走完，你见到的不是终点，是我。",
    "phaseLine": "无光之上，连影子都没有。",
    "color": "#f0e4ff",
    "float": 26
  }
};
  const CHAPTER_DEFS = [
  {
    "id": 1,
    "title": "第一章",
    "name": "九重关",
    "subtitle": "凡尘九锁",
    "theme": "village",
    "flavor": "暮色压在荒村上，火把连成一条线。",
    "pool": [
      "thug",
      "blade",
      "archer"
    ],
    "major": "lava",
    "levels": [
      "村口·暮色",
      "旧祠堂",
      "山道·火把",
      "断桥",
      "关前",
      "荒田",
      "枯井",
      "坡上",
      "村后·夜"
    ],
    "elites": [
      "刀疤",
      "竹影",
      "石卫",
      "霜牙",
      "血影",
      "无面卫",
      "断刀",
      "灰雀"
    ],
    "bases": [
      "blade",
      "archer",
      "shield",
      "blade",
      "assassin",
      "shield",
      "blade",
      "bomber"
    ],
    "eliteLine": "想从这片荒村过去，先问过我。"
  },
  {
    "id": 2,
    "title": "第二章",
    "name": "竹海",
    "subtitle": "风过无痕",
    "theme": "bamboo",
    "flavor": "竹海无风，剑意先至。每一根竹子都记得倒在这里的人。",
    "pool": [
      "blade",
      "archer",
      "shield",
      "thug",
      "spear"
    ],
    "major": "frost",
    "levels": [
      "竹径",
      "石灯",
      "猎场",
      "风谷",
      "竹海深处",
      "断竹",
      "青苔坡",
      "竹桥",
      "听风台"
    ],
    "elites": [
      "夜渡",
      "白骨",
      "镜妖",
      "无相使",
      "纸人",
      "灯婆",
      "影童",
      "空棺"
    ],
    "bases": [
      "assassin",
      "archer",
      "mage",
      "shield",
      "assassin",
      "mage",
      "archer",
      "shield"
    ],
    "eliteLine": "竹叶落完之前，你会先倒下。"
  },
  {
    "id": 3,
    "title": "第三章",
    "name": "熔心",
    "subtitle": "地火不熄",
    "theme": "lava",
    "flavor": "地火在岩缝里翻涌，越往深处，空气越像烧红的刀。",
    "pool": [
      "thug",
      "bomber",
      "shield",
      "blade",
      "hammer"
    ],
    "major": "void",
    "levels": [
      "洞口",
      "熔岩河",
      "岩桥",
      "火脉",
      "巨像厅",
      "赤壁",
      "炉心",
      "熔湖",
      "地心"
    ],
    "elites": [
      "灰伯",
      "塔灵",
      "血傀",
      "云将",
      "炉童",
      "铁鸦",
      "霜伥",
      "火吏"
    ],
    "bases": [
      "shield",
      "mage",
      "assassin",
      "archer",
      "bomber",
      "blade",
      "assassin",
      "mage"
    ],
    "eliteLine": "炉火不认人，只认骨头。"
  },
  {
    "id": 4,
    "title": "第四章",
    "name": "古城",
    "subtitle": "断壁残王",
    "theme": "ruins",
    "flavor": "城墙早已倒塌，守关的人还在。城早就死了，规矩还活着。",
    "pool": [
      "shield",
      "blade",
      "mage",
      "archer",
      "monk"
    ],
    "major": "chilian",
    "levels": [
      "断墙",
      "旧街",
      "塔基",
      "深巷",
      "城门",
      "塌楼",
      "石庭",
      "王座残基",
      "城心"
    ],
    "elites": [
      "断城",
      "石魇",
      "残垣",
      "守陵",
      "灰砖",
      "空街",
      "旧王",
      "城心"
    ],
    "bases": [
      "shield",
      "blade",
      "archer",
      "mage",
      "assassin",
      "shield",
      "mage",
      "blade"
    ],
    "eliteLine": "断壁之下，皆是坟场。"
  },
  {
    "id": 5,
    "title": "第五章",
    "name": "冰原",
    "subtitle": "白夜无归",
    "theme": "ice",
    "flavor": "风雪把脚印埋了又埋。冰面下，有什么东西跟着你走。",
    "pool": [
      "flyer",
      "blade",
      "assassin",
      "archer",
      "flame"
    ],
    "major": "guixu",
    "levels": [
      "风谷",
      "冰湖",
      "狼道",
      "雪原",
      "霜牙巢",
      "冰裂",
      "雪桥",
      "白桦林",
      "极夜"
    ],
    "elites": [
      "雪魈",
      "冰牙",
      "白狼",
      "冻骨",
      "霜鸦",
      "寒潭",
      "雪女",
      "极夜"
    ],
    "bases": [
      "flyer",
      "blade",
      "archer",
      "assassin",
      "flyer",
      "mage",
      "assassin",
      "archer"
    ],
    "eliteLine": "寒风会替你收尸。"
  },
  {
    "id": 6,
    "title": "第六章",
    "name": "霜王座",
    "subtitle": "千年不化",
    "theme": "frostTemple",
    "flavor": "王座还在，王已经死了。影子替旧主坐着，一坐就是一千年。",
    "pool": [
      "assassin",
      "mage",
      "shield",
      "archer",
      "frost"
    ],
    "major": "linyu",
    "levels": [
      "神殿阶",
      "冰廊",
      "王座前",
      "霜厅",
      "霜王殿",
      "冰柱林",
      "祭冰台",
      "寒钟",
      "王座"
    ],
    "elites": [
      "冰侍",
      "寒钟",
      "霜祭司",
      "白袍",
      "冻冕",
      "雪牢",
      "霜影",
      "王座"
    ],
    "bases": [
      "assassin",
      "mage",
      "shield",
      "archer",
      "mage",
      "assassin",
      "shield",
      "blade"
    ],
    "eliteLine": "这一千年，换你来守。"
  },
  {
    "id": 7,
    "title": "第七章",
    "name": "血月",
    "subtitle": "长夜嫁衣",
    "theme": "bloodmoon",
    "flavor": "血月升起时，崖上有人在等你。她从不正面出手。",
    "pool": [
      "assassin",
      "blade",
      "mage",
      "archer",
      "reaper"
    ],
    "major": "taixu",
    "levels": [
      "崖脚",
      "血竹林",
      "断桥",
      "月影台",
      "血月台",
      "红井",
      "骨坡",
      "月蚀门",
      "崖顶"
    ],
    "elites": [
      "血鸦",
      "红轿",
      "月傀",
      "血井",
      "赤绳",
      "夜嫁",
      "骨灯",
      "月蚀"
    ],
    "bases": [
      "assassin",
      "blade",
      "mage",
      "archer",
      "assassin",
      "shield",
      "mage",
      "blade"
    ],
    "eliteLine": "月色正好，适合送葬。"
  },
  {
    "id": 8,
    "title": "第八章",
    "name": "天守",
    "subtitle": "云上最后一道门",
    "theme": "skyfortress",
    "flavor": "云在脚下，门在头顶。最后一道门后，没有神。",
    "pool": [
      "shield",
      "archer",
      "flyer",
      "mage",
      "spear",
      "hammer"
    ],
    "major": "zhuoyuan",
    "levels": [
      "云梯",
      "天守门",
      "阁道",
      "云海",
      "最上层",
      "风廊",
      "星台",
      "天门",
      "云上"
    ],
    "elites": [
      "云卒",
      "风将",
      "星奴",
      "天门",
      "羽卫",
      "雷鼓",
      "云牢",
      "天守"
    ],
    "bases": [
      "archer",
      "shield",
      "flyer",
      "mage",
      "assassin",
      "shield",
      "archer",
      "blade"
    ],
    "eliteLine": "天外没有路。你脚下这条，是我守的。"
  },
  {
    "id": 9,
    "title": "第九章",
    "name": "无光",
    "subtitle": "九章之尽",
    "theme": "sanctum",
    "flavor": "所有面具的来处，也是所有路的尽头。无光之上，还有一层没有名字的黑。",
    "pool": [
      "assassin",
      "mage",
      "shield",
      "archer",
      "blade",
      "flyer",
      "monk",
      "reaper"
    ],
    "major": "zhongyan",
    "levels": [
      "无光门",
      "面具廊",
      "祭坛",
      "虚空廊",
      "神殿尽头",
      "无光井",
      "影阶",
      "终门",
      "太虚"
    ],
    "elites": [
      "无面",
      "影僧",
      "空壳",
      "灰烬",
      "冥灯",
      "终门",
      "无光",
      "太一"
    ],
    "bases": [
      "assassin",
      "mage",
      "shield",
      "archer",
      "blade",
      "flyer",
      "assassin",
      "mage"
    ],
    "eliteLine": "九章之上，不容凡人。"
  }
];

  // 将 6 种新小怪融入各章出怪池，让每一章的敌人组合更丰富
  const EXTRA_POOLS = [
    ['spear'],
    ['spear', 'monk'],
    ['flame', 'hammer'],
    ['spear', 'hammer', 'monk'],
    ['frost', 'spear'],
    ['frost', 'hammer', 'reaper'],
    ['reaper', 'monk', 'flame'],
    ['spear', 'hammer', 'flame', 'frost'],
    ['reaper', 'frost', 'flame', 'monk', 'hammer']
  ];
  CHAPTER_DEFS.forEach((ch, ci) => {
    const extra = EXTRA_POOLS[ci] || [];
    extra.forEach(t => { if (ch.pool.indexOf(t) < 0) ch.pool.push(t); });
  });

  const BASE_TITLES = { blade: '刀客', archer: '猎手', shield: '守卫', mage: '术士', assassin: '刺客', bomber: '爆破手', flyer: '翼手', thug: '打手', spear: '枪卫', hammer: '力士', monk: '狂僧', flame: '火铳手', frost: '寒巫', reaper: '勾魂使' };
  const ELITE_PALETTE = ['#e2604c', '#83c98c', '#8fa9c4', '#d8c8ff', '#d94f6e', '#ffb066', '#8fd0c0', '#c9a6ff'];

  function cnNum(n) {
    const d = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    if (n < 10) return '第' + d[n] + '重';
    if (n < 20) return '第十' + (n % 10 ? d[n % 10] : '') + '重';
    const t = Math.floor(n / 10), o = n % 10;
    return '第' + d[t] + '十' + (o ? d[o] : '') + '重';
  }

  const LEVELS = [];
  CHAPTER_DEFS.forEach((ch, ci) => {
    ch.levels.forEach((name, li) => {
      const id = ci * 9 + li + 1;
      const width = 7600 + id * 36;
      const bossAt = width - 900;
      const first = 900 + ci * 80;
      const last = width - 1700;
      const waves = [];
      for (let w = 0; w < 5; w++) {
        // 第一章第 1–2 关减量上手（3 / 3–4 只），第 3 关起保持 4–8 只
        const n = id === 1 ? 3 : (id === 2 ? 3 + (w % 2) : (4 + ((li + w) % 3) + (ci >= 3 ? 1 : 0) + (ci >= 6 ? 1 : 0)));
        const enemies = [];
        for (let k = 0; k < n; k++) enemies.push(ch.pool[(w * 2 + k + li) % ch.pool.length]);
        waves.push({ at: Math.round(first + (last - first) * w / 4), width: 640, enemies });
      }
      const isMajor = li === 8;
      let boss;
      if (isMajor) {
        boss = { kind: 'major', id: 'm' + (ci + 1), bossId: ch.major };
      } else {
        const base = ch.bases[li];
        const hp = Math.round(320 + id * 46 + ci * 60);
        boss = {
          kind: 'elite', id: 'e' + id, base, name: ch.elites[li],
          title: BASE_TITLES[base] || '守关者', hp,
          scale: +(1.28 + ci * 0.02 + li * 0.01).toFixed(2),
          damage: +(9 + ci * 1.9 + li * 0.7).toFixed(1),
          color: ELITE_PALETTE[(ci * 2 + li) % ELITE_PALETTE.length],
          line: ch.eliteLine, score: hp
        };
      }
      const bossName = isMajor ? BOSSES[ch.major].name : boss.name;
      LEVELS.push({
        id, chapterId: ch.id, chapter: cnNum(id), name,
        seal: name.replace(/[·\s]/g, '').charAt(0), theme: ch.theme,
        desc: ch.flavor + ' ' + name + '的风里，已经有了杀意。',
        goal: '穿过' + name + '，击败' + bossName + '。',
        par: Math.round(90 + ci * 12 + li * 4 + (isMajor ? 25 : 0)), comboTarget: 12 + ci * 2, width, bossAt, waves, boss
      });
    });
  });

  const CHAPTERS = CHAPTER_DEFS.map(ch => ({
    id: ch.id, title: ch.title, name: ch.name, subtitle: ch.subtitle,
    from: (ch.id - 1) * 9 + 1, to: ch.id * 9
  }));
  function chapterOf(id) {
    return CHAPTERS.find(c => id >= c.from && id <= c.to) || CHAPTERS[0];
  }
  function chapterLevels(id) {
    const c = CHAPTERS.find(x => x.id === id) || CHAPTERS[0];
    return LEVELS.filter(lv => lv.id >= c.from && lv.id <= c.to);
  }

  /* 第十章 · 万首回廊：每章前8位精英每4人同时登场，随后章节守关大首领孤身压阵（共27段81首） */
  const RUSH_SEGMENTS = [];
  CHAPTER_DEFS.forEach((ch, ci) => {
    const chBosses = LEVELS.slice(ci * 9, ci * 9 + 9).map(lv => lv.boss);
    RUSH_SEGMENTS.push({ kind: 'elitePack', chapterId: ch.id, chapterTitle: ch.title, chapterName: ch.name, pack: 1, bosses: chBosses.slice(0, 4) });
    RUSH_SEGMENTS.push({ kind: 'elitePack', chapterId: ch.id, chapterTitle: ch.title, chapterName: ch.name, pack: 2, bosses: chBosses.slice(4, 8) });
    RUSH_SEGMENTS.push({ kind: 'major', chapterId: ch.id, chapterTitle: ch.title, chapterName: ch.name, bosses: [chBosses[8]] });
  });
  const RUSH_FIRST = 960;
  const RUSH_GAP = 720;
  const rushWidth = RUSH_FIRST + RUSH_SEGMENTS.length * RUSH_GAP + 900;
  LEVELS.push({
    id: 82, chapterId: 10, chapter: cnNum(82), name: '万首回廊', seal: '首', theme: 'sanctum',
    desc: '九章八十一首齐聚回廊。每章前八位镇关首领分两批、每批四人合击；清剿之后，强化后的章节守关大首领孤身压阵。',
    goal: '闯过二十七段回廊（十八场四首混战 + 九位大首领单挑），击败全部八十一首。',
    par: 1080, comboTarget: 30, width: rushWidth, bossAt: rushWidth - 900,
    waves: [],
    bossRush: true,
    rush: RUSH_SEGMENTS,
    firstTrigger: RUSH_FIRST,
    segmentGap: RUSH_GAP,
    boss: { kind: 'major', bossId: 'zhongyan' }
  });
  CHAPTERS.push({ id: 10, title: '第十章', name: '万首', subtitle: '八十一首，一关之内', from: 82, to: 82 });

  /* 可解锁被动 */
  const PASSIVES = {
    lifesteal: { id: 'lifesteal', name: '吸血', seal: '血', cost: 4, desc: '造成伤害的 6% 回复生命' },
    speed: { id: 'speed', name: '疾风', seal: '风', cost: 3, desc: '移动速度 +10%' },
    crit: { id: 'crit', name: '锐眼', seal: '眼', cost: 3, desc: '暴击率 +10%' },
    heavy: { id: 'heavy', name: '破军', seal: '破', cost: 4, desc: '第三段普攻伤害 +35%' },
    guard: { id: 'guard', name: '护心', seal: '心', cost: 4, desc: '受到伤害额外 -8%' }
  };

  /* 每关沿途的小地名（随跑动切换） */
  const ZONE_NAMES = {
    village: ['村口', '旧祠堂', '山道', '断桥', '关前'],
    bamboo: ['竹径', '石灯', '猎场', '风谷', '竹海深处'],
    lava: ['洞口', '熔岩河', '岩桥', '火脉', '巨像厅'],
    ruins: ['断墙', '旧街', '塔基', '深巷', '城门'],
    ice: ['风谷', '冰湖', '狼道', '雪原', '霜牙巢'],
    frostTemple: ['神殿阶', '冰廊', '王座前', '霜厅', '霜王殿'],
    bloodmoon: ['崖脚', '血竹林', '断桥', '月影台', '血月台'],
    skyfortress: ['云梯', '天守门', '阁道', '云海', '最上层'],
    sanctum: ['无光门', '面具廊', '祭坛', '虚空廊', '神殿尽头']
  };

  /* 每关主题提示色（地图节点） */
  const THEME_COLORS = {
    village: '#e6a45e', bamboo: '#7fd6a5', lava: '#ff6b35', ruins: '#b08f6a',
    ice: '#8fd8ff', frostTemple: '#b9d9ff', bloodmoon: '#e06070',
    skyfortress: '#b79cff', sanctum: '#a58cff'
  };

  SQ.DATA = {
    CHARACTERS, CHAR_LIST, ENEMIES, BOSSES, LEVELS, THEME_COLORS, ZONE_NAMES, PASSIVES,
    CHAPTERS, chapterOf, chapterLevels,
    MAX_LEVEL: LEVELS.length,
    getLevel(id) { return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id - 1))]; }
  };
})();
