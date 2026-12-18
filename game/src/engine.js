// The Emberveil duel engine: a complete, deterministic card-game rules machine with no
// DOM in it. It keeps the duel state, validates every action, runs summons, the chain,
// battle and damage, and asks each player's policy when a choice is needed. A human policy
// raises a `pending` prompt that the UI answers; a bot policy answers synchronously. The
// same engine runs the browser game, the bot-vs-bot balance simulator and the screenshot
// scenes, so nothing shown on screen is staged outside the real rules.

import { cardDef, tributeCost } from './cards.js';
import { RULES } from './config.js';
import { shuffle } from './random.js';

let nextUid = 1;

/** Start card ids from 1 again: the simulator and the screenshot scenes need identical runs. */
export function resetCardUids() {
  nextUid = 1;
}

function makeCard(defId, owner) {
  return {
    uid: nextUid++,
    defId,
    owner,
    controller: owner,
    zone: null, // hand | monster | spell | deck | extra | grave | banished
    slot: -1,
    faceUp: true,
    position: 'attack', // attack | defense (a Set monster is face-down defense)
    setTurn: 0,
    atkBonus: 0,
    defBonus: 0,
    turnAtk: 0,
    turnDef: 0,
    hasAttacked: false,
    positionChanged: false,
    summonedTurn: 0,
  };
}

function makePlayer(index, name) {
  return {
    index,
    name,
    lp: RULES.startLp,
    deck: [],
    extra: [],
    hand: [],
    monsters: Array(RULES.monsterZones).fill(null),
    spells: Array(RULES.spellZones).fill(null),
    graveyard: [],
    banished: [],
    normalSummoned: false,
    stats: { damageDealt: 0, damageTaken: 0, summons: 0, draws: 0, cardsPlayed: 0, destroyed: 0 },
  };
}

/** The human policy marker: choices become `duel.pending` prompts for the UI. */
export const HUMAN = { human: true };

export class Duel {
  /**
   * @param decks    [{ main: string[], extra: string[] }, ...] one per player
   * @param rng      a seeded generator from random.js
   * @param first    the index of the player who takes the first turn
   * @param names    the duelists' names, by index
   * @param policies one per player: HUMAN or a bot policy (see bot.js)
   */
  constructor({ decks, rng, first = 0, names = ['Duelist', 'Duelist'], policies = [HUMAN, HUMAN] }) {
    this.rng = rng;
    this.players = decks.map((deck, index) => {
      const player = makePlayer(index, names[index]);
      player.deck = shuffle(rng, deck.main.map((id) => makeCard(id, index)));
      player.extra = deck.extra.map((id) => makeCard(id, index));
      return player;
    });
    this.policies = policies;
    this.activeIndex = first;
    this.turn = 1;
    this.phase = 'main';
    this.chain = [];
    this.chainActive = false;
    this.chainResponder = 0;
    this.chainContext = null;
    this.chainAfter = null;
    this.battle = null;
    this.pending = null;
    this.winner = null;
    this.winReason = '';
    this.log = [];
    this.events = [];
    this.effectDepth = 0;
  }

  // ------------------------------------------------------------------ setup

  get active() {
    return this.players[this.activeIndex];
  }

  get inactive() {
    return this.players[1 - this.activeIndex];
  }

  opponentOf(index) {
    return this.players[1 - index];
  }

  /** Deal opening hands and begin the first turn. */
  start() {
    for (const player of this.players) {
      for (let i = 0; i < RULES.handStart; i += 1) this.drawOne(player);
    }
    this.pushLog(`${this.players[this.activeIndex].name} takes the first turn.`, 'system');
    this.beginTurn();
  }

  beginTurn() {
    const player = this.active;
    this.phase = 'draw';
    player.normalSummoned = false;
    for (const card of [...player.monsters, ...player.spells]) {
      if (!card) continue;
      card.hasAttacked = false;
      card.positionChanged = false;
    }
    // The very first turn of the duel draws no card (the first player already has tempo).
    if (this.turn > 1) this.drawCards(player, 1);
    if (this.winner !== null) return;
    this.phase = 'standby';
    this.runStandby(player);
    this.phase = 'main';
    this.pushLog(`Turn ${this.turn}: ${player.name}.`, 'system');
  }

  runStandby(player) {
    for (const card of [...player.monsters, ...player.spells]) {
      if (!card || !card.faceUp) continue;
      this.runEffects(player.index, card, cardDef(card.defId), 'standby', null);
    }
  }

  // ------------------------------------------------------------------ deck / hand

  drawOne(player) {
    if (player.deck.length === 0) {
      this.declareWinner(1 - player.index, 'deck-out');
      return null;
    }
    const card = player.deck.pop();
    card.zone = 'hand';
    player.hand.push(card);
    player.stats.draws += 1;
    this.events.push({ kind: 'draw', player: player.index, uid: card.uid });
    return card;
  }

