// The two duelists, painted by code in a bright anime style: half-body duel portraits
// with big expressive eyes, layered hair with sheen bands, ornate outfits, weapons and
// an aura. Each is drawn in a 260x500 design space and scaled into the rectangle its
// screen gives it, so one portrait serves the arena, the title and the result screens.
//
// Poses are data (lean, head tilt, arm targets, expression): a duel reuses the same
// portrait with idle, attack, hurt, win and lose faces.
//
// Kaelen of the Solstice Order faces right; Mireille of the Veil Archive is mirrored by
// the caller, with her own palette, hairstyle, outfit and staff.

import { alpha, glow, hash01, mix, rgrad, sparkle, vgrad } from './draw.js';

export const DUELISTS = {
  kaelen: {
    key: 'kaelen',
    name: 'Kaelen',
    epithet: 'The Solstice Blade',
    personality: 'Hot-blooded and honest; he names his next move before he makes it.',
    quote: 'Every ember remembers the sun.',
    skin: '#f4c49a',
    skinShade: '#c07a52',
    skinLight: '#ffe4c6',
    hair: '#ff6a2a',
    hairShade: '#a82c0c',
    hairLight: '#ffd06a',
    eye: '#ffb840',
    eyeDeep: '#8a3c08',
    accent: '#ff8a3c',
    accentDeep: '#8a2410',
    cloth: '#7a1a34',
    clothLight: '#d0385a',
    clothDeep: '#3a0a18',
    trim: '#ffd25c',
    metal: '#d8a44a',
    metalDeep: '#6a4414',
    aura: '#ff8a3c',
    outline: '#3a1018',
  },
  mirelle: {
    key: 'mirelle',
    name: 'Mirelle',
    epithet: 'Archivist of the Veil',
    personality: 'Cool and watchful; she answers a question with a better one.',
    quote: 'The veil keeps every page you burn.',
    skin: '#fbe4e4',
    skinShade: '#c894a8',
    skinLight: '#fff6f6',
    hair: '#e0d4ff',
    hairShade: '#7a5ac0',
    hairLight: '#ffffff',
    eye: '#3ae0e8',
    eyeDeep: '#0a4a5a',
    accent: '#7fe8ff',
    accentDeep: '#1b4a64',
    cloth: '#3a2a80',
    clothLight: '#7a62d8',
    clothDeep: '#160e38',
    trim: '#ffd890',
    metal: '#c8c0e8',
    metalDeep: '#4a4270',
    aura: '#c07aff',
    outline: '#1e1440',
  },
};

/**
 * The pose table. Each pose sets the body lean, the head tilt, the near hand (weapon)
 * and the far hand, the weapon angle, the aura strength and the face.
 */
const POSES = {
  idle: { lean: 0.012, headTilt: 0.025, nearHand: [212, 318], farHand: [96, 356], weapon: 0.1, aura: 0.6, brow: 0.05, mouth: 'smile', eye: 1, blush: 0.28, sweat: 0, sparkle: 0.15 },
  attack: { lean: 0.05, headTilt: -0.04, nearHand: [238, 250], farHand: [120, 320], weapon: -0.5, aura: 1, brow: -0.55, mouth: 'grit', eye: 1.05, blush: 0.22, sweat: 0, sparkle: 0.3 },
  hurt: { lean: -0.06, headTilt: 0.1, nearHand: [190, 356], farHand: [74, 330], weapon: 0.3, aura: 0.45, brow: 0.7, mouth: 'grimace', eye: 0.5, blush: 0.12, sweat: 0.85, sparkle: 0 },
  win: { lean: -0.02, headTilt: -0.05, nearHand: [220, 180], farHand: [90, 330], weapon: -1.15, aura: 1, brow: -0.1, mouth: 'smile', eye: 0.82, blush: 0.6, sweat: 0, sparkle: 1 },
  lose: { lean: -0.05, headTilt: 0.15, nearHand: [196, 390], farHand: [92, 380], weapon: 0.8, aura: 0.15, brow: 0.85, mouth: 'frown', eye: 0.25, blush: 0, sweat: 0.4, sparkle: 0 },
};

// --------------------------------------------------------------------------- helpers

