// main.ts — Rooftop Harvest at Dusk: hand the game in.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with buildDossier from
// vendor/makefun-game.ts (the kit's copy, unchanged). Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output, so a local run is:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice and must write the same bytes both times:
// copying is a plain recursive copy and buildDossier is deterministic,
// so the two runs agree byte for byte.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
for (const name of ['game', 'screenshots']) {
  const target = join(outputDir, name);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(repoRoot, name), target, { recursive: true });
}
rmSync(join(outputDir, 'dossier.json'), { force: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
