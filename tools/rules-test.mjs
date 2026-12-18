// Rules regression tests: they drive the real engine (no DOM) through the public action
// API and through full bot games, and assert the duel's invariants. Usage:
//   node tools/rules-test.mjs
// Exit code 0 means every test passed; a failing test prints its assertion and exits 1.

import { Duel, resetCardUids } from '../game/src/engine.js';
import { makeBot, performBotAction } from '../game/src/bot.js';
import { OPPONENT_DECK, PLAYER_DECK } from '../game/src/decks.js';
import { makeRng } from '../game/src/random.js';
import { RULES } from '../game/src/config.js';
import { cardDef } from '../game/src/cards.js';

let passed = 0;
const failures = [];
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}: ${error.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message ?? 'assertion failed');
}

function fresh(seed = 1, first = 0, decks = [PLAYER_DECK, OPPONENT_DECK]) {
  resetCardUids();
  const duel = new Duel({
    decks,
    rng: makeRng(seed * 2654435761),
    first,
    names: ['Kaelen', 'Mirelle'],
    policies: [makeBot('normal', makeRng(seed * 7 + 1)), makeBot('normal', makeRng(seed * 13 + 5))],
  });
  duel.start();
  return duel;
}

/** Play a whole duel with both bots; returns the finished engine. */
function playOut(duel, cap = 4000) {
  let guard = 0;
  while (duel.winner === null && guard < cap) {
    guard += 1;
    assert(!duel.pending, `unexpected pending prompt: ${duel.pending?.type}`);
    const index = duel.activeIndex;
    if (duel.phase === 'main' || duel.phase === 'battle') {
      const action = duel.policies[index].act(duel, index);
      if (action.type === 'phase') duel.advancePhase();
      else if (!performBotAction(duel, action)) duel.advancePhase();
    } else {
      duel.advancePhase();
    }
  }
  return duel;
}

test('a duel is deterministic for a seed', () => {
  const a = playOut(fresh(7));
  const b = playOut(fresh(7));
  assert(a.winner === b.winner, 'the same seed must pick the same winner');
  assert(a.turn === b.turn, 'the same seed must run the same number of turns');
  assert(a.log.map((e) => e.text).join('|') === b.log.map((e) => e.text).join('|'), 'the same seed must write the same log');
});

test('full games keep every board invariant', () => {
  let games = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    const duel = playOut(fresh(seed));
    games += 1;
    assert(duel.winner === 0 || duel.winner === 1, `seed ${seed}: a finished game has a winner`);
    for (const player of duel.players) {
      assert(Number.isFinite(player.lp), `seed ${seed}: Life Points are a number`);
      assert(player.monsters.length === RULES.monsterZones, `seed ${seed}: monster zones stay fixed`);
      assert(player.spells.length === RULES.spellZones, `seed ${seed}: spell zones stay fixed`);
      assert(player.monsters.filter(Boolean).length <= RULES.monsterZones, `seed ${seed}: no monster overflows its zones`);
      assert(player.spells.filter(Boolean).length <= RULES.spellZones, `seed ${seed}: no spell overflows its zones`);
      assert(player.hand.length <= RULES.handLimit, `seed ${seed}: the hand limit is enforced`);
    }
  }
  assert(games === 30, 'all seeds ran');
});

/** The first seed whose opening hand holds a card matching `predicate`. */
function seedWith(predicate, maxSeed = 60) {
  for (let seed = 1; seed <= maxSeed; seed += 1) {
    const duel = fresh(seed);
    const player = duel.players[duel.activeIndex];
    if (player.hand.some((card) => predicate(card, duel))) return duel;
  }
  throw new Error(`no opening hand within ${maxSeed} seeds held the card this test needs`);
}

test('one Normal Summon per turn', () => {
  const duel = seedWith((card) => cardDef(card.defId).kind === 'monster' && (cardDef(card.defId).level ?? 0) <= 4);
  const player = duel.players[duel.activeIndex];
  const low = player.hand.find((card) => cardDef(card.defId).kind === 'monster' && (cardDef(card.defId).level ?? 0) <= 4);
  assert(duel.normalSummon(low.uid, duel.freeMonsterSlot(player)), 'the first summon lands');
  const second = player.hand.find((card) => cardDef(card.defId).kind === 'monster' && (cardDef(card.defId).level ?? 0) <= 4);
  if (second) assert(!duel.normalSummon(second.uid, duel.freeMonsterSlot(player)), 'the second summon is refused');
});

test('a Level 5+ monster needs its tribute', () => {
  const duel = seedWith((card, d) => cardDef(card.defId).kind === 'monster' && d.neededTributes(card) > 0);
  const player = duel.players[duel.activeIndex];
  const big = player.hand.find((card) => cardDef(card.defId).kind === 'monster' && duel.neededTributes(card) > 0);
  assert(!duel.normalSummon(big.uid, duel.freeMonsterSlot(player), []), 'a Tribute Summon without tributes is refused');
});

test('attacks only in the Battle Phase', () => {
  const duel = fresh(5);
  const player = duel.players[duel.activeIndex];
  const slot = player.monsters.findIndex(Boolean);
  assert(duel.phase === 'main', 'a turn opens in the Main Phase');
  assert(slot < 0 || !duel.declareAttack(slot, null), 'no attack in the Main Phase');
});

test('a Set card waits one turn', () => {
  const duel = seedWith((card) => cardDef(card.defId).kind === 'trap');
  const player = duel.players[duel.activeIndex];
  const trap = player.hand.find((card) => cardDef(card.defId).kind === 'trap');
  const slot = duel.freeSpellSlot(player);
  assert(duel.setSpellTrap(trap.uid, slot), 'the Trap is Set');
  assert(!duel.activateSet(slot), 'a Trap Set this turn cannot be activated yet');
});

test('a direct attack is offered exactly when the enemy field is empty', () => {
  let checked = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    const duel = fresh(seed);
    let guard = 0;
    while (duel.winner === null && guard < 4000) {
      guard += 1;
      const index = duel.activeIndex;
      if (duel.phase === 'battle') {
        const enemy = duel.players[1 - index];
        for (let slot = 0; slot < RULES.monsterZones; slot += 1) {
          if (!duel.canAttack(slot)) continue;
          const targets = duel.attackTargets(slot);
          const direct = targets.includes(null);
          const canGoDirect = Boolean(enemy.monsters.every((card) => !card) || cardDef(duel.active.monsters[slot].defId).static?.direct);
          assert(direct === canGoDirect, `seed ${seed}: direct attack offered ${direct} but allowed ${canGoDirect}`);
          checked += 1;
        }
      }
      if (duel.phase === 'main' || duel.phase === 'battle') {
        const action = duel.policies[index].act(duel, index);
        if (action.type === 'phase') duel.advancePhase();
        else if (!performBotAction(duel, action)) duel.advancePhase();
      } else {
        duel.advancePhase();
      }
    }
  }
  assert(checked > 20, `the scan saw enough battle states (${checked})`);
});

test('an empty deck loses the duel', () => {
  const tiny = { name: 'Tiny', main: Array(5).fill('ember-squire'), extra: [] };
  const duel = fresh(9, 0, [tiny, tiny]);
  playOut(duel, 200);
  assert(duel.winner !== null, 'the duel ends');
  assert(duel.winReason === 'deck-out', `expected a deck-out, got ${duel.winReason}`);
});

test('zero Life Points loses the duel', () => {
  const duel = fresh(10);
  duel.dealDamage(duel.players[0], duel.players[0].lp, 'effect');
  assert(duel.winner === 1, 'the other duelist wins when Life Points reach zero');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
