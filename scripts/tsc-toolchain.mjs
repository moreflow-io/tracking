#!/usr/bin/env node
// Runs the TypeScript compiler that scripts/typescript-toolchain.mjs resolves (the `typescript` package, TypeScript 7).
// Package scripts resolve the compiler from this checkout regardless of PATH or bin-link order.
// Invoke as `node <relative>/scripts/tsc-toolchain.mjs <args>` from the package directory.
import { spawnSync } from 'node:child_process';
import { typeScriptCompilerPath } from './typescript-toolchain.mjs';

const result = spawnSync(process.execPath, [typeScriptCompilerPath(), ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
