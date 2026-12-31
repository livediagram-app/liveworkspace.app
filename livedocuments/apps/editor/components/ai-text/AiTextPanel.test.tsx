// @vitest-environment jsdom
// docs/specs/007-editor/ai-text-actions.md "The menu", "The suggestion", "When it cannot", "Who may use it": the
// menu's rows and panes, a guest asked to sign in, the ask sent with the words (never their kept attributes), the
// suggestion with Accept, Discard, Try Again and Show Original, Escape discarding, and fixed words on a refusal.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import type { TextActionRequest, TextActionResponse } from '@livedocuments/api-schema';
import type { KeptBlock } from '@/lib/ai-text/ai-text-keep';
import { AiTextPanel } from './AiTextPanel';
import type { AiTextSurface } from './ai-text-surface';

const tracked = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track: tracked }));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChromeStore: () => ({
    get: () => ({
      accountUserId: 'user_a',
      documentId: 'doc_1',
      documentTeamId: null,
      activeTab: { id: 't1' },
    }),
  }),
}));
const asked = vi.hoisted(() =>
  vi.fn<
    (
      accountId: string,
      request: TextActionRequest,
      signal: AbortSignal,
    ) => Promise<TextActionResponse>
  >(),
);
vi.mock('@/lib/api/text-actions', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/text-actions')>()),
  runTextAction: asked,
}));

function Scope({ on, children }: { on: boolean; children: React.ReactNode }) {
  useAiSourceScope({ itemId: 'd1', teamId: null, own: on, accountId: on ? 'user_ada' : null });
  return <>{children}</>;
}

const SENT: KeptBlock[] = [
  {
    spans: [
      { text: 'Revenue grew ', keep: { color: 'red' } },
      { text: 'fast', marks: ['bold'], keep: { color: 'red' } },
    ],
  },
];
const ANSWER: TextActionResponse = {
  blocks: [{ spans: [{ text: 'Sales rose ' }, { text: 'quickly', marks: ['bold'] }] }],
  provider: 'built-in',
  model: 'stub',
};

function surfaceOf(over: Partial<AiTextSurface<string>> = {}) {
  return {
    inPlace: false,
    pick: vi.fn(() => ({ blocks: SENT, maxChars: 40, at: 'here' })),
    show: vi.fn(() => ({ overflows: false })),
    showOriginal: vi.fn(),
    accept: vi.fn(() => ({ ok: true as const })),
    discard: vi.fn(),
    ...over,
  } satisfies AiTextSurface<string>;
}

const mount = (surface: AiTextSurface<string>, signedIn = true, onClose = vi.fn()) => {
  render(
    <Scope on={signedIn}>
      <AiTextPanel surface={surface} onClose={onClose} />
    </Scope>,
  );
  return onClose;
};

beforeEach(() => {
  asked.mockReset();
  tracked.mockReset();
});
afterEach(cleanup);

