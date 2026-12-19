// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRefusal } from '@liveworkspace/ask/ai-turns';
import type { AiDrawDraft, AiDrawResponse } from '@livediagram/api-schema';
import type { Element, Tab } from '@livediagram/document';
import { resetAiDrawThreads } from './ai-draw-thread';

// Draw with AI's tool (docs/specs/024-agents/ai-drawing.md "The tool", "Follow-ups", "Share roles"): the scope line,
// the try list, a small edit written at once with its Undo, a large one previewed with Accept, Try Again and Discard,
// a follow-up replacing a waiting preview, a refusal, and the states for a guest, an Offline canvas and a non-Editor.

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
vi.mock('@liveworkspace/ask/composer', () => ({
  AskComposer: ({
    label,
    followUpLabel,
    followUp,
    onAsk,
    onNewChat,
    pill,
  }: {
    label: string;
    followUpLabel: string;
    followUp: boolean;
    onAsk: (q: string) => boolean;
    onNewChat: (() => void) | null;
    pill: ReactNode;
  }) => (
    <div>
      {pill}
      <button type="button" onClick={() => onAsk(composer.text)}>
        {followUp ? followUpLabel : label}
      </button>
      {onNewChat ? (
        <button type="button" onClick={onNewChat}>
          New Chat
        </button>
      ) : null}
    </div>
  ),
  AnswerWith: ({ onPick, credits }: { onPick: (c: string) => void; credits?: number | null }) => (
    <button type="button" data-credits={credits ?? ''} onClick={() => onPick('built-in')}>
      Pill Built-in
    </button>
  ),
  answeredBy: (provider: string | undefined) => (provider ? `By ${provider}` : null),
  askAiView: () => ({ using: 'built-in', key: { kind: 'key' } }),
  askAiChoiceStore: { set: vi.fn() },
  useAskAiChoice: () => 'auto',
}));
const composer = vi.hoisted(() => ({ text: 'Add a retry step' }));
vi.mock('@liveworkspace/settings-ui/ai-source', () => ({
  useAiSource: () => ({ line: null, act: null }),
}));
vi.mock('@liveworkspace/workbench/components/ai/ai-source-scope', () => ({
  accountDoor: () => null,
  useEditorAiScope: () => ({ teamId: 'team_1' }),
}));
vi.mock('@liveworkspace/workbench/components/chrome/auth-routes', () => ({
  useAuthHrefs: () => ({ signInHref: '/sign-in', signUpHref: '/sign-up' }),
}));
vi.mock('@liveworkspace/workbench/lib/open-settings', () => ({ requestOpenSettings: vi.fn() }));
vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => true }));
vi.mock('@/lib/export-tab', () => ({ renderTabToSvg: () => '<svg viewBox="0 0 10 10"></svg>' }));
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({ track: (...a: string[]) => tracked.push(a.join('·')) }));
const client = vi.hoisted(() => ({ plan: vi.fn(), apply: vi.fn() }));
vi.mock('./ai-draw-client', () => ({ planAiDraw: client.plan, applyAiDraw: client.apply }));
const revert = vi.hoisted(() => ({ fn: vi.fn() }));
const naming = vi.hoisted(() => ({ document: vi.fn(), tab: vi.fn() }));
vi.mock('@/lib/api/changesets', () => ({ apiRevertChangeset: revert.fn }));

import { AiDrawTool, aiDrawScope } from './AiDrawTool';

afterEach(() => {
  cleanup();
  resetAiDrawThreads();
  client.plan.mockReset();
  client.apply.mockReset();
  revert.fn.mockReset();
  naming.document.mockReset();
  naming.tab.mockReset();
  tracked.length = 0;
  composer.text = 'Add a retry step';
});

const box = (id: string, extra: Partial<Element> = {}): Element =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    label: id,
    ...extra,
  }) as Element;

function selectionStore(ids: string[]) {
  const now = {
    selectedId: ids.length === 1 ? ids[0]! : null,
    multiSelectedIds: new Set(ids.length > 1 ? ids : []),
  };
  return { get: () => now, subscribe: () => () => {} };
}

