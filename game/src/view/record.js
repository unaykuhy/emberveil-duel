// The duel record kept in this browser: wins, losses, best streak and the hardest
// difficulty ever beaten. Nothing leaves the machine; a browser that refuses storage just
// gets an empty record in memory.

import { RECORD_KEY } from '../config.js';

const EMPTY = { wins: 0, losses: 0, streak: 0, bestStreak: 0, duels: 0, hardestBeaten: null, damageDealt: 0 };

export function loadRecord() {
  try {
    const raw = globalThis.localStorage?.getItem(RECORD_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    return { ...EMPTY, ...parsed };
  } catch {
    return { ...EMPTY };
  }
}

export function saveRecord(record) {
  try {
    globalThis.localStorage?.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be denied; the record then lives only for this visit.
  }
  return record;
}

const RANK = { easy: 0, normal: 1, master: 2 };

/** Fold one finished duel into the record and store it. */
export function recordDuel({ win, difficulty, damageDealt = 0 }) {
  const record = loadRecord();
  record.duels += 1;
  record.damageDealt += damageDealt;
  if (win) {
    record.wins += 1;
    record.streak += 1;
    record.bestStreak = Math.max(record.bestStreak, record.streak);
    if (record.hardestBeaten === null || RANK[difficulty] > RANK[record.hardestBeaten]) record.hardestBeaten = difficulty;
  } else {
    record.losses += 1;
    record.streak = 0;
  }
  return saveRecord(record);
}