  drawCards(player, count) {
    for (let i = 0; i < count; i += 1) {
      if (this.winner !== null) return;
      if (!this.drawOne(player)) return;
      this.pushLog(`${player.name} draws a card.`, player.index === 0 ? 'player' : 'opponent');
    }
  }

  // ------------------------------------------------------------------ lookups

  findByUid(uid) {
    for (const player of this.players) {
      for (const card of [...player.hand, ...player.monsters, ...player.spells, ...player.graveyard, ...player.banished, ...player.extra, ...player.deck]) {
        if (card && card.uid === uid) return card;
      }
    }
    return null;
  }

  monstersOf(player) {
    return player.monsters.filter(Boolean);
  }

  faceUpMonstersOf(player) {
    return player.monsters.filter((card) => card && card.faceUp);
  }

  freeMonsterSlot(player) {
    return player.monsters.findIndex((card) => !card);
  }

  freeSpellSlot(player) {
    return player.spells.findIndex((card) => !card);
  }

  // ------------------------------------------------------------------ stats

  effectiveAtk(card) {
    if (!card) return 0;
    const player = this.players[card.controller];
    const def = cardDef(card.defId);
    let atk = (def.atk ?? 0) + card.atkBonus + card.turnAtk;
    for (const other of [...player.monsters, ...player.spells]) {
      if (!other || !other.faceUp) continue;
      const mod = cardDef(other.defId).static;
      if (!mod) continue;
      if (mod.atkAll) atk += mod.atkAll;
      if (mod.allyAtk && other.uid !== card.uid) atk += mod.allyAtk;
    }
    const own = def.static;
    if (own && own.atkPerAlly) {
      atk += own.atkPerAlly * player.monsters.filter((m) => m && m.uid !== card.uid).length;
    }
    return Math.max(0, atk);
  }

  effectiveDef(card) {
    if (!card) return 0;
    const player = this.players[card.controller];
    const def = cardDef(card.defId);
    let value = (def.def ?? 0) + card.defBonus + card.turnDef;
    for (const other of [...player.monsters, ...player.spells]) {
      if (!other || !other.faceUp) continue;
      const mod = cardDef(other.defId).static;
      if (mod && mod.defAll) value += mod.defAll;
    }
    return Math.max(0, value);
  }

  // ------------------------------------------------------------------ logging and events

  pushLog(text, tone = 'system') {
    this.log.push({ text, tone, turn: this.turn });
    if (this.log.length > 120) this.log.shift();
  }

  pushEvent(event) {
    this.events.push(event);
  }

  /** The UI drains the queue each frame to start its animations. */
  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  // ------------------------------------------------------------------ winning

  declareWinner(index, reason) {
    if (this.winner !== null) return;
    this.winner = index;
    this.winReason = reason;
    this.pushLog(
      reason === 'deck-out'
        ? `${this.players[1 - index].name} has no cards left to draw and loses.`
        : `${this.players[1 - index].name} is out of Life Points. ${this.players[index].name} wins the duel!`,
      'system',
    );
    this.pushEvent({ kind: 'win', player: index, reason });
  }

  checkLife() {
    for (const player of this.players) {
      if (player.lp <= 0) this.declareWinner(1 - player.index, 'life');
    }
  }

  // ------------------------------------------------------------------ damage and healing

  dealDamage(player, amount, source = 'effect') {
    if (amount <= 0 || this.winner !== null) return;
    player.lp -= amount;
    player.stats.damageTaken += amount;
    this.players[1 - player.index].stats.damageDealt += amount;
    this.pushEvent({ kind: 'damage', player: player.index, amount, source });
    this.pushLog(`${player.name} takes ${amount} damage.`, player.index === 0 ? 'player' : 'opponent');
    this.checkLife();
  }

  heal(player, amount) {
    if (amount <= 0) return;
    player.lp += amount;
    this.pushEvent({ kind: 'heal', player: player.index, amount });
    this.pushLog(`${player.name} recovers ${amount} Life Points.`, player.index === 0 ? 'player' : 'opponent');
  }

  // ------------------------------------------------------------------ moving cards

  toGraveyard(card) {
    if (!card) return;
    const player = this.players[card.controller];
    if (card.zone === 'monster') player.monsters[card.slot] = null;
    if (card.zone === 'spell') player.spells[card.slot] = null;
    card.zone = 'grave';
    card.slot = -1;
    card.faceUp = true;
    player.graveyard.push(card);
  }

  toBanished(card) {
    if (!card) return;
    const player = this.players[card.controller];
    if (card.zone === 'monster') player.monsters[card.slot] = null;
    if (card.zone === 'spell') player.spells[card.slot] = null;
    card.zone = 'banished';
    card.slot = -1;
    card.faceUp = true;
    player.banished.push(card);
    this.pushEvent({ kind: 'banish', uid: card.uid });
    this.pushLog(`${cardDef(card.defId).name} is banished.`, 'system');
  }

