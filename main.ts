// Cinder & Citrus Kart Cup — entry for make.fun's "Make the best kart
// racer game" bounty (Node 22, standard library only).
//
// The game lives in game/: plain static files a desktop browser loads
// offline. Clean corners charge your boost — chain S/A grades at the
// 24 named apexes to fire a Citrus Surge. 3 circuits x reverse = 6
// layouts, 8 karts on a grid, 3 laps a race, a 3-race cup with
// points, item crates, slipstream, 3 drift tiers, a lap counter, a
// live tower, a minimap and a finish line to cross first.
//
// This program hands the entry in: it copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json
// with the vendored make.fun library. Outside the grader's container,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this bounty: 3–4 screenshots of at most 256 KiB,
// a game/ tree of at most 993 entries and 48 MiB, paths of at most
// 1,000 bytes, and a dossier text of at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