// Two reusable 260x500 buffers: the character is painted into one, its alpha becomes a
// solid silhouette in the other, and the silhouette is stamped around the art to give it
// the clean dark line every anime character has. Outside a browser (rules tests) the
// character is painted straight onto the target instead.
let outlineBuffers = null;
function drawLayered(ctx, outline, paint, rim = null) {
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
  // Rim light from the arena, laid over the painted character only (the buffer is
  // transparent everywhere else), so the silhouette catches the duel's glow.
  if (rim) {
    actx.save();
    actx.globalCompositeOperation = 'source-atop';
    const g = actx.createLinearGradient(0, 0, 260, 0);
    const stops = rim.from === 'left' ? [[0, 0.6], [0.3, 0.12], [0.7, 0]] : [[0.3, 0], [0.7, 0.12], [1, 0.6]];
    for (const [at, a] of stops) g.addColorStop(at, alpha(rim.colour, a));
    actx.fillStyle = g;
    actx.fillRect(0, 0, 260, 500);
    const top = actx.createLinearGradient(0, 0, 0, 160);
    top.addColorStop(0, alpha(rim.colour, 0.22));
    top.addColorStop(1, alpha(rim.colour, 0));
    actx.fillStyle = top;
    actx.fillRect(0, 0, 260, 160);
    actx.restore();
  }
  const sctx = sil.getContext('2d');
  sctx.clearRect(0, 0, 260, 500);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(art, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = outline;
  sctx.fillRect(0, 0, 260, 500);
  const o = 1.9;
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

/** A linear gradient running along the line (x0,y0)-(x1,y1). */
function along(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

/** A filled path from a point list. */
function shape(ctx, points, fill, stroke = null, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** A lock of hair: a filled petal from root to tip, with an optional inner sheen line. */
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
    ctx.moveTo(rx + (tx - rx) * 0.25, ry + (ty - ry) * 0.25);
    ctx.quadraticCurveTo(mx + nx * bulge * 0.5, my + ny * bulge * 0.5, rx + (tx - rx) * 0.85, ry + (ty - ry) * 0.85);
    ctx.strokeStyle = sheen;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
}

/** One big anime eye: sclera, layered iris, pupil, catchlights, lash line and crease. */
function animeEye(ctx, cx, cy, w, open, iris, { tilt = 0, mirror = 1, fierce = 0 } = {}) {
  const h = w * 0.82 * Math.max(0.05, open);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(mirror, 1);
  if (open < 0.1) {
    ctx.strokeStyle = '#33202c';
    ctx.lineWidth = Math.max(1.4, w * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, h * 0.1);
    ctx.quadraticCurveTo(0, h * 0.66, w * 0.5, -h * 0.05);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const eyePath = () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, h * 0.05);
    ctx.bezierCurveTo(-w * 0.34, -h * 0.92, w * 0.2, -h * 1.02, w * 0.5, -h * 0.2);
    ctx.bezierCurveTo(w * 0.34, h * 0.52, -w * 0.16, h * 0.6, -w * 0.5, h * 0.05);
    ctx.closePath();
  };
  eyePath();
  ctx.fillStyle = vgrad(ctx, 0, -h, w, h * 1.6, [[0, '#e4d6d4'], [0.5, '#fdf6f0'], [1, '#fffaf6']]);
  ctx.fill();
  ctx.save();
  eyePath();
  ctx.clip();
  const ix = w * 0.05;
  const iy = -h * 0.06 - fierce * h * 0.06;
  const ir = w * 0.4;
  ctx.fillStyle = rgrad(ctx, ix, iy, ir, [
    [0, mix(iris, '#ffffff', 0.78)],
    [0.34, mix(iris, '#ffffff', 0.3)],
    [0.68, iris],
    [0.9, mix(iris, '#0a0812', 0.6)],
    [1, '#0a0812'],
  ]);
  ctx.beginPath();
  ctx.arc(ix, iy, ir, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha(mix(iris, '#000000', 0.45), 0.85);
  ctx.lineWidth = w * 0.026;
  ctx.beginPath();
  ctx.arc(ix, iy, ir * 0.97, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = alpha(mix(iris, '#ffffff', 0.55), 0.5);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(ix + Math.cos(a) * ir * 0.42, iy + Math.sin(a) * ir * 0.42);
    ctx.lineTo(ix + Math.cos(a) * ir * 0.88, iy + Math.sin(a) * ir * 0.88);
    ctx.stroke();
  }
  ctx.fillStyle = '#08060e';
  ctx.beginPath();
  ctx.ellipse(ix, iy, ir * 0.35, ir * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Glow along the bottom of the iris.
  ctx.fillStyle = alpha(mix(iris, '#ffffff', 0.55), 0.55);
  ctx.beginPath();
  ctx.ellipse(ix, iy + ir * 0.46, ir * 0.52, ir * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Catchlights.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ix - ir * 0.36, iy - ir * 0.4, ir * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(ix + ir * 0.3, iy + ir * 0.32, ir * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Shadow cast by the upper lid.
  ctx.fillStyle = alpha('#2a1b30', 0.3);
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.78, w * 0.64, h * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Upper lash line with a flick and a few separate lashes.
  ctx.strokeStyle = '#2a1620';
  ctx.lineCap = 'round';
  ctx.lineWidth = w * 0.095;
  ctx.beginPath();
  ctx.moveTo(-w * 0.48, h * 0.05);
  ctx.bezierCurveTo(-w * 0.32, -h * 0.9, w * 0.2, -h * 1.02, w * 0.48, -h * 0.22);
  ctx.stroke();
  ctx.lineWidth = w * 0.05;
  ctx.beginPath();
  ctx.moveTo(w * 0.36, -h * 0.24);
  ctx.quadraticCurveTo(w * 0.58, -h * 0.48, w * 0.66, -h * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.24, -h * 0.56);
  ctx.quadraticCurveTo(w * 0.42, -h * 0.72, w * 0.5, -h * 0.82);
  ctx.stroke();
  // Lower lash.
  ctx.strokeStyle = alpha('#2a1620', 0.5);
  ctx.lineWidth = w * 0.028;
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, h * 0.12);
  ctx.quadraticCurveTo(0, h * 0.54, w * 0.34, h * 0.08);
  ctx.stroke();
  // Eyelid crease.
  ctx.strokeStyle = alpha('#8a5a60', 0.4);
  ctx.lineWidth = w * 0.024;
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, -h * 0.98);
  ctx.quadraticCurveTo(w * 0.1, -h * 1.22, w * 0.4, -h * 0.7);
  ctx.stroke();
  ctx.restore();
}

/** An eyebrow with an expressive tilt (negative is angry, positive worried). */
function browLine(ctx, cx, cy, w, tilt, colour) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w / 2, 2);
  ctx.quadraticCurveTo(0, -2.5, w / 2, 0);
  ctx.stroke();
  ctx.restore();
}

/** The mouth for an expression, with a lower lip. */
function mouthShape(ctx, cx, cy, kind, colour, lip = '#c8687a') {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  if (kind === 'smile') {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 1);
    ctx.quadraticCurveTo(cx, cy + 7, cx + 9, cy - 3);
    ctx.stroke();
    ctx.fillStyle = alpha(lip, 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 5.5, 2.2, 0, 0, Math.PI);
    ctx.fill();
  } else if (kind === 'grit') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 1);
    ctx.quadraticCurveTo(cx, cy + 7, cx + 8, cy - 1);
    ctx.closePath();
    ctx.fillStyle = '#5a2028';
    ctx.fill();
    ctx.fillStyle = '#fff6ee';
    ctx.beginPath();
    ctx.moveTo(cx - 6.5, cy + 1);
    ctx.lineTo(cx + 6.5, cy - 0.5);
    ctx.lineTo(cx + 5.8, cy + 2.4);
    ctx.lineTo(cx - 5.8, cy + 3.6);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'grimace') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 2);
    ctx.quadraticCurveTo(cx - 2, cy - 2, cx + 2, cy + 2);
    ctx.quadraticCurveTo(cx + 5, cy + 4, cx + 8, cy);
    ctx.stroke();
  } else if (kind === 'frown') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 2);
    ctx.quadraticCurveTo(cx, cy - 5, cx + 8, cy + 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy);
    ctx.quadraticCurveTo(cx, cy + 3.5, cx + 6, cy - 1);
    ctx.stroke();
    ctx.fillStyle = alpha(lip, 0.45);
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2.4, 4, 1.6, 0, 0, Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