  /** Destroy a card on the field: to the graveyard, then its "when destroyed" effects run. */
  destroyCard(card) {
    if (!card || this.winner !== null) return;
    if (card.zone !== 'monster' && card.zone !== 'spell') return;
    const controller = card.controller;
    const def = cardDef(card.defId);
    this.pushEvent({ kind: 'destroy', uid: card.uid, slot: card.slot, zone: card.zone, player: controller });
    this.toGraveyard(card);
    this.players[controller].stats.destroyed += 1;
    this.pushLog(`${def.name} is destroyed.`, 'system');
    this.runEffects(controller, card, def, 'destroyed', null);
  }

  // ------------------------------------------------------------------ summoning

  placeMonster(card, player, slot, position = 'attack', faceUp = true) {
    card.controller = player.index;
    card.zone = 'monster';
    card.slot = slot;
    card.position = position;
    card.faceUp = faceUp;
    card.summonedTurn = this.turn;
    card.hasAttacked = position !== 'attack' || !faceUp;
    player.monsters[slot] = card;
    const handIndex = player.hand.indexOf(card);
    if (handIndex >= 0) player.hand.splice(handIndex, 1);
    this.pushEvent({ kind: 'summon', uid: card.uid, slot, player: player.index, faceUp, position });
  }

  /** Run a monster's "when summoned" effects (only when it arrives face up). */
  summonEffects(card, player) {
    if (!card.faceUp || this.effectDepth > 3) return;
    this.effectDepth += 1;
    this.runEffects(player.index, card, cardDef(card.defId), 'summon', null);
    this.effectDepth -= 1;
  }

  tributeCards(player, slots) {
    for (const slot of slots) {
      const card = player.monsters[slot];
      if (!card) continue;
      this.pushEvent({ kind: 'tribute', uid: card.uid, player: player.index, slot });
      this.toGraveyard(card);
    }
  }

  neededTributes(card) {
    return tributeCost(cardDef(card.defId).level ?? 0);
  }

  canNormalSummon(player) {
    return this.phase === 'main' && this.activeIndex === player.index && !player.normalSummoned && this.winner === null;
  }

  /** Normal Summon a monster from the hand, Tributing `tributeSlots` if its Level needs them. */
  normalSummon(uid, slot, tributeSlots = []) {
    const player = this.active;
    if (!this.canNormalSummon(player)) return false;
    const card = player.hand.find((c) => c.uid === uid);
    if (!card) return false;
    const def = cardDef(card.defId);
    if (def.kind !== 'monster') return false;
    // A zone holding a monster being Tributed is free by the time the summon lands.
    if (player.monsters[slot] && !tributeSlots.includes(slot)) return false;
    if (this.neededTributes(card) !== tributeSlots.length) return false;
    if (tributeSlots.some((s) => !player.monsters[s])) return false;
    player.normalSummoned = true;
    player.stats.summons += 1;
    this.tributeCards(player, tributeSlots);
    this.placeMonster(card, player, slot, 'attack', true);
    this.pushLog(`${player.name} summons ${def.name}.`, player.index === 0 ? 'player' : 'opponent');
    this.summonEffects(card, player);
    return true;
  }

  /** Set a monster face down in Defence Position (uses the turn's Normal Summon/Set). */
  setMonster(uid, slot) {
    const player = this.active;
    if (!this.canNormalSummon(player)) return false;
    const card = player.hand.find((c) => c.uid === uid);
    if (!card || cardDef(card.defId).kind !== 'monster') return false;
    if (player.monsters[slot]) return false;
    player.normalSummoned = true;
    player.stats.summons += 1;
    this.placeMonster(card, player, slot, 'defense', false);
    this.pushLog(`${player.name} sets a monster face down.`, player.index === 0 ? 'player' : 'opponent');
    return true;
  }

  /** Flip a Set monster face up into Attack Position (a Flip Summon; not the Normal Summon). */
  flipSummon(slot) {
    const player = this.active;
    if (this.phase !== 'main') return false;
    const card = player.monsters[slot];
    if (!card || card.faceUp || card.positionChanged) return false;
    card.faceUp = true;
    card.position = 'attack';
    card.positionChanged = true;
    card.hasAttacked = false;
    this.pushEvent({ kind: 'flip', uid: card.uid, slot, player: player.index });
    this.pushLog(`${player.name} flip summons ${cardDef(card.defId).name}.`, player.index === 0 ? 'player' : 'opponent');
    this.summonEffects(card, player);
    return true;
  }

