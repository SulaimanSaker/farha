// Claude Code PostToolUse hook: formats and lints the file that was just edited.
// Exit code 2 sends the messages back to the AI so it fixes them.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const LINTED = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts']);
const FORMATTED = new Set([...LINTED, '.json', '.css', '.yml', '.yaml']);

const projectDir = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** @returns {string | undefined} The edited file, if it is one this hook handles. */
function targetFile() {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const filePath = input?.tool_input?.file_path;
  if (typeof filePath !== 'string') return undefined;

  const file = resolve(projectDir, filePath);
  const fromProject = relative(projectDir, file);
  const outside = fromProject.startsWith('..') || isAbsolute(fromProject);
  if (outside || fromProject.split(sep).includes('node_modules')) return undefined;

  return FORMATTED.has(extname(file)) && existsSync(file) ? file : undefined;
}

/** @param {string} bin Path inside node_modules. @param {string[]} args */
function run(bin, args) {
  const script = join(projectDir, 'node_modules', bin);
  if (!existsSync(script)) {
    process.stderr.write(`Format and lint skipped: run "pnpm install" first.\n`);
    process.exit(1);
  }
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: projectDir,
    encoding: 'utf8',
  });
  if (result.error || result.signal) {
    const reason = result.error?.message ?? `stopped by ${result.signal}`;
    process.stderr.write(`Format and lint could not run ${bin}: ${reason}\n`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}`);
    process.exit(2);
  }
}

const file = targetFile();
if (file) {
  run('prettier/bin/prettier.cjs', ['--write', '--ignore-unknown', file]);
  if (LINTED.has(extname(file))) {
    run('eslint/bin/eslint.js', ['--fix', '--max-warnings', '0', '--no-warn-ignored', file]);
  }
}
