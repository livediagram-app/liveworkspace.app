import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createText, ELEMENT_FIELD_NAMES, type Element, type Tab } from '@livedocuments/document';
import { PERSON_ID_FIELDS } from '@liveworkspace/document-views/document';
import { CHECKOUT_REV, checkoutTab } from '@liveworkspace/document-views/testing/checkout-tab';
import { shapeAt } from '@liveworkspace/document-views/testing/build';
import { diffView, renderView, selectionReference } from './views';

// What this product binds into the shared views (@liveworkspace/document-views/document, whose tests hold the rest).
describe('the ids of people (docs/specs/024-agents/blueprints/document-views.md)', () => {
  it('leaves no top-level field holding an id unaccounted for', () => {
    const notPeople = new Set([
      'layerId',
      'iconId',
      'stickerId',
      'imageId',
      // A cut-out's original picture, an image id like imageId
      // (liveworkspace/docs/specs/011-workbench/remove-background.md).
      'originalImageId',
      // The tab a tab window shows (docs/specs/009-elements/tab-window.md).
      'windowTabId',
    ]);
    const roots = new Set(PERSON_ID_FIELDS.map((p) => p.split(/[.[{]/)[0]));
    const idLike = Object.values(ELEMENT_FIELD_NAMES)
      .flat()
      .filter((field) => /(Id|Ids|voters|By)$/.test(field));
    for (const field of idLike) expect(notPeople.has(field) || roots.has(field)).toBe(true);
  });
});

describe('the selection reference', () => {
  it('names this product and its command', () => {
    const { text } = selectionReference({
      documentId: 'doc-1',
      documentName: 'Plan',
      tab: { id: 'tab-1', name: 'One', elements: [] },
      tabIds: ['tab-1'],
      rev: 3,
      selectedIds: [],
    });
    expect(text.startsWith('[livedocuments] "Plan"')).toBe(true);
  });
});

describe('the attributes only these elements have', () => {
  const tab = (el: Element): Tab => ({ id: 't', name: 'T', elements: [el] });
  const outline = (el: Element) => {
    const out = renderView({ view: 'outline', style: true }, tab(el));
    return out.ok ? out.text : '';
  };
  const square = shapeAt('square', 'x', 0, 0);

  it('flags a shape holding what sits inside, in the outline and once in the diff', () => {
    expect(outline({ ...square, container: true })).toContain(' container');
    expect(outline(square)).not.toContain('container');
    const { json } = diffView(tab(square), tab({ ...square, container: true }), {
      since: 1,
      rev: 2,
    });
    expect(json.changes[0]!.changes.map((c) => c.field)).toEqual(['container']);
  });

  // docs/specs/011-theme/page-designs.md "Backdrop per text box": a pinned text says so; Auto prints nothing.
  it('prints backdrop=on or backdrop=off on a pinned text, nothing on an Auto one', () => {
    expect(outline({ ...createText(0, 0), backdrop: 'on' })).toContain(' backdrop=on');
    expect(outline({ ...createText(0, 0), font: 'serif', backdrop: 'off' })).toContain(
      ' font=serif backdrop=off',
    );
    expect(outline(createText(0, 0))).not.toContain('backdrop');
  });
});

describe('the outline of the checkout tab (R8)', () => {
  it('prints the research render, with the revision on the header', () => {
    const research = readFileSync(
      new URL('../../../docs/research/agent-cli/compact-representations.md', import.meta.url),
      'utf8',
    );
    const block = research.split('### 4.1 Rendered\n\n```text\n')[1]!.split('\n```')[0]!;
    // The research drew an actor, an entity and frames, kinds since retired: the fixture holds a circle, a square and
    // stacks there.
    const [header, ...rest] = block
      .replace('actor b811', 'circle b811')
      .replace(/entity cb02 "Order" \{.*\}/, 'square cb02 "Order"')
      .replace('16 boxes, 3 frames,', '19 boxes,')
      .replace(/^frame (\w+ "\w+")$/gm, 'stack $1 direction=row')
      // Element links and notes are retired (docs/specs/009-elements/links-and-notes-retired.md): never printed.
      .replace(/ note="[^"]*"…?/g, '')
      .replace(/ link=\S+/g, '')
      .split('\n');
    // The research drew a diagram tab; every tab now has pages, which the header counts before its threads.
    const paged = header!.replace(' · threads', ' · 1 page: 1 infographic (view pages) · threads');
    const out = renderView({ view: 'outline' }, checkoutTab(), { rev: CHECKOUT_REV });
    expect(out.ok && out.text).toBe([`${paged} · rev 41`, ...rest].join('\n'));
  });
});
