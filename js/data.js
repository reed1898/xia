'use strict';
/* 问剑江湖 · 数据：门派、武功、怪物、地图、任务、物品
   武功的 cast 函数里用到的 P / fx / shoot / zone 等，都定义在 game.js 中。 */

const pct = v => Math.round(v * 100) + '%';

const SECTS = {
  sword: {
    name: '凌霄剑派', glyph: '剑', color: '#7fd0f0', robe: '#e9eff3', trim: '#3b7ea6', hair: '#1d1a18',
    weapon: 'sword', weaponName: '剑', range: 62, ranged: false,
    tag: '近战 · 迅捷 · 暴击',
    desc: '凌霄峰上，一剑光寒。剑法轻灵迅疾，进退如风，以连绵快剑与凌厉暴击取胜。',
    intro: '七岁那年，凌霄剑派的柳长老云游至青石村，见你以竹枝为剑、舞得有模有样，便留下一卷《流云剑谱》，收你做了记名弟子。',
    envoy: '执剑长老·柳惊鸿',
    base: { str: 8, agi: 7, con: 6, int: 4 }, rec: { str: 2, agi: 2, con: 1, int: 0 },
    atk: a => a.str * 1.2 + a.agi * 0.8,
    skills: [
      { id: 'sw1', name: '流云斩', icon: '斩', unlock: 1, cd: 1.5, mp: 6,
        desc: l => `挥剑横扫身前扇形范围，造成 ${pct(1.5 + .12 * l)} 伤害。`,
        cast(l, a) { fx('arc', { x: P.x, y: P.y, ang: a.ang, r: 108, half: 1.0, color: '#bfe9ff', dur: .25 }); monsCone(P.x, P.y, a.ang, 1.0, 108).forEach(m => dmgMon(m, 1.5 + .12 * l)); sfx('swing'); } },
      { id: 'sw2', name: '追风刺', icon: '刺', unlock: 3, cd: 5, mp: 12,
        desc: l => `身随剑走向前突进，对沿途敌人造成 ${pct(1.8 + .15 * l)} 伤害。`,
        cast(l, a) { dash(a.ang, clamp(a.dist, 120, 250), { mult: 1.8 + .15 * l, width: 48, color: '#bfe9ff' }); sfx('swing'); } },
      { id: 'sw3', name: '剑气纵横', icon: '气', unlock: 6, cd: 4, mp: 16,
        desc: l => `激发一道穿透剑气，对直线上所有敌人造成 ${pct(2 + .18 * l)} 伤害。`,
        cast(l, a) { shoot({ ang: a.ang, speed: 660, range: 540, r: 18, mult: 2 + .18 * l, pierce: true, kind: 'blade', color: '#9fe0ff' }); sfx('cast'); } },
      { id: 'sw4', name: '凌霄心法', icon: '心', unlock: 10, passive: true,
        desc: l => `【心法】暴击率提高 ${2 * l}%，出手速度提高 ${3 * l}%。` },
      { id: 'sw5', name: '万剑归宗', icon: '万', unlock: 15, cd: 12, mp: 40,
        desc: l => `剑雨自天而降，周身范围内的敌人连续受到 4 次 ${pct(1.2 + .1 * l)} 伤害。`,
        cast(l) { zone({ follow: true, r: 190, dur: 1.5, tick: .4, kind: 'swordrain', color: '#bfe9ff', fn: z => monsIn(z.x, z.y, z.r).forEach(m => dmgMon(m, 1.2 + .1 * l)) }); sfx('cast'); } },
      { id: 'sw6', name: '天外飞仙', icon: '仙', unlock: 22, cd: 25, mp: 70,
        desc: l => `人剑合一破空而去，途中不受伤害，落点爆发剑芒造成 ${pct(5 + .4 * l)} 伤害。`,
        cast(l, a) { dash(a.ang, clamp(a.dist, 160, 380), { mult: 2 + .1 * l, width: 60, invul: true, color: '#ffffff',
          onEnd() { fx('burst', { x: P.x, y: P.y, r: 165, color: '#dff4ff', dur: .5 }); monsIn(P.x, P.y, 165).forEach(m => dmgMon(m, 5 + .4 * l)); shake(10); sfx('thunder'); } }); } },
    ],
  },
  monk: {
    name: '金刚寺', glyph: '禅', color: '#f0c060', robe: '#d9892b', trim: '#8a3a1a', hair: '#1d1a18', bald: true,
    weapon: 'staff', weaponName: '棍', range: 72, ranged: false,
    tag: '近战 · 坚韧 · 控制',
    desc: '古刹钟声，金刚怒目。一身横练功夫刀枪难入，棍扫一片，吼震群邪。',
    intro: '你自小力气过人。金刚寺的慧明和尚化缘路过青石村，见你单手举起石磨，笑着传了你一套罗汉棍，说日后有缘可上山礼佛。',
    envoy: '知客僧·慧明',
    base: { str: 9, agi: 4, con: 9, int: 3 }, rec: { str: 2, agi: 1, con: 2, int: 0 },
    atk: a => a.str * 1.4 + a.con * 0.4,
    skills: [
      { id: 'mk1', name: '罗汉棍', icon: '棍', unlock: 1, cd: 1.5, mp: 5,
        desc: l => `长棍横扫，击退身前大范围的敌人并造成 ${pct(1.4 + .12 * l)} 伤害。`,
        cast(l, a) { fx('arc', { x: P.x, y: P.y, ang: a.ang, r: 115, half: 1.25, color: '#ffd98a', dur: .25 }); monsCone(P.x, P.y, a.ang, 1.25, 115).forEach(m => dmgMon(m, 1.4 + .12 * l, { knock: 28 })); sfx('swing'); } },
      { id: 'mk2', name: '狮子吼', icon: '吼', unlock: 3, cd: 8, mp: 15,
        desc: l => `一声断喝，震晕周围敌人 ${(1.5 + .1 * l).toFixed(1)} 秒，并造成 ${pct(.8 + .08 * l)} 伤害。`,
        cast(l) { fx('ring', { x: P.x, y: P.y, r: 175, color: '#ffe9a8', dur: .4 }); fx('ring', { x: P.x, y: P.y, r: 120, color: '#ffd060', dur: .3 }); monsIn(P.x, P.y, 175).forEach(m => dmgMon(m, .8 + .08 * l, { stun: 1.5 + .1 * l })); shake(6); sfx('thunder'); } },
      { id: 'mk3', name: '金钟罩', icon: '钟', unlock: 6, cd: 20, mp: 20,
        desc: l => `真气护体 8 秒，所受伤害降低 ${40 + 2 * l}%。`,
        cast(l) { P.buffs.bell = { t: 8, v: .4 + .02 * l }; fx('ring', { x: P.x, y: P.y, r: 60, color: '#ffd060', dur: .4 }); sfx('heal'); } },
      { id: 'mk4', name: '锻骨诀', icon: '骨', unlock: 10, passive: true,
        desc: l => `【心法】气血上限提高 ${4 * l}%，每秒回复 ${(0.3 * l).toFixed(1)}% 气血。` },
      { id: 'mk5', name: '横扫千军', icon: '扫', unlock: 15, cd: 10, mp: 35,
        desc: l => `舞棍成风，对周身敌人连续造成 4 次 ${pct(1 + .1 * l)} 伤害。`,
        cast(l) { zone({ follow: true, r: 138, dur: 1.2, tick: .3, kind: 'spin', color: '#ffd98a', fn: z => monsIn(z.x, z.y, z.r).forEach(m => dmgMon(m, 1 + .1 * l)) }); sfx('swing'); } },
      { id: 'mk6', name: '金刚伏魔印', icon: '印', unlock: 22, cd: 25, mp: 60,
        desc: l => `巨大的金色掌印从天而降，造成 ${pct(5.5 + .45 * l)} 伤害并震晕 2 秒。`,
        cast(l, a) { const p = aimPt(a, 320); fx('palm', { x: p.x, y: p.y, r: 175, dur: .5, ground: true });
          after(.5, () => { fx('burst', { x: p.x, y: p.y, r: 175, color: '#ffe08a', dur: .5 }); monsIn(p.x, p.y, 175).forEach(m => dmgMon(m, 5.5 + .45 * l, { stun: 2 })); shake(12); sfx('thunder'); }); } },
    ],
  },
  tao: {
    name: '玄真观', glyph: '道', color: '#b79cff', robe: '#3c4a7a', trim: '#d9c98a', hair: '#1d1a18',
    weapon: 'whisk', weaponName: '拂尘', range: 300, ranged: true, shotColor: '#ffe066', shotKind: 'bolt',
    tag: '远程 · 道法 · 群攻',
    desc: '紫府丹台，符箓通玄。驭雷引火、凝水成冰，于数丈之外取敌性命，内力深厚而身子单薄。',
    intro: '你出生那夜雷雨大作。玄真观的清玄子道长路过，说你命格与雷法有缘，留下一道掌心雷符与吐纳口诀，嘱你日日修习。',
    envoy: '云游道长·清玄子',
    base: { str: 3, agi: 5, con: 5, int: 12 }, rec: { str: 0, agi: 1, con: 1, int: 3 },
    atk: a => a.int * 2.0,
    skills: [
      { id: 'ta1', name: '掌心雷', icon: '雷', unlock: 1, cd: .9, mp: 6,
        desc: l => `掷出一团雷光，命中后小范围炸开，造成 ${pct(1.6 + .14 * l)} 伤害。`,
        cast(l, a) { shoot({ ang: a.ang, speed: 580, range: 440, r: 12, mult: 1.6 + .14 * l, splash: 48, kind: 'bolt', color: '#ffe066' }); sfx('cast'); } },
      { id: 'ta2', name: '寒冰符', icon: '冰', unlock: 3, cd: 4, mp: 12,
        desc: l => `冰符炸裂，范围内敌人受到 ${pct(1.4 + .1 * l)} 伤害并减速 3 秒。`,
        cast(l, a) { shoot({ ang: a.ang, speed: 500, range: 440, r: 13, mult: 1.4 + .1 * l, splash: 85, opts: { slow: 3 }, kind: 'ice', color: '#9fe6ff' }); sfx('cast'); } },
      { id: 'ta3', name: '烈火咒', icon: '火', unlock: 6, cd: 7, mp: 22,
        desc: l => `在指定位置燃起烈焰 3 秒，每半秒造成 ${pct(.6 + .06 * l)} 伤害。`,
        cast(l, a) { const p = aimPt(a, 340); zone({ x: p.x, y: p.y, r: 115, dur: 3, tick: .5, kind: 'fire', color: '#ff8a3a', fn: z => monsIn(z.x, z.y, z.r).forEach(m => dmgMon(m, .6 + .06 * l, { color: '#ff8a3a' })) }); sfx('cast'); } },
      { id: 'ta4', name: '太清心诀', icon: '清', unlock: 10, passive: true,
        desc: l => `【心法】道法伤害提高 ${3 * l}%，每秒额外回复 ${(0.4 * l).toFixed(1)} 点内力。` },
      { id: 'ta5', name: '五雷正法', icon: '五', unlock: 15, cd: 9, mp: 40,
        desc: l => `召来五道天雷，分别劈向附近的敌人，各造成 ${pct(2.6 + .2 * l)} 伤害。`,
        cast(l, a) { const p = aimPt(a, 360); const ms = monsIn(p.x, p.y, 280).sort((m, n) => dist(m, p) - dist(n, p)).slice(0, 5);
          if (!ms.length) fx('lightning', { x: p.x, y: p.y, dur: .3 });
          ms.forEach((m, i) => after(i * .09, () => { fx('lightning', { x: m.x, y: m.y, dur: .3 }); dmgMon(m, 2.6 + .2 * l, { color: '#cfe4ff' }); sfx('thunder'); })); shake(5); } },
      { id: 'ta6', name: '九天雷阵', icon: '阵', unlock: 22, cd: 28, mp: 80,
        desc: l => `布下雷阵 5 秒，阵中不断落雷，每道造成 ${pct(1.5 + .12 * l)} 范围伤害。`,
        cast(l) { zone({ x: P.x, y: P.y, r: 250, dur: 5, tick: .35, kind: 'thunderfield', color: '#b79cff',
          fn: z => { const ms = monsIn(z.x, z.y, z.r); if (!ms.length) return; const m = pick(ms); fx('lightning', { x: m.x, y: m.y, dur: .3 }); monsIn(m.x, m.y, 60).forEach(n => dmgMon(n, 1.5 + .12 * l, { color: '#cfe4ff' })); sfx('thunder'); } }); sfx('cast'); } },
    ],
  },
  flower: {
    name: '百花谷', glyph: '花', color: '#ff9ecb', robe: '#f3c6d8', trim: '#b8497a', hair: '#2a1c1c',
    weapon: 'dart', weaponName: '镖囊', range: 290, ranged: true, shotColor: '#ff9ecb', shotKind: 'petal',
    tag: '远程 · 暗器 · 用毒疗伤',
    desc: '谷中四时花开，杀机藏于芬芳。飞花摘叶皆可伤人，既通毒理也擅医术，身法飘忽难以捉摸。',
    intro: '你幼时误食毒菇，被百花谷采药的花使救回一命。她见你手脚灵巧，教了你飞花镖的手法与几味草药的用法。',
    envoy: '花使·苏晚晴',
    base: { str: 4, agi: 11, con: 5, int: 6 }, rec: { str: 0, agi: 3, con: 1, int: 1 },
    atk: a => a.agi * 1.6 + a.int * 0.4,
    skills: [
      { id: 'fl1', name: '飞花镖', icon: '镖', unlock: 1, cd: .8, mp: 5,
        desc: l => `扇形掷出三枚花镖，每枚造成 ${pct(.8 + .07 * l)} 伤害。`,
        cast(l, a) { for (const d of [-.2, 0, .2]) shoot({ ang: a.ang + d, speed: 640, range: 420, r: 10, mult: .8 + .07 * l, kind: 'petal', color: '#ff9ecb' }); sfx('swing'); } },
      { id: 'fl2', name: '蚀骨香', icon: '毒', unlock: 3, cd: 6, mp: 14,
        desc: l => `掷出毒囊，落点散开毒雾 5 秒，每秒造成 ${pct(.5 + .05 * l)} 伤害。`,
        cast(l, a) { shoot({ ang: a.ang, speed: 440, range: Math.min(380, Math.max(80, a.dist)), r: 12, mult: .5, kind: 'orb', color: '#8fdc6a',
          onEnd(p) { zone({ x: p.x, y: p.y, r: 88, dur: 5, tick: 1, kind: 'poison', color: '#8fdc6a', fn: z => monsIn(z.x, z.y, z.r).forEach(m => dmgMon(m, .5 + .05 * l, { color: '#8fdc6a' })) }); } }); sfx('cast'); } },
      { id: 'fl3', name: '回春术', icon: '春', unlock: 6, cd: 12, mp: 25,
        desc: l => `运功疗伤，立即回复 ${20 + 2 * l}% 气血。`,
        cast(l) { healP(P.maxHp * (.2 + .02 * l)); fx('heal', { x: P.x, y: P.y, dur: .8 }); sfx('heal'); } },
      { id: 'fl4', name: '踏雪无痕', icon: '踏', unlock: 10, passive: true,
        desc: l => `【心法】移动速度提高 ${2 * l}%，闪避率提高 ${(1.5 * l).toFixed(1)}%。` },
      { id: 'fl5', name: '漫天花雨', icon: '雨', unlock: 15, cd: 9, mp: 35,
        desc: l => `向四面八方射出十六枚穿透花镖，每枚造成 ${pct(1.1 + .1 * l)} 伤害。`,
        cast(l) { for (let i = 0; i < 16; i++) shoot({ ang: i / 16 * TAU, speed: 540, range: 330, r: 11, mult: 1.1 + .1 * l, pierce: true, kind: 'petal', color: '#ffb7d9' }); sfx('cast'); } },
      { id: 'fl6', name: '百花缭乱', icon: '乱', unlock: 22, cd: 26, mp: 70,
        desc: l => `花瓣风暴环绕周身 4 秒，持续造成 ${pct(.7 + .06 * l)} 伤害，并将伤害的 8% 化为气血。`,
        cast(l) { zone({ follow: true, r: 158, dur: 4, tick: .3, kind: 'petalstorm', color: '#ff9ecb',
          fn: z => { let s = 0; monsIn(z.x, z.y, z.r).forEach(m => s += dmgMon(m, .7 + .06 * l, { color: '#ff9ecb' })); if (s) healP(s * .08, true); } }); sfx('cast'); } },
    ],
  },
};

