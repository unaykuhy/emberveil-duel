// Every card's illustration, painted by code. One painter per card, keyed by the `art`
// name in the card database: no two cards share a picture. Each painter draws inside a
// w×h window and scales with it, so the same art serves a zone card, a hand card and the
// full-size preview. Palette and subject follow the card's Sigil.

import {
  alpha, animeGrade, bolt, burst, crystal, eye, flame, glow, halftone, hash01, hgrad, mix, motes, poly,
  rgrad, ridge, runeRing, smoothPath, sparkle, speedLines, stars, vgrad, vignette, wave, wing,
} from './draw.js';

/** The base of a scene: sky wash, halo behind the subject, optional rays and ground. */
function backdrop(ctx, w, h, {
  top = '#140c22', bottom = '#050308', halo = null, hx = 0.5, hy = 0.52, hr = 0.62,
  rays = 0, rayColour = '#ffffff', ground = null, groundY = 0.78,
} = {}) {
  ctx.fillStyle = vgrad(ctx, 0, 0, w, h, [[0, top], [0.62, mix(top, bottom, 0.6)], [1, bottom]]);
  ctx.fillRect(0, 0, w, h);
  if (rays > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = rayColour;
    for (let i = 0; i < rays; i += 1) {
      const angle = (i / rays) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(w * hx, h * hy);
      ctx.lineTo(w * hx + Math.cos(angle - 0.045) * w * 1.2, h * hy + Math.sin(angle - 0.045) * w * 1.2);
      ctx.lineTo(w * hx + Math.cos(angle + 0.045) * w * 1.2, h * hy + Math.sin(angle + 0.045) * w * 1.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  if (halo) glow(ctx, w * hx, h * hy, w * hr, halo, 0.55);
  if (ground) {
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(0, h * groundY);
    ctx.lineTo(w, h * groundY);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }
}

/** Thin horizontal rune lines across a scene, like an etched horizon. */
function etchLines(ctx, w, h, y, colour, count = 3) {
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(0.5, h * 0.004);
  for (let i = 0; i < count; i += 1) {
    const yy = h * y + i * h * 0.022;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, yy);
    ctx.lineTo(w * 0.92, yy);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A half-body anime figure: a wind-blown layered robe with folds and trim, a belted
 * waist, shoulder pauldrons, arms, and a face with a tapered chin, big expressive eyes
 * and layered bangs. Degrades gracefully at soldier size.
 */
function figure(ctx, x, y, s, body, trim = null, skin = '#f2c9a6') {
  const dark = mix(body, '#140608', 0.52);
  const light = mix(body, '#fff2d8', 0.42);
  const hair = mix(body, '#1a0a12', 0.6);
  const hairHi = mix(hair, '#fff0d0', 0.35);
  const hy = y - s * 1.2;
  const r = s * 0.185;
  // Ground shadow.
  ctx.fillStyle = alpha('#000000', 0.4);
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.015, s * 0.46, s * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  // Boots under the hem.
  ctx.fillStyle = '#241014';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.13, y - s * 0.025, s * 0.085, s * 0.045, 0.12, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.14, y - s * 0.025, s * 0.085, s * 0.045, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Robe: flared, asymmetric, wind-blown.
  ctx.fillStyle = vgrad(ctx, x - s * 0.5, y - s * 0.9, s, s * 1.05, [[0, light], [0.42, body], [1, dark]]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.47, y);
  ctx.quadraticCurveTo(x - s * 0.38, y - s * 0.48, x - s * 0.19, y - s * 0.8);
  ctx.quadraticCurveTo(x, y - s * 0.92, x + s * 0.19, y - s * 0.8);
  ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.48, x + s * 0.51, y);
  ctx.quadraticCurveTo(x + s * 0.25, y + s * 0.055, x, y + s * 0.01);
  ctx.quadraticCurveTo(x - s * 0.25, y + s * 0.055, x - s * 0.47, y);
  ctx.closePath();
  ctx.fill();
  // Robe folds: long shadow strokes that follow the sway.
  ctx.strokeStyle = alpha(dark, 0.6);
  ctx.lineWidth = Math.max(0.5, s * 0.022);
  for (const f of [-0.52, -0.2, 0.18, 0.52]) {
    ctx.beginPath();
    ctx.moveTo(x + f * s * 0.4, y - s * 0.62);
    ctx.quadraticCurveTo(x + f * s * 0.62, y - s * 0.32, x + f * s * 0.86, y - s * 0.02);
    ctx.stroke();
  }
  ctx.strokeStyle = alpha(light, 0.5);
  ctx.lineWidth = Math.max(0.4, s * 0.012);
  for (const f of [-0.34, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x + f * s * 0.5, y - s * 0.6);
    ctx.quadraticCurveTo(x + f * s * 0.7, y - s * 0.3, x + f * s * 0.95, y - s * 0.02);
    ctx.stroke();
  }
  // Trim along the hem and the chest opening.
  if (trim) {
    ctx.strokeStyle = trim;
    ctx.lineWidth = Math.max(0.8, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(x - s * 0.44, y - s * 0.03);
    ctx.quadraticCurveTo(x - s * 0.2, y + s * 0.03, x, y - s * 0.005);
    ctx.quadraticCurveTo(x + s * 0.24, y + s * 0.03, x + s * 0.48, y - s * 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.02, y - s * 0.82);
    ctx.lineTo(x, y - s * 0.5);
    ctx.stroke();
  }
  // Sash.
  ctx.fillStyle = trim ?? mix(body, '#e8c060', 0.55);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.2, y - s * 0.55);
  ctx.quadraticCurveTo(x, y - s * 0.48, x + s * 0.21, y - s * 0.56);
  ctx.lineTo(x + s * 0.22, y - s * 0.42);
  ctx.quadraticCurveTo(x, y - s * 0.35, x - s * 0.21, y - s * 0.43);
  ctx.closePath();
  ctx.fill();
  // Pauldrons and arms.
  for (const dir of [-1, 1]) {
    ctx.fillStyle = vgrad(ctx, x, y - s * 0.8, s * 0.2 * dir, s * 0.3, [[0, light], [1, dark]]);
    ctx.beginPath();
    ctx.ellipse(x + dir * s * 0.23, y - s * 0.72, s * 0.11, s * 0.075, dir * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = body;
    ctx.lineWidth = Math.max(0.6, s * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + dir * s * 0.22, y - s * 0.66);
    ctx.quadraticCurveTo(x + dir * s * 0.34, y - s * 0.44, x + dir * s * 0.3, y - s * 0.28);
    ctx.stroke();
  }
  // Neck.
  ctx.fillStyle = mix(skin, '#000000', 0.18);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.05, y - s * 0.8);
  ctx.lineTo(x - s * 0.045, y - s * 0.88);
  ctx.lineTo(x + s * 0.045, y - s * 0.88);
  ctx.lineTo(x + s * 0.05, y - s * 0.8);
  ctx.closePath();
  ctx.fill();
  // Back hair: a big silhouette mass behind the head.
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(x, hy - r * 0.15, r * 1.32, r * 1.42, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * r * 0.9, hy - r * 0.4);
    ctx.quadraticCurveTo(x + dir * r * 1.5, hy + r * 0.8, x + dir * r * 1.05, hy + r * 1.7);
    ctx.quadraticCurveTo(x + dir * r * 0.75, hy + r * 0.8, x + dir * r * 0.6, hy + r * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  // Face.
  ctx.fillStyle = vgrad(ctx, x, hy - r, r * 2, r * 2.2, [[0, mix(skin, '#ffffff', 0.18)], [0.65, skin], [1, mix(skin, '#b05040', 0.22)]]);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.82, hy - r * 0.15);
  ctx.bezierCurveTo(x - r * 0.92, hy - r * 1.15, x + r * 0.92, hy - r * 1.15, x + r * 0.82, hy - r * 0.15);
  ctx.bezierCurveTo(x + r * 0.72, hy + r * 0.5, x + r * 0.3, hy + r * 0.92, x, hy + r * 1.02);
  ctx.bezierCurveTo(x - r * 0.3, hy + r * 0.92, x - r * 0.72, hy + r * 0.5, x - r * 0.82, hy - r * 0.15);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = mix(skin, '#b05040', 0.12);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + dir * r * 0.82, hy + r * 0.08, r * 0.1, r * 0.2, dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyes: big anime almond shapes with a lash line and a highlight.
  for (const dir of [-1, 1]) {
    const ex = x + dir * r * 0.38;
    const ey = hy + r * 0.12;
    const ew = r * 0.52;
    ctx.fillStyle = '#2a1220';
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.5, ey);
    ctx.quadraticCurveTo(ex, ey - ew * 0.62, ex + ew * 0.5, ey - ew * 0.05);
    ctx.quadraticCurveTo(ex, ey + ew * 0.5, ex - ew * 0.5, ey);
    ctx.fill();
    ctx.fillStyle = '#f8f2ea';
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.42, ey);
    ctx.quadraticCurveTo(ex, ey - ew * 0.48, ex + ew * 0.42, ey - ew * 0.02);
    ctx.quadraticCurveTo(ex, ey + ew * 0.38, ex - ew * 0.42, ey);
    ctx.fill();
    ctx.fillStyle = rgrad(ctx, ex, ey, ew * 0.26, [[0, '#a8e8ff'], [0.5, '#2a7aa8'], [1, '#0a2038']]);
    ctx.beginPath();
    ctx.arc(ex, ey - ew * 0.02, ew * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120a14';
    ctx.beginPath();
    ctx.ellipse(ex, ey - ew * 0.02, ew * 0.1, ew * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - ew * 0.1, ey - ew * 0.14, ew * 0.09, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash.
    ctx.strokeStyle = '#1e0c18';
    ctx.lineWidth = Math.max(0.6, r * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.5, ey);
    ctx.quadraticCurveTo(ex, ey - ew * 0.6, ex + ew * 0.52, ey - ew * 0.08);
    ctx.stroke();
  }
  // Brows.
  ctx.strokeStyle = hair;
  ctx.lineWidth = Math.max(0.5, r * 0.06);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * r * 0.18, hy - r * 0.28);
    ctx.quadraticCurveTo(x + dir * r * 0.4, hy - r * 0.36, x + dir * r * 0.6, hy - r * 0.26);
    ctx.stroke();
  }
  // Nose tick, mouth, blush.
  ctx.strokeStyle = alpha('#a05040', 0.7);
  ctx.lineWidth = Math.max(0.4, r * 0.04);
  ctx.beginPath();
  ctx.moveTo(x + r * 0.02, hy + r * 0.38);
  ctx.lineTo(x - r * 0.04, hy + r * 0.44);
  ctx.stroke();
  ctx.strokeStyle = '#b04050';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, hy + r * 0.62);
  ctx.quadraticCurveTo(x, hy + r * 0.72, x + r * 0.1, hy + r * 0.62);
  ctx.stroke();
  ctx.fillStyle = alpha('#ff7090', 0.35);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + dir * r * 0.5, hy + r * 0.42, r * 0.16, r * 0.08, dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bangs: layered triangular locks with a sheen band.
  ctx.fillStyle = vgrad(ctx, x, hy - r * 1.3, r * 2, r * 1.3, [[0, hairHi], [0.5, hair], [1, mix(hair, '#000000', 0.3)]]);
  const locks = [
    [-0.78, 0.05, -0.55, 0.55],
    [-0.55, -0.25, -0.28, 0.34],
    [-0.3, -0.4, -0.02, 0.22],
    [0, -0.42, 0.28, 0.3],
    [0.32, -0.36, 0.56, 0.42],
    [0.56, -0.2, 0.78, 0.2],
  ];
  for (const [ax, ay, bx, by] of locks) {
    ctx.beginPath();
    ctx.moveTo(x + r * ax * 0.6, hy - r * 1.05);
    ctx.quadraticCurveTo(x + r * ax * 1.1, hy + r * (ay * 0.4 - 0.4), x + r * bx, hy + r * by);
    ctx.quadraticCurveTo(x + r * (ax * 0.7 + bx * 0.3), hy - r * 0.4, x + r * (ax * 0.8 + bx * 0.2), hy - r * 1.0);
    ctx.closePath();
    ctx.fill();
  }
  // Hair sheen.
  ctx.strokeStyle = alpha(hairHi, 0.7);
  ctx.lineWidth = Math.max(0.5, r * 0.1);
  ctx.beginPath();
  ctx.ellipse(x, hy - r * 0.5, r * 0.8, r * 0.45, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  // A hair ornament in the trim colour.
  if (trim) {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(x + r * 0.78, hy - r * 0.7, Math.max(0.8, r * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A horned skull or beast head; used by several Hollow cards. */
function skull(ctx, x, y, s, colour, eyeColour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.4, Math.PI, 0);
  ctx.quadraticCurveTo(x + s * 0.4, y + s * 0.4, x + s * 0.18, y + s * 0.46);
  ctx.lineTo(x - s * 0.18, y + s * 0.46);
  ctx.quadraticCurveTo(x - s * 0.4, y + s * 0.4, x - s * 0.4, y);
  ctx.fill();
  ctx.fillStyle = '#0a0610';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.16, y - s * 0.02, s * 0.09, s * 0.12, -0.2, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.16, y - s * 0.02, s * 0.09, s * 0.12, 0.2, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, x - s * 0.16, y - s * 0.02, s * 0.1, eyeColour, 0.9);
  glow(ctx, x + s * 0.16, y - s * 0.02, s * 0.1, eyeColour, 0.9);
}

// ---------------------------------------------------------------------------- EMBER

function emberSquire(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a0f0a', bottom: '#0a0304', halo: '#ff7a3c', rays: 9, rayColour: '#ffb066', ground: '#160806', groundY: 0.8 });
  // A distant ember keep on a crag.
  ctx.fillStyle = '#1c0b09';
  poly(ctx, [[w * 0.62, h * 0.8], [w * 0.68, h * 0.55], [w * 0.76, h * 0.62], [w * 0.82, h * 0.5], [w * 0.9, h * 0.8]]);
  ctx.fillStyle = '#ff7a3c';
  for (const [x, y] of [[0.67, 0.6], [0.78, 0.56], [0.85, 0.66]]) {
    ctx.globalAlpha = 0.8;
    ctx.fillRect(w * x, h * y, w * 0.012, h * 0.03);
  }
  ctx.globalAlpha = 1;
  // The squire, sword raised, cloak snapping.
  const x = w * 0.4;
  const y = h * 0.82;
  const s = h * 0.44;
  ctx.fillStyle = '#5d1712';
  smoothPath(ctx, [[x - s * 0.34, y - s * 0.9], [x - s * 0.7, y - s * 0.5], [x - s * 0.52, y - s * 0.1], [x - s * 0.3, y - s * 0.2]]);
  ctx.fill();
  figure(ctx, x, y, s, '#a8271f', '#e8b95c');
  // Arm and sword.
  ctx.strokeStyle = '#a8271f';
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + s * 0.2, y - s * 0.78);
  ctx.lineTo(x + s * 0.5, y - s * 1.05);
  ctx.stroke();
  const tipY = y - s * 1.55;
  ctx.strokeStyle = '#f2d7a0';
  ctx.lineWidth = s * 0.055;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.5, y - s * 1.05);
  ctx.lineTo(x + s * 0.62, tipY);
  ctx.stroke();
  glow(ctx, x + s * 0.62, tipY, s * 0.35, '#ffb066', 0.9);
  flame(ctx, x + s * 0.62, tipY, s * 0.3, '#ff7a3c', '#ffe6a8');
  // Shield.
  ctx.fillStyle = '#6d1a14';
  ctx.strokeStyle = '#e8b95c';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.42, y - s * 0.72);
  ctx.lineTo(x - s * 0.12, y - s * 0.72);
  ctx.lineTo(x - s * 0.14, y - s * 0.32);
  ctx.quadraticCurveTo(x - s * 0.28, y - s * 0.16, x - s * 0.42, y - s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  motes(ctx, w, h, t, 22, '#ffb066', { a: 0.7 });
  vignette(ctx, w, h, 0.55);
}

function cinderHound(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#1d0a08', bottom: '#070203', halo: '#ff5a2a', hx: 0.45, hy: 0.6, ground: '#120605', groundY: 0.74 });
  // Slag pillars.
  ctx.fillStyle = '#170a08';
  poly(ctx, [[0, h * 0.74], [w * 0.1, h * 0.4], [w * 0.2, h * 0.74]]);
  poly(ctx, [[w * 0.82, h * 0.74], [w * 0.92, h * 0.46], [w, h * 0.74]]);
  const x = w * 0.5;
  const y = h * 0.72;
  const s = h * 0.36;
  // Body, leaping.
  ctx.fillStyle = '#241110';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.5, s * 0.62, s * 0.3, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#241110';
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  for (const [dx, dy, dx2, dy2] of [[-0.4, 0.12, -0.6, -0.1], [-0.26, 0.16, -0.36, 0.4], [0.34, 0.12, 0.52, -0.06], [0.22, 0.16, 0.3, 0.42]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - s * 0.42 + dy * s * 0.2);
    ctx.lineTo(x + dx2 * s, y - s * 0.42 + dy2 * s);
    ctx.stroke();
  }
  // Head.
  ctx.fillStyle = '#2c1412';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.58, y - s * 0.66, s * 0.24, s * 0.17, 0.15, 0, Math.PI * 2);
  ctx.fill();
  poly(ctx, [[x + s * 0.74, y - s * 0.66], [x + s * 0.98, y - s * 0.6], [x + s * 0.74, y - s * 0.55]], { fill: '#2c1412' });
  // Tail.
  ctx.strokeStyle = '#241110';
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.58, y - s * 0.52);
  ctx.quadraticCurveTo(x - s * 0.9, y - s * 0.6, x - s * 0.86, y - s * 0.95);
  ctx.stroke();
  // Ember mane along the spine.
  for (let i = 0; i < 7; i += 1) {
    const f = i / 6;
    const fx = x - s * 0.45 + f * s * 0.9;
    const fy = y - s * (0.62 + Math.sin(f * Math.PI) * 0.16);
    const wob = Math.sin(t * 6 + i) * s * 0.02;
    flame(ctx, fx + wob, fy, s * (0.14 + 0.1 * Math.sin(f * Math.PI)), '#ff6a2a', '#ffd27a');
  }
  // Eyes.
  glow(ctx, x + s * 0.66, y - s * 0.68, s * 0.1, '#ffd27a', 1);
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(x + s * 0.66, y - s * 0.68, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
  motes(ctx, w, h, t, 18, '#ff9a4c', { a: 0.6 });
  vignette(ctx, w, h, 0.6);
}

