import { describe, expect, it } from 'vitest';
import { WIREFRAME_LAYOUTS } from './wireframe-layouts';
import { WIREFRAME_FLOWS, isWireframeFlowKind } from './template-builders-wireframe-flows';
import { buildTemplate } from './build-template';
import { templatePages } from './template-pages';
import { TEMPLATES } from './templates';

// docs/specs/007-editor/wireframe-pages.md "Templates": the site templates are data over the layout catalogue.
const layoutCategory = new Map(WIREFRAME_LAYOUTS.map((l) => [l.id, l.category]));

describe('wireframe flows', () => {
  it('use only layouts made for a browser: never a watch layout', () => {
    for (const [kind, flow] of Object.entries(WIREFRAME_FLOWS)) {
      for (const s of flow.screens) {
        expect(layoutCategory.has(s.layout), `${kind} ${s.layout}`).toBe(true);
        expect(layoutCategory.get(s.layout), `${kind} ${s.layout}`).not.toBe('wf-watch');
        expect(flow.device, kind).toBe('browser');
      }
      expect(new Set(flow.screens.map((s) => s.name)).size, kind).toBe(flow.screens.length);
    }
  });
});

describe('the flows gathered from their data files', () => {
  it('hold every wireframe template but the blanks', () => {
    for (const t of TEMPLATES)
      if (t.kind.startsWith('wireframe-')) expect(isWireframeFlowKind(t.kind), t.kind).toBe(true);
  });
});

describe('templates on pages', () => {
  it('opens every flow on one named page per screen, each page drawn on', () => {
    for (const t of TEMPLATES) {
      if (!isWireframeFlowKind(t.kind)) continue;
      const count = WIREFRAME_FLOWS[t.kind].screens.length;
      const pages = templatePages(t.kind)!;
      expect(pages, t.kind).toHaveLength(count);
      for (const p of pages) expect(p.name, t.kind).toBeTruthy();
      expect(buildTemplate(t.kind, 0, 0).length, t.kind).toBeGreaterThan(count);
    }
  });
});
