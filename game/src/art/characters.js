// The two duelists, drawn by code in layered detail: hair, face, eyes, layered clothing,
// accessories, weapon and pose. Each is painted in a 260x500 design space and scaled into
// the rectangle the arena gives it, so the same portrait serves the arena, the title
// screen and the result screens. Poses are data: body lean, head tilt, arm angles and the
// aura's strength, so a duel reuses one portrait with five expressions.
//
// Kaelen of the Solstice Order faces right; Mirelle of the Veil Archive is the same code
// mirrored, with her own palette, hairstyle, outfit and staff.

import { alpha, glow, hash01, mix, rgrad, sparkle, vgrad } from './draw.js';

export const DUELISTS = {
  kaelen: {
    key: 'kaelen',
    name: 'Kaelen',
    epithet: 'The Solstice Blade',
    personality: 'Hot-blooded and honest; he names his next move before he makes it.',
    quote: 'Every ember remembers the sun.',
    skin: '#f0bc8c',
    skinShade: '#c8865a',
    hair: '#ff6a2a',
    hairShade: '#b83410',
    hairLight: '#ffd06a',
    eye: '#ffb840',
    accent: '#ff8a3c',
    accentDeep: '#8a2410',
    cloth: '#7a1a34',
    clothLight: '#c8304e',
    trim: '#ffd25c',
    aura: '#ff8a3c',
    outline: '#3a1018',
  },
  mirelle: {
    key: 'mirelle',
    name: 'Mirelle',
    epithet: 'Archivist of the Veil',
    personality: 'Cool and watchful; she answers a question with a better one.',
    quote: 'The veil keeps every page you burn.',
    skin: '#f6dede',
    skinShade: '#d0a4b4',
    hair: '#e0d4ff',
    hairShade: '#8a6ad0',
    hairLight: '#ffffff',
    eye: '#3ae0e8',
    accent: '#7fe8ff',
    accentDeep: '#1b4a64',
    cloth: '#3a2a80',
    clothLight: '#6a54c8',
    trim: '#ffd890',
    aura: '#c07aff',
    outline: '#1e1440',
  },
};

/** The pose table: what each expression changes. */
const POSES = {
  idle: { lean: 0, headTilt: 0.02, armFront: -0.15, armBack: 0.12, weapon: -0.06, aura: 0.55, brow: 0, mouth: 'calm', eye: 1 },
  attack: { lean: 0.06, headTilt: -0.04, armFront: -0.75, armBack: 0.35, weapon: -0.55, aura: 1, brow: -0.2, mouth: 'grit', eye: 1.05 },
  hurt: { lean: -0.07, headTilt: 0.1, armFront: 0.25, armBack: -0.3, weapon: 0.2, aura: 0.4, brow: 0.35, mouth: 'grimace', eye: 0.62 },
  win: { lean: -0.02, headTilt: -0.06, armFront: -0.9, armBack: 0.3, weapon: -0.8, aura: 1, brow: -0.1, mouth: 'smile', eye: 0.85 },
  lose: { lean: -0.05, headTilt: 0.16, armFront: 0.5, armBack: 0.4, weapon: 0.5, aura: 0.18, brow: 0.45, mouth: 'frown', eye: 0.4 },
};

// --------------------------------------------------------------------------- helpers

// Two reusable 260x500 buffers: the character is painted into one, its alpha becomes a
// solid silhouette in the other, and the silhouette is stamped around the art to give it
// the clean dark line every anime character has. Outside a browser (rules tests) the
// character is painted straight onto the target instead.
let outlineBuffers = null;
function drawLayered(ctx, outline, paint) {
  if (typeof document === 'undefined') {
    paint(ctx);
    return;
  }
  if (!outlineBuffers) {
    const art = document.createElement('canvas');
    art.width = 260;
    art.height = 500;
    const sil = document.createElement('canvas');
    sil.width = 260;
    sil.height = 500;
    outlineBuffers = { art, sil };
  }
  const { art, sil } = outlineBuffers;
  const actx = art.getContext('2d');
  actx.clearRect(0, 0, 260, 500);
  paint(actx);
  const sctx = sil.getContext('2d');
  sctx.clearRect(0, 0, 260, 500);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(art, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = outline;
  sctx.fillRect(0, 0, 260, 500);
  const o = 1.8;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.drawImage(sil, Math.cos(a) * o, Math.sin(a) * o);
  }
  ctx.drawImage(art, 0, 0);
}