function ashwingFalcon(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#241016', bottom: '#080305', halo: '#ff8a4c', hx: 0.5, hy: 0.45, rays: 6, rayColour: '#f0a060', ground: null });
  // Twilight clouds.
  ctx.fillStyle = alpha('#3a1a1e', 0.7);
  for (const [cx, cy, rx, ry] of [[0.2, 0.72, 0.3, 0.07], [0.72, 0.8, 0.34, 0.08], [0.5, 0.64, 0.26, 0.05]]) {
    ctx.beginPath();
    ctx.ellipse(w * cx, h * cy, w * rx, h * ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const x = w * 0.5;
  const y = h * 0.5;
  const s = h * 0.3;
  // Wings of ash, spread.
  const flap = Math.sin(t * 4) * 0.06;
  wing(ctx, x - s * 0.05, y + s * 0.1, s * 1.15, hgrad(ctx, x - s * 1.2, y, s * 1.2, s * 0.4, [[0, '#2a1214'], [1, '#b0472c']]), '#e07a4a');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-1, 1);
  wing(ctx, s * 0.05, s * 0.1 + flap * s, s * 1.15, hgrad(ctx, -s * 0.05, y, s * 1.2, s * 0.4, [[0, '#2a1214'], [1, '#93381f']]));
  ctx.restore();
  // Body.
  ctx.fillStyle = '#1a0b0c';
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.16, s * 0.18, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head and beak.
  ctx.fillStyle = '#241012';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.18, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
  poly(ctx, [[x, y - s * 0.2], [x + s * 0.28, y - s * 0.12], [x, y - s * 0.08]], { fill: '#e8b95c' });
  // Eye.
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(x + s * 0.04, y - s * 0.22, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, x + s * 0.04, y - s * 0.22, s * 0.08, '#ffd27a', 0.9);
  // Tail feathers.
  ctx.strokeStyle = '#7a2d1c';
  ctx.lineWidth = s * 0.05;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.44);
    ctx.lineTo(x + i * s * 0.09, y + s * 0.8);
    ctx.stroke();
  }
  // Falling ash.
  ctx.fillStyle = alpha('#e8a070', 0.5);
  for (let i = 0; i < 14; i += 1) {
    const px = hash01(i * 7) * w;
    const py = (hash01(i * 11) * h + t * 8 + i * 3) % h;
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + hash01(i * 3) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  vignette(ctx, w, h, 0.55);
}

function magmaColossus(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#1c0905', bottom: '#090302', halo: '#ff4a1e', hx: 0.5, hy: 0.55, rays: 4, rayColour: '#ff6a2a', ground: '#120504', groundY: 0.84 });
  // Volcano cone.
  ctx.fillStyle = '#1a0a07';
  poly(ctx, [[w * 0.22, h * 0.84], [w * 0.44, h * 0.34], [w * 0.56, h * 0.34], [w * 0.8, h * 0.84]]);
  ctx.fillStyle = '#ff5a22';
  poly(ctx, [[w * 0.44, h * 0.34], [w * 0.5, h * 0.5], [w * 0.46, h * 0.62], [w * 0.4, h * 0.5]]);
  glow(ctx, w * 0.5, h * 0.36, w * 0.16, '#ff6a2a', 0.6);
  // The colossus: boulders with lava seams.
  const c = { x: w * 0.5, y: h * 0.6 };
  const s = h * 0.34;
  const stone = vgrad(ctx, 0, c.y - s, w, s * 2, [[0, '#4a2c24'], [0.6, '#2a1410'], [1, '#160807']]);
  ctx.fillStyle = stone;
  poly(ctx, [[c.x - s * 0.5, c.y - s * 0.2], [c.x - s * 0.62, c.y + s * 0.7], [c.x + s * 0.62, c.y + s * 0.7], [c.x + s * 0.5, c.y - s * 0.2]]);
  // Head.
  poly(ctx, [[c.x - s * 0.24, c.y - s * 0.5], [c.x - s * 0.2, c.y - s * 0.92], [c.x + s * 0.2, c.y - s * 0.92], [c.x + s * 0.26, c.y - s * 0.48], [c.x, c.y - s * 0.34]]);
  // Shoulders and fists.
  poly(ctx, [[c.x - s * 0.46, c.y - s * 0.14], [c.x - s * 0.86, c.y + s * 0.1], [c.x - s * 0.7, c.y + s * 0.38], [c.x - s * 0.36, c.y + s * 0.18]]);
  poly(ctx, [[c.x + s * 0.46, c.y - s * 0.14], [c.x + s * 0.86, c.y + s * 0.1], [c.x + s * 0.7, c.y + s * 0.38], [c.x + s * 0.36, c.y + s * 0.18]]);
  // Lava seams.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.6 + 0.4 * Math.sin(t * 3);
  ctx.strokeStyle = alpha('#ff7a2a', pulse);
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  const seams = [
    [[-0.3, -0.1], [-0.18, 0.14], [-0.28, 0.4], [-0.1, 0.62]],
    [[0.3, -0.1], [0.16, 0.2], [0.3, 0.44], [0.12, 0.64]],
    [[-0.12, -0.8], [0.02, -0.6], [-0.06, -0.44], [0.1, -0.36]],
    [[-0.8, 0.14], [-0.62, 0.24]],
  ];
  for (const seam of seams) {
    ctx.beginPath();
    seam.forEach(([ux, uy], i) => {
      const px = c.x + ux * s;
      const py = c.y + uy * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
  // Eyes.
  glow(ctx, c.x - s * 0.1, c.y - s * 0.66, s * 0.12, '#ffd27a', 1);
  glow(ctx, c.x + s * 0.1, c.y - s * 0.66, s * 0.12, '#ffd27a', 1);
  ctx.fillStyle = '#ffe6a8';
  ctx.beginPath();
  ctx.arc(c.x - s * 0.1, c.y - s * 0.66, s * 0.035, 0, Math.PI * 2);
  ctx.arc(c.x + s * 0.1, c.y - s * 0.66, s * 0.035, 0, Math.PI * 2);
  ctx.fill();
  motes(ctx, w, h, t, 26, '#ff8a3c', { a: 0.7 });
  vignette(ctx, w, h, 0.65);
}

function solflareDrake(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a1206', bottom: '#0a0402', halo: '#ffb03a', hx: 0.5, hy: 0.45, hr: 0.55, rays: 16, rayColour: '#ffd27a' });
  // A solar disc behind the drake.
  ctx.fillStyle = rgrad(ctx, w * 0.5, h * 0.44, w * 0.26, [[0, '#fff2c0'], [0.6, '#ffb03a'], [1, alpha('#ff6a2a', 0)]]);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.44, w * 0.26, 0, Math.PI * 2);
  ctx.fill();
  const x = w * 0.5;
  const y = h * 0.56;
  const s = h * 0.32;
  // Wings of fire, wide.
  const flap = Math.sin(t * 2.2) * 0.05;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.2);
    ctx.bezierCurveTo(s * 0.5, -s * (1.1 + flap), s * 1.2, -s * (1.25 + flap), s * 1.55, -s * 0.5);
    ctx.bezierCurveTo(s * 1.1, -s * 0.5, s * 0.8, -s * 0.2, s * 0.72, s * 0.15);
    ctx.bezierCurveTo(s * 0.5, -s * 0.1, s * 0.3, -s * 0.05, 0, s * 0.1);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, 0, -s, s * 1.5, s * 1.2, [[0, '#ffe6a8'], [0.45, '#ff9a3c'], [1, '#a83218']]);
    ctx.fill();
    ctx.strokeStyle = alpha('#ffe6a8', 0.6);
    ctx.lineWidth = Math.max(0.6, s * 0.02);
    ctx.stroke();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = vgrad(ctx, x, y - s, s, s * 2, [[0, '#7a2414'], [1, '#3a0d08']]);
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.22, s * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  // Neck and head.
  ctx.strokeStyle = '#5a1a10';
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.3);
  ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.7, x + s * 0.5, y - s * 0.85);
  ctx.stroke();
  ctx.fillStyle = '#6a1e12';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.56, y - s * 0.88, s * 0.2, s * 0.13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Horns.
  ctx.strokeStyle = '#ffe6a8';
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.5, y - s * 0.98);
  ctx.quadraticCurveTo(x + s * 0.42, y - s * 1.2, x + s * 0.6, y - s * 1.26);
  ctx.moveTo(x + s * 0.68, y - s * 0.96);
  ctx.quadraticCurveTo(x + s * 0.78, y - s * 1.14, x + s * 0.94, y - s * 1.1);
  ctx.stroke();
  // Eye.
  glow(ctx, x + s * 0.6, y - s * 0.9, s * 0.1, '#ffe6a8', 1);
  // Tail.
  ctx.strokeStyle = '#4a120a';
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, y + s * 0.4);
  ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.7, x - s * 0.3, y + s * 1.0);
  ctx.stroke();
  flame(ctx, x - s * 0.3, y + s * 1.05, s * 0.24, '#ff8a2a', '#ffe6a8');
  motes(ctx, w, h, t, 30, '#ffd27a', { a: 0.7 });
  vignette(ctx, w, h, 0.55);
}

// ---------------------------------------------------------------------------- TIDE

function tidecallerNai(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#071a2a', bottom: '#020710', halo: '#3ea6d8', hx: 0.5, hy: 0.55, rays: 5, rayColour: '#7fd0f0', ground: '#04121e', groundY: 0.82 });
  // Spiral of water rising around the caller.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = alpha('#5fc8f0', 0.5 - i * 0.12);
    ctx.lineWidth = Math.max(1, h * 0.012);
    ctx.beginPath();
    for (let k = 0; k <= 40; k += 1) {
      const f = k / 40;
      const angle = f * Math.PI * 3.2 + t * 0.8 + i * 2;
      const r = w * (0.12 + f * 0.22);
      const px = w * 0.5 + Math.cos(angle) * r;
      const py = h * 0.82 - f * h * 0.52 + Math.sin(angle) * r * 0.18;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // The caller: robe of sea-glass, long hair.
  const x = w * 0.5;
  const y = h * 0.8;
  const s = h * 0.4;
  ctx.fillStyle = vgrad(ctx, x - s * 0.5, y - s, s, s, [[0, '#2c7a9a'], [1, '#0d3348']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.44, y);
  ctx.quadraticCurveTo(x - s * 0.26, y - s * 0.7, x - s * 0.14, y - s * 0.98);
  ctx.lineTo(x + s * 0.14, y - s * 0.98);
  ctx.quadraticCurveTo(x + s * 0.26, y - s * 0.7, x + s * 0.44, y);
  ctx.closePath();
  ctx.fill();
  // Hair.
  ctx.fillStyle = '#0c2a3a';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.05, s * 0.2, s * 0.24, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#0c2a3a';
  ctx.lineWidth = s * 0.05;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * s * 0.07, y - s * 1.1);
    ctx.quadraticCurveTo(x + i * s * 0.16, y - s * 0.8, x + i * s * 0.1 + Math.sin(t + i) * s * 0.02, y - s * 0.55);
    ctx.stroke();
  }
  // Face.
  ctx.fillStyle = '#bfe0e6';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.04, s * 0.15, s * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.06, y - s * 1.06, s * 0.06, '#2a9ac0');
  eye(ctx, x + s * 0.06, y - s * 1.06, s * 0.06, '#2a9ac0');
  // Arms lifting a globe of water.
  ctx.strokeStyle = '#2c7a9a';
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.16, y - s * 0.8);
  ctx.lineTo(x - s * 0.05, y - s * 1.05);
  ctx.moveTo(x + s * 0.16, y - s * 0.8);
  ctx.lineTo(x + s * 0.05, y - s * 1.05);
  ctx.stroke();
  const orbY = y - s * 1.24 + Math.sin(t * 2) * s * 0.02;
  ctx.fillStyle = rgrad(ctx, x, orbY, s * 0.16, [[0, '#d8f6ff'], [0.5, '#5fc8f0'], [1, alpha('#1b5f8a', 0.4)]]);
  ctx.beginPath();
  ctx.arc(x, orbY, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, x, orbY, s * 0.3, '#7fd0f0', 0.7);
  motes(ctx, w, h, t, 24, '#7fd0f0', { a: 0.6 });
  vignette(ctx, w, h, 0.55, '#02060c');
}

