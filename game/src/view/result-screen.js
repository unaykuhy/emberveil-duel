// The end of a duel: VICTORY or DEFEAT in large letters, the two duelists in the matching
// poses, the duel's numbers, and the way back to the table. A win lands with a flourish of
// rays and sparks; a loss dims the hall and lets the embers fall.

import { FONT, VIEW } from '../config.js';
import { drawArenaHall } from '../art/arena.js';
import { drawDuelist, DUELISTS } from '../art/characters.js';
import { alpha, glow, hash01, sparkle } from '../art/draw.js';
import { button, inRect, motes, text } from '../ui.js';
import { sfx } from '../audio.js';

export class ResultScreen {
  constructor(app, { win, difficulty, turns = 0, damageDealt = 0, damageTaken = 0, lp = 0, reason = '', record = null }) {
    this.app = app;
    this.win = win;
    this.difficulty = difficulty;
    this.turns = turns;
    this.damageDealt = damageDealt;
    this.damageTaken = damageTaken;
    this.lp = lp;
    this.reason = reason;
    this.record = record;
    this.t = 0;
    this.hover = null;
    this.buttons = [];
  }

  enter() {
    if (this.win) sfx.win();
    else sfx.lose();
  }

  onMove(x, y) {
    const hit = this.buttons.find((b) => inRect(x, y, b.rect));
    if (hit && this.hover !== hit.id) sfx.hover();
    this.hover = hit ? hit.id : null;
    this.app.canvas.style.cursor = hit ? 'pointer' : 'default';
  }

  onClick(x, y) {
    const hit = this.buttons.find((b) => inRect(x, y, b.rect));
    if (!hit) return;
    sfx.click();
    if (hit.id === 'again') this.app.replace(this.app.makeDuel({ difficulty: this.difficulty }));
    else this.app.replace(this.app.makeTitle());
  }

  onKey(key) {
    if (key === 'Enter' || key === ' ') this.app.replace(this.app.makeDuel({ difficulty: this.difficulty }));
    if (key === 'Escape') this.app.replace(this.app.makeTitle());
  }

  update(dt) {
    this.t += dt;
  }

