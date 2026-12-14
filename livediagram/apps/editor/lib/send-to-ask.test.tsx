// @vitest-environment jsdom
// Send To in livediagram (liveworkspace/docs/specs/004-index/send-to.md "Where it is"; make-plan-cards.md "Where", Work
// Tracker 1594 and 1664): the Plan tile opens Make Plan Cards' preview for two or more shapes with words, else the
// shared picker; the Knowledge Base tile reads this app's capture while the host offers it. The multi-selection toolbar
// carries no Send to Plan or Knowledge Base button for anyone: a read-only session's has Send To alone.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livediagram/document';

const knowledge = vi.hoisted(() => ({ on: true }));
const captured = vi.hoisted(() => vi.fn((ids: Iterable<string>) => ({ ids: [...ids] })));
vi.mock(
  '@liveworkspace/workbench/components/send-to-knowledge/send-to-knowledge-entry',
  async (load) => ({
    ...(await load<object>()),
    canSendKnowledgeHere: () => knowledge.on,
  }),
);
vi.mock('@/lib/knowledge-send', () => ({ captureSelected: captured }));
vi.mock('@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry', async (load) => ({
  ...(await load<object>()),
  canSendHere: () => true,
}));

import {
  onSendTo,
  type SendToAsk,
} from '@liveworkspace/workbench/components/send-to/send-to-entry';
import { MultiSelectionToolbar, multiToolbarActs } from '@/components/canvas/MultiSelectionToolbar';
import { onMakePlanCards } from '@/lib/plan-cards/make-entry';
import { box } from '@/lib/plan-cards/test-elements';
import { sendToAsk } from './send-to-ask';

const two = [box('a', 'A'), box('b', 'B')];
const text = (id: string, label: string) =>
  ({ id, type: 'text', x: 0, y: 0, width: 10, height: 10, label }) as unknown as Element;

afterEach(() => {
  cleanup();
  knowledge.on = true;
  captured.mockClear();
});

describe('sendToAsk', () => {
  it('opens Make Plan Cards read from the selection for two shapes with words', () => {
    const asked = vi.fn();
    const off = onMakePlanCards(asked);
    const ask = sendToAsk(two);
    expect(ask.elements).toBe(two);
    ask.plan!();
    expect(asked).toHaveBeenCalledWith({ only: ['a', 'b'] });
    off();
  });

  it('leaves Plan to the shared picker for fewer shapes, words only in texts, or no preview host', () => {
    const off = onMakePlanCards(() => {});
    expect(sendToAsk([box('a', 'A'), text('t', 'Note')]).plan).toBeUndefined();
    expect(sendToAsk([text('t', 'One'), text('u', 'Two')]).plan).toBeUndefined();
    off();
    expect(sendToAsk(two).plan).toBeUndefined();
  });

  it("hands Knowledge Base this app's capture, only while the host offers it", () => {
    sendToAsk(two).knowledge!();
    expect(captured).toHaveBeenCalledWith(['a', 'b']);
    knowledge.on = false;
    expect(sendToAsk(two).knowledge).toBeUndefined();
  });
});

describe('the multi-selection toolbar', () => {
  const props = {
    allLocked: false,
    selectedElements: two,
    onDuplicate: () => {},
    onDelete: () => {},
    onToggleLock: () => {},
    onExport: () => {},
  };

  it('has no send buttons for an Editor, and Send To alone for a read-only session', async () => {
    const heard: SendToAsk[] = [];
    const off = onSendTo((ask) => heard.push(ask));
    const { rerender } = render(
      <MultiSelectionToolbar {...props} onFilter={() => {}} onOpenContextMenu={() => {}} />,
    );
    expect(await screen.findByRole('button', { name: 'Delete selected elements' })).toBeTruthy();
    for (const name of [
      'Send selected elements to a plan',
      'Send selected items to a knowledge base',
      'Send selected elements to another app',
    ])
      expect(screen.queryByRole('button', { name })).toBeNull();
    rerender(<MultiSelectionToolbar {...props} readOnly />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Send selected elements to another app' }),
    );
    expect(heard[0]!.elements).toBe(two);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    off();
  });

  it('shows the read-only toolbar only while Send To is offered', () => {
    expect(multiToolbarActs(false)).toBe(true);
    expect(multiToolbarActs(true)).toBe(false);
    const off = onSendTo(() => {});
    expect(multiToolbarActs(true)).toBe(true);
    off();
  });
});
