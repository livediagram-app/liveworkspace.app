// @vitest-environment jsdom
// Edit with AI in Tools on a model tab (docs/specs/032-model/model-ai.md "In Tools"; Work Tracker 1843): the row under
// Find after Ask AI, pinned by default, the asking wording for a Participant and a Viewer, gone with No AI and off a
// model tab, Sign In for a guest, its view opening inside Tools, and the publisher handing the view the model.
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./ModelAiPanel', () => ({ ModelAiToolView: () => <p>The thread</p> }));
const host = vi.hoisted(() => ({
  ctx: { accountUserId: 'u1', can: { level: 'edit' } } as {
    accountUserId: string | null;
    can: { level: string };
  },
  ai: true,
}));
vi.mock('@/app/design/[id]/EditorContext', () => ({ useEditorContext: () => host.ctx }));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => host.ai }));

import { useToolsDoorItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelAiHost } from './model-ai-host';
import { modelAiRoleOf } from './model-ai-role';
import {
  MODEL_AI_TOOL_ID,
  ModelAiToolsPublisher,
  useModelAiToolsItem,
} from './model-ai-tools-item';

afterEach(() => {
  cleanup();
  host.ctx = { accountUserId: 'u1', can: { level: 'edit' } };
  host.ai = true;
});

const base = { aiEnabled: true, modelTab: true, role: 'edit', signedIn: true } as const;
const item = (over: Partial<Parameters<typeof useModelAiToolsItem>[0]> = {}) =>
  renderHook(() => useModelAiToolsItem({ ...base, ...over })).result.current;

describe('useModelAiToolsItem', () => {
  it('is Edit with AI, under Find after Ask AI, used beside the model, pinned by default', () => {
    const row = item();
    expect(row).toMatchObject({
      id: MODEL_AI_TOOL_ID,
      group: 'find',
      rank: 1,
      label: 'Edit with AI',
      shortLabel: 'Edit with AI',
      description: 'Ask for changes to this model.',
      keepOpen: true,
      pinnedByDefault: true,
    });
    expect(MODEL_AI_TOOL_ID).toBe('edit-with-ai');
    expect(row?.badges).toBeUndefined();
  });

  it('tells a Participant and a Viewer they ask, not change', () => {
    for (const role of ['participate', 'view'] as const) {
      const row = item({ role });
      expect(row?.label).toBe('Ask AI About This Model');
      expect(row?.shortLabel).toBe('Ask This Model');
      expect(row?.description).toBe('Ask about this model.');
      expect(row?.pinnedByDefault).toBe(true);
    }
  });

  it('is not offered with No AI on, or off a model tab', () => {
    expect(item({ aiEnabled: false })).toBeNull();
    expect(item({ modelTab: false })).toBeNull();
  });

  it('asks a guest to sign in', () => {
    expect(item({ signedIn: false })?.badges).toEqual(['Sign In']);
  });

  it('opens its view inside Tools', async () => {
    const row = item();
    render(<>{row?.view?.({ back: () => {}, close: () => {}, sheet: false, nest: () => {} })}</>);
    expect(await screen.findByText('The thread')).toBeTruthy();
  });

  it('keeps one row while nothing it shows changes', () => {
    const { result, rerender } = renderHook((p: typeof base) => useModelAiToolsItem(p), {
      initialProps: base,
    });
    const first = result.current;
    rerender({ ...base });
    expect(result.current).toBe(first);
  });
});

describe('modelAiRoleOf', () => {
  it('an Editor edits; a Participant participates; anyone else views', () => {
    expect(modelAiRoleOf('edit')).toBe('edit');
    expect(modelAiRoleOf('participate')).toBe('participate');
    expect(modelAiRoleOf('view')).toBe('view');
    expect(modelAiRoleOf(undefined)).toBe('view');
  });
});

describe('ModelAiToolsPublisher', () => {
  const view = { tabId: 't1' } as unknown as ModelEditorView;
  function Door() {
    const items = useToolsDoorItems();
    return <p data-testid="door">{items.map((i) => `${i.id}:${i.label}`).join(',')}</p>;
  }

  it('puts Edit with AI in Tools for the role, and hands its view the model and Undo', () => {
    const onUndo = vi.fn();
    const { rerender, unmount } = render(
      <>
        <ModelAiToolsPublisher model={view} onUndo={onUndo} />
        <Door />
      </>,
    );
    expect(screen.getByTestId('door').textContent).toBe('edit-with-ai:Edit with AI');
    expect(modelAiHost()).toEqual({ view, onUndo });
    host.ctx = { accountUserId: 'u1', can: { level: 'view' } };
    rerender(
      <>
        <ModelAiToolsPublisher model={view} onUndo={onUndo} />
        <Door />
      </>,
    );
    expect(screen.getByTestId('door').textContent).toBe('edit-with-ai:Ask AI About This Model');
    act(() => unmount());
    expect(modelAiHost()).toBeNull();
  });

  it('offers nothing with No AI on, and hands no model while the tab loads', () => {
    host.ai = false;
    render(
      <>
        <ModelAiToolsPublisher model={null} onUndo={() => {}} />
        <Door />
      </>,
    );
    expect(screen.getByTestId('door').textContent).toBe('');
    expect(modelAiHost()).toBeNull();
  });
});
