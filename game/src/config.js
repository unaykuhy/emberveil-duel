// Every tuning number, colour and layout rectangle of Emberveil Duel in one place.
// The game is drawn on a fixed 1280x720 logical stage and scaled to the window, so no
// rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** Duel rules that are locked in the concept (see README / How to Play). */
export const RULES = {
  startLp: 6000,
  handStart: 5,
  handLimit: 6,
  deckSize: 24,
  monsterZones: 5,
  spellZones: 5,
  maxChain: 4,
  extraSlots: 2,
};

export const PALETTE = {
  void: '#07060d',
  night: '#0d0b18',
  ink: '#141126',
  slate: '#1d1933',
  panel: '#241f3d',
  panelEdge: '#3a3159',
  parchment: '#efe6d2',
  muted: '#9a90b8',
  dim: '#6b6288',
  ember: '#ff7a3c',
  emberDeep: '#c03a1e',
  gold: '#e8b95c',
  goldDeep: '#9c6f24',
  tide: '#3ea6d8',
  tideDeep: '#1b5f8a',
  verdant: '#4fbf7a',
  hollow: '#a45bd6',
  lumen: '#f2d888',
  blood: '#e2454b',
  teal: '#3fd0c9',
  white: '#f6f1e4',
};

/** The five sigils (attributes) and their colours: told apart by colour and shape. */
export const SIGILS = {
  EMBER: { name: 'Ember', color: '#ff7a3c', deep: '#7a2610', glyph: 'flame' },
  TIDE: { name: 'Tide', color: '#3ea6d8', deep: '#123a55', glyph: 'wave' },
  VERDANT: { name: 'Verdant', color: '#4fbf7a', deep: '#123a22', glyph: 'leaf' },
  HOLLOW: { name: 'Hollow', color: '#a45bd6', deep: '#301345', glyph: 'eye' },
  LUMEN: { name: 'Lumen', color: '#f2d888', deep: '#5c4412', glyph: 'star' },
};

export const FONT = {
  display: '"Cinzel", "Trajan Pro", Georgia, "Times New Roman", serif',
  body: '"Segoe UI", system-ui, -apple-system, sans-serif',
  card: 'Georgia, "Times New Roman", serif',
};

/** Card sizes drawn on the stage. */
export const CARD = {
  zone: { w: 92, h: 128 },
  hand: { w: 104, h: 145 },
  handHover: { w: 168, h: 234 },
  preview: { w: 320, h: 446 },
};

/** Field geometry: five columns shared by both rows of both sides. */
export const FIELD = {
  zoneW: 92,
  zoneH: 128,
  gapX: 12,
  gapY: 12,
  left: 402, // left edge of the five columns
  centerY: 360,
};

export const ROW = {
  oppSpell: 108,
  oppMonster: 248,
  playerMonster: 344,
  playerSpell: 484,
};

export const LAYOUT = {
  handY: 636,
  buttonX: 1180,
  log: { x: 16, y: 560, w: 360, h: 148 },
  phase: { x: 16, y: 108, w: 88 },
  charLeft: { x: 0, y: 96, w: 260, h: 520 },
  charRight: { x: 1020, y: 96, w: 260, h: 520 },
  lpLeft: { x: 18, y: 26 },
  lpRight: { x: 1102, y: 26 },
};

/** Durations (seconds) of the view's animations. The engine itself is instantaneous. */
export const TIMING = {
  cardMove: 0.32,
  summonFlash: 0.55,
  attackLunge: 0.5,
  damageShake: 0.45,
  botStep: 0.75,
  botThink: 0.5,
  reveal: 0.4,
};

/** Where the duel record is kept between visits (this browser only). */
export const RECORD_KEY = 'emberveil-duel.record.v1';
