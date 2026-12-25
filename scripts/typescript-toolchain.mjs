import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const require = createRequire(import.meta.url);

// `typescript` is an alias of @tsc-rs/typescript, whose launcher file name differs from Microsoft's package.
export function typeScriptCompilerPath() {
  const manifest = require.resolve('typescript/package.json');
  return join(dirname(manifest), require(manifest).bin.tsc);
}

// Fingerprint the native launcher, JS API, and platform binary. Resolve the binary from the launcher.
export function compilerDigest(checkout) {
  const packages = ['typescript', `@typescript/typescript-${process.platform}-${process.arch}`];
  const fromCheckout = createRequire(join(checkout, 'package.json'));
  const hash = createHash('sha256');
  try {
    let installed = fromCheckout;
    for (const name of packages) {
      const packageRoot = realpathSync(dirname(installed.resolve(`${name}/package.json`)));
      installed = createRequire(join(packageRoot, 'package.json'));
      hash.update(name);
      const visit = (directory) => {
        for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
          left.name.localeCompare(right.name)
        )) {
          const path = join(directory, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== 'node_modules') visit(path);
          } else if (entry.isFile()) hash.update(path.slice(packageRoot.length + 1)).update(readFileSync(path));
          else throw new Error('Unexpected TypeScript package entry.');
        }
      };
      visit(packageRoot);
    }
    return hash.digest('hex');
  } catch {
    return null;
  }
}

/**
 * `MOREFLOW_TYPECHECK_EXTENDED_DIAGNOSTICS=1` adds tsc's `--extendedDiagnostics` (files, lines, types,
 * instantiations, memory used, phase times) to every compiler phase, so per-project cost can be measured through the
 * bounded wrapper. It is the only compiler flag the environment can add; any value other than unset, `0` or `1` fails.
 */
export function typecheckDiagnosticsArgs(value = process.env.MOREFLOW_TYPECHECK_EXTENDED_DIAGNOSTICS) {
  if (value === undefined || value === '' || value === '0') return [];
  if (value === '1') return ['--extendedDiagnostics'];
  throw new Error('MOREFLOW_TYPECHECK_EXTENDED_DIAGNOSTICS must be unset, 0 or 1.');
}

export function typecheckCompilerArgs(tscPath, project, diagnosticsArgs = typecheckDiagnosticsArgs()) {
  return [tscPath, '--project', project, '--pretty', 'false', '--singleThreaded', ...diagnosticsArgs];
}

/** Prevent a waiter from reusing a result produced under a different compiler invocation policy. */
export function typecheckPolicyDigest(checkout) {
  const hash = createHash('sha256');
  for (const file of [
    'run-typecheck.mjs',
    'typecheck/typecheck-single-flight.mjs',
    'typecheck/typecheck-program-inputs.mjs',
    'typescript-toolchain.mjs',
  ]) {
    hash.update(file).update(readFileSync(join(checkout, 'scripts', file)));
  }
  return hash.digest('hex');
}

/** Every tracked manifest and the lockfile: a waiter must not reuse a result compiled against other dependencies. */
export async function dependencyManifestDigest(cwd = process.cwd()) {
  try {
    const result = spawnSync(
      'git',
      ['ls-files', '-z', '--', 'package.json', '**/package.json', 'bun.lock', 'bun.lockb'],
      {
        cwd,
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 2_000,
        maxBuffer: 4 * 1024 * 1024,
      }
    );
    if (result.status !== 0 || !Buffer.isBuffer(result.stdout)) return undefined;
    const files = [...new Set(result.stdout.toString('utf8').split('\0').filter(Boolean))].sort();
    if (!files.includes('bun.lock') && !files.includes('bun.lockb')) return undefined;
    const hash = createHash('sha256');
    for (const file of files) {
      hash.update(file);
      hash.update('\0');
      hash.update(await readFile(resolve(cwd, file)));
    }
    return hash.digest('hex');
  } catch {
    return undefined;
  }
}