function coralSentinel(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#07212a', bottom: '#020a0e', halo: '#3ec8b0', hx: 0.5, hy: 0.6, ground: '#031218', groundY: 0.82 });
  // Coral pillars behind.
  for (const [cx, col, sz] of [[0.14, '#1a5a5a', 0.34], [0.3, '#226a62', 0.24], [0.78, '#1a5a5a', 0.3], [0.9, '#226a62', 0.2]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(w * cx - w * 0.02, h * 0.84);
    ctx.bezierCurveTo(w * cx - w * 0.06, h * (0.84 - sz), w * cx - w * 0.02, h * (0.84 - sz * 1.2), w * cx, h * (0.84 - sz * 1.3));
    ctx.bezierCurveTo(w * cx + w * 0.03, h * (0.84 - sz * 1.1), w * cx + w * 0.07, h * (0.84 - sz * 0.8), w * cx + w * 0.03, h * 0.84);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(w * cx + (hash01(cx * 100 + i) - 0.5) * w * 0.08, h * (0.84 - sz * (0.4 + i * 0.2)), w * 0.012, 0, Math.PI * 2);
      ctx.fillStyle = '#2a8a7a';
      ctx.fill();
    }
  }
  // The sentinel: a coral golem with a trident.
  const x = w * 0.5;
  const y = h * 0.8;
  const s = h * 0.38;
  ctx.fillStyle = vgrad(ctx, x - s * 0.5, y - s, s, s, [[0, '#3aa89a'], [0.5, '#1e6a62'], [1, '#0a302e']]);
  poly(ctx, [[x - s * 0.46, y], [x - s * 0.3, y - s * 0.72], [x - s * 0.1, y - s * 0.86], [x + s * 0.1, y - s * 0.86], [x + s * 0.3, y - s * 0.72], [x + s * 0.46, y]]);
  // Branching horns.
  ctx.strokeStyle = '#4fc8b0';
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * s * 0.14, y - s * 0.84);
    ctx.quadraticCurveTo(x + dir * s * 0.3, y - s * 1.05, x + dir * s * 0.22, y - s * 1.2);
    ctx.moveTo(x + dir * s * 0.26, y - s * 1.0);
    ctx.lineTo(x + dir * s * 0.38, y - s * 1.08);
    ctx.stroke();
  }
  // Eyes.
  glow(ctx, x - s * 0.09, y - s * 0.66, s * 0.07, '#a8ffe8', 1);
  glow(ctx, x + s * 0.09, y - s * 0.66, s * 0.07, '#a8ffe8', 1);
  // Trident.
  ctx.strokeStyle = '#cfe8dc';
  ctx.lineWidth = s * 0.04;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.6, y);
  ctx.lineTo(x + s * 0.6, y - s * 1.0);
  ctx.moveTo(x + s * 0.48, y - s * 0.92);
  ctx.lineTo(x + s * 0.72, y - s * 0.92);
  ctx.moveTo(x + s * 0.48, y - s * 0.92);
  ctx.lineTo(x + s * 0.5, y - s * 1.06);
  ctx.moveTo(x + s * 0.72, y - s * 0.92);
  ctx.lineTo(x + s * 0.7, y - s * 1.06);
  ctx.moveTo(x + s * 0.6, y - s * 0.92);
  ctx.lineTo(x + s * 0.6, y - s * 1.12);
  ctx.stroke();
  // Bubbles.
  ctx.strokeStyle = alpha('#a8ffe8', 0.5);
  for (let i = 0; i < 9; i += 1) {
    const bx = hash01(i * 5) * w;
    const by = h - ((t * 20 + i * 37) % h);
    ctx.beginPath();
    ctx.arc(bx, by, 1.5 + hash01(i) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  vignette(ctx, w, h, 0.6, '#010608');
}

function abyssalKraken(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#061426', bottom: '#010309', halo: '#2a5aa8', hx: 0.5, hy: 0.4 });
  // Storm sea.
  ctx.fillStyle = '#04101e';
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  for (let i = 0; i < 4; i += 1) {
    wave(ctx, (i * w) / 3.4 - w * 0.05, h * (0.7 + i * 0.05), w * 0.36, h * 0.12, alpha('#2a6a9a', 0.6 - i * 0.1));
  }
  // Lightning.
  bolt(ctx, w * 0.78, h * 0.08, w * 0.66, h * 0.5, alpha('#a8d8ff', 0.8), Math.max(1, h * 0.012), 5);
  // Tentacles rising from the deep.
  const tentacles = [
    { x: 0.46, sway: 1.0, len: 0.6, wdt: 0.05 },
    { x: 0.56, sway: -0.8, len: 0.52, wdt: 0.045 },
    { x: 0.36, sway: 1.3, len: 0.42, wdt: 0.035 },
    { x: 0.66, sway: -1.2, len: 0.46, wdt: 0.04 },
    { x: 0.5, sway: 0.6, len: 0.7, wdt: 0.055 },
  ];
  for (const [i, tt] of tentacles.entries()) {
    const baseX = w * tt.x;
    const topY = h * (0.72 - tt.len);
    ctx.fillStyle = vgrad(ctx, baseX, topY, w * tt.wdt, h * tt.len, [[0, '#5a3a8a'], [0.6, '#2a1a4a'], [1, '#0e0a20']]);
    ctx.beginPath();
    ctx.moveTo(baseX - w * tt.wdt, h * 0.74);
    ctx.bezierCurveTo(
      baseX - w * tt.wdt * 1.4, h * (0.6 - tt.len * 0.4),
      baseX + Math.sin(t * 1.2 + i) * w * 0.05 + w * tt.wdt * tt.sway, topY + h * 0.08,
      baseX + Math.sin(t * 1.2 + i) * w * 0.06 + w * tt.wdt * tt.sway * 1.4, topY,
    );
    ctx.bezierCurveTo(
      baseX + Math.sin(t * 1.2 + i) * w * 0.04 + w * tt.wdt * 0.4, topY + h * 0.06,
      baseX + w * tt.wdt * 0.2, h * 0.6,
      baseX + w * tt.wdt, h * 0.74,
    );
    ctx.closePath();
    ctx.fill();
    // Suckers.
    ctx.fillStyle = alpha('#a88ae0', 0.5);
    for (let k = 1; k < 6; k += 1) {
      const f = k / 6;
      const px = baseX + Math.sin(t * 1.2 + i + f * 2) * w * 0.03;
      const py = h * 0.74 - (h * 0.74 - topY) * f;
      ctx.beginPath();
      ctx.arc(px, py, w * 0.008 * (1 - f * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The eye in the storm.
  glow(ctx, w * 0.5, h * 0.22, w * 0.12, '#a45bd6', 0.8);
  eye(ctx, w * 0.5, h * 0.22, w * 0.14, '#e8c25c');
  // Rain.
  ctx.strokeStyle = alpha('#a8d8ff', 0.28);
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i += 1) {
    const rx = hash01(i * 3) * w;
    const ry = (hash01(i * 9) * h + t * 260) % h;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - w * 0.008, ry + h * 0.03);
    ctx.stroke();
  }
  vignette(ctx, w, h, 0.66, '#010208');
}

function mistralNymph(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a2430', bottom: '#03101a', halo: '#5fd0d8', hx: 0.5, hy: 0.5, rays: 7, rayColour: '#a8f0f0', ground: '#04141e', groundY: 0.84 });
  // Swirling wind ribbons.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = alpha(i % 2 ? '#a8f0f0' : '#5fd0d8', 0.4);
    ctx.lineWidth = Math.max(1, h * 0.01);
    ctx.beginPath();
    for (let k = 0; k <= 40; k += 1) {
      const f = k / 40;
      const px = w * (0.1 + f * 0.8);
      const py = h * (0.3 + i * 0.14) + Math.sin(f * 9 + t * 2 + i) * h * 0.05;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // The nymph, dancing with a ribbon.
  const x = w * 0.5;
  const y = h * 0.82;
  const s = h * 0.36;
  const lean = Math.sin(t * 1.4) * 0.03;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  // Skirt.
  ctx.fillStyle = vgrad(ctx, -s * 0.4, -s, s * 0.8, s, [[0, '#8ae0e0'], [1, '#1a6a7a']]);
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, 0);
  ctx.quadraticCurveTo(-s * 0.12, -s * 0.7, -s * 0.1, -s * 0.92);
  ctx.lineTo(s * 0.1, -s * 0.92);
  ctx.quadraticCurveTo(s * 0.12, -s * 0.7, s * 0.3, 0);
  ctx.closePath();
  ctx.fill();
  // Bodice.
  ctx.fillStyle = '#a8e8e0';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.98, s * 0.13, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = '#c8f0ea';
  ctx.beginPath();
  ctx.arc(0, -s * 1.18, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  // Hair, streaming.
  ctx.fillStyle = '#2a8a8a';
  ctx.beginPath();
  ctx.ellipse(0, -s * 1.24, s * 0.15, s * 0.13, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#2a8a8a';
  ctx.lineWidth = s * 0.035;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.1 + i * s * 0.05, -s * 1.26);
    ctx.quadraticCurveTo(-s * 0.3 + i * s * 0.06, -s * 1.45, -s * 0.5 + i * s * 0.08 + Math.sin(t * 2 + i) * s * 0.04, -s * 1.3);
    ctx.stroke();
  }
  eye(ctx, -s * 0.05, -s * 1.19, s * 0.05, '#2a9aa8');
  eye(ctx, s * 0.05, -s * 1.19, s * 0.05, '#2a9aa8');
  // Arms.
  ctx.strokeStyle = '#c8f0ea';
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.96);
  ctx.quadraticCurveTo(-s * 0.4, -s * 1.1 + Math.sin(t * 2) * s * 0.05, -s * 0.46, -s * 0.94);
  ctx.moveTo(s * 0.1, -s * 0.96);
  ctx.quadraticCurveTo(s * 0.42, -s * 0.9, s * 0.4, -s * 1.16 + Math.cos(t * 2) * s * 0.04);
  ctx.stroke();
  ctx.restore();
  motes(ctx, w, h, t, 26, '#a8f0f0', { a: 0.5 });
  vignette(ctx, w, h, 0.55, '#020a10');
}

// ---------------------------------------------------------------------------- VERDANT

function thornbackDryad(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a2414', bottom: '#020a06', halo: '#4fbf7a', hx: 0.5, hy: 0.5, rays: 8, rayColour: '#a8e8a8', ground: '#04140a', groundY: 0.86 });
  // Deep forest trunks.
  for (const [cx, tw, col] of [[0.16, 0.05, '#0c2a16'], [0.34, 0.03, '#123620'], [0.82, 0.055, '#0c2a16'], [0.66, 0.028, '#123620']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(w * cx - w * tw, h);
    ctx.quadraticCurveTo(w * cx - w * tw * 0.6, h * 0.5, w * cx - w * tw * 0.2, h * 0.2);
    ctx.lineTo(w * cx + w * tw * 0.25, h * 0.2);
    ctx.quadraticCurveTo(w * cx + w * tw * 0.7, h * 0.5, w * cx + w * tw, h);
    ctx.closePath();
    ctx.fill();
  }
  // Light shafts through the canopy.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.1;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = '#a8e8a8';
    ctx.beginPath();
    ctx.moveTo(w * (0.3 + i * 0.14), 0);
    ctx.lineTo(w * (0.42 + i * 0.14), 0);
    ctx.lineTo(w * (0.58 + i * 0.12), h);
    ctx.lineTo(w * (0.36 + i * 0.12), h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The dryad: a woman of bark and blossom.
  const x = w * 0.5;
  const y = h * 0.86;
  const s = h * 0.44;
  // Bark body.
  ctx.fillStyle = vgrad(ctx, x - s * 0.4, y - s, s, s, [[0, '#4a7a3a'], [0.5, '#2a4a20'], [1, '#101e0c']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.36, y);
  ctx.quadraticCurveTo(x - s * 0.24, y - s * 0.66, x - s * 0.12, y - s * 0.9);
  ctx.lineTo(x + s * 0.12, y - s * 0.9);
  ctx.quadraticCurveTo(x + s * 0.24, y - s * 0.66, x + s * 0.36, y);
  ctx.closePath();
  ctx.fill();
  // Bark ridges.
  ctx.strokeStyle = alpha('#0c1e08', 0.7);
  ctx.lineWidth = Math.max(0.5, s * 0.015);
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * s * 0.08, y - s * 0.02);
    ctx.quadraticCurveTo(x + i * s * 0.1, y - s * 0.5, x + i * s * 0.05, y - s * 0.86);
    ctx.stroke();
  }
  // Thorn vines.
  ctx.strokeStyle = '#6a8a3a';
  ctx.lineWidth = Math.max(1, s * 0.025);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * s * 0.3, y - s * 0.1);
    ctx.bezierCurveTo(x + dir * s * 0.55, y - s * 0.3, x + dir * s * 0.2, y - s * 0.6, x + dir * s * 0.42, y - s * 0.86);
    ctx.stroke();
    for (let k = 1; k < 5; k += 1) {
      const px = x + dir * s * (0.36 + 0.08 * Math.sin(k * 2));
      const py = y - s * (0.12 + k * 0.16);
      poly(ctx, [[px, py], [px + dir * s * 0.07, py - s * 0.03], [px, py - s * 0.05]], { fill: '#d8e8b0' });
    }
  }
  // Head and blossom crown.
  ctx.fillStyle = '#b8d8a0';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.02, s * 0.13, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.05, y - s * 1.04, s * 0.05, '#4fbf7a');
  eye(ctx, x + s * 0.05, y - s * 1.04, s * 0.05, '#4fbf7a');
  ctx.fillStyle = '#2a4a20';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.1, s * 0.16, s * 0.1, 0, Math.PI, 0);
  ctx.fill();
  for (let i = -2; i <= 2; i += 1) {
    ctx.fillStyle = i % 2 ? '#e8a8c0' : '#f0d0e0';
    ctx.beginPath();
    ctx.arc(x + i * s * 0.08, y - s * 1.16 - Math.abs(i) * s * 0.01, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  // Falling leaves.
  for (let i = 0; i < 14; i += 1) {
    const lx = (hash01(i * 7) * w + Math.sin(t + i) * w * 0.03) % w;
    const ly = (hash01(i * 13) * h + t * 14) % h;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(t + i);
    ctx.fillStyle = i % 3 ? alpha('#6ac88a', 0.7) : alpha('#c8e8a0', 0.6);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  vignette(ctx, w, h, 0.55, '#010604');
}

function verdantWarden(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0c2010', bottom: '#030a04', halo: '#7ad06a', hx: 0.5, hy: 0.55, ground: '#05140a', groundY: 0.8 });
  // Standing stones in a ring.
  for (const [cx, sh] of [[0.14, 0.3], [0.27, 0.2], [0.74, 0.24], [0.88, 0.34]]) {
    ctx.fillStyle = '#152a18';
    poly(ctx, [[w * cx - w * 0.03, h * 0.82], [w * cx - w * 0.024, h * (0.82 - sh)], [w * cx + w * 0.024, h * (0.82 - sh * 0.94)], [w * cx + w * 0.03, h * 0.82]]);
    ctx.strokeStyle = alpha('#7ad06a', 0.4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * cx, h * (0.82 - sh * 0.7));
    ctx.lineTo(w * cx, h * (0.82 - sh * 0.4));
    ctx.stroke();
  }
  // The warden: a great stag of wood and antlers.
  const x = w * 0.5;
  const y = h * 0.8;
  const s = h * 0.4;
  // Antlers.
  ctx.strokeStyle = '#c8b070';
  ctx.lineWidth = Math.max(1.2, s * 0.03);
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + dir * s * 0.06, y - s * 0.6);
    ctx.bezierCurveTo(x + dir * s * 0.2, y - s * 0.9, x + dir * s * 0.1, y - s * 1.1, x + dir * s * 0.3, y - s * 1.25);
    ctx.moveTo(x + dir * s * 0.16, y - s * 0.86);
    ctx.lineTo(x + dir * s * 0.34, y - s * 0.94);
    ctx.moveTo(x + dir * s * 0.13, y - s * 1.02);
    ctx.lineTo(x + dir * s * 0.3, y - s * 1.08);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = vgrad(ctx, x - s * 0.4, y - s * 0.5, s * 0.8, s * 0.5, [[0, '#4a7a3a'], [1, '#1a2e12']]);
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.28, s * 0.34, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#2a4a20';
  ctx.lineWidth = s * 0.06;
  for (const dx of [-0.2, -0.1, 0.12, 0.22]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - s * 0.18);
    ctx.lineTo(x + dx * s, y);
    ctx.stroke();
  }
  // Head.
  ctx.fillStyle = '#5a8a44';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.62, s * 0.13, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  poly(ctx, [[x - s * 0.06, y - s * 0.56], [x, y - s * 0.44], [x + s * 0.06, y - s * 0.56]], { fill: '#3a5a2a' });
  glow(ctx, x - s * 0.05, y - s * 0.64, s * 0.05, '#e8ffb0', 0.9);
  glow(ctx, x + s * 0.05, y - s * 0.64, s * 0.05, '#e8ffb0', 0.9);
  // Moss cloak.
  ctx.fillStyle = alpha('#6ac88a', 0.5);
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.arc(x + (hash01(i * 3) - 0.5) * s * 0.6, y - s * (0.1 + hash01(i) * 0.35), s * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  motes(ctx, w, h, t, 24, '#a8e8a0', { a: 0.55 });
  vignette(ctx, w, h, 0.6, '#010604');
}

function twinsoulChimera(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#1a1020', bottom: '#050208', halo: '#8ad06a', hx: 0.5, hy: 0.5, rays: 5, rayColour: '#c8e8a0' });
  // A rift behind the beast.
  ctx.strokeStyle = alpha('#a8e880', 0.5);
  ctx.lineWidth = Math.max(1, h * 0.008);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * (0.16 + i * 0.06), h * (0.24 + i * 0.08), 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The two-headed beast.
  const x = w * 0.5;
  const y = h * 0.8;
  const s = h * 0.36;
  // Body.
  ctx.fillStyle = vgrad(ctx, x - s * 0.6, y - s * 0.6, s * 1.2, s * 0.6, [[0, '#4a5a2a'], [1, '#18200c']]);
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.22, s * 0.55, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#2a3416';
  ctx.lineWidth = s * 0.08;
  for (const dx of [-0.36, -0.18, 0.18, 0.36]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - s * 0.12);
    ctx.lineTo(x + dx * s, y);
    ctx.stroke();
  }
  // Two necks and heads, one Verdant, one Hollow.
  const heads = [
    { dx: -0.3, col: '#6a9a3a', eyeCol: '#e8ffb0', tilt: -0.3 },
    { dx: 0.32, col: '#5a3a7a', eyeCol: '#e0a8ff', tilt: 0.3 },
  ];
  for (const [i, hd] of heads.entries()) {
    const hx = x + hd.dx * s;
    const hy = y - s * (0.66 + Math.sin(t * 1.5 + i) * 0.02);
    ctx.strokeStyle = hd.col;
    ctx.lineWidth = s * 0.12;
    ctx.beginPath();
    ctx.moveTo(x + hd.dx * s * 0.5, y - s * 0.3);
    ctx.quadraticCurveTo(hx, y - s * 0.4, hx, hy + s * 0.1);
    ctx.stroke();
    ctx.fillStyle = hd.col;
    ctx.beginPath();
    ctx.ellipse(hx, hy, s * 0.12, s * 0.15, hd.tilt, 0, Math.PI * 2);
    ctx.fill();
    eye(ctx, hx - s * 0.03, hy - s * 0.02, s * 0.05, hd.eyeCol);
    eye(ctx, hx + s * 0.04, hy - s * 0.02, s * 0.05, hd.eyeCol);
    // Horn.
    ctx.strokeStyle = i ? '#c8a0e8' : '#c8e8a0';
    ctx.lineWidth = s * 0.03;
    ctx.beginPath();
    ctx.moveTo(hx, hy - s * 0.12);
    ctx.quadraticCurveTo(hx + hd.dx * 0.4, hy - s * 0.3, hx + hd.dx * 0.2, hy - s * 0.36);
    ctx.stroke();
  }
  // Tail of twin flames.
  ctx.strokeStyle = '#3a4a1a';
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.52, y - s * 0.26);
  ctx.quadraticCurveTo(x - s * 0.8, y - s * 0.4, x - s * 0.82, y - s * 0.6);
  ctx.stroke();
  flame(ctx, x - s * 0.82, y - s * 0.64, s * 0.1, '#8ad06a', '#e8ffb0');
  flame(ctx, x - s * 0.72, y - s * 0.6, s * 0.07, '#a45bd6', '#e0a8ff');
  motes(ctx, w, h, t, 20, '#c8e8a0', { a: 0.5 });
  vignette(ctx, w, h, 0.6, '#030206');
}

