import { describe, expect, it } from 'vitest';
import type { ModelRequest } from '@liveworkspace/ai';
import { AI_DRAW_ASKS_MAX, AI_DRAW_PLACE_GAP_PX } from '@livediagram/api-schema';
import { elementFingerprint, isBoxed, type Element, type Tab } from '@livediagram/document';
import { applyEditOperations } from '@livediagram/edit-operations';
import { isRedraw, planAiDraw, touchedOf, type AiDrawAsker } from './plan';

// The plan end to end with scripted answers (blueprint ai-drawing.md "Testing"): what each kind of answer becomes,
// the redraw refusal, the repair loop and the gate. No network.

const box = (id: string, label: string, x: number, y = 0, extra: Partial<Element> = {}): Element =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 160,
    height: 64,
    label,
    ...extra,
  }) as Element;
const pinned = (id: string, from: string, to: string): Element => ({
  id,
  type: 'arrow',
  from: { kind: 'pinned', elementId: from, anchor: 'e' },
  to: { kind: 'pinned', elementId: to, anchor: 'w' },
  arrowStyle: 'angled',
});
const tabOf = (elements: Element[], extra: Partial<Tab> = {}): Tab => ({
  id: 't1',
  name: 'Board',
  elements,
  ...extra,
});

const answer = (body: Record<string, unknown>) =>
  JSON.stringify({ reply: 'Done.', summary: 'Change', graph: null, ops: null, ...body });
const flow = {
  style: 'flow',
  nodes: [
    { id: 'start', label: 'Order placed', shape: 'stadium' },
    { id: 'pay', label: 'Take payment' },
    { id: 'ok', label: 'Paid?', shape: 'diamond' },
    { id: 'ship', label: 'Ship order' },
    { id: 'end', label: 'Done', shape: 'stadium' },
  ],
  edges: [
    { from: 'start', to: 'pay' },
    { from: 'pay', to: 'ok' },
    { from: 'ok', to: 'ship', label: 'yes' },
    { from: 'ok', to: 'pay', label: 'no' },
    { from: 'ship', to: 'end' },
  ],
};

// An asker that answers from a script, recording every request.
function scripted(...replies: (string | null)[]) {
  const requests: ModelRequest[] = [];
  const ask: AiDrawAsker = async (request) => {
    requests.push(request);
    return replies[Math.min(requests.length - 1, replies.length - 1)] ?? null;
  };
  return { ask, requests };
}

const input = (tab: Tab, prompt = 'Draw it', selection: string[] = []) => ({
  tab,
  rev: 3,
  prompt,
  selection,
  turns: [],
  maxTokens: 8000,
  viewBudget: 6000,
});

const apply = (tab: Tab, operations: unknown[]) => {
  const out = applyEditOperations(tab, operations as never);
  if ('errors' in out) throw new Error(JSON.stringify(out.errors));
  return out.tab;
};

