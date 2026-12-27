import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkComposingKeys } from '@liveworkspace/style-guards/composing-keys';

// A key that confirms a word is the input method's: a text field's Enter and Escape stand aside while a Japanese or
// Chinese writer composes a word, through isComposingKey (packages/style-guards/src/composing-keys.ts). Held here
// over the site and the browser extension, whose fields no editor's guard reads.

const ROOT = fileURLToPath(new URL('.', import.meta.url));

describe("a key that confirms a word is the input method's", () => {
  it('leaves Enter and Escape to a composing input method on the site and in the extension', () => {
    const dirs = ['app', 'components', 'lib', '../extension/src'];
    expect(checkComposingKeys({ root: ROOT, dirs })).toEqual([]);
  });
});