// ---------------------------------------------------------------------------- HOLLOW

function hollowWisp(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#140a22', bottom: '#030108', halo: '#a45bd6', hx: 0.5, hy: 0.5, rays: 3, rayColour: '#d0a8f0' });
  // A drowned graveyard silhouetted below.
  ctx.fillStyle = '#0a0612';
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  for (let i = 0; i < 6; i += 1) {
    const gx = w * (0.1 + i * 0.16);
    ctx.fillStyle = '#120a20';
    ctx.beginPath();
    ctx.roundRect(gx - w * 0.02, h * 0.72 - (i % 3) * h * 0.03, w * 0.04, h * 0.11, w * 0.02);
    ctx.fill();
  }
  // The wisp: a flame with a watching eye.
  const cx = w * 0.5 + Math.sin(t * 1.2) * w * 0.03;
  const cy = h * 0.48 + Math.cos(t * 1.6) * h * 0.02;
  const s = h * 0.2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i += 1) {
    flame(ctx, cx + Math.sin(t * 2 + i) * s * 0.16, cy + i * s * 0.06, s * (1 - i * 0.22), alpha(i === 0 ? '#a45bd6' : '#d0a8f0', 0.5 - i * 0.12));
  }
  ctx.restore();
  // The eye.
  eye(ctx, cx, cy - s * 0.08, s * 0.44, '#e8c25c');
  // Tattered ribbons.
  ctx.strokeStyle = alpha('#a45bd6', 0.6);
  ctx.lineWidth = Math.max(1, s * 0.04);
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx + i * s * 0.1, cy + s * 0.2);
    ctx.quadraticCurveTo(cx + i * s * 0.18 + Math.sin(t * 2 + i) * s * 0.08, cy + s * 0.55, cx + i * s * 0.14, cy + s * 0.8);
    ctx.stroke();
  }
  motes(ctx, w, h, t, 22, '#d0a8f0', { a: 0.5 });
  vignette(ctx, w, h, 0.7, '#020106');
}

function voidReaper(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#120a1e', bottom: '#020106', halo: '#7a3aa8', hx: 0.52, hy: 0.45, rays: 4, rayColour: '#b07ad8', ground: '#080412', groundY: 0.84 });
  // Rift tears in the air.
  ctx.strokeStyle = alpha('#a45bd6', 0.45);
  ctx.lineWidth = Math.max(1, h * 0.006);
  for (let i = 0; i < 4; i += 1) {
    const rx = w * (0.16 + i * 0.22);
    ctx.beginPath();
    ctx.moveTo(rx, h * 0.14 + i * h * 0.04);
    ctx.quadraticCurveTo(rx + w * 0.05, h * 0.4, rx - w * 0.02, h * 0.66);
    ctx.stroke();
  }
  const x = w * 0.48;
  const y = h * 0.84;
  const s = h * 0.44;
  // Flowing robe.
  ctx.fillStyle = vgrad(ctx, x - s * 0.4, y - s, s, s, [[0, '#2a1a3e'], [0.6, '#160a24'], [1, '#08040e']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.36, y);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.5, x - s * 0.2, y - s * 0.84);
  ctx.quadraticCurveTo(x, y - s * 1.02, x + s * 0.2, y - s * 0.84);
  ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.36, y);
  ctx.quadraticCurveTo(x + s * 0.2, y + s * 0.04, x + s * 0.08, y - s * 0.02);
  ctx.quadraticCurveTo(x - s * 0.1, y + s * 0.05, x - s * 0.36, y);
  ctx.closePath();
  ctx.fill();
  // Hood.
  ctx.fillStyle = '#1e1030';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.2, y - s * 0.8);
  ctx.quadraticCurveTo(x - s * 0.22, y - s * 1.2, x, y - s * 1.24);
  ctx.quadraticCurveTo(x + s * 0.22, y - s * 1.2, x + s * 0.2, y - s * 0.8);
  ctx.quadraticCurveTo(x, y - s * 0.9, x - s * 0.2, y - s * 0.8);
  ctx.closePath();
  ctx.fill();
  // Darkness inside the hood with two eyes.
  ctx.fillStyle = '#040208';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.94, s * 0.13, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  glow(ctx, x - s * 0.05, y - s * 0.96, s * 0.06, '#d0a8f0', 1);
  glow(ctx, x + s * 0.05, y - s * 0.96, s * 0.06, '#d0a8f0', 1);
  // Scythe.
  ctx.strokeStyle = '#5a4a6a';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.44, y - s * 0.06);
  ctx.lineTo(x + s * 0.38, y - s * 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.38, y - s * 1.2);
  ctx.quadraticCurveTo(x + s * 0.05, y - s * 1.34, x - s * 0.05, y - s * 1.06);
  ctx.quadraticCurveTo(x + s * 0.14, y - s * 1.18, x + s * 0.38, y - s * 1.2);
  ctx.fillStyle = '#b8a8d0';
  ctx.fill();
  glow(ctx, x + s * 0.16, y - s * 1.2, s * 0.2, '#a45bd6', 0.5);
  // Soul sparks rising.
  for (let i = 0; i < 10; i += 1) {
    const px = (hash01(i * 5) * w + t * 6) % w;
    const py = (h * 0.9 - ((t * 22 + i * 30) % (h * 0.7)));
    glow(ctx, px, py, w * 0.012, '#d0a8f0', 0.5);
  }
  vignette(ctx, w, h, 0.66, '#010004');
}

function graveboundShade(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0c1020', bottom: '#020308', halo: '#6a7ad0', hx: 0.5, hy: 0.5, ground: '#060810', groundY: 0.84 });
  // Tombstones.
  for (let i = 0; i < 5; i += 1) {
    const gx = w * (0.1 + i * 0.2);
    ctx.fillStyle = '#10141f';
    ctx.beginPath();
    ctx.roundRect(gx, h * (0.72 + (i % 2) * 0.04), w * 0.05, h * 0.13, w * 0.02);
    ctx.fill();
  }
  // The shade: a bound spirit.
  const x = w * 0.5;
  const y = h * 0.82;
  const s = h * 0.4;
  ctx.fillStyle = vgrad(ctx, x - s * 0.3, y - s, s * 0.6, s, [[0, alpha('#8aa0e0', 0.85)], [1, alpha('#2a3a6a', 0.15)]]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.26, y - s * 0.2);
  ctx.quadraticCurveTo(x - s * 0.24, y - s * 0.8, x, y - s * 0.94);
  ctx.quadraticCurveTo(x + s * 0.24, y - s * 0.8, x + s * 0.26, y - s * 0.2);
  ctx.quadraticCurveTo(x + s * 0.16, y + s * 0.06, x + s * 0.08, y - s * 0.08);
  ctx.quadraticCurveTo(x - s * 0.08, y + s * 0.06, x - s * 0.26, y - s * 0.2);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = alpha('#b8c8f0', 0.9);
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.02, s * 0.11, s * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.045, y - s * 1.03, s * 0.045, '#6a7ad0');
  eye(ctx, x + s * 0.045, y - s * 1.03, s * 0.045, '#6a7ad0');
  // Chains.
  ctx.strokeStyle = alpha('#8a9ac8', 0.8);
  ctx.lineWidth = Math.max(1, s * 0.02);
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 5; k += 1) {
      const px = x + dir * s * (0.2 + k * 0.08);
      const py = y - s * (0.6 - k * 0.08) + Math.sin(t * 2 + k) * s * 0.02;
      ctx.beginPath();
      ctx.ellipse(px, py, s * 0.025, s * 0.04, dir * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  glow(ctx, x, y - s * 0.6, s * 0.6, '#6a7ad0', 0.35);
  motes(ctx, w, h, t, 16, '#b8c8f0', { a: 0.4 });
  vignette(ctx, w, h, 0.68, '#010204');
}

// ---------------------------------------------------------------------------- LUMEN

function lumenAcolyte(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a2410', bottom: '#0a0803', halo: '#f2d888', hx: 0.5, hy: 0.42, hr: 0.5, rays: 12, rayColour: '#fff0b0' });
  // A great rose window behind the acolyte.
  const cx = w * 0.5;
  const cy = h * 0.42;
  const r = Math.min(w, h) * 0.22;
  ctx.strokeStyle = alpha('#f2d888', 0.5);
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = alpha('#fff0b0', 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  const x = w * 0.5;
  const y = h * 0.84;
  const s = h * 0.36;
  // Robe.
  ctx.fillStyle = vgrad(ctx, x - s * 0.3, y - s, s * 0.6, s, [[0, '#f2e8c8'], [0.6, '#c8a858'], [1, '#6a5018']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.34, y);
  ctx.quadraticCurveTo(x - s * 0.22, y - s * 0.6, x - s * 0.12, y - s * 0.9);
  ctx.lineTo(x + s * 0.12, y - s * 0.9);
  ctx.quadraticCurveTo(x + s * 0.22, y - s * 0.6, x + s * 0.34, y);
  ctx.closePath();
  ctx.fill();
  // Stole.
  ctx.fillStyle = '#a87820';
  ctx.fillRect(x - s * 0.04, y - s * 0.88, s * 0.08, s * 0.8);
  // Head and hood.
  ctx.fillStyle = '#e8c8a8';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.02, s * 0.12, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.05, y - s * 1.03, s * 0.045, '#e8c25c');
  eye(ctx, x + s * 0.05, y - s * 1.03, s * 0.045, '#e8c25c');
  ctx.fillStyle = '#d8c088';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.08, s * 0.15, s * 0.1, 0, Math.PI, 0);
  ctx.fill();
  // Halo.
  ctx.strokeStyle = '#fff0b0';
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.beginPath();
  ctx.ellipse(x, y - s * 1.24, s * 0.18, s * 0.05, 0, 0, Math.PI * 2);
  ctx.stroke();
  glow(ctx, x, y - s * 1.24, s * 0.3, '#f2d888', 0.7);
  // Staff.
  ctx.strokeStyle = '#8a6a28';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.3, y - s * 0.02);
  ctx.lineTo(x + s * 0.34, y - s * 1.1);
  ctx.stroke();
  ctx.strokeStyle = '#fff0b0';
  ctx.beginPath();
  ctx.arc(x + s * 0.34, y - s * 1.18, s * 0.065, 0, Math.PI * 2);
  ctx.stroke();
  glow(ctx, x + s * 0.34, y - s * 1.18, s * 0.16, '#fff0b0', 0.8);
  motes(ctx, w, h, t, 26, '#ffe8a0', { a: 0.6 });
  vignette(ctx, w, h, 0.55);
}

function radiantSeraph(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a2208', bottom: '#0a0702', halo: '#ffe08a', hx: 0.5, hy: 0.4, hr: 0.5, rays: 18, rayColour: '#fff0b0' });
  const x = w * 0.5;
  const y = h * 0.44;
  const s = h * 0.3;
  // Many wings in tiers.
  for (let tier = 2; tier >= 0; tier -= 1) {
    const spread = 1.0 + tier * 0.35;
    const flap = Math.sin(t * 1.6 + tier) * 0.04;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(x, y + tier * s * 0.18);
      ctx.scale(dir, 1);
      ctx.rotate(-0.2 + flap + tier * 0.18);
      wing(ctx, 0, 0, s * spread, vgrad(ctx, 0, -s * spread, s * spread, s * spread, [
        [0, '#fff8e0'], [0.5, '#f2d888'], [1, tier === 0 ? '#c08a2a' : alpha('#c08a2a', 0.6)],
      ]), alpha('#fff8e0', 0.5));
      ctx.restore();
    }
  }
  // Halo rings.
  for (let i = 0; i < 2; i += 1) {
    ctx.strokeStyle = alpha('#fff0b0', 0.7 - i * 0.3);
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.62, s * (0.32 + i * 0.1), s * (0.08 + i * 0.03), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = vgrad(ctx, x - s * 0.16, y - s * 0.4, s * 0.32, s * 0.8, [[0, '#fff8e0'], [1, '#c8a050']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, y + s * 0.4);
  ctx.quadraticCurveTo(x - s * 0.12, y - s * 0.2, x - s * 0.06, y - s * 0.5);
  ctx.lineTo(x + s * 0.06, y - s * 0.5);
  ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.2, x + s * 0.18, y + s * 0.4);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = '#fff4dc';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.62, s * 0.1, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.04, y - s * 0.63, s * 0.04, '#e8b95c', { pupil: false });
  eye(ctx, x + s * 0.04, y - s * 0.63, s * 0.04, '#e8b95c', { pupil: false });
  // Arms open.
  ctx.strokeStyle = '#fff4dc';
  ctx.lineWidth = s * 0.045;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.08, y - s * 0.3);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.2, x - s * 0.34, y + s * 0.04);
  ctx.moveTo(x + s * 0.08, y - s * 0.3);
  ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.2, x + s * 0.34, y + s * 0.04);
  ctx.stroke();
  motes(ctx, w, h, t, 34, '#ffe8a0', { a: 0.7 });
  vignette(ctx, w, h, 0.5);
}

