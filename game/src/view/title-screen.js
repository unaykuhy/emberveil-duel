// The title screen: the game's name over a sealed rune circle, both duelists flanking it,
// and the menu. It is also the game's mood board: the hall, the ember and tide lights, the
// two faces a duel puts against each other.

import { FONT, PALETTE, VIEW } from '../config.js';
import { drawArenaHall } from '../art/arena.js';
import { drawDuelist, DUELISTS } from '../art/characters.js';
import { alpha, glow, runeRing, sparkle, vgrad } from '../art/draw.js';
import { button, inRect, motes, text } from '../ui.js';
import { loadRecord } from './record.js';
import { sfx } from '../audio.js';

const DIFFICULTIES = [
  { key: 'easy', label: 'Apprentice', note: 'A careless duelist' },
  { key: 'normal', label: 'Duelist', note: 'A fair fight' },
  { key: 'master', label: 'Veilmaster', note: 'No mercy' },
];

export class TitleScreen {
  constructor(app) {
    this.app = app;
    this.t = 0;
    this.difficulty = 'normal';
    this.record = loadRecord();
    this.hover = null;
    this.buttons = [];
  }

  enter() {
    this.record = loadRecord();
  }

  onMove(x, y) {
    const hit = this.buttons.find((b) => inRect(x, y, b.rect));
    const key = hit ? hit.id : null;
    if (key !== this.hover && key) sfx.hover();
    this.hover = key;
    this.app.canvas.style.cursor = hit ? 'pointer' : 'default';
  }

  onClick(x, y) {
    const hit = this.buttons.find((b) => inRect(x, y, b.rect));
    if (!hit) return;
    sfx.click();
    hit.action();
  }

  onKey(key) {
    if (key === 'Enter' || key === ' ') this.startDuel();
    if (key === 'g' || key === 'G') this.app.open('gallery');
  }

  startDuel() {
    this.app.open('duel', { difficulty: this.difficulty });
  }

  update(dt) {
    this.t += dt;
  }

