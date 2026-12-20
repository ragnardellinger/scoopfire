// SCOOPFIRE entry packager (Node 22+, standard library only).
// The playable game is the static site in game/ — open game/index.html in a
// desktop browser, or run `node serve.ts` and visit the printed address.
// This script stages game/ and screenshots/ into the output directory and
// writes dossier.json there using the vendored make.fun library, applying
// the scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game
// tree, and a text budget for the source the judge reads.
// Locally:  mkdir -p /tmp/scoop-out && MAKEFUN_OUTPUT_DIR=/tmp/scoop-out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${Buffer.byteLength(dossier)} bytes) to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`entry refused: ${err.message}`);
    console.error('fix the named file, then run again — nothing was submitted');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