function emberveilHerald(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#241408', bottom: '#080401', halo: '#e8a04c', hx: 0.5, hy: 0.5, rays: 6, rayColour: '#ffd08a', ground: '#100804', groundY: 0.86 });
  // A standard behind the herald.
  const x = w * 0.5;
  const y = h * 0.84;
  const s = h * 0.4;
  ctx.strokeStyle = '#6a4a1a';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.34, y);
  ctx.lineTo(x + s * 0.34, y - s * 1.2);
  ctx.stroke();
  const bannerW = s * 0.34;
  ctx.fillStyle = vgrad(ctx, x + s * 0.34, y - s * 1.2, bannerW, s * 0.7, [[0, '#8a2a1e'], [1, '#4a120c']]);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.34, y - s * 1.2);
  ctx.lineTo(x + s * 0.34 + bannerW, y - s * 1.12);
  ctx.lineTo(x + s * 0.34 + bannerW * 0.8, y - s * 0.7);
  ctx.lineTo(x + s * 0.34 + bannerW * 0.4, y - s * 0.78);
  ctx.lineTo(x + s * 0.34, y - s * 0.62);
  ctx.closePath();
  ctx.fill();
  // Sigil on the banner.
  glow(ctx, x + s * 0.34 + bannerW * 0.45, y - s * 0.98, s * 0.1, '#ffd08a', 0.8);
  // Herald.
  ctx.fillStyle = vgrad(ctx, x - s * 0.3, y - s, s * 0.6, s, [[0, '#a8562a'], [1, '#4a1e0c']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.28, y);
  ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.6, x - s * 0.1, y - s * 0.86);
  ctx.lineTo(x + s * 0.1, y - s * 0.86);
  ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.6, x + s * 0.28, y);
  ctx.closePath();
  ctx.fill();
  // Cloak.
  ctx.fillStyle = alpha('#6a2a14', 0.85);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, y - s * 0.8);
  ctx.quadraticCurveTo(x - s * 0.44, y - s * 0.5, x - s * 0.36, y);
  ctx.lineTo(x - s * 0.2, y);
  ctx.quadraticCurveTo(x - s * 0.22, y - s * 0.4, x - s * 0.06, y - s * 0.66);
  ctx.closePath();
  ctx.fill();
  // Head.
  ctx.fillStyle = '#d8a078';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.98, s * 0.1, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, x - s * 0.04, y - s * 0.99, s * 0.04, '#e8a04c');
  eye(ctx, x + s * 0.04, y - s * 0.99, s * 0.04, '#e8a04c');
  // Horn trumpet raised.
  ctx.strokeStyle = '#e8c888';
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.02, y - s * 0.8);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 1.02, x - s * 0.42, y - s * 0.96);
  ctx.stroke();
  ctx.fillStyle = '#e8c888';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.42, y - s * 0.9);
  ctx.lineTo(x - s * 0.5, y - s * 1.06);
  ctx.lineTo(x - s * 0.36, y - s * 1.0);
  ctx.closePath();
  ctx.fill();
  // Sound rings from the horn.
  ctx.strokeStyle = alpha('#ffd08a', 0.6);
  ctx.lineWidth = Math.max(1, s * 0.012);
  for (let i = 0; i < 3; i += 1) {
    const rr = s * (0.08 + i * 0.09) + Math.sin(t * 3 + i) * s * 0.01;
    ctx.beginPath();
    ctx.arc(x - s * 0.48, y - s * 1.0, rr, -0.9, 0.9);
    ctx.stroke();
  }
  motes(ctx, w, h, t, 20, '#ffd08a', { a: 0.6 });
  vignette(ctx, w, h, 0.6);
}

// ---------------------------------------------------------------------------- SPELLS

function emberlashBolt(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a0e06', bottom: '#080202', halo: '#ff6a2a', hx: 0.3, hy: 0.4 });
  // A lash of fire curling across the frame.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.beginPath();
  for (let k = 0; k <= 30; k += 1) {
    const f = k / 30;
    const px = w * (0.06 + f * 0.86);
    const py = h * (0.3 + Math.sin(f * 6 + t * 2) * 0.12 + f * 0.34);
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = alpha('#ff7a3c', 0.9);
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = Math.max(1, h * 0.018);
  ctx.stroke();
  ctx.restore();
  // Impact burst at the end of the lash.
  const ex = w * 0.9;
  const ey = h * 0.64;
  glow(ctx, ex, ey, w * 0.16, '#ffb066', 0.9);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    bolt(ctx, ex, ey, ex + Math.cos(a) * w * 0.1, ey + Math.sin(a) * h * 0.14, '#ffd27a', Math.max(1, h * 0.01), i + 2);
  }
  // Ember sparks along the lash.
  motes(ctx, w, h, t, 24, '#ffb066', { a: 0.7 });
  vignette(ctx, w, h, 0.6);
}

function tidalRenewal(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#06202a', bottom: '#01060c', halo: '#5fd0e8', hx: 0.5, hy: 0.55 });
  // A spring welling up from a stone basin.
  ctx.fillStyle = '#081a22';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.82, w * 0.3, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a4a58';
  ctx.lineWidth = Math.max(1, h * 0.01);
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.8, w * 0.26, h * 0.06, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Rising column of healing water.
  for (let i = 0; i < 5; i += 1) {
    const f = i / 5;
    ctx.strokeStyle = alpha(i % 2 ? '#a8f0ff' : '#5fd0e8', 0.5 - f * 0.08);
    ctx.lineWidth = Math.max(1, h * 0.012 * (1 - f * 0.4));
    ctx.beginPath();
    for (let k = 0; k <= 24; k += 1) {
      const g = k / 24;
      const angle = g * Math.PI * 2 + t * (0.8 + f * 0.4) + i;
      const r = w * (0.05 + f * 0.05) * (1 + g * 0.4);
      const px = w * 0.5 + Math.cos(angle) * r;
      const py = h * 0.78 - g * h * (0.5 + f * 0.1) + Math.sin(angle) * r * 0.2;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Droplets and verdant sprigs at the rim.
  for (let i = 0; i < 16; i += 1) {
    const px = w * 0.5 + Math.cos(i * 2.4 + t) * w * 0.16;
    const py = h * 0.7 - ((t * 30 + i * 17) % (h * 0.5));
    ctx.fillStyle = alpha('#a8f0ff', 0.7);
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + hash01(i) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#3a8a5a';
  ctx.lineWidth = Math.max(1, h * 0.01);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + dir * w * 0.26, h * 0.8);
    ctx.quadraticCurveTo(w * 0.5 + dir * w * 0.32, h * 0.66, w * 0.5 + dir * w * 0.28, h * 0.58);
    ctx.stroke();
    ctx.fillStyle = '#4fbf7a';
    ctx.beginPath();
    ctx.ellipse(w * 0.5 + dir * w * 0.28, h * 0.57, w * 0.02, h * 0.05, dir * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, w * 0.5, h * 0.55, w * 0.3, '#5fd0e8', 0.4);
}

function verdantGrowth(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a2414', bottom: '#020a05', halo: '#6ad08a', hx: 0.5, hy: 0.6, ground: '#04120a', groundY: 0.9 });
  // A great tree bursting upward, canopy filling the frame.
  const trunkX = w * 0.5;
  const groundY = h * 0.9;
  ctx.fillStyle = vgrad(ctx, trunkX - w * 0.04, h * 0.3, w * 0.08, h * 0.6, [[0, '#8a6a3a'], [1, '#3a2412']]);
  ctx.beginPath();
  ctx.moveTo(trunkX - w * 0.06, groundY);
  ctx.bezierCurveTo(trunkX - w * 0.045, h * 0.62, trunkX - w * 0.03, h * 0.5, trunkX - w * 0.02, h * 0.34);
  ctx.lineTo(trunkX + w * 0.025, h * 0.34);
  ctx.bezierCurveTo(trunkX + w * 0.035, h * 0.5, trunkX + w * 0.05, h * 0.62, trunkX + w * 0.07, groundY);
  ctx.closePath();
  ctx.fill();
  // Branches.
  ctx.strokeStyle = '#5a4020';
  ctx.lineWidth = Math.max(2, w * 0.012);
  ctx.lineCap = 'round';
  for (const [dx, dy, dx2] of [[-0.02, 0.34, -0.22], [0.02, 0.3, 0.24], [-0.01, 0.42, -0.14], [0.015, 0.44, 0.16]]) {
    ctx.beginPath();
    ctx.moveTo(trunkX + dx * w, h * 0.6);
    ctx.quadraticCurveTo(trunkX + dx2 * w * 0.6, h * dy, trunkX + dx2 * w, h * (dy - 0.1));
    ctx.stroke();
  }
  // Canopy of layered leaves.
  for (let i = 0; i < 26; i += 1) {
    const lx = trunkX + (hash01(i * 7) - 0.5) * w * 0.8;
    const ly = h * (0.12 + hash01(i * 11) * 0.3);
    const r = w * (0.05 + hash01(i * 3) * 0.07);
    ctx.fillStyle = alpha(i % 3 === 0 ? '#8ae0a0' : i % 3 === 1 ? '#4fbf7a' : '#2a7a4a', 0.75);
    ctx.beginPath();
    ctx.ellipse(lx, ly + Math.sin(t + i) * h * 0.004, r, r * 0.7, hash01(i) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, trunkX, h * 0.5, w * 0.3, '#6ad08a', 0.35);
  // Roots spreading.
  ctx.strokeStyle = '#3a2412';
  ctx.lineWidth = Math.max(2, w * 0.01);
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(trunkX + i * w * 0.012, groundY);
    ctx.quadraticCurveTo(trunkX + i * w * 0.06, h * 0.94, trunkX + i * w * 0.11, h * 0.97);
    ctx.stroke();
  }
  motes(ctx, w, h, t, 18, '#a8e8a0', { a: 0.5 });
}

function hollowPact(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#160a22', bottom: '#030108', halo: '#a45bd6', hx: 0.6, hy: 0.4 });
  // A great eye watching from a sigil.
  runeRing(ctx, w * 0.62, h * 0.38, Math.min(w, h) * 0.28, '#d0a8f0', { count: 22, a: 0.6, rot: t * 0.2, width: Math.max(1, h * 0.008) });
  runeRing(ctx, w * 0.62, h * 0.38, Math.min(w, h) * 0.34, '#a45bd6', { count: 30, a: 0.35, rot: -t * 0.14, width: Math.max(1, h * 0.006) });
  glow(ctx, w * 0.62, h * 0.38, w * 0.16, '#a45bd6', 0.7);
  eye(ctx, w * 0.62, h * 0.38, w * 0.2, '#e8c25c');
  // A hand reaching up to seal the pact.
  ctx.fillStyle = '#b89078';
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h);
  ctx.quadraticCurveTo(w * 0.2, h * 0.7, w * 0.26, h * 0.56);
  ctx.lineTo(w * 0.3, h * 0.58);
  ctx.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.34, h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = '#b89078';
    ctx.lineWidth = Math.max(2, w * 0.012);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * (0.27 + i * 0.012), h * 0.6);
    ctx.quadraticCurveTo(w * (0.28 + i * 0.014), h * 0.5 - i * h * 0.015, w * (0.3 + i * 0.016), h * 0.54 - i * h * 0.01);
    ctx.stroke();
  }
  // Blood-drop sigil above the palm.
  ctx.fillStyle = alpha('#e2454b', 0.9);
  ctx.beginPath();
  ctx.moveTo(w * 0.285, h * 0.56);
  ctx.quadraticCurveTo(w * 0.305, h * 0.5, w * 0.285, h * 0.48);
  ctx.quadraticCurveTo(w * 0.265, h * 0.5, w * 0.285, h * 0.56);
  ctx.fill();
  glow(ctx, w * 0.285, h * 0.52, w * 0.05, '#e2454b', 0.6);
  motes(ctx, w, h, t, 16, '#d0a8f0', { a: 0.5 });
  vignette(ctx, w, h, 0.65, '#020106');
}

function lumenWard(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#221c08', bottom: '#070502', halo: '#ffe08a', hx: 0.5, hy: 0.5, rays: 10, rayColour: '#fff0b0' });
  // A shield of light, layered.
  const cx = w * 0.5;
  const cy = h * 0.48;
  const s = Math.min(w, h) * 0.34;
  const pulse = 1 + Math.sin(t * 2) * 0.02;
  for (let i = 3; i >= 0; i -= 1) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * pulse * (1 + i * 0.12));
    ctx.quadraticCurveTo(cx + s * (1 + i * 0.12), cy - s * 0.5, cx + s * (0.82 + i * 0.1), cy + s * 0.1);
    ctx.quadraticCurveTo(cx + s * (0.5 + i * 0.08), cy + s * 0.9, cx, cy + s * (1.05 + i * 0.1));
    ctx.quadraticCurveTo(cx - s * (0.5 + i * 0.08), cy + s * 0.9, cx - s * (0.82 + i * 0.1), cy + s * 0.1);
    ctx.quadraticCurveTo(cx - s * (1 + i * 0.12), cy - s * 0.5, cx, cy - s * pulse * (1 + i * 0.12));
    ctx.closePath();
    ctx.fillStyle = alpha('#fff0b0', 0.1 + (3 - i) * 0.12);
    ctx.fill();
    ctx.strokeStyle = alpha('#fff8e0', 0.5 - i * 0.1);
    ctx.lineWidth = Math.max(1, h * 0.008);
    ctx.stroke();
  }
  // Rune inside.
  ctx.strokeStyle = '#e8b95c';
  ctx.lineWidth = Math.max(1.5, h * 0.012);
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.5);
  ctx.lineTo(cx + s * 0.3, cy);
  ctx.lineTo(cx, cy + s * 0.5);
  ctx.lineTo(cx - s * 0.3, cy);
  ctx.closePath();
  ctx.moveTo(cx, cy - s * 0.2);
  ctx.lineTo(cx, cy + s * 0.2);
  ctx.stroke();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + t * 0.5;
    sparkle(ctx, cx + Math.cos(a) * s * 1.15, cy + Math.sin(a) * s * 1.15, s * 0.06, '#fff8e0', 0.8);
  }
  motes(ctx, w, h, t, 22, '#ffe8a0', { a: 0.6 });
}

function relentlessAdvance(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#241006', bottom: '#080302', halo: '#ff8a3c', hx: 0.5, hy: 0.7, ground: '#120704', groundY: 0.78 });
  // A line of spears and banners charging.
  for (let row = 0; row < 3; row += 1) {
    const y = h * (0.78 - row * 0.1);
    const scale = 1 - row * 0.16;
    for (let i = 0; i < 6; i += 1) {
      const x = w * (0.1 + i * 0.16 + row * 0.05) + Math.sin(t * 3 + i) * w * 0.006;
      const fh = h * 0.16 * scale;
      figure(ctx, x, y, fh, row === 0 ? '#8a2a1a' : row === 1 ? '#5a1a12' : '#2a0c08', '#e8b95c', '#a87850');
      ctx.strokeStyle = '#c8b088';
      ctx.lineWidth = Math.max(1, h * 0.008 * scale);
      ctx.beginPath();
      ctx.moveTo(x - fh * 0.45, y - fh * 0.1);
      ctx.lineTo(x + fh * 0.45, y - fh * 0.95);
      ctx.stroke();
      poly(ctx, [[x + fh * 0.45, y - fh * 0.95], [x + fh * 0.52, y - fh * 1.08], [x + fh * 0.38, y - fh * 1.0]], { fill: '#e8d0a0' });
    }
  }
  // Dust.
  ctx.fillStyle = alpha('#c88a5a', 0.2);
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.86, w * 0.5, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  motes(ctx, w, h, t, 20, '#ffb066', { a: 0.4 });
  vignette(ctx, w, h, 0.55);
}

