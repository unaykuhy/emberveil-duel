// The opponent's policy. A bot plays through exactly the same public actions as the
// player - summon, set, activate, ascend, attack, respond - so a bot game is a real game.
// Three presets differ in how often they blunder, whether they save Traps for a real
// threat, and whether they count lethal damage before attacking.

import { cardDef, tributeCost } from './cards.js';
import { DIFFICULTIES } from './decks.js';

/** Apply one abstract action returned by a bot's act() to the duel. */
export function performBotAction(duel, action) {
  switch (action.type) {
    case 'summon':
      return duel.normalSummon(action.uid, action.slot, action.tributes ?? []);
    case 'setMonster':
      return duel.setMonster(action.uid, action.slot);
    case 'activate':
      return duel.activateFromHand(action.uid, action.slot, action.targetUid ?? null);
    case 'setSpell':
      return duel.setSpellTrap(action.uid, action.slot);
    case 'activateSet':
      return duel.activateSet(action.slot, action.targetUid ?? null);
    case 'flip':
      return duel.flipSummon(action.slot);
    case 'position':
      return duel.changePosition(action.slot);
    case 'ascend':
      return duel.ascend(action.extraUid, action.tributes);
    case 'attack':
      return duel.declareAttack(action.slot, action.target);
    default:
      return false;
  }
}

/** How threatening a card on the field is: attack plus defence plus its rules text. */
function threat(duel, card) {
  return duel.effectiveAtk(card) + duel.effectiveDef(card) / 2;
}

/** The damage an attack would deal to the bot, for deciding whether to answer it. */
function incomingDamage(duel, attacker) {
  const atk = duel.effectiveAtk(attacker);
  const defender = duel.players[attacker.controller === 0 ? 1 : 0];
  return Math.min(atk, defender.lp);
}

