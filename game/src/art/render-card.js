// Draws a card: frame by kind, the art from card-art.js, the name plate, level stars or
// spell/trap seal, the effect text and the ATK/DEF. One function serves every size, from a
// 92-pixel zone card to the 320-pixel preview, by scaling every measurement from the card's
// width; below 150 pixels it switches to a compact face that keeps name, art and the big
// numbers legible.

import { cardDef } from '../cards.js';
import { FONT, SIGILS } from '../config.js';
import { paintCardArt } from './card-art.js';
import { alpha, glow, hash01, mix, rgrad, vgrad } from './draw.js';

const FRAME = {
  monster: { edge: '#c8a05a', deep: '#5a3a18', inner: '#2a1a10', plate: '#1e1208' },
  spell: { edge: '#6ad0b0', deep: '#1a5a48', inner: '#0c201a', plate: '#081410' },
  trap: { edge: '#d06aa8', deep: '#5a1a48', inner: '#200c1a', plate: '#140810' },
  ascendant: { edge: '#e8d0ff', deep: '#4a2a88', inner: '#1a0c30', plate: '#12081e' },
};

/** The sigil glyph, drawn as a filled shape inside a small box. */
export function sigilGlyph(ctx, sigil, cx, cy, r, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(1, r * 0.22);
  ctx.lineCap = 'round';
  if (sigil === 'EMBER') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + r * 0.8, cy - r * 0.1, cx + r * 0.5, cy + r * 0.7, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.5, cy + r * 0.7, cx - r * 0.8, cy - r * 0.1, cx, cy - r);
    ctx.fill();
    ctx.fillStyle = alpha('#ffffff', 0.5);
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.28, r * 0.3, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (sigil === 'TIDE') {
    ctx.beginPath();
    ctx.moveTo(cx - r, cy + r * 0.3);
    ctx.bezierCurveTo(cx - r * 0.4, cy - r * 0.8, cx + r * 0.2, cy - r * 0.7, cx + r * 0.2, cy);
    ctx.bezierCurveTo(cx + r * 0.2, cy + r * 0.5, cx - r * 0.2, cy + r * 0.5, cx - r * 0.1, cy + r * 0.1);
    ctx.bezierCurveTo(cx, cy - r * 0.2, cx + r * 0.5, cy - r * 0.1, cx + r, cy + r * 0.4);
    ctx.stroke();
  } else if (sigil === 'VERDANT') {
    ctx.beginPath();
    ctx.moveTo(cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 1.1, cy - r * 0.2, cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 1.1, cy - r * 0.2, cx, cy + r);
    ctx.fill();
    ctx.strokeStyle = alpha('#0a1a10', 0.7);
    ctx.lineWidth = Math.max(0.6, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx, cy + r);
    ctx.lineTo(cx, cy - r * 0.8);
    ctx.stroke();
  } else if (sigil === 'HOLLOW') {
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.quadraticCurveTo(cx, cy - r * 0.9, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy + r * 0.9, cx - r, cy);
    ctx.fill();
    ctx.fillStyle = '#0a040e';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(cx + r * 0.12, cy - r * 0.06, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // LUMEN: a four-point star.
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
    ctx.fill();
  }
  ctx.restore();
}