function shatteringGale(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a241a', bottom: '#020a08', halo: '#5fd0b0', hx: 0.5, hy: 0.5 });
  // A spinning vortex.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i += 1) {
    ctx.strokeStyle = alpha(i % 2 ? '#a8f0d8' : '#5fd0b0', 0.4);
    ctx.lineWidth = Math.max(1, h * 0.01);
    ctx.beginPath();
    for (let k = 0; k <= 30; k += 1) {
      const f = k / 30;
      const angle = f * Math.PI * 2.4 + t * (1.2 + i * 0.2) + i * 1.1;
      const r = w * (0.06 + f * 0.3);
      const px = w * 0.5 + Math.cos(angle) * r;
      const py = h * 0.5 + Math.sin(angle) * r * 0.6 - (f - 0.5) * h * 0.4;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Shards caught in the gale.
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + t * 0.8;
    const r = w * (0.16 + hash01(i) * 0.22);
    const px = w * 0.5 + Math.cos(angle) * r;
    const py = h * 0.5 + Math.sin(angle) * r * 0.6;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle + t);
    crystal(ctx, 0, 0, w * 0.02, h * 0.08, i % 2 ? '#8ae0d0' : '#c8f0e8');
    ctx.restore();
  }
  // The shattered core.
  glow(ctx, w * 0.5, h * 0.5, w * 0.1, '#a8f0d8', 0.8);
  motes(ctx, w, h, t, 24, '#a8f0d8', { a: 0.5 });
  vignette(ctx, w, h, 0.55, '#010604');
}

function sigilConvergence(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#1a1030', bottom: '#04020a', halo: '#b07ad8', hx: 0.5, hy: 0.55 });
  // A summoning circle on the floor, in perspective.
  const cx = w * 0.5;
  const cy = h * 0.62;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.42);
  ctx.strokeStyle = alpha('#d0a8f0', 0.7);
  ctx.lineWidth = Math.max(1, h * 0.008);
  for (const r of [w * 0.16, w * 0.22, w * 0.3]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(t * 0.3);
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * w * 0.3;
    const py = Math.sin(a) * w * 0.3;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  runeRing(ctx, 0, 0, w * 0.26, '#e8c25c', { count: 24, a: 0.7, rot: -t * 0.4 });
  ctx.restore();
  // Five streams of light converging.
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + t * 0.5;
    const sx = cx + Math.cos(a) * w * 0.36;
    const sy = h * 0.18 + Math.sin(a) * h * 0.14;
    ctx.strokeStyle = alpha(i % 2 ? '#d0a8f0' : '#f2d888', 0.55);
    ctx.lineWidth = Math.max(1, h * 0.008);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx + (sx - cx) * 0.2, cy - h * 0.24, cx, cy);
    ctx.stroke();
    glow(ctx, sx, sy, w * 0.03, i % 2 ? '#d0a8f0' : '#f2d888', 0.7);
  }
  // The forming sigil.
  glow(ctx, cx, h * 0.42, w * 0.12, '#f2d888', 0.8);
  poly(ctx, [[cx, h * 0.3], [cx + w * 0.045, h * 0.42], [cx, h * 0.54], [cx - w * 0.045, h * 0.42]], { fill: '#fff0b0' });
  motes(ctx, w, h, t, 26, '#d0a8f0', { a: 0.6 });
  vignette(ctx, w, h, 0.6, '#020106');
}

// ---------------------------------------------------------------------------- TRAPS

function mirrorVeil(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a1420', bottom: '#020408', halo: '#3ea6d8', hx: 0.5, hy: 0.46, ground: '#040a10', groundY: 0.86 });
  // A flooded archway of drowned marble.
  ctx.fillStyle = '#0c1a26';
  ctx.beginPath();
  ctx.moveTo(w * 0.18, h * 0.9);
  ctx.lineTo(w * 0.18, h * 0.4);
  ctx.quadraticCurveTo(w * 0.5, h * 0.02, w * 0.82, h * 0.4);
  ctx.lineTo(w * 0.82, h * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#7fd0e8', 0.35);
  ctx.lineWidth = Math.max(1, h * 0.006);
  ctx.stroke();
  // The mirror: an oval of still water standing upright.
  const mx = w * 0.5;
  const my = h * 0.52;
  const mw = w * 0.2;
  const mh = h * 0.34;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(mx, my, mw, mh, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = vgrad(ctx, mx - mw, my - mh, mw * 2, mh * 2, [[0, '#1a4058'], [0.5, '#0a2233'], [1, '#030c14']]);
  ctx.fillRect(mx - mw, my - mh, mw * 2, mh * 2);
  // The reflection: a duelist's silhouette with a raised blade, warped by ripples.
  const rx = mx;
  const ry = my + mh * 0.55;
  const rs = mh * 0.9;
  ctx.fillStyle = alpha('#03121c', 0.9);
  ctx.beginPath();
  ctx.moveTo(rx - rs * 0.26, ry);
  ctx.quadraticCurveTo(rx - rs * 0.2, ry - rs * 0.6, rx, ry - rs * 0.8);
  ctx.quadraticCurveTo(rx + rs * 0.2, ry - rs * 0.6, rx + rs * 0.26, ry);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rx, ry - rs * 0.92, rs * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha('#bfefff', 0.85);
  ctx.lineWidth = Math.max(1, h * 0.008);
  ctx.beginPath();
  ctx.moveTo(rx + rs * 0.2, ry - rs * 0.5);
  ctx.lineTo(rx + rs * 0.5, ry - rs * 1.0);
  ctx.stroke();
  glow(ctx, rx + rs * 0.5, ry - rs * 1.0, rs * 0.16, '#bfefff', 0.8);
  // Ripples across the glass.
  ctx.strokeStyle = alpha('#a8e8ff', 0.4);
  ctx.lineWidth = Math.max(0.7, h * 0.004);
  for (let i = 0; i < 5; i += 1) {
    const yy = my - mh * 0.5 + i * mh * 0.28 + Math.sin(t * 1.4 + i) * mh * 0.02;
    ctx.beginPath();
    ctx.ellipse(mx, yy, mw * (0.9 - i * 0.06), mh * 0.05, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  // The mirror's frame: a ring of runes in pale silver.
  ctx.strokeStyle = alpha('#cfeef8', 0.85);
  ctx.lineWidth = Math.max(1.2, h * 0.01);
  ctx.beginPath();
  ctx.ellipse(mx, my, mw, mh, 0, 0, Math.PI * 2);
  ctx.stroke();
  runeRing(ctx, mx, my, mw * 1.16, '#7fd0e8', { count: 26, a: 0.6, rot: t * 0.2 });
  // A hairline crack across the glass.
  ctx.strokeStyle = alpha('#e8fbff', 0.9);
  ctx.lineWidth = Math.max(0.7, h * 0.003);
  ctx.beginPath();
  ctx.moveTo(mx - mw * 0.2, my - mh * 0.7);
  ctx.lineTo(mx + mw * 0.1, my - mh * 0.1);
  ctx.lineTo(mx - mw * 0.4, my + mh * 0.4);
  ctx.moveTo(mx + mw * 0.1, my - mh * 0.1);
  ctx.lineTo(mx + mw * 0.6, my - mh * 0.2);
  ctx.stroke();
  // Standing water with its own reflection line.
  ctx.fillStyle = alpha('#0e2636', 0.8);
  ctx.fillRect(0, h * 0.88, w, h * 0.12);
  ctx.strokeStyle = alpha('#7fd0e8', 0.3);
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * (0.9 + i * 0.025));
    ctx.lineTo(w * 0.9, h * (0.9 + i * 0.025));
    ctx.stroke();
  }
  motes(ctx, w, h, t, 20, '#bfefff', { a: 0.5 });
  vignette(ctx, w, h, 0.66, '#010306');
}

function emberSnare(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#220b06', bottom: '#060202', halo: '#ff7a3c', hx: 0.5, hy: 0.62, ground: '#120504', groundY: 0.8 });
  // A ring of scorched runes on the ground, in perspective.
  const cx = w * 0.5;
  const cy = h * 0.7;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.42);
  ctx.strokeStyle = alpha('#ffb066', 0.75);
  ctx.lineWidth = Math.max(1.2, h * 0.01);
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.26, 0.15, Math.PI * 2 - 0.15);
  ctx.stroke();
  runeRing(ctx, 0, 0, w * 0.3, '#ff7a3c', { count: 22, a: 0.7, rot: -t * 0.25 });
  // Five ember teeth rising from the ring.
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + t * 0.2;
    const px = Math.cos(a) * w * 0.26;
    const py = Math.sin(a) * w * 0.26;
    flame(ctx, px, py, h * (0.16 + 0.03 * Math.sin(t * 3 + i)), alpha('#ff7a3c', 0.85), '#ffe6a8');
  }
  ctx.restore();
  // Shadowed leg caught in the snare, mid-step.
  const lx = cx + w * 0.02;
  const ly = cy;
  const s = h * 0.36;
  ctx.fillStyle = '#160807';
  ctx.beginPath();
  ctx.moveTo(lx - s * 0.1, ly - s * 1.1);
  ctx.quadraticCurveTo(lx - s * 0.16, ly - s * 0.5, lx - s * 0.08, ly);
  ctx.lineTo(lx + s * 0.1, ly);
  ctx.quadraticCurveTo(lx + s * 0.14, ly - s * 0.5, lx + s * 0.08, ly - s * 1.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e0b09';
  ctx.beginPath();
  ctx.ellipse(lx + s * 0.06, ly - s * 0.02, s * 0.16, s * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // Chains of flame wrapping it.
  ctx.strokeStyle = alpha('#ffb066', 0.9);
  ctx.lineWidth = Math.max(1.2, s * 0.035);
  for (let k = 0; k < 3; k += 1) {
    const yy = ly - s * (0.18 + k * 0.16);
    ctx.beginPath();
    ctx.moveTo(lx - s * 0.3, yy + Math.sin(t * 2 + k) * s * 0.02);
    ctx.bezierCurveTo(lx - s * 0.1, yy - s * 0.08, lx + s * 0.1, yy + s * 0.08, lx + s * 0.32, yy);
    ctx.stroke();
  }
  // Rising sparks.
  for (let i = 0; i < 16; i += 1) {
    const px = cx + (hash01(i * 7) - 0.5) * w * 0.5;
    const py = cy - ((t * 40 + i * 23) % (h * 0.5));
    glow(ctx, px, py, w * 0.012, '#ffb066', 0.6);
  }
  vignette(ctx, w, h, 0.64, '#040101');
}

function hollowReprisal(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#160a24', bottom: '#030106', halo: '#a45bd6', hx: 0.5, hy: 0.5, rays: 5, rayColour: '#c890f0' });
  const cx = w * 0.5;
  const cy = h * 0.5;
  // A void maw: concentric torn rings with teeth.
  for (let ring = 3; ring >= 0; ring -= 1) {
    const r = w * (0.1 + ring * 0.07);
    ctx.beginPath();
    const teeth = 12 + ring * 4;
    for (let i = 0; i < teeth; i += 1) {
      const a = (i / teeth) * Math.PI * 2 + t * (ring % 2 ? -0.1 : 0.1) + ring;
      const rr = r * (i % 2 ? 0.78 : 1);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr * 0.9;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, cx - r, cy - r, r * 2, r * 2, [
      [0, alpha(ring === 0 ? '#d0a8f0' : '#5a2a88', 0.55)],
      [1, alpha('#0a0414', 0.9)],
    ]);
    ctx.fill();
    ctx.strokeStyle = alpha('#c890f0', 0.4);
    ctx.lineWidth = Math.max(0.7, h * 0.004);
    ctx.stroke();
  }
  glow(ctx, cx, cy, w * 0.08, '#e8c8ff', 0.9);
  // A blade being swallowed, bent by the pull.
  ctx.strokeStyle = '#d8d0e8';
  ctx.lineWidth = Math.max(1.4, h * 0.012);
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.34, cy - h * 0.3);
  ctx.quadraticCurveTo(cx + w * 0.12, cy - h * 0.16, cx + w * 0.02, cy);
  ctx.stroke();
  ctx.strokeStyle = '#8a6aa8';
  ctx.lineWidth = Math.max(1, h * 0.006);
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.34, cy - h * 0.3);
  ctx.lineTo(cx + w * 0.4, cy - h * 0.36);
  ctx.stroke();
  // Eyes scattered around the maw, watching.
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    const ex = cx + Math.cos(a) * w * 0.34;
    const ey = cy + Math.sin(a) * h * 0.3;
    eye(ctx, ex, ey, w * 0.06, '#c890f0');
  }
  // Ribbons pulled inward.
  ctx.strokeStyle = alpha('#a45bd6', 0.55);
  ctx.lineWidth = Math.max(0.8, h * 0.005);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + t * 0.15;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * w * 0.48, cy + Math.sin(a) * h * 0.44);
    ctx.quadraticCurveTo(cx + Math.cos(a + 0.6) * w * 0.24, cy + Math.sin(a + 0.6) * h * 0.22, cx + Math.cos(a) * w * 0.06, cy + Math.sin(a) * h * 0.05);
    ctx.stroke();
  }
  motes(ctx, w, h, t, 24, '#d0a8f0', { a: 0.5, speed: -0.6 });
  vignette(ctx, w, h, 0.7, '#010004');
}

