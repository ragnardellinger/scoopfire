// Packager for the SCOOPFIRE entry dossier.
// Playable game = static files in game/. This script stages game/ plus
// screenshots/ into MAKEFUN_OUTPUT_DIR (default /output) and emits
// dossier.json via vendor/makefun-game.ts under the scorer caps:
// four screenshots max at 256 KiB each, bounded tree, 160 KiB text.
// Try it: MAKEFUN_OUTPUT_DIR=/tmp/scoop-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const dest = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

for (const part of ['game', 'screenshots']) {
  const from = join(here, part);
  if (part === 'game' || existsSync(from)) {
    mkdirSync(join(dest, part), { recursive: true });
    cpSync(from, join(dest, part), { recursive: true });
  }
}

const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

try {
  const text = buildDossier(dest, limits);
  writeFileSync(join(dest, 'dossier.json'), text);
  console.log(`scoopfire dossier ready: ${Buffer.byteLength(text)} bytes in ${dest}`);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`dossier build refused: ${error.message}`);
  process.exitCode = 1;
}
