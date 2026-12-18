// Shared drawing primitives for Emberveil Duel's code-drawn art: paths, gradients,
// deterministic noise and the small shape vocabulary (flame, wave, wing, eye, rune ring)
// every card painter and character portrait builds from. Pure canvas, no state.

/** A deterministic pseudo-random value in [0,1) for an integer seed. */
export function hash01(n) {
  let t = (n + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** A polygon path from a list of [x, y] points. */
export function poly(ctx, points, { fill = null, stroke = null, width = 1, close = true } = {}) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (close) ctx.closePath();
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

/** A smooth closed curve through points (Catmull-Rom converted to Beziers). */
export function smoothPath(ctx, points, tension = 1) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1[0] + ((p2[0] - p0[0]) / 6) * tension;
    const c1y = p1[1] + ((p2[1] - p0[1]) / 6) * tension;
    const c2x = p2[0] - ((p3[0] - p1[0]) / 6) * tension;
    const c2y = p2[1] - ((p3[1] - p1[1]) / 6) * tension;
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, p2[0], p2[1]);
  }
}

/** A vertical linear gradient. */
export function vgrad(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}

/** A horizontal linear gradient. */
export function hgrad(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x + w, y);
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}

/** A radial gradient (stops from centre outward). */
export function rgrad(ctx, cx, cy, r, stops, inner = 0) {
  const g = ctx.createRadialGradient(cx, cy, inner, cx, cy, Math.max(0.001, r));
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}

/** #rrggbb with an alpha, as rgba(). */
export function alpha(hex, a) {
  const v = hex.replace('#', '');
  const full = v.length === 3 ? v.split('').map((c) => c + c).join('') : v;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Mix two hex colours, t=0 → a, t=1 → b. */
export function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

/** A soft additive glow. */
export function glow(ctx, cx, cy, r, colour, a = 0.7) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgrad(ctx, cx, cy, r, [
    [0, alpha(colour, a)],
    [0.4, alpha(colour, a * 0.36)],
    [1, alpha(colour, 0)],
  ]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A flame silhouette whose tongue licks upward from (cx, cy); `s` is its height. */
export function flame(ctx, cx, cy, s, colour, inner = null) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.bezierCurveTo(cx + s * 0.34, cy - s * 0.55, cx + s * 0.4, cy - s * 0.1, cx + s * 0.2, cy + s * 0.12);
  ctx.bezierCurveTo(cx + s * 0.1, cy + s * 0.25, cx - s * 0.1, cy + s * 0.25, cx - s * 0.2, cy + s * 0.12);
  ctx.bezierCurveTo(cx - s * 0.4, cy - s * 0.1, cx - s * 0.34, cy - s * 0.55, cx, cy - s);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  if (inner) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.62);
    ctx.bezierCurveTo(cx + s * 0.2, cy - s * 0.3, cx + s * 0.22, cy - s * 0.02, cx + s * 0.1, cy + s * 0.1);
    ctx.bezierCurveTo(cx - s * 0.04, cy + s * 0.18, cx - s * 0.18, cy + s * 0.02, cx - s * 0.12, cy - s * 0.16);
    ctx.bezierCurveTo(cx - s * 0.08, cy - s * 0.32, cx - s * 0.06, cy - s * 0.44, cx, cy - s * 0.62);
    ctx.closePath();
    ctx.fillStyle = inner;
    ctx.fill();
  }
}

/** One wave crest: a curling line with a filled body. */
export function wave(ctx, x, y, w, h, colour, a = 1) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.7);
  ctx.bezierCurveTo(x + w * 0.2, y + h * 0.05, x + w * 0.5, y - h * 0.12, x + w * 0.62, y + h * 0.34);
  ctx.bezierCurveTo(x + w * 0.68, y + h * 0.6, x + w * 0.55, y + h * 0.72, x + w * 0.46, y + h * 0.55);
  ctx.bezierCurveTo(x + w * 0.4, y + h * 0.42, x + w * 0.5, y + h * 0.3, x + w * 0.6, y + h * 0.42);
  ctx.bezierCurveTo(x + w * 0.45, y + h * 0.75, x + w * 0.25, y + h * 0.95, x, y + h * 0.7);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

/** A feathered wing rising to the right from (x, y). */
export function wing(ctx, x, y, s, colour, edge = null) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + s * 0.2, y - s * 0.75, x + s * 0.9, y - s * 0.95, x + s * 1.25, y - s * 0.5);
  ctx.bezierCurveTo(x + s * 0.95, y - s * 0.42, x + s * 0.8, y - s * 0.2, x + s * 0.72, y);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 0.2, x + s * 0.4, y - s * 0.16, x + s * 0.3, y + s * 0.05);
  ctx.bezierCurveTo(x + s * 0.2, y - s * 0.05, x + s * 0.1, y + s * 0.05, x, y);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(0.6, s * 0.012);
    ctx.stroke();
  }
}