/** Wrap a string to a width; returns the lines that fit. */
function wrap(ctx, str, width, maxLines) {
  const words = str.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const attempt = line ? `${line} ${word}` : word;
    if (ctx.measureText(attempt).width > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = attempt;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, -1)}…`;
    return kept;
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** A five-pointed level star. */
function star(ctx, cx, cy, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rr = i % 2 === 0 ? r : r * 0.44;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Shrink a font from `start` until `str` fits `maxW`; returns the size used. */
function fitFont(ctx, str, maxW, start, weight = '700', family = FONT.body) {
  let size = start;
  for (;;) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(str).width <= maxW || size <= 3) return size;
    size -= 0.25;
  }
}

/**
 * One half of the stat footer: its own tinted pill so ATK and DEF read as two separate
 * values at every size. Tall cards put the label above the value; short cards put the
 * label and the value on one line, the value right-aligned in the pill's remaining room.
 */
function statBlock(ctx, x, y, w, h, label, value, colour, deep, active, inline = false) {
  const padX = w * 0.075;
  if (active) glow(ctx, x + w / 2, y + h / 2, w * 0.7, colour, 0.16);
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.min(h * 0.24, w * 0.035));
  ctx.fillStyle = alpha(colour, active ? 0.22 : 0.1);
  ctx.fill();
  ctx.strokeStyle = alpha(colour, active ? 0.8 : 0.38);
  ctx.lineWidth = Math.max(0.5, w * 0.006);
  ctx.stroke();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, mix(colour, '#ffffff', 0.5));
  g.addColorStop(1, deep);
  ctx.textBaseline = 'middle';
  if (inline) {
    const labelSize = Math.max(3.2, Math.min(h * 0.5, w * 0.13));
    ctx.font = `800 ${labelSize}px ${FONT.body}`;
    ctx.fillStyle = alpha(colour, active ? 1 : 0.8);
    ctx.textAlign = 'left';
    ctx.fillText(label, x + padX, y + h * 0.54);
    const labelW = ctx.measureText(label).width;
    const valueSize = fitFont(ctx, value, w - padX * 2 - labelW - w * 0.08, Math.min(h * 0.66, w * 0.26));
    ctx.fillStyle = g;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - padX, y + h * 0.54);
    return;
  }
  const labelSize = Math.max(3.4, Math.min(h * 0.27, w * 0.15));
  ctx.font = `800 ${labelSize}px ${FONT.body}`;
  ctx.fillStyle = alpha(colour, active ? 1 : 0.75);
  ctx.textAlign = 'left';
  ctx.fillText(label, x + padX, y + h * 0.27);
  const valueSize = fitFont(ctx, value, w - padX * 2, Math.min(h * 0.52, w * 0.34));
  ctx.fillStyle = g;
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - padX, y + h * 0.7);
}

/** The animated foil sheen for a rare card. */
function foil(ctx, x, y, w, h, t, strength) {
  ctx.save();
  roundRect(ctx, x, y, w, h, w * 0.05);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const sweep = ((t * 0.12) % 1.6) - 0.3;
  const g = ctx.createLinearGradient(x + w * (sweep - 0.25), y, x + w * (sweep + 0.25), y + h);
  g.addColorStop(0, alpha('#ffffff', 0));
  g.addColorStop(0.4, alpha('#ffe8a8', 0.1 * strength));
  g.addColorStop(0.5, alpha('#ffffff', 0.2 * strength));
  g.addColorStop(0.6, alpha('#c8a8ff', 0.1 * strength));
  g.addColorStop(1, alpha('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // Fine prismatic sparkles.
  for (let i = 0; i < 10; i += 1) {
    const sx = x + hash01(i * 13) * w;
    const sy = y + hash01(i * 29) * h;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    if (tw < 0.4) continue;
    ctx.globalAlpha = tw * 0.4 * strength;
    ctx.fillStyle = i % 2 ? '#ffe8a8' : '#d8c8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, w * 0.006, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The ornate card back, for face-down cards and hands. */
export function drawCardBack(ctx, x, y, w, h, t = 0) {
  const r = w * 0.06;
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = vgrad(ctx, x, y, w, h, [[0, '#241a3e'], [0.5, '#140e26'], [1, '#0a0714']]);
  ctx.fill();
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  roundRect(ctx, x + w * 0.045, y + h * 0.03, w * 0.91, h * 0.94, r * 0.8);
  ctx.strokeStyle = alpha('#c8a05a', 0.5);
  ctx.lineWidth = Math.max(0.6, w * 0.006);
  ctx.stroke();
  // Central sigil: an eclipse ring over a diamond.
  const cx = x + w / 2;
  const cy = y + h / 2;
  glow(ctx, cx, cy, w * 0.35, '#7a4ad0', 0.35);
  ctx.strokeStyle = alpha('#d8c8ff', 0.7);
  ctx.lineWidth = Math.max(1, w * 0.01);
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = alpha('#c8a8ff', 0.25);
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe8a8';
  ctx.beginPath();
  ctx.moveTo(cx, cy - w * 0.09);
  ctx.lineTo(cx + w * 0.05, cy);
  ctx.lineTo(cx, cy + w * 0.09);
  ctx.lineTo(cx - w * 0.05, cy);
  ctx.closePath();
  ctx.fill();
  // Corner studs.
  for (const [sx, sy] of [[0.08, 0.06], [0.92, 0.06], [0.08, 0.94], [0.92, 0.94]]) {
    glow(ctx, x + w * sx, y + h * sy, w * 0.04, '#c8a05a', 0.4);
  }
  // A faint drifting shimmer.
  const sweep = ((t * 0.1) % 1.4) - 0.2;
  const g = ctx.createLinearGradient(x + w * (sweep - 0.2), y, x + w * (sweep + 0.2), y + h);
  g.addColorStop(0, alpha('#ffffff', 0));
  g.addColorStop(0.5, alpha('#c8a8ff', 0.06));
  g.addColorStop(1, alpha('#ffffff', 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/**
 * Draw one card face up.
 * @param id  a card id from cards.js
 * @param opts { t, compact (auto by width), glowColour, dim, selected }
 */
export function drawCard(ctx, id, x, y, w, h, opts = {}) {
  const def = cardDef(id);
  const t = opts.t ?? 0;
  const sigil = def.sigil ? SIGILS[def.sigil] : null;
  const frame = FRAME[def.kind] ?? FRAME.monster;
  const edge = sigil ? mix(frame.edge, sigil.color, 0.45) : frame.edge;
  const compact = opts.compact ?? w < 150;
  const rarity = def.rarity ?? 'common';
  const foilStrength = rarity === 'legend' ? 1 : rarity === 'epic' ? 0.7 : rarity === 'rare' ? 0.45 : 0;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.45;

  // ---- the frame
  roundRect(ctx, x, y, w, h, w * 0.055);
  ctx.fillStyle = vgrad(ctx, x, y, w, h, [[0, frame.inner], [0.5, '#0c0812'], [1, '#05030a']]);
  ctx.fill();
  // Metal border, bright at the top-left.
  const border = ctx.createLinearGradient(x, y, x + w, y + h);
  border.addColorStop(0, mix(edge, '#ffffff', 0.35));
  border.addColorStop(0.35, edge);
  border.addColorStop(0.65, frame.deep);
  border.addColorStop(1, mix(edge, '#000000', 0.3));
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1, w * 0.018);
  ctx.stroke();
  // Inner hairline.
  roundRect(ctx, x + w * 0.035, y + h * 0.014, w * 0.93, h * 0.972, w * 0.04);
  ctx.strokeStyle = alpha(edge, 0.45);
  ctx.lineWidth = Math.max(0.5, w * 0.005);
  ctx.stroke();

  // ---- the name plate
  const plateX = x + w * 0.06;
  const plateY = y + h * 0.025;
  const plateW = w * 0.88;
  const plateH = h * 0.075;
  roundRect(ctx, plateX, plateY, plateW, plateH, plateH * 0.35);
  ctx.fillStyle = vgrad(ctx, plateX, plateY, plateW, plateH, [[0, alpha(frame.plate, 0.95)], [1, alpha('#000000', 0.8)]]);
  ctx.fill();
  ctx.strokeStyle = alpha(edge, 0.7);
  ctx.lineWidth = Math.max(0.5, w * 0.005);
  ctx.stroke();
  ctx.font = `700 ${Math.max(4.5, w * 0.075)}px ${FONT.card}`;
  ctx.fillStyle = def.kind === 'ascendant' ? '#f0e0ff' : '#f0e4c8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const nameMax = plateW * (compact ? 0.82 : 0.78);
  let name = def.name;
  while (ctx.measureText(name).width > nameMax && name.length > 4) name = name.slice(0, -2);
  if (name !== def.name) name = `${name.trimEnd()}…`;
  ctx.fillText(name, plateX + plateW * 0.05, plateY + plateH * 0.54);

  // ---- the art window
  const artX = x + w * 0.075;
  const artY = y + h * 0.115;
  const artW = w * 0.85;
  const artH = h * (compact ? 0.42 : 0.4);
  ctx.save();
  roundRect(ctx, artX, artY, artW, artH, w * 0.018);
  ctx.clip();
  ctx.translate(artX, artY);
  paintCardArt(ctx, def.art, artW, artH, t);
  // Art window shading.
  const shade = ctx.createLinearGradient(artX, artY, artX, artY + artH);
  shade.addColorStop(0, alpha('#000000', 0.25));
  shade.addColorStop(0.2, alpha('#000000', 0));
  shade.addColorStop(0.8, alpha('#000000', 0));
  shade.addColorStop(1, alpha('#000000', 0.45));
  ctx.fillStyle = shade;
  ctx.fillRect(artX, artY, artW, artH);
  ctx.restore();
  roundRect(ctx, artX, artY, artW, artH, w * 0.018);
  ctx.strokeStyle = alpha(edge, 0.6);
  ctx.lineWidth = Math.max(0.5, w * 0.006);
  ctx.stroke();

  // ---- attribute gem (top-right of the art)
  if (sigil) {
    const gx = artX + artW - w * 0.055;
    const gy = artY + w * 0.055;
    const gr = Math.max(3, w * 0.042);
    glow(ctx, gx, gy, gr * 2.4, sigil.color, 0.5);
    ctx.fillStyle = rgrad(ctx, gx, gy, gr, [[0, mix(sigil.color, '#ffffff', 0.6)], [0.6, sigil.color], [1, mix(sigil.color, '#000000', 0.6)]]);
    ctx.beginPath();
    ctx.moveTo(gx, gy - gr);
    ctx.lineTo(gx + gr * 0.8, gy);
    ctx.lineTo(gx, gy + gr);
    ctx.lineTo(gx - gr * 0.8, gy);
    ctx.closePath();
    ctx.fill();
    sigilGlyph(ctx, def.sigil, gx, gy, gr * 0.52, '#160a10');
  }

  // ---- type band: level stars or the spell/trap seal
  const bandY = artY + artH + h * 0.008;
  const bandH = h * 0.055;
  roundRect(ctx, plateX, bandY, plateW, bandH, bandH * 0.3);
  ctx.fillStyle = alpha('#000000', 0.55);
  ctx.fill();
  ctx.strokeStyle = alpha(edge, 0.35);
  ctx.lineWidth = Math.max(0.4, w * 0.004);
  ctx.stroke();
  if (def.kind === 'monster' || def.kind === 'ascendant') {
    const starR = Math.min(bandH * 0.3, w * 0.022);
    const count = def.level ?? 0;
    const gap = Math.min(w * 0.045, (plateW * 0.7) / Math.max(1, count));
    const startX = plateX + plateW * 0.06 + starR;
    ctx.fillStyle = '#f0b040';
    for (let i = 0; i < count; i += 1) {
      star(ctx, startX + i * gap, bandY + bandH * 0.52, starR, i % 2 ? '#f0b040' : '#ffd878');
    }
    ctx.font = `${Math.max(4, w * 0.052)}px ${FONT.body}`;
    ctx.fillStyle = alpha('#e8d8b0', 0.9);
    ctx.textAlign = 'right';
    ctx.fillText(def.sigil ?? '', plateX + plateW * 0.95, bandY + bandH * 0.62);
  } else {
    const label = def.kind === 'trap' ? `TRAP · ${(def.trapType ?? 'normal').toUpperCase()}` : `SPELL · ${(def.spellType ?? 'normal').toUpperCase()}`;
    ctx.font = `600 ${Math.max(4, w * 0.055)}px ${FONT.body}`;
    ctx.fillStyle = def.kind === 'trap' ? '#f0b0d8' : '#a8e8d0';
    ctx.textAlign = 'left';
    ctx.fillText(label, plateX + plateW * 0.06, bandY + bandH * 0.62);
  }

  // ---- text box (full cards) or a faint sigil watermark (compact cards)
  const textY = bandY + bandH + h * 0.008;
  const statH = compact ? h * 0.15 : h * 0.095;
  const textH = Math.max(h * 0.08, y + h - h * 0.018 - statH - textY);
  roundRect(ctx, plateX, textY, plateW, textH, w * 0.012);
  ctx.fillStyle = vgrad(ctx, plateX, textY, plateW, textH, [[0, alpha('#1a140e', 0.78)], [1, alpha('#0a0806', 0.9)]]);
  ctx.fill();
  ctx.strokeStyle = alpha(edge, 0.3);
  ctx.lineWidth = Math.max(0.4, w * 0.004);
  ctx.stroke();
  if (!compact) {
    ctx.font = `${Math.max(4, w * 0.048)}px ${FONT.card}`;
    ctx.fillStyle = alpha('#e8dcc0', 0.95);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const lines = wrap(ctx, def.text, plateW * 0.9, Math.floor((textH - h * 0.02) / (w * 0.06)));
    lines.forEach((line, i) => {
      ctx.fillText(line, plateX + plateW * 0.05, textY + h * 0.014 + i * w * 0.062);
    });
  } else if (sigil) {
    // At zone size the effect text is unreadable anyway; a big, faint sigil keeps the
    // lower half of the card alive instead of leaving an empty black box.
    ctx.save();
    ctx.globalAlpha = 0.14;
    sigilGlyph(ctx, def.sigil, plateX + plateW / 2, textY + textH * 0.55, Math.min(textH * 0.3, plateW * 0.26), sigil.color);
    ctx.restore();
  }

  // ---- ATK / DEF, each in its own tinted pill with a gap between them, so the two
  // values can never touch or stack, at any card size.
  const statY = textY + textH + h * 0.004;
  const statBot = y + h - h * 0.018;
  const stats = opts.stats
    ?? (def.kind === 'monster' || def.kind === 'ascendant' ? { atk: def.atk, def: def.def, position: null } : null);
  if (stats) {
    const statBoxH = statBot - statY;
    const gap = Math.max(2.5, plateW * 0.028);
    const halfW = (plateW - gap) / 2;
    statBlock(ctx, plateX, statY, halfW, statBoxH, 'ATK', String(stats.atk), '#ffc45c', '#ff7a2c', stats.position === 'attack', compact);
    statBlock(ctx, plateX + halfW + gap, statY, halfW, statBoxH, 'DEF', String(stats.def), '#8ae0f4', '#2a86c8', stats.position === 'defense', compact);
    // A small diamond in the gap ties the two pills together as one footer.
    const midX = plateX + halfW + gap / 2;
    const dy = statY + statBoxH / 2;
    const dr = Math.max(1.2, Math.min(statBoxH * 0.16, w * 0.018));
    ctx.fillStyle = alpha(edge, 0.9);
    ctx.beginPath();
    ctx.moveTo(midX, dy - dr);
    ctx.lineTo(midX + dr * 0.7, dy);
    ctx.lineTo(midX, dy + dr);
    ctx.lineTo(midX - dr * 0.7, dy);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = `600 ${Math.max(4, w * 0.05)}px ${FONT.body}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = alpha(edge, 0.85);
    ctx.fillText('EMBERVEIL · EV-DUEL', x + w * 0.94, statY + (statBot - statY) / 2);
  }

  // ---- rarity foil
  if (foilStrength > 0) foil(ctx, x, y, w, h, t, foilStrength);

  // ---- hover/selection glow
  if (opts.selected || opts.glowColour) {
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, w * 0.06);
    ctx.strokeStyle = opts.glowColour ?? '#ffe8a8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** A smaller "card chip" for logs and lists: art strip, name and one number. */
export function drawCardChip(ctx, id, x, y, w, h, t = 0) {
  const def = cardDef(id);
  const sigil = def.sigil ? SIGILS[def.sigil] : null;
  const colour = sigil ? sigil.color : def.kind === 'trap' ? '#d06aa8' : '#6ad0b0';
  ctx.save();
  roundRect(ctx, x, y, w, h, h * 0.2);
  ctx.fillStyle = vgrad(ctx, x, y, w, h, [[0, alpha(colour, 0.24)], [1, alpha('#07060d', 0.92)]]);
  ctx.fill();
  ctx.strokeStyle = alpha(colour, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `600 ${Math.max(5, h * 0.34)}px ${FONT.card}`;
  ctx.fillStyle = '#f0e4c8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let name = def.name;
  while (ctx.measureText(name).width > w * 0.9 && name.length > 4) name = name.slice(0, -2);
  ctx.fillText(name, x + w * 0.05, y + h * 0.5);
  void t;
  ctx.restore();
}