function open(
  elements: Element[],
  opts: {
    level?: string;
    signedIn?: boolean;
    sync?: () => Promise<void>;
    selection?: string[];
    tabName?: string;
    documentName?: string;
  } = {},
) {
  const tab: Tab = { id: 'tab-1', name: opts.tabName ?? 'Tab', elements };
  ctx.value = {
    documentId: 'doc-1',
    activeTab: tab,
    tabs: [tab],
    documentName: opts.documentName ?? 'Roadmap',
    nameDocument: naming.document,
    nameTabQuietly: naming.tab,
    can: { level: opts.level ?? 'edit' },
    isReadOnly: false,
    selfParticipant: { id: 'user_a' },
    sessionShareCode: null,
    selectionStore: selectionStore(opts.selection ?? []),
  };
  render(<AiDrawTool signedIn={opts.signedIn ?? true} sync={opts.sync ?? null} />);
}

const draft = (over: Partial<AiDrawDraft> = {}): AiDrawDraft => ({
  mode: 'edit',
  operations: [{ op: 'add' }],
  base: { rev: 3, elements: {} },
  summary: 'Add retry',
  reply: 'I added a retry step.',
  counts: { added: 1, changed: 0, removed: 0 },
  touched: ['retry'],
  lines: ['Added Square “Retry”'],
  preview: [box('a'), box('retry', { x: 200 })],
  large: false,
  lint: { counts: { error: 0, warning: 0, info: 0 }, measures: {} } as AiDrawDraft['lint'],
  ...over,
});
const planned = (d: AiDrawDraft | null, reply = ''): AiDrawResponse =>
  d ? { draft: d, provider: 'built-in' } : { draft: null, reply, provider: 'built-in' };

describe('aiDrawScope', () => {
  it('says what the next prompt works on, in fixed words', () => {
    expect(aiDrawScope([], []).line).toBe('Draws on this empty tab');
    const frame = box('f', { shape: 'frame', width: 600, height: 400 });
    expect(aiDrawScope([frame], ['f']).line).toBe('Draws into the selected frame');
    expect(aiDrawScope([box('a'), box('b')], ['a']).line).toBe('Changes the selected element');
    expect(aiDrawScope([box('a'), box('b')], ['a', 'b', 'gone']).line).toBe(
      'Changes the 2 selected elements',
    );
    expect(aiDrawScope([box('a')], []).line).toBe('Changes this tab (1 element)');
    expect(aiDrawScope([box('a'), box('b')], []).line).toBe('Changes this tab (2 elements)');
  });
});