/** A tapered limb segment from (x0,y0) to (x1,y1), drawn as a filled capsule. */
function limb(ctx, x0, y0, x1, y1, w0, w1, fill) {
  const angle = Math.atan2(y1 - y0, x1 - x0);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + nx * (w0 + w1) * 0.6, (y0 + y1) / 2 + ny * (w0 + w1) * 0.6, x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.quadraticCurveTo((x0 + x1) / 2 - nx * (w0 + w1) * 0.6, (y0 + y1) / 2 - ny * (w0 + w1) * 0.6, x0 - nx * w0, y0 - ny * w0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** One anime-styled eye with a layered iris, lashes and two catchlights. */
function drawEye(ctx, cx, cy, w, open, iris, { brow = 0, angry = false, tilt = 0 } = {}) {
  const h = w * 0.62 * open;
  if (open < 0.08) {
    ctx.strokeStyle = '#3a2028';
    ctx.lineWidth = Math.max(1, w * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.5, cy);
    ctx.quadraticCurveTo(cx, cy + h * 0.5 + 1, cx + w * 0.5, cy);
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  // Sclera.
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.quadraticCurveTo(0, -h * 1.15, w * 0.5, -h * 0.12);
  ctx.quadraticCurveTo(0, h * 0.95, -w * 0.5, 0);
  ctx.closePath();
  ctx.fillStyle = '#f8f0ea';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Iris.
  const ix = w * 0.02;
  const iy = -h * 0.05;
  const ir = w * 0.31;
  ctx.fillStyle = rgrad(ctx, ix, iy, ir, [
    [0, mix(iris, '#ffffff', 0.5)],
    [0.45, iris],
    [0.85, mix(iris, '#101018', 0.55)],
    [1, '#101018'],
  ]);
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, Math.PI * 2);
  ctx.fill();
  // Iris filaments.
  ctx.strokeStyle = alpha('#ffffff', 0.28);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * ir * 0.4, iy + Math.sin(a) * ir * 0.4);
    ctx.lineTo(ix + Math.cos(a) * ir * 0.92, iy + Math.sin(a) * ir * 0.92);
    ctx.stroke();
  }
  // Pupil.
  ctx.fillStyle = '#0c0a12';
  ctx.beginPath();
  ctx.ellipse(ix, iy, ir * 0.4, ir * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shadow from the upper lid.
  ctx.fillStyle = alpha('#2a1b22', 0.35);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.8, w * 0.6, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Catchlights.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ix - ir * 0.35, iy - ir * 0.4, ir * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(ix + ir * 0.3, iy + ir * 0.35, ir * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Upper lash line, thick at the outer corner.
  ctx.strokeStyle = '#2a1620';
  ctx.lineWidth = Math.max(1.1, w * 0.075);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.52, 0);
  ctx.quadraticCurveTo(0, -h * 1.22, w * 0.52, -h * 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.42, -h * 0.12);
  ctx.lineTo(w * 0.62, -h * 0.3);
  ctx.stroke();
  // Lower lash.
  ctx.lineWidth = Math.max(0.6, w * 0.025);
  ctx.strokeStyle = alpha('#2a1620', 0.6);
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, h * 0.16);
  ctx.quadraticCurveTo(0, h * 0.62, w * 0.36, h * 0.02);
  ctx.stroke();
  ctx.restore();
  // Brow.
  ctx.strokeStyle = '#5a2a24';
  ctx.lineWidth = Math.max(1.2, w * 0.08);
  ctx.lineCap = 'round';
  const by = cy - h * 1.5 - brow * 6;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, by + (angry ? h * 0.16 : 0));
  ctx.quadraticCurveTo(cx, by - h * 0.22, cx + w * 0.44, by + (angry ? -h * 0.02 : h * 0.06));
  ctx.stroke();
}