/* 怪物：数值由等级推算，hpM / atkM 为倍率 */
const MON = {
  rabbit:  { name: '野兔', lv: 1, look: 'rabbit', color: '#d9d2c0', size: 11, spd: 70, passive: true, hpM: .8 },
  chicken: { name: '山鸡', lv: 2, look: 'bird', color: '#b0703a', size: 11, spd: 75, passive: true, hpM: .8 },
  wolf:    { name: '野狼', lv: 3, look: 'wolf', color: '#7d7f86', size: 15, spd: 115, aggro: 170 },
  snake:   { name: '竹叶青', lv: 5, look: 'snake', color: '#5fb45a', size: 12, spd: 95, aggro: 150, atkM: 1.15, hpM: .85, cd: 1.1 },
  boar:    { name: '獠牙野猪', lv: 6, look: 'boar', color: '#6b4a3a', size: 18, spd: 100, aggro: 160, hpM: 1.4, s: 1.2 },
  thief:   { name: '劫道毛贼', lv: 7, look: 'human', color: '#6a5a44', trim: '#2b2622', weapon: 'saber', size: 13, spd: 110, aggro: 190 },
  minion:  { name: '黑风喽啰', lv: 9, look: 'human', color: '#3a3a40', trim: '#8a2a22', weapon: 'saber', size: 13, spd: 112, aggro: 200 },
  archer:  { name: '黑风弓手', lv: 10, look: 'human', color: '#4a4436', trim: '#8a2a22', weapon: 'bow', size: 13, spd: 100, aggro: 280, ranged: true, hpM: .8, shot: '#d8c8a0' },
  blade:   { name: '黑风刀客', lv: 11, look: 'human', color: '#2a2a30', trim: '#c0392b', weapon: 'saber', size: 14, spd: 118, aggro: 210, atkM: 1.2, s: 1.08 },
  boss1:   { name: '黑风寨主·厉沧海', lv: 13, look: 'human', color: '#5a1f1a', trim: '#d9a441', weapon: 'saber', size: 22, spd: 105, aggro: 280, boss: true, hpM: 14, atkM: 1.6, s: 1.6, hair: '#3a2a22' },
  bat:     { name: '吸血蝠', lv: 14, look: 'bat', color: '#4a3a5a', size: 12, spd: 150, aggro: 200, hpM: .75, cd: 1.0 },
  zombie:  { name: '古洞僵尸', lv: 15, look: 'human', color: '#3d5a4a', trim: '#1e2a24', weapon: 'none', skin: '#9fc0a0', size: 14, spd: 70, aggro: 190, hpM: 1.6, atkM: 1.15 },
  wraith:  { name: '寒潭妖灵', lv: 17, look: 'ghost', color: '#8fd0e8', size: 13, spd: 90, aggro: 290, ranged: true, hpM: .9, shot: '#8fd0e8' },
  boss2:   { name: '千年尸王', lv: 18, look: 'human', color: '#2a3a34', trim: '#7fd0a0', weapon: 'none', skin: '#7fa890', size: 24, spd: 90, aggro: 300, boss: true, hpM: 15, atkM: 1.7, s: 1.75 },
  fox:     { name: '赤尾妖狐', lv: 19, look: 'fox', color: '#d9702a', size: 15, spd: 145, aggro: 210, cd: 1.1 },
  puppet:  { name: '守山剑傀', lv: 21, look: 'human', color: '#7a7a80', trim: '#4a4a50', weapon: 'sword', skin: '#b0b0b4', bald: true, size: 14, spd: 100, aggro: 200, hpM: 1.45, s: 1.1 },
  cultist: { name: '血衣教徒', lv: 23, look: 'human', color: '#8a1f24', trim: '#1a1a1a', weapon: 'whisk', size: 13, spd: 105, aggro: 300, ranged: true, shot: '#ff5a5a' },
  boss3:   { name: '血衣教主·殷无赦', lv: 26, look: 'human', color: '#6a0f18', trim: '#e0b84a', weapon: 'sword', size: 24, spd: 120, aggro: 320, boss: true, nova: true, hpM: 15, atkM: 1.7, s: 1.7, hair: '#d8d8d8' },
};
function mstat(T) {
  const l = T.lv;
  return { hp: Math.round((30 + l * 22 + l * l * 1.5) * (T.hpM || 1)), atk: (5 + l * 3.2) * (T.atkM || 1), def: l * 1.5, xp: Math.round((12 + l * 9) * (T.boss ? 15 : 1)), gold: Math.round((3 + l * 2) * (T.boss ? 20 : 1)) };
}

