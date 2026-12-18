# Emberveil Duel

**Clash for the Hollow Crown** — an original arcane card duel for the desktop browser, drawn entirely in code.

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![make.fun rank](https://make.fun/badge/best-card-game-20261218-0000/unaykuhy/emberveil-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![make.fun reward](https://make.fun/badge/best-card-game-20261218-0000/unaykuhy/emberveil-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Built for the make.fun bounty [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

## What it is

Two duelists face each other across a rune-lit table: **Kaelen, the Solstice Blade** of the Ember/Lumen Solstice Order, and **Mirelle, Archivist of the Veil**, who marshals Tide and Hollow cards. Each duelist has 6,000 Life Points, a 24-card main deck, an Extra Deck of Ascendant monsters, five monster zones and five spell/trap zones, a graveyard and a banished pile. Reduce your opponent to 0 Life Points, or make them draw from an empty deck, to win.

Every illustration in the game is painted by code with Canvas 2D: the two half-body anime duelists, the 38 cards, the arena, the effects. No image files, no fonts to download, no network requests.

## Play

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Open <http://localhost:8080> in a desktop browser. Keyboard and mouse:

- **Click** a hand card, then a highlighted zone, to summon, set or activate it.
- **Click** your monster, then an enemy monster (or the enemy Life Points) to attack.
- **Click** the phase dots or **END TURN / TO BATTLE** to move through the turn.
- **Enter** starts a duel from the title screen, **G** opens the gallery, **M** mutes sound.
- Right-click cancels a selection.

## Rules at a glance

- **Turn structure:** Draw, Standby, Main, Battle, End. One normal summon per turn; Level 5–6 monsters need 1 Tribute, Level 7+ need 2.
- **Battle:** attack-position monsters compare ATK; defence-position monsters compare ATK against DEF and deal no damage unless the attacker has piercing. An empty enemy field allows direct attacks.
- **Spell/Trap cards** have timing: Normal and Continuous spells in your Main Phase, Quick-Play spells and Traps as responses to an attack or an activation. Chains resolve last-in-first-out.
- **Ascendants** live in the Extra Deck: tribute two monsters of the right Sigil to summon a boss monster.
- **Win conditions:** opponent at 0 Life Points, or opponent cannot draw.

Five Sigils (Ember, Tide, Verdant, Hollow, Lumen) give each card its element, its colour and its art direction.

## Screenshots

`01-arena.png` (cover), `02-title.png`, `03-victory.png`, `04-defeat.png` in [`screenshots/`](screenshots) are real renders of this game in Chromium.

## Layout

```
main.ts                 the hand-in program: copies game/ and screenshots/, writes dossier.json
serve.ts                a tiny static server for game/
game/index.html         the one page; loads src/main.js
game/src/engine.js      the rules engine: turns, summons, chains, battle, effects
game/src/cards.js       the 38-card database
game/src/decks.js       both decks and the three difficulty presets
game/src/bot.js         the opponent policy
game/src/view/          title, duel, result, how-to and gallery screens
game/src/art/           characters, card frames, card illustrations, arena, shared primitives
tools/                  rules simulation and a real click playtest
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

`node tools/simulate.mjs 200 normal normal` plays bot-vs-bot duels through the real engine; `node tools/playtest.mjs` plays a whole duel through the UI's own hit regions in Chromium.

## License

MIT. Emberveil Duel is an original work: its names, characters, world and art are its own.
