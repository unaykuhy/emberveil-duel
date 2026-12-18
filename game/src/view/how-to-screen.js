// How to Play: the whole rulebook on one page, in two columns of short sections, so a
// new duelist can read it before their first turn.

import { FONT, SIGILS, VIEW } from '../config.js';
import { drawArenaHall } from '../art/arena.js';
import { alpha, glow } from '../art/draw.js';
import { button, inRect, paragraph, text } from '../ui.js';
import { sfx } from '../audio.js';

const SECTIONS = [
  {
    title: 'THE GOAL',
    body: 'Each duelist starts with 6000 Life Points. Bring your opponent to 0, or make them run out of cards to draw, and the duel is yours.',
  },
  {
    title: 'THE TABLE',
    body: 'Five Monster Zones and five Spell/Trap Zones stand on each side, with a Deck, a Graveyard, a Banished pile and an Extra Deck holding your Ascendants.',
  },
  {
    title: 'THE TURN',
    body: 'Draw, Standby, Main, Battle, End. In Main you summon, set and activate; in Battle your monsters attack. The phase track at the top shows where you are, and End Phase ends your turn.',
  },
  {
    title: 'SUMMONING',
    body: 'Once a turn you may Normal Summon or Set one monster. Level 5–6 needs 1 Tribute, Level 7+ needs 2: select the monster, then the field, then the monsters you give up. A Set monster can be Flip Summoned later.',
  },
  {
    title: 'SPELLS & TRAPS',
    body: 'Spells act in your Main Phase. Traps (and Quick-Play Spells) are Set face down and wait one turn, then answer an attack or an activation in a chain. A counter trap may only answer a Spell or Trap.',
  },
  {
    title: 'BATTLE',
    body: 'Attack Position monsters may attack once. Attack vs Attack: the weaker is destroyed and the difference hits Life Points. Attack vs Defence: the attacker is hurt if it is weaker, and nothing is dealt if it wins (unless it pierces). With no enemy monsters, strike directly.',
  },
  {
    title: 'THE CHAIN',
    body: 'When a card is activated or an attack is declared, the other duelist may answer with a Set card. Responses stack and resolve last-in, first-out: the most recent card resolves first.',
  },
  {
    title: 'ASCENDANTS',
    body: 'Your Extra Deck holds Ascendants, Level 9 bosses. Tribute two monsters of the same Sigil to bring one down; each has a powerful arrival effect.',
  },
  {
    title: 'THE FIVE SIGILS',
    body: 'Ember, Tide, Verdant, Hollow and Lumen. Every card shows its Sigil as a gem and a colour; decks mix them and effects reward matching them.',
  },
  {
    title: 'CONTROLS',
    body: 'Click to select a card, a zone or a target. Right-click (or Esc) cancels. Space skips a prompt, Enter confirms, M mutes the sound. Hover any card for its full text.',
  },
];

export class HowToScreen {
  constructor(app) {
    this.app = app;
    this.t = 0;
    this.hover = null;
    this.backRect = { x: VIEW.width / 2 - 90, y: 662, w: 180, h: 40 };
  }

  onMove(x, y) {
    this.hover = inRect(x, y, this.backRect) ? 'back' : null;
    this.app.canvas.style.cursor = this.hover ? 'pointer' : 'default';
  }

  onClick(x, y) {
    if (inRect(x, y, this.backRect)) {
      sfx.click();
      this.app.pop();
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
    ctx.fillStyle = alpha('#020106', 0.55);
    ctx.fillRect(0, 0, w, h);

    // Header.
    glow(ctx, w / 2, 44, 220, '#e8b95c', 0.3);
    text(ctx, 'HOW TO PLAY', w / 2, 48, {
      font: `700 32px ${FONT.display}`, fill: '#ffe8b0', align: 'center', letterSpacing: 8,
    });
    text(ctx, 'A duel of Emberveil, in ten measures', w / 2, 70, {
      font: `italic 13px ${FONT.card}`, fill: alpha('#c8b8d8', 0.8), align: 'center',
    });

    // Two columns of panels.
    const colX = [36, 656];
    const colW = 588;
    const panelH = 96;
    const top = 92;
    SECTIONS.forEach((section, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = colX[col];
      const y = top + row * (panelH + 6);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, colW, panelH, 6);
      ctx.fillStyle = alpha('#0a0714', 0.72);
      ctx.fill();
      ctx.strokeStyle = alpha('#e8b95c', 0.22);
      ctx.lineWidth = 1;
      ctx.stroke();
      // Left accent bar.
      ctx.fillStyle = alpha('#e8b95c', 0.5);
      ctx.fillRect(x, y + 10, 2, panelH - 20);
      ctx.restore();
      text(ctx, section.title, x + 16, y + 22, {
        font: `700 13px ${FONT.display}`, fill: '#e8c890', letterSpacing: 2,
      });
      paragraph(ctx, section.body, x + 16, y + 32, colW - 32, 15, {
        font: `12px ${FONT.body}`, fill: alpha('#d8cce8', 0.85),
      });
    });

    // Sigil legend along the footer.
    const legendY = 626;
    let lx = w / 2 - 260;
    for (const key of Object.keys(SIGILS)) {
      const sigil = SIGILS[key];
      glow(ctx, lx + 8, legendY, 12, sigil.color, 0.4);
      ctx.fillStyle = sigil.color;
      ctx.beginPath();
      ctx.moveTo(lx + 8, legendY - 6);
      ctx.lineTo(lx + 14, legendY);
      ctx.lineTo(lx + 8, legendY + 6);
      ctx.lineTo(lx + 2, legendY);
      ctx.closePath();
      ctx.fill();
      text(ctx, sigil.name.toUpperCase(), lx + 20, legendY + 4, {
        font: `600 10px ${FONT.body}`, fill: alpha(sigil.color, 0.9), letterSpacing: 1.5,
      });
      lx += 108;
    }

    button(ctx, this.backRect, 'BACK', { hover: this.hover === 'back', tone: 'gold' });
    text(ctx, 'ESC RETURNS', w / 2, 712, { font: `9px ${FONT.body}`, fill: alpha('#6a5a80', 0.8), align: 'center', letterSpacing: 2 });
  }
}
