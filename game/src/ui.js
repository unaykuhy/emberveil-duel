// Shared drawing helpers for the Emberveil view layer: shapes, gradients, text, buttons,
// glow and the ambient ember background. Everything here is pure canvas drawing with no
// game state, so every screen can share one visual language.

import { PALETTE, FONT } from './config.js';

/** A rounded-rectangle path (no fill or stroke of its own). */
export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Fill a rounded rectangle. */
export function roundRect(ctx, x, y, w, h, r, fill) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

/** Stroke a rounded rectangle. */
export function strokeRoundRect(ctx, x, y, w, h, r, stroke, lineWidth = 1) {
  roundRectPath(ctx, x, y, w, h, r);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/** A vertical linear gradient from a list of [stop, colour] pairs. */
export function vGradient(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

/** A radial gradient centred at (cx, cy) with radius r. */
export function radial(ctx, cx, cy, r, stops, innerR = 0) {
  const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, Math.max(1, r));
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

/** A soft round glow of one colour, drawn additively. */
export function glow(ctx, cx, cy, r, colour, alpha = 0.8) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radial(ctx, cx, cy, r, [
    [0, colour],
    [0.45, withAlpha(colour, 0.35)],
    [1, withAlpha(colour, 0)],
  ]);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** #rrggbb plus an alpha, as an rgba() string. */
export function withAlpha(hex, alpha) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Mix two hex colours, t=0 gives a, t=1 gives b. */
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

/** Text with one font shorthand; returns the measured width. */
export function text(ctx, str, x, y, {
  font = `16px ${FONT.body}`,
  fill = PALETTE.parchment,
  align = 'left',
  baseline = 'alphabetic',
  maxWidth = undefined,
  letterSpacing = undefined,
} = {}) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (letterSpacing !== undefined && 'letterSpacing' in ctx) ctx.letterSpacing = `${letterSpacing}px`;
  const width = maxWidth === undefined ? ctx.measureText(str).width : maxWidth;
  if (maxWidth === undefined) ctx.fillText(str, x, y);
  else ctx.fillText(str, x, y, maxWidth);
  ctx.restore();
  return width;
}

/** Text wrapped to a width; returns the number of lines drawn. */
export function paragraph(ctx, str, x, y, width, lineHeight, opts = {}) {
  const { font = `14px ${FONT.body}`, fill = PALETTE.parchment, align = 'left' } = opts;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const words = str.split(/\s+/);
  let line = '';
  let lines = 0;
  for (const word of words) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > width && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
    } else {
      line = attempt;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  ctx.restore();
  return lines;
}

/** Whether a point is inside a rectangle. */
export function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

/**
 * A framed button. Returns the rect it drew (for hit testing) and whether `hover` lit it.
 * `tone` picks the accent: gold (primary), ember, tide or quiet.
 */
export function button(ctx, rect, label, { hover = false, tone = 'gold', disabled = false, small = false } = {}) {
  const accents = {
    gold: [PALETTE.gold, PALETTE.goldDeep],
    ember: [PALETTE.ember, PALETTE.emberDeep],
    tide: [PALETTE.tide, PALETTE.tideDeep],
    quiet: [PALETTE.panelEdge, PALETTE.slate],
  };
  const [accent, deep] = accents[tone] ?? accents.gold;
  const { x, y, w, h } = rect;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fillStyle = vGradient(ctx, x, y, w, h, [
    [0, hover ? withAlpha(accent, 0.3) : withAlpha(accent, 0.12)],
    [1, 'rgba(7, 6, 13, 0.92)'],
  ]);
  ctx.fill();
  ctx.strokeStyle = disabled ? withAlpha(PALETTE.dim, 0.5) : hover ? PALETTE.parchment : accent;
  ctx.lineWidth = hover ? 1.6 : 1;
  ctx.stroke();
  // Inner hairline for a double frame.
  roundRectPath(ctx, x + 3, y + 3, w - 6, h - 6, 4);
  ctx.strokeStyle = withAlpha(accent, hover ? 0.5 : 0.25);
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    font: small ? `12px ${FONT.display}` : `15px ${FONT.display}`,
    fill: disabled ? PALETTE.dim : hover ? PALETTE.white : accent,
    align: 'center',
    baseline: 'middle',
    letterSpacing: 1.5,
  });
  // Corner studs.
  ctx.fillStyle = withAlpha(accent, 0.8);
  for (const [cx, cy] of [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  void deep;
  return rect;
}

/** A section heading with a rule line on each side. */
export function heading(ctx, label, cx, y, { width = 420, colour = PALETTE.gold, font = `18px ${FONT.display}` } = {}) {
  text(ctx, label.toUpperCase(), cx, y, { font, fill: colour, align: 'center', letterSpacing: 3 });
  const half = width / 2;
  const grad = ctx.createLinearGradient(cx - half, y, cx, y);
  grad.addColorStop(0, withAlpha(colour, 0));
  grad.addColorStop(1, withAlpha(colour, 0.7));
  ctx.strokeStyle = grad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - half, y - 5);
  ctx.lineTo(cx - 14 - ctx.measureText(label).width / 2, y - 5);
  ctx.stroke();
  const grad2 = ctx.createLinearGradient(cx, y, cx + half, y);
  grad2.addColorStop(0, withAlpha(colour, 0.7));
  grad2.addColorStop(1, withAlpha(colour, 0));
  ctx.strokeStyle = grad2;
  ctx.beginPath();
  ctx.moveTo(cx + 14 + ctx.measureText(label).width / 2, y - 5);
  ctx.lineTo(cx + half, y - 5);
  ctx.stroke();
}

