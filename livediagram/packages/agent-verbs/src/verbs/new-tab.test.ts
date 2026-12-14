import { describe, expect, it, vi } from 'vitest';
import type { GraphInput } from '@livediagram/document';

// The untangle is scripted (its own suite is untangle.test.ts): here, what the body becomes.
const step = vi.hoisted(() => ({ untangleStep: vi.fn() }));
vi.mock('../untangle', () => step);

import { askedLook, dressed, elementsTab, laidOut, lookOf } from './new-tab';

// A new tab's look and layout (docs/specs/015-api/cli.md "Commands"), as create_document and add_tab take them.
const notices: string[] = [];
const ctx = { notice: (line: string) => void notices.push(line) };
const graph: GraphInput = {
  nodes: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
  ],
  edges: [{ from: 'a', to: 'b' }],
};

describe('askedLook', () => {
  it("takes the flags, the file's own look filling what they leave out", () => {
    expect(
      askedLook({ theme: 'forest' }, { theme: 'ocean', finish: 'sketch', font: 'inter' }),
    ).toEqual({ theme: 'forest', finish: 'sketch', font: 'inter' });
    expect(askedLook({ style: 'auto' })).toEqual({ style: 'auto' });
    expect(askedLook({ finish: 'sketch', font: 'inter' }, { theme: 'ocean' })).toEqual({
      theme: 'ocean',
      finish: 'sketch',
      font: 'inter',
    });
  });

  it('refuses an unknown style, theme, finish or font before anything is sent', () => {
    expect(() => askedLook({ finish: 'glossy' })).toThrow(/^Unknown finish "glossy"/);
    expect(() => askedLook({ style: 'nope' })).toThrow(/^Unknown style "nope"/);
  });
});

describe('lookOf', () => {
  it('picks the look the diagrams suit for auto, and says it', () => {
    notices.length = 0;
    const look = lookOf(ctx, { style: 'auto' }, [
      { name: 'Stack', body: { graph: { ...graph, style: 'c4' } } },
      { name: 'Board', body: { template: 'kanban' } },
      { name: 'Seq', body: { mermaid: 'sequenceDiagram\n a->>b: hi' } },
      { name: 'Raw', body: { elements: [] } },
    ]);
    expect(look.drawn).toMatchObject({ theme: 'steel', finish: 'professional', font: 'inter' });
    // A template keeps its own design unless a look is named.
    expect(look.template).toEqual({});
    expect(notices).toEqual([
      expect.stringMatching(/^look: architecture \(.*Change it with livediagram tab style/),
    ]);
  });

  it('picks nothing without auto, or with only templates, and dresses a template in a named look', () => {
    notices.length = 0;
    expect(lookOf(ctx, { theme: 'forest' }, [{ name: 'A', body: { graph } }]).drawn).toEqual({
      theme: 'forest',
    });
    expect(lookOf(ctx, { style: 'auto' }, [{ name: 'B', body: { template: 'kanban' } }])).toEqual({
      drawn: {},
      template: {},
    });
    expect(
      lookOf(ctx, { style: 'workshop' }, [{ name: 'B', body: { template: 'kanban' } }]).template,
    ).toMatchObject({ theme: 'sand', finish: 'marker' });
    expect(notices).toEqual([]);
  });
});

describe('dressed', () => {
  it('sets the look, dropping what the body carried', () => {
    expect(dressed({ graph, theme: 'ocean', finish: 'sketch', font: 'inter' }, {})).toEqual({
      graph,
    });
    expect(dressed({ graph }, { theme: 'forest', finish: 'marker', font: 'caveat' })).toEqual({
      graph,
      theme: 'forest',
      finish: 'marker',
      font: 'caveat',
    });
  });
});

describe('laidOut', () => {
  it('sets the layout asked, else the file’s, untouched without tidy', () => {
    expect(laidOut(ctx, { elements: [] }, { layout: 'auto' }, 'T')).toEqual({
      elements: [],
      layout: 'auto',
    });
    expect(laidOut(ctx, { elements: [], layout: 'preserve' }, {}, 'T')).toEqual({
      elements: [],
      layout: 'preserve',
    });
    expect(laidOut(ctx, { graph }, {}, 'T')).toEqual({ graph });
    expect(step.untangleStep).not.toHaveBeenCalled();
  });

  it('sends the graph a tidy found, for a graph or a Mermaid, and says so', () => {
    notices.length = 0;
    const turned = { ...graph, lines: 'curved' as const };
    step.untangleStep.mockReturnValue({ graph: turned, tidied: true, notes: ['untangled'] });
    expect(laidOut(ctx, { graph, theme: 'forest' }, { tidy: true }, 'T')).toEqual({
      graph: turned,
      theme: 'forest',
    });
    expect(laidOut(ctx, { mermaid: 'flowchart LR\n a --> b' }, { tidy: true }, 'T')).toEqual({
      graph: turned,
    });
    expect(notices).toEqual(['untangled', 'untangled']);
  });

  it('keeps the source when the tidy found nothing better, or could not read it', () => {
    step.untangleStep.mockImplementation((g: unknown) => ({ graph: g, tidied: true, notes: [] }));
    expect(laidOut(ctx, { graph }, { tidy: true }, 'T')).toEqual({ graph });
    const mermaid = 'flowchart LR\n a --> b';
    expect(laidOut(ctx, { mermaid }, { tidy: true }, 'T')).toEqual({ mermaid });
    step.untangleStep.mockReturnValue({ tidied: false, notes: [] });
    expect(laidOut(ctx, { graph: { nodes: 'x' } }, { tidy: true }, 'T')).toEqual({
      graph: { nodes: 'x' },
    });
    expect(step.untangleStep).toHaveBeenLastCalledWith(undefined, null, { tidy: true }, 'T');
  });

  it('lays elements out as the tidy chose, a template as it is', () => {
    step.untangleStep.mockReturnValue({ layout: 'auto', tidied: true, notes: [] });
    expect(laidOut(ctx, { elements: [] }, { tidy: true }, 'T')).toEqual({
      elements: [],
      layout: 'auto',
    });
    step.untangleStep.mockReturnValue({ tidied: false, notes: [] });
    expect(laidOut(ctx, { template: 'kanban' }, { tidy: true }, 'T')).toEqual({
      template: 'kanban',
    });
  });
});

describe('elementsTab', () => {
  const box = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 120, height: 60 };

  it('compiles elements as a replace does, laid out and dressed', () => {
    const tab = elementsTab('t1', 'Raw', {
      elements: [box],
      layout: 'preserve',
      theme: 'forest',
      finish: 'sketch',
      font: 'inter',
      sources: undefined,
    }) as { id: string; name: string; theme: string; finish: string; font: string };
    expect(tab).toMatchObject({
      id: 't1',
      name: 'Raw',
      theme: 'forest',
      finish: 'sketch',
      font: 'inter',
    });
    expect(elementsTab('t2', 'Plain', { elements: [] })).toMatchObject({ id: 't2', name: 'Plain' });
  });

  it('refuses elements the engine refuses, in its words', () => {
    let refusal: unknown;
    try {
      elementsTab('t1', 'Bad', { elements: [box, box], sources: { files: [] } as never });
    } catch (err) {
      refusal = err;
    }
    expect(refusal).toMatchObject({
      status: 422,
      message: 'tab "Bad": its elements were refused',
      hint: 'livediagram guide build',
    });
    expect((refusal as { lines: string[] }).lines.at(-1)).toBe('nothing was applied');
  });
});