/** Cheek blush with hatch marks. */
function blush(ctx, cx, cy, s, strength) {
  if (strength <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = 0.2 * strength;
  ctx.fillStyle = '#ff6a7a';
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 11, s * 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.5 * strength;
  ctx.strokeStyle = '#e0506a';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + i * s * 4.5 - 2, cy - 2.2);
    ctx.lineTo(cx + i * s * 4.5 + 2, cy + 2.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** A hand: a shaded palm, four tapered fingers and a thumb. Fingers point up (-y). */
function hand(ctx, x, y, angle, s, skin, shade) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  // Contact shadow so the hand sits on the sleeve instead of floating.
  ctx.fillStyle = alpha(shade, 0.22);
  ctx.beginPath();
  ctx.ellipse(1.4, 2.4, 7.2, 8.4, 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Four fingers, index to pinky: each a tapered capsule with a lit edge.
  const fingers = [[-4.6, -11.5, 2.3], [-1.6, -13.2, 2.4], [1.4, -12.4, 2.3], [4.2, -10.2, 2.0]];
  for (const [fx, tip, w] of fingers) {
    const grad = along(ctx, fx, -3, fx, tip, [[0, skin], [0.75, mix(skin, '#ffffff', 0.12)], [1, mix(skin, shade, 0.25)]]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - w, -2);
    ctx.quadraticCurveTo(fx - w - 0.4, tip + 1.6, fx, tip);
    ctx.quadraticCurveTo(fx + w + 0.4, tip + 1.6, fx + w, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = alpha(shade, 0.35);
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
  // Palm over the finger roots.
  ctx.fillStyle = along(ctx, -6, -6, 6, 9, [[0, mix(skin, '#ffffff', 0.16)], [0.55, skin], [1, shade]]);
  ctx.beginPath();
  ctx.moveTo(-6.4, -4);
  ctx.quadraticCurveTo(-7.6, 3, -4.6, 8.4);
  ctx.quadraticCurveTo(0, 11, 4.8, 8.2);
  ctx.quadraticCurveTo(7.4, 2.6, 6.2, -4);
  ctx.quadraticCurveTo(0, -6.6, -6.4, -4);
  ctx.closePath();
  ctx.fill();
  // Thumb crossing the palm.
  ctx.fillStyle = along(ctx, -5, 3, -10, -2, [[0, skin], [1, mix(skin, '#ffffff', 0.1)]]);
  ctx.beginPath();
  ctx.moveTo(-5, 3.4);
  ctx.quadraticCurveTo(-9.4, 2.4, -10.4, -1.6);
  ctx.quadraticCurveTo(-9.6, -4.2, -7.4, -2.6);
  ctx.quadraticCurveTo(-6.2, 0.4, -3.6, 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha(shade, 0.45);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-5.6, 1.8);
  ctx.quadraticCurveTo(-2.6, 0.2, 0.4, 0.6);
  ctx.moveTo(-5.4, 4.4);
  ctx.quadraticCurveTo(-1.6, 4.6, 2.6, 3.4);
  ctx.stroke();
  // Knuckle light.
  ctx.fillStyle = alpha('#ffffff', 0.18);
  ctx.beginPath();
  ctx.ellipse(0.4, -1.4, 4.4, 2.2, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A faceted gem with a glow. */
function gem(ctx, x, y, r, colour) {
  glow(ctx, x, y, r * 2.4, colour, 0.55);
  shape(ctx, [[x, y - r], [x + r * 0.8, y - r * 0.2], [x, y + r], [x - r * 0.8, y - r * 0.2]], along(ctx, x, y - r, x, y + r, [[0, mix(colour, '#ffffff', 0.6)], [1, mix(colour, '#000000', 0.3)]]), alpha('#ffffff', 0.7), 0.8);
  ctx.strokeStyle = alpha('#ffffff', 0.8);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y - r * 0.2);
  ctx.lineTo(x + r * 0.8, y - r * 0.2);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
}

/** Sweat drops for the hurt and losing faces. */
function sweat(ctx, x, y, t, strength) {
  if (strength <= 0.02) return;
  const drop = (dx, dy, s) => {
    ctx.fillStyle = alpha('#bfe8ff', 0.75 * strength);
    ctx.beginPath();
    ctx.moveTo(dx, dy - s);
    ctx.quadraticCurveTo(dx + s * 0.8, dy, dx, dy + s * 0.8);
    ctx.quadraticCurveTo(dx - s * 0.8, dy, dx, dy - s);
    ctx.fill();
    ctx.fillStyle = alpha('#ffffff', 0.8 * strength);
    ctx.beginPath();
    ctx.arc(dx - s * 0.2, dy, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
  };
  drop(x, y + Math.sin(t * 2) * 2, 6);
  drop(x + 13, y + 13, 3.5);
}

/** The neck and shoulders' skin under the collar. */
function neck(ctx, p, tilt) {
  ctx.save();
  ctx.translate(130, 164);
  ctx.rotate(tilt);
  ctx.fillStyle = along(ctx, 0, 0, 0, 34, [[0, p.skinShade], [0.5, p.skin], [1, mix(p.skin, '#ffffff', 0.12)]]);
  ctx.beginPath();
  ctx.moveTo(-15, -6);
  ctx.quadraticCurveTo(-17, 14, -24, 26);
  ctx.quadraticCurveTo(0, 38, 24, 26);
  ctx.quadraticCurveTo(17, 14, 15, -6);
  ctx.closePath();
  ctx.fill();
  // Collar-bone hints.
  ctx.strokeStyle = alpha(p.skinShade, 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-20, 27);
  ctx.quadraticCurveTo(-9, 21, -3, 24);
  ctx.moveTo(20, 27);
  ctx.quadraticCurveTo(10, 21, 4, 24);
  ctx.stroke();
  ctx.restore();
}

/** The bare head: face, jaw, ear and shading, in a big half-body scale. */
function headBase(ctx, p, tilt) {
  ctx.save();
  ctx.translate(130, 104);
  ctx.rotate(tilt);
  // Ear.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(-50, 22, 9, 16, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha(p.skinShade, 0.8);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-50, 22, 6, -1.2, 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-50, 22, 3, -1.2, 1.5);
  ctx.stroke();
  // Face.
  ctx.beginPath();
  ctx.moveTo(-48, -40);
  ctx.quadraticCurveTo(-56, 10, -34, 46);
  ctx.quadraticCurveTo(-16, 68, 2, 70);
  ctx.quadraticCurveTo(26, 64, 42, 34);
  ctx.quadraticCurveTo(54, 2, 48, -40);
  ctx.quadraticCurveTo(40, -72, 0, -76);
  ctx.quadraticCurveTo(-40, -72, -48, -40);
  ctx.closePath();
  ctx.fillStyle = along(ctx, 0, -76, 0, 70, [[0, mix(p.skin, '#ffffff', 0.18)], [0.5, p.skin], [1, p.skinShade]]);
  ctx.fill();
  // Forehead light.
  ctx.fillStyle = alpha(mix(p.skin, '#ffffff', 0.5), 0.45);
  ctx.beginPath();
  ctx.ellipse(-6, -32, 28, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Cheek warmth.
  ctx.fillStyle = alpha('#e86a6a', 0.1);
  ctx.beginPath();
  ctx.ellipse(32, 26, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Jaw shadow.
  ctx.fillStyle = alpha(p.skinShade, 0.3);
  ctx.beginPath();
  ctx.ellipse(2, 64, 19, 6, 0, 0, Math.PI);
  ctx.fill();
  // Nose: a small anime wedge.
  ctx.strokeStyle = alpha(p.skinShade, 0.95);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(11, 20);
  ctx.quadraticCurveTo(15, 32, 7, 34);
  ctx.stroke();
  ctx.fillStyle = alpha('#ffffff', 0.5);
  ctx.beginPath();
  ctx.arc(9, 30, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --------------------------------------------------------------------------- KAELEN

/** Kaelen's aura: a warm ring, rising embers and speed streaks. */
function kaelenAura(ctx, p, t, pose) {
  const a = pose.aura;
  glow(ctx, 130, 340, 190, '#ff8a3c', 0.16 * a);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = alpha('#ffb066', 0.2 * a);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i += 1) {
    const y = 140 + i * 52 + Math.sin(t * 1.4 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(14 + hash01(i) * 30, y);
    ctx.quadraticCurveTo(130, y - 26, 246 - hash01(i + 3) * 20, y + 8);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 28; i += 1) {
    const seed = hash01(i * 7 + 1);
    const x = 20 + seed * 220 + Math.sin(t * 1.2 + i) * 10;
    const y = 500 - ((t * (34 + seed * 46) + i * 37) % 480);
    ctx.globalAlpha = 0.5 * a * (0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i)));
    ctx.fillStyle = i % 3 ? '#ff9a4c' : '#ffe0a0';
    ctx.beginPath();
    ctx.arc(x, y, 1 + seed * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = alpha('#ffb066', 0.35 * a);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(130, 486, 92, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = alpha('#ffd890', 0.5 * a);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(130, 486, 76, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Kaelen's hair behind the head: a swept flame mass. */
function kaelenBackHair(ctx, p, t, pose) {
  ctx.save();
  ctx.translate(130, 100);
  ctx.rotate(pose.headTilt);
  const sway = Math.sin(t * 1.4) * 4;
  shape(ctx, [[-56, 20], [-78, -16], [-60, -62], [-20, -88], [26, -84], [62, -56], [76, -12], [56, 42], [30, 8], [0, -16], [-28, 6]], along(ctx, 0, -88, 0, 42, [[0, p.hairLight], [0.4, p.hair], [1, p.hairShade]]));
  const spikes = [
    [[-54, -16], [-96 + sway, -40], 15],
    [[-40, -50], [-70 + sway, -86], 13],
    [[-8, -78], [-16 + sway, -112], 12],
    [[30, -70], [46 + sway, -104], 11],
    [[58, -40], [92 + sway, -50], 10],
    [[60, -4], [94 + sway, 8], 9],
  ];
  for (const [root, tip, bulge] of spikes) hairLock(ctx, root, tip, bulge, p.hairShade, alpha(p.hairLight, 0.25));
  ctx.restore();
}

/** Kaelen's shoulders, chest, coat and far arm. */
function kaelenBody(ctx, p, t, pose) {
  const sway = Math.sin(t * 1.2) * 2;
  // Cloak behind the shoulders, flowing off the edges.
  shape(ctx, [[70, 210], [26, 268], [8 + sway, 380], [8, 500], [72, 500], [88, 380], [96, 280]], along(ctx, 20, 240, 40, 500, [[0, p.clothLight], [0.45, p.cloth], [1, p.clothDeep]]));
  shape(ctx, [[190, 210], [234, 268], [252 - sway, 380], [252, 500], [188, 500], [172, 380], [164, 280]], along(ctx, 240, 240, 220, 500, [[0, p.clothLight], [0.45, p.cloth], [1, p.clothDeep]]));
  // Cloak folds.
  ctx.strokeStyle = alpha(p.trim, 0.28);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(46 + i * 16, 300);
    ctx.quadraticCurveTo(28 + i * 10, 400, 32 + i * 16 + sway, 496);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(214 - i * 16, 300);
    ctx.quadraticCurveTo(232 - i * 10, 400, 228 - i * 16 - sway, 496);
    ctx.stroke();
  }
  // Torso: rounded shoulders and a tapered chest, one curved silhouette.
  ctx.beginPath();
  ctx.moveTo(98, 198);
  ctx.bezierCurveTo(74, 208, 62, 250, 57, 320);
  ctx.bezierCurveTo(53, 380, 50, 450, 48, 500);
  ctx.lineTo(212, 500);
  ctx.bezierCurveTo(210, 450, 207, 380, 203, 320);
  ctx.bezierCurveTo(198, 250, 186, 208, 162, 198);
  ctx.quadraticCurveTo(130, 186, 98, 198);
  ctx.closePath();
  ctx.fillStyle = along(ctx, 130, 196, 130, 500, [[0, p.clothLight], [0.35, p.cloth], [1, p.clothDeep]]);
  ctx.fill();
  // Cloth folds down the chest.
  ctx.strokeStyle = alpha('#1a0610', 0.35);
  ctx.lineWidth = 1.2;
  for (const [x0, x1] of [[78, 62], [92, 82], [168, 178], [182, 198]]) {
    ctx.beginPath();
    ctx.moveTo(x0, 250);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 6, 370, x1, 496);
    ctx.stroke();
  }
  // Shirt at the open chest.
  shape(ctx, [[108, 214], [152, 214], [146, 340], [130, 376], [114, 340]], along(ctx, 130, 214, 130, 376, [[0, '#fff0d0'], [0.6, '#e8c898'], [1, '#b08858']]));
  ctx.strokeStyle = alpha('#a87848', 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(119, 240);
  ctx.quadraticCurveTo(125, 300, 130, 360);
  ctx.moveTo(141, 240);
  ctx.quadraticCurveTo(135, 300, 130, 360);
  ctx.stroke();
  // Coat lapels with gold edging, curved like real cloth.
  for (const side of [-1, 1]) {
    const mx = 130 + side * 0;
    ctx.beginPath();
    ctx.moveTo(mx + side * -58, 208);
    ctx.quadraticCurveTo(mx + side * -34, 210, mx + side * -18, 224);
    ctx.quadraticCurveTo(mx + side * -4, 254, mx, 284);
    ctx.quadraticCurveTo(mx + side * -18, 306, mx + side * -34, 318);
    ctx.quadraticCurveTo(mx + side * -50, 292, mx + side * -60, 266);
    ctx.quadraticCurveTo(mx + side * -62, 232, mx + side * -58, 208);
    ctx.closePath();
    ctx.fillStyle = along(ctx, mx + side * -58, 208, mx + side * -34, 318, [[0, p.clothLight], [1, p.cloth]]);
    ctx.fill();
    ctx.strokeStyle = alpha(p.trim, 0.65);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // A feathered collar behind the neck.
  for (let i = 0; i < 9; i += 1) {
    const a = Math.PI * (0.15 + (i / 8) * 0.7);
    const bx = 130 - Math.cos(a) * 44;
    const by = 200 + Math.sin(a) * 10;
    hairLock(ctx, [bx, by], [bx - Math.cos(a) * 12, by - Math.sin(a) * 16], 5, along(ctx, bx, by, bx, by - 16, [[0, p.clothDeep], [1, p.clothLight]]), alpha(p.trim, 0.4));
  }
  ctx.strokeStyle = alpha(p.trim, 0.85);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(112, 218);
  ctx.quadraticCurveTo(124, 250, 130, 280);
  ctx.moveTo(148, 218);
  ctx.quadraticCurveTo(136, 250, 130, 280);
  ctx.stroke();
  // Chest strap and buckle.
  ctx.strokeStyle = '#4a1018';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(94, 240);
  ctx.lineTo(170, 372);
  ctx.stroke();
  ctx.strokeStyle = alpha(p.trim, 0.7);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(94, 240);
  ctx.lineTo(170, 372);
  ctx.stroke();
  gem(ctx, 134, 312, 7, '#ffd25c');
  // Collar, high and pointed.
  shape(ctx, [[98, 206], [130, 226], [162, 206], [174, 230], [130, 252], [86, 230]], along(ctx, 98, 206, 162, 230, [[0, p.clothLight], [1, p.clothDeep]]), alpha(p.trim, 0.55), 1.2);
  // The far arm, folded in, drawn over the coat.
  limb(ctx, 82, 228, 56, 330, 16, 12, p.cloth);
  limb(ctx, 56, 330, pose.farHand[0] - 14, pose.farHand[1] + 2, 12, 9, p.clothLight);
  hand(ctx, pose.farHand[0], pose.farHand[1], -0.9, 1.05, p.skin, p.skinShade);
  // Gauntlet on that wrist.
  shape(ctx, [[pose.farHand[0] + 8, pose.farHand[1] - 24], [pose.farHand[0] + 22, pose.farHand[1] - 16], [pose.farHand[0] + 16, pose.farHand[1] - 2], [pose.farHand[0] + 4, pose.farHand[1] - 10]], along(ctx, pose.farHand[0], pose.farHand[1] - 24, pose.farHand[0] + 16, pose.farHand[1], [[0, '#c87a3a'], [1, '#4a1a0c']]), alpha(p.trim, 0.7), 1);
  // Pauldron on the near shoulder: a layered cap over the arm.
  shape(ctx, [[154, 228], [174, 210], [200, 214], [212, 236], [200, 258], [172, 258], [152, 246]], along(ctx, 158, 212, 204, 258, [[0, '#f08040'], [0.5, '#b8401c'], [1, '#5a1408']]), alpha(p.trim, 0.85), 1.6);
  shape(ctx, [[162, 236], [180, 226], [200, 232], [196, 250], [170, 252]], along(ctx, 162, 226, 198, 252, [[0, '#e8703a'], [1, '#6a1a0c']]), alpha(p.trim, 0.7), 1);
  ctx.strokeStyle = alpha(p.trim, 0.9);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(166, 222);
  ctx.quadraticCurveTo(184, 214, 204, 224);
  ctx.stroke();
  // Coat hem trim.
  ctx.strokeStyle = alpha(p.trim, 0.55);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 492);
  ctx.quadraticCurveTo(130, 510, 206, 492);
  ctx.stroke();
}

/** Kaelen's near arm and his ember saber. */
function kaelenArms(ctx, p, t, pose) {
  const [hx, hy] = pose.nearHand;
  const sx = 182;
  const sy = 242;
  const dx = hx - sx;
  const dy = hy - sy;
  const len = Math.hypot(dx, dy) || 1;
  const ex = (sx + hx) / 2 + (dy / len) * 34;
  const ey = (sy + hy) / 2 - (dx / len) * 34;
  limb(ctx, sx, sy, ex, ey, 16, 13, p.clothLight);
  limb(ctx, ex, ey, hx - 4, hy - 4, 13, 10, p.clothLight);
  // Sleeve cuff.
  ctx.fillStyle = along(ctx, ex, ey, hx, hy, [[0, p.trim], [1, '#b07a20']]);
  ctx.beginPath();
  ctx.ellipse(hx - (hx - ex) * 0.12, hy - (hy - ey) * 0.12, 10, 6.5, Math.atan2(hy - ey, hx - ex), 0, Math.PI * 2);
  ctx.fill();
  hand(ctx, hx, hy, Math.atan2(hy - ey, hx - ex) - 1.2, 1.05, p.skin, p.skinShade);
  // Saber.
  const angle = -1.2 + pose.weapon;
  const bx = hx + Math.cos(angle) * 8;
  const by = hy + Math.sin(angle) * 8;
  const tipX = bx + Math.cos(angle) * 150;
  const tipY = by + Math.sin(angle) * 150;
  ctx.strokeStyle = '#4a2a18';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - Math.cos(angle) * 18, hy - Math.sin(angle) * 18);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = p.trim;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(bx + Math.cos(angle + Math.PI / 2) * 12, by + Math.sin(angle + Math.PI / 2) * 12);
  ctx.lineTo(bx - Math.cos(angle + Math.PI / 2) * 12, by - Math.sin(angle + Math.PI / 2) * 12);
  ctx.stroke();
  // Blade: a hot core inside a bright edge.
  glow(ctx, (bx + tipX) / 2, (by + tipY) / 2, 44, '#ff7a3c', 0.55);
  ctx.strokeStyle = along(ctx, bx, by, tipX, tipY, [[0, '#ffd890'], [0.6, '#ff9a4c'], [1, '#ffe6a8']]);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#fff6d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  for (let i = 0; i < 10; i += 1) {
    const f = (i / 10 + t * 0.18) % 1;
    const ex2 = bx + (tipX - bx) * f + Math.sin(t * 3 + i) * 6;
    const ey2 = by + (tipY - by) * f + Math.cos(t * 2 + i) * 6;
    glow(ctx, ex2, ey2, 4.5, '#ffb066', 0.5 * (1 - f));
  }
}

/** Kaelen's head, face and front hair. */
function kaelenHead(ctx, p, t, pose) {
  const tilt = pose.headTilt;
  headBase(ctx, p, tilt);
  ctx.save();
  ctx.translate(130, 104);
  ctx.rotate(tilt);
  // Brows.
  const browY = -18 - pose.brow * 4;
  browLine(ctx, -24, browY, 24, 0.12 + pose.brow * 0.25, '#a83418');
  browLine(ctx, 26, browY - 3, 25, -0.08 - pose.brow * 0.25, '#a83418');
  // Eyes.
  animeEye(ctx, -22, 8, 30, pose.eye, p.eye, { mirror: 1, fierce: -pose.brow });
  animeEye(ctx, 26, 8, 31, pose.eye, p.eye, { mirror: 1, fierce: -pose.brow, tilt: 0.02 });
  blush(ctx, -34, 32, 1.2, pose.blush);
  blush(ctx, 38, 32, 1.2, pose.blush);
  mouthShape(ctx, 9, 42, pose.mouth, '#8a3a2c');
  sweat(ctx, 44, 2, t, pose.sweat);
  // Front hair: one silhouette with a spiked fringe, then its shading.
  const sway = Math.sin(t * 1.6) * 2;
  ctx.beginPath();
  ctx.moveTo(-54, 10);
  ctx.quadraticCurveTo(-60, -32, -40, -60);
  ctx.quadraticCurveTo(-14, -82, 12, -80);
  ctx.quadraticCurveTo(42, -78, 56, -48);
  ctx.quadraticCurveTo(64, -22, 56, 6);
  ctx.quadraticCurveTo(48, -24, 40, -20);
  ctx.lineTo(34 + sway, 10);
  ctx.quadraticCurveTo(28, -16, 18, -22);
  ctx.lineTo(8 + sway, 4);
  ctx.quadraticCurveTo(2, -18, -6, -24);
  ctx.lineTo(-14 + sway, 0);
  ctx.quadraticCurveTo(-20, -18, -30, -26);
  ctx.lineTo(-38, -4);
  ctx.quadraticCurveTo(-46, -14, -54, 10);
  ctx.closePath();
  ctx.fillStyle = along(ctx, 0, -80, 0, 12, [[0, p.hairLight], [0.4, p.hair], [1, p.hairShade]]);
  ctx.fill();
  // Root shadow and sheen band.
  ctx.fillStyle = alpha(p.hairShade, 0.55);
  ctx.beginPath();
  ctx.moveTo(-40, -58);
  ctx.quadraticCurveTo(0, -40, 48, -50);
  ctx.quadraticCurveTo(20, -24, 0, -28);
  ctx.quadraticCurveTo(-22, -24, -40, -58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#ffe6a8', 0.7);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-38, -52);
  ctx.quadraticCurveTo(-10, -70, 18, -60);
  ctx.stroke();
  // Strand lines.
  ctx.strokeStyle = alpha(p.hairShade, 0.6);
  ctx.lineWidth = 1;
  for (const [x0, x1] of [[-40, -30], [-24, -12], [-2, 8], [20, 30], [38, 44]]) {
    ctx.beginPath();
    ctx.moveTo(x0, -58);
    ctx.quadraticCurveTo((x0 + x1) / 2, -20, x1, 2);
    ctx.stroke();
  }
  // Side locks.
  hairLock(ctx, [-50, -20], [-56, 34], 9, along(ctx, -50, -20, -56, 34, [[0, p.hair], [1, p.hairShade]]), alpha(p.hairLight, 0.5));
  hairLock(ctx, [46, -28], [58, 26], 7, along(ctx, 46, -28, 58, 26, [[0, p.hair], [1, p.hairShade]]), alpha(p.hairLight, 0.5));
  // A long forelock that swings in front of the face.
  hairLock(ctx, [10, -70], [36 + Math.sin(t * 1.3) * 6, -8], 15, along(ctx, 0, -70, 36, -8, [[0, p.hair], [1, p.hairShade]]), alpha(p.hairLight, 0.6));
  // Circlet with a sun gem.
  ctx.strokeStyle = along(ctx, -50, -32, 50, -32, [[0, '#c88a20'], [0.5, '#ffe6a0'], [1, '#c88a20']]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-50, -34);
  ctx.quadraticCurveTo(0, -54, 50, -32);
  ctx.stroke();
  gem(ctx, 0, -46, 8, '#ffb066');
  ctx.restore();
}

export function drawKaelen(ctx, x, y, w, h, { pose: poseKey = 'idle', t = 0 } = {}) {
  const p = DUELISTS.kaelen;
  const pose = POSES[poseKey] ?? POSES.idle;
  const bob = Math.sin(t * 1.7) * 2;
  const scale = Math.min(w / 260, h / 500);
  ctx.save();
  ctx.translate(x + (w - 260 * scale) / 2, y + (h - 500 * scale) / 2 + bob);
  ctx.scale(scale, scale);
  kaelenAura(ctx, p, t, pose);
  drawLayered(ctx, p.outline, (c) => {
    kaelenBackHair(c, p, t, pose);
    kaelenBody(c, p, t, pose);
    neck(c, p, pose.headTilt);
    kaelenHead(c, p, t, pose);
    kaelenArms(c, p, t, pose);
  }, { colour: '#ffd890', from: 'right' });
  if (pose.sparkle > 0.5) {
    for (let i = 0; i < 6; i += 1) {
      const a = t * 1.2 + (i / 6) * Math.PI * 2;
      sparkle(ctx, 130 + Math.cos(a) * 100, 220 + Math.sin(a) * 160, 5 + Math.sin(t * 3 + i) * 2, '#ffe6a8', 0.8);
    }
  }
  ctx.restore();
}

// --------------------------------------------------------------------------- MIRELLE

/** Mirelle's aura: violet wisps, rune motes and a cool ring. */
function mirelleAura(ctx, p, t, pose) {
  const a = pose.aura;
  glow(ctx, 130, 340, 200, '#c07aff', 0.14 * a);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = alpha('#d8b0ff', 0.18 * a);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const y = 150 + i * 58 + Math.sin(t * 1.1 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(12 + hash01(i + 2) * 26, y + 10);
    ctx.quadraticCurveTo(130, y - 32, 248 - hash01(i) * 22, y);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 24; i += 1) {
    const seed = hash01(i * 11 + 4);
    const x = 20 + seed * 220 + Math.sin(t * 0.9 + i) * 12;
    const y = 500 - ((t * (20 + seed * 30) + i * 41) % 480);
    ctx.globalAlpha = 0.45 * a * (0.3 + 0.7 * Math.abs(Math.sin(t * 1.6 + i)));
    ctx.fillStyle = i % 3 ? '#c890f0' : '#bfefff';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + seed * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = alpha('#d8b0ff', 0.35 * a);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(130, 486, 94, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = alpha('#bfefff', 0.45 * a);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(130, 486, 78, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const ang = t * 0.7 + (i / 8) * Math.PI * 2;
    sparkle(ctx, 214 + Math.cos(ang) * 34, 110 + Math.sin(ang) * 16, 3, '#d0a8f0', 0.55 * a);
  }
}

/** Mirelle's long back hair, flowing past the shoulders. */
function mirelleBackHair(ctx, p, t, pose) {
  ctx.save();
  ctx.translate(130, 100);
  ctx.rotate(pose.headTilt);
  const sway = Math.sin(t * 1.1) * 5;
  shape(ctx, [[-54, 0], [-70, -40], [-40, -78], [8, -90], [52, -70], [72, -26], [66, 60], [84, 220], [70 + sway, 420], [24, 400], [8, 200], [-8, 80], [-40, 40]], along(ctx, 0, -90, 0, 420, [[0, p.hairLight], [0.3, p.hair], [0.72, mix(p.hair, p.hairShade, 0.4)], [1, p.hairShade]]));
  const strands = [
    [[-54, 0], [-84 + sway, 220], 18],
    [[-40, -30], [-56 + sway, 390], 15],
    [[-10, -70], [-8 + sway, 404], 20],
    [[24, -70], [38 + sway, 396], 17],
    [[54, -40], [78 + sway, 230], 14],
    [[64, 0], [92 + sway, 80], 10],
  ];
  for (const [root, tip, bulge] of strands) {
    hairLock(ctx, root, tip, bulge, along(ctx, root[0], root[1], tip[0], tip[1], [[0, alpha(p.hairLight, 0.5)], [1, alpha(p.hairShade, 0.35)]]), alpha('#ffffff', 0.5));
  }
  for (const [root, tip, bulge] of [[[-48, -34], [-80 + sway, -60], 13], [[-20, -78], [-36 + sway, -112], 11], [[16, -80], [22 + sway, -114], 10], [[50, -54], [86 + sway, -70], 11], [[64, -14], [98 + sway, 2], 9]]) {
    hairLock(ctx, root, tip, bulge, p.hairShade, alpha(p.hairLight, 0.3));
  }
  ctx.restore();
}

/** Mirelle's mantle, corset, skirt top and far arm with a floating tome. */
function mirelleBody(ctx, p, t, pose) {
  const sway = Math.sin(t * 1.1) * 3;
  // Flowing skirt below the waist.
  shape(ctx, [[62, 380], [198, 380], [226, 500], [34, 500]], along(ctx, 130, 380, 130, 500, [[0, p.clothLight], [0.5, p.cloth], [1, p.clothDeep]]));
  const panels = [[62, 380, 34, 500], [92, 384, 80, 500], [130, 380, 130, 500], [168, 384, 180, 500], [198, 380, 226, 500]];
  for (let i = 0; i < panels.length; i += 1) {
    const [x0, y0, x1, y1] = panels[i];
    ctx.strokeStyle = alpha(i % 2 ? p.accent : p.trim, 0.3);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + sway * 0.5, (y0 + y1) / 2, x1, y1);
    ctx.stroke();
  }
  // Torso.
  shape(ctx, [[84, 214], [176, 214], [194, 380], [66, 380]], along(ctx, 130, 214, 130, 380, [[0, p.cloth], [1, p.clothDeep]]));
  // Blouse at the chest.
  shape(ctx, [[106, 210], [154, 210], [152, 310], [130, 336], [108, 310]], along(ctx, 130, 210, 130, 336, [[0, '#f4f0ff'], [1, '#c0b0e0']]));
  // Corset over the waist with lacing.
  shape(ctx, [[102, 312], [158, 312], [172, 386], [88, 386]], along(ctx, 130, 312, 130, 386, [[0, p.clothLight], [1, p.clothDeep]]), alpha(p.trim, 0.35), 1.2);
  ctx.strokeStyle = alpha(p.trim, 0.9);
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 5; i += 1) {
    const y = 324 + i * 12;
    ctx.beginPath();
    ctx.moveTo(112, y);
    ctx.lineTo(148, y + 6);
    ctx.moveTo(148, y);
    ctx.lineTo(112, y + 6);
    ctx.stroke();
  }
  // Waist sash.
  shape(ctx, [[86, 376], [174, 376], [176, 396], [84, 396]], along(ctx, 84, 376, 84, 396, [[0, p.clothLight], [1, p.clothDeep]]), alpha(p.accent, 0.5), 1);
  // Mantle over the shoulders.
  shape(ctx, [[66, 204], [130, 234], [194, 204], [224, 250], [186, 288], [130, 262], [74, 288], [36, 250]], along(ctx, 36, 204, 224, 288, [[0, p.clothLight], [0.5, p.cloth], [1, p.clothDeep]]), alpha(p.accent, 0.55), 1.4);
  ctx.strokeStyle = alpha(p.trim, 0.8);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40, 252);
  ctx.quadraticCurveTo(130, 296, 220, 252);
  ctx.stroke();
  // High collar behind the neck.
  shape(ctx, [[96, 194], [130, 214], [164, 194], [174, 218], [130, 244], [86, 218]], along(ctx, 96, 194, 164, 218, [[0, p.clothLight], [1, p.clothDeep]]), alpha(p.accent, 0.5), 1);
  // Pendant chain and moonstone.
  ctx.strokeStyle = alpha('#e8e0ff', 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(104, 220);
  ctx.quadraticCurveTo(130, 246, 156, 220);
  ctx.stroke();
  gem(ctx, 130, 272, 8, '#bfefff');
  // Far arm with an open hand and a floating tome.
  limb(ctx, 84, 238, 58, 336, 16, 12, p.cloth);
  limb(ctx, 58, 336, pose.farHand[0] - 12, pose.farHand[1] + 2, 12, 9, p.clothLight);
  hand(ctx, pose.farHand[0], pose.farHand[1], 0.6, 1.05, p.skin, p.skinShade);
  const bx = pose.farHand[0] - 10;
  const by = pose.farHand[1] + 12;
  shape(ctx, [[bx - 18, by - 10], [bx, by - 15], [bx + 18, by - 10], [bx + 18, by + 12], [bx, by + 7], [bx - 18, by + 12]], along(ctx, bx - 18, by, bx + 18, by, [[0, '#8a6ad0'], [1, '#4a2a90']]), alpha(p.trim, 0.7), 1);
  ctx.strokeStyle = alpha('#efeaff', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx, by - 15);
  ctx.lineTo(bx, by + 7);
  ctx.stroke();
  glow(ctx, bx, by - 3, 16, '#bfefff', 0.35);
  // Skirt hem band with runes.
  shape(ctx, [[34, 484], [226, 484], [226, 500], [34, 500]], along(ctx, 34, 484, 226, 484, [[0, p.clothDeep], [0.5, p.clothLight], [1, p.clothDeep]]), alpha(p.accent, 0.5), 1);
  ctx.strokeStyle = alpha(p.accent, 0.7);
  ctx.lineWidth = 1;
  for (let i = 0; i < 11; i += 1) {
    const x = 48 + i * 16;
    ctx.beginPath();
    ctx.moveTo(x, 488);
    ctx.lineTo(x + 4, 492);
    ctx.lineTo(x, 496);
    ctx.stroke();
  }
}

/** Mirelle's near arm and her moonstaff. */
function mirelleArms(ctx, p, t, pose) {
  const [hx, hy] = pose.nearHand;
  const sx = 184;
  const sy = 246;
  const dx = hx - sx;
  const dy = hy - sy;
  const len = Math.hypot(dx, dy) || 1;
  const ex = (sx + hx) / 2 + (dy / len) * 30;
  const ey = (sy + hy) / 2 - (dx / len) * 30;
  limb(ctx, sx, sy, ex, ey, 14, 11, p.clothLight);
  limb(ctx, ex, ey, hx - 4, hy - 4, 11, 8, p.clothLight);
  // A wide, flowing sleeve.
  shape(ctx, [[ex - 12, ey - 8], [ex + 12, ey - 6], [hx + 8, hy - 12], [hx - 12, hy + 6]], along(ctx, ex, ey, hx, hy, [[0, p.cloth], [1, p.clothLight]]), alpha(p.trim, 0.4), 1);
  hand(ctx, hx, hy, -0.9, 1.05, p.skin, p.skinShade);
  // The moonstaff, planted: a long rod from below to a spiral-held crystal.
  const lean = pose.weapon * 12;
  const bx = hx - 22;
  const by = hy + 150;
  const tx = hx + 18 + lean;
  const ty = hy - 250;
  ctx.strokeStyle = along(ctx, tx, ty, bx, by, [[0, '#efeaff'], [0.45, '#9a8ac8'], [1, '#4a3a70']]);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = alpha('#ffffff', 0.6);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(bx, by);
  ctx.stroke();
  // Grip wrap where the hand holds it.
  ctx.strokeStyle = alpha(p.trim, 0.8);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i += 1) {
    const f = (hy - ty) / (by - ty) + i * 0.02;
    ctx.beginPath();
    ctx.moveTo(tx + (bx - tx) * f - 5, ty + (by - ty) * f);
    ctx.lineTo(tx + (bx - tx) * f + 5, ty + (by - ty) * f + 5);
    ctx.stroke();
  }
  // Spiral cradle at the head.
  ctx.strokeStyle = along(ctx, tx - 22, ty - 14, tx + 22, ty + 18, [[0, '#ffe6a8'], [1, '#a87828']]);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= 36; i += 1) {
    const f = i / 36;
    const a2 = f * Math.PI * 2.4 + t * 0.3;
    const r = 3 + f * 19;
    const px = tx + Math.cos(a2) * r;
    const py = ty - 3 + Math.sin(a2) * r * 0.9;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  // Floating crystal and rings.
  const cx = tx;
  const cy = ty - 3;
  gem(ctx, cx, cy, 12, p.accent);
  ctx.strokeStyle = alpha('#d8f4ff', 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 24, 8, t * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 6, -t * 0.9 + 1, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    const a2 = t * 1.2 + (i / 6) * Math.PI * 2;
    sparkle(ctx, cx + Math.cos(a2) * 30, cy + Math.sin(a2) * 12, 2.8, '#d0e8ff', 0.7);
  }
}

/** Mirelle's head, face and front hair. */
function mirelleHead(ctx, p, t, pose) {
  const tilt = pose.headTilt;
  headBase(ctx, p, tilt);
  ctx.save();
  ctx.translate(130, 104);
  ctx.rotate(tilt);
  const browY = -18 - pose.brow * 4;
  browLine(ctx, -24, browY, 23, 0.1 + pose.brow * 0.28, '#8a6ab8');
  browLine(ctx, 26, browY - 3, 24, -0.05 - pose.brow * 0.28, '#8a6ab8');
  animeEye(ctx, -22, 8, 31, pose.eye, p.eye, { mirror: 1, fierce: -pose.brow * 0.6 });
  animeEye(ctx, 27, 8, 32, pose.eye, p.eye, { mirror: 1, fierce: -pose.brow * 0.6, tilt: 0.02 });
  blush(ctx, -35, 32, 1.2, pose.blush * 0.8);
  blush(ctx, 40, 32, 1.2, pose.blush * 0.8);
  mouthShape(ctx, 10, 42, pose.mouth, '#a04a5a');
  sweat(ctx, 46, 2, t, pose.sweat);
  // Bangs: a crown mass, then fine parted locks.
  const sway = Math.sin(t * 1.2 + 1) * 3;
  shape(ctx, [[-50, -36], [-42, -66], [-8, -80], [32, -72], [54, -40], [40, -48], [10, -58], [-18, -54], [-38, -40]],
    along(ctx, 0, -80, 0, -36, [[0, p.hair], [1, p.hairShade]]));
  const bangs = [
    [[-46, -50], [-58 + sway, 4], 16],
    [[-32, -64], [-38 + sway, 20], 17],
    [[-16, -72], [-22 + sway, 26], 16],
    [[-2, -74], [-4 + sway, 30], 16],
    [[12, -72], [18 + sway, 24], 16],
    [[28, -64], [38 + sway, 12], 14],
    [[44, -50], [56 + sway, 0], 11],
  ];
  for (const [root, tip, bulge] of bangs) {
    hairLock(ctx, root, tip, bulge, along(ctx, root[0], root[1], tip[0], tip[1], [[0, p.hairLight], [0.5, p.hair], [1, p.hairShade]]), alpha('#ffffff', 0.7));
  }
  // Side locks framing the face and falling over the shoulders.
  hairLock(ctx, [-44, -30], [-58 + sway * 0.5, 100], 11, along(ctx, -44, -30, -58, 100, [[0, p.hair], [1, p.hairShade]]), alpha('#ffffff', 0.5));
  hairLock(ctx, [46, -30], [62 + sway * 0.5, 90], 10, along(ctx, 46, -30, 62, 90, [[0, p.hair], [1, p.hairShade]]), alpha('#ffffff', 0.5));
  hairLock(ctx, [-34, -24], [-40 + sway, 170], 8, alpha(p.hairShade, 0.75), alpha('#ffffff', 0.35));
  hairLock(ctx, [40, -22], [50 + sway, 160], 7, alpha(p.hairShade, 0.7), alpha('#ffffff', 0.35));
  // Sheen band.
  ctx.strokeStyle = alpha('#ffffff', 0.55);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-36, -48);
  ctx.quadraticCurveTo(-6, -64, 26, -52);
  ctx.stroke();
  // Circlet: a crescent with a floating pearl.
  ctx.strokeStyle = along(ctx, -50, -34, 50, -34, [[0, '#9a8ac8'], [0.5, '#f0eaff'], [1, '#9a8ac8']]);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-50, -34);
  ctx.quadraticCurveTo(0, -54, 50, -34);
  ctx.stroke();
  ctx.strokeStyle = '#e0f4ff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -46, 6, Math.PI * 0.3, Math.PI * 1.7);
  ctx.stroke();
  gem(ctx, 0, -49, 5, '#bfefff');
  ctx.restore();
  // A short translucent veil from the crown, drifting.
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = vgrad(ctx, 70, 90, 130, 180, [[0, '#d8d0f0'], [1, '#a45bd6']]);
  ctx.beginPath();
  ctx.moveTo(86, 118);
  ctx.quadraticCurveTo(48, 240, 66 + Math.sin(t * 0.8) * 8, 330);
  ctx.quadraticCurveTo(114, 280, 126, 122);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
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
    mirelleBackHair(c, p, t, pose);
    mirelleBody(c, p, t, pose);
    neck(c, p, pose.headTilt);
    mirelleHead(c, p, t, pose);
    mirelleArms(c, p, t, pose);
  }, { colour: '#c8e8ff', from: 'right' });
  if (pose.sparkle > 0.5) {
    for (let i = 0; i < 6; i += 1) {
      const a = t * 1.1 + (i / 6) * Math.PI * 2;
      sparkle(ctx, 130 + Math.cos(a) * 100, 220 + Math.sin(a) * 160, 5 + Math.sin(t * 3 + i) * 2, '#e0f0ff', 0.8);
    }
  }
  ctx.restore();
}

/** Draw a duelist by key ('kaelen' | 'mirelle'). */
export function drawDuelist(ctx, key, x, y, w, h, options = {}) {
  if (key === 'mirelle') drawMirelle(ctx, x, y, w, h, options);
  else drawKaelen(ctx, x, y, w, h, options);
}
