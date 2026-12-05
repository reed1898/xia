'use strict';
/* 问剑江湖 · 美术：人物、走兽、树石、房屋、地面质感
   全部用代码绘制。树、石、房屋先画进离屏“精灵”缓存（2 倍分辨率），每帧只贴图。
   用到的 g / I / shade / rng / TAU / K 等定义在 game.js，调用时才取值。 */

const SPR = {};
/* 把一张小画布变成“像素画”：透明度二值化、颜色分级、外圈描深色边 */
function pixelize(c, outline) {
  const x = c.getContext('2d'), w = c.width, h = c.height, im = x.getImageData(0, 0, w, h), p = im.data, a = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) { if (p[i + 3] < 110) p[i + 3] = 0; else { p[i + 3] = 255; a[j] = 1; p[i] = Math.round(p[i] / 12) * 12; p[i + 1] = Math.round(p[i + 1] / 12) * 12; p[i + 2] = Math.round(p[i + 2] / 12) * 12; } }
  if (outline) for (let y = 0, j = 0; y < h; y++) for (let xx = 0; xx < w; xx++, j++) { if (a[j]) continue; if ((xx > 0 && a[j - 1]) || (xx < w - 1 && a[j + 1]) || (y > 0 && a[j - w]) || (y < h - 1 && a[j + w])) { const k = j * 4; p[k] = 22; p[k + 1] = 15; p[k + 2] = 11; p[k + 3] = 255; } }
  x.putImageData(im, 0, 0);
}
/* w/h/ax/ay 以“屏幕空间单位”计；实际画布是一半大小（1 像素 = 2 单位） */
function sprite(key, w, h, ax, ay, fn) {
  let s = SPR[key];
  if (!s) { const c = document.createElement('canvas'); c.width = w / 2; c.height = h / 2; const old = g; g = c.getContext('2d', { willReadFrequently: true }); g.scale(.5, .5); g.translate(ax, ay); g.lineJoin = 'round'; g.lineCap = 'round'; fn(); g = old; pixelize(c, true); s = SPR[key] = { c, w, h, ax, ay }; }
  return s;
}
function drawSpr(s, x, y, sc, face) { const X = Math.round(x * sT[0] + sT[4]), Y = Math.round(y * sT[3] + sT[5]); g.setTransform(face < 0 ? -1 : 1, 0, 0, 1, X, Y); g.drawImage(s.c, -s.ax / 2, -s.ay / 2); setS(); }
function groundShadow(x, y, rx, ry) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function softShadow(x, y, rx, ry, a) { const gr = g.createRadialGradient(0, 0, rx * .15, 0, 0, rx); gr.addColorStop(0, `rgba(0,0,0,${a || .42})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); }
function poly(pts, fill, stroke) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } }
const INK = 'rgba(24,16,12,.55)';

/* ================= 人物（逐像素精灵） =================
   画布 56×46，人物中心 x=24，脚底 y=42，身高约 34 像素。
   frame：0-3 行走（0/2 站立，1/3 迈步），4-6 出招（举、挥、收）。back=背影。 */
const PIX = {};
function pixHuman(o, back, frame) {
  const key = [o.robe, o.trim, o.skin || '', o.hair || '', o.bald ? 1 : 0, o.band ? 1 : 0, o.weapon || '', back ? 1 : 0, frame].join('|');
  let c = PIX[key]; if (c) return c;
  c = PIX[key] = document.createElement('canvas'); c.width = 56; c.height = 46; const x = c.getContext('2d', { willReadFrequently: true });
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a + 8, b + 4, w, h); };
  const ln = (x0, y0, dx, dy, n, col, th) => { for (let i = 0; i < n; i++) R(Math.round(x0 + dx * i), Math.round(y0 + dy * i), th || 1, th || 1, col); };
  const robe = o.robe, rD = shade(robe, .62), rL = shade(robe, 1.18), trim = o.trim, skin = o.skin || '#f0cfae', sD = shade(skin, .78), sL = shade(skin, 1.08), hair = o.hair || '#1b1715', hL = shade(hair === '#1b1715' || hair === '#1d1a18' ? '#4a4038' : hair, 1.25), boot = '#231c18', gold = '#d0a850', eye = '#1a1310';
  const walk = frame < 4 ? frame : 0, atk = frame >= 4 ? frame - 4 : -1, B = (walk === 1 || walk === 3) ? -1 : 0, sw = walk === 1 ? 1 : walk === 3 ? -1 : 0;
  /* 腿与靴 */
  const lf = walk === 1 ? [-2, -1] : walk === 3 ? [1, 0] : [0, 0], rf = walk === 1 ? [1, 0] : walk === 3 ? [-2, -1] : [0, 0];
  R(13, 31, 6, 3, '#2a2420'); R(12 + lf[0], 34 + lf[1], 3, 4, boot); R(15 + lf[0], 37 + lf[1], 1, 1, boot); R(17 + rf[0], 34 + rf[1], 3, 4, boot); R(20 + rf[0], 37 + rf[1], 1, 1, boot); R(12 + lf[0], 34 + lf[1], 3, 1, '#3a2e26'); R(17 + rf[0], 34 + rf[1], 3, 1, '#3a2e26');
  /* 身后的头发、远侧手臂 */
  if (!o.bald && !back) R(10, 8 + B, 2, 10, hair);
  R(9 - (sw > 0 ? 1 : 0), 16 + B, 2, 7, rD); R(9 - (sw > 0 ? 1 : 0), 23 + B, 2, 1, sD);
  /* 下裳：逐行加宽，下摆随步伐摆动 */
  for (let r = 0; r < 10; r++) { const w = 10 + (r * .5 | 0), sx = 16 - (w >> 1) + (r > 5 ? sw : 0), yy = 24 + B + r; R(sx, yy, w, 1, r === 9 ? trim : robe); if (r < 9) { R(sx, yy, 2, 1, rD); R(sx + w - 4, yy, 2, 1, rL); if (!back) R(17 + (r > 5 ? sw : 0), yy, 1, 1, rD); } }
  /* 上身 */
  R(11, 15 + B, 10, 9, robe); R(11, 15 + B, 2, 9, rD); R(18, 16 + B, 2, 6, rL);
  if (back) R(16, 15 + B, 1, 7, rD); else { R(14, 15 + B, 5, 1, '#f4efe6'); R(16, 16 + B, 1, 1, '#f4efe6'); R(13, 15 + B, 1, 1, trim); R(14, 16 + B, 1, 1, trim); R(15, 17 + B, 1, 1, trim); R(16, 18 + B, 1, 2, trim); R(19, 15 + B, 1, 1, trim); R(18, 16 + B, 1, 1, trim); R(17, 17 + B, 1, 1, trim); if (o.bald) { for (let i = 0; i < 4; i++) R(12 + i * 2, 18 + B + (i === 0 || i === 3 ? 0 : 1), 1, 1, '#5a3418'); } }
  R(11, 22 + B, 10, 2, trim); R(11, 22 + B, 10, 1, shade(trim, 1.25)); if (!back) { R(16, 22 + B, 2, 2, gold); R(18, 24 + B, 1, 4, trim); }
  /* 头 */
  R(15, 14 + B, 3, 1, sD);
  if (back) { if (o.bald) { R(12, 5 + B, 8, 8, skin); R(13, 13 + B, 6, 1, skin); R(12, 5 + B, 2, 8, sD); R(16, 5 + B, 2, 1, sL); } else { R(12, 5 + B, 8, 9, hair); R(11, 7 + B, 10, 5, hair); R(13, 14 + B, 6, 6 + (sw ? 1 : 0), hair); R(14, 6 + B, 2, 1, hL); R(15, 15 + B, 1, 4, hL); } }
  else {
    R(13, 7 + B, 7, 6, skin); R(14, 13 + B, 5, 1, skin); R(13, 8 + B, 1, 5, sD); R(19, 9 + B, 1, 3, sL);
    if (o.bald) { R(12, 5 + B, 8, 3, skin); R(13, 4 + B, 6, 1, skin); R(12, 6 + B, 1, 3, sD); R(16, 5 + B, 2, 1, sL); R(15, 6 + B, 1, 1, sD); R(17, 6 + B, 1, 1, sD); }
    else { R(12, 5 + B, 8, 3, hair); R(13, 4 + B, 6, 1, hair); R(11, 6 + B, 2, 6, hair); R(13, 8 + B, 2, 1, hair); R(19, 7 + B, 1, 2, hair); R(15, 5 + B, 3, 1, hL); }
    R(15, 10 + B, 1, 2, eye); R(18, 10 + B, 1, 2, eye); R(15, 9 + B, 1, 1, sD); R(18, 9 + B, 1, 1, sD); R(16, 12 + B, 2, 1, '#b8705e');
  }
  if (!o.bald) { R(15, 1 + B, 3, 3, hair); R(16, 1 + B, 1, 1, hL); R(14, 4 + B, 5, 1, trim); }
  if (o.band) R(12, 7 + B, 8, 1, trim);
  /* 兵器：从手的位置沿 (dx,dy) 方向画 */
  const W = (hx, hy, dx, dy) => {
    const steel = '#dfe8ee', stD = '#8f9ca8', wood = '#7a4c22';
    switch (o.weapon) {
      case 'sword': ln(hx - dx * 2, hy - dy * 2, dx, dy, 3, '#3a2616'); R(Math.round(hx + dx), Math.round(hy + dy) - (dx ? 1 : 0), dx ? 1 : 3, dx ? 3 : 1, gold); ln(hx + dx * 2, hy + dy * 2, dx, dy, 13, steel); ln(hx + dx * 2 + (dy ? 1 : 0), hy + dy * 2 + (dy ? 0 : 1), dx, dy, 11, stD); break;
      case 'saber': ln(hx - dx, hy - dy, dx, dy, 3, '#2a1c14'); ln(hx + dx * 2, hy + dy * 2, dx, dy, 12, steel, 2); ln(hx + dx * 2 + (dy ? 2 : 0), hy + dy * 2 + (dy ? 0 : 2), dx, dy, 10, stD); break;
      case 'staff': ln(hx - dx * 8, hy - dy * 8, dx, dy, 26, wood, 2); ln(hx - dx * 8, hy - dy * 8, dx, dy, 2, gold, 2); ln(hx + dx * 16, hy + dy * 16, dx, dy, 2, gold, 2); break;
      case 'whisk': ln(hx, hy, dx, dy, 7, wood); R(Math.round(hx + dx * 7), Math.round(hy + dy * 7), 1, 1, gold); for (let i = 0; i < 3; i++) ln(hx + dx * 8 + (i - 1) * (dy ? 1 : 0), hy + dy * 8 + (i - 1) * (dx ? 1 : 0), dx * .6 + .4, dy * .5 + .7, 5, '#f6f6f0'); break;
      case 'dart': R(hx, hy - 1, 2, 2, '#ff9ecb'); R(hx + 1, hy - 2, 1, 1, '#ffd0e4'); break;
      case 'bow': for (let i = -6; i <= 6; i++) R(hx + 3 - Math.round(i * i / 12), hy + i, 1, 1, wood); ln(hx, hy - 6, 0, 1, 13, '#e8e8dc'); break;
      case 'cane': ln(hx, hy - 3, dx * .15, 1, 17, '#5a3a1e'); R(hx - 1, hy - 4, 3, 2, '#5a3a1e'); break;
      case 'hammer': ln(hx, hy, dx, dy, 9, wood); R(Math.round(hx + dx * 8) - 1, Math.round(hy + dy * 8) - 2, 5, 4, '#6a6a70'); R(Math.round(hx + dx * 8) - 1, Math.round(hy + dy * 8) - 2, 5, 1, '#9a9aa0'); break;
    }
  };
  /* 近侧手臂 */
  if (atk < 0) { const ax = 21 + (sw > 0 ? 1 : 0); R(ax, 16 + B, 3, 7, robe); R(ax + 1, 16 + B, 1, 6, rL); R(ax, 22 + B, 3, 1, trim); R(ax, 23 + B, 2, 2, skin); if (o.weapon === 'cane') W(ax + 1, 24 + B, 1, 1); else W(ax + 1, 23 + B, .15, -1); }
  else if (atk === 0) { R(21, 15, 3, 3, robe); R(22, 11, 3, 5, robe); R(23, 11, 1, 5, rL); R(22, 10, 3, 1, trim); R(23, 8, 2, 2, skin); W(23, 8, -.55, -.85); }
  else if (atk === 1) { R(21, 16, 7, 3, robe); R(21, 16, 6, 1, rL); R(27, 16, 1, 3, trim); R(28, 16, 2, 2, skin); W(29, 17, 1, 0); if (o.weapon !== 'bow' && o.weapon !== 'dart' && o.weapon && o.weapon !== 'none') { for (let i = 0; i < 16; i++) { const a = -2.2 + i * .13; R(Math.round(26 + Math.cos(a) * 17), Math.round(19 + Math.sin(a) * 15), 1 + (i > 8 ? 1 : 0), 1, i > 10 ? '#ffffff' : '#cfe6f4'); } } }
  else { R(21, 16, 3, 3, robe); R(22, 18, 3, 3, robe); R(23, 20, 3, 3, robe); R(22, 16, 1, 3, rL); R(24, 23, 3, 1, trim); R(25, 24, 2, 2, skin); W(26, 25, .8, .6); }
  pixelize(c, true); return c;
}
function drawHuman(x, y, o) {
  const big = (o.s || 1) >= 1.4 ? 2 : 1, fr = o.atk >= 0 ? 4 + Math.min(2, o.atk * 3 | 0) : o.moving ? (((o.walk || 0) / 1.25 | 0) % 4 + 4) % 4 : 0;
  const c = pixHuman(o, !!o.back, fr), f = o.face || 1;
  if (typeof LG !== 'undefined' && g === LG) { const X = Math.round(x * sT[0] + sT[4]), Y = Math.round(y * sT[3] + sT[5]); g.setTransform(1, 0, 0, 1, X, Y); g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(0, 0, 9 * big, 3.5 * big, 0, 0, TAU); g.fill(); g.setTransform(f * big, 0, 0, big, X, Y); g.drawImage(c, -24, -42); setS(); }
  else { g.imageSmoothingEnabled = false; g.save(); g.translate(x, y); g.scale(f, 1); g.drawImage(c, -24, -42); g.restore(); }
}
/* 怪物：人形用像素精灵；走兽飞禽把矢量画按帧烘成像素精灵 */
function drawMonBody(m, x, y) {
  const T = m.T;
  if (T.look === 'human') { drawHuman(x, y, { robe: T.color, trim: T.trim || '#222222', weapon: T.weapon, face: m.face, back: m.back, band: T.weapon === 'saber' && !T.boss, walk: m.walk, moving: G.time - (m.mv || -9) < .12, atk: m.atkAnim < 1 ? m.atkAnim : -1, s: T.s || 1, skin: T.skin, hair: T.hair, bald: T.bald }); return; }
  const fly = T.look === 'bat' || T.look === 'ghost' || T.look === 'snake', f = ((fly ? G.time * 7 : m.walk * 1.3) | 0) % 6, key = 'm' + m.t + f + (m.aggro ? 'a' : '');
  let sp = SPR[key];
  if (!sp) { const tm = G.time; G.time = f * .37; const fake = { T, t: m.t, face: 1, walk: f * TAU / 6, atkAnim: 1, aggro: m.aggro, size: m.size }; sp = sprite(key, 128, 112, 64, 92, () => drawMonVec(fake, 0, 0)); G.time = tm; }
  groundShadow(x, y, 16 * (T.s || 1), 6 * (T.s || 1)); drawSpr(sp, x, y, 1, m.face);
}

/* ================= 走兽 ================= */
function drawBeast(x, y, o, kind) {
  const s = o.s || 1, w = o.walk || 0, st = Math.sin(w), col = o.color, dk = shade(col, .62), lt = shade(col, 1.2);
  softShadow(x, y, 20 * s, 7 * s, .36);
  g.save(); g.translate(x, y); g.scale((o.face || 1) * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  const bg = g.createLinearGradient(0, -24, 0, -4); bg.addColorStop(0, lt); bg.addColorStop(.55, col); bg.addColorStop(1, dk);
  if (kind === 'rabbit') {
    const hop = Math.abs(st) * 3; g.translate(0, -hop);
    g.fillStyle = dk; g.beginPath(); g.ellipse(-5, -3, 5, 3, 0, 0, TAU); g.fill();
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -8, 9.5, 7, -.15, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(-9, -9, 2.8, 0, TAU); g.fill();
    g.fillStyle = bg; g.beginPath(); g.ellipse(8, -13, 5.2, 4.6, 0, 0, TAU); g.fill(); g.stroke();
    for (const [ex, er] of [[6, -.25], [9, .15]]) { g.save(); g.translate(ex, -17); g.rotate(er); g.fillStyle = col; g.beginPath(); g.ellipse(0, -6, 1.9, 6.5, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#e8b0b0'; g.beginPath(); g.ellipse(0, -6, .8, 4.5, 0, 0, TAU); g.fill(); g.restore(); }
    g.fillStyle = '#3a0a0a'; g.beginPath(); g.arc(10, -13.5, 1, 0, TAU); g.fill(); g.fillStyle = dk; g.beginPath(); g.ellipse(5, -2, 3.4, 2, 0, 0, TAU); g.fill();
    g.restore(); return;
  }
  const big = kind === 'boar', legL = big ? 9 : 12, bodyY = big ? -15 : -17;
  const leg = (lx, ph, c) => { const k = ph * 4.5; g.strokeStyle = c; g.lineWidth = big ? 4.4 : 3.4; g.beginPath(); g.moveTo(lx, bodyY + 4); g.lineTo(lx + k * .4 - 1, bodyY + 4 + legL * .5); g.lineTo(lx + k, -1); g.stroke(); g.fillStyle = '#1c1512'; g.beginPath(); g.ellipse(lx + k + 1, -1, 2.4, 1.5, 0, 0, TAU); g.fill(); };
  leg(-10, -st, dk); leg(9, st, dk);
  if (kind === 'fox') { g.save(); g.translate(-13, bodyY - 2); g.rotate(-.5 + st * .15); g.fillStyle = col; g.beginPath(); g.ellipse(-10, 0, 12, 5.5, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); g.fillStyle = '#fff6ea'; g.beginPath(); g.ellipse(-18, 0, 5, 4, 0, 0, TAU); g.fill(); g.restore(); }
  else if (kind === 'wolf') { g.save(); g.translate(-14, bodyY - 1); g.rotate(.5 + st * .12); g.fillStyle = dk; g.beginPath(); g.ellipse(-7, 0, 9, 3.4, 0, 0, TAU); g.fill(); g.restore(); }
  else { g.strokeStyle = dk; g.lineWidth = 2; g.beginPath(); g.moveTo(-15, bodyY - 2); g.quadraticCurveTo(-20, bodyY - 8, -18, bodyY - 3); g.stroke(); }
  g.fillStyle = bg; g.beginPath(); g.ellipse(-1, bodyY, big ? 17 : 15.5, big ? 10.5 : 7.6, 0, 0, TAU); g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke();
  if (kind !== 'boar') { g.fillStyle = shade(col, 1.35); g.beginPath(); g.ellipse(2, bodyY + 4.5, 10, 2.8, 0, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .8; g.beginPath(); for (let i = -10; i <= 8; i += 3) { g.moveTo(i, bodyY - 5 + Math.abs(i) * .15); g.lineTo(i - 2.4, bodyY - 1.5); } g.stroke();
  leg(-6, st, col); leg(12, -st, col);
  if (big) { g.fillStyle = '#2a1c14'; g.beginPath(); for (let i = -9; i <= 9; i += 3) { g.moveTo(i, bodyY - 9); g.lineTo(i + 1.5, bodyY - 14); g.lineTo(i + 3, bodyY - 9); } g.fill(); }
  /* 头 */
  const hx = big ? 17 : 15, hy = bodyY - (big ? 1 : 5);
  g.fillStyle = bg; g.beginPath(); g.ellipse(hx, hy, big ? 8 : 6.8, big ? 7 : 5.8, .2, 0, TAU); g.fill(); g.strokeStyle = INK; g.stroke();
  poly([hx + 3, hy - 2.5, hx + (big ? 11 : 12), hy + .5, hx + (big ? 11 : 11), hy + 3.4, hx + 2, hy + 4], col, INK);
  g.fillStyle = '#16100c'; g.beginPath(); g.arc(hx + 11.4, hy + 1.4, 1.4, 0, TAU); g.fill();
  if (kind === 'fox') poly([hx + 3, hy + 1, hx + 11, hy + 2.2, hx + 4, hy + 4.4], '#fff6ea');
  if (big) { poly([hx + 7, hy + 3, hx + 10.5, hy - 4, hx + 9.5, hy + 3.4], '#f4efe0', INK); }
  else { poly([hx - 4.5, hy - 3.5, hx - 3, hy - 12, hx + .5, hy - 5], dk, INK); poly([hx - .5, hy - 4.5, hx + 2.2, hy - 12.5, hx + 4.5, hy - 4.5], col, INK); }
  g.fillStyle = o.red ? '#ff5a3a' : '#f0d060'; g.beginPath(); g.ellipse(hx + 3.4, hy - 1.2, 1.5, 1.1, .3, 0, TAU); g.fill(); g.fillStyle = '#100'; g.beginPath(); g.arc(hx + 3.6, hy - 1.2, .6, 0, TAU); g.fill();
  if (o.red && kind !== 'boar') { g.fillStyle = '#fff'; poly([hx + 7, hy + 3.4, hx + 7.8, hy + 5.4, hx + 8.6, hy + 3.4], '#fff'); }
  g.restore();
}

/* ================= 树木山石（精灵） ================= */
function foliage(R, cx, cy, rad, cols, n) {
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) {
    const a = R() * TAU, r = Math.sqrt(R()) * rad * (1 - pass * .16); let px = cx + Math.cos(a) * r - pass * rad * .1, py = cy + Math.sin(a) * r * .82 - pass * rad * .13;
    g.fillStyle = cols[pass]; g.globalAlpha = pass ? .85 : 1; g.beginPath(); g.ellipse(px, py, rad * (.24 - pass * .035), rad * (.14 - pass * .02), R() * 3.14, 0, TAU); g.fill();
  } g.globalAlpha = 1;
}
const TREE_COLS = { tree: ['#1e4a2a', '#2f6b3a', '#4a8f4e', '#86c070'], peach: ['#a85a7a', '#d98aa8', '#f2b4cc', '#fde2ec'], maple: ['#7a2a18', '#b5452a', '#dc6e2e', '#f4b050'] };
function treeSprite(type, v) {
  return sprite(type + v, 130, 150, 65, 140, () => {
    const R = rng(v * 97 + type.length * 13), cols = TREE_COLS[type], lean = (R() - .5) * 10;
    const tg = g.createLinearGradient(-6, 0, 6, 0); tg.addColorStop(0, '#2e2018'); tg.addColorStop(.5, '#6a4a34'); tg.addColorStop(1, '#3e2c20');
    g.fillStyle = tg; g.beginPath(); g.moveTo(-7, 0); g.quadraticCurveTo(-3, -22, -3.5 + lean * .4, -52); g.lineTo(3.5 + lean * .4, -52); g.quadraticCurveTo(3, -22, 8, 0); g.quadraticCurveTo(0, 3, -7, 0); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = .8; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-3 + i * 1.5, -4 - R() * 10); g.lineTo(-2.5 + i * 1.3 + lean * .2, -30 - R() * 14); g.stroke(); }
    const cl = [[-22, -66, 20], [22, -64, 19], [0, -92, 22], [-14, -84, 18], [16, -86, 17], [0, -70, 20]];
    g.strokeStyle = '#4a3426'; g.lineWidth = 3; for (const c of cl.slice(0, 3)) { g.beginPath(); g.moveTo(lean * .4, -50); g.quadraticCurveTo(c[0] * .4, -58, c[0] * .8 + lean, c[1] + 6); g.stroke(); }
    for (const c of cl) foliage(R, c[0] + lean, c[1], c[2], cols, 46);
    if (type === 'peach') { g.fillStyle = '#fff6fa'; for (let i = 0; i < 40; i++) { const a = R() * TAU, r = R() * 36; g.beginPath(); g.arc(lean + Math.cos(a) * r, -78 + Math.sin(a) * r * .8, .9 + R(), 0, TAU); g.fill(); } }
  });
}
function pineSprite(v, snow) {
  return sprite('pine' + v + (snow ? 's' : ''), 110, 160, 55, 150, () => {
    const R = rng(v * 31 + 7); const tg = g.createLinearGradient(-5, 0, 5, 0); tg.addColorStop(0, '#2a1c14'); tg.addColorStop(.5, '#5e4230'); tg.addColorStop(1, '#33241a');
    poly([-5, 0, -2.5, -120, 2.5, -120, 6, 0], tg);
    for (let i = 0; i < 6; i++) {
      const yy = -30 - i * 18, hw = 38 - i * 5.4;
      for (const [c, off] of [['#16382a', 0], ['#24523a', -3], ['#3a7556', -6]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, yy - 24); for (let k = 0; k <= 10; k++) { const px = -hw + k * hw / 5, py = yy + (k % 2 ? 5 : 0) + Math.abs(px) * .12 + off * .2; g.lineTo(px * (1 + off * .012) + off * .6, py + off); } g.closePath(); g.fill(); }
      g.strokeStyle = 'rgba(10,30,20,.4)'; g.lineWidth = .7; g.beginPath(); for (let k = 0; k < 16; k++) { const px = (R() - .5) * hw * 1.6; g.moveTo(px, yy - 4 - R() * 10); g.lineTo(px + (px > 0 ? 3 : -3), yy + 2); } g.stroke();
      if (snow) { g.fillStyle = 'rgba(250,252,255,.92)'; g.beginPath(); g.moveTo(0, yy - 25); g.quadraticCurveTo(hw * .7, yy - 10, hw * .62, yy - 3); g.quadraticCurveTo(0, yy - 12, -hw * .62, yy - 3); g.quadraticCurveTo(-hw * .7, yy - 10, 0, yy - 25); g.fill(); }
    }
  });
}
function bambooSprite(v) {
  return sprite('bamboo' + v, 100, 160, 50, 152, () => {
    const R = rng(v * 53 + 3), n = 4 + (v % 3);
    for (let i = 0; i < n; i++) {
      const bx = (i - (n - 1) / 2) * 7 + (R() - .5) * 4, ln = (R() - .5) * 22, hh = 100 + R() * 44, wd = 3 + R() * 1.6, segs = 7;
      for (let k = 0; k < segs; k++) { const y0 = -hh * k / segs, y1 = -hh * (k + 1) / segs + 1, x0 = bx + ln * (k / segs) * (k / segs), x1 = bx + ln * ((k + 1) / segs) * ((k + 1) / segs); const gr = g.createLinearGradient(x0 - wd, 0, x0 + wd, 0); gr.addColorStop(0, '#3e7434'); gr.addColorStop(.45, '#8ccf62'); gr.addColorStop(1, '#4f8e3e'); g.strokeStyle = gr; g.lineWidth = wd; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#2c5a28'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 - wd / 2 - .5, y0); g.lineTo(x0 + wd / 2 + .5, y0); g.stroke();
        if (k >= 3) for (let l = 0; l < 3; l++) { const dir = R() < .5 ? -1 : 1, ax = x1, ay = y1 + R() * 6, len = 12 + R() * 12, an = (R() - .2) * .9; g.fillStyle = R() < .5 ? '#5aa046' : '#7cc45c'; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax + dir * len * .5, ay - 4 + an * 6, ax + dir * len, ay + 4 + an * 10); g.quadraticCurveTo(ax + dir * len * .5, ay + 2 + an * 6, ax, ay); g.fill(); } }
    }
  });
}
function rockSprite(v, cave, snow) {
  return sprite('rock' + v + (cave ? 'c' : '') + (snow ? 's' : ''), 80, 64, 40, 54, () => {
    const R = rng(v * 71 + 5), c0 = cave ? '#4c5364' : '#8c8a82', j = () => (R() - .5) * 5;
    const p = [-26 + j(), 0, -22 + j(), -18 + j(), -8 + j(), -32 + j(), 12 + j(), -28 + j(), 25 + j(), -12 + j(), 27, 0, 0, 4];
    poly(p, shade(c0, .55), null);
    poly([p[2], p[3], p[4], p[5], p[6], p[7], 4 + j(), -12 + j(), -12 + j(), -8 + j()], shade(c0, 1.18));
    poly([p[0], p[1], p[2], p[3], -12, -8, -10, 2], shade(c0, .86)); poly([-12, -8, 4, -12, 8, 3, -10, 2], c0);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .8; g.beginPath(); g.moveTo(4, -12); g.lineTo(8 + j(), -2); g.moveTo(-8, -30); g.lineTo(-5, -20); g.moveTo(12, -27); g.lineTo(15, -14); g.stroke();
    if (snow) { g.fillStyle = 'rgba(250,252,255,.9)'; g.beginPath(); g.ellipse(1, -27, 15, 5, -.1, 0, TAU); g.fill(); }
    else if (!cave) { g.fillStyle = 'rgba(80,130,60,.7)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(-20 + R() * 16, -6 - R() * 12, 2.6, 1.5, 0, 0, TAU); g.fill(); } g.strokeStyle = '#4c7a3a'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < 6; i++) { const bx = -26 + R() * 52; g.moveTo(bx, 2); g.lineTo(bx + (R() - .5) * 5, -6 - R() * 5); } g.stroke(); }
  });
}

/* ================= 房屋（精灵） ================= */
const SIGNS = ['酒', '茶', '當', '藥', '棧', '布', '米', '書'];
function drawHouseArt(d) {
  const x = 0, y = 0, hw = d.hw || 70, hd = d.hd || 45, H = (d.H || 50) + (d.two ? 40 : 0), Rr = d.R || 36, o = d.palace ? 20 : 12, pal = ROOFS[d.c], wl = d.wall || (d.c === 1 ? '#e4d6b6' : '#ebe4d2'), wr = shade(wl, .7), z0 = d.palace ? 10 : 0, tim = d.palace ? '#5a1612' : '#5a3c28';
  const W = (x0, x1, za, zb, col) => quad([I(x0, y + hd, za), I(x1, y + hd, za), I(x1, y + hd, zb), I(x0, y + hd, zb)], col);
  const E = (y0, y1, za, zb, col) => quad([I(x + hw, y0, za), I(x + hw, y1, za), I(x + hw, y1, zb), I(x + hw, y0, zb)], col);
  const line = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  if (d.palace) { box(x - hw - 30, y - hd - 26, x + hw + 30, y + hd + 30, 0, 10, '#d2cab4'); for (let i = 0; i < 3; i++) box(x - 34 - i * 4, y + hd + 30 + i * 8, x + 34 + i * 4, y + hd + 38 + i * 8, 0, 7 - i * 3, '#c4bca6'); }
  /* 墙 */
  W(x - hw, x + hw, z0, H, wl); quad([I(x + hw, y + hd, z0), I(x + hw, y - hd, z0), I(x + hw, y - hd, H), I(x + hw, y, H + Rr), I(x + hw, y + hd, H)], wr);
  W(x - hw, x + hw, z0, z0 + 14, 'rgba(90,70,50,.16)'); W(x - hw, x + hw, z0, z0 + 7, d.palace ? '#8e8878' : '#857a6a'); E(y + hd, y - hd, z0, z0 + 7, '#5e564a');
  if (d.palace) {
    W(x - hw, x + hw, z0 + 7, H - 14, '#a02c24'); for (let cx = -hw; cx <= hw; cx += 38) { W(x + cx - 4.5, x + cx + 4.5, z0, H, '#701410'); W(x + cx - 4.5, x + cx - 2.5, z0, H, '#8a2a20'); }
    for (let cx = -hw + 19; cx < hw; cx += 38) { if (Math.abs(cx) < 30) continue; W(x + cx - 12, x + cx + 12, z0 + 22, H - 22, '#e8d49a'); for (let k = -8; k <= 8; k += 4) W(x + cx + k - .5, x + cx + k + .5, z0 + 22, H - 22, '#701410'); }
    W(x - 24, x + 24, z0, 60, '#4a120e'); W(x - 1, x + 1, z0, 60, '#d0a850'); for (const dx of [-14, 14]) for (let zz = 22; zz < 56; zz += 10) { const p = I(x + dx, y + hd, zz); g.fillStyle = '#d0a850'; g.beginPath(); g.arc(p[0], p[1], 1.4, 0, TAU); g.fill(); }
    W(x - hw, x + hw, H - 14, H - 5, '#245a78'); W(x - hw, x + hw, H - 9, H - 7, '#d0a850');
  } else {
    for (const tx of [-hw, -hw / 3, hw / 3, hw - 4]) W(x + tx, x + tx + 4, z0, H, tim); W(x - hw, x + hw, H - 5, H, tim); W(x - hw, x + hw, 40, 43, tim);
    W(x - 13, x + 13, 0, 38, '#3a2418'); W(x - 11, x - .7, 0, 36, '#6e3a26'); W(x + .7, x + 11, 0, 36, '#6e3a26'); W(x - 15, x + 15, 0, 3, '#6a6256');
    for (const wx of [-45, 45]) { W(x + wx - 13, x + wx + 13, 15, 38, tim); W(x + wx - 11, x + wx + 11, 17, 36, '#ecd9a0'); for (let k = -7; k <= 7; k += 3.6) W(x + wx + k - .5, x + wx + k + .5, 17, 36, '#7a5236'); W(x + wx - 11, x + wx + 11, 25.6, 26.8, '#7a5236'); }
    if (d.two) { quad([I(x - hw - 9, y + hd + 15, 43), I(x + hw + 9, y + hd + 15, 43), I(x + hw + 9, y + hd, 56), I(x - hw - 9, y + hd, 56)], pal[0]); quad([I(x - hw - 9, y + hd + 15, 40), I(x + hw + 9, y + hd + 15, 40), I(x + hw + 9, y + hd + 15, 43), I(x - hw - 9, y + hd + 15, 43)], pal[1]); for (const wx of [-45, 0, 45]) { W(x + wx - 12, x + wx + 12, 62, 82, tim); W(x + wx - 10, x + wx + 10, 64, 80, '#ecd9a0'); for (let k = -6.4; k <= 6.4; k += 3.2) W(x + wx + k - .5, x + wx + k + .5, 64, 80, '#7a5236'); } }
    /* 山墙木构 */
    E(y + hd, y - hd, H - 4, H, shade(tim, .8)); const kp0 = I(x + hw, y, H), kp1 = I(x + hw, y, H + Rr - 4); line(kp0, kp1, shade(tim, .8), 3); const rw = I(x + hw, y, H * .55); g.fillStyle = '#3a2a20'; g.beginPath(); g.ellipse(rw[0], rw[1], 5, 7, 0, 0, TAU); g.fill(); g.strokeStyle = tim; g.lineWidth = 1.4; g.stroke();
  }
  /* 屋顶：分行瓦垄 + 檐口 + 翘角 */
  const ez = H - 8, rz = H + Rr, rows = 6;
  for (let r = 0; r < rows; r++) { const t0 = r / rows, t1 = (r + 1) / rows, ya = y + hd + o - (hd + o) * t0, yb = y + hd + o - (hd + o) * t1, za = ez + (rz - ez) * t0, zb = ez + (rz - ez) * t1; quad([I(x - hw - o, ya, za), I(x + hw + o, ya, za), I(x + hw + o, yb, zb), I(x - hw - o, yb, zb)], shade(pal[0], .86 + r * .05 + (r % 2) * .04)); }
  g.strokeStyle = shade(pal[1], .9); g.lineWidth = 1.5; g.beginPath(); for (let tx = -hw - o + 6; tx <= hw + o - 2; tx += 7) { const a = I(x + tx, y + hd + o, ez), b = I(x + tx, y, rz); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = .7; g.beginPath(); for (let tx = -hw - o + 8; tx <= hw + o - 2; tx += 7) { const a = I(x + tx, y + hd + o, ez), b = I(x + tx, y, rz); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
  quad([I(x - hw - o, y + hd + o, ez - 4), I(x + hw + o, y + hd + o, ez - 4), I(x + hw + o, y + hd + o, ez), I(x - hw - o, y + hd + o, ez)], pal[1]);
  quad([I(x + hw + o, y + hd + o, ez - 4), I(x + hw + o, y, rz - 4), I(x + hw + o, y, rz), I(x + hw + o, y + hd + o, ez)], shade(pal[1], .8));
  for (const sd of [-1, 1]) { const ex = x + sd * (hw + o); quad([I(ex, y + hd + o, ez - 4), I(ex + sd * 9, y + hd + o + 5, ez + 9), I(ex, y + hd + o - 12, ez + 3)], pal[1]); }
  if (d.snow) { for (let r = 2; r < rows; r++) { const t0 = r / rows, ya = y + hd + o - (hd + o) * t0, za = ez + (rz - ez) * t0; quad([I(x - hw - o, ya, za), I(x + hw + o, ya, za), I(x + hw + o, y, rz), I(x - hw - o, y, rz)], 'rgba(255,255,255,.3)'); } }
  const r1 = I(x - hw - o, y, rz), r2 = I(x + hw + o, y, rz); line(r1, r2, pal[1], 6.5); line([r1[0], r1[1] - 2], [r2[0], r2[1] - 2], pal[2], 2.2);
  for (const [p, sd] of [[r1, -1], [r2, 1]]) { g.fillStyle = pal[1]; g.beginPath(); g.moveTo(p[0], p[1] + 3); g.quadraticCurveTo(p[0] + sd * 9, p[1] - 2, p[0] + sd * 5, p[1] - 12); g.quadraticCurveTo(p[0] + sd * 1, p[1] - 6, p[0] - sd * 4, p[1] - 3); g.closePath(); g.fill(); }
  if (d.palace) { const p = I(x, y + hd + o, H - 2); g.fillStyle = '#16264a'; g.fillRect(p[0] - 34, p[1] + 2, 68, 20); g.strokeStyle = '#d0a850'; g.lineWidth = 1.5; g.strokeRect(p[0] - 34, p[1] + 2, 68, 20); g.fillStyle = '#f2cc66'; g.fillRect(p[0] - 24, p[1] + 9, 48, 6); }
  else if (d.var) {
    for (const dx of [-20, 20]) { const p = I(x + dx, y + hd + 3, 40); line(p, [p[0], p[1] + 5], '#3a2a1a', 1); g.fillStyle = '#c8372a'; g.beginPath(); g.ellipse(p[0], p[1] + 10, 4.2, 5.4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,220,150,.6)'; g.beginPath(); g.ellipse(p[0] - 1, p[1] + 9, 1.4, 3, 0, 0, TAU); g.fill(); g.fillStyle = '#d0a850'; g.fillRect(p[0] - 2.4, p[1] + 4.4, 4.8, 1.4); g.fillRect(p[0] - 2.4, p[1] + 14.6, 4.8, 1.4); }
    if (d.city) { const p = I(x - hw + 14, y + hd + 10, H - 14); line([p[0], p[1] - 4], [p[0] + 12, p[1] - 4], '#3a2a1a', 1.6); g.fillStyle = ['#8a2a22', '#2a4a6a', '#3a5a3a'][d.c % 3]; g.fillRect(p[0] + 1, p[1] - 3, 13, 30); g.fillStyle = '#f2e2b0'; g.fillRect(p[0] + 4, p[1] + 3, 7, 2); g.fillRect(p[0] + 4, p[1] + 9, 7, 6); g.fillRect(p[0] + 4, p[1] + 19, 7, 2); }
  }
}
function houseSprite(d) {
  if (d.palace) return sprite('palace', 800, 580, 400, 440, () => drawHouseArt(d));
  const vr = d.v % 2; return sprite(`h${d.c}${d.two ? 't' : ''}${d.snow ? 's' : ''}${vr}${d.city ? 'c' : ''}${vr ? d.v % 8 : ''}`, 320, 330, 160, 246, () => drawHouseArt(Object.assign({}, d, { var: vr })));
}

/* drawDecor 先问这里；处理了就返回 true */
function drawDecorArt(d) {
  const x = d.sx, y = d.sy, s = d.s;
  switch (d.type) {
    case 'house': { const hw = d.hw || 70, hd = d.hd || 45; quad([I(d.x - hw - 4, d.y - hd - 4), I(d.x + hw + 26, d.y - hd - 4), I(d.x + hw + 26, d.y + hd + 26), I(d.x - hw - 4, d.y + hd + 26)], 'rgba(0,0,0,.25)'); drawSpr(houseSprite(d), x, y, 1); if (d.palace) label(x, y - 250, '凌云殿', '#f2cc66', 15); return true; }
    case 'tree': case 'peach': case 'maple': groundShadow(x + 6, y, 30, 11); drawSpr(treeSprite(d.type, d.v % 4), x, y, 1, d.v & 4 ? -1 : 1); return true;
    case 'pine': groundShadow(x + 5, y, 26, 10); drawSpr(pineSprite(d.v % 3, d.snow), x, y, 1); return true;
    case 'bamboo': groundShadow(x + 3, y, 18, 7); drawSpr(bambooSprite(d.v % 5), x, y, 1, d.v & 8 ? -1 : 1); return true;
    case 'rock': groundShadow(x, y, 28, 10); drawSpr(rockSprite(d.v % 4, d.cave, d.snow), x, y, 1, d.v & 4 ? -1 : 1); return true;
  }
  return false;
}

/* ================= 地面质感 ================= */
function groundPolish(c, d, rnd) {
  const R = (a, b) => a + rnd() * (b - a), w = d.w, h = d.h, rw = d.roadW || 60;
  c.lineCap = 'round';
  /* 土路：边缘毛糙、车辙、碎石 */
  if (d.theme !== 'city') for (const rd of d.roads) for (let i = 0; i < rd.length - 1; i++) {
    const a = rd[i], b = rd[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    for (let t = 0; t < L; t += 9) { const px = a[0] + (b[0] - a[0]) * t / L, py = a[1] + (b[1] - a[1]) * t / L;
      for (const sd of [-1, 1]) { c.fillStyle = rnd() < .5 ? d.ground[0] : d.ground[2]; c.globalAlpha = .75; c.beginPath(); c.ellipse(px + nx * sd * (rw / 2 + R(-5, 3)), py + ny * sd * (rw / 2 + R(-5, 3)), R(5, 12), R(3, 7), R(0, 3), 0, TAU); c.fill(); }
      c.globalAlpha = .13; c.fillStyle = '#3a2a18'; for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(px + nx * sd * rw * .2 + R(-2, 2), py + ny * sd * rw * .2 + R(-2, 2), 5, 3, 0, 0, TAU); c.fill(); }
      if (rnd() < .5) { c.globalAlpha = .5; c.fillStyle = rnd() < .5 ? '#8a8072' : '#5e5648'; c.beginPath(); c.ellipse(px + nx * R(-rw / 2, rw / 2), py + ny * R(-rw / 2, rw / 2), R(1.2, 3.4), R(1, 2.4), 0, 0, TAU); c.fill(); }
    }
  }
  c.globalAlpha = 1;
  if (d.theme === 'city') { /* 石板：每块深浅不一，主街加边线 */
    for (let y = 0; y < h; y += 40) for (let x = (y / 40 % 2) * 30; x < w; x += 60) { const v = rnd(); if (v < .5) { c.fillStyle = v < .25 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.07)'; c.fillRect(x + 1, y + 1, 58, 38); } if (rnd() < .06) { c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + R(5, 50), y + 2); c.lineTo(x + R(5, 50), y + 38); c.stroke(); } }
    for (const rd of d.roads) for (const sd of [-1, 1]) { c.strokeStyle = 'rgba(60,50,40,.35)'; c.lineWidth = 3; c.beginPath(); rd.forEach((p, i) => { const q = rd[Math.min(i + 1, rd.length - 1)], pr = rd[Math.max(i - 1, 0)], dx = q[0] - pr[0], dy = q[1] - pr[1], L = Math.hypot(dx, dy) || 1, px = p[0] - dy / L * sd * rw / 2, py = p[1] + dx / L * sd * rw / 2; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); }
  }
  if (d.theme === 'grass') { /* 草丛与野花 */
    for (let i = 0, n = w * h / 900; i < n; i++) { const x = R(0, w), y = R(0, h), k = rnd(); c.strokeStyle = k < .4 ? 'rgba(30,70,34,.55)' : k < .8 ? 'rgba(120,170,84,.5)' : 'rgba(190,200,110,.45)'; c.lineWidth = 1.1; c.beginPath(); for (let b = -2; b <= 2; b++) { c.moveTo(x + b * 1.6, y); c.quadraticCurveTo(x + b * 2.4, y - 5, x + b * 3.4 + R(-1, 1), y - R(6, 11)); } c.stroke(); }
    for (let i = 0, n = w * h / 26000; i < n; i++) { const x = R(0, w), y = R(0, h), col = ['#fff3c0', '#ffd0e0', '#e8e0ff', '#ffe08a'][rnd() * 4 | 0]; for (let k = 0; k < 5; k++) { c.fillStyle = col; c.beginPath(); c.arc(x + R(-9, 9), y + R(-6, 6), R(1.2, 2.2), 0, TAU); c.fill(); } }
  } else if (d.theme === 'dust' || d.theme === 'cave') { /* 裂纹与碎石 */
    c.strokeStyle = d.theme === 'cave' ? 'rgba(0,0,0,.35)' : 'rgba(60,40,20,.25)'; c.lineWidth = 1.2;
    for (let i = 0, n = w * h / 22000; i < n; i++) { let x = R(0, w), y = R(0, h); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += R(-16, 16); y += R(-10, 10); c.lineTo(x, y); } c.stroke(); }
    for (let i = 0, n = w * h / 3000; i < n; i++) { const x = R(0, w), y = R(0, h); c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x + 1, y + 1, 3.4, 2, 0, 0, TAU); c.fill(); c.fillStyle = d.theme === 'cave' ? '#5a6274' : '#9a8c74'; c.beginPath(); c.ellipse(x, y, R(1.4, 3.6), R(1, 2.4), R(0, 3), 0, TAU); c.fill(); }
    if (d.theme === 'dust') for (let i = 0, n = w * h / 5000; i < n; i++) { const x = R(0, w), y = R(0, h); c.strokeStyle = 'rgba(120,110,60,.5)'; c.lineWidth = 1; c.beginPath(); for (let b = -1; b <= 1; b++) { c.moveTo(x + b * 2, y); c.lineTo(x + b * 3.5, y - R(5, 9)); } c.stroke(); }
  }
  /* 逐像素噪点：去掉矢量的“塑料感” */
  try { const im = c.getImageData(0, 0, w, h), p = im.data; let sd = d.seed * 7919 | 0; for (let i = 0; i < p.length; i += 4) { sd = sd * 1664525 + 1013904223 | 0; const n = ((sd >>> 24) - 128) * .085; p[i] += n; p[i + 1] += n; p[i + 2] += n; } c.putImageData(im, 0, 0); } catch (e) { }
}
