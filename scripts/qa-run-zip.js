#!/usr/bin/env node
/**
 * Run validate-zip.js on the ZIP for the active manifest version.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from './lib/qa-shared.js';

const {version} = JSON.parse(readFileSync(join(REPO_ROOT,'manifest.json'),'utf8'));
const fileName = 'quick-notes-v' + version + '.zip';
const zipPath = join(REPO_ROOT, fileName);
if (!existsSync(zipPath)) {
  console.log('SKIP: ' + fileName + ' has not been built. Run npm run build:zip first.');
  process.exit(0);
}
console.log('Checking ZIP: ' + fileName);
const script = join(REPO_ROOT, 'scripts', 'validate-zip.js');
const r = spawnSync(process.execPath, [script, zipPath], { stdio: 'inherit' });
process.exit(r.status ?? 1);
