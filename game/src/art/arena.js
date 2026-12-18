// The duel hall: a radiant arena under an anime dusk sky, with a round table of two
// glowing halves, one ember and one tide, floating crystal spires and speed lines. Drawn
// behind every arena element; the same hall tints the title and result screens, so the
// whole game feels like one place.

import { alpha, crystal, glow, hash01, mix, rgrad, runeRing, sparkle, vgrad } from './draw.js';

/** A soft cloud band: overlapping ellipses with a lit top edge. */
function cloudBand(ctx, x, y, w, h, colour, lit) {
  ctx.save();
  ctx.fillStyle = vgrad(ctx, x, y - h, w, h * 2, [[0, alpha(lit, 0.16)], [0.55, alpha(colour, 0.22)], [1, alpha(colour, 0)]]);
  for (let i = 0; i < 5; i += 1) {
    const cx = x + w * (0.1 + i * 0.2);
    const cy = y + Math.sin(i * 2.1) * h * 0.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * (0.16 + hash01(i * 7) * 0.1), h * (0.4 + hash01(i * 13) * 0.3), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A cluster of crystal spires rising from a floating island. */
function spireCluster(ctx, x, y, scale, hue, t, seed) {
  // The island underside.
  ctx.fillStyle = vgrad(ctx, x - 60 * scale, y, 120 * scale, 40 * scale, [[0, alpha('#1a1030', 0.95)], [1, alpha('#0a0618', 0)]]);
  ctx.beginPath();
  ctx.moveTo(x - 58 * scale, y);
  ctx.quadraticCurveTo(x, y + 34 * scale, x + 58 * scale, y);
  ctx.closePath();
  ctx.fill();
  // Spires of different heights.
  for (let i = 0; i < 4; i += 1) {
    const sx = x + (i - 1.5) * 22 * scale;
    const sh = (46 + hash01(seed + i * 7) * 70) * scale;
    const sw = (9 + hash01(seed + i * 13) * 7) * scale;
    crystal(ctx, sx, y + 2, sw, sh, mix(hue, '#ffffff', 0.1));
    glow(ctx, sx, y - sh * 0.6, sw * 3.2, hue, 0.16);
  }
  // A slow orbit of motes.
  for (let i = 0; i < 5; i += 1) {
    const a = t * 0.25 + i * 1.4 + seed;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(t + i);
    ctx.fillStyle = mix(hue, '#ffffff', 0.5);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 46 * scale, y - 30 * scale + Math.sin(a) * 14 * scale, 1.2 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Radial anime speed lines around a centre, drawn faintly behind the action. */
function speedLines(ctx, cx, cy, w, h, t, colour) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2 + hash01(i * 3) * 0.12;
    const len = (120 + hash01(i * 7) * 260) * (0.7 + 0.3 * Math.sin(t * 0.7 + i));
    const r0 = 200 + hash01(i * 11) * 130;
    const flick = 0.04 + 0.05 * Math.abs(Math.sin(t * 0.6 + i * 1.7));
    ctx.strokeStyle = alpha(colour, flick);
    ctx.lineWidth = 1 + hash01(i * 17) * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.55);
    ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

/** The full arena backdrop for the 1280x720 stage. */
export function drawArenaHall(ctx, w, h, t, { mood = 'duel' } = {}) {
  // ---- anime dusk sky: deep violet overhead into rose and gold at the horizon
  ctx.fillStyle = vgrad(ctx, 0, 0, w, h, [
    [0, '#1a0d42'],
    [0.28, '#4a1a6e'],
    [0.48, '#a83a7a'],
    [0.6, '#ff8a62'],
    [0.68, '#ffc078'],
    [1, '#120a24'],
  ]);
  ctx.fillRect(0, 0, w, h);

  // ---- the Hollow Crown: a vast ring of light low in the sky
  const sunX = w * 0.5;
  const sunY = h * 0.4;
  glow(ctx, sunX, sunY, w * 0.34, '#ffd890', mood === 'duel' ? 0.3 : 0.4);
  glow(ctx, sunX, sunY, w * 0.16, '#fff2c8', 0.5);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sunGrad = rgrad(ctx, sunX, sunY, 118, [
    [0, alpha('#fff6da', 0.95)],
    [0.55, alpha('#ffd890', 0.6)],
    [1, alpha('#ff9a5c', 0)],
  ]);
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  runeRing(ctx, sunX, sunY, 138, '#ffe8b0', { count: 40, a: 0.4, rot: t * 0.02, width: 1.4 });
  runeRing(ctx, sunX, sunY, 158, '#ffb0d8', { count: 28, a: 0.25, rot: -t * 0.026, width: 1 });

  // ---- cloud bands, lit from below by the crown
  cloudBand(ctx, w * 0.02, h * 0.34, w * 0.42, 34, '#ff8ab0', '#ffe0b0');
  cloudBand(ctx, w * 0.56, h * 0.3, w * 0.42, 30, '#c86aff', '#ffd0f0');
  cloudBand(ctx, w * 0.24, h * 0.44, w * 0.55, 26, '#ff9a7a', '#fff0c8');

  // ---- speed lines radiating from the crown
  speedLines(ctx, sunX, sunY + 60, w, h, t, '#ffe8c0');

  // ---- floating crystal spires either side
  spireCluster(ctx, w * 0.09, h * 0.5, 1.25, '#5ad8ff', t, 3);
  spireCluster(ctx, w * 0.91, h * 0.5, 1.25, '#ff8ad8', t + 1.7, 9);
  spireCluster(ctx, w * 0.22, h * 0.36, 0.7, '#b08aff', t + 0.6, 5);
  spireCluster(ctx, w * 0.79, h * 0.35, 0.7, '#ffb86a', t + 2.3, 12);

  // ---- the round duel table, in perspective
  const cx = w * 0.5;
  const cy = h * 0.54;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.36);
  // A wide outer halo.
  ctx.fillStyle = rgrad(ctx, 0, 0, w * 0.52, [
    [0, alpha('#6a3aa8', 0.35)],
    [0.6, alpha('#3a1a6a', 0.5)],
    [1, alpha('#120a24', 0)],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.52, 0, Math.PI * 2);
  ctx.fill();
  // Table surface.
  ctx.fillStyle = rgrad(ctx, 0, 0, w * 0.42, [
    [0, '#2a1a4e'],
    [0.55, '#1a1136'],
    [0.85, '#120a26'],
    [1, '#0a0618'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Two halves of light, ember left and tide right.
  for (const side of [-1, 1]) {
    const hue = side < 0 ? '#ff7a3c' : '#3ea6d8';
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = rgrad(ctx, side * w * 0.16, 0, w * 0.3, [[0, hue], [1, alpha(hue, 0)]]);
    ctx.beginPath();
    ctx.arc(side * w * 0.16, 0, w * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Rune rings on the table, bright and layered.
  runeRing(ctx, 0, 0, w * 0.37, '#ffd890', { count: 48, a: 0.42, rot: t * 0.03, width: 1.6 });
  runeRing(ctx, 0, 0, w * 0.31, '#c88aff', { count: 36, a: 0.34, rot: -t * 0.035 });
  runeRing(ctx, 0, 0, w * 0.385, '#7fd0e8', { count: 24, a: 0.28, rot: t * 0.02 });
  ctx.restore();

  // ---- drifting petals and sparks, warm anime motes
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i += 1) {
    const seed = hash01(i * 5 + 1);
    const x = seed * w + Math.sin(t * 0.3 + i) * 14;
    const y = (hash01(i * 11 + 3) * h + t * (6 + seed * 10)) % h;
    const a = 0.12 + 0.2 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = a;
    ctx.fillStyle = i % 3 === 0 ? '#ffd890' : i % 3 === 1 ? '#ff9ac8' : '#9ae8ff';
    if (i % 7 === 0) {
      sparkle(ctx, x, y, 2.2 + seed * 2, ctx.fillStyle, a * 2);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + seed * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // ---- scrims that keep UI text and cards legible over the bright sky
  ctx.fillStyle = vgrad(ctx, 0, 0, w, 76, [[0, alpha('#0a0618', 0.88)], [1, alpha('#0a0618', 0)]]);
  ctx.fillRect(0, 0, w, 76);
  ctx.fillStyle = vgrad(ctx, 0, h * 0.68, w, h * 0.32, [[0, alpha('#0a0618', 0)], [1, alpha('#0a0618', 0.94)]]);
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
}

/** A zone plate: the empty slot a card is played into, with a faint sigil watermark. */
export function drawZonePlate(ctx, x, y, w, h, { kind = 'monster', owner = 'player', hover = false, highlight = false, t = 0, slot = 0 } = {}) {
  const hue = owner === 'player' ? '#ff9a4c' : '#5ac8e8';
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, w * 0.07);
  ctx.fillStyle = vgrad(ctx, x, y, w, h, [
    [0, alpha(hue, highlight ? 0.2 : hover ? 0.12 : 0.05)],
    [1, alpha('#0a0618', 0.62)],
  ]);
  ctx.fill();
  ctx.strokeStyle = alpha(hue, highlight ? 0.9 : hover ? 0.6 : 0.3);
  ctx.lineWidth = highlight ? 2 : 1;
  ctx.stroke();
  // Inner hairline.
  ctx.beginPath();
  ctx.roundRect(x + w * 0.06, y + h * 0.04, w * 0.88, h * 0.92, w * 0.05);
  ctx.strokeStyle = alpha(hue, highlight ? 0.4 : 0.14);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // Watermark: a rotating rune medallion, one per slot so no two plates repeat.
  const cx = x + w / 2;
  const cy = y + h / 2;
  const spin = t * (kind === 'monster' ? 0.12 : -0.09) + slot * 0.7 + (owner === 'player' ? 0 : 0.35);
  const r = Math.min(w, h) * (kind === 'monster' ? 0.27 : 0.3);
  ctx.globalAlpha = highlight ? 0.5 : hover ? 0.3 : 0.16;
  ctx.strokeStyle = hue;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  const ticks = kind === 'monster' ? 8 : 6;
  for (let i = 0; i < ticks; i += 1) {
    const a = spin + (i / ticks) * Math.PI * 2;
    const long = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (long ? 0.72 : 0.84), cy + Math.sin(a) * r * (long ? 0.72 : 0.84));
    ctx.lineTo(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 1.12);
    ctx.stroke();
  }
  // The core glyph: a four-point star for monsters, a diamond for spells.
  ctx.beginPath();
  const core = r * 0.42;
  if (kind === 'monster') {
    for (let i = 0; i < 8; i += 1) {
      const a = -spin * 0.6 + (i / 8) * Math.PI * 2;
      const rr = i % 2 === 0 ? core : core * 0.34;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else {
    const a = -spin * 0.8;
    for (let i = 0; i < 4; i += 1) {
      const ang = a + (i / 4) * Math.PI * 2;
      const px = cx + Math.cos(ang) * core;
      const py = cy + Math.sin(ang) * core;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.stroke();
  // A satellite dot orbiting the medallion.
  const oa = spin * 1.6;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(oa) * r * 1.3, cy + Math.sin(oa) * r * 1.3, 1.1, 0, Math.PI * 2);
  ctx.fillStyle = hue;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (highlight) {
    const pulse = 0.4 + 0.3 * Math.sin(t * 5);
    ctx.strokeStyle = alpha(hue, pulse);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1, w + 2, h + 2, w * 0.07);
    ctx.stroke();
  }
  ctx.restore();
}

/** A stack of cards (deck, graveyard, banished) with a count badge. */
export function drawPile(ctx, x, y, w, h, { label, count, hue = '#c8a05a', icon = 'deck', t = 0 } = {}) {
  ctx.save();
  for (let i = 2; i >= 0; i -= 1) {
    ctx.beginPath();
    ctx.roundRect(x + i * 2, y - i * 2, w, h, 3);
    ctx.fillStyle = i === 0 ? vgrad(ctx, x, y, w, h, [[0, '#2c2050'], [1, '#120c26']]) : '#1a1230';
    ctx.fill();
    ctx.strokeStyle = alpha(hue, i === 0 ? 0.6 : 0.25);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = alpha(hue, 0.7);
  ctx.lineWidth = 1.2;
  if (icon === 'grave') {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.12, cy + h * 0.16);
    ctx.lineTo(cx - w * 0.12, cy - h * 0.1);
    ctx.quadraticCurveTo(cx, cy - h * 0.26, cx + w * 0.12, cy - h * 0.1);
    ctx.lineTo(cx + w * 0.12, cy + h * 0.16);
    ctx.stroke();
  } else if (icon === 'banish') {
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.04, w * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.2, cy + h * 0.16);
    ctx.lineTo(cx + w * 0.2, cy + h * 0.16);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.02, w * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.15);
    ctx.lineTo(cx, cy + h * 0.11);
    ctx.moveTo(cx - w * 0.13, cy - h * 0.02);
    ctx.lineTo(cx + w * 0.13, cy - h * 0.02);
    ctx.stroke();
  }
  // Count.
  ctx.fillStyle = alpha('#05030a', 0.85);
  ctx.beginPath();
  ctx.roundRect(x + w - 14, y + h - 12, 16, 12, 3);
  ctx.fill();
  ctx.strokeStyle = alpha(hue, 0.6);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = hue;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), x + w - 6, y + h - 5.5);
  // Label under the pile.
  ctx.font = '600 8px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = alpha(hue, 0.7);
  ctx.textAlign = 'center';
  ctx.fillText(label.toUpperCase(), cx, y + h + 9);
  ctx.restore();
  void t;
}