  /** Switch a face-up monster's battle position once per turn. */
  changePosition(slot) {
    const player = this.active;
    if (this.phase !== 'main') return false;
    const card = player.monsters[slot];
    if (!card || !card.faceUp || card.positionChanged || card.summonedTurn === this.turn) return false;
    card.position = card.position === 'attack' ? 'defense' : 'attack';
    card.positionChanged = true;
    card.hasAttacked = card.position !== 'attack';
    this.pushEvent({ kind: 'position', uid: card.uid, slot, player: player.index, position: card.position });
    this.pushLog(`${cardDef(card.defId).name} switches to ${card.position === 'attack' ? 'Attack' : 'Defence'} Position.`, 'system');
    return true;
  }

  /** The Ascendants this player could summon right now: two Tributes of the Ascendant's Sigil. */
  ascendOptions(player) {
    const options = [];
    if (this.phase !== 'main' || player.index !== this.activeIndex || this.winner !== null) return options;
    if (this.freeMonsterSlot(player) < 0) return options;
    for (const extra of player.extra) {
      if (player.monsters.some((m) => m && m.uid === extra.uid)) continue;
      const def = cardDef(extra.defId);
      const matches = [];
      player.monsters.forEach((monster, slot) => {
        if (monster && cardDef(monster.defId).sigil === def.sigil) matches.push(slot);
      });
      if (matches.length >= 2) options.push({ extraUid: extra.uid, slots: matches });
    }
    return options;
  }

  /** Tribute two same-Sigil monsters for an Ascendant from the Extra Deck. */
  ascend(extraUid, tributeSlots) {
    const player = this.active;
    const option = this.ascendOptions(player).find((o) => o.extraUid === extraUid);
    if (!option || tributeSlots.length !== 2) return false;
    if (!tributeSlots.every((s) => option.slots.includes(s))) return false;
    const extra = player.extra.find((c) => c.uid === extraUid);
    if (!extra) return false;
    const slot = this.freeMonsterSlot(player);
    this.tributeCards(player, tributeSlots);
    this.pushEvent({ kind: 'ascend', uid: extra.uid, slot, player: player.index });
    this.placeMonster(extra, player, slot, 'attack', true);
    player.stats.summons += 1;
    this.pushLog(`${player.name} ascends! ${cardDef(extra.defId).name} descends onto the field.`, player.index === 0 ? 'player' : 'opponent');
    this.summonEffects(extra, player);
    return true;
  }

  // ------------------------------------------------------------------ activation

  /** What a card's activation must target: 'enemyMonster' | 'enemySpell' | 'allyMonster' | null. */
  chosenTargetKind(def) {
    if (!def.effects) return null;
    for (const effect of def.effects) {
      for (const op of effect.ops) {
        if (op.target === 'chosenEnemyMonster') return 'enemyMonster';
        if (op.target === 'chosenEnemySpell') return 'enemySpell';
        if (op.target === 'chosen') return 'allyMonster';
      }
    }
    return null;
  }

  /** The cards a pending target choice could pick. */
  targetCandidates(kind, controller) {
    const own = this.players[controller];
    const enemy = this.opponentOf(controller);
    if (kind === 'enemyMonster') return enemy.monsters.map((c, slot) => c && { uid: c.uid, zone: 'monster', slot, player: enemy.index, card: c }).filter(Boolean);
    if (kind === 'enemySpell') return enemy.spells.map((c, slot) => c && { uid: c.uid, zone: 'spell', slot, player: enemy.index, card: c }).filter(Boolean);
    if (kind === 'allyMonster') return own.monsters.map((c, slot) => c && c.faceUp && { uid: c.uid, zone: 'monster', slot, player: own.index, card: c }).filter(Boolean);
    return [];
  }

  /** Can this hand card be activated right now? Continuous cards need a free Spell/Trap Zone. */
  canActivateFromHand(card) {
    const player = this.active;
    const def = cardDef(card.defId);
    if (this.phase !== 'main' || this.pending || this.winner !== null) return false;
    if (def.kind !== 'spell') return false;
    if (def.condition === 'noMonsters' && this.monstersOf(player).length > 0) return false;
    if (this.freeSpellSlot(player) < 0) return false;
    const kind = this.chosenTargetKind(def);
    if (kind && this.targetCandidates(kind, player.index).length === 0) return false;
    return true;
  }

  /** Activate a Spell from the hand. `targetUid` is needed when the card targets a card. */
  activateFromHand(uid, slot, targetUid = null) {
    const player = this.active;
    const card = player.hand.find((c) => c.uid === uid);
    if (!card || !this.canActivateFromHand(card)) return false;
    if (player.spells[slot]) return false;
    const def = cardDef(card.defId);
    const kind = this.chosenTargetKind(def);
    if (kind && !targetUid) return false;
    player.hand.splice(player.hand.indexOf(card), 1);
    card.zone = 'spell';
    card.slot = slot;
    card.faceUp = true;
    card.setTurn = this.turn;
    player.spells[slot] = card;
    player.stats.cardsPlayed += 1;
    this.pushChain(player.index, card, targetUid);
    return true;
  }

