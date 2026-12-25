// Run after declaration emit. Compile the shared entry points into a temporary
// tree, then retain only the declaration graph reached from the public package.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { typeScriptCompilerPath } from './typescript-toolchain.mjs';

const shared = fileURLToPath(new URL('../packages/sdk-internal/src/', import.meta.url));
const required = new Set();
for (const file of readdirSync('dist', { recursive: true })) {
  if (!file.endsWith('.d.ts')) continue;
  const path = join('dist', file);
  const source = readFileSync(path, 'utf8');
  const bundled = source.replace(/(['"])@moreflow\/sdk-internal\/([\w-]+)\1/g, (_, quote, name) => {
    required.add(name);
    const target = relative(dirname(path), join('dist', '_internal', name + '.js'))
      .split(sep)
      .join('/');
    return quote + (target.startsWith('.') ? target : './' + target) + quote;
  });
  if (source !== bundled) writeFileSync(path, bundled);
}

if (required.size) {
  const temp = mkdtempSync('dist/.declarations-');
  try {
    execFileSync(
      process.execPath,
      [
        typeScriptCompilerPath(),
        '--ignoreConfig',
        '--singleThreaded',
        '--declaration',
        '--emitDeclarationOnly',
        '--skipLibCheck',
        '--strict',
        '--exactOptionalPropertyTypes',
        '--target',
        'es2022',
        '--module',
        'esnext',
        '--moduleResolution',
        'bundler',
        '--rootDir',
        shared,
        '--outDir',
        temp,
        ...Array.from(required, (name) => join(shared, name + '.ts')),
      ],
      { stdio: 'inherit' }
    );
    mkdirSync('dist/_internal', { recursive: true });
    for (const name of required) {
      const file = name + '.d.ts';
      const source = readFileSync(join(temp, file), 'utf8');
      for (const match of source.matchAll(/['"]\.\/([\w-]+)(?:\.js)?['"]/g)) required.add(match[1]);
      writeFileSync(join('dist/_internal', file), source);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
