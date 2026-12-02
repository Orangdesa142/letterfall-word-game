// Letterfall — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, so the judge can
// read the game from the dossier alone. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the house gate enforces (reference/gate.json): only
// text_max_bytes shapes the dossier's bytes; the rest refuse an entry the
// scorer would refuse anyway, so a local run fails loudly first.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('Letterfall handed in: dossier.json written.');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// Walk /output the way the gate walks it and name every problem, so a
// refused local run says what to fix instead of stopping at the first one.
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string): void => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${rel || 'game/'} cannot be read`);
      return;
    }
    for (const item of items) {
      const childRel = rel === '' ? item.name : `${rel}/${item.name}`;
      entries++;
      if (Buffer.byteLength(childRel) > caps.game_path_max_bytes) {
        problems.push(`dossier cap: game/${childRel} is over ${fmt(caps.game_path_max_bytes)} bytes of path`);
      }
      const child = join(path, item.name);
      const st = lstatSync(child);
      if (st.isDirectory()) walk(child, childRel);
      else if (st.isFile()) bytes += st.size;
      else problems.push(`dossier: game/${childRel} is a link or special file (game/ holds plain files only)`);
    }
  };
  if (!existsSync(gameDir)) problems.push('dossier: game/ is missing');
  else walk(gameDir, '');
  if (entries > caps.game_max_files) {
    problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})`);
  }
  if (bytes > caps.game_max_bytes) {
    problems.push(`dossier cap: game/ totals ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
  }
  const indexPath = join(gameDir, 'index.html');
  if (existsSync(indexPath)) {
    const size = lstatSync(indexPath).size;
    if (size > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${fmt(size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  } else {
    problems.push('dossier: game/index.html is missing');
  }
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)})`);
    }
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name} has a bad name (letters, digits, . _ -)`);
      }
      if (lstatSync(join(shotsDir, name)).size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is over ${fmt(maxShotBytes)} bytes`);
      }
    }
  }
  return problems;
}