describe('the tool', () => {
  it('asks a guest to sign in, an Offline canvas to sync, and tells a non-Editor', async () => {
    open([], { signedIn: false });
    expect(screen.getByText('Sign In to Continue')).toBeTruthy();
    expect(tracked).toEqual(['UI·Opened·AiDraw']);
    cleanup();
    const sync = vi.fn(async () => {});
    open([], { sync });
    fireEvent.click(screen.getByRole('button', { name: 'Sync' }));
    expect(sync).toHaveBeenCalled();
    cleanup();
    open([box('a')], { level: 'participate' });
    expect(screen.getByText('Only an Editor can draw with AI on this canvas.')).toBeTruthy();
  });

  it('offers suggestions for an empty tab, the credits it uses, and the scope line', () => {
    open([]);
    expect(screen.getByText('Describe It, AI Draws It')).toBeTruthy();
    expect(screen.getByText('Draws on this empty tab')).toBeTruthy();
    expect(screen.getByText('A login flow with error handling')).toBeTruthy();
    // The cost sits in the AI pill (Work Tracker 1863), not a row under the box.
    expect(screen.getByRole('button', { name: 'Pill Built-in' }).getAttribute('data-credits')).toBe(
      '2',
    );
    expect(screen.queryByText('Uses 2 AI credits')).toBeNull();
  });

  it('writes a small edit at once, sends the selection, and its Undo reverts the changeset', async () => {
    client.plan.mockResolvedValue(planned(draft()));
    client.apply.mockResolvedValue({ changeset: { id: 'cs_1' } });
    revert.fn.mockResolvedValue({});
    open([box('a'), box('b')], { selection: ['a', 'gone'] });
    expect(screen.getByText('Changes the selected element')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    await screen.findByText('I added a retry step.');
    const [, docId, tabId, , body] = client.plan.mock.calls[0]!;
    expect([docId, tabId]).toEqual(['doc-1', 'tab-1']);
    expect(body).toEqual({
      prompt: 'Add a retry step',
      selection: ['a'],
      teamId: 'team_1',
      ai: 'built-in',
    });
    expect(screen.getByText('Added Square “Retry”')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await screen.findByText('Undone');
    expect(revert.fn).toHaveBeenCalledWith('user_a', 'doc-1', 'cs_1', null);
    expect(tracked).toEqual(
      expect.arrayContaining(['UI·Used·AiDrawEdit', 'UI·Applied·AiDrawDirect', 'UI·Undone·AiDraw']),
    );
  });

  it('sends the last written turn with a follow-up, so it refines that result', async () => {
    client.plan.mockResolvedValueOnce(planned(draft()));
    client.apply.mockResolvedValue({ changeset: { id: 'cs_1' } });
    open([box('a')]);
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    await screen.findByRole('button', { name: 'Undo' });
    client.plan.mockResolvedValueOnce(planned(null, 'Nothing to change there.'));
    composer.text = 'Make it vertical';
    fireEvent.click(screen.getByRole('button', { name: 'Refine it, or ask for more' }));
    await screen.findByText('Nothing to change there.');
    expect(client.plan.mock.calls[1]![4]).toMatchObject({
      prompt: 'Make it vertical',
      turns: [{ prompt: 'Add a retry step', summary: 'Add retry', refs: ['retry'] }],
    });
  });

  it('previews a large change: Accept writes it, Discard drops it, Try Again asks again', async () => {
    client.plan.mockResolvedValue(planned(draft({ large: true, mode: 'create' })));
    client.apply.mockResolvedValue({ changeset: { id: 'cs_2' } });
    open([]);
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    expect(
      await screen.findByRole('img', { name: 'The new drawing, as it would land' }),
    ).toBeTruthy();
    expect(client.apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    await screen.findByRole('button', { name: 'Undo' });
    expect(client.apply).toHaveBeenCalledWith('user_a', 'doc-1', 'tab-1', null, {
      operations: [{ op: 'add' }],
      base: { rev: 3, elements: {} },
      summary: 'Add retry',
    });
    expect(tracked).toContain('UI·Applied·AiDrawAccept');
    expect(tracked).toContain('UI·Used·AiDrawCreate');

    composer.text = 'An org chart';
    fireEvent.click(screen.getByRole('button', { name: 'Refine it, or ask for more' }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Discard' })).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    await screen.findByText('Discarded. Nothing was changed.');
    expect(tracked).toContain('UI·Declined·AiDraw');
    expect(client.apply).toHaveBeenCalledTimes(1);
  });

  it('names a default canvas and tab after a written create, and its Undo puts the names back', async () => {
    client.plan.mockResolvedValue(
      planned(draft({ large: true, mode: 'create', title: 'Login Flow' })),
    );
    client.apply.mockResolvedValue({ changeset: { id: 'cs_3' } });
    revert.fn.mockResolvedValue({});
    open([], { tabName: 'Tab 1', documentName: 'Untitled canvas' });
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    // A preview names nothing.
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(naming.document).not.toHaveBeenCalled();
    await screen.findByText('Named the canvas “Login Flow”');
    expect(screen.getByText('Named the tab “Login Flow”')).toBeTruthy();
    expect(naming.document).toHaveBeenCalledWith('Login Flow');
    expect(naming.tab).toHaveBeenCalledWith('tab-1', 'Login Flow');
    // The editor's own names now read as given, so Undo puts both back.
    (ctx.value as { documentName: string }).documentName = 'Login Flow';
    (ctx.value as { tabs: Tab[] }).tabs = [{ id: 'tab-1', name: 'Login Flow', elements: [] }];
    cleanup();
    render(<AiDrawTool signedIn sync={null} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await screen.findByText('Undone');
    expect(naming.document).toHaveBeenLastCalledWith('Untitled canvas');
    expect(naming.tab).toHaveBeenLastCalledWith('tab-1', 'Tab 1');
  });

  it("never replaces a person's names, and an edit names nothing", async () => {
    client.plan.mockResolvedValue(
      planned(draft({ large: true, mode: 'create', title: 'Login Flow' })),
    );
    client.apply.mockResolvedValue({ changeset: { id: 'cs_4' } });
    open([], { tabName: 'Payments', documentName: 'Roadmap' });
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    await screen.findByRole('button', { name: 'Undo' });
    cleanup();
    resetAiDrawThreads();
    client.plan.mockResolvedValue(planned(draft({ title: 'Retry Step' })));
    open([box('a')], { tabName: 'Tab 1', documentName: 'Untitled canvas' });
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    await screen.findByRole('button', { name: 'Undo' });
    expect(naming.document).not.toHaveBeenCalled();
    expect(naming.tab).not.toHaveBeenCalled();
    expect(screen.queryByText(/^Named the/)).toBeNull();
  });

  it('replaces a waiting preview with a follow-up, asking with both prompts', async () => {
    client.plan.mockResolvedValue(planned(draft({ large: true })));
    open([box('a')]);
    composer.text = 'A login flow';
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    await screen.findByRole('button', { name: 'Accept' });
    composer.text = 'with a password reset branch';
    fireEvent.click(screen.getByRole('button', { name: 'Refine it, or ask for more' }));
    await waitFor(() => expect(client.plan).toHaveBeenCalledTimes(2));
    expect((client.plan.mock.calls[1]![4] as { prompt: string }).prompt).toBe(
      'A login flow\nwith a password reset branch',
    );
    await screen.findByText('Discarded. Nothing was changed.');
  });

  it('Try Again on a preview asks the same prompt again', async () => {
    client.plan.mockResolvedValue(planned(draft({ large: true })));
    open([box('a')]);
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(client.plan).toHaveBeenCalledTimes(2));
    expect((client.plan.mock.calls[1]![4] as { prompt: string }).prompt).toBe('Add a retry step');
  });

  it('says a refusal in its fixed words with Try Again, and a conflict on writing fails the turn', async () => {
    client.plan.mockRejectedValueOnce(
      new AiRefusal(
        422,
        'ai_draw_unclean',
        'AI couldn’t draw that cleanly, so nothing was changed.',
      ),
    );
    open([box('a')]);
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    expect(await screen.findByText('That Could Not Be Done')).toBeTruthy();
    // Said in the Callout, and to a screen reader.
    expect(
      screen.getAllByText('AI couldn’t draw that cleanly, so nothing was changed.'),
    ).toHaveLength(2);
    client.plan.mockResolvedValueOnce(planned(draft()));
    client.apply.mockRejectedValueOnce(
      new AiRefusal(409, 'ai_draw_conflict', 'The canvas changed while AI was drawing.'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findAllByText('The canvas changed while AI was drawing.')).not.toHaveLength(
      0,
    );
    client.plan.mockRejectedValueOnce(new TypeError('offline'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Try Again' }).at(-1)!);
    expect(
      await screen.findAllByText('That didn’t work. Check your connection and try again.'),
    ).not.toHaveLength(0);
  });

  it('New Chat clears the thread back to the suggestions', async () => {
    client.plan.mockResolvedValue(planned(null, 'Nothing to change.'));
    open([box('a')]);
    fireEvent.click(screen.getByRole('button', { name: 'Describe a diagram or a change' }));
    await screen.findByText('Nothing to change.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'New Chat' }));
    });
    expect(screen.getByText('Add a retry loop where it can fail')).toBeTruthy();
  });
});