  draw(ctx, time) {
    const { width: w, height: h } = VIEW;
    drawArenaHall(ctx, w, h, time, { mood: this.win ? 'win' : 'lose' });
    if (this.win) {
      // Radiant rays from behind the winner.
      ctx.save();
      ctx.translate(360, 330);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2 + time * 0.08;
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * 500, Math.sin(a) * 500);
        g.addColorStop(0, alpha('#ffe8b0', 0.2));
        g.addColorStop(1, alpha('#ffe8b0', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.05) * 500, Math.sin(a - 0.05) * 500);
        ctx.lineTo(Math.cos(a + 0.05) * 500, Math.sin(a + 0.05) * 500);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      for (let i = 0; i < 18; i += 1) {
        const seed = hash01(i * 7);
        const x = seed * w;
        const y = (hash01(i * 13) * h + time * (12 + seed * 20)) % h;
        sparkle(ctx, x, y, 2 + seed * 4, i % 2 ? '#ffe8b0' : '#d0a8f0', 0.3 + 0.5 * Math.abs(Math.sin(time + i)));
      }
    } else {
      // Dim the hall and let ash fall.
      ctx.fillStyle = alpha('#020106', 0.45);
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i += 1) {
        const seed = hash01(i * 5);
        const x = seed * w + Math.sin(time * 0.4 + i) * 10;
        const y = (hash01(i * 9) * h + time * (8 + seed * 14)) % h;
        ctx.globalAlpha = 0.2 + seed * 0.25;
        ctx.fillStyle = '#8a7a9a';
        ctx.beginPath();
        ctx.arc(x, y, 1 + seed, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // The duellists: the player's on the left in the deciding pose, the rival on the right.
    drawDuelist(ctx, 'kaelen', -30, 150, 360, 600, { pose: this.win ? 'win' : 'lose', t: time });
    drawDuelist(ctx, 'mirelle', w - 300, 170, 330, 560, { pose: this.win ? 'lose' : 'win', t: time + 0.8 });

    // ---- the verdict
    const cx = w / 2 + 10;
    glow(ctx, cx, 200, 260, this.win ? '#e8b95c' : '#6a4a8a', 0.3);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 84px ${FONT.display}`;
    ctx.shadowColor = this.win ? 'rgba(255, 200, 100, 0.7)' : 'rgba(140, 90, 180, 0.7)';
    ctx.shadowBlur = 30;
    ctx.fillStyle = this.win ? '#ffe8b0' : '#c8a8e8';
    ctx.fillText(this.win ? 'VICTORY' : 'DEFEAT', cx, 190);
    ctx.shadowBlur = 0;
    ctx.font = `600 15px ${FONT.body}`;
    ctx.fillStyle = alpha('#e8dcc0', 0.85);
    ctx.letterSpacing = '4px';
    ctx.fillText(this.win ? 'THE HOLLOW CROWN INCLINES TOWARD YOU' : 'THE VEIL CLOSES OVER THE TABLE', cx, 246);
    ctx.letterSpacing = '0px';
    ctx.restore();

    // ---- the numbers
    const stats = [
      ['TURNS', String(this.turns)],
      ['DAMAGE DEALT', String(this.damageDealt)],
      ['DAMAGE TAKEN', String(this.damageTaken)],
      ['LIFE LEFT', String(Math.max(0, this.lp))],
    ];
    const panelW = 420;
    const panelX = cx - panelW / 2;
    const panelY = 280;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, 108, 8);
    ctx.fillStyle = alpha('#07050e', 0.72);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    stats.forEach(([label, value], i) => {
      const sx = panelX + 20 + (i % 2) * (panelW / 2 - 10);
      const sy = panelY + 26 + Math.floor(i / 2) * 52;
      text(ctx, label, sx, sy, { font: `600 9px ${FONT.body}`, fill: alpha('#a898c0', 0.8), letterSpacing: 2 });
      text(ctx, value, sx, sy + 22, { font: `700 24px ${FONT.display}`, fill: i < 2 ? '#ffe8b0' : '#c8b8d8' });
    });
    ctx.restore();
    if (this.reason) {
      text(ctx, this.reason === 'deck-out' ? 'Your opponent could not draw.' : this.win ? 'Your opponent\'s Life Points reached zero.' : 'Your Life Points reached zero.', cx, 410, {
        font: `italic 12px ${FONT.card}`, fill: alpha('#c8b8d8', 0.7), align: 'center',
      });
    }
    if (this.record) {
      const r = this.record;
      text(ctx, `Record: ${r.wins}W · ${r.losses}L · best streak ${r.bestStreak}`, cx, 436, {
        font: `11px ${FONT.body}`, fill: alpha('#a898c0', 0.8), align: 'center', letterSpacing: 1.5,
      });
    }

    // ---- the duelists' lines
    const kaelen = DUELISTS.kaelen;
    const mirelle = DUELISTS.mirelle;
    text(ctx, kaelen.name.toUpperCase(), 26, 690, { font: `700 16px ${FONT.display}`, fill: kaelen.accent, letterSpacing: 2 });
    text(ctx, `“${this.win ? 'Every ember remembers the sun.' : 'The sun sets. I will rise.'}”`, 26, 706, { font: `italic 11px ${FONT.card}`, fill: alpha('#e8dcc0', 0.7) });
    text(ctx, mirelle.name.toUpperCase(), w - 26, 690, { font: `700 16px ${FONT.display}`, fill: mirelle.accent, align: 'right', letterSpacing: 2 });
    text(ctx, `“${this.win ? 'A page turned. Nothing more.' : 'The veil keeps every page you burn.'}”`, w - 26, 706, { font: `italic 11px ${FONT.card}`, fill: alpha('#e8dcc0', 0.7), align: 'right' });

    // ---- buttons
    this.buttons = [];
    const againRect = { x: cx - 150, y: 470, w: 140, h: 42 };
    const titleRect = { x: cx + 10, y: 470, w: 140, h: 42 };
    button(ctx, againRect, 'DUEL AGAIN', { hover: this.hover === 'again', tone: this.win ? 'gold' : 'ember', small: true });
    button(ctx, titleRect, 'TITLE', { hover: this.hover === 'title', tone: 'quiet', small: true });
    this.buttons.push({ id: 'again', rect: againRect });
    this.buttons.push({ id: 'title', rect: titleRect });

    motes(ctx, w, h, time, 24, this.win ? '#ffe8b0' : '#8a7a9a', 0.3);
  }
}