/** An almond eye with iris and highlight at (cx, cy), `w` wide. */
export function eye(ctx, cx, cy, w, irisColour, { closed = false, pupil = true } = {}) {
  const h = w * 0.52;
  if (closed) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy);
    ctx.quadraticCurveTo(cx, cy + h * 0.5, cx + w / 2, cy);
    ctx.strokeStyle = '#2a1b22';
    ctx.lineWidth = Math.max(1, w * 0.07);
    ctx.stroke();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.quadraticCurveTo(cx, cy - h, cx + w / 2, cy);
  ctx.quadraticCurveTo(cx, cy + h, cx - w / 2, cy);
  ctx.closePath();
  ctx.fillStyle = '#f7f0e6';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const iris = rgrad(ctx, cx, cy + h * 0.05, w * 0.34, [
    [0, mix(irisColour, '#ffffff', 0.4)],
    [0.55, irisColour],
    [1, mix(irisColour, '#000000', 0.55)],
  ]);
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy + h * 0.05, w * 0.26, 0, Math.PI * 2);
  ctx.fill();
  if (pupil) {
    ctx.fillStyle = '#120a10';
    ctx.beginPath();
    ctx.ellipse(cx, cy + h * 0.05, w * 0.09, w * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx - w * 0.09, cy - h * 0.12, w * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#2a1b22';
  ctx.lineWidth = Math.max(1, w * 0.055);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.quadraticCurveTo(cx, cy - h, cx + w / 2, cy);
  ctx.stroke();
}

/** A ring of runes: tick marks and short glyph strokes around a circle. */
export function runeRing(ctx, cx, cy, r, colour, { count = 18, a = 0.5, rot = 0, width = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  for (let i = 0; i < count; i += 1) {
    const angle = rot + (i / count) * Math.PI * 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    const seed = hash01(i * 31 + count);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.05);
    ctx.lineTo(0, r * 0.05);
    if (seed > 0.35) {
      ctx.moveTo(0, -r * 0.05);
      ctx.lineTo(r * 0.03, 0);
    }
    if (seed > 0.65) {
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.03, r * 0.04);
    }
    if (seed > 0.82) {
      ctx.arc(0, 0, r * 0.028, 0, Math.PI);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** A crystal shard standing at (x, y) with half-width w and height h. */
export function crystal(ctx, x, y, w, h, colour) {
  poly(ctx, [
    [x, y - h],
    [x + w, y - h * 0.55],
    [x + w * 0.7, y],
    [x - w * 0.7, y],
    [x - w, y - h * 0.55],
  ], { fill: vgrad(ctx, x - w, y - h, w * 2, h, [
    [0, mix(colour, '#ffffff', 0.5)],
    [0.5, colour],
    [1, mix(colour, '#000000', 0.5)],
  ]) });
  poly(ctx, [
    [x, y - h],
    [x + w * 0.16, y - h * 0.5],
    [x - w * 0.12, y - h * 0.16],
    [x - w * 0.3, y - h * 0.6],
  ], { fill: alpha('#ffffff', 0.28) });
}

/** A cluster of drifting motes inside a rectangle, deterministic in `t`. */
export function motes(ctx, w, h, t, count, colour, { a = 0.6, speed = 1, size = 1.4 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i += 1) {
    const seed = hash01(i * 17 + 3);
    const seed2 = hash01(i * 41 + 9);
    const x = seed * w + Math.sin(t * 0.6 * speed + i) * w * 0.02;
    const y = h - (((t * (10 + seed2 * 22) * speed + seed * h * 3) % (h + 20)) - 10);
    const r = size * (0.5 + seed2);
    ctx.globalAlpha = a * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i * 1.7)));
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Darken the edges of a rectangle. */
export function vignette(ctx, w, h, strength = 0.6, tint = '#000000') {
  ctx.save();
  const g = rgrad(ctx, w / 2, h / 2, Math.max(w, h) * 0.72, [
    [0, alpha(tint, 0)],
    [0.7, alpha(tint, strength * 0.25)],
    [1, alpha(tint, strength)],
  ]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** A starfield of faint points. */
export function stars(ctx, w, h, count, t = 0, colour = '#f6f1e4') {
  for (let i = 0; i < count; i += 1) {
    const x = hash01(i * 13 + 1) * w;
    const y = hash01(i * 29 + 5) * h;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.8 + i));
    ctx.globalAlpha = 0.25 + tw * 0.5;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, 0.5 + hash01(i * 7) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** A four-point sparkle. */
export function sparkle(ctx, cx, cy, r, colour, a = 1) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.15, cy - r * 0.15, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.15, cy + r * 0.15, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.15, cy + r * 0.15, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.15, cy - r * 0.15, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Clip to a rounded rectangle, run `body`, restore. */
export function clipped(ctx, x, y, w, h, r, body) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.clip();
  body();
  ctx.restore();
}

/** A jagged mountain ridge line filled down to `base`. */
export function ridge(ctx, x, w, base, height, seed, colour, roughness = 5) {
  ctx.beginPath();
  ctx.moveTo(x, base);
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const px = x + (i / steps) * w;
    const n = hash01(seed * 97 + i * 13) - 0.5;
    const py = base - height * (0.35 + 0.4 * Math.abs(Math.sin(i * 0.7 + seed)) + n * 0.3 * (roughness / 5));
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, base);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

/** Manga speed lines: thin wedges racing outward from (cx, cy) to the frame edges. */
export function speedLines(ctx, w, h, t, { cx = w / 2, cy = h * 0.5, count = 42, colour = '#ffffff', a = 0.16, inner = 0.3, seed = 1 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = colour;
  const reach = Math.hypot(w, h) * 0.72;
  for (let i = 0; i < count; i += 1) {
    const ang = (i / count) * Math.PI * 2 + hash01(i * 7 + seed) * 0.09 + t * 0.02;
    const near = reach * (inner + hash01(i * 13 + seed) * 0.14);
    const wide = 0.004 + hash01(i * 5 + seed) * 0.012;
    ctx.globalAlpha = a * (0.35 + hash01(i * 3 + seed) * 0.65);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * near, cy + Math.sin(ang) * near);
    ctx.lineTo(cx + Math.cos(ang - wide) * reach, cy + Math.sin(ang - wide) * reach);
    ctx.lineTo(cx + Math.cos(ang + wide) * reach, cy + Math.sin(ang + wide) * reach);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A spiky impact starburst, like a manga hit flash, centred on (cx, cy). */
export function burst(ctx, cx, cy, r, colour, { points = 12, inner = 0.42, rot = 0, a = 1, seed = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const ang = rot + (i / (points * 2)) * Math.PI * 2;
    const rr = r * (i % 2 === 0 ? 1 : inner * (0.7 + hash01(i * 9 + seed) * 0.6));
    const px = cx + Math.cos(ang) * rr;
    const py = cy + Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Manga screentone: a dot lattice fading across a box. */
export function halftone(ctx, x, y, w, h, step, colour, a = 0.12, dir = 1) {
  ctx.save();
  ctx.fillStyle = colour;
  for (let gy = 0; gy < h; gy += step) {
    for (let gx = 0; gx < w; gx += step) {
      const fade = 1 - (dir > 0 ? gy / h : gx / w);
      ctx.globalAlpha = a * Math.max(0, fade);
      ctx.beginPath();
      ctx.arc(x + gx + (Math.floor(gy / step) % 2) * step * 0.5, y + gy, step * 0.18 * (0.4 + fade), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * The anime colour grade laid over every card illustration: a warm key light, a cool
 * shadow side, lifted saturation and a breath of speed lines. Composite-only, so it is
 * cheap enough to run on every card every frame.
 */
export function animeGrade(ctx, w, h, { strength = 1 } = {}) {
  ctx.save();
  // 1. Lift the shadows toward a violet dusk. Anime never lets a shadow go to black:
  //    it tints it. A screen pass over the darkest areas does that without flattening.
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.34 * strength;
  const lift = ctx.createLinearGradient(0, 0, w, h);
  lift.addColorStop(0, '#6a4a6a');
  lift.addColorStop(0.5, '#3a2a52');
  lift.addColorStop(1, '#161028');
  ctx.fillStyle = lift;
  ctx.fillRect(0, 0, w, h);
  // 2. Warm key from the upper left against a cool lower right: pushes colours apart
  //    the way a hand-painted anime cel does.
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.34 * strength;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#ffe2b0');
  g.addColorStop(0.55, '#b8a0d8');
  g.addColorStop(1, '#4a3a7a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 3. A soft additive bloom where the light lands.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.12 * strength;
  ctx.fillStyle = rgrad(ctx, w * 0.28, h * 0.18, Math.max(w, h) * 0.7, [
    [0, '#fff0c8'],
    [0.5, alpha('#ffd9a0', 0.35)],
    [1, alpha('#ffd9a0', 0)],
  ]);
  ctx.fillRect(0, 0, w, h);
  // 4. A whisper of manga speed lines keeps the frame energetic without muddying the subject.
  ctx.globalAlpha = 1;
  speedLines(ctx, w, h, 0, { count: 30, a: 0.06 * strength, inner: 0.42, seed: 7 });
  ctx.restore();
}

/** A bezier bolt of lightning from (x0,y0) to (x1,y1). */
export function bolt(ctx, x0, y0, x1, y1, colour, width = 2, seed = 1) {
  const points = [[x0, y0]];
  const steps = 6;
  for (let i = 1; i < steps; i += 1) {
    const f = i / steps;
    const jitter = (hash01(seed * 13 + i) - 0.5) * Math.abs(x1 - x0 + y1 - y0) * 0.16;
    points.push([x0 + (x1 - x0) * f + jitter, y0 + (y1 - y0) * f + jitter * 0.4]);
  }
  points.push([x1, y1]);
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = alpha('#ffffff', 0.7);
  ctx.lineWidth = width * 0.35;
  ctx.stroke();
}
