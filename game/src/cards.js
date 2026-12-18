// The Emberveil card database. Every card is a plain record: its printed stats, its rules
// text and its effects as data. The engine reads the effects, the art registry draws the
// picture named by `art`, and nothing here touches the DOM.
//
// Effect records: { on, ops: [...] } where `on` is one of
//   summon      - this monster was summoned face up
//   activate    - this spell/trap was activated
//   destroyed   - this card was destroyed
//   battleWon   - this monster destroyed a monster by battle
// and each op is one of
//   damage / selfDamage / heal / draw / discard
//   destroy    (target chosenEnemyMonster | chosenEnemySpell | attacker | allEnemyMonsters)
//   banish     (target chosenEnemyMonster | attacker)
//   boostAtk / boostDef  (target self | chosen | allSelf, duration turn | permanent)
//   specialSummon (from hand | deck, the strongest monster there)
//   negateAttack / preventBattleDamage / negateActivation

import { RULES } from './config.js';

const M = (id, name, sigil, level, atk, def, rarity, text, art, extra = {}) => ({
  id, name, kind: 'monster', sigil, level, atk, def, rarity, text, art, ...extra,
});

const S = (id, name, spellType, rarity, text, art, extra = {}) => ({
  id, name, kind: 'spell', spellType, rarity, text, art, ...extra,
});

const T = (id, name, trapType, rarity, text, art, extra = {}) => ({
  id, name, kind: 'trap', trapType, rarity, text, art, ...extra,
});

const A = (id, name, sigil, atk, def, rarity, text, art, extra = {}) => ({
  id, name, kind: 'ascendant', sigil, level: 9, atk, def, rarity, text, art, ...extra,
});

/** All cards, by id. */
export const CARDS = {};

