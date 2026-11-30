// Emberwild — main.ts
// Entry program for the make.fun survival game bounty.
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Runs on Node 22+ with the standard library only; no network, no
// installs. OUTSIDE the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const ROOT = new URL('.', import.meta.url).pathname;

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

const gameDir = join(ROOT, 'game');
const shotsDir = join(ROOT, 'screenshots');
if (!existsSync(gameDir)) fail('game/ is missing from the repository');
if (!existsSync(join(gameDir, 'index.html'))) fail('game/index.html is missing');
if (!existsSync(shotsDir)) fail('screenshots/ is missing from the repository');
const shotFiles = readdirSync(shotsDir).filter((f) => !f.startsWith('.'));
if (shotFiles.length < 3 || shotFiles.length > 4) fail(`screenshots/ must hold 3 or 4 images, found ${shotFiles.length}`);
for (const f of shotFiles) {
  if (statSync(join(shotsDir, f)).size > 256 * 1024) fail(`screenshot ${f} exceeds 256 KiB`);
}

mkdirSync(OUT, { recursive: true });
rmSync(join(OUT, 'game'), { recursive: true, force: true });
rmSync(join(OUT, 'screenshots'), { recursive: true, force: true });
cpSync(gameDir, join(OUT, 'game'), { recursive: true });
cpSync(shotsDir, join(OUT, 'screenshots'), { recursive: true });

const dossier = buildDossier(OUT, CAPS);
if (dossier.length === 0) fail('buildDossier wrote an empty dossier');
writeFileSync(join(OUT, 'dossier.json'), dossier);
const gameFiles = readdirSync(join(OUT, 'game'), { recursive: true }).length;
console.log(`main.ts: wrote ${dossier.length} bytes to ${join(OUT, 'dossier.json')} (${gameFiles} game entries, ${shotFiles.length} screenshots)`);
