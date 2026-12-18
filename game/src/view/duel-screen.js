// The duel table: both fields, both hands, the two duelists, Life Points, the phase track,
// the duel log and every animation. It owns the interaction state machine (select a card,
// pick a zone, pick a target, answer a chain) and drives the opponent's policy turn by
// turn. Every board change goes through the rules engine; the screen only draws and asks.

import { ARENA, FONT, RULES, SIGILS, VIEW } from '../config.js';
import { Duel, HUMAN } from '../engine.js';
import { makeBot, performBotAction } from '../bot.js';
import { DIFFICULTIES, OPPONENT_DECK, PLAYER_DECK } from '../decks.js';
import { makeRng } from '../random.js';
import { cardDef } from '../cards.js';
import { drawArenaHall, drawPile, drawZonePlate } from '../art/arena.js';
import { drawCard, drawCardBack } from '../art/render-card.js';
import { drawDuelist, DUELISTS } from '../art/characters.js';
import { alpha, glow } from '../art/draw.js';
import { button, clamp01, ease, inRect, roundRect, text, withAlpha } from '../ui.js';
import { sfx } from '../audio.js';
import { recordDuel } from './record.js';

const PHASES = [['draw', 'DRAW'], ['standby', 'STANDBY'], ['main', 'MAIN'], ['battle', 'BATTLE'], ['end', 'END']];
const RARITY_HUE = { common: '#a898c0', rare: '#7fd0e8', epic: '#c890f0', legend: '#ffd878' };

export class DuelScreen {
  constructor(app, { difficulty = 'normal', seed = null, autoplay = false, stopTurn = 0, first = 0 } = {}) {
    this.app = app;
    this.difficulty = difficulty;
    this.seed = seed ?? ((Date.now() % 900000) + 1);
    this.t = 0;
    this.mouse = { x: -1, y: -1 };
    this.hits = [];
    this.sel = null;
    this.hoverUid = null;
    this.hoverZone = null;
    this.beam = null;
    this.bursts = [];
    this.floaters = [];
    this.spawnAt = new Map();
    this.shakeAt = [null, null];
    this.pose = ['idle', 'idle'];
    this.poseAt = [0, 0];
    this.banner = { text: '', at: -10 };
    this.hint = { text: '', until: 0 };
    this.botTimer = 0.7;
    this.autoTimer = 0.4;
    this.winAt = null;
    this.finished = false;
    this.lastTurn = 0;
    this.lastLog = 0;
    this.autoplay = autoplay;
    this.extraOpen = false;

    const rng = makeRng(this.seed * 2654435761);
    this.botPolicy = makeBot(difficulty, makeRng(this.seed * 7 + 1));
    this.autoPolicy = makeBot('normal', makeRng(this.seed * 13 + 5));
    this.duel = new Duel({
      decks: [PLAYER_DECK, OPPONENT_DECK],
      rng,
      first,
      names: [DUELISTS.kaelen.name, DUELISTS.mirelle.name],
      policies: autoplay ? [this.autoPolicy, this.botPolicy] : [HUMAN, this.botPolicy],
    });
    this.duel.start();
    this.duel.drainEvents();
    this.shownLp = this.duel.players.map((p) => p.lp);
    this.lastTurn = this.duel.turn;
    this.announceTurn();
    if (autoplay && stopTurn > 0) this.fastForward(stopTurn);
  }

  // ------------------------------------------------------------------ setup helpers

  monsterRect(side, slot) {
    return {
      x: ARENA.monster.left + slot * (ARENA.monster.w + ARENA.monster.gap),
      y: side === 0 ? ARENA.playerMonsterY : ARENA.oppMonsterY,
      w: ARENA.monster.w,
      h: ARENA.monster.h,
    };
  }

  spellRect(side, slot) {
    return {
      x: ARENA.spell.left + slot * (ARENA.spell.w + ARENA.spell.gap),
      y: side === 0 ? ARENA.playerSpellY : ARENA.oppSpellY,
      w: ARENA.spell.w,
      h: ARENA.spell.h,
    };
  }

  lpRect(side) {
    return side === 0 ? ARENA.lpLeft : ARENA.lpRight;
  }

