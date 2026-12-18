// The card gallery: every card in the game at once, filterable by kind, with the hovered
// card shown large beside the grid. It is the proof that no two cards share a picture.

import { CARDS } from '../cards.js';
import { FONT, VIEW } from '../config.js';
import { drawArenaHall } from '../art/arena.js';
import { alpha, glow } from '../art/draw.js';
import { drawCard } from '../art/render-card.js';
import { button, inRect, text } from '../ui.js';
import { sfx } from '../audio.js';

const FILTERS = [
  { key: 'all', label: 'ALL' },
  { key: 'monster', label: 'MONSTERS' },
  { key: 'spell', label: 'SPELLS' },
  { key: 'trap', label: 'TRAPS' },
  { key: 'ascendant', label: 'ASCENDANTS' },
];

export class GalleryScreen {
  constructor(app) {
    this.app = app;
    this.t = 0;
    this.filter = 'all';
    this.hover = null;
    this.pinned = null;
    this.hoverKey = null;
    this.hits = [];
    this.backRect = { x: VIEW.width / 2 - 80, y: 668, w: 160, h: 36 };
    this.filterRects = FILTERS.map((f, i) => ({ key: f.key, x: 24 + i * 118, y: 58, w: 108, h: 26 }));
  }

  cards() {
    const all = Object.values(CARDS);
    if (this.filter === 'all') return all;
    return all.filter((card) => card.kind === this.filter);
  }

  onMove(x, y) {
    this.hover = null;
    for (const hit of this.hits) {
      if (inRect(x, y, hit.rect)) {
        this.hover = hit.id;
        if (this.hoverKey !== hit.id) sfx.hover();
        this.hoverKey = hit.id;
      }
    }
    this.app.canvas.style.cursor = this.hover || inRect(x, y, this.backRect) || this.filterRects.some((r) => inRect(x, y, r)) ? 'pointer' : 'default';
  }

  onClick(x, y) {
    if (inRect(x, y, this.backRect)) {
      sfx.click();
      this.app.pop();
      return;
    }
    for (const rect of this.filterRects) {
      if (inRect(x, y, rect)) {
        sfx.click();
        this.filter = rect.key;
        this.pinned = null;
        return;
      }
    }
    for (const hit of this.hits) {
      if (inRect(x, y, hit.rect)) {
        sfx.click();
        this.pinned = this.pinned === hit.id ? null : hit.id;
      }
    }
  }

  onKey(key) {
    if (key === 'Escape' || key === 'Enter') this.app.pop();
  }

  update(dt) {
    this.t += dt;
  }

  draw(ctx, time) {
    const { width: w, height: h } = VIEW;
    drawArenaHall(ctx, w, h, time, { mood: 'calm' });
    ctx.fillStyle = alpha('#020106', 0.58);
    ctx.fillRect(0, 0, w, h);

    glow(ctx, w / 2, 40, 200, '#e8b95c', 0.25);
    text(ctx, 'THE CARD GALLERY', w / 2, 42, {
      font: `700 26px ${FONT.display}`, fill: '#ffe8b0', align: 'center', letterSpacing: 6,
    });
    const count = this.cards().length;
    text(ctx, `${count} of ${Object.keys(CARDS).length} cards · every illustration is drawn by code, no two alike`, w / 2, 552 - 490, {
      font: `italic 11px ${FONT.card}`, fill: alpha('#c8b8d8', 0.75), align: 'center',
    });

    // Filters.
    for (const rect of this.filterRects) {
      const active = this.filter === rect.key;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 13);
      ctx.fillStyle = active ? alpha('#e8b95c', 0.22) : alpha('#0c0818', 0.7);
      ctx.fill();
      ctx.strokeStyle = active ? '#e8b95c' : alpha('#5a4a6a', 0.6);
      ctx.lineWidth = active ? 1.4 : 1;
      ctx.stroke();
      text(ctx, FILTERS.find((f) => f.key === rect.key).label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
        font: `600 9px ${FONT.body}`, fill: active ? '#ffe8b0' : alpha('#c8b8d8', 0.7), align: 'center', baseline: 'middle', letterSpacing: 1.2,
      });
    }

    // The grid: ten columns, four rows, all cards on one page.
    const cw = 92;
    const ch = 129;
    const gap = 6;
    const startX = (w - (10 * cw + 9 * gap)) / 2;
    const startY = 98;
    this.hits = [];
    const list = this.cards();
    list.forEach((card, i) => {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const x = startX + col * (cw + gap);
      const y = startY + row * (ch + gap);
      const hovered = this.hover === card.id || this.pinned === card.id;
      drawCard(ctx, card.id, x, y, cw, ch, { t: time + i * 0.7, selected: hovered, glowColour: hovered ? '#ffe8b0' : null });
      this.hits.push({ id: card.id, rect: { x, y, w: cw, h: ch } });
    });

    // The large preview of the hovered or pinned card.
    const previewId = this.pinned ?? this.hover;
    if (previewId) {
      const pw = 250;
      const ph = 350;
      const px = w - pw - 40;
      const py = 150;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(px - 12, py - 12, pw + 24, ph + 24, 10);
      ctx.fillStyle = alpha('#05030a', 0.9);
      ctx.fill();
      ctx.strokeStyle = alpha('#e8b95c', 0.5);
      ctx.stroke();
      ctx.restore();
      drawCard(ctx, previewId, px, py, pw, ph, { t: time });
      const card = CARDS[previewId];
      text(ctx, `${card.kind.toUpperCase()}${card.rarity ? ` · ${card.rarity.toUpperCase()}` : ''}`, px + pw / 2, py + ph + 34, {
        font: `600 10px ${FONT.body}`, fill: alpha('#e8c890', 0.9), align: 'center', letterSpacing: 2,
      });
    } else {
      text(ctx, 'HOVER OR CLICK A CARD', w - 170, 330, {
        font: `600 11px ${FONT.body}`, fill: alpha('#8a7a9a', 0.7), align: 'center', letterSpacing: 2,
      });
      text(ctx, 'TO SEE IT FULL SIZE', w - 170, 348, {
        font: `600 11px ${FONT.body}`, fill: alpha('#8a7a9a', 0.7), align: 'center', letterSpacing: 2,
      });
    }

    button(ctx, this.backRect, 'BACK', { hover: inRect(this.app.mouse?.x ?? -1, this.app.mouse?.y ?? -1, this.backRect), tone: 'quiet', small: true });
    void h;
  }
}
