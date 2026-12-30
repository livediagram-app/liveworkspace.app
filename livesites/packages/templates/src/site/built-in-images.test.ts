import { describe, expect, it } from 'vitest';
import { BUILT_IN_IMAGES, type SiteNode } from '@livesites/design/site';
import { buildSection, SECTION_VARIANTS } from './section-library';
import { buildSiteFromTemplate } from './site-template';
import { SITE_TEMPLATES } from './sites';

// docs/specs/030-site/site-model.md "Sections and nodes": a built-in picture is stored by its id, and every id a
// template or a section layout names is one of the registry's, so a picture is never left empty.
const known = new Set<string>(BUILT_IN_IMAGES.map((b) => b.id));

function artIds(node: SiteNode, out: string[] = []): string[] {
  if (node.type === 'image') {
    for (const p of [node.props, node.overrides?.tablet, node.overrides?.phone])
      if (p?.art) out.push(p.art);
  }
  for (const c of node.children ?? []) artIds(c, out);
  return out;
}

describe('built-in pictures in templates', () => {
  it('every section layout names only registered built-in pictures', () => {
    for (const v of SECTION_VARIANTS) {
      const ids = artIds(buildSection(v.id).root);
      for (const id of ids) expect(known.has(id), `${v.id}: ${id}`).toBe(true);
    }
  });

  it('every template names only registered built-in pictures', () => {
    for (const t of SITE_TEMPLATES) {
      const site = buildSiteFromTemplate(t);
      for (const s of site.sections)
        for (const id of artIds(s.root)) expect(known.has(id), `${t.id}: ${id}`).toBe(true);
    }
  });
});