/** A lock of hair: a filled petal from root to tip, with an optional inner sheen. */
function hairLock(ctx, root, tip, bulge, fill, sheen = null) {
  const [rx, ry] = root;
  const [tx, ty] = tip;
  const mx = (rx + tx) / 2;
  const my = (ry + ty) / 2;
  const dx = tx - rx;
  const dy = ty - ry;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.quadraticCurveTo(mx + nx * bulge, my + ny * bulge, tx, ty);
  ctx.quadraticCurveTo(mx - nx * bulge * 0.35, my - ny * bulge * 0.35, rx, ry);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (sheen) {
    ctx.beginPath();
    ctx.moveTo(rx + (tx - rx) * 0.2, ry + (ty - ry) * 0.2);
    ctx.quadraticCurveTo(mx + nx * bulge * 0.5, my + ny * bulge * 0.5, rx + (tx - rx) * 0.8, ry + (ty - ry) * 0.8);
    ctx.strokeStyle = sheen;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

/** The head: skull shape, ear, jaw shading and neck, in the character's skin tones. */
function head(ctx, p, tilt) {
  const cx = 130;
  const cy = 136;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  // Neck.
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.moveTo(-14, 40);
  ctx.quadraticCurveTo(-16, 66, -22, 78);
  ctx.lineTo(22, 78);
  ctx.quadraticCurveTo(16, 66, 14, 40);
  ctx.closePath();
  ctx.fill();
  // The face.
  ctx.beginPath();
  ctx.moveTo(-40, -22);
  ctx.quadraticCurveTo(-44, 18, -20, 44);
  ctx.quadraticCurveTo(-6, 56, 0, 56);
  ctx.quadraticCurveTo(6, 56, 20, 44);
  ctx.quadraticCurveTo(44, 18, 40, -22);
  ctx.quadraticCurveTo(36, -58, 0, -60);
  ctx.quadraticCurveTo(-36, -58, -40, -22);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -40, -60, 80, 116, [[0, mix(p.skin, '#ffffff', 0.18)], [0.55, p.skin], [1, p.skinShade]]);
  ctx.fill();
  // Ear.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(-38, 2, 7, 13, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha(p.skinShade, 0.8);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-38, 2, 5, -1.2, 1.4);
  ctx.stroke();
  // Cheek blush.
  for (const side of [-1, 1]) {
    ctx.fillStyle = alpha('#e86a6a', 0.16);
    ctx.beginPath();
    ctx.ellipse(side * 26, 22, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Jaw shadow.
  ctx.fillStyle = alpha(p.skinShade, 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 50, 16, 5, 0, 0, Math.PI);
  ctx.fill();
  // Nose.
  ctx.strokeStyle = alpha(p.skinShade, 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(2, 12);
  ctx.quadraticCurveTo(6, 24, -1, 26);
  ctx.stroke();
  ctx.restore();
}

/** The mouth for a pose. */
function mouth(ctx, cx, cy, kind, colour) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (kind === 'smile') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy);
    ctx.quadraticCurveTo(cx, cy + 7, cx + 9, cy - 2);
    ctx.stroke();
  } else if (kind === 'grit') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 1);
    ctx.quadraticCurveTo(cx, cy + 5, cx + 8, cy);
    ctx.stroke();
    ctx.fillStyle = alpha('#ffffff', 0.7);
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 1);
    ctx.lineTo(cx + 6, cy + 1);
    ctx.lineTo(cx + 5, cy + 3);
    ctx.lineTo(cx - 5, cy + 3);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'grimace') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 2);
    ctx.quadraticCurveTo(cx, cy - 3, cx + 8, cy + 2);
    ctx.stroke();
  } else if (kind === 'frown') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 2);
    ctx.quadraticCurveTo(cx, cy - 4, cx + 8, cy + 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.quadraticCurveTo(cx, cy + 3, cx + 6, cy - 1);
    ctx.stroke();
  }
  ctx.restore();
}

/** A hanging earring: a gem on a fine chain. */
function earring(ctx, x, y, colour, t) {
  const sway = Math.sin(t * 1.6) * 2;
  ctx.strokeStyle = alpha('#e8c25c', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + sway * 0.4, y + 14);
  ctx.stroke();
  glow(ctx, x + sway * 0.4, y + 18, 5, colour, 0.5);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + sway * 0.4, y + 14);
  ctx.lineTo(x + sway * 0.4 + 3, y + 19);
  ctx.lineTo(x + sway * 0.4, y + 24);
  ctx.lineTo(x + sway * 0.4 - 3, y + 19);
  ctx.closePath();
  ctx.fill();
}

// --------------------------------------------------------------------------- KAELEN

