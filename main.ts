// Harbor Cup Soccer — the entrypoint (Node 22, standard library only).
//
// One job: hand the game in. It takes this repository's game/ and
// screenshots/ and lays them out in the output directory, then writes
// output/dossier.json with buildDossier from the vendored make.fun
// library — the summary the judge reads. The grader runs this program
// twice and both runs must produce identical bytes, so nothing here
// depends on the clock or on randomness: plain file copies plus a
// deterministic dossier built from the files on disk.
//
// Local run (outside the grader, /output does not exist here):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game itself is static files under game/: index.html opens in
// desktop Chrome and plays offline, no network request. The screenshots
// in screenshots/ are real renders of the game; the first by name is
// the cover.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The repository root is the directory this file sits in. The output
// directory is /output inside the grader, or MAKEFUN_OUTPUT_DIR when
// run by hand.
const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for a game entry: how large the dossier text may be,
// how many screenshots and how large each may be, and how large the
// game tree may be. buildDossier refuses anything over a cap, so a bad
// entry fails here, loudly, before it ever reaches the judge.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy one directory tree into the output directory, creating the
// destination first. A missing source is a bug in the repository, not
// something to paper over — only screenshots/ is optional here.
function copyTree(source: string, destination: string, required: boolean): void {
  if (!existsSync(source)) {
    if (required) throw new Error(`main.ts: ${source} is missing from the repository`);
    return;
  }
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree(join(root, 'game'), join(outDir, 'game'), true);
copyTree(join(root, 'screenshots'), join(outDir, 'screenshots'), false);

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
