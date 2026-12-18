// Probe staged arena scenes and rank them for a dense hero shot.
import pw from '/home/hatch/workspace/token-radar-01-fresh/node_modules/playwright-core/index.js';
const { chromium } = pw;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const rows = [];
for (let seed = 1; seed <= 14; seed += 1) {
  for (const turn of [6, 8, 10, 12]) {
    await page.goto(`http://localhost:8080/?scene=arena&seed=${seed}&turn=${turn}`, { waitUntil: 'load' });
    await page.waitForTimeout(250);
    const s = await page.evaluate(() => {
      const top = window.__emberveil?.top;
      const d = top?.duel;
      if (!d) return null;
      const side = (i) => ({
        mon: d.players[i].monsters.filter(Boolean).map((c) => ({ id: c.defId, pos: c.position, face: c.faceUp })),
        st: d.players[i].spells.filter(Boolean).map((c) => ({ id: c.defId, face: c.faceUp })),
        hand: d.players[i].hand.length,
        lp: d.players[i].lp,
        gy: d.players[i].graveyard.length,
      });
      return { turn: d.turn, phase: d.phase, active: d.activeIndex, winner: d.winner, sel: top.sel?.kind ?? null, p: side(0), o: side(1) };
    });
    if (!s || s.winner !== null) continue;
    const score = s.p.mon.length * 3 + s.o.mon.length * 3 + s.p.st.length * 2 + s.o.st.length * 2 + (s.sel === 'attack' ? 4 : 0) + (s.phase === 'battle' ? 3 : 0) + Math.min(s.p.hand, 4) + Math.min(s.o.hand, 4);
    rows.push({ seed, turn, score, ...s });
  }
}
rows.sort((a, b) => b.score - a.score);
for (const r of rows.slice(0, 12)) console.log(JSON.stringify({ seed: r.seed, turn: r.turn, score: r.score, t: r.turn, ph: r.phase, sel: r.sel, lp: [r.p.lp, r.o.lp], pm: r.p.mon, om: r.o.mon, ps: r.p.st, os: r.o.st }));
await browser.close();