for (const card of [
  // ---------------------------------------------------------------- Ember
  M('ember-squire', 'Ember Squire', 'EMBER', 3, 1200, 800, 'common',
    'When summoned: deal 300 damage to your opponent.',
    'emberSquire',
    { effects: [{ on: 'summon', ops: [{ op: 'damage', amount: 300 }] }] }),
  M('cinder-hound', 'Cinder Hound', 'EMBER', 4, 1600, 1000, 'common',
    'Piercing: when it attacks a Defence monster, the difference is dealt as damage.',
    'cinderHound', { static: { pierce: true } }),
  M('ashwing-falcon', 'Ashwing Falcon', 'EMBER', 4, 1500, 1100, 'rare',
    'Can attack your opponent directly even while they control monsters.',
    'ashwingFalcon', { static: { direct: true } }),
  M('magma-colossus', 'Magma Colossus', 'EMBER', 6, 2300, 1800, 'rare',
    'Requires 1 Tribute. When summoned: destroy 1 of your opponent\'s Spell/Trap cards.',
    'magmaColossus',
    { effects: [{ on: 'summon', ops: [{ op: 'destroy', target: 'chosenEnemySpell' }] }] }),
  M('solflare-drake', 'Solflare Drake', 'EMBER', 8, 3000, 2400, 'legend',
    'Requires 2 Tributes. When summoned: deal 800 damage to your opponent.',
    'solflareDrake',
    { effects: [{ on: 'summon', ops: [{ op: 'damage', amount: 800 }] }] }),

  // ---------------------------------------------------------------- Tide
  M('tidecaller-nai', 'Tidecaller Nai', 'TIDE', 3, 1100, 900, 'common',
    'When summoned: draw 1 card.',
    'tidecallerNai',
    { effects: [{ on: 'summon', ops: [{ op: 'draw', n: 1 }] }] }),
  M('coral-sentinel', 'Coral Sentinel', 'TIDE', 4, 1600, 1500, 'common',
    'When destroyed: gain 600 Life Points.',
    'coralSentinel',
    { effects: [{ on: 'destroyed', ops: [{ op: 'heal', amount: 600 }] }] }),
  M('abyssal-kraken', 'Abyssal Kraken', 'TIDE', 7, 2600, 2000, 'epic',
    'Requires 2 Tributes. When summoned: destroy 1 of your opponent\'s monsters.',
    'abyssalKraken',
    { effects: [{ on: 'summon', ops: [{ op: 'destroy', target: 'chosenEnemyMonster' }] }] }),
  M('mistral-nymph', 'Mistral Nymph', 'TIDE', 4, 1300, 1600, 'common',
    'When summoned: gain 400 Life Points.',
    'mistralNymph',
    { effects: [{ on: 'summon', ops: [{ op: 'heal', amount: 400 }] }] }),

  // ---------------------------------------------------------------- Verdant
  M('thornback-dryad', 'Thornback Dryad', 'VERDANT', 3, 900, 1200, 'common',
    'When summoned: this card gains 300 ATK, permanently.',
    'thornbackDryad',
    { effects: [{ on: 'summon', ops: [{ op: 'boostAtk', amount: 300, target: 'self', duration: 'permanent' }] }] }),
  M('verdant-warden', 'Verdant Warden', 'VERDANT', 5, 2000, 1700, 'rare',
    'Requires 1 Tribute. Your other monsters gain 200 ATK.',
    'verdantWarden', { static: { allyAtk: 200 } }),
  M('twinsoul-chimera', 'Twinsoul Chimera', 'VERDANT', 6, 2100, 1900, 'rare',
    'Requires 1 Tribute. Gains 200 ATK for each other monster you control.',
    'twinsoulChimera', { static: { atkPerAlly: 200 } }),

  // ---------------------------------------------------------------- Hollow
  M('hollow-wisp', 'Hollow Wisp', 'HOLLOW', 2, 600, 400, 'common',
    'When destroyed: draw 1 card.',
    'hollowWisp',
    { effects: [{ on: 'destroyed', ops: [{ op: 'draw', n: 1 }] }] }),
  M('void-reaper', 'Void Reaper', 'HOLLOW', 6, 2200, 1600, 'rare',
    'Requires 1 Tribute. When it destroys a monster by battle: your opponent discards 1 card.',
    'voidReaper',
    { effects: [{ on: 'battleWon', ops: [{ op: 'discard', n: 1 }] }] }),
  M('gravebound-shade', 'Gravebound Shade', 'HOLLOW', 4, 1400, 1800, 'common',
    'When destroyed: deal 300 damage to your opponent.',
    'graveboundShade',
    { effects: [{ on: 'destroyed', ops: [{ op: 'damage', amount: 300 }] }] }),

  // ---------------------------------------------------------------- Lumen
  M('lumen-acolyte', 'Lumen Acolyte', 'LUMEN', 3, 1000, 1000, 'common',
    'When summoned: gain 300 Life Points.',
    'lumenAcolyte',
    { effects: [{ on: 'summon', ops: [{ op: 'heal', amount: 300 }] }] }),
  M('radiant-seraph', 'Radiant Seraph', 'LUMEN', 7, 2500, 2100, 'epic',
    'Requires 2 Tributes. When summoned: destroy 1 of your opponent\'s monsters.',
    'radiantSeraph',
    { effects: [{ on: 'summon', ops: [{ op: 'destroy', target: 'chosenEnemyMonster' }] }] }),
  M('emberveil-herald', 'Emberveil Herald', 'LUMEN', 5, 1900, 1500, 'rare',
    'Requires 1 Tribute. When summoned: draw 1 card.',
    'emberveilHerald',
    { effects: [{ on: 'summon', ops: [{ op: 'draw', n: 1 }] }] }),

  // ---------------------------------------------------------------- Spells
  S('emberlash-bolt', 'Emberlash Bolt', 'normal', 'common',
    'Deal 800 damage to your opponent.',
    'emberlashBolt',
    { effects: [{ on: 'activate', ops: [{ op: 'damage', amount: 800 }] }] }),
  S('tidal-renewal', 'Tidal Renewal', 'normal', 'common',
    'Gain 1200 Life Points.',
    'tidalRenewal',
    { effects: [{ on: 'activate', ops: [{ op: 'heal', amount: 1200 }] }] }),
  S('verdant-growth', 'Verdant Growth', 'continuous', 'rare',
    'Continuous: your monsters gain 300 ATK.',
    'verdantGrowth', { static: { atkAll: 300 } }),
  S('hollow-pact', 'Hollow Pact', 'normal', 'rare',
    'Draw 2 cards, then take 500 damage.',
    'hollowPact',
    { effects: [{ on: 'activate', ops: [{ op: 'draw', n: 2 }, { op: 'selfDamage', amount: 500 }] }] }),
  S('lumen-ward', 'Lumen Ward', 'quick', 'common',
    'Quick-Play: 1 monster you control gains 1000 DEF until the end of this turn.',
    'lumenWard',
    { response: ['attack', 'activation'], effects: [{ on: 'activate', ops: [{ op: 'boostDef', amount: 1000, target: 'chosen', duration: 'turn' }] }] }),
  S('relentless-advance', 'Relentless Advance', 'normal', 'rare',
    'All monsters you control gain 400 ATK until the end of this turn.',
    'relentlessAdvance',
    { effects: [{ on: 'activate', ops: [{ op: 'boostAtk', amount: 400, target: 'allSelf', duration: 'turn' }] }] }),
  S('shattering-gale', 'Shattering Gale', 'normal', 'common',
    'Destroy 1 of your opponent\'s Spell/Trap cards.',
    'shatteringGale',
    { effects: [{ on: 'activate', ops: [{ op: 'destroy', target: 'chosenEnemySpell' }] }] }),
  S('sigil-convergence', 'Sigil Convergence', 'normal', 'rare',
    'If you control no monsters: Special Summon the strongest monster in your hand.',
    'sigilConvergence',
    { effects: [{ on: 'activate', ops: [{ op: 'specialSummon', from: 'hand' }] }], condition: 'noMonsters' }),

  // ---------------------------------------------------------------- Traps
  T('mirror-veil', 'Mirror Veil', 'normal', 'rare',
    'When an opponent\'s monster declares an attack: negate the attack and destroy the attacking monster.',
    'mirrorVeil',
    { response: ['attack'], effects: [{ on: 'activate', ops: [{ op: 'negateAttack' }, { op: 'destroy', target: 'attacker' }] }] }),
  T('ember-snare', 'Ember Snare', 'normal', 'common',
    'When an opponent\'s monster declares an attack: deal 600 damage to your opponent.',
    'emberSnare',
    { response: ['attack'], effects: [{ on: 'activate', ops: [{ op: 'damage', amount: 600 }] }] }),
  T('hollow-reprisal', 'Hollow Reprisal', 'normal', 'rare',
    'When an opponent\'s monster declares an attack: banish the attacking monster.',
    'hollowReprisal',
    { response: ['attack'], effects: [{ on: 'activate', ops: [{ op: 'banish', target: 'attacker' }] }] }),
  T('tidal-barrier', 'Tidal Barrier', 'normal', 'common',
    'When an opponent\'s monster declares an attack: prevent that battle damage and gain 300 Life Points.',
    'tidalBarrier',
    { response: ['attack'], effects: [{ on: 'activate', ops: [{ op: 'preventBattleDamage' }, { op: 'heal', amount: 300 }] }] }),
  T('verdant-aegis', 'Verdant Aegis', 'continuous', 'rare',
    'Continuous: your monsters gain 500 DEF.',
    'verdantAegis', { static: { defAll: 500 } }),
  T('lumen-judgment', 'Lumen Judgment', 'counter', 'epic',
    'When your opponent activates a Spell/Trap card: negate that activation and destroy that card.',
    'lumenJudgment',
    { response: ['activation'], effects: [{ on: 'activate', ops: [{ op: 'negateActivation' }] }] }),
  T('cinder-retort', 'Cinder Retort', 'normal', 'common',
    'When your opponent activates a card: deal 700 damage to your opponent.',
    'cinderRetort',
    { response: ['activation'], effects: [{ on: 'activate', ops: [{ op: 'damage', amount: 700 }] }] }),

  // ---------------------------------------------------------------- Ascendants (Extra Deck)
  A('crown-of-embers', 'Crown of Embers', 'EMBER', 2800, 2200, 'legend',
    'Ascend with 2 Ember monsters. When summoned: deal 600 damage to your opponent.',
    'crownOfEmbers',
    { effects: [{ on: 'summon', ops: [{ op: 'damage', amount: 600 }] }] }),
  A('tide-of-eternity', 'Tide of Eternity', 'TIDE', 2700, 2400, 'legend',
    'Ascend with 2 Tide monsters. When summoned: gain 800 Life Points and draw 1 card.',
    'tideOfEternity',
    { effects: [{ on: 'summon', ops: [{ op: 'heal', amount: 800 }, { op: 'draw', n: 1 }] }] }),
  A('verdant-colossus', 'Verdant Colossus', 'VERDANT', 2600, 2600, 'legend',
    'Ascend with 2 Verdant monsters. When summoned: your monsters gain 500 ATK, permanently.',
    'verdantColossus',
    { effects: [{ on: 'summon', ops: [{ op: 'boostAtk', amount: 500, target: 'allSelf', duration: 'permanent' }] }] }),
  A('hollow-sovereign', 'Hollow Sovereign', 'HOLLOW', 2900, 2100, 'legend',
    'Ascend with 2 Hollow monsters. When summoned: destroy 1 of your opponent\'s monsters; your opponent discards 1 card.',
    'hollowSovereign',
    { effects: [{ on: 'summon', ops: [{ op: 'destroy', target: 'chosenEnemyMonster' }, { op: 'discard', n: 1 }] }] }),
  A('lumen-seraph', 'Lumen Seraph', 'LUMEN', 2500, 2700, 'legend',
    'Ascend with 2 Lumen monsters. When summoned: destroy 1 of your opponent\'s Spell/Traps; gain 500 Life Points.',
    'lumenSeraph',
    { effects: [{ on: 'summon', ops: [{ op: 'destroy', target: 'chosenEnemySpell' }, { op: 'heal', amount: 500 }] }] }),
]) {
  CARDS[card.id] = card;
}

/** The main-deck card pool, in database order. */
export const MAIN_DECK_IDS = Object.values(CARDS).filter((card) => card.kind !== 'ascendant').map((card) => card.id);

/** Every card that can sit in an Extra Deck. */
export const EXTRA_DECK_IDS = Object.values(CARDS).filter((card) => card.kind === 'ascendant').map((card) => card.id);

/** A card's printed record. */
export function cardDef(id) {
  const def = CARDS[id];
  if (!def) throw new Error(`unknown card id: ${id}`);
  return def;
}

/** How many Tributes a monster of this Level needs to be Normal Summoned. */
export function tributeCost(level) {
  if (level <= 4) return 0;
  if (level <= 6) return 1;
  return 2;
}

/** The value of a card to a bot: a rough blend of stats and effect swing. */
export function cardValue(id) {
  const def = cardDef(id);
  if (def.kind === 'monster' || def.kind === 'ascendant') return def.atk + def.def / 2 + (def.effects ? 220 : 0);
  if (def.kind === 'spell') return 900 + (def.effects ? 220 : 0);
  return 780;
}

export const DECK_SIZE = RULES.deckSize;