function kaelenBody(ctx, p, t, pose) {
  const lean = pose.lean;
  ctx.save();
  ctx.translate(130, 260);
  ctx.rotate(lean);
  ctx.translate(-130, -260);
  // Long coat, flaring behind.
  ctx.fillStyle = vgrad(ctx, 60, 210, 150, 290, [[0, p.clothLight], [0.5, p.cloth], [1, '#180810']]);
  ctx.beginPath();
  ctx.moveTo(52, 224);
  ctx.quadraticCurveTo(38, 340, 20, 500);
  ctx.lineTo(238, 500);
  ctx.quadraticCurveTo(214, 340, 208, 224);
  ctx.quadraticCurveTo(130, 196, 52, 224);
  ctx.closePath();
  ctx.fill();
  // Coat trim down the front.
  ctx.strokeStyle = alpha(p.trim, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(118, 230);
  ctx.quadraticCurveTo(112, 360, 100, 500);
  ctx.moveTo(142, 230);
  ctx.quadraticCurveTo(148, 360, 160, 500);
  ctx.stroke();
  // Inner shirt.
  ctx.fillStyle = vgrad(ctx, 100, 220, 60, 160, [[0, '#f0e0c0'], [1, '#b08a60']]);
  ctx.beginPath();
  ctx.moveTo(104, 224);
  ctx.quadraticCurveTo(130, 240, 156, 224);
  ctx.lineTo(150, 350);
  ctx.quadraticCurveTo(130, 362, 110, 350);
  ctx.closePath();
  ctx.fill();
  // Sash at the waist.
  ctx.fillStyle = '#6a1a18';
  ctx.beginPath();
  ctx.moveTo(92, 344);
  ctx.quadraticCurveTo(130, 362, 168, 344);
  ctx.lineTo(166, 372);
  ctx.quadraticCurveTo(130, 390, 94, 372);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(p.trim, 0.8);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Belt buckle: a sun disc.
  glow(ctx, 130, 362, 14, '#ffb066', 0.5);
  ctx.fillStyle = p.trim;
  ctx.beginPath();
  ctx.arc(130, 362, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a1208';
  ctx.beginPath();
  ctx.arc(130, 362, 4, 0, Math.PI * 2);
  ctx.fill();
  // Shoulder pauldron, right side.
  ctx.fillStyle = vgrad(ctx, 160, 210, 60, 60, [[0, '#c85a2a'], [1, '#5a1a0c']]);
  ctx.beginPath();
  ctx.moveTo(158, 222);
  ctx.quadraticCurveTo(196, 200, 216, 236);
  ctx.quadraticCurveTo(204, 270, 166, 262);
  ctx.quadraticCurveTo(156, 244, 158, 222);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(p.trim, 0.9);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Back arm (on the far side), planted.
  limb(ctx, 200, 246, 216, 360 + pose.armBack * 60, 16, 11, p.cloth);
  // Back hand.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(216, 368 + pose.armBack * 60, 9, 12, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Kaelen's front arm and his ember saber, posed. */
function kaelenArms(ctx, p, t, pose) {
  const ax = 70;
  const ay = 250;
  const elbowX = ax - 16 + pose.armFront * 26;
  const elbowY = ay + 62;
  const handX = elbowX + 26 + pose.armFront * 52;
  const handY = elbowY - 24 + pose.armFront * 46;
  limb(ctx, ax, ay, elbowX, elbowY, 15, 12, p.clothLight);
  limb(ctx, elbowX, elbowY, handX, handY, 12, 8, p.clothLight);
  // Cuff.
  ctx.fillStyle = p.trim;
  ctx.beginPath();
  ctx.ellipse(handX - 2, handY - 2, 10, 7, Math.atan2(handY - elbowY, handX - elbowX), 0, Math.PI * 2);
  ctx.fill();
  // Hand.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(handX + 2, handY - 4, 8, 10, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // The saber: blade angle from the pose.
  const angle = -1.2 + pose.weapon;
  const bx = handX + Math.cos(angle) * 6;
  const by = handY + Math.sin(angle) * 6;
  const tipX = bx + Math.cos(angle) * 120;
  const tipY = by + Math.sin(angle) * 120;
  // Hilt.
  ctx.strokeStyle = '#4a2a18';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(handX - Math.cos(angle) * 18, handY - Math.sin(angle) * 18);
  ctx.lineTo(bx, by);
  ctx.stroke();
  // Guard.
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(angle + Math.PI / 2) * 9, by + Math.sin(angle + Math.PI / 2) * 9);
  ctx.lineTo(bx - Math.cos(angle + Math.PI / 2) * 9, by - Math.sin(angle + Math.PI / 2) * 9);
  ctx.stroke();
  // Blade with a hot core.
  glow(ctx, (bx + tipX) / 2, (by + tipY) / 2, 34, '#ff7a3c', 0.5);
  ctx.strokeStyle = '#ffb066';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#ffe6a8';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  // Embers shed from the blade.
  for (let i = 0; i < 8; i += 1) {
    const f = (i / 8 + t * 0.15) % 1;
    const ex = bx + (tipX - bx) * f + Math.sin(t * 3 + i) * 4;
    const ey = by + (tipY - by) * f + Math.cos(t * 2 + i) * 4;
    glow(ctx, ex, ey, 4, '#ffb066', 0.5 * (1 - f));
  }
}

function kaelenHead(ctx, p, t, pose) {
  const tilt = pose.headTilt;
  // Back hair: short, swept spikes.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  ctx.fillStyle = p.hairShade;
  ctx.beginPath();
  ctx.moveTo(-44, 10);
  ctx.quadraticCurveTo(-58, -40, -20, -62);
  ctx.quadraticCurveTo(20, -78, 44, -44);
  ctx.quadraticCurveTo(58, -10, 40, 16);
  ctx.quadraticCurveTo(20, -8, 0, -14);
  ctx.quadraticCurveTo(-20, -8, -44, 10);
  ctx.closePath();
  ctx.fill();
  // Spikes at the back.
  for (const [sx, sy, tx, ty] of [[-40, -20, -62, -34], [-34, -40, -50, -62], [20, -58, 26, -80], [40, -40, 60, -52]]) {
    hairLock(ctx, [sx, sy], [tx, ty], 8, p.hairShade);
  }
  ctx.restore();
  head(ctx, p, tilt);
  // Face features, offset by the tilt.
  const ox = Math.sin(tilt) * -40;
  const oy = Math.cos(tilt) * 0;
  const eyeY = 146 + oy;
  drawEye(ctx, 106 + ox, eyeY, 33, pose.eye, p.eye, { brow: pose.brow, angry: pose.brow < 0 });
  drawEye(ctx, 154 + ox, eyeY - 1, 31, pose.eye, p.eye, { brow: pose.brow, angry: pose.brow < 0, tilt: 0.02 });
  mouth(ctx, 132 + ox, 178, pose.mouth, '#9a4a3a');
  // Scar across the left brow.
  ctx.strokeStyle = alpha('#c87a5a', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(96 + ox, 124);
  ctx.lineTo(104 + ox, 136);
  ctx.stroke();
  // Front hair: bold bangs over the forehead.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  const bangs = [
    [[-36, -30], [-20, 6], 12],
    [[-18, -46], [-4, 2], 14],
    [[2, -50], [14, 0], 12],
    [[22, -44], [34, 4], 11],
    [[38, -30], [46, 8], 8],
  ];
  for (const [root, tip, bulge] of bangs) hairLock(ctx, root, tip, bulge, p.hair, alpha(p.hairLight, 0.7));
  // A long forelock that swings.
  hairLock(ctx, [-10, -44], [-24 + Math.sin(t * 1.3) * 3, 16], 12, p.hair, alpha(p.hairLight, 0.6));
  // Crown braid.
  ctx.strokeStyle = p.hairLight;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-30, -38);
  ctx.quadraticCurveTo(0, -54, 34, -36);
  ctx.stroke();
  ctx.restore();
  // Circlet with a sun gem.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-38, -26);
  ctx.quadraticCurveTo(0, -42, 38, -24);
  ctx.stroke();
  glow(ctx, 0, -36, 10, '#ffb066', 0.7);
  ctx.fillStyle = '#ffd890';
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(5, -36);
  ctx.lineTo(0, -30);
  ctx.lineTo(-5, -36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  earring(ctx, 94, 152, '#ffb066', t);
}

/** Kaelen's aura: embers rising and a warm rim light. */
function kaelenAura(ctx, p, t, pose, w, h) {
  glow(ctx, 130, 300, 150, p.aura, 0.2 * pose.aura);
  for (let i = 0; i < 22; i += 1) {
    const seed = hash01(i * 7 + 1);
    const x = 40 + seed * 190 + Math.sin(t * 1.2 + i) * 8;
    const y = 500 - ((t * (30 + seed * 40) + i * 37) % 460);
    const a = 0.5 * pose.aura * (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i)));
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 3 ? '#ff9a4c' : '#ffe0a0';
    ctx.beginPath();
    ctx.arc(x, y, 1 + seed * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Rim light along the left edge.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = alpha('#ffb066', 0.35 * pose.aura);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 240);
  ctx.quadraticCurveTo(40, 360, 26, 496);
  ctx.stroke();
  ctx.restore();
  void w;
  void h;
}

export function drawKaelen(ctx, x, y, w, h, { pose: poseKey = 'idle', t = 0 } = {}) {
  const p = DUELISTS.kaelen;
  const pose = POSES[poseKey] ?? POSES.idle;
  const bob = Math.sin(t * 1.7) * 2;
  const scale = Math.min(w / 260, h / 500);
  ctx.save();
  ctx.translate(x + (w - 260 * scale) / 2, y + (h - 500 * scale) / 2 + bob);
  ctx.scale(scale, scale);
  kaelenAura(ctx, p, t, pose, w, h);
  drawLayered(ctx, p.outline, (c) => {
    kaelenBody(c, p, t, pose);
    kaelenHead(c, p, t, pose);
    kaelenArms(c, p, t, pose);
  });
  ctx.restore();
}

// --------------------------------------------------------------------------- MIRELLE

function mirelleBody(ctx, p, t, pose) {
  const lean = pose.lean;
  ctx.save();
  ctx.translate(130, 260);
  ctx.rotate(lean);
  ctx.translate(-130, -260);
  // Layered archivist robes.
  ctx.fillStyle = vgrad(ctx, 50, 210, 160, 290, [[0, p.clothLight], [0.55, p.cloth], [1, '#0a0818']]);
  ctx.beginPath();
  ctx.moveTo(54, 226);
  ctx.quadraticCurveTo(30, 350, 16, 500);
  ctx.lineTo(244, 500);
  ctx.quadraticCurveTo(226, 350, 206, 226);
  ctx.quadraticCurveTo(130, 198, 54, 226);
  ctx.closePath();
  ctx.fill();
  // Outer robe edges with silver trim.
  ctx.strokeStyle = alpha('#b8b0d8', 0.5);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(70, 236);
  ctx.quadraticCurveTo(52, 360, 42, 500);
  ctx.moveTo(190, 236);
  ctx.quadraticCurveTo(208, 360, 218, 500);
  ctx.stroke();
  // Inner gown.
  ctx.fillStyle = vgrad(ctx, 100, 220, 60, 200, [[0, '#d8d0f0'], [0.6, '#8a7ab8'], [1, '#4a3a78']]);
  ctx.beginPath();
  ctx.moveTo(106, 226);
  ctx.quadraticCurveTo(130, 242, 154, 226);
  ctx.lineTo(160, 380);
  ctx.quadraticCurveTo(130, 396, 100, 380);
  ctx.closePath();
  ctx.fill();
  // Corset with lacing.
  ctx.fillStyle = '#241a44';
  ctx.beginPath();
  ctx.moveTo(104, 300);
  ctx.quadraticCurveTo(130, 312, 156, 300);
  ctx.lineTo(158, 372);
  ctx.quadraticCurveTo(130, 386, 102, 372);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(p.trim, 0.8);
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const yy = 316 + i * 14;
    ctx.beginPath();
    ctx.moveTo(110, yy);
    ctx.lineTo(150, yy + 6);
    ctx.moveTo(150, yy);
    ctx.lineTo(110, yy + 6);
    ctx.stroke();
  }
  // Sash.
  ctx.fillStyle = '#3a2a66';
  ctx.beginPath();
  ctx.moveTo(92, 372);
  ctx.quadraticCurveTo(130, 390, 168, 372);
  ctx.lineTo(166, 396);
  ctx.quadraticCurveTo(130, 412, 94, 396);
  ctx.closePath();
  ctx.fill();
  // Pendant: a crescent moon on a chain.
  ctx.strokeStyle = alpha('#d8d0f0', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(118, 228);
  ctx.quadraticCurveTo(128, 262, 130, 282);
  ctx.moveTo(142, 228);
  ctx.quadraticCurveTo(134, 262, 130, 282);
  ctx.stroke();
  glow(ctx, 130, 290, 12, '#bfefff', 0.6);
  ctx.strokeStyle = '#e0f4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(130, 290, 7, Math.PI * 0.25, Math.PI * 1.6);
  ctx.stroke();
  // Back arm, hidden in the sleeve.
  limb(ctx, 198, 250, 212, 356 + pose.armBack * 60, 18, 14, p.cloth);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(212, 364 + pose.armBack * 60, 8, 11, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Mirelle's front arm and her staff with a floating, open tome. */
function mirelleArms(ctx, p, t, pose) {
  const ax = 74;
  const ay = 252;
  const elbowX = ax - 10 + pose.armFront * 24;
  const elbowY = ay + 60;
  const handX = elbowX + 30 + pose.armFront * 46;
  const handY = elbowY - 28 + pose.armFront * 40;
  limb(ctx, ax, ay, elbowX, elbowY, 16, 13, p.clothLight);
  // Wide sleeve at the elbow.
  ctx.fillStyle = vgrad(ctx, elbowX - 20, elbowY - 10, 40, 60, [[0, p.clothLight], [1, p.cloth]]);
  ctx.beginPath();
  ctx.moveTo(elbowX - 14, elbowY - 8);
  ctx.quadraticCurveTo(elbowX - 26, elbowY + 30, elbowX - 10, elbowY + 48);
  ctx.lineTo(elbowX + 12, elbowY + 40);
  ctx.quadraticCurveTo(elbowX + 20, elbowY + 10, elbowX + 10, elbowY - 6);
  ctx.closePath();
  ctx.fill();
  limb(ctx, elbowX, elbowY, handX, handY, 11, 7, p.skin);
  // Hand, fingers open.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(handX + 2, handY - 2, 7, 9, 0.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(handX + 2, handY - 4);
    ctx.lineTo(handX + 9 + i * 1.6, handY - 12 + i * 3.4);
    ctx.stroke();
  }
  // The staff: a tall silver rod with a crescent cage.
  const sx = handX + 16;
  const sy = handY + 8;
  ctx.strokeStyle = vgrad(ctx, sx, 130, 8, 340, [[0, '#e8e0f8'], [0.5, '#9a90b8'], [1, '#4a4068']]);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 8, 480);
  ctx.lineTo(sx + 4, 120);
  ctx.stroke();
  ctx.strokeStyle = alpha('#f2ecff', 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sx - 9, 470);
  ctx.lineTo(sx + 2, 130);
  ctx.stroke();
  // The cage: two crescents around a floating gem.
  const cy = 112;
  glow(ctx, sx + 4, cy, 30, '#a45bd6', 0.6);
  ctx.strokeStyle = '#d8d0f0';
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx + 4 + side * 9, cy, 12, side < 0 ? Math.PI * 0.4 : Math.PI * 1.4, side < 0 ? Math.PI * 1.6 : Math.PI * 2.6);
    ctx.stroke();
  }
  // The gem inside, pulsing.
  const pulse = 0.8 + Math.sin(t * 2.4) * 0.2;
  ctx.fillStyle = rgrad(ctx, sx + 4, cy, 8 * pulse, [[0, '#ffffff'], [0.5, '#d0a8f0'], [1, '#5a2a88']]);
  ctx.beginPath();
  ctx.arc(sx + 4, cy, 6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // The floating tome beside her.
  const tx = 54;
  const ty = 330 + Math.sin(t * 1.4) * 6;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(-0.25 + Math.sin(t) * 0.05);
  ctx.fillStyle = vgrad(ctx, -26, -18, 52, 36, [[0, '#4a3a78'], [1, '#1a1430']]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-14, -20, -28, -14);
  ctx.lineTo(-26, 14);
  ctx.quadraticCurveTo(-12, 8, 0, 22);
  ctx.quadraticCurveTo(12, 8, 26, 14);
  ctx.lineTo(28, -14);
  ctx.quadraticCurveTo(14, -20, 0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(p.trim, 0.8);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Pages.
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(-12, -12, -22, -8);
  ctx.lineTo(-20, 8);
  ctx.quadraticCurveTo(-10, 4, 0, 16);
  ctx.quadraticCurveTo(10, 4, 20, 8);
  ctx.lineTo(22, -8);
  ctx.quadraticCurveTo(12, -12, 0, 2);
  ctx.closePath();
  ctx.fill();
  // Runes rising off the page.
  for (let i = 0; i < 5; i += 1) {
    const f = (t * 0.35 + i * 0.2) % 1;
    glow(ctx, Math.sin(i * 2.4) * 14, -f * 34, 3, '#d0a8f0', 0.7 * (1 - f));
  }
  ctx.restore();
}

function mirelleHead(ctx, p, t, pose) {
  const tilt = pose.headTilt;
  // Long hair behind, a silver cascade.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  ctx.fillStyle = vgrad(ctx, -60, -40, 120, 300, [[0, p.hair], [0.5, p.hairShade], [1, '#241c40']]);
  ctx.beginPath();
  ctx.moveTo(-40, -12);
  ctx.quadraticCurveTo(-72, 100, -58, 300 + Math.sin(t) * 4);
  ctx.lineTo(-20, 296);
  ctx.quadraticCurveTo(-30, 120, -20, 20);
  ctx.lineTo(20, 20);
  ctx.quadraticCurveTo(30, 120, 20, 296);
  ctx.lineTo(58, 300 + Math.cos(t) * 4);
  ctx.quadraticCurveTo(72, 100, 40, -12);
  ctx.quadraticCurveTo(0, -50, -40, -12);
  ctx.closePath();
  ctx.fill();
  // Strand lines in the long hair.
  ctx.strokeStyle = alpha(p.hairLight, 0.35);
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(side * (26 + i * 5), 16);
      ctx.quadraticCurveTo(side * (40 + i * 6), 150, side * (30 + i * 8), 290);
      ctx.stroke();
    }
  }
  ctx.restore();
  head(ctx, p, tilt);
  const ox = Math.sin(tilt) * -40;
  const eyeY = 145;
  drawEye(ctx, 106 + ox, eyeY, 33, pose.eye, p.eye, { brow: pose.brow });
  drawEye(ctx, 154 + ox, eyeY - 1, 31, pose.eye, p.eye, { brow: pose.brow, tilt: -0.02 });
  mouth(ctx, 132 + ox, 177, pose.mouth, '#a04a62');
  // A tiny beauty mark.
  ctx.fillStyle = '#6a3a4a';
  ctx.beginPath();
  ctx.arc(118 + ox, 170, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Front hair: a centre part with long side locks and a veil pin.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  const bangs = [
    [[-2, -52], [-30, -4], 12],
    [[2, -52], [10, -6], 9],
    [[8, -50], [30, -8], 12],
    [[-10, -50], [-14, 2], 8],
  ];
  for (const [root, tip, bulge] of bangs) hairLock(ctx, root, tip, bulge, p.hair, alpha('#ffffff', 0.5));
  // Long side locks over the shoulders.
  hairLock(ctx, [-36, -28], [-50 + Math.sin(t * 1.1) * 2, 60], 10, p.hair, alpha('#ffffff', 0.4));
  hairLock(ctx, [36, -28], [52 + Math.cos(t * 1.1) * 2, 62], 10, p.hair, alpha('#ffffff', 0.4));
  ctx.restore();
  // A silver circlet with a crescent pin.
  ctx.save();
  ctx.translate(130, 128);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#d8d0f0';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-38, -26);
  ctx.quadraticCurveTo(0, -40, 38, -26);
  ctx.stroke();
  ctx.strokeStyle = '#e0f4ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-2, -38, 5, Math.PI * 0.3, Math.PI * 1.7);
  ctx.stroke();
  glow(ctx, -2, -38, 8, '#bfefff', 0.6);
  ctx.restore();
  // A short translucent veil from the crown, drifting.
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = vgrad(ctx, 70, 90, 130, 180, [[0, '#d8d0f0'], [1, '#a45bd6']]);
  ctx.beginPath();
  ctx.moveTo(88, 104);
  ctx.quadraticCurveTo(60, 200, 74 + Math.sin(t * 0.8) * 5, 262);
  ctx.quadraticCurveTo(110, 230, 120, 108);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
  earring(ctx, 94, 152, '#bfefff', t + 1);
}