  zoneCenter(side, zone, slot) {
    const r = zone === 'monster' ? this.monsterRect(side, slot) : this.spellRect(side, slot);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  announceTurn() {
    const yours = this.duel.activeIndex === 0;
    this.banner = { text: yours ? 'YOUR TURN' : `${DUELISTS.mirelle.name.toUpperCase()}'S TURN`, at: this.t };
    sfx.turn();
  }

  showHint(message) {
    this.hint = { text: message, until: this.t + 2.4 };
  }

  // ------------------------------------------------------------------ driving the duel

  /** One step of whichever player is active, for the bot and for autoplay. */
  stepActive() {
    const index = this.duel.activeIndex;
    const policy = this.duel.policies[index];
    if (this.duel.pending) return;
    if (this.duel.phase === 'main' || this.duel.phase === 'battle') {
      const action = policy.act(this.duel, index);
      if (!action || action.type === 'phase') this.duel.advancePhase();
      else if (!performBotAction(this.duel, action)) this.duel.advancePhase();
    } else {
      this.duel.advancePhase();
    }
  }

  /** Run the duel forward with no animation until a turn is reached. */
  fastForward(untilTurn) {
    let guard = 0;
    while (this.duel.winner === null && this.duel.turn < untilTurn && guard < 900) {
      guard += 1;
      if (this.duel.pending) break;
      this.stepActive();
    }
    this.duel.drainEvents();
    this.autoplay = false;
    this.shownLp = this.duel.players.map((p) => p.lp);
    this.lastTurn = this.duel.turn;
  }

  update(dt) {
    this.t += dt;
    this.processEvents();
    this.animate(dt);
    if (this.finished) return;
    if (this.duel.winner !== null) {
      if (this.winAt === null) {
        this.winAt = this.t;
        this.pose[this.duel.winner] = 'win';
        this.poseAt[this.duel.winner] = this.t;
        this.pose[1 - this.duel.winner] = 'lose';
        this.poseAt[1 - this.duel.winner] = this.t;
      }
      if (this.t - this.winAt > 1.9) this.finish();
      return;
    }
    if (this.duel.pending) return;
    if (this.duel.turn !== this.lastTurn) {
      this.lastTurn = this.duel.turn;
      this.announceTurn();
    }
    if (this.autoplay) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.autoTimer = 0.16;
        this.stepActive();
        this.processEvents();
      }
      return;
    }
    if (this.duel.activeIndex === 1) {
      this.botTimer -= dt;
      if (this.botTimer <= 0) {
        this.botTimer = 0.6;
        this.stepActive();
        this.processEvents();
      }
    }
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    const win = this.duel.winner === 0;
    const record = recordDuel({
      win,
      difficulty: this.difficulty,
      damageDealt: this.duel.players[0].stats.damageDealt,
    });
    this.app.go('result', {
      win,
      difficulty: this.difficulty,
      turns: this.duel.turn,
      damageDealt: this.duel.players[0].stats.damageDealt,
      damageTaken: this.duel.players[0].stats.damageTaken,
      lp: this.duel.players[0].lp,
      reason: this.duel.winReason,
      record,
    });
  }

  // ------------------------------------------------------------------ events to animation

  processEvents() {
    for (const ev of this.duel.drainEvents()) this.onEvent(ev);
  }

  onEvent(ev) {
    switch (ev.kind) {
      case 'draw':
        sfx.draw();
        break;
      case 'summon':
      case 'flip': {
        this.spawnAt.set(ev.uid, this.t);
        const c = this.zoneCenter(ev.player, 'monster', ev.slot);
        this.bursts.push({ kind: 'summon', x: c.x, y: c.y, at: this.t, colour: '#ffd890' });
        sfx.summon();
        break;
      }
      case 'ascend': {
        this.spawnAt.set(ev.uid, this.t);
        const c = this.zoneCenter(ev.player, 'monster', ev.slot);
        this.bursts.push({ kind: 'summon', x: c.x, y: c.y, at: this.t, colour: '#e8d0ff', big: true });
        sfx.ascend();
        break;
      }
      case 'attack': {
        const from = this.zoneCenter(ev.player, 'monster', ev.attackerSlot);
        const to = ev.defenderSlot === null
          ? { x: this.lpRect(1 - ev.player).x + this.lpRect(1 - ev.player).w / 2, y: this.lpRect(1 - ev.player).y + 20 }
          : this.zoneCenter(1 - ev.player, 'monster', ev.defenderSlot);
        this.beam = { x0: from.x, y0: from.y, x1: to.x, y1: to.y, at: this.t, colour: ev.player === 0 ? '#ffb066' : '#7fd0e8' };
        this.pose[ev.player] = 'attack';
        this.poseAt[ev.player] = this.t;
        sfx.attack();
        break;
      }
      case 'damage': {
        const rect = this.lpRect(ev.player);
        this.floaters.push({ x: rect.x + rect.w / 2, y: rect.y + 24, amount: ev.amount, at: this.t, colour: '#ff6a5a' });
        this.shakeAt[ev.player] = this.t;
        this.pose[ev.player] = 'hurt';
        this.poseAt[ev.player] = this.t;
        sfx.damage();
        if (ev.amount >= 1200) sfx.impact();
        break;
      }
      case 'heal': {
        const rect = this.lpRect(ev.player);
        this.floaters.push({ x: rect.x + rect.w / 2, y: rect.y + 24, amount: ev.amount, at: this.t, colour: '#7ae8a0', plus: true });
        sfx.heal();
        break;
      }
      case 'destroy': {
        const c = this.zoneCenter(ev.player, ev.zone, ev.slot);
        this.bursts.push({ kind: 'destroy', x: c.x, y: c.y, at: this.t, colour: '#e88a5a' });
        sfx.destroy();
        break;
      }
      case 'banish': {
        this.bursts.push({ kind: 'destroy', x: VIEW.width / 2, y: VIEW.height / 2, at: this.t, colour: '#c890f0' });
        break;
      }
      case 'tribute': {
        const c = this.zoneCenter(ev.player, 'monster', ev.slot ?? 0);
        this.bursts.push({ kind: 'tribute', x: c.x, y: c.y, at: this.t, colour: '#ffd890' });
        break;
      }
      case 'activate':
        sfx.activate();
        break;
      case 'set':
        sfx.set();
        break;
      case 'win':
        this.beam = null;
        break;
      default:
        break;
    }
  }

  slotOf(uid) {
    for (const player of this.duel.players) {
      for (const zone of ['monsters', 'spells']) {
        const slot = player[zone].findIndex((card) => card && card.uid === uid);
        if (slot >= 0) return slot;
      }
    }
    return 0;
  }

  animate(dt) {
    for (let i = 0; i < 2; i += 1) {
      const target = this.duel.players[i].lp;
      const shown = this.shownLp[i];
      if (Math.abs(target - shown) < 1) this.shownLp[i] = target;
      else this.shownLp[i] = shown + (target - shown) * Math.min(1, dt * 7);
    }
    // A pose returns to idle after its moment.
    for (let i = 0; i < 2; i += 1) {
      if (this.pose[i] !== 'idle' && this.t - this.poseAt[i] > 0.9 && this.duel.winner === null) this.pose[i] = 'idle';
    }
    this.bursts = this.bursts.filter((b) => this.t - b.at < 0.8);
    this.floaters = this.floaters.filter((f) => this.t - f.at < 1.3);
    if (this.beam && this.t - this.beam.at > 0.6) this.beam = null;
  }

  // ------------------------------------------------------------------ input

  onMove(x, y) {
    this.mouse = { x, y };
    const entry = [...this.hits].reverse().find((h) => inRect(x, y, h.rect));
    this.hoverUid = entry?.card ? entry.card.uid : null;
    this.hoverZone = entry && (entry.kind === 'mzone' || entry.kind === 'szone') ? entry : null;
    this.app.canvas.style.cursor = entry ? 'pointer' : 'default';
  }

  onRightClick() {
    if (this.sel) {
      this.sel = null;
      sfx.click();
    }
  }

  onKey(key) {
    if (key === 'Escape') {
      if (this.sel) this.sel = null;
      else this.extraOpen = false;
    }
    if (key === ' ' || key === 'Enter') {
      if (this.duel.pending?.type === 'chain' && !this.sel) this.duel.passResponse();
      else if (this.duel.phase === 'main' || this.duel.phase === 'battle') this.duel.advancePhase();
    }
    if (key === 'a' || key === 'A') this.extraOpen = !this.extraOpen;
  }

  onClick(x, y) {
    const entry = [...this.hits].reverse().find((h) => inRect(x, y, h.rect));
    if (!entry) {
      this.sel = null;
      return;
    }
    sfx.click();
    switch (entry.kind) {
      case 'modal-option':
        this.onModalOption(entry.option);
        return;
      case 'modal-pass':
        this.duel.passResponse();
        return;
      case 'discard-card':
        this.toggleDiscard(entry.uid);
        return;
      case 'discard-confirm':
        this.confirmDiscard();
        return;
      case 'phase':
        this.onPhaseClick(entry.phase);
        return;
      case 'end':
        this.requestEnd();
        return;
      case 'extra-toggle':
        this.extraOpen = !this.extraOpen;
        return;
      case 'ascend-card':
        this.startAscend(entry.extraUid);
        return;
      case 'direct':
        if (this.sel?.kind === 'attack') this.declareAttack(this.sel.slot, null);
        return;
      case 'hand':
        this.onHandClick(entry.card);
        return;
      case 'mzone':
        this.onMonsterZoneClick(entry.side, entry.slot);
        return;
      case 'szone':
        this.onSpellZoneClick(entry.side, entry.slot);
        return;
      default:
        return;
    }
  }

  get canAct() {
    return this.duel.activeIndex === 0 && !this.duel.pending && this.duel.winner === null;
  }

  onHandClick(card) {
    if (!this.canAct) return;
    if (this.sel?.kind === 'hand' && this.sel.uid === card.uid) {
      this.sel = null;
      return;
    }
    this.sel = { kind: 'hand', uid: card.uid, card };
  }

  onMonsterZoneClick(side, slot) {
    const player = this.duel.players[side];
    const card = player.monsters[slot];
    // Choosing an attack target.
    if (this.sel?.kind === 'attack') {
      if (side === 1) this.declareAttack(this.sel.slot, slot);
      return;
    }
    // Choosing a target for an effect.
    if (this.sel?.kind === 'target') {
      if (card && this.targetAllowed(side, slot, 'monster')) this.completeTarget(card.uid);
      return;
    }
    // A tribute is being chosen.
    if (this.sel?.kind === 'tribute') {
      if (side === 0 && card) this.toggleTribute(slot);
      return;
    }
    if (this.sel?.kind === 'ascend') {
      if (side === 0 && card) this.toggleAscendTribute(slot);
      return;
    }
    // Playing a hand card into an empty zone.
    if (this.sel?.kind === 'hand') {
      if (side !== 0) return;
      if (card) {
        const def = cardDef(this.sel.card.defId);
        if (def.kind === 'monster' && this.duel.neededTributes(this.sel.card) > 0) this.playMonsterToZone(slot);
        else this.showHint('That Monster Zone is occupied.');
        return;
      }
      this.playMonsterToZone(slot);
      return;
    }
    if (!this.canAct || side !== 0) return;
    // Acting with a card already on the field.
    if (!card) return;
    // Battle Phase: pick one of your own monsters as the attacker. Clicking the same
    // monster again puts the selection away.
    if (this.duel.phase === 'battle' && card.faceUp && this.duel.canAttack(slot)) {
      if (this.sel?.kind === 'attack' && this.sel.slot === slot) this.sel = null;
      else {
        this.sel = { kind: 'attack', slot };
        this.showHint('Choose an attack target.');
      }
      return;
    }
    if (!card.faceUp) {
      if (this.duel.flipSummon(slot)) this.sel = null;
      else this.showHint('It cannot be flipped right now.');
    } else if (this.duel.phase === 'main' && card.summonedTurn !== this.duel.turn && !card.positionChanged) {
      this.duel.changePosition(slot);
    }
  }

  onSpellZoneClick(side, slot) {
    const player = this.duel.players[side];
    const card = player.spells[slot];
    if (this.sel?.kind === 'target' && card && this.targetAllowed(side, slot, 'spell')) {
      this.completeTarget(card.uid);
      return;
    }
    if (this.sel?.kind === 'hand') {
      if (side !== 0) return;
      if (card) {
        this.showHint('That Spell/Trap Zone is occupied.');
        return;
      }
      this.playSpellToZone(slot);
      return;
    }
    if (!this.canAct || side !== 0 || !card || card.faceUp) return;
    if (this.duel.phase !== 'main') return;
    const def = cardDef(card.defId);
    if (card.setTurn >= this.duel.turn) {
      this.showHint('A Set card waits one turn.');
      return;
    }
    if (def.kind === 'trap' && def.trapType === 'counter') {
      this.showHint('A Counter Trap only answers an activation.');
      return;
    }
    const kind = this.duel.chosenTargetKind(def);
    if (kind) {
      this.sel = { kind: 'target', mode: 'activateSet', slot, targetKind: kind };
      this.showHint('Choose a target.');
    } else {
      this.duel.activateSet(slot);
      this.sel = null;
    }
  }

  playMonsterToZone(slot) {
    const card = this.sel.card;
    const def = cardDef(card.defId);
    if (def.kind !== 'monster') return;
    if (!this.duel.canNormalSummon(this.duel.players[0])) {
      this.showHint('Already summoned this turn.');
      return;
    }
    const needed = this.duel.neededTributes(card);
    const available = this.duel.monstersOf(this.duel.players[0]).length;
    if (available < needed) {
      this.showHint(`Needs ${needed} Tribute${needed > 1 ? 's' : ''}.`);
      return;
    }
    if (needed === 0) {
      this.duel.normalSummon(card.uid, slot, []);
      this.sel = null;
    } else {
      this.sel = { kind: 'tribute', uid: card.uid, slot, needed, slots: [] };
      this.showHint(`Choose ${needed} Tribute${needed > 1 ? 's' : ''}.`);
    }
  }

  toggleTribute(slot) {
    const sel = this.sel;
    const at = sel.slots.indexOf(slot);
    if (at >= 0) sel.slots.splice(at, 1);
    else if (sel.slots.length < sel.needed) sel.slots.push(slot);
    if (sel.slots.length === sel.needed) {
      this.duel.normalSummon(sel.uid, sel.slot, sel.slots);
      this.sel = null;
    }
  }

  playSpellToZone(slot) {
    const card = this.sel.card;
    const def = cardDef(card.defId);
    if (def.kind === 'trap' || (def.kind === 'spell' && (def.spellType === 'quick' || def.spellType === 'counter'))) {
      this.duel.setSpellTrap(card.uid, slot);
      this.sel = null;
      return;
    }
    if (def.kind === 'spell') {
      if (!this.duel.canActivateFromHand(card)) {
        this.showHint('It cannot be activated now.');
        return;
      }
      const kind = this.duel.chosenTargetKind(def);
      if (kind) {
        this.sel = { kind: 'target', mode: 'activate', uid: card.uid, slot, targetKind: kind };
        this.showHint('Choose a target.');
      } else {
        this.duel.activateFromHand(card.uid, slot);
        this.sel = null;
      }
    }
  }

  targetAllowed(side, slot, zone) {
    const sel = this.sel;
    const player = this.duel.players[side];
    const card = zone === 'monster' ? player.monsters[slot] : player.spells[slot];
    if (!card) return false;
    if (sel.targetKind === 'enemyMonster') return side === 1 && zone === 'monster';
    if (sel.targetKind === 'enemySpell') return side === 1 && zone === 'spell';
    if (sel.targetKind === 'allyMonster') return side === 0 && zone === 'monster' && card.faceUp;
    return false;
  }

  completeTarget(targetUid) {
    const sel = this.sel;
    if (sel.mode === 'activate') this.duel.activateFromHand(sel.uid, sel.slot, targetUid);
    else if (sel.mode === 'activateSet') this.duel.activateSet(sel.slot, targetUid);
    else if (sel.mode === 'respond') this.duel.respond(sel.respondUid, targetUid);
    this.sel = null;
  }

  declareAttack(slot, target) {
    if (this.duel.declareAttack(slot, target)) this.sel = null;
    else this.showHint('That attack is not allowed.');
  }

  startAscend(extraUid) {
    const option = this.duel.ascendOptions(this.duel.players[0]).find((o) => o.extraUid === extraUid);
    if (!option) return;
    this.sel = { kind: 'ascend', extraUid, slots: [], allowed: option.slots };
    this.extraOpen = false;
    this.showHint('Choose 2 monsters of the same Sigil.');
  }

  toggleAscendTribute(slot) {
    const sel = this.sel;
    if (!sel.allowed.includes(slot)) return;
    const at = sel.slots.indexOf(slot);
    if (at >= 0) sel.slots.splice(at, 1);
    else sel.slots.push(slot);
    if (sel.slots.length === 2) {
      this.duel.ascend(sel.extraUid, sel.slots);
      this.sel = null;
    }
  }

  onPhaseClick(phase) {
    if (!this.canAct) return;
    if (phase === 'battle' && this.duel.phase === 'main' && this.duel.turn > 1) this.duel.advancePhase();
    if (phase === 'end') this.requestEnd();
  }

  requestEnd() {
    if (!this.canAct) return;
    let guard = 0;
    while ((this.duel.phase === 'main' || this.duel.phase === 'battle') && guard < 3 && !this.duel.pending) {
      this.duel.advancePhase();
      guard += 1;
    }
  }

  onModalOption(option) {
    if (option.needsTarget) {
      this.sel = { kind: 'target', mode: 'respond', respondUid: option.uid, targetKind: option.targetKind };
      this.showHint('Choose a target.');
    } else {
      this.duel.respond(option.uid);
    }
  }

  toggleDiscard(uid) {
    if (!this.discardSel) this.discardSel = [];
    const at = this.discardSel.indexOf(uid);
    if (at >= 0) this.discardSel.splice(at, 1);
    else if (this.discardSel.length < this.duel.pending.count) this.discardSel.push(uid);
  }

  confirmDiscard() {
    if (!this.discardSel || this.discardSel.length !== this.duel.pending.count) return;
    const uids = this.discardSel;
    this.discardSel = null;
    this.duel.discardForHandLimit(uids);
  }

  // ------------------------------------------------------------------ drawing

  draw(ctx, time) {
    const { width: w, height: h } = VIEW;
    this.hits = [];
    // Screen shake from damage.
    let sx = 0;
    let sy = 0;
    for (let i = 0; i < 2; i += 1) {
      if (this.shakeAt[i] === null) continue;
      const age = this.t - this.shakeAt[i];
      if (age < 0.4) {
        const amp = 7 * (1 - age / 0.4);
        sx += Math.sin(age * 90) * amp;
        sy += Math.cos(age * 70) * amp * 0.5;
      }
    }
    ctx.save();
    ctx.translate(sx, sy);

    drawArenaHall(ctx, w, h, time, { mood: 'duel' });
    this.drawCharacters(ctx, time);
    this.drawPiles(ctx);
    this.drawField(ctx, 1, time);
    this.drawField(ctx, 0, time);
    this.drawOpponentHand(ctx);
    this.drawHand(ctx, time);
    this.drawTopBar(ctx, time);
    this.drawLpPanels(ctx);
    this.drawAttackTargeting(ctx);
    this.drawLog(ctx);
    this.drawStatusPanels(ctx, time);
    this.drawPrompts(ctx, time);
    this.drawEffects(ctx, time);
    this.drawBanner(ctx);
    this.drawPreview(ctx, time);
    this.drawHint(ctx);
    ctx.restore();
  }

  drawCharacters(ctx, time) {
    const left = ARENA.charLeft;
    const right = ARENA.charRight;
    // A duelist aura: a slow breathing halo in the duelist's own colour, with orbiting
    // sparks, so each figure lifts off the hall instead of looking pasted on it.
    for (const [key, rect, phase] of [['kaelen', left, 0], ['mirelle', right, 2.1]]) {
      const d = DUELISTS[key];
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h * 0.52;
      const breathe = 0.5 + 0.5 * Math.sin(time * 1.3 + phase);
      glow(ctx, cx, cy, rect.w * (0.62 + breathe * 0.06), d.accent, 0.16 + breathe * 0.05);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i += 1) {
        const a = time * (0.25 + i * 0.03) + i * 0.9 + phase;
        const rx = rect.w * 0.34;
        const ry = rect.h * 0.3;
        const px = cx + Math.cos(a) * rx;
        const py = cy + Math.sin(a) * ry;
        ctx.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(time * 1.4 + i));
        ctx.fillStyle = d.accent;
        ctx.beginPath();
        ctx.arc(px, py, 1.1 + (i % 3) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawDuelist(ctx, 'kaelen', left.x, left.y, left.w, left.h, { pose: this.pose[0], t: time });
    drawDuelist(ctx, 'mirelle', right.x, right.y, right.w, right.h, { pose: this.pose[1], t: time + 0.9 });
    // Name plates under each portrait, on a dark plaque so they read over any robe.
    for (const [key, rect] of [['kaelen', left], ['mirelle', right]]) {
      const d = DUELISTS[key];
      const cx = rect.x + rect.w / 2;
      const plaque = { x: cx - 96, y: rect.y + rect.h + 1, w: 192, h: 32 };
      ctx.save();
      const g = ctx.createLinearGradient(plaque.x, 0, plaque.x + plaque.w, 0);
      g.addColorStop(0, alpha('#05030a', 0));
      g.addColorStop(0.22, alpha('#05030a', 0.72));
      g.addColorStop(0.78, alpha('#05030a', 0.72));
      g.addColorStop(1, alpha('#05030a', 0));
      ctx.fillStyle = g;
      ctx.fillRect(plaque.x, plaque.y, plaque.w, plaque.h);
      const line = ctx.createLinearGradient(plaque.x, 0, plaque.x + plaque.w, 0);
      line.addColorStop(0, alpha(d.accent, 0));
      line.addColorStop(0.5, alpha(d.accent, 0.55));
      line.addColorStop(1, alpha(d.accent, 0));
      ctx.fillStyle = line;
      ctx.fillRect(plaque.x, plaque.y, plaque.w, 1);
      ctx.restore();
      text(ctx, d.name.toUpperCase(), cx, plaque.y + 15, {
        font: `700 17px ${FONT.display}`, fill: d.accent, align: 'center', letterSpacing: 3,
      });
      text(ctx, d.epithet, cx, plaque.y + 27, {
        font: `italic 10px ${FONT.card}`, fill: alpha('#e8dcc0', 0.78), align: 'center',
      });
    }
  }

  drawPiles(ctx) {
    const x = ARENA.pileX;
    const w = ARENA.pileW;
    const h = ARENA.pileH;
    const rows = [
      [1, ARENA.oppMonsterY, -1],
      [0, ARENA.playerMonsterY, 1],
    ];
    for (const [side, baseY] of rows) {
      const p = this.duel.players[side];
      const y = baseY + (side === 0 ? 4 : 4);
      drawPile(ctx, x, y, w, h, { label: 'Deck', count: p.deck.length, hue: side === 0 ? '#ff9a4c' : '#5ac8e8', icon: 'deck' });
      drawPile(ctx, x, y + h + 22, w, h, { label: 'Grave', count: p.graveyard.length, hue: '#c8a05a', icon: 'grave' });
      drawPile(ctx, x, y + (h + 22) * 2, w, h, { label: 'Banished', count: p.banished.length, hue: '#c890f0', icon: 'banish' });
      // Extra deck badge.
      const ex = { x: x + w + 6, y: y + h + 12, w: 22, h: 22 };
      ctx.beginPath();
      ctx.roundRect(ex.x, ex.y, ex.w, ex.h, 5);
      ctx.fillStyle = alpha('#0a0616', 0.9);
      ctx.fill();
      ctx.strokeStyle = alpha('#e8d0ff', 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, String(p.extra.length), ex.x + ex.w / 2, ex.y + ex.h / 2 + 1, {
        font: `700 11px ${FONT.body}`, fill: '#e8d0ff', align: 'center', baseline: 'middle',
      });
    }
  }

  drawField(ctx, side, time) {
    const player = this.duel.players[side];
    const owner = side === 0 ? 'player' : 'opponent';
    for (let slot = 0; slot < RULES.monsterZones; slot += 1) {
      const rect = this.monsterRect(side, slot);
      const card = player.monsters[slot];
      const hover = this.hoverZone?.side === side && this.hoverZone?.slot === slot && this.hoverZone?.zone === 'monster';
      const highlight = this.zoneHighlight(side, slot, 'monster');
      drawZonePlate(ctx, rect.x, rect.y, rect.w, rect.h, { kind: 'monster', owner, hover, highlight, t: time, slot });
      if (card) this.drawFieldCard(ctx, card, rect, time);
      this.hits.push({ kind: 'mzone', side, slot, zone: 'monster', rect, card });
    }
    for (let slot = 0; slot < RULES.spellZones; slot += 1) {
      const rect = this.spellRect(side, slot);
      const card = player.spells[slot];
      const hover = this.hoverZone?.side === side && this.hoverZone?.slot === slot && this.hoverZone?.zone === 'spell';
      const highlight = this.zoneHighlight(side, slot, 'spell');
      drawZonePlate(ctx, rect.x, rect.y, rect.w, rect.h, { kind: 'spell', owner, hover, highlight, t: time, slot });
      if (card) this.drawFieldCard(ctx, card, rect, time);
      this.hits.push({ kind: 'szone', side, slot, zone: 'spell', rect, card });
    }
  }

  zoneHighlight(side, slot, zone) {
    const sel = this.sel;
    if (!sel) return false;
    if (sel.kind === 'hand') {
      if (side !== 0) return false;
      const def = cardDef(sel.card.defId);
      const empty = zone === 'monster' ? !this.duel.players[0].monsters[slot] : !this.duel.players[0].spells[slot];
      if (!empty) return false;
      if (zone === 'monster') return def.kind === 'monster';
      return def.kind === 'spell' || def.kind === 'trap';
    }
    if (sel.kind === 'attack') return side === 1 && zone === 'monster' && Boolean(this.duel.players[1].monsters[slot]);
    if (sel.kind === 'tribute') return side === 0 && zone === 'monster' && Boolean(this.duel.players[0].monsters[slot]);
    if (sel.kind === 'ascend') return side === 0 && zone === 'monster' && sel.allowed.includes(slot);
    if (sel.kind === 'target') return this.targetAllowed(side, slot, zone);
    return false;
  }

  drawFieldCard(ctx, card, rect, time) {
    const spawn = this.spawnAt.get(card.uid);
    let scale = 1;
    if (spawn !== undefined) {
      const age = this.t - spawn;
      if (age < 0.34) scale = 0.55 + 0.45 * ease.outBack(clamp01(age / 0.34));
    }
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const sideways = card.zone === 'monster' && (!card.faceUp || card.position === 'defense');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    if (sideways) {
      ctx.rotate(Math.PI / 2);
      ctx.scale(0.94, 0.94);
    }
    const w = rect.w;
    const h = rect.h;
    if (!card.faceUp) drawCardBack(ctx, -w / 2, -h / 2, w, h, time);
    else {
      // A signature aura in the card's own element colour lifts it off the plate: the
      // field reads as a row of living creatures, not pasted rectangles.
      const sigil = SIGILS[cardDef(card.defId).sigil];
      if (sigil) {
        glow(ctx, 0, 0, w * 1.1, sigil.color, card.zone === 'monster' ? 0.3 : 0.18);
      }
      ctx.save();
      ctx.shadowColor = alpha('#000000', 0.6);
      ctx.shadowBlur = w * 0.12;
      ctx.shadowOffsetY = w * 0.04;
      drawCard(ctx, card.defId, -w / 2, -h / 2, w, h, {
        t: time,
        // The field card shows its live ATK/DEF (buffs included) in the card's own stat
        // footer, so nothing is ever drawn on top of the printed numbers.
        stats: card.zone === 'monster'
          ? { atk: this.duel.effectiveAtk(card), def: this.duel.effectiveDef(card), position: card.position }
          : undefined,
      });
      ctx.restore();
    }
    ctx.restore();
  }

  drawOpponentHand(ctx) {
    const hand = this.duel.players[1].hand;
    const count = Math.min(hand.length, 8);
    const w = 20;
    const h = 28;
    const total = count * (w - 8) + 8;
    const startX = VIEW.width / 2 - total / 2;
    for (let i = 0; i < count; i += 1) {
      drawCardBack(ctx, startX + i * (w - 8), 50, w, h, this.t);
    }
    text(ctx, `HAND ${hand.length}`, startX + total + 10, 66, { font: `600 9px ${FONT.body}`, fill: alpha('#7fd0e8', 0.7), letterSpacing: 1 });
  }

  handRects() {
    const hand = this.duel.players[0].hand;
    const n = hand.length;
    if (n === 0) return [];
    const w = ARENA.hand.w;
    const gap = ARENA.hand.gap;
    const total = n * w + (n - 1) * gap;
    const startX = VIEW.width / 2 - total / 2;
    return hand.map((card, i) => ({
      card,
      x: startX + i * (w + gap),
      y: ARENA.hand.y,
      w,
      h: ARENA.hand.h,
    }));
  }

  drawHand(ctx, time) {
    const rects = this.handRects();
    const selectedUid = this.sel?.kind === 'hand' ? this.sel.uid : null;
    for (const entry of rects) {
      const hovered = this.hoverUid === entry.card.uid;
      const y = entry.y - (hovered || selectedUid === entry.card.uid ? 16 : 0);
      drawCard(ctx, entry.card.defId, entry.x, y, entry.w, entry.h, {
        t: time,
        selected: selectedUid === entry.card.uid,
        glowColour: selectedUid === entry.card.uid ? '#ffe8b0' : hovered ? alpha('#ffe8b0', 0.55) : null,
      });
      this.hits.push({ kind: 'hand', card: entry.card, rect: { x: entry.x, y, w: entry.w, h: entry.h } });
    }
  }

  drawTopBar(ctx, time) {
    const w = VIEW.width;
    ctx.fillStyle = alpha('#05030a', 0.85);
    ctx.fillRect(0, 0, w, 44);
    ctx.strokeStyle = alpha('#e8b95c', 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(w, 44);
    ctx.stroke();
    // Turn and whose turn.
    const yours = this.duel.activeIndex === 0;
    text(ctx, `TURN ${this.duel.turn}`, 16, 19, { font: `700 13px ${FONT.display}`, fill: '#e8c890', letterSpacing: 2 });
    text(ctx, yours ? 'YOUR MOVE' : `${DUELISTS.mirelle.name.toUpperCase()}'S MOVE`, 16, 34, {
      font: `600 9px ${FONT.body}`, fill: yours ? '#ff9a4c' : '#5ac8e8', letterSpacing: 2,
    });
    // Phase track.
    const startX = w / 2 - 250;
    PHASES.forEach(([key, label], i) => {
      const x = startX + i * 100;
      const active = this.duel.phase === key || (key === 'main' && (this.duel.phase === 'draw' || this.duel.phase === 'standby'));
      const clickable = yours && this.canAct && ((key === 'battle' && this.duel.phase === 'main' && this.duel.turn > 1) || key === 'end');
      if (i > 0) {
        ctx.strokeStyle = alpha(active ? '#e8b95c' : '#4a3a5a', 0.7);
        ctx.beginPath();
        ctx.moveTo(x - 78, 22);
        ctx.lineTo(x - 30, 22);
        ctx.stroke();
      }
      glow(ctx, x, 22, active ? 16 : 0, '#e8b95c', active ? 0.5 : 0);
      ctx.beginPath();
      ctx.arc(x, 22, 5, 0, Math.PI * 2);
      ctx.fillStyle = active ? '#ffe8b0' : clickable ? alpha('#e8b95c', 0.7) : '#3a2f4a';
      ctx.fill();
      text(ctx, label, x, 37, {
        font: `${active ? '700' : '600'} 8px ${FONT.body}`,
        fill: active ? '#ffe8b0' : clickable ? alpha('#e8c890', 0.8) : alpha('#8a7a9a', 0.6),
        align: 'center', letterSpacing: 1.2,
      });
      if (clickable) this.hits.push({ kind: 'phase', phase: key, rect: { x: x - 30, y: 8, w: 60, h: 34 } });
    });
    // Difficulty.
    const preset = DIFFICULTIES[this.difficulty] ?? DIFFICULTIES.normal;
    text(ctx, preset.label.toUpperCase(), w - 16, 19, { font: `700 11px ${FONT.body}`, fill: alpha('#c8b8d8', 0.8), align: 'right', letterSpacing: 2 });
    text(ctx, 'EMBERVEIL', w - 16, 34, { font: `600 8px ${FONT.body}`, fill: alpha('#8a7a9a', 0.6), align: 'right', letterSpacing: 2 });
    void time;
  }

  drawLpPanels(ctx) {
    for (let side = 0; side < 2; side += 1) {
      const rect = this.lpRect(side);
      const player = this.duel.players[side];
      const hue = side === 0 ? '#ff9a4c' : '#5ac8e8';
      const shake = this.shakeAt[side] !== null && this.t - this.shakeAt[side] < 0.35 ? Math.sin((this.t - this.shakeAt[side]) * 80) * 3 : 0;
      ctx.save();
      ctx.translate(shake, 0);
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fillStyle = alpha('#07050e', 0.82);
      ctx.fill();
      ctx.strokeStyle = alpha(hue, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      const align = side === 0 ? 'left' : 'right';
      const tx = side === 0 ? rect.x + 12 : rect.x + rect.w - 12;
      text(ctx, 'LIFE POINTS', tx, rect.y + 13, { font: `600 8px ${FONT.body}`, fill: alpha('#c8b8d8', 0.7), align, letterSpacing: 2 });
      const shown = Math.round(this.shownLp[side]);
      text(ctx, String(shown), tx, rect.y + 40, {
        font: `700 30px ${FONT.display}`, fill: shown < player.lp ? '#ff8a7a' : '#ffe8b0', align,
      });
      // The bar.
      const barW = 108;
      const barX = side === 0 ? rect.x + rect.w - barW - 12 : rect.x + 12;
      const barY = rect.y + 26;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 8, 4);
      ctx.fillStyle = alpha('#1a1428', 0.9);
      ctx.fill();
      const frac = clamp01(player.lp / RULES.startLp);
      ctx.beginPath();
      ctx.roundRect(barX + (side === 1 ? barW * (1 - frac) : 0), barY, barW * frac, 8, 4);
      ctx.fillStyle = side === 0 ? '#ff9a4c' : '#5ac8e8';
      ctx.fill();
      text(ctx, `DECK ${player.deck.length}   ·   HAND ${player.hand.length}`, tx, rect.y + 48, {
        font: `600 8px ${FONT.body}`, fill: alpha('#a898c0', 0.7), align, letterSpacing: 1,
      });
      // While an attacker is chosen, the enemy Life Point panel is the direct-attack target.
      if (side === 1 && this.sel?.kind === 'attack' && this.duel.attackTargets(this.sel.slot).includes(null)) {
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 6);
        roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 8);
        ctx.strokeStyle = alpha('#ff6a5a', 0.55 + pulse * 0.45);
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, 'STRIKE DIRECTLY', rect.x + rect.w / 2, rect.y - 10, {
          font: `700 10px ${FONT.display}`, fill: alpha('#ff9a8a', 0.75 + pulse * 0.25), align: 'center', letterSpacing: 2,
        });
        this.hits.push({ kind: 'direct', rect });
      }
      ctx.restore();
    }
  }

  /** While an attacker is chosen: a flowing energy arrow and a reticle on every legal target. */
  drawAttackTargeting(ctx) {
    const sel = this.sel;
    if (!sel || sel.kind !== 'attack') return;
    const from = this.zoneCenter(0, 'monster', sel.slot);
    const targets = [];
    for (const slot of this.duel.attackTargets(sel.slot)) {
      if (slot === null) {
        const r = this.lpRect(1);
        targets.push({ key: 'direct', x: r.x + r.w / 2, y: r.y + r.h / 2 });
      } else {
        const r = this.monsterRect(1, slot);
        targets.push({ key: `m${slot}`, x: r.x + r.w / 2, y: r.y + r.h / 2 });
      }
    }
    if (targets.length === 0) return;
    let focus = targets[0];
    if (this.hoverZone?.side === 1 && this.hoverZone?.zone === 'monster') {
      focus = targets.find((t) => t.key === `m${this.hoverZone.slot}`) ?? focus;
    }
    ctx.save();
    // ---- the energy arrow, a curved band of light from the attacker to the target
    const bend = 0.2;
    const cx = (from.x + focus.x) / 2 + (focus.y - from.y) * bend;
    const cy = (from.y + focus.y) / 2 - (focus.x - from.x) * bend;
    const grad = ctx.createLinearGradient(from.x, from.y, focus.x, focus.y);
    grad.addColorStop(0, alpha('#ffd890', 0.15));
    grad.addColorStop(0.55, alpha('#ff9a5c', 0.85));
    grad.addColorStop(1, '#fff2d8');
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    for (const [width, colour, dash] of [[13, alpha('#ff7a3c', 0.16), null], [5.5, grad, [14, 10]], [1.8, alpha('#fff6e0', 0.9), [14, 10]]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.setLineDash(dash ?? []);
      ctx.lineDashOffset = -this.t * 42;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(cx, cy, focus.x, focus.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // Arrowhead along the curve's end tangent.
    const ang = Math.atan2(focus.y - cy, focus.x - cx);
    const ah = 13;
    ctx.fillStyle = '#fff2d8';
    ctx.beginPath();
    ctx.moveTo(focus.x + Math.cos(ang) * 6, focus.y + Math.sin(ang) * 6);
    ctx.lineTo(focus.x + Math.cos(ang + 2.55) * ah, focus.y + Math.sin(ang + 2.55) * ah);
    ctx.lineTo(focus.x + Math.cos(ang - 2.55) * ah, focus.y + Math.sin(ang - 2.55) * ah);
    ctx.closePath();
    ctx.fill();
    // ---- reticles
    for (const target of targets) {
      const active = target === focus;
      const pulse = 1 + 0.07 * Math.sin(this.t * 5);
      const r = (active ? 27 : 17) * pulse;
      const hue = target.key === 'direct' ? '#ff6a5a' : '#ffb066';
      glow(ctx, target.x, target.y, r * 1.6, hue, active ? 0.5 : 0.25);
      ctx.strokeStyle = alpha(hue, active ? 0.95 : 0.55);
      ctx.lineWidth = active ? 2.2 : 1.3;
      for (let i = 0; i < 4; i += 1) {
        const a0 = this.t * (active ? 1.6 : 0.8) + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(target.x, target.y, r, a0, a0 + Math.PI / 3.2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(target.x, target.y, r * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.moveTo(target.x + dx * r * 0.5, target.y + dy * r * 0.5);
        ctx.lineTo(target.x + dx * r * 0.82, target.y + dy * r * 0.82);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLog(ctx) {
    const { x, y, w, h } = ARENA.log;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = alpha('#05030a', 0.8);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.28);
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, 'DUEL LOG', x + 10, y + 15, { font: `700 9px ${FONT.display}`, fill: alpha('#e8c890', 0.8), letterSpacing: 2 });
    const entries = this.duel.log.slice(-7);
    const colours = { system: '#a898c0', player: '#ffb066', opponent: '#7fd0e8' };
    entries.forEach((entry, i) => {
      const age = entries.length - 1 - i;
      ctx.globalAlpha = 0.35 + 0.65 * (1 - age / 8);
      ctx.font = `10px ${FONT.body}`;
      ctx.fillStyle = colours[entry.tone] ?? '#a898c0';
      let line = entry.text;
      while (ctx.measureText(line).width > w - 20 && line.length > 6) line = line.slice(0, -2);
      ctx.fillText(line, x + 10, y + 32 + i * 17);
    });
    ctx.globalAlpha = 1;
  }

  drawStatusPanels(ctx) {
    const x = ARENA.endButton.x;
    const y = ARENA.endButton.y;
    // Whose turn it is, in large type above the button.
    const yours = this.duel.activeIndex === 0;
    text(ctx, yours ? 'YOUR TURN' : 'OPPONENT', x + 86, y - 14, {
      font: `700 18px ${FONT.display}`, fill: yours ? '#ffb066' : '#7fd0e8', align: 'center', letterSpacing: 3,
    });
    const label = this.duel.phase === 'main' ? (this.duel.turn === 1 ? 'END TURN' : 'TO BATTLE') : this.duel.phase === 'battle' ? 'END TURN' : 'PASS';
    const hover = inRect(this.mouse.x, this.mouse.y, ARENA.endButton);
    button(ctx, ARENA.endButton, label, { hover: hover && this.canAct, tone: yours ? 'ember' : 'quiet', disabled: !this.canAct });
    this.hits.push({ kind: 'end', rect: ARENA.endButton });
    // Ascend tray.
    const options = this.canAct && this.duel.phase === 'main' ? this.duel.ascendOptions(this.duel.players[0]) : [];
    if (options.length > 0 || this.extraOpen) {
      const trayRect = { x: 950, y: 532, w: 318, h: 66 };
      roundRect(ctx, trayRect.x, trayRect.y, trayRect.w, trayRect.h, 6);
      ctx.fillStyle = alpha('#05030a', 0.82);
      ctx.fill();
      ctx.strokeStyle = alpha('#e8d0ff', 0.35);
      ctx.stroke();
      text(ctx, 'ASCENDANTS', trayRect.x + 10, trayRect.y + 14, { font: `700 8px ${FONT.display}`, fill: alpha('#e8d0ff', 0.8), letterSpacing: 2 });
      const extra = this.duel.players[0].extra;
      extra.forEach((card, i) => {
        const r = { x: trayRect.x + 10 + i * 72, y: trayRect.y + 20, w: 62, h: 38 };
        const available = options.some((o) => o.extraUid === card.uid);
        roundRect(ctx, r.x, r.y, r.w, r.h, 4);
        ctx.fillStyle = available ? alpha('#3a1a58', 0.9) : alpha('#12101a', 0.9);
        ctx.fill();
        ctx.strokeStyle = available ? alpha('#e8d0ff', 0.8) : alpha('#5a4a6a', 0.5);
        ctx.stroke();
        const def = cardDef(card.defId);
        ctx.font = `600 7px ${FONT.card}`;
        ctx.fillStyle = available ? '#f0e0ff' : alpha('#8a7a9a', 0.7);
        ctx.textAlign = 'center';
        const short = def.name.split(' ').slice(-1)[0];
        ctx.fillText(short, r.x + r.w / 2, r.y + 20);
        text(ctx, `${def.atk}`, r.x + r.w / 2, r.y + 32, { font: `700 9px ${FONT.body}`, fill: available ? '#ffd890' : '#5a4a6a', align: 'center' });
        if (available) this.hits.push({ kind: 'ascend-card', extraUid: card.uid, rect: r });
      });
    }
    // Select-mode hint line under the field.
    if (this.sel) {
      const slots = this.sel.slots?.length ?? 0;
      const hints = {
        hand: 'Choose a zone for this card · right-click cancels',
        tribute: `Choose ${this.sel.needed - slots} more Tribute(s)`,
        target: 'Choose a target · right-click cancels',
        attack: 'Choose an attack target',
        ascend: `Choose ${2 - slots} more Ascendant Tribute(s)`,
      };
      text(ctx, hints[this.sel.kind] ?? '', VIEW.width / 2, 540, {
        font: `600 10px ${FONT.body}`, fill: alpha('#ffe8b0', 0.85), align: 'center', letterSpacing: 1.5,
      });
    }
  }

  drawPrompts(ctx, time) {
    const pending = this.duel.pending;
    if (!pending) {
      this.discardSel = null;
      return;
    }
    if (pending.type === 'chain' && this.sel?.kind !== 'target') {
      this.drawChainModal(ctx, pending, time);
    } else if (pending.type === 'discard') {
      this.drawDiscardModal(ctx, pending);
    }
  }

  drawChainModal(ctx, pending, time) {
    const w = 560;
    const h = 218;
    const x = VIEW.width / 2 - w / 2;
    const y = 250;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = alpha('#07050e', 0.94);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.65);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    glow(ctx, x + w / 2, y, 200, '#a45bd6', 0.25);
    const context = pending.context;
    text(ctx, 'CHAIN WINDOW', x + 16, y + 22, { font: `700 12px ${FONT.display}`, fill: '#ffe8b0', letterSpacing: 3 });
    text(ctx, `${context.by === 0 ? 'You' : DUELISTS.mirelle.name} ${context.type === 'attack' ? 'declared an attack' : `activated ${context.cardName ?? 'a card'}`}`, x + 16, y + 40, {
      font: `11px ${FONT.body}`, fill: alpha('#d8cce8', 0.85),
    });
    text(ctx, 'You may answer with a Set card:', x + 16, y + 58, { font: `italic 10px ${FONT.card}`, fill: alpha('#a898c0', 0.8) });
    pending.options.forEach((option, i) => {
      const r = { x: x + 16 + i * 96, y: y + 66, w: 86, h: 120 };
      const defId = this.defIdOf(option.uid);
      if (defId) drawCard(ctx, defId, r.x, r.y, r.w, r.h, { t: time });
      this.hits.push({ kind: 'modal-option', option, rect: r });
    });
    const passRect = { x: x + w - 130, y: y + h - 40, w: 114, h: 28 };
    button(ctx, passRect, 'PASS', { hover: inRect(this.mouse.x, this.mouse.y, passRect), tone: 'quiet', small: true });
    this.hits.push({ kind: 'modal-pass', rect: passRect });
  }

  defIdOf(uid) {
    const card = this.duel.findByUid(uid);
    return card ? card.defId : null;
  }

  drawDiscardModal(ctx, pending) {
    const w = 660;
    const h = 200;
    const x = VIEW.width / 2 - w / 2;
    const y = 260;
    if (!this.discardSel) this.discardSel = [];
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = alpha('#07050e', 0.94);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.65);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    text(ctx, 'HAND LIMIT', x + 16, y + 24, { font: `700 12px ${FONT.display}`, fill: '#ffe8b0', letterSpacing: 3 });
    text(ctx, `Discard ${pending.count} card${pending.count > 1 ? 's' : ''} (${this.discardSel.length}/${pending.count} chosen)`, x + 16, y + 42, {
      font: `11px ${FONT.body}`, fill: alpha('#d8cce8', 0.85),
    });
    const hand = this.duel.players[0].hand;
    hand.slice(0, 7).forEach((card, i) => {
      const r = { x: x + 16 + i * 92, y: y + 54, w: 86, h: 120 };
      const chosen = this.discardSel.includes(card.uid);
      drawCard(ctx, card.defId, r.x, r.y, r.w, r.h, { t: this.t, selected: chosen, glowColour: chosen ? '#ff8a7a' : null });
      this.hits.push({ kind: 'discard-card', uid: card.uid, rect: r });
    });
    const confirmRect = { x: x + w - 140, y: y + h - 14, w: 124, h: 0 };
    void confirmRect;
    const btn = { x: x + w - 134, y: y + h - 34, w: 118, h: 26 };
    const ready = this.discardSel.length === pending.count;
    button(ctx, btn, 'DISCARD', { hover: ready && inRect(this.mouse.x, this.mouse.y, btn), tone: 'ember', disabled: !ready, small: true });
    if (ready) this.hits.push({ kind: 'discard-confirm', rect: btn });
  }

  drawEffects(ctx, time) {
    // Attack beam.
    if (this.beam) {
      const age = this.t - this.beam.at;
      const f = clamp01(age / 0.18);
      const fade = 1 - clamp01((age - 0.25) / 0.35);
      const { x0, y0, x1, y1, colour } = this.beam;
      const ex = x0 + (x1 - x0) * f;
      const ey = y0 + (y1 - y0) * f;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade;
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, alpha(colour, 0.1));
      g.addColorStop(0.7, alpha(colour, 0.7));
      g.addColorStop(1, '#ffffff');
      ctx.strokeStyle = g;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = alpha('#ffffff', 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      glow(ctx, ex, ey, 26, colour, 0.7 * fade);
      ctx.restore();
    }
    // Bursts.
    for (const burst of this.bursts) {
      const age = this.t - burst.at;
      const f = clamp01(age / 0.7);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - f;
      const r = (burst.big ? 70 : 46) * ease.outCubic(f);
      const g = ctx.createRadialGradient(burst.x, burst.y, 0, burst.x, burst.y, Math.max(1, r));
      g.addColorStop(0, alpha('#ffffff', 0.8));
      g.addColorStop(0.4, alpha(burst.colour, 0.5));
      g.addColorStop(1, alpha(burst.colour, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, r, 0, Math.PI * 2);
      ctx.fill();
      // Shards.
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2 + burst.at;
        const d = r * (0.6 + 0.5 * ((i * 37) % 10) / 10);
        ctx.fillStyle = alpha(burst.colour, 0.7);
        ctx.beginPath();
        ctx.arc(burst.x + Math.cos(a) * d, burst.y + Math.sin(a) * d * 0.7, 2.2 * (1 - f), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    // Damage and heal numbers.
    for (const floater of this.floaters) {
      const age = this.t - floater.at;
      const f = clamp01(age / 1.2);
      ctx.save();
      ctx.globalAlpha = 1 - f * f;
      ctx.font = `700 ${26 - f * 6}px ${FONT.display}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = floater.colour;
      ctx.shadowColor = floater.colour;
      ctx.shadowBlur = 14;
      ctx.fillText(`${floater.plus ? '+' : '−'}${floater.amount}`, floater.x, floater.y - f * 52);
      ctx.restore();
    }
    void time;
  }

  drawBanner(ctx) {
    const age = this.t - this.banner.at;
    if (age > 1.5 || !this.banner.text) return;
    const f = clamp01(age / 1.5);
    const slide = ease.outCubic(clamp01(age / 0.25));
    const fade = 1 - clamp01((age - 1.0) / 0.5);
    ctx.save();
    ctx.globalAlpha = fade;
    const y = 524 - (1 - slide) * 24;
    const g = ctx.createLinearGradient(0, y - 24, VIEW.width, y + 8);
    g.addColorStop(0, alpha('#ff9a4c', 0));
    g.addColorStop(0.5, alpha('#ffe8b0', 0.9));
    g.addColorStop(1, alpha('#5ac8e8', 0));
    ctx.font = `700 24px ${FONT.display}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = g;
    ctx.fillText(this.banner.text, VIEW.width / 2, y);
    ctx.strokeStyle = alpha('#e8b95c', 0.5 * fade);
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(VIEW.width / 2 + side * 150, y - 8);
      ctx.lineTo(VIEW.width / 2 + side * 250, y - 8);
      ctx.stroke();
    }
    ctx.restore();
    void f;
  }

  drawPreview(ctx, time) {
    if (!this.hoverUid || this.sel?.kind === 'hand') return;
    if (this.duel.pending) return;
    const card = this.duel.findByUid(this.hoverUid);
    if (!card) return;
    const { x, y, w, h } = ARENA.preview;
    roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 8);
    ctx.fillStyle = alpha('#05030a', 0.92);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.45);
    ctx.stroke();
    if (card.faceUp) drawCard(ctx, card.defId, x, y, w, h, { t: time });
    else drawCardBack(ctx, x, y, w, h, time);
  }

  drawHint(ctx) {
    if (this.t > this.hint.until || !this.hint.text) return;
    const f = clamp01((this.hint.until - this.t) / 0.4);
    ctx.globalAlpha = Math.min(1, f);
    const w = 360;
    const x = VIEW.width / 2 - w / 2;
    const y = 506;
    roundRect(ctx, x, y, w, 26, 13);
    ctx.fillStyle = alpha('#0a0714', 0.92);
    ctx.fill();
    ctx.strokeStyle = alpha('#e8b95c', 0.6);
    ctx.stroke();
    text(ctx, this.hint.text, VIEW.width / 2, y + 17, { font: `600 10px ${FONT.body}`, fill: '#ffe8b0', align: 'center', letterSpacing: 1 });
    ctx.globalAlpha = 1;
  }
}
