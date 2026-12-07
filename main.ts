// Harbor Cup Soccer — the entrypoint.
//
// Run it from this directory with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// It stages a fresh copy of game/ and screenshots/ under the output
// directory, then writes dossier.json there through the vendored
// buildDossier, so the dossier describes exactly what is handed in.
// Nothing is uploaded from here; the output directory is rebuilt
// from scratch on every run.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? join(here, 'out'));

function stageDir(name: string) {
  const from = join(here, name);
  const to = join(outDir, name);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
stageDir('game');
stageDir('screenshots');

const dossier = buildDossier(outDir, {
  text_max_bytes: 1572864,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

const target = join(outDir, 'dossier.json');
writeFileSync(target, dossier);
console.log(`dossier.json: ${dossier.length} bytes -> ${target}`);