/** Mirelle's aura: violet wisps and a cool rim light. */
function mirelleAura(ctx, p, t, pose) {
  glow(ctx, 130, 300, 160, p.aura, 0.16 * pose.aura);
  for (let i = 0; i < 18; i += 1) {
    const seed = hash01(i * 11 + 4);
    const x = 40 + seed * 190 + Math.sin(t * 0.9 + i) * 12;
    const y = 500 - ((t * (18 + seed * 26) + i * 41) % 460);
    const a = 0.45 * pose.aura * (0.3 + 0.7 * Math.abs(Math.sin(t * 1.6 + i)));
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 3 ? '#c890f0' : '#bfefff';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + seed * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Rune motes orbiting the staff hand.
  for (let i = 0; i < 6; i += 1) {
    const a = t * 0.7 + (i / 6) * Math.PI * 2;
    const rx = 96 + Math.cos(a) * 28;
    const ry = 210 + Math.sin(a) * 12;
    sparkle(ctx, rx, ry, 3, '#d0a8f0', 0.5 * pose.aura);
  }
}

export function drawMirelle(ctx, x, y, w, h, { pose: poseKey = 'idle', t = 0 } = {}) {
  const p = DUELISTS.mirelle;
  const pose = POSES[poseKey] ?? POSES.idle;
  const bob = Math.sin(t * 1.5 + 1.2) * 2;
  const scale = Math.min(w / 260, h / 500);
  ctx.save();
  // Mirrored: she stands on the right and faces left.
  ctx.translate(x + w, y + bob);
  ctx.scale(-1, 1);
  ctx.translate((w - 260 * scale) / 2, (h - 500 * scale) / 2);
  ctx.scale(scale, scale);
  mirelleAura(ctx, p, t, pose);
  drawLayered(ctx, p.outline, (c) => {
    mirelleBody(c, p, t, pose);
    mirelleHead(c, p, t, pose);
    mirelleArms(c, p, t, pose);
  });
  ctx.restore();
}

/** Draw a duelist by key ('kaelen' | 'mirelle'). */
export function drawDuelist(ctx, key, x, y, w, h, options = {}) {
  if (key === 'mirelle') drawMirelle(ctx, x, y, w, h, options);
  else drawKaelen(ctx, x, y, w, h, options);
}
