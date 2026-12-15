// @vitest-environment jsdom
// Edit with AI in Tools (docs/specs/026-plan/plan-ai.md "In Tools"; Work Tracker 1838): the row under Find after Ask
// AI, a Viewer's wording, gone with No AI and on a Session tab, Sign In for a guest, and its view opening inside Tools.
import { cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./PlanAiPanel', () => ({ PlanAiToolView: () => <p>The thread</p> }));
const host = vi.hoisted(() => ({
  ctx: { isReadOnly: false, accountUserId: 'u1' } as {
    isReadOnly: boolean;
    accountUserId: string | null;
  },
  plan: { canEditCards: true } as { canEditCards: boolean } | undefined,
  kind: 'sheet' as string | null,
  ai: true,
}));
vi.mock('@/app/project/[id]/EditorContext', () => ({ useEditorContext: () => host.ctx }));
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => host.plan }));
vi.mock('@/hooks/plan/plan-cover-store', () => ({ usePlanTabKind: () => host.kind }));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => host.ai }));

import { useToolsDoorItems } from '@liveworkspace/workbench/components/chrome/tools-door';
import { PLAN_AI_TOOL_ID, PlanAiToolsPublisher, usePlanAiToolsItem } from './plan-ai-tools-item';

afterEach(cleanup);

const base = { aiEnabled: true, tabKind: 'board', role: 'edit', signedIn: true } as const;
const item = (over: Partial<Parameters<typeof usePlanAiToolsItem>[0]> = {}) =>
  renderHook(() => usePlanAiToolsItem({ ...base, ...over })).result.current;

describe('usePlanAiToolsItem', () => {
  it('is Edit with AI, under Find after Ask AI, used beside the canvas', () => {
    const row = item();
    expect(row).toMatchObject({
      id: PLAN_AI_TOOL_ID,
      group: 'find',
      rank: 1,
      label: 'Edit with AI',
      description: 'Ask for changes to this board.',
      keepOpen: true,
    });
    expect(row?.pinnedByDefault).toBeFalsy();
    expect(row?.badges).toBeUndefined();
  });

  it('names the open kind of tab', () => {
    expect(item({ tabKind: 'sheet' })?.description).toBe('Ask for changes to this sheet.');
    expect(item({ tabKind: 'dashboard' })?.description).toBe('Ask for changes to this dashboard.');
  });

  it('a Participant edits too', () => {
    expect(item({ role: 'participate' })?.label).toBe('Edit with AI');
  });

  it('tells a Viewer it asks, not changes', () => {
    const row = item({ role: 'view' });
    expect(row?.label).toBe('Ask AI About This Tab');
    expect(row?.description).toBe('Ask about this board.');
  });

  it('asks a guest to sign in', () => {
    expect(item({ signedIn: false })?.badges).toEqual(['Sign In']);
  });

  it('leaves Tools with No AI, on a Session tab, and with no Plan tab open', () => {
    expect(item({ aiEnabled: false })).toBeNull();
    expect(item({ tabKind: 'session' })).toBeNull();
    expect(item({ tabKind: null })).toBeNull();
  });

  it('opens its view inside Tools', async () => {
    const row = item();
    render(<>{row?.view?.({ back: () => {}, close: () => {}, sheet: false, nest: () => {} })}</>);
    expect(await screen.findByText('The thread')).toBeTruthy();
  });
});

describe('PlanAiToolsPublisher', () => {
  function Door() {
    const items = useToolsDoorItems();
    return (
      <ul>
        {items.map((i) => (
          <li key={i.id}>{i.label}</li>
        ))}
      </ul>
    );
  }

  it('puts Edit with AI in Tools while the chrome is drawn, as the reader’s role says', () => {
    const view = render(
      <>
        <PlanAiToolsPublisher />
        <Door />
      </>,
    );
    expect(screen.getByText('Edit with AI')).toBeTruthy();
    view.unmount();
    host.ctx = { isReadOnly: true, accountUserId: 'u1' };
    host.plan = undefined;
    render(
      <>
        <PlanAiToolsPublisher />
        <Door />
      </>,
    );
    expect(screen.getByText('Ask AI About This Tab')).toBeTruthy();
  });

  it('puts nothing in Tools with No AI', () => {
    host.ai = false;
    render(
      <>
        <PlanAiToolsPublisher />
        <Door />
      </>,
    );
    expect(screen.queryByRole('listitem')).toBeNull();
    host.ai = true;
  });
});
