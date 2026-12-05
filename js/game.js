'use strict';
/* 问剑江湖 · 引擎
   逻辑全部在“世界坐标”(x,y 地面平面)里算；渲染时用等距投影 I() 变到“屏幕空间 S”，形成 2.5D 视角。 */

const $ = s => document.querySelector(s);
const cv = $('#game'), ctx = cv.getContext('2d');
let g = ctx;                     // 当前绘制目标（画头像时会临时换掉）
const TAU = Math.PI * 2, K = 0.78;
const FONT = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = a => a[Math.random() * a.length | 0];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const c = v => clamp(Math.round(v * f), 0, 255); return `rgb(${c(n >> 16)},${c(n >> 8 & 255)},${c(n & 255)})`; }
const I = (x, y, z) => [(x - y) * K, (x + y) * K * .5 - (z || 0)];           // 世界 → 屏幕空间
const inv = (sx, sy) => { const a = sx / K, b = 2 * sy / K; return { x: (a + b) / 2, y: (b - a) / 2 }; };

let P = null;
const G = { map: null, maps: {}, mons: [], npcs: [], proj: [], zones: [], fx: [], parts: [], texts: [], drops: [], timers: [], amb: [], stock: {}, cam: { x: 0, y: 0 }, time: 0, shake: 0, running: false, dlg: null, hover: null };
const input = { keys: {}, mx: 0, my: 0, down: false, drag: false, type: 'mouse' };
const ui = { rsk: 0, L: null, R: false, sel: -1, shop: null, hudT: 0, saveT: 0, fullT: 0 };
/* 像素风：世界先画到低分辨率画布 LC（1 像素 = 2 个屏幕空间单位），再按整数倍 PX 放大；文字另在高清层绘制 */
const SL = .5, LC = document.createElement('canvas'), LG = LC.getContext('2d', { willReadFrequently: true });
let W = 0, H = 0, DPR = 1, Z = 1, PX = 3, LW = 0, LH = 0, LQ = null;

function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; PX = clamp(Math.round(H / 310), 2, 6); Z = PX * SL; LW = Math.ceil(W / PX); LH = Math.ceil(H / PX); LC.width = LW; LC.height = LH; }
addEventListener('resize', resize); resize();

/* ================= 音效 ================= */
let AC = null, muted = false; const sfxLast = {};
const SFX = { hit: ['square', 220, 80, .08, .05], swing: ['triangle', 520, 180, .1, .05], cast: ['sine', 380, 900, .2, .06], coin: ['sine', 900, 1500, .1, .05], lvl: ['triangle', 400, 1200, .6, .09], hurt: ['sawtooth', 160, 60, .15, .06], thunder: ['sawtooth', 130, 40, .3, .07], heal: ['sine', 500, 1000, .35, .05] };
function initAudio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
function sfx(n) {
  if (muted || !AC) return; const now = performance.now(); if (sfxLast[n] && now - sfxLast[n] < 60) return; sfxLast[n] = now;
  try { const [type, f1, f2, dur, vol] = SFX[n], t = AC.currentTime, o = AC.createOscillator(), ga = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); ga.gain.setValueAtTime(vol, t); ga.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(ga); ga.connect(AC.destination); o.start(t); o.stop(t + dur); } catch (e) { }
}

/* ================= 物品 ================= */
function tierFor(lv) { let t = TIERS[0]; for (const x of TIERS) if (x.lv <= lv) t = x; return t; }
function genGear(lv, q, slot, sect) {
  const T = tierFor(lv), Q = QUAL[q], il = T.lv, st = {}; slot = slot || pick(['weapon', 'armor', 'acc']);
  let base;
  if (slot === 'weapon') { base = T.w + SECTS[sect || P.sect].weaponName; st.atk = Math.round((6 + il * 3.2) * Q.m); }
  else if (slot === 'armor') { base = T.armor; st.def = Math.round((3 + il * 2) * Q.m); st.hp = Math.round(il * 6 * Q.m); }
  else { base = T.acc; st.hp = Math.round((10 + il * 4) * Q.m); st.mp = Math.round((8 + il * 3) * Q.m); }
  const pool = ['str', 'agi', 'con', 'int', 'crit', 'hp'];
  for (let i = 0; i < Q.aff; i++) { const k = pick(pool); st[k] = (st[k] || 0) + (k === 'crit' ? 2 + (Math.random() * 3 | 0) : k === 'hp' ? 15 + il * 5 : 2 + Math.round(il * .4)); }
  return { k: 'gear', slot, name: (Q.n ? Q.n + '·' : '') + base, q, lv: il, st, price: Math.round((30 + il * 30) * Q.m * Q.m * (slot === 'weapon' ? 1.2 : 1)) };
}
function rollQ(boss) { const r = Math.random(); return boss ? (r < .5 ? 1 : r < .88 ? 2 : 3) : (r < .6 ? 0 : r < .88 ? 1 : r < .98 ? 2 : 3); }
function addItem(it) {
  if (it.k === 'pot') { const e = P.bag.find(b => b.k === 'pot' && b.id === it.id); if (e) { e.n += it.n; return true; } }
  if (P.bag.length >= 30) return false; P.bag.push(it); return true;
}
const itemName = it => it.k === 'pot' ? POTS[it.id].name : it.name;
const itemColor = it => it.k === 'pot' ? POTS[it.id].color : QUAL[it.q].c;
const itemIcon = it => it.k === 'pot' ? POTS[it.id].icon : { weapon: '兵', armor: '甲', acc: '佩' }[it.slot];
const sellPrice = it => Math.max(1, Math.round((it.k === 'pot' ? POTS[it.id].price : it.price) * .3));
const statLine = st => Object.keys(st).map(k => `${STN[k]} +${st[k]}`).join('　');

/* ================= 角色 ================= */
function newPlayer(name, sect) {
  const S = SECTS[sect];
  P = { name, sect, lv: 1, xp: 0, attr: { ...S.base }, pts: 0, sp: 0, sk: {}, gold: 50, bag: [], eq: { weapon: null, armor: null, acc: null }, q: { i: 0, state: 'none', c: 0 }, map: 'village', x: 560, y: 660, hp: 1, mp: 1, home: 'village', seen: ['village'], ended: false };
  P.sk[S.skills[0].id] = 1; P.eq.weapon = genGear(1, 0, 'weapon'); P.eq.armor = genGear(1, 0, 'armor');
  addItem({ k: 'pot', id: 'hp1', n: 5 }); addItem({ k: 'pot', id: 'mp1', n: 3 });
  initRuntime(); recalc(); P.hp = P.maxHp; P.mp = P.maxMp;
}
function initRuntime() { Object.assign(P, { face: 1, walk: 0, atkAnim: 1, atkCd: 0, cds: {}, buffs: {}, tgt: null, npcTgt: null, moveTo: null, dash: null, dead: false, invul: 0, lastHurt: 99, potCd: 0 }); }
const SAVE_KEYS = ['name', 'sect', 'lv', 'xp', 'attr', 'pts', 'sp', 'sk', 'gold', 'bag', 'eq', 'q', 'map', 'x', 'y', 'hp', 'mp', 'home', 'seen', 'ended'];
function save() { if (!P || P.dead) return; try { const o = {}; for (const k of SAVE_KEYS) o[k] = P[k]; localStorage.setItem('wenjian_save_v1', JSON.stringify(o)); } catch (e) { } }
function loadSave() { try { const s = JSON.parse(localStorage.getItem('wenjian_save_v1')); return s && SECTS[s.sect] && MAPS[s.map] ? s : null; } catch (e) { return null; } }
const skLv = id => P.sk[id] || 0;
const needXp = l => Math.floor(40 * Math.pow(l, 1.6) + 20 * l);
function recalc() {
  const S = SECTS[P.sect], a = { ...P.attr }, e = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0 };
  for (const s of ['weapon', 'armor', 'acc']) { const it = P.eq[s]; if (!it) continue; for (const k in it.st) { if (k in a) a[k] += it.st[k]; else e[k] += it.st[k]; } }
  P.A = a;
  P.atk = (S.atk(a) + e.atk + P.lv * 2) * (1 + .03 * skLv('ta4'));
  P.def = e.def + a.con * .5 + P.lv;
  P.maxHp = Math.round((80 + a.con * 12 + P.lv * 10 + e.hp) * (1 + .04 * skLv('mk4')));
  P.maxMp = Math.round(40 + a.int * 8 + P.lv * 4 + e.mp);
  P.crit = Math.min(.6, .05 + a.agi * .0015 + e.crit / 100 + .02 * skLv('sw4'));
  P.dodge = Math.min(.5, a.agi * .001 + .015 * skLv('fl4'));
  P.spd = 215 * (1 + .02 * skLv('fl4'));
  P.aspd = 1 + .03 * skLv('sw4') + a.agi * .002;
  P.hp = Math.min(P.hp, P.maxHp); P.mp = Math.min(P.mp, P.maxMp);
}
function gainXp(n) {
  if (P.lv >= 30) return; P.xp += n;
  while (P.lv < 30 && P.xp >= needXp(P.lv)) {
    P.xp -= needXp(P.lv); P.lv++; P.pts += 5; P.sp++; recalc(); P.hp = P.maxHp; P.mp = P.maxMp;
    msg(`修为精进，升至 <b>${P.lv}</b> 级！获得 5 点潜能、1 点武学点`, 'g'); fx('lvl', { dur: 1.2 }); sfx('lvl');
    for (const s of SECTS[P.sect].skills) if (s.unlock <= P.lv && !P.sk[s.id]) { P.sk[s.id] = 1; recalc(); msg(`豁然贯通，领悟了师门武功【${s.name}】`, 'j'); floatS(P, -92, `领悟 ${s.name}`, '#8fe0b4', true); }
    refreshPanels();
  }
}
function healP(v, quiet) { if (P.dead) return; v = Math.round(v); P.hp = Math.min(P.maxHp, P.hp + v); if (!quiet && v > 0) floatS(P, -78, '+' + v, '#8fe0b4'); }
function hurtP(raw) {
  if (P.dead || P.invul > 0) return;
  if (Math.random() < P.dodge) { floatS(P, -78, '闪避', '#cfe4ff'); return; }
  let d = raw * 100 / (100 + P.def) * rand(.9, 1.1); if (P.buffs.bell) d *= 1 - P.buffs.bell.v; d = Math.max(1, Math.round(d));
  P.hp -= d; P.lastHurt = 0; floatS(P, -78, '-' + d, '#ff7a66'); sfx('hurt'); G.shake = Math.max(G.shake, 3);
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.tgt = P.moveTo = P.npcTgt = P.dash = null; $('#dead').hidden = false; msg('你倒下了……', 'r'); }
}
function revive() {
  const lost = Math.floor(P.gold * .1); P.gold -= lost; P.dead = false; $('#dead').hidden = true; recalc(); P.hp = P.maxHp; P.mp = P.maxMp;
  const m = MAPS[P.home] || MAPS.village; enterMap(MAPS[P.home] ? P.home : 'village', m.start.x, m.start.y); if (lost) msg(`遗失了 ${lost} 文银两`, 'r');
}

/* ================= 战斗工具（武功数据会调用） ================= */
function patkDmg(m, mult) { return P.atk * mult * 100 / (100 + m.def) * rand(.9, 1.1); }
function dmgMon(m, mult, o) {
  if (m.dead) return 0; o = o || {};
  let d = patkDmg(m, mult); const crit = Math.random() < P.crit; if (crit) d *= 1.6; d = Math.max(1, Math.round(d));
  m.hp -= d; m.aggro = true; m.returning = false; m.flash = .12;
  if (o.stun) m.stun = Math.max(m.stun, o.stun * (m.T.boss ? .4 : 1)); if (o.slow) m.slow = Math.max(m.slow, o.slow);
  if (o.knock && !m.T.boss) { const a = Math.atan2(m.y - P.y, m.x - P.x); m.x += Math.cos(a) * o.knock; m.y += Math.sin(a) * o.knock; }
  floatS(m, -hgt(m) - 8, crit ? d + '!' : d, crit ? '#ffd75e' : '#ffffff', crit); spark(m.x, m.y, hgt(m) * .5, o.color || '#fff', 5); sfx('hit');
  if (m.hp <= 0) killMon(m); return d;
}
function monsIn(x, y, r) { return G.mons.filter(m => !m.dead && Math.hypot(m.x - x, m.y - y) < r + m.size); }
function monsCone(x, y, ang, half, range) { return G.mons.filter(m => { if (m.dead) return false; const d = Math.hypot(m.x - x, m.y - y); if (d > range + m.size) return false; if (d < 30) return true; let da = Math.atan2(m.y - y, m.x - x) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) < half; }); }
function nearestMon(r) { let b = null, bd = r; for (const m of G.mons) { if (m.dead) continue; const d = dist(m, P); if (d < bd) { bd = d; b = m; } } return b; }
function fx(kind, o) { const e = Object.assign({ kind, t: 0, dur: .3, x: P.x, y: P.y }, o); if (kind === 'lightning') { e.pts = []; let ox = rand(-40, 40); for (let i = 0; i <= 7; i++) { e.pts.push([ox * (1 - i / 7) + (i > 0 && i < 7 ? rand(-14, 14) : 0), -420 * (1 - i / 7)]); } } G.fx.push(e); return e; }
function shoot(o) { const p = Object.assign({ x: P.x, y: P.y, speed: 560, range: 420, r: 10, mult: 1, color: '#fff', kind: 'orb', hit: new Set(), trav: 0 }, o); p.vx = Math.cos(p.ang) * p.speed; p.vy = Math.sin(p.ang) * p.speed; G.proj.push(p); return p; }
function zone(o) { const z = Object.assign({ x: P.x, y: P.y, t: 0, next: 0, tick: .5, dur: 1 }, o); G.zones.push(z); return z; }
function after(t, fn) { G.timers.push({ t, fn }); }
function shake(v) { G.shake = Math.max(G.shake, v); }
function aimPt(a, max) { const d = Math.min(a.dist, max); return { x: P.x + Math.cos(a.ang) * d, y: P.y + Math.sin(a.ang) * d }; }
function dash(ang, d, o) { P.dash = Object.assign({ ang, left: d, speed: 1100, hit: new Set(), mult: 1, width: 46 }, o); if (o.invul) P.invul = Math.max(P.invul, d / 1100 + .25); P.moveTo = null; }
function floatS(e, dz, str, color, big) { const s = I(e.x, e.y); G.texts.push({ x: s[0] + rand(-8, 8), y: s[1] + dz, str: String(str), color, t: 0, big }); }
function spark(x, y, z, color, n) { const s = I(x, y, z); for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(40, 160); G.parts.push({ x: s[0], y: s[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rand(.2, .45), max: .45, color, size: rand(1.5, 3.2), grav: 300 }); } }
function partW(x, y, z, o) { const s = I(x, y, z); G.parts.push(Object.assign({ x: s[0], y: s[1], vx: 0, vy: 0, life: .5, max: .5, color: '#fff', size: 2, grav: 0 }, o)); }
function msg(html, cls) { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; const L = $('#log'); L.appendChild(d); while (L.children.length > 7) L.firstChild.remove(); setTimeout(() => d.remove(), 9000); }

