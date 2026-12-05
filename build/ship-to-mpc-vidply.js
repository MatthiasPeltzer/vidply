#!/usr/bin/env node

/**
 * Copy VidPly production build into mpc-vidply without re-encoding UTF-8.
 * PowerShell Get-Content corrupts umlauts in locale chunks — always use this script.
 */

import { execSync } from 'child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const vidplyRoot = join(__dirname, '..');
const workspaceRoot = join(vidplyRoot, '..', '..');

const prodJs = join(vidplyRoot, 'dist', 'prod');
const distCss = join(vidplyRoot, 'dist');
const targetJs = join(
  workspaceRoot,
  'mpcore',
  'packages',
  'mpc-vidply',
  'Resources',
  'Public',
  'JavaScript',
  'vidply'
);
const targetCss = join(
  workspaceRoot,
  'mpcore',
  'packages',
  'mpc-vidply',
  'Resources',
  'Public',
  'Css'
);
const mpcVidplyRoot = join(workspaceRoot, 'mpcore', 'packages', 'mpc-vidply');

const SOURCEMAP_LINE = /^\s*\/\/# sourceMappingURL=.*\r?\n?/m;

function stripSourceMappingUrl(content) {
  return content.replace(SOURCEMAP_LINE, '');
}

function shipJs() {
  if (!statSync(prodJs).isDirectory()) {
    console.error('Missing dist/prod — run npm run build first.');
    process.exit(1);
  }

  rmSync(targetJs, { recursive: true, force: true });
  mkdirSync(targetJs, { recursive: true });

  let count = 0;
  for (const file of readdirSync(prodJs)) {
    if (!file.endsWith('.js') || file.endsWith('.map')) {
      continue;
    }
    const srcPath = join(prodJs, file);
    const destPath = join(targetJs, file);
    let content = readFileSync(srcPath, 'utf8');
    content = stripSourceMappingUrl(content);
    writeFileSync(destPath, content, { encoding: 'utf8' });
    count++;
  }

  console.log(`✓ Shipped ${count} JS files to mpc-vidply (UTF-8, no source maps)`);
}

function shipCss() {
  for (const name of ['vidply.css', 'vidply.min.css']) {
    const src = join(distCss, name);
    cpSync(src, join(targetCss, name));
  }
  console.log('✓ Shipped vidply.css + vidply.min.css');
}

/** PlaylistInit.min.js imports the entry with a content hash (cache busting). */
function rebuildMpcVidplyJs() {
  if (!existsSync(join(mpcVidplyRoot, 'node_modules', 'esbuild'))) {
    console.warn(
      '⚠ mpc-vidply has no node_modules: run `npm ci && npm run build:js` there, ' +
        'or PlaylistInit.min.js keeps importing the old player version.'
    );
    return;
  }
  execSync('npm run build:js', { cwd: mpcVidplyRoot, stdio: 'inherit' });
  console.log('✓ Rebuilt mpc-vidply JS (versioned vidply import)');
}

console.log('📦 Shipping VidPly → mpc-vidply…\n');
shipJs();
shipCss();
rebuildMpcVidplyJs();
console.log('\n✅ Done.\n');
