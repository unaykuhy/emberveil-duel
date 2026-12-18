// Bot-vs-bot balance simulation: plays many full duels through the real engine and reports
// win rates, duel length and how games end. Usage:
//   node tools/simulate.mjs [games] [difficultyA] [difficultyB]

import { Duel } from '../game/src/engine.js';
import { makeBot, performBotAction } from '../game/src/bot.js';
import { OPPONENT_DECK, PLAYER_DECK } from '../game/src/decks.js';
import { makeRng } from '../game/src/random.js';

const games = Number(process.argv[2] ?? 200);
const diffA = process.argv[3] ?? 'normal';
const diffB = process.argv[4] ?? 'normal';

function playGame(seed) {
  const rng = makeRng(seed * 2654435761);
  const bots = [makeBot(diffA, makeRng(seed * 7 + 1)), makeBot(diffB, makeRng(seed * 13 + 5))];
  const duel = new Duel({
    decks: [PLAYER_DECK, OPPONENT_DECK],
    rng,
    first: seed % 2,
    names: ['Kaelen', 'Mirelle'],
    policies: bots,
  });
  duel.start();
  let guard = 0;
  let invalid = 0;
  while (duel.winner === null && guard < 4000) {
    guard += 1;
    if (duel.pending) throw new Error(`unexpected pending prompt in a bot game: ${duel.pending.type}`);
    const index = duel.activeIndex;
    if (duel.phase === 'main' || duel.phase === 'battle') {
      const action = bots[index].act(duel, index);
      if (action.type === 'phase') {
        duel.advancePhase();
      } else if (!performBotAction(duel, action)) {
        invalid += 1;
        duel.advancePhase();
      }
    } else {
      duel.advancePhase();
    }
  }
  if (duel.winner === null) throw new Error(`stalled duel at turn ${duel.turn}, guard ${guard}`);
  return { winner: duel.winner, turns: duel.turn, reason: duel.winReason, invalid, lp: duel.players.map((p) => p.lp) };
}

const results = [];
for (let seed = 1; seed <= games; seed += 1) results.push(playGame(seed));

const wins = [0, 0];
const reasons = {};
let turns = 0;
let invalidActions = 0;
for (const result of results) {
  wins[result.winner] += 1;
  reasons[result.reason] = (reasons[result.reason] ?? 0) + 1;
  turns += result.turns;
  invalidActions += result.invalid;
}
console.log(`games: ${games} (${diffA} vs ${diffB})`);
console.log(`wins: player0 ${wins[0]} (${((wins[0] / games) * 100).toFixed(1)}%), player1 ${wins[1]} (${((wins[1] / games) * 100).toFixed(1)}%)`);
console.log(`average turns: ${(turns / games).toFixed(1)}`);
console.log(`endings: ${JSON.stringify(reasons)}`);
console.log(`invalid bot actions: ${invalidActions}`);
