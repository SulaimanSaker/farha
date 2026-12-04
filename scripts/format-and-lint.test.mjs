import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('./format-and-lint.mjs', import.meta.url));
const projectDir = fileURLToPath(new URL('..', import.meta.url));
const insideProject = mkdtempSync(join(projectDir, 'scripts', 'tmp-hook-'));
const outsideProject = mkdtempSync(join(tmpdir(), 'tmp-hook-'));

after(() => {
  rmSync(insideProject, { recursive: true, force: true });
  rmSync(outsideProject, { recursive: true, force: true });
});

/**
 * @param {string} directory @param {string} name @param {string} content
 * @param {(file: string) => string} [asReported] How the edited path is sent to the hook.
 */
function editFile(directory, name, content, asReported = (file) => file) {
  const file = join(directory, name);
  writeFileSync(file, content);
  const result = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_input: { file_path: asReported(file) } }),
    encoding: 'utf8',
  });
  return { result, content: readFileSync(file, 'utf8') };
}

test('formats an edited file', () => {
  const { result, content } = editFile(insideProject, 'a.mjs', 'export const a   =   "x"\n');

  assert.equal(result.status, 0, result.stderr);
  assert.equal(content, "export const a = 'x';\n");
});

test('formats TypeScript and YAML files', () => {
  const typescript = editFile(insideProject, 'e.ts', 'export const a:string   =   "x"\n');
  const yaml = editFile(insideProject, 'f.yaml', 'a:     1\n');

  assert.equal(typescript.result.status, 0, typescript.result.stderr);
  assert.equal(typescript.content, "export const a: string = 'x';\n");
  assert.equal(yaml.result.status, 0, yaml.result.stderr);
  assert.equal(yaml.content, 'a: 1\n');
});

test('accepts a path relative to the project', () => {
  const { result, content } = editFile(
    insideProject,
    'g.mjs',
    'export const a   =   "x"\n',
    (file) => relative(projectDir, file),
  );

  assert.equal(result.status, 0, result.stderr);
  assert.equal(content, "export const a = 'x';\n");
});

test('leaves installed packages alone', () => {
  const packages = join(insideProject, 'node_modules');
  mkdirSync(packages);
  const original = 'export const a   =   "x"\n';

  const { result, content } = editFile(packages, 'h.mjs', original);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(content, original);
});

test('reports lint errors with exit code 2', () => {
  const { result } = editFile(insideProject, 'b.mjs', 'const unused = 1;\n');

  assert.equal(result.status, 2);
  assert.match(result.stderr, /no-unused-vars/);
});

test('leaves files outside the project alone', () => {
  const original = 'export const a   =   "x"\n';

  const { result, content } = editFile(outsideProject, 'c.mjs', original);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(content, original);
});

test('leaves documents alone', () => {
  const original = '#    Title\n';

  const { result, content } = editFile(insideProject, 'd.md', original);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(content, original);
});
