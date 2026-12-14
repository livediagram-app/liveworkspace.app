// @vitest-environment jsdom
// The page's Sent From chip (liveworkspace/docs/specs/004-index/send-to-knowledge.md "The chips"): drawn after the line
// that links back to a received place, from the knowledgebase's received sends.
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: {} }));

import type { KnowledgeReceived } from '@liveworkspace/index-client';
import { setKnowledgeReceivedSource } from '@liveworkspace/workbench/components/send-to-knowledge/knowledge-received-store';
import { articleReceivedSpec, receivedChipDom } from './article-received';

const LINK = 'https://www.livediagram.app/document/D#t=t1&el=a';
const received: KnowledgeReceived = {
  id: 'ks_1',
  page: 'p1',
  place: LINK,
  source: { app: 'livediagram', id: 'D', title: 'Payments Flow' },
};
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  setKnowledgeReceivedSource(null);
});

describe('the Sent From chip', () => {
  const block = (href: string | null) => ({
    attrs: {},
    isTextblock: true,
    nodeSize: 10,
    forEach: (f: (child: { marks: unknown[] }) => void) => {
      f({ marks: [] });
      f({ marks: href ? [{ type: { name: 'link' }, attrs: { href } }] : [] });
    },
  });
  // What the test's draw makes of a page: its chips, each with its place and button.
  const drawn = (set: unknown) => set as { pos: number; toDOM: () => HTMLElement }[];
  const draw = {
    widget: (pos: number, toDOM: () => Node, spec: { key: string }) => ({ pos, toDOM, spec }),
    set: (_doc: unknown, decos: unknown[]) => decos,
    empty: [] as unknown[],
  };
  const stateOf = (blocks: ReturnType<typeof block>[]) =>
    ({
      doc: {
        forEach: (f: (n: unknown, pos: number) => void) => blocks.forEach((b, i) => f(b, i * 10)),
      },
    }) as never;

  it('draws after a line that links to a received place, and nowhere else', async () => {
    // Nothing received: no walk, no chips.
    expect(articleReceivedSpec(draw as never).props.decorations(stateOf([block(LINK)]))).toEqual(
      [],
    );
    const reader = { knowledgeReceived: vi.fn().mockResolvedValue({ received: [received] }) };
    setKnowledgeReceivedSource('K', null, reader);
    await flush();
    const spec = articleReceivedSpec(draw as never);
    const decos = drawn(
      spec.props.decorations(stateOf([block(null), block(LINK), block('https://other')])),
    );
    expect(decos.map((d) => d.pos)).toEqual([19]);
    const chip = decos[0]!.toDOM();
    expect(chip.textContent).toBe('Payments Flow');
    expect(chip.getAttribute('aria-label')).toBe('Open “Payments Flow” in livediagram');
    const opened = vi.spyOn(window, 'open').mockImplementation(() => null);
    chip.click();
    expect(opened).toHaveBeenCalledWith(LINK, '_blank', 'noopener,noreferrer');
  });

  it('walks a page once per doc, and again only when the received sends change', async () => {
    const reader = { knowledgeReceived: vi.fn().mockResolvedValue({ received: [received] }) };
    setKnowledgeReceivedSource('K', null, reader);
    await flush();
    const spec = articleReceivedSpec(draw as never);
    const walked = vi.fn();
    const linked = block(LINK);
    const page = {
      ...linked,
      forEach: (f: (child: { marks: unknown[] }) => void) => {
        walked();
        linked.forEach(f);
      },
    };
    const state = stateOf([page]);
    const first = spec.props.decorations(state);
    // A redraw of the same doc (a selection move) reuses the drawn chips.
    expect(spec.props.decorations(state)).toBe(first);
    expect(walked).toHaveBeenCalledTimes(1);
    // A new doc (an edit) walks again.
    spec.props.decorations(stateOf([page]));
    expect(walked).toHaveBeenCalledTimes(2);
    // The received sends changing redraws the same doc.
    const renamed = { ...received, source: { ...received.source, title: 'Renamed' } };
    const rereader = { knowledgeReceived: vi.fn().mockResolvedValue({ received: [renamed] }) };
    setKnowledgeReceivedSource('K2', null, rereader);
    await flush();
    const again = drawn(spec.props.decorations(state));
    expect(walked).toHaveBeenCalledTimes(3);
    expect(again.map((d) => d.toDOM().textContent)).toEqual(['Renamed']);
  });

  it('names an untitled source plainly', () => {
    expect(receivedChipDom({ app: 'liveplanner', title: '' }, LINK).textContent).toBe('Untitled');
  });
});