  /** Set a Spell or Trap face down. */
  setSpellTrap(uid, slot) {
    const player = this.active;
    if (this.phase !== 'main' || this.pending || this.winner !== null) return false;
    const card = player.hand.find((c) => c.uid === uid);
    if (!card) return false;
    const def = cardDef(card.defId);
    if (def.kind !== 'spell' && def.kind !== 'trap') return false;
    if (player.spells[slot]) return false;
    player.hand.splice(player.hand.indexOf(card), 1);
    card.zone = 'spell';
    card.slot = slot;
    card.faceUp = false;
    card.position = 'set';
    card.setTurn = this.turn;
    player.spells[slot] = card;
    this.pushEvent({ kind: 'set', uid: card.uid, slot, player: player.index });
    this.pushLog(`${player.name} sets a card face down.`, player.index === 0 ? 'player' : 'opponent');
    return true;
  }

  /** Activate a face-up or set Spell/Trap already on the field (in the Main Phase). */
  activateSet(slot, targetUid = null) {
    const player = this.active;
    if (this.phase !== 'main' || this.pending || this.winner !== null) return false;
    const card = player.spells[slot];
    if (!card || card.faceUp) return false;
    if (card.setTurn >= this.turn) return false;
    const def = cardDef(card.defId);
    if (def.kind === 'trap' && def.trapType === 'counter') return false;
    const kind = this.chosenTargetKind(def);
    if (kind && !targetUid) return false;
    card.faceUp = true;
    player.stats.cardsPlayed += 1;
    this.pushChain(player.index, card, targetUid);
    return true;
  }

  // ------------------------------------------------------------------ the chain

  /** Start a chain with `card` as its first link, then give the opponent a response window. */
  pushChain(playerIndex, card, targetUid) {
    const def = cardDef(card.defId);
    const link = { uid: card.uid, defId: card.defId, controller: playerIndex, targetUid, negated: false };
    this.chain = [link];
    this.chainContext = { type: 'activation', by: playerIndex, cardName: def.name };
    this.pushEvent({ kind: 'activate', uid: card.uid, slot: card.slot, player: playerIndex, cardName: def.name, chain: 1 });
    this.pushLog(`${this.players[playerIndex].name} activates ${def.name}.`, playerIndex === 0 ? 'player' : 'opponent');
    this.chainResponder = 1 - playerIndex;
    this.chainActive = true;
    this.continueChain();
  }

  /** The response cards `player` may activate against the current chain context. */
  responseOptions(player, context) {
    const options = [];
    if (!context || player.index === context.by) return options;
    player.spells.forEach((card, slot) => {
      if (!card || card.faceUp) return;
      if (card.setTurn >= this.turn) return;
      const def = cardDef(card.defId);
      if (!def.response || !def.response.includes(context.type)) return;
      const kind = this.chosenTargetKind(def);
      if (kind && this.targetCandidates(kind, player.index).length === 0) return;
      options.push({ uid: card.uid, slot, name: def.name, needsTarget: kind !== null, targetKind: kind });
    });
    return options;
  }

  continueChain() {
    if (!this.chainActive) return;
    const playerIndex = this.chainResponder;
    const player = this.players[playerIndex];
    const options = this.responseOptions(player, this.chainContext);
    if (options.length === 0 || this.chain.length >= RULES.maxChain) {
      this.resolveChain();
      return;
    }
    const policy = this.policies[playerIndex];
    if (policy.human) {
      this.pending = { type: 'chain', options, context: this.chainContext };
      return;
    }
    const choice = policy.respond(this, playerIndex, options, this.chainContext);
    if (choice && choice.uid) {
      this.chainRespond(playerIndex, choice.uid, choice.targetUid ?? null);
    } else {
      this.resolveChain();
    }
  }

  /** Add a response link to the chain (used by a responding player). */
  chainRespond(playerIndex, uid, targetUid) {
    const player = this.players[playerIndex];
    let card = player.spells.find((c) => c && c.uid === uid);
    if (!card) card = player.hand.find((c) => c.uid === uid);
    if (!card) return;
    if (card.zone === 'hand') {
      const slot = this.freeSpellSlot(player);
      if (slot < 0) return;
      player.hand.splice(player.hand.indexOf(card), 1);
      card.zone = 'spell';
      card.slot = slot;
      player.spells[slot] = card;
    }
    card.faceUp = true;
    const def = cardDef(card.defId);
    const link = { uid, defId: card.defId, controller: playerIndex, targetUid, negated: false };
    this.chain.push(link);
    player.stats.cardsPlayed += 1;
    this.pushEvent({ kind: 'activate', uid, slot: card.slot, player: playerIndex, cardName: def.name, chain: this.chain.length });
    this.pushLog(`${player.name} chains ${def.name}.`, playerIndex === 0 ? 'player' : 'opponent');
    this.chainResponder = 1 - playerIndex;
    if (this.chain.length >= RULES.maxChain) this.resolveChain();
    else this.continueChain();
  }