/** A diamond-shaped gem, used for sigils and decoration. */
export function gem(ctx, cx, cy, r, colour, { glowIt = true } = {}) {
  if (glowIt) glow(ctx, cx, cy, r * 2.6, colour, 0.5);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.78, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.78, cy);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, cx - r, cy - r, r * 2, r * 2, [
    [0, mix(colour, '#ffffff', 0.55)],
    [0.5, colour],
    [1, mix(colour, '#000000', 0.55)],
  ]);
  ctx.fill();
  ctx.strokeStyle = withAlpha('#ffffff', 0.35);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

/** Five-point star path at (cx, cy). */
export function starPath(ctx, cx, cy, outer, inner = outer * 0.42, points = 5, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = rotation + (i * Math.PI) / points;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** A four-point sparkle. */
export function sparkle(ctx, cx, cy, r, colour, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The dark arcane backdrop: deep gradient, faint rune ring, drifting motes. */
export function arcaneBackdrop(ctx, w, h, time, { hue = PALETTE.hollow } = {}) {
  ctx.fillStyle = vGradient(ctx, 0, 0, w, h, [
    [0, '#0d0b18'],
    [0.55, '#080714'],
    [1, '#04030a'],
  ]);
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w * 0.5, h * 0.38, w * 0.55, hue, 0.12);
  glow(ctx, w * 0.18, h * 0.82, w * 0.3, PALETTE.ember, 0.06);
  glow(ctx, w * 0.84, h * 0.72, w * 0.3, PALETTE.tide, 0.06);
  // Rune ring.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1;
  for (const radius of [h * 0.42, h * 0.5, h * 0.66]) {
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.46, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  const spin = time * 0.05;
  for (let i = 0; i < 24; i += 1) {
    const angle = spin + (i * Math.PI) / 12;
    const r = h * 0.46;
    const x = w / 2 + Math.cos(angle) * r;
    const y = h * 0.46 + Math.sin(angle) * r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(4, 4);
    ctx.moveTo(4, -4);
    ctx.lineTo(-4, 4);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  motes(ctx, w, h, time, 26, PALETTE.gold);
}

/** Slowly rising embers, deterministic in `time` so every frame is reproducible. */
export function motes(ctx, w, h, time, count, colour, alpha = 0.5) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i += 1) {
    const seed = i * 127.1;
    const speed = 0.014 + ((i * 37) % 11) * 0.004;
    const y = h - (((time * speed * h + seed * 13) % (h + 60)) - 30);
    const drift = Math.sin(time * 0.6 + i) * 14;
    const x = ((seed * 7.3) % w) + drift;
    const r = 0.8 + ((i * 17) % 5) * 0.5;
    const a = alpha * (0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + i)));
    ctx.globalAlpha = a;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Darken the edges of the stage. */
export function vignette(ctx, w, h, strength = 0.55) {
  ctx.save();
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Ease helpers. */
export const ease = {
  outCubic: (t) => 1 - (1 - t) ** 3,
  inCubic: (t) => t * t * t,
  outBack: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
};

/** Clamp 0..1. */
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
