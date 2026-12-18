// A real click playtest: opens the game in Chromium, clicks BEGIN THE DUEL and then
// plays a whole duel through the UI's own hit regions (hand card -> zone -> target,
// attack, phase button, chain prompts). It reports every action, the final life totals
// and any console error. Usage: node tools/playtest.mjs [difficulty]

import pw from '/home/hatch/workspace/token-radar-01-fresh/node_modules/playwright-core/index.js';

const { chromium } = pw;
const difficulty = process.argv[2] ?? 'normal';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto(`http://localhost:8080/?speed=8`, { waitUntil: 'load' });
await page.waitForTimeout(900);
// The title screen starts the duel on Enter (the same path as its BEGIN THE DUEL button).
await page.keyboard.press('Enter');
await page.waitForTimeout(600);

const state = () => page.evaluate(() => {
  const s = window.__emberveil.top;
  if (!s?.duel) return { screen: s?.constructor?.name ?? 'none' };
  const d = s.duel;
  return {
    screen: s.constructor.name,
    turn: d.turn,
    phase: d.phase,
    active: d.activeIndex,
    winner: d.winner,
    canAct: s.canAct,
    lp: d.players.map((p) => p.lp),
    hand: d.players[0].hand.map((c) => c.defId),
    pending: d.pending ? { type: d.pending.type, options: (d.pending.options ?? []).length, count: d.pending.count } : null,
    sel: s.sel ? { kind: s.sel.kind, targetKind: s.sel.targetKind ?? null, needed: s.sel.needed ?? 0, slots: s.sel.slots?.length ?? 0, cardKind: s.sel.card ? (s.sel.card.kind ?? null) : null, cardDef: s.sel.card?.defId ?? null } : null,
    hits: s.hits.map((h) => ({
      kind: h.kind, side: h.side ?? null, slot: h.slot ?? null, zone: h.zone ?? null,
      card: h.card ? { defId: h.card.defId, faceUp: h.card.faceUp, position: h.card.position, hasAttacked: h.card.hasAttacked, summonedTurn: h.card.summonedTurn ?? null } : null,
      phase: h.phase ?? null,
      rect: { x: h.rect.x, y: h.rect.y, w: h.rect.w, h: h.rect.h },
    })),
    log: d.log.slice(-3).map((e) => e.text),
  };
});

const click = async (pred) => {
  const s = await state();
  const hit = s.hits.find(pred);
  if (!hit) return false;
  await page.mouse.click(hit.rect.x + hit.rect.w / 2, hit.rect.y + hit.rect.h / 2);
  await page.waitForTimeout(90);
  return true;
};

let steps = 0;
const actions = [];
// Cards this main phase proved unplayable (a condition the driver cannot read), so it
// stops re-selecting them and moves on to the next card in hand.
let handSkip = new Set();
let tributeStep = 0;
for (let i = 0; i < 1200; i += 1) {
  const s = await state();
  if (s.winner !== null && s.winner !== undefined) break;
  if (s.pending) {
    if (s.pending.type === 'discard') {
      for (let k = 0; k < (s.pending.count ?? 1); k += 1) await click((h) => h.kind === 'discard-card');
      await click((h) => h.kind === 'discard-confirm');
      actions.push(`discard ${s.pending.count}`);
    } else if (s.pending.options > 0) {
      await click((h) => h.kind === 'modal-option');
      actions.push('answer chain');
    } else {
      await click((h) => h.kind === 'modal-pass');
      actions.push('pass chain');
    }
    steps += 1;
    continue;
  }
  if (s.active !== 0 || !s.canAct) { await page.waitForTimeout(120); continue; }
  if (s.sel?.kind === 'hand') {
    // Try the monster row, then the spell row, and cancel if neither takes it: the
    // driver never knows which card the UI selected, so it proves the drop by state.
    const tried = [];
    let placed = false;
    for (const zoneKind of ['mzone', 'szone']) {
      if (!s.hits.some((h) => h.kind === zoneKind && h.side === 0 && !h.card)) continue;
      await click((h) => h.kind === zoneKind && h.side === 0 && !h.card);
      const after = await state();
      if (after.sel?.kind !== 'hand') {
        placed = true;
        tried.push(`place ${zoneKind}`);
        break;
      }
    }
    if (!placed) {
      await page.keyboard.press('Escape');
      if (s.sel?.cardDef) handSkip.add(s.sel.cardDef);
      actions.push(`skip ${s.sel?.cardDef ?? '?'}`);
    } else {
      handSkip = new Set();
      actions.push(tried.join('+'));
    }
    continue;
  }
  if (s.sel?.kind === 'tribute' || s.sel?.kind === 'ascend') {
    // Each click toggles one monster: click a different one every time so the picks
    // accumulate instead of flipping the same card on and off.
    const own = s.hits.filter((h) => h.kind === 'mzone' && h.side === 0 && h.card);
    const pick = own[tributeStep % Math.max(1, own.length)];
    tributeStep += 1;
    if (pick) await page.mouse.click(pick.rect.x + pick.rect.w / 2, pick.rect.y + pick.rect.h / 2);
    actions.push('tribute pick');
    continue;
  }
  if (s.sel?.kind === 'target') {
    const did = await click((h) => (h.kind === 'mzone' || h.kind === 'szone') && h.side === 1 && h.card);
    actions.push(did ? 'target' : 'no target');
    if (!did) await page.keyboard.press('Escape');
    continue;
  }
  if (s.sel?.kind === 'attack') {
    const did = await click((h) => h.kind === 'mzone' && h.side === 1 && h.card);
    if (!did) await click((h) => h.kind === 'direct');
    actions.push(did ? 'attack monster' : 'attack direct');
    continue;
  }
  if (s.phase === 'main') {
    const pick = s.hits.find((h) => h.kind === 'hand' && !handSkip.has(h.card?.defId));
    const played = pick ? await click((h) => h.kind === 'hand' && h.card?.defId === pick.card.defId) : false;
    if (!played) {
      // Turn 1 has no Battle Phase, so the battle tab is inert: end the turn instead.
      await click((h) => h.kind === 'phase' && h.phase === 'battle');
      const after = await state();
      if (after.phase === 'main') await click((h) => h.kind === 'end');
      handSkip = new Set();
    }
    actions.push(played ? `select ${pick.card.defId}` : 'to battle');
    continue;
  }
  if (s.phase === 'battle') {
    const attacker = s.hits.find((h) => h.kind === 'mzone' && h.side === 0 && h.card?.faceUp && h.card.position === 'attack' && !h.card.hasAttacked && h.card.summonedTurn !== s.turn);
    if (attacker) {
      await page.mouse.click(attacker.rect.x + attacker.rect.w / 2, attacker.rect.y + attacker.rect.h / 2);
      await page.waitForTimeout(80);
      const after = await state();
      actions.push(`declare attack sel=${after.sel?.kind ?? 'none'} atk=${attacker.card.defId} hit=${attacker.card.hasAttacked}`);
      continue;
    }
    await click((h) => h.kind === 'end');
    actions.push('end turn');
    continue;
  }
  await page.waitForTimeout(120);
}
const end = await state();
console.log(JSON.stringify({ difficulty, actions: actions.slice(0, 60), actionCount: actions.length, end: { winner: end.winner, lp: end.lp, turn: end.turn, screen: end.screen }, log: end.log }, null, 2));
console.log('CONSOLE ERRORS:', errors.length ? errors : 'none');
await page.screenshot({ path: '/home/hatch/workspace/card-duel-subq/renders/playtest-end.png' });
await browser.close();
process.exit(errors.length ? 1 : 0);