/** Make a bot policy for one of the DIFFICULTIES presets. */
export function makeBot(difficultyKey = 'normal', rng) {
  const preset = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.normal;
  const roll = () => (rng ? rng() : 0.5);
  const blunder = (chance) => roll() < chance;

  /** The strongest monster the player can put on the field this turn, with its Tributes. */
  function bestSummon(duel, player) {
    if (!duel.canNormalSummon(player)) return null;
    const free = duel.freeMonsterSlot(player);
    if (free < 0) return null;
    const own = duel.monstersOf(player);
    let best = null;
    for (const card of player.hand) {
      const def = cardDef(card.defId);
      if (def.kind !== 'monster') continue;
      const cost = tributeCost(def.level);
      if (own.length < cost) continue;
      // Tributing a monster for a bigger one is worth it only when the gain is real.
      const tributeSlots = player.monsters
        .map((m, slot) => ({ m, slot }))
        .filter((entry) => entry.m)
        .sort((a, b) => duel.effectiveAtk(a.m) - duel.effectiveAtk(b.m))
        .slice(0, cost)
        .map((entry) => entry.slot);
      const tributePower = tributeSlots.reduce((sum, slot) => sum + duel.effectiveAtk(player.monsters[slot]), 0);
      const score = def.atk + (def.effects ? 350 : 0) - tributePower;
      if (cost > 0 && score < 100) continue;
      if (!best || score > best.score) {
        best = { card, slot: free, tributes: tributeSlots, score, targetKind: duel.chosenTargetKind(def) };
      }
    }
    return best;
  }

  function summonTarget(duel, player, kind) {
    if (!kind) return null;
    const candidates = duel.targetCandidates(kind, player.index);
    if (candidates.length === 0) return null;
    if (kind === 'enemySpell') return candidates[0].uid;
    const enemy = duel.players[1 - player.index];
    const best = candidates.reduce((top, entry) => {
      if (!top) return entry;
      return threat(duel, entry.card) > threat(duel, top.card) ? entry : top;
    }, null);
    return best ? best.uid : enemy.monsters.find(Boolean)?.uid ?? null;
  }

  /** One action of the Main Phase, or null when there is nothing left worth doing. */
  function mainAction(duel, player) {
    const enemy = duel.players[1 - player.index];

    // 1. Ascend when it is affordable.
    const ascends = duel.ascendOptions(player);
    if (ascends.length > 0 && !blunder(preset.blunder)) {
      const option = ascends[0];
      return { type: 'ascend', extraUid: option.extraUid, tributes: option.slots.slice(0, 2) };
    }

    // 2. Summon the best monster.
    const summon = bestSummon(duel, player);
    if (summon && (!blunder(preset.blunder) || roll() < 0.5)) {
      return {
        type: 'summon',
        uid: summon.card.uid,
        slot: summon.slot,
        tributes: summon.tributes,
        targetUid: summonTarget(duel, player, summon.targetKind),
      };
    }

    // 3. Set every Trap (and Quick-Play) that fits, one per action.
    if (duel.freeSpellSlot(player) >= 0) {
      const settable = player.hand.find((card) => {
        const def = cardDef(card.defId);
        return def.kind === 'trap' || (def.kind === 'spell' && def.spellType === 'quick');
      });
      if (settable) return { type: 'setSpell', uid: settable.uid, slot: duel.freeSpellSlot(player) };
    }

    // 4. Play a useful Spell.
    for (const card of player.hand) {
      const def = cardDef(card.defId);
      if (def.kind !== 'spell' || def.spellType !== 'normal') continue;
      if (!duel.canActivateFromHand(card)) continue;
      if (def.effects?.some((effect) => effect.ops.some((op) => op.op === 'damage')) && enemy.lp > 1800 && blunder(0.5)) continue;
      const slot = duel.freeSpellSlot(player);
      if (slot < 0) break;
      return { type: 'activate', uid: card.uid, slot, targetUid: summonTarget(duel, player, duel.chosenTargetKind(def)) };
    }

    // 5. Turn weak monsters to Defence.
    for (let slot = 0; slot < player.monsters.length; slot += 1) {
      const card = player.monsters[slot];
      if (!card || !card.faceUp || card.position !== 'attack' || card.hasAttacked) continue;
      if (duel.effectiveAtk(card) < 1100 && !card.positionChanged && card.summonedTurn !== duel.turn) {
        return { type: 'position', slot };
      }
    }
    return null;
  }

  /** The best attack available, or null. */
  function bestAttack(duel, player) {
    const enemy = duel.players[1 - player.index];
    let best = null;
    const lethalNow = preset.lookahead && directLethal(duel, player);
    for (let slot = 0; slot < player.monsters.length; slot += 1) {
      if (!duel.canAttack(slot)) continue;
      const attacker = player.monsters[slot];
      const atk = duel.effectiveAtk(attacker);
      for (const target of duel.attackTargets(slot)) {
        let score = 0;
        if (target === null) {
          score = Math.min(atk, enemy.lp) + (atk >= enemy.lp ? 1000 : 0);
          if (lethalNow) score += 5000;
        } else {
          const defender = enemy.monsters[target];
          const def = duel.effectiveDef(defender);
          const dAtk = duel.effectiveAtk(defender);
          if (defender.position === 'attack') {
            if (atk > dAtk) score = 400 + (atk - dAtk) + threat(duel, defender);
            else if (atk === dAtk) score = 150 + threat(duel, defender) / 2;
            else score = -200 - (dAtk - atk);
          } else if (atk > def) {
            score = 300 + threat(duel, defender);
          } else if (atk === def) {
            score = 40;
          } else {
            score = -150;
          }
        }
        if (score > 0 && (!best || score > best.score)) best = { slot, target, score };
      }
    }
    return best;
  }

  /** Would every monster attacking directly end the duel this turn? */
  function directLethal(duel, player) {
    const enemy = duel.players[1 - player.index];
    if (duel.monstersOf(enemy).length > 0) return false;
    let total = 0;
    for (let slot = 0; slot < player.monsters.length; slot += 1) {
      if (duel.canAttack(slot)) total += duel.effectiveAtk(player.monsters[slot]);
    }
    return total >= enemy.lp;
  }

  /** Every legal attack, for the Apprentice's careless choices. */
  function allAttacks(duel, player) {
    const list = [];
    for (let slot = 0; slot < player.monsters.length; slot += 1) {
      if (!duel.canAttack(slot)) continue;
      for (const target of duel.attackTargets(slot)) list.push({ slot, target });
    }
    return list;
  }

  return {
    human: false,
    preset,
    /** The next action for the active player, or {type:'pass'} when done. */
    act(duel, playerIndex) {
      const player = duel.players[playerIndex];
      if (duel.phase === 'main') {
        // The Apprentice sometimes loses the thread and ends the turn early.
        if (preset.key === 'easy' && roll() < 0.22) return { type: 'phase' };
        const action = mainAction(duel, player);
        if (action) return action;
        return { type: 'phase' };
      }
      if (duel.phase === 'battle') {
        const attack = bestAttack(duel, player);
        // The Apprentice often swings at whatever it can reach, even a losing battle.
        if (preset.key === 'easy' && roll() < 0.45) {
          const options = allAttacks(duel, player);
          if (options.length > 0) return { type: 'attack', ...options[Math.floor(roll() * options.length)] };
        }
        if (!attack) return { type: 'phase' };
        if (blunder(preset.blunder) && attack.score < 600) return { type: 'phase' };
        return { type: 'attack', slot: attack.slot, target: attack.target };
      }
      return { type: 'phase' };
    },
    /** Answer a chain window: a card to activate, or null to pass. */
    respond(duel, playerIndex, options, context) {
      if (options.length === 0) return null;
      const player = duel.players[playerIndex];
      const enemy = duel.players[1 - playerIndex];
      const pickOption = (predicate) => options.find((option) => predicate(option)) ?? null;
      const withTarget = (option) => {
        if (!option.needsTarget) return { uid: option.uid };
        const candidates = duel.targetCandidates(option.targetKind, playerIndex);
        if (candidates.length === 0) return null;
        const chosen = candidates.reduce((top, entry) => (!top || threat(duel, entry.card) > threat(duel, top.card) ? entry : top), null);
        return { uid: option.uid, targetUid: chosen.uid };
      };
      if (context.type === 'attack') {
        const attacker = duel.battle ? duel.findByUid(duel.battle.attackerUid) : null;
        const damage = attacker ? incomingDamage(duel, attacker) : 0;
        const serious = damage >= (preset.key === 'master' ? 800 : 1200) || (attacker && damage >= player.lp / 2);
        // The Apprentice fires its Traps at random moments.
        if (preset.key === 'easy' && options.length > 0 && roll() < 0.5) return withTarget(options[Math.floor(roll() * options.length)]);
        const veil = pickOption((option) => option.name === 'Mirror Veil');
        if (veil && (serious || !preset.holdsTraps || blunder(0.7))) return withTarget(veil);
        const reprisal = pickOption((option) => option.name === 'Hollow Reprisal');
        if (reprisal && (serious || !preset.holdsTraps)) return withTarget(reprisal);
        const barrier = pickOption((option) => option.name === 'Tidal Barrier');
        if (barrier && damage > 0 && player.lp <= damage + 500) return withTarget(barrier);
        const snare = pickOption((option) => option.name === 'Ember Snare');
        if (snare && (enemy.lp <= 600 || !preset.holdsTraps)) return withTarget(snare);
        if (preset.key === 'easy' && options.length > 0 && roll() < 0.4) return withTarget(options[0]);
        return null;
      }
      // Activation context: counter a big Spell/Trap, or punish it.
      const judgment = pickOption((option) => option.name === 'Lumen Judgment');
      if (judgment && (!preset.holdsTraps || blunder(0.35))) return withTarget(judgment);
      const retort = pickOption((option) => option.name === 'Cinder Retort');
      if (retort && (enemy.lp <= 700 || roll() < 0.3)) return withTarget(retort);
      return null;
    },
    /** Which cards to drop when over the hand limit. */
    discard(duel, playerIndex, count) {
      const player = duel.players[playerIndex];
      return [...player.hand]
        .sort((a, b) => duel.cardWeight(a) - duel.cardWeight(b))
        .slice(0, count)
        .map((card) => card.uid);
    },
  };
}
