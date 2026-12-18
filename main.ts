// Emberveil Duel's entrypoint: hand in game/ and screenshots/, then write dossier.json.
// Node 22+ runs this TypeScript as it is. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output (the grader's writable directory):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Paths are resolved from this file, never from the shell's working directory, so the
// output is the same wherever the command is run from.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The competition's caps: the dossier text, the screenshots and the game tree. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(join(output, 'screenshots'), { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  console.log(`dossier.json written to ${join(output, 'dossier.json')}`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: no dossier.json written: ${error.message}`);
  process.exitCode = 1;
}
