import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

// An address drawn in the help is one a reader could type, so it names an example site that is there
// (livesites/docs/specs/040-publishing/hosting.md "Example sites").
const EXAMPLES = ['harbourandhearth', 'northwind', 'okaforlowe'];
/** The site taken down in the reporting article's picture: an address that is not there is what it shows. */
const TAKEN_DOWN = 'cheap-deals';

it('draws only addresses that open an example site', () => {
  const root = path.resolve(import.meta.dirname, '../components');
  const found = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx'))
    .flatMap((f) => [
      ...readFileSync(path.join(root, f), 'utf8').matchAll(
        /livesites\.app(?:\/live\/| › live › )([a-z0-9-]+)/g,
      ),
    ])
    .map((m) => m[1]!);
  expect(found.length).toBeGreaterThan(3);
  expect(found.filter((name) => name !== TAKEN_DOWN && !EXAMPLES.includes(name))).toEqual([]);
});
