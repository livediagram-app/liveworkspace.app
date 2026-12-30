import { describe, expect, it } from 'vitest';
import { followedFill, getBuiltInTheme } from '@liveknowledge/document';
import { templateCanvasOverrides, type TemplateKind } from '@liveknowledge/templates';
import { buildTemplate, buildTemplatedTab } from './template-builders';

// `buildTemplate` is the dispatch that turns a TemplateKind into the
// starting elements when the user picks a template (docs/specs/008-canvas/canvas-and-palette.md's
// picker). Each builder is documented as pure, returning a fresh array of Element.

// Every TemplateKind listed here. Adding a kind to templates.ts
// without adding it here would let a new builder ship without
// purity coverage. The two checks below catch the
// drift at compile time:
//   - `satisfies readonly TemplateKind[]` guarantees every entry IS
//     a TemplateKind (catches typos in this list).
//   - The `MissingFromAllKinds` type computes the set of
//     TemplateKinds NOT in ALL_KINDS; the type assertion below
//     fails to compile when that set is non-empty.
// The previous wording claimed `satisfies` alone enforced
// exhaustiveness, which was wrong: `satisfies` only checks the
// other direction. A template once slipped past the check that way.
const ALL_KINDS = [
  'blank',
  'blank-article',
  'working-backwards',
  'article',
  'meeting-notes',
  'lesson-plan',
  'business-proposal',
  'design-doc',
  'status-report',
  'cover-letter',
  'product-one-pager',
  'research-report',
  'newsletter',
  'case-study',
  'onboarding-handbook',
  'standard-operating-procedure',
] as const satisfies readonly TemplateKind[];

// Real exhaustiveness check: any TemplateKind missing from
// ALL_KINDS surfaces as a non-`never` type and the assignment
// below stops compiling. The `void` discards the unused binding
// without tripping the lint rule.
type MissingFromAllKinds = Exclude<TemplateKind, (typeof ALL_KINDS)[number]>;
const _allKindsExhaustive: [MissingFromAllKinds] extends [never] ? true : never = true;
void _allKindsExhaustive;

describe('buildTemplate', () => {
  it.each(ALL_KINDS)('%s: returns a fresh array per call (no shared mutable state)', (kind) => {
    // Builders are documented as pure, returning "a fresh array of
    // Element". A future revision that memoised or returned a
    // module-level constant would silently let one document's edits
    // leak into another template instantiation. Asserting distinct
    // references rules that out.
    const a = buildTemplate(kind, 0, 0);
    const b = buildTemplate(kind, 0, 0);
    expect(a).not.toBe(b);
    expect(a.length).toBe(b.length);
    if (a.length > 0) expect(a[0]).not.toBe(b[0]);
  });
});

describe('buildTemplatedTab', () => {
  it('stamps the tab id, name, theme, and templateChosen flag', () => {
    const tab = buildTemplatedTab('status-report', 'slate', 'tab-xyz', 'My report');
    expect(tab.id).toBe('tab-xyz');
    expect(tab.name).toBe('My report');
    expect(tab.theme).toBe('slate');
    // templateChosen tracks "the user has explicitly picked a
    // template for this tab" so the picker doesn't pop again on a
    // re-render. A regression that forgets to set it would loop
    // the picker over a freshly-built tab.
    expect(tab.templateChosen).toBe(true);
    expect(tab.elements.length).toBeGreaterThan(0);
  });

  it('carries the template’s canvas overrides: its pages', () => {
    // Catches the regression where the templateCanvasOverrides spread stops reaching the returned tab, or the
    // theme's defaults overwrite it.
    // Its backgrounds land on the theme it is applied in (canvas-and-palette.md "Templates on pages").
    const tab = buildTemplatedTab('status-report', 'slate', 'tab-1', 'report');
    const o = templateCanvasOverrides('status-report');
    const slate = getBuiltInTheme('slate');
    const def = getBuiltInTheme(undefined);
    expect(tab.pages).toEqual(
      o.pages!.map((p) =>
        p.background?.fill
          ? {
              ...p,
              background: { ...p.background, fill: followedFill(p.background.fill, def, slate) },
            }
          : p,
      ),
    );
  });
});
