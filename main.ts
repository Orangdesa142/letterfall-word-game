// Letterfall — the submission program (Node 22, standard library only).
// One job: copy game/ and screenshots/ into the output directory and write
// the dossier the scorer will read. It works from any working directory:
//
//   MAKEFUN_OUTPUT_DIR=/tmp/letterfall-out node main.ts
//
// When MAKEFUN_OUTPUT_DIR is unset, the output goes to /output.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The repository root is the directory holding this very file, so the
// program finds game/ and screenshots/ no matter which directory it is
// launched from — never the current working directory.
const repoDir = dirname(fileURLToPath(import.meta.url));

// The caps from this bounty's gate.json: the dossier text budget, at most
// four screenshots of at most 256 KiB each, and the game tree's own caps.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const IMAGE_EXT = /\.(png|jpe?g)$/i;

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Walk a directory tree, counting every entry (files and directories) and
// summing the files' bytes, and noting anything that is not a plain file
// or directory. Returns the problems it found, if any.
function walkTree(dir: string, label: string, problems: string[]): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const full = rel === '' ? dir : join(dir, rel);
    let listing;
    try {
      listing = readdirSync(full, { withFileTypes: true });
    } catch (err) {
      problems.push(`${label}: cannot be read (${(err as Error).message})`);
      break;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries++;
      const shown = `${label}/${path}`;
      if (entry.isDirectory()) {
        stack.push(path);
      } else if (entry.isFile()) {
        try {
          bytes += statSync(join(dir, path)).size;
        } catch (err) {
          problems.push(`${shown}: cannot be read (${(err as Error).message})`);
        }
      } else {
        problems.push(`${shown}: not a plain file or directory (a link or special file)`);
      }
    }
  }
  return { entries, bytes };
}

// When buildDossier refuses the output, explain why in plain terms by
// looking at what is actually there, so the failure is diagnosable.
function diagnose(output: string): string[] {
  const problems: string[] = [];
  const gameDir = join(output, 'game');
  const shotsDir = join(output, 'screenshots');

  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/: no such directory (the game is a directory of static files)');
  } else {
    const tree = walkTree(gameDir, 'game', problems);
    if (tree.entries > (CAPS.game_max_files ?? Infinity)) {
      problems.push(`game/: holds ${tree.entries} files and directories, over the ${CAPS.game_max_files} allowed`);
    }
    if (tree.bytes > (CAPS.game_max_bytes ?? Infinity)) {
      problems.push(`game/: its files come to ${tree.bytes} bytes, over the ${CAPS.game_max_bytes} allowed`);
    }
    const indexPath = join(gameDir, 'index.html');
    if (!existsSync(indexPath)) {
      problems.push('game/index.html: no such file (a game needs its page at its root)');
    } else if (statSync(indexPath).size > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html: ${statSync(indexPath).size} bytes, over the ${INDEX_HTML_MAX_BYTES} a page may be`);
    }
  }

  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/: no such directory (the entry needs its screenshots)');
  } else {
    const names = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (names.length === 0) {
      problems.push('screenshots/: holds no image');
    }
    if (names.length > (CAPS.screenshots?.max ?? Infinity)) {
      problems.push(`screenshots/: holds ${names.length} images, over the ${CAPS.screenshots?.max} allowed`);
    }
    for (const name of names) {
      const full = join(shotsDir, name);
      if (!lstatSync(full).isFile()) {
        problems.push(`screenshots/${name}: not a file`);
        continue;
      }
      if (!IMAGE_NAME.test(name)) {
        problems.push(`screenshots/${name}: a bad screenshot name (letters, digits, _ . - only)`);
      }
      if (!IMAGE_EXT.test(name)) {
        problems.push(`screenshots/${name}: not a PNG or JPEG image`);
      }
      const size = statSync(full).size;
      if (size > (CAPS.screenshots?.max_bytes ?? Infinity)) {
        problems.push(`screenshots/${name}: ${size} bytes, over the ${CAPS.screenshots?.max_bytes} an image may be`);
      }
    }
  }
  return problems;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });

  // The game and its screenshots, copied whole into the output directory.
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

  try {
    const dossier = buildDossier(outputDir, CAPS);
    const dossierPath = join(outputDir, 'dossier.json');
    writeFileSync(dossierPath, dossier);
    console.log(`Letterfall dossier written to ${dossierPath} (${dossier.length} bytes)`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`error: ${err.message}`);
      for (const problem of diagnose(outputDir)) {
        console.error(`  - ${problem}`);
      }
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