  draw(ctx, time) {
    const { width: w, height: h } = VIEW;
    drawArenaHall(ctx, w, h, time);
    // A soft spot behind the title.
    glow(ctx, w / 2, 190, 340, '#a45bd6', 0.16);
    glow(ctx, w / 2, 190, 180, '#e8b95c', 0.12);

    // ---- the two duelists, large, facing each other
    drawDuelist(ctx, 'kaelen', 2, 168, 340, 560, { pose: 'idle', t: time });
    drawDuelist(ctx, 'mirelle', w - 342, 168, 340, 560, { pose: 'idle', t: time + 1.1 });

    // ---- the sealed circle behind the logo
    ctx.save();
    ctx.translate(w / 2, 205);
    ctx.scale(1, 0.42);
    runeRing(ctx, 0, 0, 300, '#e8b95c', { count: 54, a: 0.22, rot: time * 0.04, width: 1.4 });
    runeRing(ctx, 0, 0, 250, '#a45bd6', { count: 40, a: 0.18, rot: -time * 0.05 });
    ctx.restore();

    // ---- the title
    const titleGrad = ctx.createLinearGradient(w / 2 - 260, 0, w / 2 + 260, 0);
    titleGrad.addColorStop(0, '#c8904a');
    titleGrad.addColorStop(0.3, '#ffe8b0');
    titleGrad.addColorStop(0.55, '#fff6e0');
    titleGrad.addColorStop(0.8, '#e0b060');
    titleGrad.addColorStop(1, '#a06a28');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 58px ${FONT.display}`;
    ctx.shadowColor = 'rgba(255, 180, 80, 0.55)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = titleGrad;
    ctx.fillText('EMBERVEIL', w / 2, 132);
    ctx.font = `700 92px ${FONT.display}`;
    ctx.fillText('DUEL', w / 2, 210);
    ctx.shadowBlur = 0;
    // Hairline rules with diamonds.
    ctx.strokeStyle = alpha('#e8b95c', 0.7);
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + side * 150, 254);
      ctx.lineTo(w / 2 + side * 290, 254);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8b95c';
    for (const side of [-1, 1]) {
      const dx = w / 2 + side * 140;
      ctx.beginPath();
      ctx.moveTo(dx, 248);
      ctx.lineTo(dx + 6, 254);
      ctx.lineTo(dx, 260);
      ctx.lineTo(dx - 6, 254);
      ctx.closePath();
      ctx.fill();
    }
    text(ctx, 'CLASH FOR THE HOLLOW CROWN', w / 2, 276, {
      font: `600 15px ${FONT.body}`, fill: alpha('#d8c8a8', 0.85), align: 'center', letterSpacing: 5,
    });
    ctx.restore();

    // ---- the two duelists' name plates, above their heads so they never cover a face
    for (const [key, x, align] of [['kaelen', 26, 'left'], ['mirelle', w - 26, 'right']]) {
      const d = DUELISTS[key];
      const plate = { x: align === 'left' ? x - 12 : x - 176, y: 96, w: 188, h: 52 };
      ctx.save();
      ctx.fillStyle = vgrad(ctx, plate.x, plate.y, plate.w, plate.h, [[0, alpha('#0a0618', 0.72)], [1, alpha('#0a0618', 0)]]);
      ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
      ctx.strokeStyle = alpha(d.accent, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(align === 'left' ? plate.x + 12 : plate.x + plate.w - 12, plate.y + plate.h - 10);
      ctx.lineTo(align === 'left' ? plate.x + plate.w - 26 : plate.x + 26, plate.y + plate.h - 10);
      ctx.stroke();
      ctx.restore();
      text(ctx, d.name.toUpperCase(), x, 118, { font: `700 24px ${FONT.display}`, fill: d.accent, align, letterSpacing: 3 });
      text(ctx, d.epithet, x, 138, { font: `italic 12px ${FONT.card}`, fill: alpha('#e8dcc0', 0.8), align });
    }

    // ---- the VS seal
    const vsY = 372;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    glow(ctx, w / 2, vsY, 40 + pulse * 8, '#a45bd6', 0.35);
    ctx.save();
    ctx.translate(w / 2, vsY);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#0c0818';
    ctx.strokeStyle = '#e8b95c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-21, -21, 42, 42, 6);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-Math.PI / 4);
    ctx.font = `700 20px ${FONT.display}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe8b0';
    ctx.fillText('VS', 0, 1);
    ctx.restore();
    sparkle(ctx, w / 2 - 34, vsY - 26, 5, '#ffe8b0', 0.4 + pulse * 0.4);
    sparkle(ctx, w / 2 + 30, vsY + 24, 4, '#d0a8f0', 0.6 - pulse * 0.3);

    // ---- menu
    this.buttons = [];
    const menuY = 424;
    const duelRect = { x: w / 2 - 130, y: menuY, w: 260, h: 48 };
    button(ctx, duelRect, 'BEGIN THE DUEL', { hover: this.hover === 'duel', tone: 'gold' });
    this.buttons.push({ id: 'duel', rect: duelRect, action: () => this.startDuel() });

    const smallW = 124;
    const howRect = { x: w / 2 - 130, y: menuY + 58, w: smallW, h: 38 };
    const galRect = { x: w / 2 + 6, y: menuY + 58, w: smallW, h: 38 };
    button(ctx, howRect, 'HOW TO PLAY', { hover: this.hover === 'how', tone: 'quiet', small: true });
    button(ctx, galRect, 'CARD GALLERY', { hover: this.hover === 'gallery', tone: 'quiet', small: true });
    this.buttons.push({ id: 'how', rect: howRect, action: () => this.app.open('howto') });
    this.buttons.push({ id: 'gallery', rect: galRect, action: () => this.app.open('gallery') });

    // ---- difficulty pills
    const pillY = menuY + 108;
    const pillW = 128;
    const pillGap = 10;
    const startX = w / 2 - (pillW * 3 + pillGap * 2) / 2;
    DIFFICULTIES.forEach((d, i) => {
      const rect = { x: startX + i * (pillW + pillGap), y: pillY, w: pillW, h: 30 };
      const active = this.difficulty === d.key;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 15);
      ctx.fillStyle = active ? alpha('#e8b95c', 0.22) : alpha('#0c0818', 0.8);
      ctx.fill();
      ctx.strokeStyle = active ? '#e8b95c' : alpha('#5a4a6a', this.hover === `diff-${d.key}` ? 0.9 : 0.5);
      ctx.lineWidth = active ? 1.5 : 1;
      ctx.stroke();
      text(ctx, d.label.toUpperCase(), rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
        font: `600 11px ${FONT.body}`, fill: active ? '#ffe8b0' : alpha('#c8b8d8', 0.7), align: 'center', baseline: 'middle', letterSpacing: 1.4,
      });
      ctx.restore();
      this.buttons.push({
        id: `diff-${d.key}`,
        rect,
        action: () => {
          this.difficulty = d.key;
        },
      });
    });
    const chosen = DIFFICULTIES.find((d) => d.key === this.difficulty);
    text(ctx, chosen.note, w / 2, pillY + 44, { font: `italic 11px ${FONT.card}`, fill: alpha('#b8a8c8', 0.7), align: 'center' });

    // ---- record
    const r = this.record;
    const recordLine = r.duels === 0
      ? 'No duels fought yet. The Hollow Crown waits.'
      : `${r.wins}W · ${r.losses}L   ·   best streak ${r.bestStreak}   ·   ${r.duels} duels`;
    text(ctx, recordLine, w / 2, 664, { font: `12px ${FONT.body}`, fill: alpha('#c8b8d8', 0.7), align: 'center', letterSpacing: 1 });

    motes(ctx, w, h, time, 34, '#ffe8b0', 0.35);
    text(ctx, 'KEYBOARD + MOUSE   ·   M MUTES SOUND', w / 2, 700, {
      font: `10px ${FONT.body}`, fill: alpha('#6a5a80', 0.8), align: 'center', letterSpacing: 2,
    });
    void PALETTE;
  }
}