function getAim(fromBtn) {
  let tx, ty; const m = P.tgt && !P.tgt.dead ? P.tgt : null;
  if (input.type === 'mouse' && !fromBtn) { const w = mouseWorld(); tx = w.x; ty = w.y; }
  else if (m) { tx = m.x; ty = m.y; } else { const n = nearestMon(440); if (n) { tx = n.x; ty = n.y; } else { tx = P.x + P.face * 100; ty = P.y - P.face * 100; } }
  return { x: tx, y: ty, ang: Math.atan2(ty - P.y, tx - P.x), dist: Math.hypot(tx - P.x, ty - P.y) };
}
function faceTo(x, y) { const sd = (x - P.x) - (y - P.y); if (Math.abs(sd) > 2) P.face = sd > 0 ? 1 : -1; P.back = (x - P.x) + (y - P.y) < -8; }
function castSkill(i, fromBtn, quiet) {
  if (!P || P.dead || P.dash || G.dlg) return; const sk = actives()[i]; if (!sk) return; const lv = skLv(sk.id);
  if (!lv) { if (!quiet) toast(`【${sk.name}】需 ${sk.unlock} 级方可领悟`); return; }
  if ((P.cds[sk.id] || 0) > 0) return; if (P.mp < sk.mp) { if (!quiet) toast('内力不足'); return; }
  if (G.map.def.safe) { if (!quiet) toast('城镇之中，不可妄动刀兵'); return; }
  const a = getAim(fromBtn); P.mp -= sk.mp; P.cds[sk.id] = sk.cd; faceTo(a.x, a.y); P.atkAnim = 0; sk.cast(lv, a);
}
function setRsk(i) { const a = actives(); if (!a[i] || !skLv(a[i].id)) { toast('尚未领悟这门武功'); return; } ui.rsk = i; msg(`右键武功：【${a[i].name}】`, 'j'); hud(); }
function cycleRsk(dir) { const a = actives(), n = a.length; for (let k = 1; k <= n; k++) { const i = ((ui.rsk + dir * k) % n + n) % n; if (skLv(a[i].id)) { if (i !== ui.rsk) setRsk(i); return; } } }
const actives = () => SECTS[P.sect].skills.filter(s => !s.passive);
function usePot(type) {
  if (!P || P.dead || P.potCd > 0) return; const i = P.bag.findIndex(b => b.k === 'pot' && POTS[b.id][type]); if (i < 0) { toast(type === 'hp' ? '没有疗伤药了' : '没有回气药了'); return; } useItem(i);
}
function useItem(i) {
  const it = P.bag[i]; if (!it || P.dead) return;
  if (it.k === 'pot') {
    const D = POTS[it.id]; if (P.potCd > 0) return;
    if (D.scroll) { if (G.map.def.safe) { toast('已在城中'); return; } const m = MAPS[P.home]; closeAll(); enterMap(P.home, m.start.x, m.start.y); }
    else { if (D.hp) healP(D.hp); if (D.mp) { P.mp = Math.min(P.maxMp, P.mp + D.mp); floatS(P, -92, '+' + D.mp, '#8ac0ff'); } sfx('heal'); }
    P.potCd = 1; if (--it.n <= 0) { P.bag.splice(i, 1); ui.sel = -1; }
  } else {
    if (it.lv > P.lv) { toast(`需要 ${it.lv} 级`); return; }
    const old = P.eq[it.slot]; P.eq[it.slot] = it; P.bag.splice(i, 1); if (old) P.bag.push(old); ui.sel = -1; recalc(); sfx('coin');
  }
  refreshPanels();
}

/* ================= 怪物 ================= */
function hgt(m) { const s = m.T.s || 1; if (m.T.look === 'human') return s >= 1.4 ? 136 : 68; return ({ human: 68, bat: 46, ghost: 48, boar: 30, wolf: 32, fox: 32 }[m.T.look] || 20) * s; }
function mkMon(t, x, y) { const T = MON[t], st = mstat(T); return { t, T, x, y, hx: x, hy: y, size: T.size, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, aggro: false, returning: false, stun: 0, slow: 0, cd: rand(0, 1), wind: 0, wt: rand(0, 3), wx: x, wy: y, face: 1, walk: rand(0, 6), atkAnim: 1, flash: 0, dead: false, respawn: 0, sp: rand(3, 6), spn: 0, fade: 1 }; }
function killMon(m) {
  m.dead = true; m.respawn = m.T.boss ? 60 : rand(10, 16); if (P.tgt === m) P.tgt = null;
  const st = mstat(m.T); let xp = st.xp; if (P.lv - m.T.lv > 5) xp = Math.round(xp * .3);
  spark(m.x, m.y, hgt(m) * .5, m.T.color, 14); gainXp(xp); floatS(m, -hgt(m) - 26, `修为 +${xp}`, '#d0a850');
  if (Math.random() < .75 || m.T.boss) G.drops.push({ x: m.x + rand(-14, 14), y: m.y + rand(-14, 14), gold: Math.round(st.gold * rand(.7, 1.3)), t: 0 });
  const nG = m.T.boss ? 3 : (Math.random() < .09 ? 1 : 0);
  for (let i = 0; i < nG; i++) G.drops.push({ x: m.x + rand(-34, 34), y: m.y + rand(-34, 34), item: genGear(m.T.lv, rollQ(m.T.boss), i === 0 && m.T.boss ? 'weapon' : null), t: 0 });
  if (Math.random() < .1) G.drops.push({ x: m.x + rand(-24, 24), y: m.y + rand(-24, 24), item: { k: 'pot', id: m.T.lv > 12 ? pick(['hp2', 'mp2']) : pick(['hp1', 'mp1']), n: 1 }, t: 0 });
  const q = QUESTS[P.q.i]; if (q && P.q.state === 'active' && q.kill === m.t && P.q.c < q.n) { P.q.c++; if (P.q.c >= q.n) { msg(`「${q.name}」已办妥，回去复命吧`, 'g'); sfx('lvl'); } }
  if (m.T.boss) { msg(`${m.T.name} 已被击败！`, 'g'); shake(8); }
}
function moveE(e, tx, ty, sp, dt) { const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy); if (d < 1) return true; const st = Math.min(d, sp * dt); e.x += dx / d * st; e.y += dy / d * st; e.walk += dt * 11; e.mv = G.time; const sd = dx - dy; if (Math.abs(sd) > .3 * d) e.face = sd > 0 ? 1 : -1; if (Math.abs(dx + dy) > .25 * d) e.back = dx + dy < 0; return d <= st; }
function pushOut(e, r) { for (const o of G.map.obs) { const dx = e.x - o.x, dy = e.y - o.y, rr = o.r + r; if (Math.abs(dx) < rr && Math.abs(dy) < rr) { const d = Math.hypot(dx, dy); if (d < rr) { if (d < .01) { e.x += rr; } else { e.x = o.x + dx / d * rr; e.y = o.y + dy / d * rr; } } } } const b = G.map.bounds; e.x = clamp(e.x, b[0], b[2]); e.y = clamp(e.y, b[1], b[3]); }
function updMon(m, dt) {
  const T = m.T;
  if (m.dead) { m.respawn -= dt; if (m.respawn <= 0 && dist({ x: m.hx, y: m.hy }, P) > 260) { Object.assign(m, mkMon(m.t, m.hx, m.hy)); m.fade = 0; } return; }
  if (m.fade < 1) m.fade = Math.min(1, m.fade + dt * 2); if (m.flash > 0) m.flash -= dt; if (m.atkAnim < 1) m.atkAnim += dt * 3.5;
  if (m.stun > 0) { m.stun -= dt; return; } let sp = T.spd; if (m.slow > 0) { m.slow -= dt; sp *= .5; }
  const d = dist(m, P);
  if (!m.aggro && !T.passive && !P.dead && d < (T.aggro || 170) && !m.returning) m.aggro = true;
  if (m.aggro) {
    if (P.dead || Math.hypot(m.x - m.hx, m.y - m.hy) > (T.boss ? 700 : 560)) { m.aggro = false; m.returning = true; m.wind = 0; }
    else {
      const range = T.ranged ? 250 : m.size + 30; m.cd -= dt;
      if (m.wind > 0) { m.wind -= dt; if (m.wind <= 0) { if (T.ranged) { const a = Math.atan2(P.y - m.y, P.x - m.x); shoot({ x: m.x, y: m.y, ang: a, speed: 330, range: 460, r: 9, enemy: true, dmg: m.atk, color: T.shot || '#f88', kind: 'orb' }); } else if (dist(m, P) < range + 26) hurtP(m.atk); } }
      else if (d > range) moveE(m, P.x, P.y, sp, dt);
      else if (m.cd <= 0) { m.wind = .35; m.cd = T.cd || 1.5; m.atkAnim = 0; const sd = (P.x - m.x) - (P.y - m.y); m.face = sd > 0 ? 1 : -1; m.back = (P.x - m.x) + (P.y - m.y) < -8; }
      if (T.boss) {
        m.sp -= dt; if (m.sp <= 0) {
          m.sp = 5.5; m.spn++; const tx = P.x, ty = P.y, R = 100;
          fx('tele', { x: tx, y: ty, r: R, dur: 1, ground: true });
          after(1, () => { if (m.dead) return; fx('burst', { x: tx, y: ty, r: R, color: '#ff5a3a', dur: .4 }); shake(7); sfx('thunder'); if (Math.hypot(P.x - tx, P.y - ty) < R + 8) hurtP(m.atk * 1.8); });
          if (T.nova && m.spn % 2 === 0) after(.5, () => { if (m.dead) return; for (let i = 0; i < 14; i++) shoot({ x: m.x, y: m.y, ang: i / 14 * TAU + m.spn, speed: 260, range: 520, r: 10, enemy: true, dmg: m.atk * .9, color: '#ff3a4a', kind: 'orb' }); });
        }
      }
    }
  } else if (m.returning) { if (moveE(m, m.hx, m.hy, sp * 1.6, dt)) m.returning = false; m.hp = Math.min(m.maxHp, m.hp + m.maxHp * .3 * dt); }
  else { m.wt -= dt; if (m.wt <= 0) { m.wt = rand(2, 6); m.wx = m.hx + rand(-90, 90); m.wy = m.hy + rand(-90, 90); } if (Math.hypot(m.wx - m.x, m.wy - m.y) > 4) moveE(m, m.wx, m.wy, sp * .35, dt); }
  pushOut(m, 9);
}