function tidalBarrier(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a1e2e', bottom: '#020609', halo: '#3ea6d8', hx: 0.5, hy: 0.58, ground: '#041018', groundY: 0.84 });
  // A moon behind the swell.
  glow(ctx, w * 0.68, h * 0.24, w * 0.14, '#bfefff', 0.6);
  ctx.fillStyle = alpha('#dff6ff', 0.75);
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.24, w * 0.06, 0, Math.PI * 2);
  ctx.fill();
  // Three stacked waves, back to front.
  for (let layer = 0; layer < 3; layer += 1) {
    const y = h * (0.42 + layer * 0.14);
    const amp = h * (0.05 + layer * 0.02);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, y);
    for (let i = 0; i <= 24; i += 1) {
      const px = (i / 24) * w;
      const py = y - Math.sin((i / 24) * Math.PI * 1.6 + t * (0.6 + layer * 0.2) + layer) * amp - amp * 0.4;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, 0, y - amp, w, h - y + amp, [
      [0, alpha(layer === 0 ? '#7fd0e8' : layer === 1 ? '#3ea6d8' : '#1b5f8a', 0.9)],
      [1, alpha('#041018', 0.98)],
    ]);
    ctx.fill();
    // Foam crest.
    ctx.strokeStyle = alpha('#dff6ff', 0.55 - layer * 0.12);
    ctx.lineWidth = Math.max(0.8, h * 0.005);
    ctx.stroke();
  }
  // The ward shield floating before the wave: a hex of runes.
  const sx = w * 0.5;
  const sy = h * 0.52;
  const sr = w * 0.15;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.15);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * sr;
    const py = Math.sin(a) * sr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = alpha('#062434', 0.75);
  ctx.fill();
  ctx.strokeStyle = alpha('#bfefff', 0.9);
  ctx.lineWidth = Math.max(1.2, h * 0.009);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 2) / 6) * Math.PI * 2 - Math.PI / 2;
    ctx.moveTo(Math.cos(a) * sr * 0.9, Math.sin(a) * sr * 0.9);
    ctx.lineTo(Math.cos(a2) * sr * 0.9, Math.sin(a2) * sr * 0.9);
  }
  ctx.strokeStyle = alpha('#7fd0e8', 0.5);
  ctx.lineWidth = 1;
  ctx.stroke();
  runeRing(ctx, 0, 0, sr * 1.2, '#bfefff', { count: 18, a: 0.6, rot: -t * 0.3 });
  ctx.restore();
  glow(ctx, sx, sy, sr * 1.1, '#3ea6d8', 0.45);
  // Spray.
  for (let i = 0; i < 20; i += 1) {
    const px = hash01(i * 3) * w;
    const py = h * 0.5 + hash01(i * 11) * h * 0.3 - ((t * 20 + i * 9) % (h * 0.2));
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#bfefff';
    ctx.beginPath();
    ctx.arc(px, py, 1 + hash01(i * 5) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  vignette(ctx, w, h, 0.6, '#010308');
}

function verdantAegis(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0a1a10', bottom: '#020504', halo: '#4fbf7a', hx: 0.5, hy: 0.48, rays: 7, rayColour: '#a8e8a8', ground: '#061008', groundY: 0.86 });
  // Ancient trees framing the scene.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#08140b';
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + side * 0.34), h);
    ctx.quadraticCurveTo(w * (0.5 + side * 0.30), h * 0.5, w * (0.5 + side * 0.38), h * 0.1);
    ctx.lineTo(w * (0.5 + side * 0.5), h * 0.1);
    ctx.lineTo(w * (0.5 + side * 0.5), h);
    ctx.closePath();
    ctx.fill();
  }
  // The shield: grown of bark, roots and leaves.
  const cx = w * 0.5;
  const cy = h * 0.5;
  const sw = w * 0.19;
  const sh = h * 0.3;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - sh);
  ctx.quadraticCurveTo(cx + sw * 1.05, cy - sh * 0.72, cx + sw, cy - sh * 0.1);
  ctx.quadraticCurveTo(cx + sw * 0.8, cy + sh * 0.75, cx, cy + sh);
  ctx.quadraticCurveTo(cx - sw * 0.8, cy + sh * 0.75, cx - sw, cy - sh * 0.1);
  ctx.quadraticCurveTo(cx - sw * 1.05, cy - sh * 0.72, cx, cy - sh);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, cx - sw, cy - sh, sw * 2, sh * 2, [[0, '#2c4a26'], [0.5, '#16280f'], [1, '#0a1406']]);
  ctx.fill();
  ctx.strokeStyle = '#6a8a4a';
  ctx.lineWidth = Math.max(1.4, h * 0.012);
  ctx.stroke();
  ctx.clip();
  // Wood grain.
  ctx.strokeStyle = alpha('#0a1406', 0.6);
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx - sw, cy - sh + i * sh * 0.24);
    ctx.bezierCurveTo(cx - sw * 0.4, cy - sh + i * sh * 0.2 + sh * 0.05, cx + sw * 0.5, cy - sh + i * sh * 0.26 - sh * 0.04, cx + sw, cy - sh + i * sh * 0.23);
    ctx.stroke();
  }
  // The living rune at its heart: a sprout sigil.
  glow(ctx, cx, cy, sw * 0.8, '#6ae88a', 0.5);
  ctx.strokeStyle = '#a8f0b8';
  ctx.lineWidth = Math.max(1.2, h * 0.008);
  ctx.beginPath();
  ctx.moveTo(cx, cy + sh * 0.34);
  ctx.quadraticCurveTo(cx - sw * 0.06, cy - sh * 0.05, cx, cy - sh * 0.34);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sh * 0.1);
    ctx.quadraticCurveTo(cx + side * sw * 0.38, cy - sh * 0.04, cx + side * sw * 0.2, cy - sh * 0.28);
    ctx.quadraticCurveTo(cx + side * sw * 0.1, cy - sh * 0.02, cx, cy + sh * 0.1);
    ctx.fillStyle = alpha('#6ae88a', 0.7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  // Roots reaching from the shield to the ground.
  ctx.strokeStyle = '#3a5a2a';
  ctx.lineWidth = Math.max(1, h * 0.007);
  for (let i = 0; i < 5; i += 1) {
    const rx = cx + (i - 2) * sw * 0.4;
    ctx.beginPath();
    ctx.moveTo(rx, cy + sh * 0.8);
    ctx.quadraticCurveTo(rx + (i - 2) * w * 0.02, h * 0.78, rx + (i - 2) * w * 0.05, h * 0.88);
    ctx.stroke();
  }
  // Drifting leaves.
  for (let i = 0; i < 14; i += 1) {
    const px = (hash01(i * 9) * w + Math.sin(t + i) * 10 + t * 8) % w;
    const py = (hash01(i * 4) * h + t * 12) % h;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * 0.5 + i);
    ctx.fillStyle = alpha('#6ae88a', 0.55);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  motes(ctx, w, h, t, 18, '#a8f0b8', { a: 0.4 });
  vignette(ctx, w, h, 0.66, '#010402');
}

function lumenJudgment(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a2410', bottom: '#080603', halo: '#f2d888', hx: 0.5, hy: 0.22, hr: 0.5, rays: 16, rayColour: '#fff0b0' });
  // A ringed sun disk high above.
  const sx = w * 0.5;
  const sy = h * 0.2;
  glow(ctx, sx, sy, w * 0.22, '#fff0b0', 0.8);
  ctx.fillStyle = vgrad(ctx, sx - w * 0.09, sy - w * 0.09, w * 0.18, w * 0.18, [[0, '#fff6d0'], [0.6, '#f2d888'], [1, '#9c6f24']]);
  ctx.beginPath();
  ctx.arc(sx, sy, w * 0.075, 0, Math.PI * 2);
  ctx.fill();
  runeRing(ctx, sx, sy, w * 0.1, '#f2d888', { count: 30, a: 0.7, rot: t * 0.2 });
  // The beam of verdict descending.
  const beam = vgrad(ctx, sx - w * 0.1, sy, w * 0.2, h * 0.7, [[0, alpha('#fff0b0', 0.7)], [0.7, alpha('#f2d888', 0.16)], [1, alpha('#f2d888', 0)]]);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.055, sy);
  ctx.lineTo(sx + w * 0.055, sy);
  ctx.lineTo(sx + w * 0.15, h * 0.86);
  ctx.lineTo(sx - w * 0.15, h * 0.86);
  ctx.closePath();
  ctx.fill();
  // The scales, hanging inside the beam.
  const cy = h * 0.5;
  ctx.strokeStyle = '#f2d888';
  ctx.lineWidth = Math.max(1.2, h * 0.009);
  ctx.beginPath();
  ctx.moveTo(sx, cy - h * 0.14);
  ctx.lineTo(sx, cy + h * 0.08);
  ctx.moveTo(sx - w * 0.13, cy - h * 0.1);
  ctx.lineTo(sx + w * 0.13, cy - h * 0.1);
  ctx.stroke();
  const tilt = Math.sin(t * 0.6) * 0.06;
  for (const side of [-1, 1]) {
    const px = sx + side * w * 0.13;
    const py = cy - h * 0.1 + side * tilt * h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - w * 0.035, py + h * 0.06);
    ctx.quadraticCurveTo(px, py + h * 0.1, px + w * 0.035, py + h * 0.06);
    ctx.closePath();
    ctx.strokeStyle = '#e8c25c';
    ctx.stroke();
    ctx.fillStyle = alpha('#f2d888', 0.18);
    ctx.fill();
    // A feather on one pan, a flame on the other.
    if (side < 0) {
      ctx.save();
      ctx.translate(px, py + h * 0.04);
      ctx.rotate(-0.3);
      ctx.fillStyle = '#fff6d0';
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.008, h * 0.03, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      flame(ctx, px, py + h * 0.05, h * 0.035, '#ff9a4c', '#ffe6a8');
    }
  }
  // Ranks of candles at the bottom.
  for (let i = 0; i < 9; i += 1) {
    const cx = w * (0.08 + i * 0.105);
    const ch = h * (0.04 + hash01(i * 3) * 0.04);
    ctx.fillStyle = '#2a2410';
    ctx.fillRect(cx - w * 0.007, h * 0.9 - ch, w * 0.014, ch);
    glow(ctx, cx, h * 0.9 - ch - h * 0.012, w * 0.02, '#fff0b0', 0.6);
    flame(ctx, cx, h * 0.9 - ch, h * 0.02, '#ffd890', '#fffbe8');
  }
  motes(ctx, w, h, t, 24, '#fff0b0', { a: 0.5 });
  vignette(ctx, w, h, 0.6, '#030201');
}

function cinderRetort(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#240a06', bottom: '#050101', halo: '#ff5a2a', hx: 0.46, hy: 0.5, rays: 8, rayColour: '#ffb066' });
  // A shockwave ring behind the fist.
  const cx = w * 0.46;
  const cy = h * 0.52;
  for (let i = 0; i < 3; i += 1) {
    const r = w * (0.14 + i * 0.09) + Math.sin(t * 4 + i) * w * 0.008;
    ctx.strokeStyle = alpha('#ffb066', 0.55 - i * 0.14);
    ctx.lineWidth = Math.max(1, h * 0.008 * (3 - i));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The gauntleted fist, punching toward the viewer, foreshortened.
  const s = h * 0.26;
  ctx.fillStyle = vgrad(ctx, cx - s * 0.4, cy - s * 0.5, s * 0.8, s, [[0, '#c04a28'], [0.5, '#7a1e10'], [1, '#3a0a06']]);
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.38, cy - s * 0.2, s * 0.76, s * 0.72, s * 0.16);
  ctx.fill();
  // Armored knuckles.
  ctx.fillStyle = '#8a2a16';
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.roundRect(cx - s * 0.36 + i * s * 0.19, cy - s * 0.34, s * 0.17, s * 0.24, s * 0.07);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.6);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Thumb across.
  ctx.fillStyle = '#6a1a0c';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.02, cy + s * 0.12, s * 0.28, s * 0.11, 0.1, 0, Math.PI * 2);
  ctx.fill();
  // Wrist guard with a sigil.
  ctx.fillStyle = '#4a100a';
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.3, cy + s * 0.44, s * 0.6, s * 0.3, s * 0.08);
  ctx.fill();
  ctx.strokeStyle = '#e8b95c';
  ctx.lineWidth = Math.max(1, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.12, cy + s * 0.48);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.48);
  ctx.moveTo(cx, cy + s * 0.48);
  ctx.lineTo(cx, cy + s * 0.7);
  ctx.stroke();
  glow(ctx, cx, cy, s * 0.8, '#ff5a2a', 0.5);
  // Cinders flying.
  for (let i = 0; i < 26; i += 1) {
    const a = hash01(i * 7) * Math.PI * 2;
    const d = (hash01(i * 3) * w * 0.42 + t * 30) % (w * 0.45);
    const px = cx + Math.cos(a) * d;
    const py = cy + Math.sin(a) * d * 0.8 - t * 8;
    glow(ctx, px, py, w * 0.008, i % 3 ? '#ffb066' : '#ffe6a8', 0.7);
  }
  vignette(ctx, w, h, 0.62, '#030101');
}

// ---------------------------------------------------------------------------- ASCENDANTS

function crownOfEmbers(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2a0c06', bottom: '#060101', halo: '#ff7a3c', hx: 0.5, hy: 0.46, hr: 0.6, rays: 14, rayColour: '#ffb066', ground: '#120404', groundY: 0.88 });
  // A phoenix silhouette with fiery wings.
  const cx = w * 0.5;
  const cy = h * 0.6;
  const s = h * 0.3;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k += 1) {
      const len = s * (1.2 - k * 0.1) * (1 + Math.sin(t * 2 + k) * 0.03);
      const a = -0.5 - k * 0.13;
      ctx.fillStyle = alpha(k % 2 ? '#ff7a3c' : '#ffb066', 0.5 - k * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.1);
      ctx.quadraticCurveTo(cx + side * len * 0.6, cy - s * 0.8 - k * s * 0.08, cx + side * len, cy - s * (0.3 + Math.sin(a) * 0.2));
      ctx.quadraticCurveTo(cx + side * len * 0.55, cy - s * 0.2, cx, cy + s * 0.05);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // The body: a burning bird.
  ctx.fillStyle = '#3a0c06';
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.16, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.4, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb066';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.06, cy - s * 0.44);
  ctx.lineTo(cx + s * 0.26, cy - s * 0.38);
  ctx.lineTo(cx + s * 0.06, cy - s * 0.34);
  ctx.closePath();
  ctx.fill();
  // Tail feathers, long and flaming.
  for (let i = -2; i <= 2; i += 1) {
    ctx.strokeStyle = alpha(i % 2 ? '#ffb066' : '#ff7a3c', 0.8);
    ctx.lineWidth = Math.max(1.2, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx + i * s * 0.05, cy + s * 0.3);
    ctx.quadraticCurveTo(cx + i * s * 0.2, cy + s * 0.8, cx + i * s * 0.32 + Math.sin(t * 2 + i) * s * 0.05, cy + s * 1.3);
    ctx.stroke();
  }
  // The crown, floating above, impossibly large.
  const ky = h * 0.26;
  const kw = w * 0.16;
  glow(ctx, cx, ky, kw * 1.1, '#ffd890', 0.6);
  ctx.beginPath();
  ctx.moveTo(cx - kw, ky + h * 0.06);
  ctx.lineTo(cx - kw * 0.9, ky - h * 0.03);
  ctx.lineTo(cx - kw * 0.5, ky + h * 0.02);
  ctx.lineTo(cx - kw * 0.28, ky - h * 0.08);
  ctx.lineTo(cx, ky + h * 0.015);
  ctx.lineTo(cx + kw * 0.28, ky - h * 0.08);
  ctx.lineTo(cx + kw * 0.5, ky + h * 0.02);
  ctx.lineTo(cx + kw * 0.9, ky - h * 0.03);
  ctx.lineTo(cx + kw, ky + h * 0.06);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, cx - kw, ky - h * 0.08, kw * 2, h * 0.16, [[0, '#ffe6a8'], [0.5, '#e8b95c'], [1, '#7a4a10']]);
  ctx.fill();
  ctx.strokeStyle = '#fff0b0';
  ctx.lineWidth = Math.max(1, h * 0.006);
  ctx.stroke();
  // Jewels in the crown.
  for (const [jx, jc] of [[-0.6, '#ff5a2a'], [0, '#ffb066'], [0.6, '#ff5a2a']]) {
    const gx = cx + kw * jx;
    const gy = ky + h * 0.035;
    glow(ctx, gx, gy, h * 0.03, jc, 0.6);
    poly(ctx, [[gx, gy - h * 0.014], [gx + h * 0.01, gy], [gx, gy + h * 0.014], [gx - h * 0.01, gy]], { fill: jc });
  }
  // Flames licking from the crown's points.
  for (const px of [-1, -0.28, 0.28, 1]) {
    flame(ctx, cx + kw * px, ky - h * 0.065, h * 0.05, alpha('#ff7a3c', 0.9), '#ffe6a8');
  }
  motes(ctx, w, h, t, 30, '#ffb066', { a: 0.6 });
  vignette(ctx, w, h, 0.6, '#040101');
}

function tideOfEternity(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#081a2a', bottom: '#010408', halo: '#3ea6d8', hx: 0.5, hy: 0.5, hr: 0.6 });
  // An endless whirlpool seen from above, in perspective.
  const cx = w * 0.5;
  const cy = h * 0.55;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.55);
  for (let i = 9; i >= 0; i -= 1) {
    const r = w * (0.08 + i * 0.045);
    ctx.beginPath();
    for (let k = 0; k <= 40; k += 1) {
      const a = (k / 40) * Math.PI * 2 + i * 0.5 + t * (0.25 + i * 0.02);
      const rr = r * (1 + Math.sin(a * 3 + i) * 0.05);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = alpha(i % 2 ? '#7fd0e8' : '#2a7aa8', 0.55);
    ctx.lineWidth = Math.max(1, h * (0.008 - i * 0.0005));
    ctx.stroke();
    ctx.fillStyle = alpha(i % 2 ? '#0a2a3e' : '#061a28', 0.35);
    ctx.fill();
  }
  // Runes riding the spiral.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + t * 0.3;
    const r = w * (0.16 + (i % 4) * 0.05);
    glow(ctx, Math.cos(a) * r, Math.sin(a) * r, w * 0.012, '#bfefff', 0.6);
  }
  ctx.restore();
  // The leviathan coiling out of the deep: a serpent with fins.
  const sx = w * 0.5;
  const sy = h * 0.62;
  const s = h * 0.34;
  ctx.strokeStyle = vgrad(ctx, sx - s, sy - s, s * 2, s * 2, [[0, '#5ac8e8'], [0.6, '#1b5f8a'], [1, '#062434']]);
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - s * 0.7, sy + s * 0.2);
  ctx.bezierCurveTo(sx - s * 0.2, sy - s * 0.1 + Math.sin(t) * s * 0.04, sx + s * 0.1, sy + s * 0.3, sx + s * 0.6, sy - s * 0.05);
  ctx.stroke();
  // Its head rising.
  const hx = sx + s * 0.6;
  const hy = sy - s * 0.05;
  ctx.fillStyle = '#2a7aa8';
  ctx.beginPath();
  ctx.moveTo(hx - s * 0.05, hy + s * 0.06);
  ctx.quadraticCurveTo(hx + s * 0.22, hy - s * 0.16, hx + s * 0.3, hy - s * 0.02);
  ctx.quadraticCurveTo(hx + s * 0.18, hy + s * 0.14, hx - s * 0.05, hy + s * 0.06);
  ctx.fill();
  eye(ctx, hx + s * 0.12, hy - s * 0.05, s * 0.07, '#bfefff');
  // Fins along the coil.
  for (let i = 0; i < 5; i += 1) {
    const fx = sx - s * 0.5 + i * s * 0.24;
    const fy = sy + Math.sin(i * 1.3 + t) * s * 0.12 + s * 0.02;
    ctx.fillStyle = alpha('#7fd0e8', 0.7);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + s * 0.06, fy - s * 0.14, fx + s * 0.12, fy - s * 0.02);
    ctx.closePath();
    ctx.fill();
  }
  // Bioluminescent droplets.
  motes(ctx, w, h, t, 26, '#7fd0e8', { a: 0.5, speed: 0.4 });
  vignette(ctx, w, h, 0.66, '#010306');
}