  /** The human answers a chain prompt with a card. */
  respond(uid, targetUid = null) {
    if (!this.pending || this.pending.type !== 'chain') return false;
    this.pending = null;
    this.chainRespond(0, uid, targetUid);
    return true;
  }

  /** The human declines to respond; the chain resolves. */
  passResponse() {
    if (!this.pending || this.pending.type !== 'chain') return false;
    this.pending = null;
    this.resolveChain();
    return true;
  }

  resolveChain() {
    this.chainActive = false;
    const chain = this.chain;
    this.chain = [];
    for (let i = chain.length - 1; i >= 0; i -= 1) {
      const link = chain[i];
      const card = this.findByUid(link.uid);
      if (link.negated) {
        this.pushLog(`${cardDef(link.defId).name} is negated.`, 'system');
        if (card && card.zone === 'spell') this.toGraveyard(card);
        continue;
      }
      const def = cardDef(link.defId);
      this.runEffects(link.controller, card, def, 'activate', link.targetUid, chain, i);
      const continuous = def.spellType === 'continuous' || def.trapType === 'continuous';
      if (!continuous && card && card.zone === 'spell') this.toGraveyard(card);
    }
    const after = this.chainAfter;
    this.chainAfter = null;
    this.chainContext = null;
    if (after && this.winner === null) after();
  }

  // ------------------------------------------------------------------ effects

  runEffects(playerIndex, source, def, trigger, targetUid, chain = null, linkIndex = -1) {
    if (!def.effects || this.winner !== null) return;
    for (const effect of def.effects) {
      if (effect.on !== trigger) continue;
      for (const op of effect.ops) {
        this.runOp(op, { playerIndex, source, targetUid, chain, linkIndex });
        if (this.winner !== null) return;
      }
    }
  }

  autoMonsterTarget(player, strongest = true) {
    const monsters = player.monsters.filter(Boolean);
    if (monsters.length === 0) return null;
    return monsters.reduce((best, card) => {
      const score = this.effectiveAtk(card) + this.effectiveDef(card) / 2;
      if (!best) return card;
      const bestScore = this.effectiveAtk(best) + this.effectiveDef(best) / 2;
      return (strongest ? score > bestScore : score < bestScore) ? card : best;
    }, null);
  }

  runOp(op, ctx) {
    const player = this.players[ctx.playerIndex];
    const enemy = this.opponentOf(ctx.playerIndex);
    switch (op.op) {
      case 'damage':
        this.dealDamage(enemy, op.amount, 'effect');
        break;
      case 'selfDamage':
        this.dealDamage(player, op.amount, 'effect');
        break;
      case 'heal':
        this.heal(player, op.amount);
        break;
      case 'draw':
        this.drawCards(player, op.n);
        break;
      case 'discard': {
        for (let i = 0; i < op.n; i += 1) {
          if (enemy.hand.length === 0) break;
          const victim = enemy.hand.reduce((low, card) => (this.cardWeight(card) < this.cardWeight(low) ? card : low), enemy.hand[0]);
          enemy.hand.splice(enemy.hand.indexOf(victim), 1);
          this.toGraveyard(victim);
          this.pushLog(`${enemy.name} discards ${cardDef(victim.defId).name}.`, 'system');
        }
        break;
      }
      case 'destroy': {
        if (op.target === 'attacker') {
          const attacker = this.battle && this.findByUid(this.battle.attackerUid);
          this.destroyCard(attacker);
        } else if (op.target === 'chosenEnemyMonster') {
          const chosen = ctx.targetUid ? this.findByUid(ctx.targetUid) : null;
          this.destroyCard(chosen && chosen.zone === 'monster' && chosen.controller === enemy.index ? chosen : this.autoMonsterTarget(enemy));
        } else if (op.target === 'chosenEnemySpell') {
          const chosen = ctx.targetUid ? this.findByUid(ctx.targetUid) : null;
          this.destroyCard(chosen && chosen.zone === 'spell' && chosen.controller === enemy.index ? chosen : enemy.spells.find(Boolean));
        } else if (op.target === 'allEnemyMonsters') {
          for (const card of this.monstersOf(enemy)) this.destroyCard(card);
        }
        break;
      }
      case 'banish': {
        if (op.target === 'attacker') {
          const attacker = this.battle && this.findByUid(this.battle.attackerUid);
          this.toBanished(attacker);
        } else if (op.target === 'chosenEnemyMonster') {
          const chosen = ctx.targetUid ? this.findByUid(ctx.targetUid) : null;
          this.toBanished(chosen && chosen.zone === 'monster' && chosen.controller === enemy.index ? chosen : this.autoMonsterTarget(enemy));
        }
        break;
      }
      case 'boostAtk':
      case 'boostDef': {
        const delta = op.amount;
        const permanent = op.duration === 'permanent';
        const key = op.op === 'boostAtk' ? 'atkBonus' : 'defBonus';
        const turnKey = op.op === 'boostAtk' ? 'turnAtk' : 'turnDef';
        const apply = (card) => {
          if (!card) return;
          if (permanent) card[key] += delta;
          else card[turnKey] += delta;
          this.pushEvent({ kind: 'boost', uid: card.uid, slot: card.slot, zone: card.zone, player: card.controller });
        };
        if (op.target === 'self') apply(ctx.source);
        else if (op.target === 'chosen') {
          const chosen = ctx.targetUid ? this.findByUid(ctx.targetUid) : null;
          apply(chosen && chosen.zone === 'monster' && chosen.controller === player.index ? chosen : this.autoMonsterTarget(player));
        } else if (op.target === 'allSelf') {
          for (const card of this.faceUpMonstersOf(player)) apply(card);
        }
        break;
      }
      case 'specialSummon': {
        const pool = op.from === 'deck' ? player.deck : player.hand;
        const monsters = pool.filter((card) => cardDef(card.defId).kind === 'monster');
        if (monsters.length === 0) break;
        const strongest = monsters.reduce((best, card) => (this.cardWeight(card) > this.cardWeight(best) ? card : best), monsters[0]);
        const slot = this.freeMonsterSlot(player);
        if (slot < 0) break;
        if (op.from === 'deck') player.deck.splice(player.deck.indexOf(strongest), 1);
        this.placeMonster(strongest, player, slot, 'attack', true);
        this.pushLog(`${player.name} Special Summons ${cardDef(strongest.defId).name}.`, player.index === 0 ? 'player' : 'opponent');
        player.stats.summons += 1;
        this.summonEffects(strongest, player);
        break;
      }
      case 'negateAttack':
        if (this.battle) this.battle.attackNegated = true;
        break;
      case 'preventBattleDamage':
        if (this.battle) this.battle.damagePrevented = true;
        break;
      case 'negateActivation':
        if (ctx.chain && ctx.linkIndex > 0) ctx.chain[ctx.linkIndex - 1].negated = true;
        break;
      default:
        break;
    }
  }