/* ================= 地图构建 ================= */
const ROOFS = [['#586470', '#3c444d', '#727f8c'], ['#804c3a', '#553226', '#9a644e'], ['#4c6e5a', '#33493d', '#648e76'], ['#e6ecf0', '#b4bfc7', '#ffffff'], ['#d8a638', '#a07420', '#f2cc66']];
const DR = { tree: 13, peach: 13, maple: 13, pine: 11, bamboo: 8, rock: 16, stalag: 12, crystal: 10, tent: 36, torch: 5, well: 20, hay: 20, lantern: 5, pagoda: 40, stall: 24, boat: 0 };
function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = clamp(t, 0, 1); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
function getMap(id) { return G.maps[id] || (G.maps[id] = buildMap(id)); }
function buildMap(id) {
  const d = MAPS[id], rnd = rng(d.seed), R = (a, b) => a + rnd() * (b - a), rw = d.roadW || 60;
  const m = { id, def: d, w: d.w, h: d.h, obs: [], decor: [], bounds: d.bounds || [26, 26, d.w - 26, d.h - 26] };
  const okSpot = (x, y, r, gap) => {
    if (x < 44 || y < 44 || x > d.w - 44 || y > d.h - 44) return false; if (d.river && y > d.river - 40 - r) return false;
    for (const rd of d.roads) for (let i = 0; i < rd.length - 1; i++) if (segDist(x, y, rd[i], rd[i + 1]) < rw / 2 + 6 + r) return false;
    for (const p of d.portals) if (Math.hypot(x - p.x, y - p.y) < 120 + r) return false;
    for (const n of d.npcs || []) if (Math.hypot(x - n.x, y - n.y) < 70 + r) return false;
    if (d.boss && Math.hypot(x - d.boss.x, y - d.boss.y) < 190) return false;
    if (d.start && Math.hypot(x - d.start.x, y - d.start.y) < 90 + r) return false;
    for (const o of m.obs) if (Math.hypot(x - o.x, y - o.y) < r + o.r + (gap === undefined ? 30 : gap)) return false; return true;
  };
  const add = (type, x, y, o) => { const dd = Object.assign({ type, x, y, s: R(.85, 1.2), v: rnd() * 1000 | 0 }, o); const s = I(x, y); dd.sx = s[0]; dd.sy = s[1]; dd.key = x + y; m.decor.push(dd); return dd; };
  const addHouse = (x, y, c, o) => { const hw = (o && o.hw) || 70; add('house', x, y, Object.assign({ c, s: 1, two: rnd() < (d.city ? .3 : 0), snow: d.snow, city: d.city }, o)); for (let ox = -(hw - 30); ox <= hw - 30 + 1; ox += (hw - 30)) m.obs.push({ x: x + ox, y, r: 46 }); };

  /* ---- 地面（世界坐标烘焙，渲染时整体做等距变换） ---- */
  const gc = document.createElement('canvas'); gc.width = d.w; gc.height = d.h; const c = gc.getContext('2d');
  c.fillStyle = d.ground[0]; c.fillRect(0, 0, d.w, d.h);
  if (d.theme === 'city') { c.strokeStyle = 'rgba(0,0,0,.10)'; c.lineWidth = 1; for (let y = 0; y < d.h; y += 40) for (let x = (y / 40 % 2) * 30; x < d.w; x += 60) c.strokeRect(x, y, 60, 40); }
  for (let i = 0, n = d.w * d.h / 7000; i < n; i++) { c.globalAlpha = R(.12, .34); c.fillStyle = d.ground[1 + (rnd() * 3 | 0)]; c.beginPath(); c.ellipse(R(0, d.w), R(0, d.h), R(30, 130), R(20, 90), R(0, 3), 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  for (const wtr of d.water) { if (!wtr.rx) continue; const gr = c.createRadialGradient(wtr.x, wtr.y, 10, wtr.x, wtr.y, wtr.rx); const cave = d.theme === 'cave'; gr.addColorStop(0, cave ? '#3a6a8a' : '#5aa6c8'); gr.addColorStop(1, cave ? '#1c3a54' : '#3a7ea6'); c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(wtr.x, wtr.y, wtr.rx + 10, wtr.ry + 10, 0, 0, TAU); c.fill(); c.fillStyle = gr; c.beginPath(); c.ellipse(wtr.x, wtr.y, wtr.rx, wtr.ry, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(wtr.x + R(-wtr.rx * .5, wtr.rx * .5), wtr.y + R(-wtr.ry * .5, wtr.ry * .5), R(12, 30), R(4, 8), 0, 0, Math.PI); c.stroke(); } for (let ox = -(wtr.rx - wtr.ry); ox <= wtr.rx - wtr.ry + 1; ox += wtr.ry * .8) m.obs.push({ x: wtr.x + ox, y: wtr.y, r: wtr.ry * .9 }); }
  if (d.river) { const gr = c.createLinearGradient(0, d.river, 0, d.h); gr.addColorStop(0, '#4f93b4'); gr.addColorStop(1, '#2f6a8c'); c.fillStyle = '#6a6254'; c.fillRect(0, d.river - 12, d.w, 12); c.fillStyle = gr; c.fillRect(0, d.river, d.w, d.h - d.river); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; for (let i = 0; i < 90; i++) { const x = R(0, d.w), y = R(d.river + 10, d.h - 6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + R(20, 60), y); c.stroke(); } }
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const pass of [[rw + 10, 'rgba(0,0,0,.16)'], [rw, d.road]]) for (const rd of d.roads) { c.strokeStyle = pass[1]; c.lineWidth = pass[0]; c.beginPath(); rd.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
  if (d.river) { c.fillStyle = '#7a5a3a'; c.fillRect(955, d.river - 30, 90, 80); c.strokeStyle = '#5a4028'; c.lineWidth = 2; for (let y = d.river - 26; y < d.river + 50; y += 10) { c.beginPath(); c.moveTo(955, y); c.lineTo(1045, y); c.stroke(); } }
  for (let i = 0, n = d.w * d.h / 2600; i < n; i++) {
    const x = R(0, d.w), y = R(0, d.h);
    if (d.theme === 'grass') { if (rnd() < .82) { c.strokeStyle = rnd() < .5 ? 'rgba(40,80,40,.5)' : 'rgba(150,190,110,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 5, y - 7); c.moveTo(x, y); c.lineTo(x, y - 9); c.moveTo(x + 3, y); c.lineTo(x + 6, y - 6); c.stroke(); } else { c.fillStyle = pick(['#fff3c0', '#ffd0e0', '#e8e0ff']); c.beginPath(); c.arc(x, y, 2.2, 0, TAU); c.fill(); } }
    else if (d.theme !== 'city' || rnd() < .15) { c.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.10)'; c.beginPath(); c.ellipse(x, y, R(2, 6), R(1.5, 4), 0, 0, TAU); c.fill(); }
  }
  if (!d.city) { const e = 90; for (const [x0, y0, x1, y1, gx, gy] of [[0, 0, d.w, e, 0, 1], [0, d.h - e, d.w, d.h, 0, -1], [0, 0, e, d.h, 1, 0], [d.w - e, 0, d.w, d.h, -1, 0]]) { const gr = c.createLinearGradient(gx > 0 ? 0 : gx < 0 ? d.w : 0, gy > 0 ? 0 : gy < 0 ? d.h : 0, gx > 0 ? e : gx < 0 ? d.w - e : 0, gy > 0 ? e : gy < 0 ? d.h - e : 0); gr.addColorStop(0, 'rgba(10,12,10,.75)'); gr.addColorStop(1, 'rgba(10,12,10,0)'); c.fillStyle = gr; c.fillRect(x0, y0, x1 - x0, y1 - y0); } }
  groundPolish(c, d, rnd);
  m.ground = gc;

  /* ---- 建筑与摆设 ---- */
  for (const f of d.fixed || []) {
    if (f.type === 'palace') { add('house', f.x, f.y, { c: 4, s: 1, hw: 190, hd: 80, H: 80, R: 58, wall: '#a8322a', palace: true }); for (let ox = -150; ox <= 150; ox += 75) m.obs.push({ x: f.x + ox, y: f.y, r: 82 }); }
    else { add(f.type, f.x, f.y, { s: 1, c: f.c || 0 }); if (DR[f.type]) m.obs.push({ x: f.x, y: f.y, r: DR[f.type] }); }
  }
  for (const h of d.houses || []) addHouse(h.x, h.y, h.c);
  if (d.stalls) for (const rd of d.roads) for (let i = 0; i < rd.length - 1; i++) { const a = rd[i], b = rd[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; for (let t = 130; t < L - 100; t += 150) for (const sd of [-1, 1]) { if (rnd() < .5) continue; const off = rw / 2 + 34, x = a[0] + (b[0] - a[0]) * t / L + nx * off * sd, y = a[1] + (b[1] - a[1]) * t / L + ny * off * sd; if (okSpot(x, y, 24)) { add(rnd() < .75 ? 'stall' : 'lantern', x, y, { s: 1, c: rnd() * 5 | 0 }); m.obs.push({ x, y, r: 22 }); } } }
  for (const [bi, b] of (d.blocks || []).entries()) for (let y = b[1] + 120; y <= b[1] + b[3]; y += 150) for (let x = b[0] + 100; x <= b[0] + b[2] - 90; x += 190) { const hx = x + R(-8, 8), hy = y + R(-6, 6); if (okSpot(hx - 40, hy, 46, -8) && okSpot(hx, hy, 46, -8) && okSpot(hx + 40, hy, 46, -8)) addHouse(hx, hy, rnd() < .7 ? d.roofs[bi % d.roofs.length] : d.roofs[rnd() * d.roofs.length | 0]); }
  for (const [type, n] of d.decor) { let placed = 0, tries = 0; while (placed < n && tries++ < n * 30) { const x = R(50, d.w - 50), y = R(50, d.h - 50), s = R(.85, 1.25), r = DR[type] * (type === 'rock' ? s : 1); if (!okSpot(x, y, r)) continue; add(type, x, y, { s, cave: d.theme === 'cave', snow: d.snow }); m.obs.push({ x, y, r }); placed++; } }
  m.decor.sort((a, b) => a.key - b.key);

  /* ---- 小地图（同样做等距变换，方向与画面一致） ---- */
  const mc = document.createElement('canvas'); mc.width = 170; mc.height = 114; const mx = mc.getContext('2d');
  const s = Math.min(170 / ((d.w + d.h) * K), 114 / ((d.w + d.h) * K * .5)); m.ms = s; m.me = d.h * K * s + (170 - (d.w + d.h) * K * s) / 2; m.mf = (114 - (d.w + d.h) * K * .5 * s) / 2;
  mx.fillStyle = '#0c0a09'; mx.fillRect(0, 0, 170, 114); mx.setTransform(K * s, K * .5 * s, -K * s, K * .5 * s, m.me, m.mf); mx.drawImage(gc, 0, 0);
  for (const dd of m.decor) if (dd.type === 'house') { const hw = dd.hw || 70, hd = dd.hd || 45; mx.fillStyle = ROOFS[dd.c][1]; mx.fillRect(dd.x - hw, dd.y - hd, hw * 2, hd * 2); }
  m.mini = mc; return m;
}

function enterMap(id, x, y) {
  const m = getMap(id), d = m.def; G.map = m; P.map = id; P.x = x; P.y = y; P.tgt = P.npcTgt = P.moveTo = P.dash = null; input.drag = false;
  G.mons = []; G.proj = []; G.zones = []; G.fx = []; G.drops = []; G.timers = []; G.parts = []; G.texts = [];
  for (const s of d.spawns) for (let i = 0; i < s.n; i++) { const mo = mkMon(s.t, s.a[0] + Math.random() * s.a[2], s.a[1] + Math.random() * s.a[3]); pushOut(mo, 10); mo.hx = mo.x; mo.hy = mo.y; G.mons.push(mo); }
  if (d.boss) G.mons.push(mkMon(d.boss.t, d.boss.x, d.boss.y));
  const S = SECTS[P.sect];
  G.npcs = (d.npcs || []).map(n => { const o = Object.assign({ face: 1, walk: 0 }, n); if (n.envoy) Object.assign(o, { name: S.envoy, robe: S.robe, trim: S.trim, hair: S.hair, bald: S.bald, weapon: S.weapon }); if (n.master) Object.assign(o, { name: MASTERS[P.sect], robe: S.robe, trim: '#d0a850', hair: '#e0e0e0', weapon: S.weapon, s: 1.12 }); return o; });
  for (let i = 0; i < (d.crowd || 0); i++) { const rd = pick(d.roads), k = Math.random() * (rd.length - 1) | 0, t = Math.random(), x0 = rd[k][0] + (rd[k + 1][0] - rd[k][0]) * t, y0 = rd[k][1] + (rd[k + 1][1] - rd[k][1]) * t; const n = { crowd: true, name: '', x: clamp(x0 + rand(-30, 30), m.bounds[0], m.bounds[2]), y: clamp(y0 + rand(-30, 30), m.bounds[1], m.bounds[3]), robe: pick(['#7a6a55', '#5a6a7a', '#8a5a4a', '#5f7a5a', '#8a7a9a', '#b0a080', '#4a5568']), trim: '#2a2019', hair: pick(['#1d1a18', '#3a2a22', '#888']), weapon: 'none', face: 1, walk: 0, wt: rand(0, 4), bub: 0, s: rand(.9, 1.02) }; n.hx = n.wx = n.x; n.hy = n.wy = n.y; G.npcs.push(n); }
  if (d.safe) { P.home = id; if (!P.seen.includes(id)) { P.seen.push(id); if (d.city) msg(`初到 <b>${d.name}</b>。驿站车夫可送你往返去过的城镇`, 'j'); } }
  G.amb = []; for (let i = 0; i < 44; i++) G.amb.push({ x: Math.random(), y: Math.random(), v: rand(.6, 1.4), ph: rand(0, 6), s: rand(.7, 1.3) * 1.9 });
  $('#mapname').innerHTML = esc(d.name) + (d.lv ? `<small>${d.lv} 级</small>` : d.city ? '<small>城</small>' : '');
  const b = $('#banner'); b.textContent = d.name; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  const s = I(P.x, P.y); G.cam.x = s[0] - W / Z / 2; G.cam.y = s[1] - 20 - H / Z / 2; save();
}

/* ================= 更新 ================= */
function mouseWorld() { return inv(input.mx / Z + G.cam.x, input.my / Z + G.cam.y); }
function updPlayer(dt) {
  if (P.atkAnim < 1) P.atkAnim += dt * 4; P.atkCd -= dt; P.potCd -= dt; P.invul -= dt; P.lastHurt += dt;
  for (const k in P.cds) if (P.cds[k] > 0) P.cds[k] -= dt; for (const k in P.buffs) if ((P.buffs[k].t -= dt) <= 0) delete P.buffs[k];
  if (P.dead) return;
  P.mp = Math.min(P.maxMp, P.mp + (1.5 + P.maxMp * .015 + .4 * skLv('ta4')) * dt);
  P.hp = Math.min(P.maxHp, P.hp + P.maxHp * ((P.lastHurt > 5 ? .025 : .003) + .003 * skLv('mk4')) * dt);
  if (P.dash) {
    const D = P.dash, st = Math.min(D.left, D.speed * dt); P.x += Math.cos(D.ang) * st; P.y += Math.sin(D.ang) * st; D.left -= st;
    partW(P.x, P.y, 24, { color: D.color || '#fff', size: 5, life: .25, max: .25 });
    monsIn(P.x, P.y, D.width).forEach(m => { if (!D.hit.has(m)) { D.hit.add(m); dmgMon(m, D.mult); } });
    pushOut(P, 12); if (D.left <= 0) { P.dash = null; if (D.onEnd) D.onEnd(); } return;
  }
  const k = input.keys; let dx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), dy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  if (dx || dy) { const w = inv(dx, dy * .5), l = Math.hypot(w.x, w.y); P.tgt = P.npcTgt = P.moveTo = null; input.drag = false; moveE(P, P.x + w.x / l * 50, P.y + w.y / l * 50, P.spd, dt); }
  else if (P.tgt) {
    const m = P.tgt; if (m.dead) P.tgt = null; else {
      const S = SECTS[P.sect], d = dist(m, P);
      if (d > S.range + m.size) moveE(P, m.x, m.y, P.spd, dt);
      else { faceTo(m.x, m.y); if (P.atkCd <= 0) { P.atkCd = .8 / P.aspd; P.atkAnim = 0; if (S.ranged) shoot({ ang: Math.atan2(m.y - P.y, m.x - P.x), speed: 720, range: d + 120, r: 10, mult: 1, kind: S.shotKind, color: S.shotColor, tgt: m }); else { dmgMon(m, 1); } sfx('swing'); } }
    }
  }
  else if (P.npcTgt) { const n = P.npcTgt; if (dist(n, P) > 62) moveE(P, n.x, n.y, P.spd, dt); else { faceTo(n.x, n.y); P.npcTgt = null; talk(n); } }
  else { if (input.down && input.drag) { const w = mouseWorld(); P.moveTo = { x: w.x, y: w.y }; } if (P.moveTo) { if (moveE(P, P.moveTo.x, P.moveTo.y, P.spd, dt) || dist(P, P.moveTo) < 5) P.moveTo = null; } }
  const ox = P.x, oy = P.y; pushOut(P, 12);
  if (P.moveTo && !input.down && Math.hypot(P.x - ox, P.y - oy) > .5) { P.stuck = (P.stuck || 0) + dt; if (P.stuck > 1.2) { P.moveTo = null; P.stuck = 0; } } else P.stuck = 0;
  for (const p of G.map.def.portals) if (Math.hypot(P.x - p.x, P.y - p.y) < 34) { closeAll(); enterMap(p.to, p.tx, p.ty); return; }
  for (let i = G.drops.length - 1; i >= 0; i--) {
    const d = G.drops[i]; d.t += dt; if (d.t > 90) { G.drops.splice(i, 1); continue; } if (d.t < .3 || dist(d, P) > 40) continue;
    if (d.gold) { P.gold += d.gold; floatS(P, -88, `+${d.gold} 文`, '#ffd75e'); sfx('coin'); G.drops.splice(i, 1); }
    else if (addItem(d.item)) { msg(`获得 <span style="color:${itemColor(d.item)}">${esc(itemName(d.item))}</span>`); sfx('coin'); G.drops.splice(i, 1); if (ui.R) renderBag(); }
    else if (G.time - ui.fullT > 3) { ui.fullT = G.time; toast('背包已满'); }
  }
}
function updProj(dt) {
  for (let i = G.proj.length - 1; i >= 0; i--) {
    const p = G.proj[i]; let dead = false;
    if (p.tgt && !p.tgt.dead) { const a = Math.atan2(p.tgt.y - p.y, p.tgt.x - p.x); p.vx = Math.cos(a) * p.speed; p.vy = Math.sin(a) * p.speed; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.trav += p.speed * dt;
    if (p.enemy) { if (!P.dead && Math.hypot(P.x - p.x, P.y - p.y) < p.r + 13) { hurtP(p.dmg); dead = true; } }
    else for (const m of G.mons) {
      if (m.dead || p.hit.has(m) || Math.hypot(m.x - p.x, m.y - p.y) > p.r + m.size) continue; p.hit.add(m);
      if (p.splash) { fx('burst', { x: p.x, y: p.y, r: p.splash, color: p.color, dur: .25 }); monsIn(p.x, p.y, p.splash).forEach(n => dmgMon(n, p.mult, Object.assign({ color: p.color }, p.opts))); } else dmgMon(m, p.mult, Object.assign({ color: p.color }, p.opts));
      if (!p.pierce) { dead = true; break; }
    }
    if (p.trav > p.range) dead = true;
    if (dead) { if (p.onEnd) p.onEnd(p); G.proj.splice(i, 1); }
  }
}
function update(dt) {
  G.time += dt; if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
  for (let i = G.timers.length - 1; i >= 0; i--) { const t = G.timers[i]; if ((t.t -= dt) <= 0) { G.timers.splice(i, 1); t.fn(); } }
  if (input.rdown && !P.dead) castSkill(ui.rsk, false, true);
  updPlayer(dt);
  for (const m of G.mons) updMon(m, dt);
  for (let i = 0; i < G.mons.length; i++) { const a = G.mons[i]; if (a.dead) continue; for (let j = i + 1; j < G.mons.length; j++) { const b = G.mons[j]; if (b.dead) continue; const dx = b.x - a.x, dy = b.y - a.y, rr = a.size + b.size; if (Math.abs(dx) < rr && Math.abs(dy) < rr) { const d = Math.hypot(dx, dy) || 1; if (d < rr) { const p = (rr - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } } } }
  for (const n of G.npcs) if (n.crowd) { n.wt -= dt; if (n.bub > 0) n.bub -= dt; if (n.wt <= 0) { n.wt = rand(3, 9); n.wx = n.hx + rand(-170, 170); n.wy = n.hy + rand(-170, 170); if (Math.random() < .16 && dist(n, P) < 420) { n.bub = 3.5; n.say1 = pick(G.map.def.chat); } } if (Math.hypot(n.wx - n.x, n.wy - n.y) > 5) { const ox = n.x, oy = n.y; moveE(n, n.wx, n.wy, 46, dt); pushOut(n, 10); if (Math.hypot(n.x - ox, n.y - oy) < 10 * dt) { n.wx = n.x; n.wy = n.y; } } }
  updProj(dt);
  for (let i = G.zones.length - 1; i >= 0; i--) { const z = G.zones[i]; if (z.follow) { z.x = P.x; z.y = P.y; } z.t += dt; z.next -= dt; if (z.next <= 0) { z.next += z.tick; z.fn(z); } zoneParts(z, dt); if (z.t >= z.dur || P.dead) G.zones.splice(i, 1); }
  for (let i = G.fx.length - 1; i >= 0; i--) { const e = G.fx[i]; if ((e.t += dt) >= e.dur) G.fx.splice(i, 1); }
  for (let i = G.parts.length - 1; i >= 0; i--) { const p = G.parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; if ((p.life -= dt) <= 0) G.parts.splice(i, 1); }
  for (let i = G.texts.length - 1; i >= 0; i--) { const t = G.texts[i]; t.y -= 34 * dt; if ((t.t += dt) > 1.1) G.texts.splice(i, 1); }
  const s = I(P.x, P.y), tx = s[0] - W / Z / 2, ty = s[1] - 20 - H / Z / 2, f = Math.min(1, dt * 9); G.cam.x += (tx - G.cam.x) * f; G.cam.y += (ty - G.cam.y) * f;
  if ((ui.saveT += dt) > 20) { ui.saveT = 0; save(); }
}
function zoneParts(z, dt) {
  const n = dt * 60, rp = () => { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r; return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r]; };
  if (z.kind === 'fire') for (let i = 0; i < n; i++) { const p = rp(); partW(p[0], p[1], 0, { vy: -rand(40, 110), color: pick(['#ff8a3a', '#ffc04a', '#ff5a2a']), size: rand(3, 7), life: .5, max: .5 }); }
  else if (z.kind === 'poison') { if (Math.random() < n * .5) { const p = rp(); partW(p[0], p[1], rand(0, 20), { vy: -rand(8, 26), color: '#8fdc6a', size: rand(4, 9), life: .9, max: .9 }); } }
  else if (z.kind === 'swordrain') for (let i = 0; i < n * .7; i++) { const p = rp(); partW(p[0], p[1], 260, { vy: 900, color: '#dff4ff', size: 2.4, life: .29, max: .29, streak: 26 }); }
  else if (z.kind === 'petalstorm') for (let i = 0; i < n * .8; i++) { const a = rand(0, TAU), r = rand(.4, 1) * z.r, t = a + 1.5; partW(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, rand(8, 50), { vx: (Math.cos(t) - Math.sin(t)) * K * 150, vy: (Math.cos(t) + Math.sin(t)) * K * 75, color: pick(['#ff9ecb', '#ffd0e4', '#ff6fae']), size: rand(2.5, 4.5), life: .5, max: .5 }); }
}

/* ================= 绘制：基础 ================= */
function ell(x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function cir(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function quad(p, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fill(); }
function box(x0, y0, x1, y1, z0, z1, col) { quad([I(x0, y1, z0), I(x1, y1, z0), I(x1, y1, z1), I(x0, y1, z1)], shade(col, .82)); quad([I(x1, y1, z0), I(x1, y0, z0), I(x1, y0, z1), I(x1, y1, z1)], shade(col, .6)); quad([I(x0, y0, z1), I(x1, y0, z1), I(x1, y1, z1), I(x0, y1, z1)], col); }
function label(x, y, str, color, size) { if (LQ) { LQ.push([x, y, str, color, size || 12, g.globalAlpha]); return; } g.font = `${size || 12}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(str, x, y); g.fillStyle = color; g.fillText(str, x, y); }
let sT = [1, 0, 0, 1, 0, 0];
function setS() { g.setTransform(sT[0], 0, 0, sT[3], sT[4], sT[5]); }                                   // 屏幕空间
function setG() { const s = sT[0]; g.setTransform(K * s, K * .5 * s, -K * s, K * .5 * s, sT[4], sT[5]); } // 地面空间（世界坐标直接画）

function drawMonVec(m, x, y) {
  const T = m.T, o = { color: T.color, s: T.s || 1, face: m.face, walk: m.walk, atk: m.atkAnim < 1 ? m.atkAnim : -1, red: m.aggro }, t = G.time;
  switch (T.look) {
    case 'human': drawHuman(x, y, { robe: T.color, trim: T.trim || '#222', weapon: T.weapon, face: m.face, back: m.back, band: T.weapon === 'saber' && !T.boss, walk: m.walk, atk: o.atk, s: o.s, skin: T.skin, hair: T.hair, bald: T.bald }); break;
    case 'snake': { g.fillStyle = 'rgba(0,0,0,.24)'; ell(x, y, 15, 5); g.strokeStyle = T.color; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 10; i++) { const px = x + (i - 5) * 3.2 * m.face, py = y - 4 + Math.sin(i * .9 + m.walk + t * 3) * 3 - (i > 7 ? (i - 7) * 4 : 0); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.fillStyle = '#e04a3a'; cir(x + 17 * m.face, y - 16 + Math.sin(9 + m.walk + t * 3) * 3, 1.3); break; }
    case 'bird': { g.save(); g.translate(x, y); g.fillStyle = 'rgba(0,0,0,.24)'; ell(0, 0, 10, 4); g.scale(m.face, 1); g.strokeStyle = '#c08a3a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-2, -6); g.lineTo(-2, 0); g.moveTo(3, -6); g.lineTo(3, 0); g.stroke(); g.fillStyle = shade(T.color, .7); g.beginPath(); g.moveTo(-6, -10); g.lineTo(-18, -18); g.lineTo(-15, -8); g.closePath(); g.fill(); g.fillStyle = T.color; ell(0, -11, 9, 6.5); cir(8, -18, 4.2); g.fillStyle = '#d0392b'; cir(8.5, -22.5, 2); g.fillStyle = '#e0b040'; g.beginPath(); g.moveTo(12, -18); g.lineTo(16, -17); g.lineTo(12, -16); g.closePath(); g.fill(); g.restore(); break; }
    case 'bat': { const fl = Math.sin(t * 16 + m.walk) * 9, by = y - 30 + Math.sin(t * 4 + m.walk) * 4; g.fillStyle = 'rgba(0,0,0,.2)'; ell(x, y, 9, 3.5); g.fillStyle = T.color; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(x, by); g.lineTo(x + sd * 18, by - 6 + fl); g.lineTo(x + sd * 13, by + 5 + fl * .3); g.lineTo(x + sd * 7, by + 2); g.closePath(); g.fill(); } ell(x, by, 5.5, 6.5); g.fillStyle = '#ff4a3a'; cir(x - 2, by - 2, 1); cir(x + 2, by - 2, 1); break; }
    case 'ghost': { const by = y - 26 + Math.sin(t * 3 + m.walk) * 4; g.fillStyle = 'rgba(0,0,0,.16)'; ell(x, y, 10, 4); g.globalAlpha *= .78; g.fillStyle = T.color; g.beginPath(); g.arc(x, by - 8, 11, Math.PI, 0); g.lineTo(x + 11, by + 12); for (let i = 3; i >= -3; i--) g.lineTo(x + i * 3.6, by + 12 + (i % 2 ? 6 : 0) + Math.sin(t * 6 + i) * 2); g.closePath(); g.fill(); g.fillStyle = '#103040'; cir(x - 4 + m.face * 2, by - 8, 2); cir(x + 4 + m.face * 2, by - 8, 2); break; }
    default: drawBeast(x, y, o, T.look);
  }
}
function drawMon(m) {
  const T = m.T, s = I(m.x, m.y), x = s[0], y = s[1], h = hgt(m);
  g.globalAlpha = m.fade;
  if (T.boss) { setG(); g.strokeStyle = 'rgba(255,80,60,.55)'; g.lineWidth = 4; g.beginPath(); g.arc(m.x, m.y, 44 + Math.sin(G.time * 4) * 4, 0, TAU); g.stroke(); setS(); }
  if (G.hover === m || P.tgt === m) { setG(); g.strokeStyle = P.tgt === m ? 'rgba(255,90,70,.9)' : 'rgba(255,255,255,.6)'; g.lineWidth = 2.5; g.beginPath(); g.arc(m.x, m.y, m.size + 9, 0, TAU); g.stroke(); setS(); }
  drawMonBody(m, x, y);
  if (m.flash > 0) { g.globalAlpha = .5; g.fillStyle = '#fff'; ell(x, y - h * .5, m.size * (T.s || 1) + 2, h * .5); }
  g.globalAlpha = 1;
  if (m.stun > 0) label(x, y - h - 16, '晕', '#ffe08a', 13);
  const show = m.hp < m.maxHp || G.hover === m || P.tgt === m || T.boss;
  if (show) { const bw = T.boss ? 90 : 36, by = y - h - 9; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 6); g.fillStyle = T.boss ? '#e0503a' : '#c8402e'; g.fillRect(x - bw / 2, by, bw * clamp(m.hp / m.maxHp, 0, 1), 4); label(x, by - 5, `${T.name} ${T.lv}级`, T.boss ? '#ffb84a' : T.lv > P.lv + 3 ? '#ff8a78' : '#eadfc6', T.boss ? 14 : 11); }
}
function drawNpc(n) {
  const s = I(n.x, n.y), x = s[0], y = s[1], sc = n.s || 1; drawHuman(x, y, { robe: n.robe, trim: n.trim, hair: n.hair, bald: n.bald, weapon: n.weapon, face: n.face, back: n.crowd && n.back, walk: n.walk, moving: G.time - (n.mv || -9) < .12, atk: -1, s: 1 });
  if (n.crowd) { if (n.bub > 0 && LQ) LQ.push([x, y - 84, n.say1, 'bubble', 12, Math.min(1, n.bub)]); return; }
  label(x, y - 76 * sc, n.name, G.hover === n ? '#fff' : '#bfe6c8', 12);
  const q = QUESTS[P.q.i]; if (!q) return; let mk = null, col = '#ffd75e';
  if (P.q.state === 'none' && q.npc === n.id) mk = '!'; else if (P.q.state === 'active' && (q.to || q.npc) === n.id) { mk = '?'; if (q.kill && P.q.c < q.n) col = '#9a9a9a'; }
  if (mk) label(x, y - 94 * sc + Math.sin(G.time * 4) * 3, mk, col, 26);
}

/* ================= 绘制：景物 ================= */
function drawHouse(d) {
  const x = d.x, y = d.y, hw = d.hw || 70, hd = d.hd || 45, H = (d.H || 50) + (d.two ? 38 : 0), R = d.R || 34, o = d.palace ? 18 : 10, pal = ROOFS[d.c], wl = d.wall || (d.c === 1 ? '#e2d4b4' : '#e8e0cc'), wr = shade(wl.startsWith('#') ? wl : '#e8e0cc', .72);
  quad([I(x - hw - 4, y - hd - 4), I(x + hw + 22, y - hd - 4), I(x + hw + 22, y + hd + 22), I(x - hw - 4, y + hd + 22)], 'rgba(0,0,0,.22)');
  if (d.palace) box(x - hw - 26, y - hd - 22, x + hw + 26, y + hd + 26, 0, 9, '#cfc8b4');
  const z0 = d.palace ? 9 : 0;
  quad([I(x - hw, y + hd, z0), I(x + hw, y + hd, z0), I(x + hw, y + hd, H), I(x - hw, y + hd, H)], wl);
  quad([I(x + hw, y + hd, z0), I(x + hw, y - hd, z0), I(x + hw, y - hd, H), I(x + hw, y, H + R), I(x + hw, y + hd, H)], wr);
  const W = (x0, x1, za, zb, col) => quad([I(x0, y + hd, za), I(x1, y + hd, za), I(x1, y + hd, zb), I(x0, y + hd, zb)], col);
  const tim = d.palace ? '#6a1a16' : '#6a4a34';
  W(x - hw, x + hw, z0, z0 + 5, d.palace ? '#8a8474' : '#8a7a66');
  if (d.palace) { for (let cx = -hw; cx <= hw; cx += 38) W(x + cx - 4, x + cx + 4, z0, H, '#7a1814'); W(x - 20, x + 20, z0, 56, '#3a1410'); W(x - 1, x + 1, z0, 56, '#d0a850'); W(x - hw, x + hw, H - 12, H - 6, '#2a5a7a'); }
  else {
    W(x - 11, x + 11, 0, 34, '#5a3a26'); W(x - 1, x + 1, 0, 34, '#3a2418');
    for (const wx of [-42, 42]) { W(x + wx - 10, x + wx + 10, 18, 36, '#3a2e24'); W(x + wx - 1, x + wx + 1, 18, 36, tim); }
    if (d.two) { W(x - hw, x + hw, 50, 55, tim); for (const wx of [-42, 0, 42]) W(x + wx - 10, x + wx + 10, 64, 80, '#3a2e24'); quad([I(x - hw - 6, y + hd + 12, 44), I(x + hw + 6, y + hd + 12, 44), I(x + hw + 6, y + hd, 54), I(x - hw - 6, y + hd, 54)], pal[0]); }
    W(x - hw, x - hw + 4, 0, H, tim); W(x + hw - 4, x + hw, 0, H, tim);
  }
  quad([I(x - hw - o, y + hd + o, H - 7), I(x + hw + o, y + hd + o, H - 7), I(x + hw + o, y, H + R), I(x - hw - o, y, H + R)], pal[0]);
  g.strokeStyle = pal[1]; g.lineWidth = 1.2; g.beginPath(); for (let tx = -hw - o + 12; tx < hw + o; tx += 12) { const a = I(x + tx, y + hd + o, H - 7), b = I(x + tx, y, H + R); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
  quad([I(x + hw + o, y + hd + o, H - 7), I(x + hw + o, y, H + R), I(x + hw + o, y, H + R - 6), I(x + hw + o, y + hd + o, H - 12)], pal[1]);
  const r1 = I(x - hw - o, y, H + R), r2 = I(x + hw + o, y, H + R); g.strokeStyle = pal[2]; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(r1[0], r1[1]); g.lineTo(r2[0], r2[1]); g.stroke();
  if (d.snow) quad([I(x - hw - o, y + hd * .45, H + R * .5), I(x + hw + o, y + hd * .45, H + R * .5), I(x + hw + o, y, H + R), I(x - hw - o, y, H + R)], 'rgba(255,255,255,.55)');
  if (d.palace) { const p = I(x, y + hd + o, H + 4); g.fillStyle = '#1a2a4a'; g.fillRect(p[0] - 30, p[1] - 4, 60, 18); label(p[0], p[1] + 10, '凌云殿', '#f2cc66', 13); }
}
function drawDecor(d) {
  if (drawDecorArt(d)) return;
  const x = d.sx, y = d.sy, s = d.s, t = G.time;
  switch (d.type) {
    case 'house': drawHouse(d); break; /* 实际由 art.js 的精灵接管 */
    case 'tree': case 'peach': case 'maple': {
      const cs = { tree: ['#2f6b3a', '#3d8048', '#55a05e'], peach: ['#e58fb0', '#f2a9c4', '#fbd0df'], maple: ['#b5452a', '#d0622f', '#eb9440'] }[d.type];
      g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y, 22 * s, 9 * s); g.fillStyle = '#5a4030'; g.fillRect(x - 4 * s, y - 36 * s, 8 * s, 36 * s);
      g.fillStyle = cs[0]; cir(x - 13 * s, y - 44 * s, 18 * s); g.fillStyle = cs[1]; cir(x + 13 * s, y - 46 * s, 17 * s); cir(x, y - 62 * s, 20 * s); g.fillStyle = cs[2]; cir(x - 4 * s, y - 56 * s, 12 * s); break; }
    case 'pine': { g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y, 18 * s, 7 * s); g.fillStyle = '#4a3426'; g.fillRect(x - 3 * s, y - 20 * s, 6 * s, 20 * s); const cs = ['#24523a', '#2d6347', '#377554']; for (let i = 0; i < 3; i++) { g.fillStyle = cs[i]; g.beginPath(); g.moveTo(x - (22 - i * 5) * s, y - (14 + i * 20) * s); g.lineTo(x + (22 - i * 5) * s, y - (14 + i * 20) * s); g.lineTo(x, y - (46 + i * 20) * s); g.closePath(); g.fill(); if (d.snow) { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(x - (9 - i * 2) * s, y - (33 + i * 20) * s); g.lineTo(x + (9 - i * 2) * s, y - (33 + i * 20) * s); g.lineTo(x, y - (46 + i * 20) * s); g.closePath(); g.fill(); } } break; }
    case 'bamboo': { g.fillStyle = 'rgba(0,0,0,.2)'; ell(x, y, 12, 5); g.lineCap = 'butt'; for (let i = 0; i < 3; i++) { const ox = (i - 1) * 7, ln = ((d.v >> i) % 7 - 3) * 2 + Math.sin(t + d.v + i) * 1.5, hh = (80 + (d.v >> (i + 2)) % 30) * s; g.strokeStyle = i === 1 ? '#7fbc5c' : '#62a04a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + ln, y - hh); g.stroke(); g.strokeStyle = '#3f7434'; g.lineWidth = 1.2; for (let k = 1; k < 5; k++) { const yy = y - hh * k / 5, xx = x + ox + ln * k / 5; g.beginPath(); g.moveTo(xx - 3, yy); g.lineTo(xx + 3, yy); g.stroke(); } g.fillStyle = '#8fcf6a'; g.beginPath(); g.ellipse(x + ox + ln + 7, y - hh + 4, 10, 3, .5, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x + ox + ln - 7, y - hh + 9, 10, 3, -.5, 0, TAU); g.fill(); } break; }
    case 'rock': { const r = 17 * s, c0 = d.cave ? '#4a5060' : '#8a8a84'; g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y, r * 1.2, r * .45); g.fillStyle = shade(c0, .75); g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * .7, y - r * .9); g.lineTo(x + r * .1, y - r * 1.25); g.lineTo(x + r * .9, y - r * .7); g.lineTo(x + r, y); g.closePath(); g.fill(); g.fillStyle = c0; g.beginPath(); g.moveTo(x - r * .7, y - r * .9); g.lineTo(x + r * .1, y - r * 1.25); g.lineTo(x + r * .2, y - r * .3); g.lineTo(x - r * .5, y - r * .2); g.closePath(); g.fill(); if (d.snow) { g.fillStyle = 'rgba(255,255,255,.8)'; ell(x, y - r * 1.05, r * .5, r * .2); } break; }
    case 'stalag': { g.fillStyle = 'rgba(0,0,0,.3)'; ell(x, y, 13 * s, 5 * s); g.fillStyle = '#3a4050'; g.beginPath(); g.moveTo(x - 11 * s, y); g.lineTo(x - 2 * s, y - 48 * s); g.lineTo(x + 11 * s, y); g.closePath(); g.fill(); g.fillStyle = '#525a6c'; g.beginPath(); g.moveTo(x - 2 * s, y - 48 * s); g.lineTo(x + 2 * s, y - 2); g.lineTo(x + 11 * s, y); g.closePath(); g.fill(); break; }
    case 'crystal': { const gl = .5 + Math.sin(t * 2 + d.v) * .2; g.fillStyle = `rgba(110,200,255,${gl * .28})`; ell(x, y - 6, 30, 16); g.fillStyle = '#5ab8e8'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x - 3, y - 28 * s); g.lineTo(x + 4, y); g.closePath(); g.fill(); g.fillStyle = '#9fe0ff'; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + 8, y - 18 * s); g.lineTo(x + 11, y); g.closePath(); g.fill(); break; }
    case 'tent': { g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y, 46, 17); g.fillStyle = '#7a5a3a'; g.beginPath(); g.moveTo(x - 42, y + 4); g.lineTo(x, y - 62); g.lineTo(x + 6, y + 14); g.closePath(); g.fill(); g.fillStyle = '#5c4228'; g.beginPath(); g.moveTo(x + 6, y + 14); g.lineTo(x, y - 62); g.lineTo(x + 42, y - 2); g.closePath(); g.fill(); g.fillStyle = '#1e1510'; g.beginPath(); g.moveTo(x - 20, y + 8); g.lineTo(x - 8, y - 24); g.lineTo(x - 2, y + 12); g.closePath(); g.fill(); g.fillStyle = '#8a2a22'; g.fillRect(x - 1, y - 78, 14, 9); g.fillStyle = '#3a2a1a'; g.fillRect(x - 1.5, y - 80, 2, 20); break; }
    case 'torch': { g.fillStyle = '#4a3426'; g.fillRect(x - 2, y - 34, 4, 34); const f = Math.sin(t * 14 + d.v) * 2; g.fillStyle = 'rgba(255,150,50,.2)'; cir(x, y - 38, 24 + f); g.fillStyle = '#ff9a3a'; ell(x, y - 39, 5, 8 + f); g.fillStyle = '#ffe08a'; ell(x, y - 37, 2.5, 4.5); break; }
    case 'lantern': { g.fillStyle = '#3a2a1a'; g.fillRect(x - 1.5, y - 52, 3, 52); g.fillRect(x - 1.5, y - 52, 13, 2.5); g.fillStyle = 'rgba(255,90,50,.2)'; cir(x + 10, y - 40, 17); g.fillStyle = '#d8402e'; ell(x + 10, y - 40, 6, 8); g.fillStyle = '#d0a850'; g.fillRect(x + 6.5, y - 49, 7, 2); g.fillRect(x + 6.5, y - 33, 7, 2); break; }
    case 'well': { g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y + 2, 26, 11); g.fillStyle = '#7a7a76'; g.fillRect(x - 19, y - 16, 38, 16); ell(x, y, 19, 8); g.fillStyle = '#9a9a94'; ell(x, y - 16, 19, 8); g.fillStyle = '#1c2a36'; ell(x, y - 16, 14, 5.5); g.fillStyle = '#5a4030'; g.fillRect(x - 20, y - 46, 3, 32); g.fillRect(x + 17, y - 46, 3, 32); g.fillRect(x - 23, y - 49, 46, 4); break; }
    case 'hay': { g.fillStyle = 'rgba(0,0,0,.22)'; ell(x, y, 24, 9); g.fillStyle = '#c8a850'; g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x - 20, y - 36, x, y - 40); g.quadraticCurveTo(x + 20, y - 36, x + 20, y); g.closePath(); g.fill(); g.strokeStyle = '#a08030'; g.lineWidth = 1; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(x + i * 6, y - 4); g.lineTo(x + i * 3, y - 34); } g.stroke(); break; }
    case 'stall': { const cs = ['#b8402e', '#2f6a8c', '#c08a2a', '#4c6e5a', '#7a4a8a'], c = cs[d.c % 5]; box(d.x - 24, d.y - 13, d.x + 24, d.y + 13, 0, 16, '#8a6a44'); for (const [px, py] of [[-24, 13], [24, 13], [24, -13]]) { const a = I(d.x + px, d.y + py, 0), b = I(d.x + px, d.y + py, 48); g.strokeStyle = '#4a3426'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } quad([I(d.x - 30, d.y + 22, 40), I(d.x + 30, d.y + 22, 40), I(d.x + 30, d.y - 16, 54), I(d.x - 30, d.y - 16, 54)], c); for (let i = -20; i < 30; i += 20) quad([I(d.x + i, d.y + 22, 40), I(d.x + i + 10, d.y + 22, 40), I(d.x + i + 10, d.y - 16, 54), I(d.x + i, d.y - 16, 54)], 'rgba(255,255,255,.35)'); const p = I(d.x, d.y, 17); g.fillStyle = pick2(d.v, ['#e06a3a', '#e8d070', '#8ac06a']); cir(p[0] - 9, p[1], 3.5); cir(p[0], p[1] + 3, 3.5); cir(p[0] + 9, p[1], 3.5); break; }
    case 'pagoda': { const pal = [['#8a3a2a', '#4a5560'], ['#5a5f68', '#e6ecf0'], ['#a8322a', '#d8a638']][d.c]; g.fillStyle = 'rgba(0,0,0,.25)'; ell(x, y, 54, 22); let w = 40, yy = y; for (let i = 0; i < 5; i++) { g.fillStyle = pal[0]; g.fillRect(x - w, yy - 32, w * 2, 32); g.fillStyle = shade(pal[0], .7); g.fillRect(x, yy - 32, w, 32); g.fillStyle = '#2a1c14'; g.fillRect(x - 5, yy - 20, 10, 20 - (i ? 6 : 0)); g.fillStyle = pal[1]; g.beginPath(); g.moveTo(x - w - 16, yy - 30); g.lineTo(x - w - 22, yy - 36); g.lineTo(x - w + 6, yy - 44); g.lineTo(x + w - 6, yy - 44); g.lineTo(x + w + 22, yy - 36); g.lineTo(x + w + 16, yy - 30); g.closePath(); g.fill(); yy -= 44; w -= 6; } g.fillStyle = '#d0a850'; g.fillRect(x - 2, yy - 24, 4, 26); cir(x, yy - 26, 4.5); break; }
    case 'boat': { const b = Math.sin(t * 1.5 + d.v) * 2; g.fillStyle = '#5a4030'; g.beginPath(); g.moveTo(x - 44, y - 6 + b); g.lineTo(x + 44, y - 6 + b); g.lineTo(x + 30, y + 8 + b); g.lineTo(x - 30, y + 8 + b); g.closePath(); g.fill(); g.fillStyle = '#8a6a44'; g.fillRect(x - 14, y - 22 + b, 26, 16); g.fillStyle = '#3a2a1a'; g.fillRect(x + 16, y - 70 + b, 3, 64); g.fillStyle = '#e8dcc0'; g.beginPath(); g.moveTo(x + 19, y - 68 + b); g.lineTo(x + 54, y - 30 + b); g.lineTo(x + 19, y - 20 + b); g.closePath(); g.fill(); break; }
  }
}
const pick2 = (v, a) => a[v % a.length];

/* 城墙：北、西两面在远处，画成立体高墙；南、东两面在近处，画矮墙以免遮挡。 */
function drawWalls(front) {
  const d = G.map.def; if (!d.city) return; const w = d.w, h = d.h, col = d.wall, T = 30, HI = 62, gate = (p) => { /* 城门楼 */ };
  const seg = (horiz, at, a, b, z) => horiz ? box(a, at, b, at + T, 0, z, col) : box(at, a, at + T, b, 0, z, col);
  const run = (horiz, at, len, z, gaps) => { let s0 = 0; gaps.sort((a, b) => a - b); for (const c of gaps) { seg(horiz, at, s0, c - 58, z); s0 = c + 58; } seg(horiz, at, s0, len, z); if (z > 40) for (let t = 10; t < len; t += 64) { if (gaps.some(c => Math.abs(t - c) < 90)) continue; horiz ? box(t, at + T - 8, t + 26, at + T, z, z + 10, col) : box(at + T - 8, t, at + T, t + 26, z, z + 10, col); } for (const c of gaps) { const z2 = z > 40 ? 96 : 58; for (const o of [-80, 58]) horiz ? box(c + o, at - 4, c + o + 22, at + T + 4, 0, z2, shade(col, 1.15)) : box(at - 4, c + o, at + T + 4, c + o + 22, 0, z2, shade(col, 1.15)); if (z > 40) { horiz ? box(c - 58, at, c + 58, at + T, 66, 84, shade(col, .9)) : box(at, c - 58, at + T, c + 58, 66, 84, shade(col, .9)); horiz ? box(c - 74, at - 8, c + 74, at + T + 8, 84, 94, '#3c444d') : box(at - 8, c - 74, at + T + 8, c + 74, 84, 94, '#3c444d'); } } };
  const P_ = d.portals;
  if (!front) { run(true, -T, w, HI, P_.filter(p => p.y < 130).map(p => p.x)); run(false, -T, h, HI, P_.filter(p => p.x < 130).map(p => p.y)); }
  else { if (!d.river) run(true, h, w, 20, P_.filter(p => p.y > h - 130).map(p => p.x)); run(false, w, h, 20, P_.filter(p => p.x > w - 130).map(p => p.y)); }
}

/* ================= 绘制：特效 ================= */
function drawGroundFx() {
  setG(); const t = G.time;
  for (const p of G.map.def.portals) { for (let i = 0; i < 3; i++) { g.strokeStyle = `rgba(160,230,255,${.6 - i * .15})`; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 34 - i * 9, t * (1.5 + i) + i, t * (1.5 + i) + i + 4.2); g.stroke(); } g.fillStyle = 'rgba(140,220,255,.14)'; cir(p.x, p.y, 34); }
  if (P.moveTo && !P.dead) { g.strokeStyle = 'rgba(255,240,200,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(P.moveTo.x, P.moveTo.y, 8 + Math.sin(t * 8) * 2, 0, TAU); g.stroke(); }
  for (const z of G.zones) {
    const a = Math.min(1, (z.dur - z.t) * 2);
    if (z.kind === 'fire') { const gr = g.createRadialGradient(z.x, z.y, 5, z.x, z.y, z.r); gr.addColorStop(0, `rgba(255,170,60,${.5 * a})`); gr.addColorStop(1, 'rgba(255,60,20,0)'); g.fillStyle = gr; cir(z.x, z.y, z.r); }
    else if (z.kind === 'poison') { g.fillStyle = `rgba(110,200,80,${.26 * a})`; cir(z.x, z.y, z.r); cir(z.x + Math.sin(t * 2) * 12, z.y + Math.cos(t * 1.6) * 12, z.r * .7); }
    else if (z.kind === 'spin') { g.strokeStyle = `rgba(255,217,138,${.75 * a})`; g.lineWidth = 16; g.beginPath(); g.arc(z.x, z.y, z.r - 20, t * 16, t * 16 + 2.4); g.stroke(); g.strokeStyle = `rgba(255,240,200,${.4 * a})`; g.lineWidth = 5; g.beginPath(); g.arc(z.x, z.y, z.r - 4, t * 16 + 3, t * 16 + 5.6); g.stroke(); }
    else if (z.kind === 'thunderfield') { g.fillStyle = `rgba(150,120,255,${.1 * a})`; cir(z.x, z.y, z.r); g.strokeStyle = `rgba(190,170,255,${.7 * a})`; g.lineWidth = 3; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i <= 8; i++) { const an = i * 3 / 8 * TAU + t * .5, px = z.x + Math.cos(an) * z.r * .92, py = z.y + Math.sin(an) * z.r * .92; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
    else { g.fillStyle = `rgba(255,255,255,${.06 * a})`; cir(z.x, z.y, z.r); g.strokeStyle = z.color; g.globalAlpha = .35 * a; g.lineWidth = 2; g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
  for (const e of G.fx) {
    const p = e.t / e.dur;
    if (e.kind === 'tele') { g.fillStyle = 'rgba(255,50,30,.16)'; cir(e.x, e.y, e.r); g.fillStyle = 'rgba(255,50,30,.32)'; cir(e.x, e.y, e.r * p); g.strokeStyle = 'rgba(255,90,60,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(e.x, e.y, e.r, 0, TAU); g.stroke(); }
    else if (e.kind === 'palm') { g.fillStyle = `rgba(255,210,90,${.15 + .3 * p})`; cir(e.x, e.y, e.r); g.strokeStyle = 'rgba(255,224,138,.9)'; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, e.r * (1.3 - .3 * p), 0, TAU); g.stroke(); }
    else if (e.kind === 'arc') { g.strokeStyle = e.color; g.globalAlpha = 1 - p; g.lineWidth = 22 * (1 - p) + 4; g.lineCap = 'round'; g.beginPath(); g.arc(e.x, e.y, e.r * (.55 + .4 * p), e.ang - e.half + p * .3, e.ang + e.half * (-.6 + 1.6 * Math.min(1, p * 2.2))); g.stroke(); g.globalAlpha = 1; }
    else if (e.kind === 'ring') { g.strokeStyle = e.color; g.globalAlpha = 1 - p; g.lineWidth = 6; g.beginPath(); g.arc(e.x, e.y, e.r * p, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    else if (e.kind === 'burst') { g.globalAlpha = (1 - p) * .7; g.fillStyle = e.color; cir(e.x, e.y, e.r * (.5 + .5 * p)); g.globalAlpha = 1 - p; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(e.x, e.y, e.r * (.6 + .4 * p), 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
  setS();
}
function drawTopFx() {
  for (const p of G.proj) {
    const s = I(p.x, p.y, 34), a = Math.atan2((p.vx + p.vy) * .5, p.vx - p.vy);
    g.save(); g.translate(s[0], s[1]); g.rotate(a);
    if (p.kind === 'blade') { g.fillStyle = 'rgba(160,225,255,.35)'; g.beginPath(); g.ellipse(-8, 0, 30, 12, 0, 0, TAU); g.fill(); g.strokeStyle = '#eaf8ff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(-10, 0, 22, -1.1, 1.1); g.stroke(); }
    else if (p.kind === 'petal') { g.rotate(G.time * 14); g.fillStyle = p.color; g.beginPath(); g.ellipse(0, 0, 8, 3.2, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, 0, 3.2, 8, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; cir(0, 0, 1.6); }
    else { g.fillStyle = p.color; g.globalAlpha = .3; g.beginPath(); g.ellipse(-10, 0, p.r + 10, p.r * .7, 0, 0, TAU); g.fill(); g.globalAlpha = 1; cir(0, 0, p.r * .75); g.fillStyle = '#fff'; cir(0, 0, p.r * .35); if (p.kind === 'bolt') { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(0, 0); g.lineTo(rand(-14, 14), rand(-14, 14)); } g.stroke(); } }
    g.restore();
  }
  for (const e of G.fx) {
    const p = e.t / e.dur;
    if (e.kind === 'lightning') { const s = I(e.x, e.y); g.globalAlpha = 1 - p; for (const [lw, col] of [[9, 'rgba(150,170,255,.45)'], [3, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); e.pts.forEach((q, i) => i ? g.lineTo(s[0] + q[0], s[1] + q[1]) : g.moveTo(s[0] + q[0], s[1] + q[1])); g.stroke(); } g.fillStyle = '#fff'; ell(s[0], s[1], 26 * (1 - p), 12 * (1 - p)); g.globalAlpha = 1; }
    else if (e.kind === 'palm') { const s = I(e.x, e.y, 420 * (1 - p) * (1 - p)); g.globalAlpha = .4 + .5 * p; g.fillStyle = '#ffd860'; g.beginPath(); g.ellipse(s[0], s[1] - 30, 70, 46, 0, 0, TAU); g.fill(); for (let i = -2; i <= 2; i++) { g.fillRect(s[0] + i * 26 - 10, s[1] - 110 + Math.abs(i) * 10, 20, 70); } label(s[0], s[1] - 18, '印', '#a05a10', 46); g.globalAlpha = 1; }
    else if (e.kind === 'heal') { const s = I(P.x, P.y); g.globalAlpha = 1 - p; g.strokeStyle = '#8fe0b4'; g.lineWidth = 3; g.beginPath(); g.ellipse(s[0], s[1] - p * 50, 22, 9, 0, 0, TAU); g.stroke(); label(s[0] - 14, s[1] - 20 - p * 40, '+', '#8fe0b4', 18); label(s[0] + 12, s[1] - 34 - p * 30, '+', '#8fe0b4', 14); g.globalAlpha = 1; }
    else if (e.kind === 'lvl') { const s = I(P.x, P.y), gr = g.createLinearGradient(0, s[1] - 260, 0, s[1]); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(1, `rgba(255,220,120,${.7 * (1 - p)})`); g.fillStyle = gr; g.fillRect(s[0] - 26, s[1] - 260, 52, 260); g.strokeStyle = `rgba(255,230,150,${1 - p})`; g.lineWidth = 3; g.beginPath(); g.ellipse(s[0], s[1], 26 + p * 50, 11 + p * 22, 0, 0, TAU); g.stroke(); }
  }
  for (const p of G.parts) { g.globalAlpha = clamp(p.life / p.max, 0, 1); g.fillStyle = p.color; if (p.streak) { g.strokeStyle = p.color; g.lineWidth = p.size; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - p.streak); g.stroke(); } else cir(p.x, p.y, p.size); }
  g.globalAlpha = 1;
  for (const t of G.texts) { g.globalAlpha = clamp(1.6 - t.t * 1.5, 0, 1); label(t.x, t.y, t.str, t.color, t.big ? 21 : 15); } g.globalAlpha = 1;
}

/* ================= 渲染主流程 ================= */
function render() {
  g = LG; LQ = [];
  const m = G.map, d = m.def, s = SL, shx = G.shake ? rand(-G.shake, G.shake) : 0, shy = G.shake ? rand(-G.shake, G.shake) : 0;
  const cx = Math.round((G.cam.x + shx) * SL) / SL, cy = Math.round((G.cam.y + shy) * SL) / SL, VW = W / Z, VH = H / Z;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = d.dark ? '#07080c' : '#16130f'; g.fillRect(0, 0, LW, LH);
  sT = [s, 0, 0, s, -cx * s, -cy * s];
  setG(); const cs = [inv(cx, cy), inv(cx + VW, cy), inv(cx, cy + VH), inv(cx + VW, cy + VH)];
  const x0 = clamp(Math.floor(Math.min(...cs.map(c => c.x))), 0, m.w), x1 = clamp(Math.ceil(Math.max(...cs.map(c => c.x))), 0, m.w), y0 = clamp(Math.floor(Math.min(...cs.map(c => c.y))), 0, m.h), y1 = clamp(Math.ceil(Math.max(...cs.map(c => c.y))), 0, m.h);
  if (x1 > x0 && y1 > y0) g.drawImage(m.ground, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  setS(); drawWalls(false); drawGroundFx();
  for (const p of d.portals) { const q = I(p.x, p.y); label(q[0], q[1] - 44 + Math.sin(G.time * 2) * 3, '往 ' + p.label, '#bfeaff', 14); }
  for (const dr of G.drops) { const q = I(dr.x, dr.y), b = Math.abs(Math.sin(dr.t * 5)) * Math.max(0, 1 - dr.t) * 16; g.fillStyle = 'rgba(0,0,0,.25)'; ell(q[0], q[1], 7, 3); if (dr.gold) { g.fillStyle = '#e8b830'; ell(q[0], q[1] - 4 - b, 5.5, 4); g.fillStyle = '#ffe58a'; ell(q[0] - 1, q[1] - 5 - b, 2.5, 1.6); } else { const c = itemColor(dr.item); g.fillStyle = c; g.globalAlpha = .25 + Math.sin(G.time * 5) * .1; ell(q[0], q[1] - 6, 14, 9); g.globalAlpha = 1; g.fillStyle = '#6a4a2a'; g.fillRect(q[0] - 6, q[1] - 10 - b, 12, 9); g.fillStyle = c; g.fillRect(q[0] - 6, q[1] - 7 - b, 12, 2.5); label(q[0], q[1] - 16 - b, itemName(dr.item), c, 11); } }
  /* 按 x+y 深度排序：景物、人、怪一起排 */
  const list = [];
  for (const dd of m.decor) { const big = dd.type === 'house' ? (dd.palace ? 420 : 190) : 110; if (dd.sx > cx - big && dd.sx < cx + VW + big && dd.sy > cy - 60 && dd.sy < cy + VH + big + 120) list.push([dd.key, 0, dd]); }
  for (const n of G.npcs) list.push([n.x + n.y, 1, n]);
  for (const mo of G.mons) if (!mo.dead) list.push([mo.x + mo.y, 2, mo]);
  list.push([P.x + P.y, 3, P]); list.sort((a, b) => a[0] - b[0]);
  for (const [, k, o] of list) {
    if (k === 0) drawDecor(o); else if (k === 1) drawNpc(o); else if (k === 2) drawMon(o);
    else if (!P.dead) { const q = I(P.x, P.y), S = SECTS[P.sect]; if (P.buffs.bell) { g.fillStyle = 'rgba(255,208,96,.22)'; g.strokeStyle = 'rgba(255,220,130,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(q[0], q[1] - 34, 30, 46, 0, 0, TAU); g.fill(); g.stroke(); } if (P.invul > 0 && P.dash) g.globalAlpha = .6; drawHuman(q[0], q[1], { robe: S.robe, trim: S.trim, hair: S.hair, bald: S.bald, weapon: S.weapon, face: P.face, back: P.back, walk: P.walk, moving: G.time - (P.mv || -9) < .12, atk: P.atkAnim < 1 ? P.atkAnim : -1, s: 1 }); g.globalAlpha = 1; label(q[0], q[1] - 82, P.name, '#ffe9a8', 12); }
  }
  /* 被树木房屋挡住时，半透明再画一次主角，免得找不到人 */
  if (!P.dead) { const q = I(P.x, P.y), S = SECTS[P.sect]; g.globalAlpha = .32; drawHuman(q[0], q[1], { robe: S.robe, trim: S.trim, hair: S.hair, bald: S.bald, weapon: S.weapon, face: P.face, back: P.back, walk: P.walk, moving: G.time - (P.mv || -9) < .12, atk: P.atkAnim < 1 ? P.atkAnim : -1, s: 1 }); g.globalAlpha = 1; }
  drawWalls(true); drawTopFx();
  /* 屏幕层：氛围粒子、洞穴黑暗、色调 */
  g.setTransform(1 / PX, 0, 0, 1 / PX, 0, 0);
  if (d.tint) { g.fillStyle = d.tint; g.fillRect(0, 0, W, H); }
  if (d.dark) { const q = I(P.x, P.y), px = (q[0] - cx) * Z, py = (q[1] - 24 - cy) * Z, gr = g.createRadialGradient(px, py, 70 * Z, px, py, 430 * Z); gr.addColorStop(0, 'rgba(4,6,12,0)'); gr.addColorStop(1, 'rgba(4,6,12,.86)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  { const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(8,6,4,.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); if (!d.dark && !d.snow) { g.fillStyle = 'rgba(255,200,120,.045)'; g.fillRect(0, 0, W, H); } }
  const A = d.ambient, t = G.time;
  for (const a of G.amb) {
    let x, y;
    if (A === 'ember') { x = (a.x * W + Math.sin(t + a.ph) * 20) % W; y = H - ((a.y * H + t * 30 * a.v) % H); g.fillStyle = `rgba(255,${140 + a.ph * 12 | 0},60,.7)`; cir(x, y, 1.6 * a.s); }
    else if (A === 'dust') { x = (a.x * W + t * 6 * a.v) % W; y = (a.y * H + Math.sin(t * .5 + a.ph) * 20 + H) % H; g.fillStyle = 'rgba(160,200,230,.25)'; cir(x, y, 1.8 * a.s); }
    else if (A === 'snow') { x = (a.x * W + Math.sin(t + a.ph) * 26 + t * 12) % W; y = (a.y * H + t * 55 * a.v) % H; g.fillStyle = 'rgba(255,255,255,.85)'; cir(x, y, 2.2 * a.s); }
    else { x = (a.x * W + t * 36 * a.v) % W; y = (a.y * H + t * 26 * a.v + Math.sin(t * 2 + a.ph) * 14) % H; g.fillStyle = A === 'petal' ? 'rgba(255,190,215,.8)' : A === 'maple' ? 'rgba(225,110,45,.8)' : 'rgba(150,200,110,.7)'; g.beginPath(); g.ellipse(x, y, 4.5 * a.s, 2.2 * a.s, t * 2 * a.v + a.ph, 0, TAU); g.fill(); }
  }
  /* 颜色分级 + 有序抖动，放大到屏幕，再画高清文字 */
  posterize(); g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(LC, 0, 0, LW, LH, 0, 0, LW * PX * DPR, LH * PX * DPR);
  g.setTransform(DPR, 0, 0, DPR, 0, 0); const q = LQ; LQ = null; g.textAlign = 'center'; g.lineJoin = 'round';
  for (const [x, y, str, color, size, al] of q) {
    const X = (x - cx) * Z, Y = (y - cy) * Z; g.globalAlpha = al; g.font = `${Math.round(size * 1.12)}px ${FONT}`;
    if (color === 'bubble') { const w = g.measureText(str).width + 14; g.fillStyle = 'rgba(234,223,198,.95)'; g.fillRect(X - w / 2, Y - 15, w, 21); g.strokeStyle = '#2a2019'; g.lineWidth = 1; g.strokeRect(X - w / 2 + .5, Y - 14.5, w - 1, 20); g.fillStyle = '#2a2019'; g.fillText(str, X, Y); }
    else { g.lineWidth = 3.5; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(str, X, Y); g.fillStyle = color; g.fillText(str, X, Y); }
  }
  g.globalAlpha = 1; drawMini();
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], QT = new Uint8Array(320); for (let i = 0; i < 320; i++) QT[i] = clamp(Math.round((i - 32) / 14) * 14, 0, 255);
function posterize() {
  let im; try { im = LG.getImageData(0, 0, LW, LH); } catch (e) { return; } const p = im.data; let i = 0;
  for (let y = 0; y < LH; y++) { const by = (y & 3) << 2; for (let x = 0; x < LW; x++, i += 4) { const dd = 32 + ((BAYER[by | (x & 3)] - 7.5) * .9 | 0); p[i] = QT[p[i] + dd]; p[i + 1] = QT[p[i + 1] + dd]; p[i + 2] = QT[p[i + 2] + dd]; } }
  LG.putImageData(im, 0, 0);
}
const mini = $('#mini').getContext('2d');
function drawMini() {
  const m = G.map, s = m.ms; mini.setTransform(1, 0, 0, 1, 0, 0); mini.drawImage(m.mini, 0, 0);
  const dot = (x, y, c, r) => { mini.fillStyle = c; mini.beginPath(); mini.arc((x - y) * K * s + m.me, (x + y) * K * .5 * s + m.mf, r, 0, TAU); mini.fill(); };
  for (const p of m.def.portals) dot(p.x, p.y, '#7fe0ff', 3.2);
  for (const n of G.npcs) if (!n.crowd) dot(n.x, n.y, '#8fe0a0', 2.2);
  for (const mo of G.mons) if (!mo.dead) dot(mo.x, mo.y, mo.T.boss ? '#ffb84a' : '#e0503a', mo.T.boss ? 3 : 1.4);
  dot(P.x, P.y, '#000', 3.6); dot(P.x, P.y, '#fff', 2.4);
}

/* ================= 界面 ================= */
let toastT = 0;
function toast(s) { if (performance.now() - toastT < 700) return; toastT = performance.now(); msg(esc(s), 'r'); }
const NPCI = {}; for (const mid in MAPS) for (const n of MAPS[mid].npcs || []) if (n.id !== 'coach') NPCI[n.id] = { map: mid, n };
const npcName = id => { const n = NPCI[id].n; return n.master ? MASTERS[P.sect] : n.envoy ? SECTS[P.sect].envoy : n.name; };
function killWhere(t) { for (const id in MAPS) { const d = MAPS[id]; if ((d.boss && d.boss.t === t) || d.spawns.some(s => s.t === t)) return d.name; } return ''; }
function questText() {
  const q = QUESTS[P.q.i]; if (!q) return '江湖路远，自在逍遥';
  if (P.q.state === 'none') return `<b>${q.name}</b><br>去${MAPS[NPCI[q.npc].map].name}找${npcName(q.npc)}`;
  const to = q.to || q.npc; if (q.kill && P.q.c < q.n) return `<b>${q.name}</b><br>${killWhere(q.kill)}：击败${MON[q.kill].name} ${P.q.c}/${q.n}`;
  return `<b>${q.name}</b><br>去${MAPS[NPCI[to].map].name}找${npcName(to)}复命`;
}
function buildHud() {
  const S = SECTS[P.sect], pc = $('#portrait'), old = g; g = pc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 108, 108); g.save(); g.translate(54, 140); g.scale(3, 3); drawHuman(0, 0, { robe: S.robe, trim: S.trim, hair: S.hair, bald: S.bald, weapon: 'none', face: 1, walk: 0, atk: -1 }); g.restore(); g = old;
  $('#slots').innerHTML = actives().map((s, i) => `<button class="slot" data-act="slot" data-arg="${i}" title="${s.name}"><span class="ic" style="color:${S.color}">${s.icon}</span><span class="key">${i + 1}</span><i class="cd"></i><span class="lock">${s.unlock}级</span><span class="rb">右键</span></button>`).join('') +
    `<button class="slot sep" data-act="pot" data-arg="hp" title="疗伤药 (Q)"><span class="ic" style="color:#e06a5a">药</span><span class="key">Q</span><span class="n" id="nHp"></span><i class="cd"></i></button><button class="slot" data-act="pot" data-arg="mp" title="回气药 (E)"><span class="ic" style="color:#6aa8ff">气</span><span class="key">E</span><span class="n" id="nMp"></span><i class="cd"></i></button>`;
}
function hud() {
  $('#pname').innerHTML = `${esc(P.name)}<b>${SECTS[P.sect].name} · ${P.lv}级</b>`;
  $('#hpb').style.width = P.hp / P.maxHp * 100 + '%'; $('#hpt').textContent = `${Math.ceil(P.hp)} / ${P.maxHp}`;
  $('#mpb').style.width = P.mp / P.maxMp * 100 + '%'; $('#mpt').textContent = `${Math.floor(P.mp)} / ${P.maxMp}`;
  $('#xpb').style.width = (P.lv >= 30 ? 100 : P.xp / needXp(P.lv) * 100) + '%'; $('#xp').title = `修为 ${P.xp} / ${needXp(P.lv)}`;
  const bs = document.querySelectorAll('#slots .slot'), ac = actives();
  ac.forEach((s, i) => { const b = bs[i], lv = skLv(s.id), cd = P.cds[s.id] || 0; b.classList.toggle('locked', !lv); b.classList.toggle('rsel', i === ui.rsk); b.classList.toggle('nomp', !!lv && P.mp < s.mp); b.querySelector('.cd').style.height = (cd > 0 ? cd / s.cd * 100 : 0) + '%'; });
  const cnt = t => P.bag.reduce((a, b) => a + (b.k === 'pot' && POTS[b.id][t] ? b.n : 0), 0); $('#nHp').textContent = cnt('hp'); $('#nMp').textContent = cnt('mp');
  for (const k of [5, 6]) bs[k].querySelector('.cd').style.height = clamp(P.potCd, 0, 1) * 100 + '%';
  $('#qtrack').innerHTML = questText(); $('#dotC').hidden = !P.pts; $('#dotK').hidden = !(P.sp && SECTS[P.sect].skills.some(s => skLv(s.id) && skLv(s.id) < 10));
}
function openL(kind) { ui.L = kind; $('#winL').hidden = false; renderL(); }
function closeAll() { ui.L = null; ui.R = false; ui.shop = null; $('#winL').hidden = true; $('#winR').hidden = true; closeDlg(); }
function togglePanel(kind) {
  if (kind === 'bag') { ui.R = !ui.R; $('#winR').hidden = !ui.R; if (ui.R) renderBag(); return; }
  if (ui.L === kind) { ui.L = null; ui.shop = null; $('#winL').hidden = true; } else { ui.shop = null; openL(kind); }
}
function refreshPanels() { if (ui.L) renderL(); if (ui.R) renderBag(); }
function renderL() {
  const S = SECTS[P.sect], B = $('#winLb'); let h = '';
  if (ui.L === 'char') {
    $('#winLt').textContent = '人物';
    h = '<div class="eq">' + ['weapon', 'armor', 'acc'].map(s => { const it = P.eq[s]; return `<button data-act="unequip" data-arg="${s}" title="${it ? esc(statLine(it.st)) + '（点击卸下）' : ''}"><small>${SLOTN[s]}</small>${it ? `<span style="color:${QUAL[it.q].c}">${esc(it.name)}</span>` : '<span class="dim">空</span>'}</button>`; }).join('') + '</div>';
    h += `<div class="row"><span>潜能点 <b class="gold">${P.pts}</b></span><button class="btn sm" data-act="auto" ${P.pts ? '' : 'disabled'}>按门派推荐加点</button></div>`;
    const tip = { str: '提高剑、棍的攻击', agi: '暴击、闪避、出手速度', con: '气血与防御', int: '内力上限，道法攻击' };
    for (const k of ['str', 'agi', 'con', 'int']) h += `<div class="row"><span>${STN[k]} <b>${P.A[k]}</b> <span class="dim">${tip[k]}</span></span><button class="btn sm" data-act="attr" data-arg="${k}" ${P.pts ? '' : 'disabled'}>＋</button></div>`;
    h += `<div class="stats"><div class="row"><span>攻击</span><b>${Math.round(P.atk)}</b></div><div class="row"><span>防御</span><b>${Math.round(P.def)}</b></div><div class="row"><span>气血</span><b>${P.maxHp}</b></div><div class="row"><span>内力</span><b>${P.maxMp}</b></div><div class="row"><span>暴击</span><b>${(P.crit * 100).toFixed(1)}%</b></div><div class="row"><span>闪避</span><b>${(P.dodge * 100).toFixed(1)}%</b></div><div class="row"><span>银两</span><b class="gold">${P.gold} 文</b></div><div class="row"><span>修为</span><b>${P.lv >= 30 ? '已臻化境' : P.xp + ' / ' + needXp(P.lv)}</b></div></div>`;
  } else if (ui.L === 'skill') {
    $('#winLt').textContent = S.name + ' · 武功';
    h = `<div class="row"><span>武学点 <b class="gold">${P.sp}</b></span><span class="dim">每升一级得一点，每门武功最高十重</span></div>`;
    for (const s of S.skills) { const lv = skLv(s.id); h += `<div class="sk ${lv ? '' : 'off'}"><div class="ico" style="color:${S.color}">${s.icon}</div><div style="flex:1"><h4><span>${s.name} <span class="dim">${lv ? `第 ${lv} 重` : `${s.unlock} 级领悟`}</span></span>${lv && lv < 10 ? `<button class="btn sm" data-act="skup" data-arg="${s.id}" ${P.sp ? '' : 'disabled'}>精进</button>` : ''}</h4><p>${s.desc(lv || 1)}${s.passive ? '' : `<br>内力 ${s.mp}　调息 ${s.cd} 秒`}</p></div></div>`; }
  } else if (ui.L === 'quest') {
    $('#winLt').textContent = '任务'; const q = QUESTS[P.q.i];
    h = q ? `<p style="margin-top:0">${questText()}</p>${P.q.state !== 'none' ? `<p class="dim">${esc(q.intro)}</p>` : ''}<p class="dim">酬谢：修为 ${q.xp}，银两 ${q.gold} 文${q.gear ? '，兵甲一件' : ''}${q.pot ? `，${POTS[q.pot[0]].name} ×${q.pot[1]}` : ''}</p>` : '<p>主线已尽。江湖路远，自在逍遥。</p>';
    h += `<p class="dim" style="border-top:1px solid var(--line);padding-top:8px">主线进度 ${Math.min(P.q.i, QUESTS.length)} / ${QUESTS.length}　已到过：${P.seen.map(i => MAPS[i].name).join('、')}</p>`;
  } else if (ui.L === 'shop') {
    $('#winLt').textContent = ui.shop.title; h = `<div class="row"><span>银两 <b class="gold">${P.gold} 文</b></span><span class="dim">在背包里选中物品可出售</span></div><div class="shop">`;
    ui.shop.items.forEach((it, i) => { const price = it.k === 'pot' ? POTS[it.id].price : it.price; h += `<div class="row"><span><span style="color:${itemColor(it)}">${esc(itemName(it))}</span>${it.k === 'gear' ? ` <span class="dim">${it.lv}级</span>` : ''}<br><span class="dim">${it.k === 'pot' ? POTS[it.id].desc : statLine(it.st)}</span></span><button class="btn sm" data-act="buy" data-arg="${i}" ${P.gold >= price ? '' : 'disabled'}>${price} 文</button></div>`; }); h += '</div>';
  }
  B.innerHTML = h;
}
function renderBag() {
  let h = '<div class="grid">'; for (let i = 0; i < 30; i++) { const it = P.bag[i]; h += it ? `<button class="cell ${ui.sel === i ? 'sel' : ''}" data-act="sel" data-arg="${i}" style="color:${itemColor(it)};border-color:${itemColor(it)}66" title="${esc(itemName(it))}">${itemIcon(it)}${it.k === 'pot' ? `<span class="n">${it.n}</span>` : ''}</button>` : '<div class="cell"></div>'; } h += '</div><div class="detail">';
  const it = P.bag[ui.sel];
  if (it) { const eqd = it.k === 'gear' ? P.eq[it.slot] : null; h += `<h4 style="color:${itemColor(it)}">${esc(itemName(it))}</h4>` + (it.k === 'pot' ? `<div class="dim">${POTS[it.id].desc}</div>` : `<div class="dim">${QUAL[it.q].label} · ${SLOTN[it.slot]} · 需 ${it.lv} 级</div><div>${statLine(it.st)}</div>${eqd ? `<div class="dim">当前：${esc(eqd.name)}（${statLine(eqd.st)}）</div>` : ''}`) + `<div class="acts"><button class="btn sm" data-act="use" data-arg="${ui.sel}">${it.k === 'pot' ? '使用' : '装备'}</button>${ui.shop ? `<button class="btn sm" data-act="sell" data-arg="${ui.sel}">出售 ${sellPrice(it)} 文</button>` : ''}<button class="btn sm red" data-act="drop" data-arg="${ui.sel}">丢弃</button></div>`; }
  else h += `<span class="dim">银两 <b class="gold">${P.gold} 文</b>　点选物品查看。靠近地上的掉落会自动拾取。</span>`;
  $('#winRb').innerHTML = h + '</div>';
}
function closeDlg() { G.dlg = null; $('#dialog').hidden = true; }
function showDlg(name, text, opts) { $('#dialog').innerHTML = `<h3>${esc(name)}</h3><p>${esc(text)}</p><div class="acts">${opts.map(o => `<button class="btn ${o[1] === 'closeDlg' ? '' : ''}" data-act="${o[1]}" data-arg="${o[2] || ''}">${o[0]}</button>`).join('')}</div>`; $('#dialog').hidden = false; }
function talk(n, forced) {
  if (n.crowd) { n.bub = 3.5; n.say1 = pick(G.map.def.chat); return; }
  G.dlg = n; P.moveTo = null; input.down = false; const q = QUESTS[P.q.i], opts = []; let text = forced;
  if (q && !text) { const to = q.to || q.npc;
    if (P.q.state === 'none' && q.npc === n.id) { text = q.intro; opts.push(['接下此事', 'accept']); }
    else if (P.q.state === 'active' && to === n.id && (!q.kill || P.q.c >= q.n)) { text = q.done; opts.push(['领取酬谢', 'turnin']); }
    else if (P.q.state === 'active' && q.npc === n.id && q.kill) text = `「${q.name}」尚未办妥（${P.q.c}/${q.n}）。${MON[q.kill].name}在${killWhere(q.kill)}。`;
  }
  if (!text) text = pick(n.say);
  if (n.shop) opts.push(['看看兵甲', 'shop']); if (n.pots) opts.push(['买些丹药', 'pots']);
  if (n.coach) for (const id of TOWNS) if (id !== P.map && P.seen.includes(id)) opts.push([`去${MAPS[id].name}`, 'travel', id]);
  opts.push(['告辞', 'closeDlg']); showDlg(n.name, text, opts);
}
const ACT = {
  panel: k => togglePanel(k), closeL() { ui.L = null; ui.shop = null; $('#winL').hidden = true; if (ui.R) renderBag(); }, closeR() { ui.R = false; $('#winR').hidden = true; }, closeDlg,
  mute() { muted = !muted; $('#muteBtn').style.opacity = muted ? .4 : 1; }, slot: i => castSkill(+i, true), pot: t => usePot(t), revive,
  attr(k) { if (P.pts > 0) { P.attr[k]++; P.pts--; recalc(); renderL(); } },
  auto() { const r = SECTS[P.sect].rec, seq = []; for (const k in r) for (let i = 0; i < r[k]; i++) seq.push(k); let i = 0; while (P.pts > 0) { P.attr[seq[i++ % seq.length]]++; P.pts--; } recalc(); renderL(); },
  skup(id) { if (P.sp > 0 && skLv(id) && skLv(id) < 10) { P.sk[id]++; P.sp--; recalc(); renderL(); sfx('coin'); } },
  unequip(s) { const it = P.eq[s]; if (!it) return; if (P.bag.length >= 30) { toast('背包已满'); return; } P.bag.push(it); P.eq[s] = null; recalc(); refreshPanels(); },
  sel(i) { ui.sel = ui.sel === +i ? -1 : +i; renderBag(); }, use: i => useItem(+i),
  drop(i) { P.bag.splice(+i, 1); ui.sel = -1; renderBag(); },
  sell(i) { const it = P.bag[+i]; if (!it) return; const p = sellPrice(it); P.gold += p; if (it.k === 'pot' && it.n > 1) it.n--; else { P.bag.splice(+i, 1); ui.sel = -1; } sfx('coin'); refreshPanels(); },
  buy(i) { const it = ui.shop.items[+i], price = it.k === 'pot' ? POTS[it.id].price : it.price; if (P.gold < price) return; if (!addItem(it.k === 'pot' ? { k: 'pot', id: it.id, n: 1 } : JSON.parse(JSON.stringify(it)))) { toast('背包已满'); return; } P.gold -= price; sfx('coin'); refreshPanels(); },
  shop() { const n = G.dlg, key = P.map + n.id + tierFor(P.lv).lv; if (!G.stock[key]) { const ts = TIERS.filter(t => t.lv <= n.shop.cap).slice(-2), items = []; for (const t of ts) for (const q of n.shop.q) for (const s of ['weapon', 'armor', 'acc']) items.push(genGear(t.lv, q, s)); G.stock[key] = items; } closeDlg(); ui.shop = { title: n.name, items: G.stock[key] }; openL('shop'); ui.R = true; $('#winR').hidden = false; renderBag(); },
  pots() { const n = G.dlg; closeDlg(); ui.shop = { title: n.name, items: POT_SHOP.map(id => ({ k: 'pot', id })) }; openL('shop'); ui.R = true; $('#winR').hidden = false; renderBag(); },
  travel(id) { if (P.gold < 30) { toast('车资三十文，银两不够'); return; } P.gold -= 30; closeAll(); enterMap(id, MAPS[id].start.x, MAPS[id].start.y); },
  accept() { const q = QUESTS[P.q.i]; P.q.state = 'active'; P.q.c = 0; msg(`接下任务「${q.name}」`, 'g'); sfx('coin'); closeDlg(); save(); },
  turnin() {
    const q = QUESTS[P.q.i], n = G.dlg; P.gold += q.gold; msg(`完成「${q.name}」：修为 +${q.xp}，银两 +${q.gold}`, 'g');
    if (q.pot) addItem({ k: 'pot', id: q.pot[0], n: q.pot[1] });
    if (q.gear) { const it = genGear(P.lv, q.gear, q.gear >= 2 ? 'weapon' : 'armor'); if (addItem(it)) msg(`获得 <span style="color:${QUAL[it.q].c}">${esc(it.name)}</span>`); else G.drops.push({ x: P.x + 30, y: P.y + 30, item: it, t: 0 }); }
    P.q.i++; P.q.state = 'none'; P.q.c = 0; gainXp(q.xp); sfx('lvl'); refreshPanels(); save();
    const nq = QUESTS[P.q.i];
    if (!nq) { P.ended = true; showDlg('江湖传闻', `${SECTS[P.sect].name}弟子${P.name}，孤身诛灭血衣教主，一战名动四方。茶楼酒肆里，说书人开始讲一个青石村少年的故事……（主线完结。你可以继续闯荡，把武功练到十重。）`, [['且行且歌', 'closeDlg']]); }
    else if (nq.npc === n.id) talk(n); else closeDlg();
  },
  newgame() { $('#t-main').hidden = true; $('#t-sect').hidden = false; }, back() { $('#t-main').hidden = false; $('#t-sect').hidden = true; },
  pickSect(k) { selSect = k; document.querySelectorAll('.sect').forEach(e => e.classList.toggle('sel', e.dataset.arg === k)); },
  start() { const name = ($('#nm').value || '').trim() || '无名'; newPlayer(name, selSect); startGame(true); },
  continue() { const s = loadSave(); if (!s) return; P = s; P.seen = P.seen || ['village']; P.home = P.home || 'village'; initRuntime(); recalc(); startGame(false); },
};
let selSect = 'sword';
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (!t || t.disabled) return; initAudio(); const f = ACT[t.dataset.act]; if (f) f(t.dataset.arg); });
function startGame(fresh) {
  $('#title').hidden = true; $('#hud').hidden = false; resize(); buildHud(); enterMap(P.map, P.x, P.y); G.running = true; hud();
  if (fresh) { const S = SECTS[P.sect]; showDlg('楔子', `${S.intro}如今你年满十六，青石村外的世界正等着你。先去找村长陈伯（头上有“！”的人）问问有什么可做的吧。`, [['踏出家门', 'closeDlg']]); G.dlg = {}; }
  else msg(`${esc(P.name)}，重返江湖`, 'g');
}

/* ================= 输入 ================= */
function pickAt() {
  const sx = input.mx / Z + G.cam.x, sy = input.my / Z + G.cam.y; let best = null, bk = -1e9;
  for (const m of G.mons) { if (m.dead) continue; const s = I(m.x, m.y), h = hgt(m); if (Math.abs(sx - s[0]) < m.size * (m.T.s || 1) + 12 && sy > s[1] - h - 12 && sy < s[1] + 12 && m.x + m.y > bk) { bk = m.x + m.y; best = m; } }
  if (best) return best;
  for (const n of G.npcs) { const s = I(n.x, n.y); if (Math.abs(sx - s[0]) < 18 && sy > s[1] - 80 && sy < s[1] + 10) return n; }
  return null;
}
cv.addEventListener('pointermove', e => { input.mx = e.clientX; input.my = e.clientY; input.type = e.pointerType || 'mouse'; });
cv.addEventListener('pointerdown', e => {
  initAudio(); input.mx = e.clientX; input.my = e.clientY; input.type = e.pointerType || 'mouse'; if (!G.running || P.dead || G.dlg) return;
  if (e.button === 2) { input.rdown = true; castSkill(ui.rsk); return; } if (e.button === 1) { usePot('hp'); e.preventDefault(); return; }
  input.down = true; const o = pickAt();
  if (o && o.T) { P.tgt = o; P.npcTgt = P.moveTo = null; input.drag = false; }
  else if (o) { P.npcTgt = o; P.tgt = P.moveTo = null; input.drag = false; }
  else { const w = mouseWorld(); P.moveTo = { x: w.x, y: w.y }; P.tgt = P.npcTgt = null; input.drag = true; }
});
addEventListener('pointerup', e => { if (e.button === 2) input.rdown = false; else input.down = false; });
cv.addEventListener('wheel', e => { if (!G.running || G.dlg) return; e.preventDefault(); cycleRsk(e.deltaY > 0 ? 1 : -1); }, { passive: false });
document.addEventListener('contextmenu', e => { const t = e.target.closest('.slot[data-act="slot"]'); if (t) { e.preventDefault(); setRsk(+t.dataset.arg); } });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (!G.running) return; initAudio();
  if (k === 'escape') { closeAll(); return; }
  if (G.dlg) { if (k === 'enter' || k === ' ') { const b = $('#dialog .btn'); if (b) b.click(); e.preventDefault(); } return; }
  input.keys[k] = true;
  if (k >= '1' && k <= '5') castSkill(+k - 1); else if (k === 'q') usePot('hp'); else if (k === 'e') usePot('mp');
  else if (k === 'c') togglePanel('char'); else if (k === 'b') togglePanel('bag'); else if (k === 'k') togglePanel('skill'); else if (k === 'l') togglePanel('quest');
  else if (k === ' ') { const m = nearestMon(380); if (m) { P.tgt = m; P.moveTo = null; } e.preventDefault(); }
  if (k.startsWith('arrow')) e.preventDefault();
});
addEventListener('keyup', e => { input.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { input.keys = {}; input.down = false; input.rdown = false; });
addEventListener('beforeunload', save);

/* ================= 主循环与标题 ================= */
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (G.running) {
    if (!G.dlg) update(dt); G.hover = input.type === 'mouse' && !G.dlg ? pickAt() : null; cv.style.cursor = G.hover ? 'pointer' : 'default';
    render(); if ((ui.hudT += dt) > .1) { ui.hudT = 0; hud(); }
  }
  requestAnimationFrame(frame);
}
(function initTitle() {
  $('#sects').innerHTML = Object.keys(SECTS).map(k => { const S = SECTS[k]; return `<button class="sect ${k === selSect ? 'sel' : ''}" data-act="pickSect" data-arg="${k}"><canvas width="192" height="220" data-sect="${k}"></canvas><h3 style="color:${S.color}">${S.name}</h3><div class="tag">${S.tag}</div><p>${S.desc}</p><p class="dim">武功：${S.skills.map(s => s.name).join('、')}</p></button>`; }).join('');
  document.querySelectorAll('.sect canvas').forEach(c => { const S = SECTS[c.dataset.sect], old = g; g = c.getContext('2d'); g.save(); g.translate(84, 196); g.scale(4, 4); drawHuman(0, 0, { robe: S.robe, trim: S.trim, hair: S.hair, bald: S.bald, weapon: S.weapon, face: 1, walk: 0, atk: -1 }); g.restore(); g = old; });
  if (loadSave()) $('#contBtn').hidden = false;
  requestAnimationFrame(frame);
})();
