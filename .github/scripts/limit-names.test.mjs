import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

// File Storage and Largest File are the limits' names (liveworkspace/docs/specs/019-subscription/subscription.md
// "Tiers and limits"): files in the Explorer and pictures in every app share one pool. No page, help article, spec or
// comment calls them by the names they had while only pictures counted. A server with nowhere to keep pictures ("no image
// storage") is another thing, and is left alone. Migrations are never edited, so they are skipped.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TEXT = /\.(?:tsx?|jsx?|mjs|json|mdx?|toml|ya?ml|txt|html|example)$/;
const SKIPPED = /(?:^|\/)migrations\/|^\.github\/scripts\/limit-names\.test\.mjs$/;

// What may stand between a name's two words where a line wraps: the break and a comment's or a quote's mark.
const GAP = '(?: |\\r?\\n[ \\t]*(?:\\/\\/|\\*|#|>)?[ \\t]*)';
const OLD_NAME = new RegExp(
  `Image${GAP}Storage|Largest${GAP}Image\\b|[Ii]mage storage (?:is full|limit)`,
);

const oldNameIn = (text) => OLD_NAME.exec(text)?.[0] ?? null;

describe('the storage limits’ names', () => {
  it('finds an old name, on one line or wrapped, and leaves a server without image storage alone', () => {
    for (const text of [
      "label: 'Image Storage'",
      'the Largest Image row',
      'counts against its Image\n  Storage',
      '// its Image\n// Storage limit',
      'Image storage is full.',
    ])
      assert.ok(oldNameIn(text), text);
    for (const text of [
      'it has no image storage',
      'File Storage',
      'the largest image',
      'Largest File',
    ])
      assert.equal(oldNameIn(text), null);
  });

  it('are File Storage and Largest File everywhere', () => {
    const files = execFileSync('git', ['ls-files', '-z'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
      .split('\0')
      .filter((file) => TEXT.test(file) && !SKIPPED.test(file));
    const hits = files.filter((file) => {
      try {
        return oldNameIn(readFileSync(path.join(ROOT, file), 'utf8')) !== null;
      } catch {
        // Deleted in the working tree but still in the index: nothing to read.
        return false;
      }
    });
    assert.deepEqual(hits, [], 'say File Storage or Largest File instead');
  });
});
