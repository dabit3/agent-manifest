import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from './validator.js';

const examplesDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'examples',
);

test('bundled example manifests remain valid', () => {
  const manifestFiles = readdirSync(examplesDirectory)
    .filter(file => file.endsWith('.manifest.json'))
    .sort();

  assert.ok(manifestFiles.length > 0, 'expected at least one bundled example');

  for (const file of manifestFiles) {
    const manifest = JSON.parse(
      readFileSync(join(examplesDirectory, file), 'utf-8'),
    );
    const result = validate(manifest);

    assert.deepStrictEqual(result.errors, [], `${file} must match the schema`);
    assert.strictEqual(result.valid, true, `${file} must be valid`);
  }
});