  cardWeight(card) {
    const def = cardDef(card.defId);
    if (def.kind === 'monster' || def.kind === 'ascendant') return this.effectiveAtk(card) + this.effectiveDef(card) / 2;
    return def.kind === 'spell' ? 950 : 800;
  }

  // ------------------------------------------------------------------ battle

  /** Can this monster attack right now? */
  canAttack(slot) {
    const player = this.active;
    const card = player.monsters[slot];
    if (this.phase !== 'battle' || this.turn === 1 || this.pending || this.winner !== null) return false;
    if (!card || !card.faceUp || card.position !== 'attack' || card.hasAttacked) return false;
    return true;
  }

  /** The targets a monster may attack: enemy monster slots, or null for a direct attack. */
  attackTargets(slot) {
    if (!this.canAttack(slot)) return [];
    const attacker = this.active.monsters[slot];
    const enemy = this.inactive;
    const targets = enemy.monsters.map((card, index) => (card ? index : -1)).filter((index) => index >= 0);
    if (targets.length === 0 || cardDef(attacker.defId).static?.direct) return [null, ...targets];
    return targets;
  }

  declareAttack(attackerSlot, defenderSlot) {
    if (!this.attackTargets(attackerSlot).includes(defenderSlot)) return false;
    const attacker = this.active.monsters[attackerSlot];
    attacker.hasAttacked = true;
    const defender = defenderSlot === null ? null : this.inactive.monsters[defenderSlot];
    this.battle = {
      attackerUid: attacker.uid,
      defenderUid: defender ? defender.uid : null,
      direct: !defender,
      attackNegated: false,
      damagePrevented: false,
    };
    this.pushEvent({
      kind: 'attack',
      attackerUid: attacker.uid,
      attackerSlot,
      defenderUid: defender ? defender.uid : null,
      defenderSlot,
      player: this.activeIndex,
    });
    const targetName = defender ? cardDef(defender.defId).name : 'a direct attack';
    this.pushLog(`${this.active.name}'s ${cardDef(attacker.defId).name} attacks ${targetName}.`, this.activeIndex === 0 ? 'player' : 'opponent');
    this.chainAfter = () => this.resolveAttack();
    this.openResponseWindow({ type: 'attack', by: this.activeIndex }, 1 - this.activeIndex);
    return true;
  }

  openResponseWindow(context, responder) {
    this.chainContext = context;
    this.chainResponder = responder;
    this.chain = [];
    this.chainActive = true;
    this.continueChain();
  }

