'use strict';
/* 问剑江湖 · 美术：人物、走兽、树石、房屋、地面质感
   全部用代码绘制。树、石、房屋先画进离屏“精灵”缓存（2 倍分辨率），每帧只贴图。
   用到的 g / I / shade / rng / TAU / K 等定义在 game.js，调用时才取值。 */

const SPR = {};
function sprite(key, w, h, ax, ay, fn) {
  let s = SPR[key];
  if (!s) { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const old = g; g = c.getContext('2d'); g.scale(2, 2); g.translate(ax, ay); g.lineJoin = 'round'; g.lineCap = 'round'; fn(); g = old; s = SPR[key] = { c, w, h, ax, ay }; }
  return s;
}
function drawSpr(s, x, y, sc) { g.drawImage(s.c, x - s.ax * sc, y - s.ay * sc, s.w * sc, s.h * sc); }
function softShadow(x, y, rx, ry, a) { const gr = g.createRadialGradient(0, 0, rx * .15, 0, 0, rx); gr.addColorStop(0, `rgba(0,0,0,${a || .42})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(1, ry / rx); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore(); }
function poly(pts, fill, stroke) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } }
const INK = 'rgba(24,16,12,.55)';

/* ================= 人物 =================
   脚底为原点，身高约 66。o: robe trim skin hair bald weapon face(±1) back walk atk(0..1|-1) s band */
function drawWeapon(kind) {
  const L = (x0, x1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0); g.stroke(); };
  switch (kind) {
    case 'sword': { L(-5, 3, '#3a2616', 2.6); g.fillStyle = '#c9a24b'; g.fillRect(2.4, -3.6, 2, 7.2); const gr = g.createLinearGradient(0, -1.6, 0, 1.6); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, '#c4d2dc'); gr.addColorStop(1, '#7f8f9c'); poly([4.4, -1.5, 31, -1.1, 35, 0, 31, 1.1, 4.4, 1.5], gr, null); g.strokeStyle = '#b8402e'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-9, 3, -8, 8); g.stroke(); break; }
    case 'saber': { L(-4, 3, '#2a1c14', 2.8); g.fillStyle = '#8a6a2a'; g.fillRect(2.4, -3.2, 1.8, 6.4); const gr = g.createLinearGradient(0, -4, 0, 3); gr.addColorStop(0, '#8f9aa4'); gr.addColorStop(1, '#eef3f6'); poly([4, -1.2, 22, -3.6, 33, -5.2, 35, -1, 26, 2.4, 4, 2.2], gr, null); break; }
    case 'staff': L(-20, 36, '#7a4c22', 3); L(-20, -15, '#d0a850', 3.6); L(31, 36, '#d0a850', 3.6); L(-12, 28, 'rgba(255,255,255,.18)', 1); break;
    case 'whisk': L(-3, 15, '#5a3a1e', 2.2); g.fillStyle = '#c9a24b'; g.fillRect(14, -2, 2.4, 4); g.strokeStyle = 'rgba(245,245,240,.9)'; g.lineWidth = 1; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(16, 0); g.quadraticCurveTo(25, i * 2.2, 29 + Math.abs(i), i * 2 + 9); g.stroke(); } break;
    case 'dart': g.fillStyle = '#ff9ecb'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(3 + Math.cos(i * 1.257) * 3, Math.sin(i * 1.257) * 3, 2.6, 1.5, i * 1.257, 0, TAU); g.fill(); } g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(3, 0, 1.3, 0, TAU); g.fill(); break;
    case 'bow': g.strokeStyle = '#7a4c22'; g.lineWidth = 2.2; g.beginPath(); g.arc(-4, 0, 16, -1.15, 1.15); g.stroke(); g.strokeStyle = 'rgba(240,240,230,.8)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-4 + Math.cos(1.15) * 16, -Math.sin(1.15) * 16); g.lineTo(-4 + Math.cos(1.15) * 16, Math.sin(1.15) * 16); g.stroke(); break;
    case 'cane': L(-6, 24, '#5a3a1e', 2.6); g.fillStyle = '#5a3a1e'; g.beginPath(); g.arc(-6, -2, 3, 0, TAU); g.fill(); break;
    case 'hammer': L(-4, 20, '#5a3a1e', 2.6); g.fillStyle = '#5c5c62'; g.fillRect(18, -6, 8, 12); g.fillStyle = '#8a8a90'; g.fillRect(18, -6, 8, 3); break;
  }
}
function drawHuman(x, y, o) {
  const s = o.s || 1, f = o.face || 1, w = o.walk || 0, t = (typeof G !== 'undefined' && G.time) || 0, st = Math.sin(w), back = !!o.back;
  const robe = o.robe, dk = shade(robe, .6), lt = shade(robe, 1.14), trim = o.trim, skin = o.skin || '#f0cfae', hair = o.hair || '#1b1715';
  const atk = o.atk >= 0 ? o.atk : -1, by = Math.sin(t * 2.2 + x * .013) * .5 - Math.abs(st) * 1.1, sway = st * 1.6;
  softShadow(x, y, 18 * s, 7 * s);
  g.save(); g.translate(x, y); g.scale(f * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
  if (atk >= 0) g.rotate(Math.sin(atk * Math.PI) * .1);
  const lg = g.createLinearGradient(-11, 0, 11, 0); lg.addColorStop(0, dk); lg.addColorStop(.42, robe); lg.addColorStop(.68, lt); lg.addColorStop(1, robe);
  const leg = (ph, col) => { const fx = ph * 5.5, up = Math.max(0, ph) * 1.5; poly([-3.2, -27 + by, 3.2, -27 + by, fx + 3, -5 - up, fx - 2.6, -5 - up], col); poly([fx - 3, -7 - up, fx + 3.2, -7 - up, fx + 6, -up, fx - 3, -up], '#191411'); };
  const sleeve = (ang, col, weapon, wr) => { g.save(); g.rotate(ang); poly([-2.7, -1, 2.7, -1, 5.2, 14, -4.6, 15.5], col, INK); g.strokeStyle = trim; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-4.4, 14.6); g.lineTo(5, 13.2); g.stroke(); g.fillStyle = skin; g.beginPath(); g.arc(.3, 17, 2.3, 0, TAU); g.fill(); if (weapon && weapon !== 'none') { g.translate(.3, 17); g.rotate(wr); drawWeapon(weapon); } g.restore(); };
  g.lineWidth = .8;
  g.save(); g.translate(-2.4, 0); leg(-st, '#241e1a'); g.restore();
  /* 身后的长发 */
  if (!o.bald && !back) poly([-5.5, -60 + by, -1, -62 + by, -3, -44 + by, -7.5 - sway * .4, -40 + by], hair);
  /* 远侧手臂 */
  g.save(); g.translate(-5.5, -45.5 + by); sleeve(.2 - st * .45, dk); g.restore();
  g.save(); g.translate(2.4, 0); leg(st, '#2e2622'); g.restore();
  /* 下裳 */
  g.lineWidth = .8; g.beginPath(); g.moveTo(-6.6, -31 + by); g.lineTo(6.6, -31 + by); g.lineTo(11.5 + sway, -9.5); g.quadraticCurveTo(5 + sway, -6.5, 0 + sway, -9); g.quadraticCurveTo(-6 + sway, -6.5, -11.5 + sway, -9.5); g.closePath(); g.fillStyle = lg; g.fill(); g.strokeStyle = INK; g.stroke();
  g.strokeStyle = trim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(11 + sway, -10.5); g.quadraticCurveTo(5 + sway, -7.6, sway, -10); g.quadraticCurveTo(-6 + sway, -7.6, -11 + sway, -10.5); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(1, -30 + by); g.lineTo(2.5 + sway, -9.5); g.moveTo(-4, -30 + by); g.lineTo(-6 + sway, -10); g.stroke();
  /* 上身 */
  g.lineWidth = .8; poly([-8.2, -48 + by, 8.2, -48 + by, 6.8, -30 + by, -6.8, -30 + by], lg, INK);
  if (back) { g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -47 + by); g.lineTo(0, -32 + by); g.stroke(); }
  else { poly([-2.2, -49 + by, 3.6, -49 + by, 1.2, -41 + by], '#f4efe6'); g.strokeStyle = trim; g.lineWidth = 2.1; g.beginPath(); g.moveTo(-3.4, -49 + by); g.lineTo(4.4, -36 + by); g.stroke(); g.beginPath(); g.moveTo(4.4, -49 + by); g.lineTo(1, -43.5 + by); g.stroke(); if (o.bald) { g.strokeStyle = '#5a3418'; g.lineWidth = 1.6; g.setLineDash([1.6, 1.4]); g.beginPath(); g.arc(.5, -46 + by, 6.5, .35, Math.PI - .35); g.stroke(); g.setLineDash([]); } }
  g.fillStyle = trim; g.fillRect(-7.2, -33.4 + by, 14.4, 3.6); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-7.2, -33.4 + by, 14.4, 1);
  if (!back) { g.strokeStyle = trim; g.lineWidth = 1.5; g.beginPath(); g.moveTo(2.4, -30 + by); g.quadraticCurveTo(3 + sway * .6, -24, 2.2 + sway, -18); g.stroke(); g.fillStyle = '#c9a24b'; g.beginPath(); g.arc(2.4, -31.6 + by, 1.5, 0, TAU); g.fill(); }
  /* 头 */
  const hy = -56 + by; g.fillStyle = skin; g.fillRect(-1.8, -51 + by, 3.8, 3.5);
  if (back) { if (o.bald) { g.fillStyle = skin; g.beginPath(); g.ellipse(.3, hy, 5.6, 6.3, 0, 0, TAU); g.fill(); } else { g.fillStyle = hair; g.beginPath(); g.ellipse(.3, hy, 6, 6.6, 0, 0, TAU); g.fill(); poly([-5.2, hy, 5.6, hy, 3.4 - sway * .4, -39 + by, -3.2 - sway * .4, -39 + by], hair); } }
  else {
    g.fillStyle = skin; g.beginPath(); g.ellipse(.6, hy, 5.5, 6.3, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,90,60,.16)'; g.beginPath(); g.ellipse(-1.6, hy + 1, 3.4, 5, 0, 0, TAU); g.fill();
    if (!o.bald) { g.fillStyle = hair; g.beginPath(); g.moveTo(-5.4, hy + 3); g.quadraticCurveTo(-7, hy - 7, .5, hy - 7.2); g.quadraticCurveTo(6.4, hy - 6.6, 6.2, hy - 1.6); g.quadraticCurveTo(3, hy - 4.4, -1.4, hy - 3.6); g.quadraticCurveTo(-3, hy - 1, -3.2, hy + 4); g.closePath(); g.fill(); g.fillRect(4.6, hy - 2.4, 1.1, 5.6); }
    else { g.fillStyle = 'rgba(60,40,30,.5)'; for (let i = 0; i < 3; i++) g.fillRect(-.8 + i * 1.7, hy - 5.4, .9, .9); }
    g.fillStyle = '#1a1310'; g.fillRect(.3, hy - .9, 1.3, 1.5); g.fillRect(3.5, hy - .9, 1.2, 1.5); g.strokeStyle = '#2a1c16'; g.lineWidth = .7; g.beginPath(); g.moveTo(-.4, hy - 2.6); g.lineTo(2, hy - 2.9); g.moveTo(3.1, hy - 2.9); g.lineTo(5.2, hy - 2.5); g.stroke(); g.strokeStyle = 'rgba(150,60,50,.8)'; g.beginPath(); g.moveTo(1.8, hy + 3.2); g.lineTo(3.6, hy + 3.2); g.stroke();
  }
  if (!o.bald) { g.fillStyle = hair; g.beginPath(); g.ellipse(-.2, hy - 8.6, 2.8, 2.6, 0, 0, TAU); g.fill(); g.fillStyle = trim; g.fillRect(-2.6, hy - 7.4, 5, 1.6); if (!back) { g.strokeStyle = trim; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-2.4, hy - 6.8); g.quadraticCurveTo(-7 - sway, hy - 5, -8 - sway, hy + 1); g.stroke(); } }
  if (o.band) { g.fillStyle = trim; g.fillRect(-5.2, hy - 4.2, 11, 1.7); }
  /* 近侧手臂与兵器 */
  let a, wr = o.weapon === 'cane' || o.weapon === 'hammer' ? 1.3 : o.weapon === 'staff' ? -1.75 : o.weapon === 'bow' ? -1.4 : -1.2;
  if (atk >= 0) { a = -2.4 + atk * 1.5; wr = -1.2 + atk * 1.8; const d0 = -3.4, d1 = a + wr; if (atk > .12 && atk < .9 && o.weapon && o.weapon !== 'none' && o.weapon !== 'bow' && o.weapon !== 'dart') { g.strokeStyle = `rgba(255,255,255,${.5 * (1 - atk)})`; g.lineWidth = 7; g.beginPath(); g.arc(6, -40 + by, 34, d0, d1); g.stroke(); g.strokeStyle = `rgba(255,255,255,${.75 * (1 - atk)})`; g.lineWidth = 2; g.beginPath(); g.arc(6, -40 + by, 38, d0 + .3, d1); g.stroke(); } }
  else a = (o.weapon && o.weapon !== 'none' ? -.3 : .12) + st * .4;
  g.save(); g.translate(6, -45.5 + by); sleeve(a, robe, o.weapon, wr); g.restore();
  g.restore();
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
  if (d.palace) { const p = I(x, y + hd + o, H - 2); g.fillStyle = '#16264a'; g.fillRect(p[0] - 34, p[1] + 2, 68, 20); g.strokeStyle = '#d0a850'; g.lineWidth = 1.5; g.strokeRect(p[0] - 34, p[1] + 2, 68, 20); g.font = `14px "Ma Shan Zheng","STKaiti",serif`; g.textAlign = 'center'; g.fillStyle = '#f2cc66'; g.fillText('凌云殿', p[0], p[1] + 17); }
  else if (d.var) {
    for (const dx of [-20, 20]) { const p = I(x + dx, y + hd + 3, 40); line(p, [p[0], p[1] + 5], '#3a2a1a', 1); g.fillStyle = '#c8372a'; g.beginPath(); g.ellipse(p[0], p[1] + 10, 4.2, 5.4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,220,150,.6)'; g.beginPath(); g.ellipse(p[0] - 1, p[1] + 9, 1.4, 3, 0, 0, TAU); g.fill(); g.fillStyle = '#d0a850'; g.fillRect(p[0] - 2.4, p[1] + 4.4, 4.8, 1.4); g.fillRect(p[0] - 2.4, p[1] + 14.6, 4.8, 1.4); }
    if (d.city) { const p = I(x - hw + 14, y + hd + 10, H - 14); line([p[0], p[1] - 4], [p[0] + 12, p[1] - 4], '#3a2a1a', 1.6); g.fillStyle = ['#8a2a22', '#2a4a6a', '#3a5a3a'][d.c % 3]; g.fillRect(p[0] + 1, p[1] - 3, 13, 30); g.fillStyle = '#f2e2b0'; g.font = `11px "Ma Shan Zheng","STKaiti",serif`; g.textAlign = 'center'; g.fillText(SIGNS[d.v % SIGNS.length], p[0] + 7.5, p[1] + 16); }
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
    case 'house': { const hw = d.hw || 70, hd = d.hd || 45; quad([I(d.x - hw - 4, d.y - hd - 4), I(d.x + hw + 26, d.y - hd - 4), I(d.x + hw + 26, d.y + hd + 26), I(d.x - hw - 4, d.y + hd + 26)], 'rgba(0,0,0,.25)'); drawSpr(houseSprite(d), x, y, 1); return true; }
    case 'tree': case 'peach': case 'maple': softShadow(x + 6, y, 34 * s, 13 * s, .4); drawSpr(treeSprite(d.type, d.v % 4), x, y, s); return true;
    case 'pine': softShadow(x + 5, y, 28 * s, 11 * s, .4); drawSpr(pineSprite(d.v % 3, d.snow), x, y, s * .9); return true;
    case 'bamboo': softShadow(x + 3, y, 18, 7, .32); drawSpr(bambooSprite(d.v % 5), x, y, s * .92); return true;
    case 'rock': softShadow(x, y, 30 * s, 11 * s, .4); drawSpr(rockSprite(d.v % 4, d.cave, d.snow), x, y, s); return true;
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
