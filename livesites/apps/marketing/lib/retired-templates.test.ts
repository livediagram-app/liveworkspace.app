import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { templatePath } from '@liveworkspace/marketing-site/lib/template-pages';
import { describe, expect, it } from 'vitest';
import { TEMPLATE_PAGES } from './template-pages';

// docs/specs/019-marketing/marketing-site.md "Template pages": the wireframe kits the site once listed as its
// templates redirect permanently from public/_redirects to the closest site template's page.
const RETIRED = [
  'wireframe-website',
  'wireframe-launch-site',
  'wireframe-company-site',
  'wireframe-online-store',
  'wireframe-portfolio',
  'wireframe-event-site',
  'wireframe-blog',
];

const rules = readFileSync(fileURLToPath(new URL('../public/_redirects', import.meta.url)), 'utf8')
  .split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map((line) => {
    const [from, to, status] = line.trim().split(/\s+/);
    return { from: from!, to: to!, status };
  });

const live = new Set(TEMPLATE_PAGES.map((p) => templatePath(p.kind)));

describe('retired template pages', () => {
  it.each(RETIRED)(
    'moves %s permanently to a live template page, with and without its slash',
    (kind) => {
      for (const from of [`/templates/${kind}`, `/templates/${kind}/`]) {
        const rule = rules.find((r) => r.from === from);
        expect(rule, from).toBeDefined();
        expect(rule!.status).toBe('301');
        expect(live.has(rule!.to as `/${string}`), rule!.to).toBe(true);
      }
    },
  );

  it('redirects no live page, and nothing it does not mean to', () => {
    for (const r of rules) {
      expect(live.has(r.from.replace(/\/$/, '') as `/${string}`), r.from).toBe(false);
      expect(
        RETIRED.some((k) => r.from.startsWith(`/templates/${k}`)),
        r.from,
      ).toBe(true);
    }
  });
});