  resolveAttack() {
    const battle = this.battle;
    this.battle = null;
    if (!battle || this.winner !== null) return;
    const attacker = this.findByUid(battle.attackerUid);
    if (!attacker || attacker.zone !== 'monster' || battle.attackNegated) return;
    const attackerPlayer = this.players[attacker.controller];
    const defenderPlayer = this.opponentOf(attacker.controller);
    if (battle.direct) {
      if (!battle.damagePrevented) this.dealDamage(defenderPlayer, this.effectiveAtk(attacker), 'battle');
      return;
    }
    const defender = this.findByUid(battle.defenderUid);
    if (!defender || defender.zone !== 'monster') return;
    if (!defender.faceUp) {
      defender.faceUp = true;
      this.pushEvent({ kind: 'reveal', uid: defender.uid, slot: defender.slot, player: defender.controller });
    }
    const attackerAtk = this.effectiveAtk(attacker);
    if (defender.position === 'attack') {
      const defenderAtk = this.effectiveAtk(defender);
      if (attackerAtk > defenderAtk) {
        if (!battle.damagePrevented) this.dealDamage(defenderPlayer, attackerAtk - defenderAtk, 'battle');
        this.destroyCard(defender);
        this.afterBattleWin(attacker);
      } else if (attackerAtk < defenderAtk) {
        if (!battle.damagePrevented) this.dealDamage(attackerPlayer, defenderAtk - attackerAtk, 'battle');
        this.destroyCard(attacker);
      } else {
        this.destroyCard(defender);
        this.destroyCard(attacker);
      }
    } else {
      const defenderDef = this.effectiveDef(defender);
      if (attackerAtk > defenderDef) {
        const piercing = cardDef(attacker.defId).static?.pierce;
        if (piercing && !battle.damagePrevented) this.dealDamage(defenderPlayer, attackerAtk - defenderDef, 'battle');
        this.destroyCard(defender);
        this.afterBattleWin(attacker);
      } else if (attackerAtk < defenderDef) {
        if (!battle.damagePrevented) this.dealDamage(attackerPlayer, defenderDef - attackerAtk, 'battle');
      } else {
        this.pushLog('The attack is stopped: equal power.', 'system');
      }
    }
  }

  afterBattleWin(attacker) {
    if (!attacker || attacker.zone !== 'monster') return;
    this.runEffects(attacker.controller, attacker, cardDef(attacker.defId), 'battleWon', null);
  }

  // ------------------------------------------------------------------ turn flow

  advancePhase() {
    if (this.pending || this.winner !== null) return false;
    if (this.phase === 'main') {
      this.phase = this.turn === 1 ? 'end' : 'battle';
      this.pushLog(this.phase === 'battle' ? 'Battle Phase.' : 'End Phase.', 'system');
      if (this.phase === 'end') this.endTurn();
      return true;
    }
    if (this.phase === 'battle') {
      this.phase = 'end';
      this.pushLog('End Phase.', 'system');
      this.endTurn();
      return true;
    }
    return false;
  }

  endTurn() {
    if (this.winner !== null) return;
    const player = this.active;
    if (player.hand.length > RULES.handLimit) {
      const policy = this.policies[player.index];
      if (policy.human) {
        this.pending = { type: 'discard', count: player.hand.length - RULES.handLimit };
        return;
      }
      while (player.hand.length > RULES.handLimit) {
        const worst = player.hand.reduce((low, card) => (this.cardWeight(card) < this.cardWeight(low) ? card : low), player.hand[0]);
        player.hand.splice(player.hand.indexOf(worst), 1);
        this.toGraveyard(worst);
      }
    }
    this.finishEndTurn();
  }

  /** The human chose which cards to discard for the hand limit. */
  discardForHandLimit(uids) {
    const player = this.active;
    if (!this.pending || this.pending.type !== 'discard') return false;
    const cards = player.hand.filter((card) => uids.includes(card.uid));
    if (cards.length !== this.pending.count) return false;
    for (const card of cards) {
      player.hand.splice(player.hand.indexOf(card), 1);
      this.toGraveyard(card);
    }
    this.pending = null;
    this.finishEndTurn();
    return true;
  }

  finishEndTurn() {
    for (const player of this.players) {
      for (const card of [...player.monsters, ...player.spells]) {
        if (!card) continue;
        card.turnAtk = 0;
        card.turnDef = 0;
      }
    }
    this.pending = null;
    this.activeIndex = 1 - this.activeIndex;
    this.turn += 1;
    this.beginTurn();
  }

  // ------------------------------------------------------------------ queries for the UI and the bot

  /** A quick read of the board for the view and the bot: totals and threats. */
  boardSummary(index) {
    const player = this.players[index];
    return {
      lp: player.lp,
      hand: player.hand.length,
      deck: player.deck.length,
      monsters: this.monstersOf(player).length,
      attack: this.monstersOf(player).reduce((sum, card) => sum + this.effectiveAtk(card), 0),
      spells: player.spells.filter(Boolean).length,
    };
  }
}