const POTS = {
  hp1: { name: '金创药', icon: '药', color: '#e06a5a', hp: 120, price: 20, desc: '回复 120 点气血' },
  hp2: { name: '大还丹', icon: '丹', color: '#ff8a5a', hp: 450, price: 90, desc: '回复 450 点气血' },
  mp1: { name: '回气丹', icon: '气', color: '#6aa8ff', mp: 70, price: 20, desc: '回复 70 点内力' },
  mp2: { name: '凝神露', icon: '露', color: '#8ac0ff', mp: 240, price: 90, desc: '回复 240 点内力' },
  scroll: { name: '回城符', icon: '符', color: '#e0c060', scroll: true, price: 40, desc: '立即返回青石村' },
};
const TIERS = [
  { lv: 1, w: '青铜', armor: '粗布衣', acc: '木珠串' }, { lv: 5, w: '精铁', armor: '硬皮甲', acc: '铜护符' },
  { lv: 10, w: '百炼', armor: '锁子甲', acc: '青玉佩' }, { lv: 15, w: '玄铁', armor: '玄铁甲', acc: '玄晶戒' },
  { lv: 20, w: '寒玉', armor: '寒玉衣', acc: '寒玉坠' }, { lv: 25, w: '龙纹', armor: '龙纹袍', acc: '龙纹璧' },
];
const QUAL = [
  { n: '', label: '寻常', c: '#d8d2c2', m: 1, aff: 0 }, { n: '精良', label: '精良', c: '#6fb7ff', m: 1.2, aff: 1 },
  { n: '稀世', label: '稀世', c: '#c88bff', m: 1.45, aff: 2 }, { n: '绝品', label: '绝品', c: '#ffb84a', m: 1.75, aff: 3 },
];
const STN = { atk: '攻击', def: '防御', hp: '气血', mp: '内力', str: '力道', agi: '身法', con: '根骨', int: '内息', crit: '暴击%' };
const SLOTN = { weapon: '武器', armor: '护甲', acc: '饰品' };