describe('planAiDraw: create', () => {
  it('draws a graph on an empty tab at the origin as a large create, in one ask', async () => {
    const { ask, requests } = scripted(answer({ graph: flow }));
    const planned = await planAiDraw(input(tabOf([])), ask);
    expect(planned).toMatchObject({ ok: true, asks: 1 });
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    const { draft } = planned;
    expect(draft).toMatchObject({ mode: 'create', large: true, base: { rev: 3, elements: {} } });
    expect(draft.counts.added).toBeGreaterThanOrEqual(10);
    expect(draft.counts.removed).toBe(0);
    expect(draft.lint.counts.error).toBe(0);
    const tab = apply(tabOf([]), draft.operations);
    expect(tab.elements.map((e) => e.id)).toEqual(expect.arrayContaining(['start', 'ship']));
    expect(new Set(draft.touched)).toEqual(new Set(tab.elements.map((e) => e.id)));
    // The empty tab's prompt says a graph is wanted; the outline is empty.
    const sent = requests[0]!.messages[0]!.content as string;
    expect(sent).toContain('The tab is empty');
    expect(requests[0]!.system).toContain('USE "graph"');
  });

  it('names a create from the answer\'s own title, Title Case (ai-drawing.md "Naming")', async () => {
    const { ask, requests } = scripted(answer({ title: 'order   to shipping flow', graph: flow }));
    const planned = await planAiDraw(input(tabOf([])), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    expect(planned.draft.title).toBe('Order to Shipping Flow');
    expect(requests[0]!.system).toContain('"title"');
  });

  it("falls back to the graph's title, then to the largest box's label, never asking again", async () => {
    const titled = scripted(answer({ graph: { ...flow, title: 'Checkout' } }));
    const fromGraph = await planAiDraw(input(tabOf([])), titled.ask);
    if (!fromGraph.ok || !('draft' in fromGraph)) throw new Error('no draft');
    expect(fromGraph.draft.title).toBe('Checkout');
    const bare = scripted(answer({ graph: flow }));
    const fromLabel = await planAiDraw(input(tabOf([])), bare.ask);
    if (!fromLabel.ok || !('draft' in fromLabel)) throw new Error('no draft');
    expect(fromLabel.draft.title).toBeTruthy();
    expect(bare.requests).toHaveLength(1);
  });

  it('places a create right of the content, renames colliding ids and keeps every element as it was', async () => {
    const existing = [box('pay', 'Existing', 0), box('other', 'Other', 300)];
    const tab = tabOf(existing, { theme: 'ocean' });
    const { ask } = scripted(answer({ graph: flow }));
    const planned = await planAiDraw(input(tab, 'Draw a separate payment flow'), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    const after = apply(tab, planned.draft.operations);
    for (const el of existing)
      expect(elementFingerprint(after.elements.find((e) => e.id === el.id)!)).toBe(
        elementFingerprint(el),
      );
    expect(after.elements.some((e) => e.id === 'pay-2')).toBe(true);
    const added = after.elements.filter((e) => !existing.some((x) => x.id === e.id));
    const minX = Math.min(...added.filter(isBoxed).map((e) => e.x));
    expect(minX).toBe(460 + AI_DRAW_PLACE_GAP_PX);
  });

  it('draws into a selected empty frame, growing it to hold the drawing', async () => {
    const frame = box('f', 'Checkout', 0, 0, {
      shape: 'frame',
      width: 200,
      height: 120,
    });
    const tab = tabOf([frame, box('far', 'Far', 2000, 2000)]);
    const { ask, requests } = scripted(answer({ graph: flow }));
    const planned = await planAiDraw(input(tab, 'Fill this', ['f']), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    expect(requests[0]!.messages[0]!.content).toContain('selected the empty frame');
    const after = apply(tab, planned.draft.operations);
    const grown = after.elements.find((e) => e.id === 'f')!;
    const inside = after.elements.filter(isBoxed).filter((e) => e.id === 'start')[0]!;
    if (!isBoxed(grown)) throw new Error('frame');
    expect(grown.width).toBeGreaterThan(200);
    expect(inside.x).toBeGreaterThan(grown.x);
    expect(inside.y).toBeGreaterThan(grown.y);
  });

  it('marks BPMN nodes with their symbol and lays them out as its shape', async () => {
    const bpmn = {
      nodes: [
        { id: 's', label: 'Start', bpmn: 'start' },
        { id: 't', label: 'Review claim', bpmn: 'task-user' },
        { id: 'e', label: 'End', bpmn: 'end' },
      ],
      edges: [
        { from: 's', to: 't' },
        { from: 't', to: 'e' },
      ],
    };
    const { ask } = scripted(answer({ graph: bpmn }));
    const planned = await planAiDraw(input(tabOf([])), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    const tab = apply(tabOf([]), planned.draft.operations);
    expect(tab.elements.find((e) => e.id === 's')).toMatchObject({
      shape: 'circle',
      bpmn: 'start',
    });
    expect(tab.elements.find((e) => e.id === 't')).toMatchObject({ bpmn: 'task-user' });
  });
});

describe('planAiDraw: edit', () => {
  const tab = tabOf([box('a', 'Sign in', 0), box('b', 'Pay', 300), pinned('ab', 'a', 'b')]);

  it('applies a small edit directly, keeping untouched elements, with a base naming what it read', async () => {
    const { ask, requests } = scripted(
      answer({ ops: 'set "Pay" label="Take payment"\nadd square id=retry label="Retry" below:b' }),
    );
    const planned = await planAiDraw(input(tab, 'rename pay and add a retry', ['b']), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    const { draft } = planned;
    expect(draft).toMatchObject({ mode: 'edit', large: false, counts: { added: 1, changed: 1 } });
    expect(draft.base.elements).toHaveProperty('b');
    expect(draft.touched).toEqual(expect.arrayContaining(['b', 'retry']));
    expect(draft.lines.length).toBeGreaterThan(0);
    const after = apply(tab, draft.operations);
    expect(elementFingerprint(after.elements.find((e) => e.id === 'a')!)).toBe(
      elementFingerprint(tab.elements[0]!),
    );
    // The selection is named by the outline's refs, and the outline is sent.
    const sent = requests[0]!.messages[0]!.content as string;
    expect(sent).toContain('selected these elements');
    expect(sent).toContain('Sign in');
  });

  it('gives an edit no title, whatever the answer says', async () => {
    const { ask } = scripted(answer({ title: 'Renamed', ops: 'set "Pay" label="Take payment"' }));
    const planned = await planAiDraw(input(tab, 'rename pay'), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error('no draft');
    expect(planned.draft.title).toBeUndefined();
  });

  it('marks a change of eight or more elements large', async () => {
    const ops = Array.from(
      { length: 8 },
      (_, i) => `add square id=n${i} label="Step ${i}" below:${i ? `n${i - 1}` : 'a'}`,
    );
    const { ask } = scripted(answer({ ops: ops.join('\n') }));
    const planned = await planAiDraw(input(tab, 'add eight steps'), ask);
    if (!planned.ok || !('draft' in planned)) throw new Error(JSON.stringify(planned));
    expect(planned.draft.large).toBe(true);
  });

  it('refuses a redraw, asking again, and fails when the AI keeps redrawing', async () => {
    const { ask, requests } = scripted(answer({ ops: 'rm a\nrm b' }));
    const planned = await planAiDraw(
      input(tabOf([...tab.elements, box('c', 'C', 600)]), 'tidy'),
      ask,
    );
    expect(planned).toEqual({ ok: false, error: 'ai_draw_redraw', asks: AI_DRAW_ASKS_MAX });
    expect(requests).toHaveLength(AI_DRAW_ASKS_MAX);
    expect(requests[1]!.messages[2]!.content).toContain('removes most of the diagram');
  });

  it("asks again with the reader's words, and keeps the repaired answer", async () => {
    const { ask, requests } = scripted('not json', answer({ ops: 'set a label="Log in"' }));
    const planned = await planAiDraw(input(tab, 'rename'), ask);
    expect(planned).toMatchObject({ ok: true, asks: 2, repaired: true });
    expect(requests[1]!.messages).toHaveLength(3);
    expect(requests[1]!.messages[1]).toEqual({ role: 'assistant', content: 'not json' });
  });

  it("says the engine's rejection back, refusing after three asks", async () => {
    const { ask, requests } = scripted(answer({ ops: 'set nothing-here label="x"' }));
    const planned = await planAiDraw(input(tab, 'rename'), ask);
    expect(planned).toMatchObject({ ok: false, error: 'ai_draw_unreadable', asks: 3 });
    expect(requests[1]!.messages[2]!.content).toContain('nothing-here');
  });

  it('fails a result that brings in an overlap on what it touched, telling the AI the finding', async () => {
    const { ask, requests } = scripted(
      answer({ ops: 'add square id=c label="On top" at:20,10' }),
      answer({ ops: 'add square id=c label="Beside" below:a' }),
    );
    const planned = await planAiDraw(input(tab, 'add c'), ask);
    expect(planned).toMatchObject({ ok: true, asks: 2, repaired: true });
    expect(requests[1]!.messages[2]!.content).toContain('failed the layout check');
  });

  it('refuses a result still unclean after three asks, naming the findings', async () => {
    const { ask } = scripted(answer({ ops: 'add square id=c label="On top" at:20,10' }));
    const planned = await planAiDraw(input(tab, 'add c'), ask);
    expect(planned).toMatchObject({ ok: false, error: 'ai_draw_unclean', asks: 3 });
    if (planned.ok) throw new Error('passed');
    expect(planned.findings?.length).toBeGreaterThan(0);
  });

  it('answers in words when there is nothing to change', async () => {
    const { ask } = scripted(
      JSON.stringify({ reply: 'It already reads left to right.', summary: '' }),
    );
    expect(await planAiDraw(input(tab, 'make it flow right'), ask)).toEqual({
      ok: true,
      nothing: 'It already reads left to right.',
      asks: 1,
    });
  });

  it('stops at once when the provider fails', async () => {
    const { ask, requests } = scripted(null);
    expect(await planAiDraw(input(tab), ask)).toEqual({
      ok: false,
      error: 'ai_draw_failed',
      asks: 1,
    });
    expect(requests).toHaveLength(1);
  });

  it('sends earlier turns for a follow-up', async () => {
    const { ask, requests } = scripted(answer({ ops: 'set a label="x"' }));
    await planAiDraw(
      {
        ...input(tab, 'make it vertical'),
        turns: [{ prompt: 'draw a login flow', summary: 'Login flow', refs: ['a'] }],
      },
      ask,
    );
    const sent = requests[0]!.messages[0]!.content as string;
    expect(sent).toContain('<earlier_turns>');
    expect(sent).toContain('draw a login flow');
  });
});

describe('touchedOf and isRedraw', () => {
  it('names adds and updates, never removes or reorders', () => {
    const el = box('a', 'A', 0);
    expect([
      ...touchedOf({
        elementOps: [
          { kind: 'add', element: el, at: 0 },
          { kind: 'update', element: box('b', 'B', 0) },
          { kind: 'remove', id: 'c' },
          { kind: 'reorder', ids: ['a'] },
        ],
      }),
    ]).toEqual(['a', 'b']);
  });

  it('calls half a tab of four or more removed a redraw, and a small tab never', () => {
    const four = tabOf([box('a', 'A', 0), box('b', 'B', 0), box('c', 'C', 0), box('d', 'D', 0)]);
    const rm = (ids: string[]) => ({
      elementOps: ids.map((id) => ({ kind: 'remove' as const, id })),
    });
    expect(isRedraw(four, rm(['a', 'b']))).toBe(true);
    expect(isRedraw(four, rm(['a']))).toBe(false);
    expect(isRedraw(tabOf(four.elements.slice(0, 3)), rm(['a', 'b', 'c']))).toBe(false);
  });
});
