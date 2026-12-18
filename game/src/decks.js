// The two duelists' deck lists. A deck list is card ids, duplicates allowed; the Extra Deck
// holds Ascendants. Both decks are 24 cards, so a duel can also be lost by decking out.

/** Kaelen's Solstice Order deck: Ember and Lumen, with a Verdant splash. */
export const PLAYER_DECK = {
  name: 'Solstice Order',
  main: [
    'ember-squire', 'ember-squire',
    'cinder-hound', 'cinder-hound',
    'ashwing-falcon',
    'magma-colossus', 'magma-colossus',
    'solflare-drake',
    'lumen-acolyte', 'lumen-acolyte',
    'emberveil-herald',
    'radiant-seraph',
    'twinsoul-chimera',
    'emberlash-bolt', 'emberlash-bolt',
    'lumen-ward',
    'relentless-advance',
    'sigil-convergence', 'sigil-convergence',
    'mirror-veil', 'mirror-veil',
    'verdant-aegis',
    'lumen-judgment',
    'tidal-barrier',
  ],
  extra: ['crown-of-embers', 'lumen-seraph', 'verdant-colossus'],
};

/** Mirelle's Veil Archive deck: Tide and Hollow. */
export const OPPONENT_DECK = {
  name: 'Veil Archive',
  main: [
    'tidecaller-nai', 'tidecaller-nai',
    'coral-sentinel', 'coral-sentinel',
    'mistral-nymph', 'mistral-nymph',
    'abyssal-kraken',
    'hollow-wisp', 'hollow-wisp',
    'void-reaper', 'void-reaper',
    'gravebound-shade', 'gravebound-shade',
    'thornback-dryad',
    'tidal-renewal', 'tidal-renewal',
    'hollow-pact', 'hollow-pact',
    'shattering-gale',
    'emberlash-bolt',
    'ember-snare', 'ember-snare',
    'hollow-reprisal',
    'tidal-barrier',
  ],
  extra: ['tide-of-eternity', 'hollow-sovereign', 'verdant-colossus'],
};

/** Difficulty presets for the opponent's policy. */
export const DIFFICULTIES = {
  easy: { key: 'easy', label: 'Apprentice', blunder: 0.34, lookahead: false, holdsTraps: false, think: 0.35 },
  normal: { key: 'normal', label: 'Duelist', blunder: 0.1, lookahead: false, holdsTraps: true, think: 0.5 },
  master: { key: 'master', label: 'Veilmaster', blunder: 0, lookahead: true, holdsTraps: true, think: 0.65 },
};