function verdantColossus(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#0c1e12', bottom: '#020503', halo: '#4fbf7a', hx: 0.5, hy: 0.42, rays: 8, rayColour: '#a8e8a8', ground: '#061007', groundY: 0.9 });
  const x = w * 0.5;
  const y = h * 0.88;
  const s = h * 0.5;
  // Legs like roots.
  ctx.fillStyle = '#1a2e18';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * s * 0.2, y);
    ctx.quadraticCurveTo(x + side * s * 0.32, y - s * 0.3, x + side * s * 0.18, y - s * 0.5);
    ctx.lineTo(x + side * s * 0.06, y - s * 0.5);
    ctx.quadraticCurveTo(x + side * s * 0.14, y - s * 0.25, x + side * s * 0.06, y);
    ctx.closePath();
    ctx.fill();
  }
  // Torso: a massive trunk.
  ctx.fillStyle = vgrad(ctx, x - s * 0.4, y - s * 1.1, s * 0.8, s * 0.7, [[0, '#2c4a26'], [0.5, '#16280f'], [1, '#0a1406']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.32, y - s * 0.42);
  ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.85, x - s * 0.2, y - s * 1.04);
  ctx.quadraticCurveTo(x, y - s * 1.12, x + s * 0.2, y - s * 1.04);
  ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.85, x + s * 0.32, y - s * 0.42);
  ctx.quadraticCurveTo(x, y - s * 0.36, x - s * 0.32, y - s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#6a8a4a', 0.5);
  ctx.lineWidth = 1;
  ctx.stroke();
  // Bark fissures.
  ctx.strokeStyle = alpha('#050c04', 0.8);
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.24 + i * s * 0.09, y - s * 0.45);
    ctx.quadraticCurveTo(x - s * 0.2 + i * s * 0.09, y - s * 0.75, x - s * 0.26 + i * s * 0.1, y - s * 1.0);
    ctx.stroke();
  }
  // Arms: one raised like a branch, one planted.
  ctx.strokeStyle = '#1e3418';
  ctx.lineWidth = s * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.28, y - s * 0.9);
  ctx.quadraticCurveTo(x - s * 0.5, y - s * 1.1, x - s * 0.44, y - s * 1.36);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.28, y - s * 0.9);
  ctx.quadraticCurveTo(x + s * 0.52, y - s * 0.8, x + s * 0.56, y - s * 0.52);
  ctx.stroke();
  // Antlered head of woven branches.
  const hy = y - s * 1.18;
  ctx.fillStyle = '#223a1c';
  ctx.beginPath();
  ctx.ellipse(x, hy, s * 0.13, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a5a2a';
  ctx.lineWidth = Math.max(1.2, s * 0.02);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * s * 0.08, hy - s * 0.08);
    ctx.quadraticCurveTo(x + side * s * 0.22, hy - s * 0.28, x + side * s * 0.34, hy - s * 0.25);
    ctx.moveTo(x + side * s * 0.17, hy - s * 0.19);
    ctx.lineTo(x + side * s * 0.2, hy - s * 0.34);
    ctx.moveTo(x + side * s * 0.26, hy - s * 0.24);
    ctx.lineTo(x + side * s * 0.3, hy - s * 0.38);
    ctx.stroke();
  }
  // Glowing eyes and heart.
  glow(ctx, x - s * 0.04, hy, s * 0.05, '#a8f0b8', 1);
  glow(ctx, x + s * 0.04, hy, s * 0.05, '#a8f0b8', 1);
  glow(ctx, x, y - s * 0.78, s * 0.16, '#6ae88a', 0.7);
  ctx.fillStyle = alpha('#a8f0b8', 0.9);
  ctx.beginPath();
  ctx.arc(x, y - s * 0.78, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  // Moss and leaves on the shoulders.
  for (let i = 0; i < 12; i += 1) {
    const lx = x + (hash01(i * 5) - 0.5) * s * 0.7;
    const ly = y - s * 0.9 + (hash01(i * 9) - 0.5) * s * 0.5;
    ctx.fillStyle = alpha('#4fbf7a', 0.5);
    ctx.beginPath();
    ctx.ellipse(lx, ly, s * 0.03, s * 0.014, hash01(i) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  motes(ctx, w, h, t, 24, '#a8f0b8', { a: 0.45 });
  vignette(ctx, w, h, 0.66, '#010402');
}

function hollowSovereign(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#160a24', bottom: '#020106', halo: '#a45bd6', hx: 0.5, hy: 0.38, hr: 0.5, rays: 6, rayColour: '#c890f0' });
  const x = w * 0.5;
  const y = h * 0.9;
  const s = h * 0.42;
  // A throne of twisted obsidian and hands.
  ctx.fillStyle = '#0e0618';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.55, y);
  ctx.lineTo(x - s * 0.48, y - s * 1.0);
  ctx.quadraticCurveTo(x, y - s * 1.3, x + s * 0.48, y - s * 1.0);
  ctx.lineTo(x + s * 0.55, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#5a2a88', 0.6);
  ctx.lineWidth = Math.max(1, h * 0.005);
  ctx.stroke();
  // Eyes embedded in the throne's back.
  for (let i = 0; i < 7; i += 1) {
    const ex = x + (hash01(i * 7) - 0.5) * s * 0.8;
    const ey = y - s * (0.45 + hash01(i * 3) * 0.6);
    eye(ctx, ex, ey, s * 0.07, i % 2 ? '#c890f0' : '#e8c25c');
  }
  // Hands gripping the armrests.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1a0c28';
    ctx.beginPath();
    ctx.ellipse(x + side * s * 0.46, y - s * 0.48, s * 0.1, s * 0.05, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
    for (let f = 0; f < 4; f += 1) {
      ctx.strokeStyle = '#241036';
      ctx.lineWidth = s * 0.018;
      ctx.beginPath();
      ctx.moveTo(x + side * s * (0.42 + f * 0.03), y - s * 0.5);
      ctx.quadraticCurveTo(x + side * s * (0.44 + f * 0.03), y - s * 0.42, x + side * s * (0.41 + f * 0.03), y - s * 0.38);
      ctx.stroke();
    }
  }
  // The sovereign: a seated figure in layered robes.
  ctx.fillStyle = vgrad(ctx, x - s * 0.3, y - s * 0.9, s * 0.6, s * 0.7, [[0, '#3a1a58'], [0.6, '#1e0c30'], [1, '#0a0414']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.32);
  ctx.quadraticCurveTo(x - s * 0.32, y - s * 0.72, x - s * 0.14, y - s * 0.86);
  ctx.quadraticCurveTo(x, y - s * 0.92, x + s * 0.14, y - s * 0.86);
  ctx.quadraticCurveTo(x + s * 0.32, y - s * 0.72, x + s * 0.3, y - s * 0.32);
  ctx.quadraticCurveTo(x, y - s * 0.24, x - s * 0.3, y - s * 0.32);
  ctx.closePath();
  ctx.fill();
  // Robe folds and gold trim.
  ctx.strokeStyle = alpha('#e8c25c', 0.55);
  ctx.lineWidth = Math.max(0.8, h * 0.004);
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.2 + i * s * 0.12, y - s * 0.8);
    ctx.quadraticCurveTo(x - s * 0.16 + i * s * 0.12, y - s * 0.55, x - s * 0.22 + i * s * 0.12, y - s * 0.34);
    ctx.stroke();
  }
  // The mask: bone-white, long-nosed, with hollow eyes.
  const my = y - s * 0.98;
  ctx.fillStyle = vgrad(ctx, x - s * 0.1, my - s * 0.14, s * 0.2, s * 0.28, [[0, '#f0e8f8'], [0.6, '#c8b8d8'], [1, '#8a78a0']]);
  ctx.beginPath();
  ctx.moveTo(x, my - s * 0.14);
  ctx.quadraticCurveTo(x + s * 0.12, my - s * 0.06, x + s * 0.08, my + s * 0.06);
  ctx.quadraticCurveTo(x + s * 0.04, my + s * 0.14, x, my + s * 0.14);
  ctx.quadraticCurveTo(x - s * 0.04, my + s * 0.14, x - s * 0.08, my + s * 0.06);
  ctx.quadraticCurveTo(x - s * 0.12, my - s * 0.06, x, my - s * 0.14);
  ctx.closePath();
  ctx.fill();
  // Hollow eyes and a weeping mark.
  ctx.fillStyle = '#0a0414';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.04, my - s * 0.02, s * 0.024, s * 0.012, -0.2, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.04, my - s * 0.02, s * 0.024, s * 0.012, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alpha('#a45bd6', 0.8);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, my + s * 0.02);
  ctx.lineTo(x, my + s * 0.1);
  ctx.stroke();
  // A crown of black thorns.
  ctx.strokeStyle = '#2a1038';
  ctx.lineWidth = Math.max(1, h * 0.006);
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x + i * s * 0.03, my - s * 0.12);
    ctx.lineTo(x + i * s * 0.05, my - s * (0.22 + Math.abs(i) * 0.01));
    ctx.stroke();
  }
  // Scepter.
  ctx.strokeStyle = '#5a4a6a';
  ctx.lineWidth = s * 0.02;
  ctx.beginPath();
  ctx.moveTo(x + s * 0.4, y - s * 0.3);
  ctx.lineTo(x + s * 0.44, y - s * 1.1);
  ctx.stroke();
  glow(ctx, x + s * 0.44, y - s * 1.12, s * 0.07, '#c890f0', 0.8);
  poly(ctx, [[x + s * 0.44, y - s * 1.2], [x + s * 0.47, y - s * 1.12], [x + s * 0.44, y - s * 1.04], [x + s * 0.41, y - s * 1.12]], { fill: '#e8c8ff' });
  motes(ctx, w, h, t, 26, '#d0a8f0', { a: 0.5 });
  vignette(ctx, w, h, 0.7, '#010004');
}

function lumenSeraph(ctx, w, h, t) {
  backdrop(ctx, w, h, { top: '#2e2812', bottom: '#0a0702', halo: '#f2d888', hx: 0.5, hy: 0.42, hr: 0.55, rays: 18, rayColour: '#fff0b0' });
  const x = w * 0.5;
  const y = h * 0.72;
  const s = h * 0.34;
  // Three pairs of wings radiating.
  for (let pair = 0; pair < 3; pair += 1) {
    for (const side of [-1, 1]) {
      const angle = -0.9 + pair * 0.55;
      const len = s * (1.5 - pair * 0.18);
      ctx.save();
      ctx.translate(x, y - s * 1.1);
      ctx.rotate(side * angle);
      ctx.scale(side, 1);
      ctx.fillStyle = vgrad(ctx, 0, -s, len, s, [
        [0, alpha('#fff6d0', 0.85)],
        [0.6, alpha('#f2d888', 0.55)],
        [1, alpha('#9c6f24', 0.2)],
      ]);
      for (let f = 0; f < 5; f += 1) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.5, -s * (0.5 + f * 0.08), len * (0.9 - f * 0.08), -s * (0.15 + f * 0.16) + Math.sin(t + f) * s * 0.02);
        ctx.quadraticCurveTo(len * 0.4, -s * (0.2 + f * 0.06), 0, s * 0.05);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // Halo rings behind the head.
  const hy = y - s * 1.55;
  for (const [r, a] of [[s * 0.5, 0.5], [s * 0.4, 0.7], [s * 0.3, 0.9]]) {
    ctx.strokeStyle = alpha('#fff0b0', a);
    ctx.lineWidth = Math.max(1, h * 0.006);
    ctx.beginPath();
    ctx.arc(x, hy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  runeRing(ctx, x, hy, s * 0.46, '#f2d888', { count: 28, a: 0.6, rot: t * 0.2 });
  // Robed body with a radiant sash.
  ctx.fillStyle = vgrad(ctx, x - s * 0.3, y - s * 1.2, s * 0.6, s * 1.3, [[0, '#f0e8c8'], [0.5, '#c8b070'], [1, '#6a5018']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y);
  ctx.quadraticCurveTo(x - s * 0.26, y - s * 0.8, x - s * 0.1, y - s * 1.1);
  ctx.quadraticCurveTo(x, y - s * 1.2, x + s * 0.1, y - s * 1.1);
  ctx.quadraticCurveTo(x + s * 0.26, y - s * 0.8, x + s * 0.3, y);
  ctx.quadraticCurveTo(x, y + s * 0.06, x - s * 0.3, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = alpha('#fff6d0', 0.6);
  ctx.lineWidth = 1;
  ctx.stroke();
  // Head with closed, serene eyes.
  ctx.fillStyle = '#e8c8a8';
  ctx.beginPath();
  ctx.ellipse(x, hy + s * 0.16, s * 0.12, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6a4a2a';
  ctx.lineWidth = Math.max(1, h * 0.004);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * s * 0.05, hy + s * 0.15, s * 0.025, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // Hair like spun light.
  ctx.fillStyle = alpha('#fff6d0', 0.85);
  ctx.beginPath();
  ctx.ellipse(x, hy + s * 0.04, s * 0.14, s * 0.1, 0, Math.PI, 0);
  ctx.fill();
  // The radiant spear held across the body.
  ctx.strokeStyle = '#fff0b0';
  ctx.lineWidth = Math.max(1.4, h * 0.009);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.42, y + s * 0.08);
  ctx.lineTo(x + s * 0.42, y - s * 0.9);
  ctx.stroke();
  glow(ctx, x + s * 0.42, y - s * 0.9, s * 0.18, '#fff0b0', 0.9);
  poly(ctx, [[x + s * 0.46, y - s * 1.02], [x + s * 0.48, y - s * 0.86], [x + s * 0.4, y - s * 0.9]], { fill: '#fffbe8' });
  motes(ctx, w, h, t, 30, '#fff0b0', { a: 0.55 });
  vignette(ctx, w, h, 0.58, '#040301');
}

/** Every card painter, by the art name the card database uses. */
export const CARD_ART = {
  emberSquire, cinderHound, ashwingFalcon, magmaColossus, solflareDrake,
  tidecallerNai, coralSentinel, abyssalKraken, mistralNymph,
  thornbackDryad, verdantWarden, twinsoulChimera,
  hollowWisp, voidReaper, graveboundShade,
  lumenAcolyte, radiantSeraph, emberveilHerald,
  emberlashBolt, tidalRenewal, verdantGrowth, hollowPact, lumenWard,
  relentlessAdvance, shatteringGale, sigilConvergence,
  mirrorVeil, emberSnare, hollowReprisal, tidalBarrier, verdantAegis, lumenJudgment, cinderRetort,
  crownOfEmbers, tideOfEternity, verdantColossus, hollowSovereign, lumenSeraph,
};

/** Paint one card's illustration into the w×h box at (0,0); `t` animates motes. */
export function paintCardArt(ctx, artName, w, h, t = 0) {
  const painter = CARD_ART[artName];
  if (!painter) throw new Error(`no card art named ${artName}`);
  ctx.save();
  painter(ctx, w, h, t);
  animeGrade(ctx, w, h);
  ctx.restore();
}