describe('AiTextPanel', () => {
  it('lists the prompt, the actions, Change Tone and Translate', () => {
    mount(surfaceOf());
    expect(screen.getByRole('textbox', { name: 'Tell AI what to do' })).toBeTruthy();
    for (const name of [
      'Rewrite',
      'Shorten',
      'Expand',
      'Fix Spelling and Grammar',
      'Change Tone',
      'Translate',
    ])
      expect(screen.getByRole('menuitem', { name: new RegExp(name) })).toBeTruthy();
  });

  it('asks a guest to sign in instead', () => {
    mount(surfaceOf(), false);
    expect(screen.getByText('Sign in to use AI on your writing.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign In' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Rewrite/ })).toBeNull();
  });

  it('opens the tones and languages with Back', async () => {
    mount(surfaceOf());
    fireEvent.click(screen.getByRole('menuitem', { name: /Change Tone/ }));
    expect(await screen.findByRole('menuitem', { name: /Formal/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: /Back/ }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Translate/ }));
    expect(await screen.findByRole('menuitem', { name: 'Japanese' })).toBeTruthy();
  });

  it('walks the prompt and the rows with the arrow keys, and finds a row by its letter', () => {
    mount(surfaceOf());
    const at = () =>
      document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent;
    const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
    expect(at()).toBe('Tell AI what to do');
    press('ArrowDown');
    expect(at()).toBe('Rewrite');
    press('ArrowUp');
    expect(at()).toBe('Tell AI what to do');
    press('ArrowUp');
    expect(at()).toBe('Translate');
    press('Home');
    expect(at()).toBe('Rewrite');
    press('e');
    expect(at()).toBe('Expand');
    press('End');
    expect(at()).toBe('Translate');
  });

  it('keeps the focus in a list it opens in place, and gives it back to the row', () => {
    mount(surfaceOf());
    const tone = screen.getByRole('menuitem', { name: /Change Tone/ });
    tone.focus();
    fireEvent.keyDown(tone, { key: 'ArrowRight' });
    expect(document.activeElement?.textContent).toMatch(/^Formal/);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement?.textContent).toBe('Change Tone');
    fireEvent.click(screen.getByRole('menuitem', { name: /Translate/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Back/ }));
    expect(document.activeElement?.textContent).toBe('Translate');
  });

  it('keeps the focus in the card while it works, so a key never reaches the page', async () => {
    let fail: (e: Error) => void = () => {};
    asked.mockReturnValue(new Promise((_, reject) => (fail = reject)));
    mount(surfaceOf());
    fireEvent.click(screen.getByRole('menuitem', { name: /Rewrite/ }));
    await screen.findByText('Writing…');
    expect(document.activeElement?.closest('[data-menu-surface="control"]')).toBeTruthy();
    fail(new Error('no'));
    await screen.findByRole('button', { name: 'Try Again' });
    expect(document.activeElement?.closest('[data-menu-surface="control"]')).toBeTruthy();
  });

  it('sends the words without what is kept, shows the suggestion, and Accept writes it', async () => {
    asked.mockResolvedValue(ANSWER);
    const show = vi.fn((_: unknown, _blocks: KeptBlock[]) => ({ overflows: false }));
    const surface = surfaceOf({ show });
    const onClose = mount(surface);
    fireEvent.click(screen.getByRole('menuitem', { name: /Rewrite/ }));
    expect(await screen.findByText('Writing…')).toBeTruthy();
    const request = asked.mock.calls[0]![1];
    expect(request).toMatchObject({
      documentId: 'doc_1',
      tabId: 't1',
      action: 'rewrite',
      maxChars: 40,
    });
    expect(JSON.stringify(request.blocks)).not.toContain('keep');
    const accept = await screen.findByRole('button', { name: 'Accept' });
    expect(screen.getByText('quickly')).toBeTruthy();
    // The colour the whole selection had is back on the answer.
    const shown = show.mock.calls[0]!;
    expect(shown[1][0]!.spans.every((s) => s.keep?.color === 'red')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Show Original' }));
    expect(await screen.findByText('fast')).toBeTruthy();
    fireEvent.click(accept);
    expect(surface.accept).toHaveBeenCalledTimes(1);
    expect(tracked).toHaveBeenCalledWith('Element', 'Changed', 'AiTextRewrite');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps the suggestion and says why when Accept cannot write it', async () => {
    asked.mockResolvedValue(ANSWER);
    const surface = surfaceOf({
      accept: vi.fn(() => ({ ok: false as const, why: 'Sam is writing here.' })),
    });
    const onClose = mount(surface);
    fireEvent.click(screen.getByRole('menuitem', { name: /Shorten/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(await screen.findByText('Sam is writing here.')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('discards on Escape, the words as they were', async () => {
    asked.mockResolvedValue(ANSWER);
    const surface = surfaceOf();
    const onClose = mount(surface);
    fireEvent.click(screen.getByRole('menuitem', { name: /Expand/ }));
    await screen.findByRole('button', { name: 'Accept' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(surface.discard).toHaveBeenCalledWith(expect.objectContaining({ at: 'here' }));
    expect(onClose).toHaveBeenCalled();
    expect(tracked).not.toHaveBeenCalledWith('Element', 'Changed', expect.anything());
  });

  it('sends the free prompt', async () => {
    asked.mockResolvedValue(ANSWER);
    mount(surfaceOf());
    fireEvent.change(screen.getByRole('textbox', { name: 'Tell AI what to do' }), {
      target: { value: 'Make it rhyme' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByRole('button', { name: 'Accept' });
    expect(asked.mock.calls[0]![1]).toMatchObject({ action: 'prompt', prompt: 'Make it rhyme' });
  });

  it('says why in fixed words when it fails, with Try Again', async () => {
    asked.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(ANSWER);
    const surface = surfaceOf();
    mount(surface);
    fireEvent.click(screen.getByRole('menuitem', { name: /Fix Spelling/ }));
    expect(await screen.findByText(/That didn’t work/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByRole('button', { name: 'Accept' });
    // Try Again asks with the same words, never picking again.
    expect(surface.pick).toHaveBeenCalledTimes(1);
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('says why the words cannot be changed, its rows off', () => {
    mount(surfaceOf({ pick: vi.fn(() => ({ why: 'Select up to 4,000 characters' })) }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Rewrite/ }));
    expect(screen.getByText('Select up to 4,000 characters')).toBeTruthy();
    expect(asked).not.toHaveBeenCalled();
  });
});
