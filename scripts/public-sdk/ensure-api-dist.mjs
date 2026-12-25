#!/usr/bin/env node

/**
 * Ensures `packages/api/dist/` exists for workspace consumers (`@moreflow/cli`,
 * distribution tests, `check:public-sdk-builds`) on a fresh checkout where the
 * gitignored `packages/api/dist/` has not been built yet.
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const buildTimeoutMs = 10 * 60 * 1000;

export function ensureApiDist({ root = defaultRoot, force = false } = {}) {
  const apiDir = join(root, 'packages/api');
  if (!existsSync(join(apiDir, 'package.json'))) return;
  if (!force && existsSync(join(apiDir, 'dist/index.js')) && existsSync(join(apiDir, 'dist/transport.d.ts'))) {
    return;
  }
  const result = spawnSync('bun', ['run', 'build'], {
    cwd: apiDir,
    encoding: 'utf8',
    timeout: buildTimeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `Building packages/api from source failed (${result.error?.message ?? `exit ${result.status}`}).\n${result.stdout ?? ''}${result.stderr ?? ''}`
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ensureApiDist({ force: process.argv.includes('--force') });
}
