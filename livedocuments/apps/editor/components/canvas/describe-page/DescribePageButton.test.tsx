// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-page.md "The button", "A guest" and "The dialog": an Editor's, named for the
// tab's kind, disabled at the page limit, a guest's badged Sign In and opening the gate; the host sending the open document's words and making the page through the
// view's newest page edits, marking it in Contents and saying what was made.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { PageContents } from '@/hooks/ui/usePageContents';
import { DescribePageButton } from './DescribePageButton';
import { DescribePageHost } from './DescribePageHost';

const tracked = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track: tracked }));
// The dialog's code loads once pressed; here at once.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Host(props: {
      kind: string;
      onClose: () => void;
      onMade?: () => void;
      ask?: { scope: string; pageId?: string };
    }) {
      return (
        <div
          data-host={props.kind}
          data-made={props.onMade ? 'yes' : 'no'}
          data-gate={props.ask ? `${props.ask.scope}:${props.ask.pageId ?? ''}` : undefined}
        >
          <button type="button" onClick={props.onClose}>
            Close Host
          </button>
        </div>
      );
    },
}));
type Chrome = {
  accountUserId: string | null;
  documentId: string | null;
  documentTeamId: string | null;
  activeTab: { id: string };
};
const chrome = vi.hoisted(() => ({
  value: {
    accountUserId: 'user_a',
    documentId: 'doc_1',
    documentTeamId: 'team_1',
    activeTab: { id: 't1' },
  } as Chrome,
}));
const auth = vi.hoisted(() => ({ loaded: true }));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChromeStore: () => ({ get: () => chrome.value }),
}));
vi.mock('./use-auth-loaded', () => ({ useAuthLoaded: () => auth.loaded }));
const toasts = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toasts }));
const drafted = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/page-drafts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/page-drafts')>()),
  draftPage: drafted,
}));
// The kit the tab wears (draft-brand.ts, tested there): none unless a test hands one.
const branded = vi.hoisted(() => vi.fn(async (_: unknown): Promise<unknown> => null));
vi.mock('@/lib/brand-kit/draft-brand', () => ({ draftBrand: branded }));
// The dialog stands in as a button that makes the page, to read what the host does.
const made = vi.hoisted(() => ({ result: null as Promise<boolean> | null }));
vi.mock('./DescribePageDialog', () => ({
  DescribePageDialog: ({ make }: { make: (p: string, s: AbortSignal) => Promise<boolean> }) => (
    <button
      type="button"
      onClick={() => {
        made.result = make('Pricing', new AbortController().signal);
      }}
    >
      Make It
    </button>
  ),
}));

function SignedIn({ on, children }: { on: boolean; children: React.ReactNode }) {
  useAiSourceScope({ itemId: 'd1', teamId: null, own: on, accountId: on ? 'user_ada' : null });
  return <>{children}</>;
}

const contents = (over: Partial<PageContents> = {}) =>
  ({
    canAdd: true,
    full: false,
    lastPage: { id: 'p2', kind: 'slide' },
    current: 'p1',
    expectAdded: vi.fn(),
    ...over,
  }) as unknown as PageContents;
// With no argument, an edit that lands; `undefined` named, none (the page limit).
const view = (...add: unknown[]) =>
  ({
    pages: [
      { id: 'p1', kind: 'slide', orientation: 'landscape' },
      { id: 'p2', kind: 'slide', orientation: 'landscape' },
    ],
    elements: [],
    edit: { addDraftedPage: add.length ? add[0] : vi.fn(() => true) },
  }) as unknown as PagesModeView;

beforeEach(() => {
  auth.loaded = true;
  tracked.mockReset();
  toasts.success.mockReset();
  drafted.mockReset();
  made.result = null;
});
afterEach(() => {
  cleanup();
  setAiOff(false);
});

describe('DescribePageButton', () => {
  it('leaves Contents while the person has No AI on, and comes back with AI', async () => {
    render(
      <SignedIn on>
        <DescribePageButton view={view()} contents={contents()} />
      </SignedIn>,
    );
    expect(await screen.findByRole('button', { name: 'Describe a Slide with AI' })).toBeTruthy();
    act(() => setAiOff(true));
    expect(screen.queryByRole('button', { name: 'Describe a Slide with AI' })).toBeNull();
    act(() => setAiOff(false));
    expect(await screen.findByRole('button', { name: 'Describe a Slide with AI' })).toBeTruthy();
  });

  it('is named for the kind, counts its open, and opens the dialog for that kind', () => {
    render(
      <SignedIn on>
        <DescribePageButton view={view()} contents={contents()} />
      </SignedIn>,
    );
    const button = screen.getByRole('button', { name: 'Describe a Slide with AI' });
    fireEvent.click(button);
    expect(tracked).toHaveBeenCalledWith('UI', 'Opened', 'DescribePage');
    expect(document.querySelector('[data-host="slide"]')).toBeTruthy();
    // Docked or on a desktop, nothing closes once the page is made.
    expect(document.querySelector('[data-made="no"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close Host' }));
    expect(document.querySelector('[data-host]')).toBeNull();
  });

  it('hands the host what to do once the page is made (the phone sheet closing)', () => {
    render(
      <SignedIn on>
        <DescribePageButton view={view()} contents={contents()} onMade={() => {}} />
      </SignedIn>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Describe a Slide with AI' }));
    expect(document.querySelector('[data-made="yes"]')).toBeTruthy();
  });

  it('names the other kinds, and is disabled at the page limit', () => {
    render(
      <SignedIn on>
        <DescribePageButton
          view={view()}
          contents={contents({ lastPage: { id: 'c', kind: 'flashcard' } as never })}
        />
        <DescribePageButton view={view(undefined)} contents={contents({ full: true })} />
      </SignedIn>,
    );
    expect(screen.getByRole('button', { name: 'Describe a Card with AI' })).toBeTruthy();
    const full = screen.getByRole('button', {
      name: 'Describe a Slide: A tab holds up to 100 slides',
    });
    expect(full.hasAttribute('disabled')).toBe(true);
  });

  it('wears Sign In for a guest Editor, and opens the gate asked over the page here', async () => {
    render(
      <SignedIn on={false}>
        <DescribePageButton view={view(undefined)} contents={contents()} />
      </SignedIn>,
    );
    const button = screen.getByRole('button', { name: 'Describe a Slide with AI: Sign In' });
    // Beside the button, not in it: the sparkle stays the button's one centred glyph.
    expect(button.querySelector('[data-sign-in-badge]')).toBeNull();
    expect(button.closest('span.relative')!.querySelector('[data-sign-in-badge]')).toBeTruthy();
    // A guest's press is never stopped by the page edits it cannot use yet.
    expect(button.hasAttribute('disabled')).toBe(false);
    fireEvent.click(button);
    expect(await screen.findByText('Close Host')).toBeTruthy();
    expect(document.querySelector('[data-gate="page:p1"]')).toBeTruthy();
    expect(tracked).not.toHaveBeenCalled();
  });

  it('shows nothing before sign-in answers, without Add Page, or with no page', () => {
    auth.loaded = false;
    const { container } = render(
      <SignedIn on={false}>
        <DescribePageButton view={view()} contents={contents()} />
      </SignedIn>,
    );
    expect(container.innerHTML).toBe('');
    cleanup();
    const other = render(
      <SignedIn on>
        <DescribePageButton view={view()} contents={contents({ canAdd: false })} />
        <DescribePageButton view={view()} contents={contents({ lastPage: undefined })} />
      </SignedIn>,
    );
    expect(other.container.innerHTML).toBe('');
  });

  it('signed in wears no badge', () => {
    render(
      <SignedIn on>
        <DescribePageButton view={view()} contents={contents()} />
      </SignedIn>,
    );
    expect(document.querySelector('[data-sign-in-badge]')).toBeNull();
  });
});

describe('DescribePageHost', () => {
  const draft = { kind: 'layout', layout: 'agenda', label: 'Agenda', text: { title: 'Pricing' } };

  it('sends the open document’s words, makes the page after the page here and says what was made', async () => {
    drafted.mockResolvedValue({ draft, provider: 'built-in', model: 'm' });
    const add = vi.fn(() => true);
    const list = contents();
    render(<DescribePageHost kind="slide" view={view(add)} contents={list} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(true);
    expect(drafted.mock.calls[0]![1]).toEqual({
      prompt: 'Pricing',
      documentId: 'doc_1',
      tabId: 't1',
      kind: 'slide',
      teamId: 'team_1',
    });
    expect(list.expectAdded).toHaveBeenCalled();
    expect(add).toHaveBeenCalledWith(draft, expect.objectContaining({}), 'p1', null);
    expect(toasts.success).toHaveBeenCalledWith('Added a slide from the Agenda layout');
  });

  it('makes the page in the kit the tab wears, asked as the dialog opens and again as it lands', async () => {
    drafted.mockResolvedValue({ draft, provider: 'built-in', model: 'm' });
    const brand = { kit: { name: 'Northwind' } };
    branded.mockClear();
    branded.mockResolvedValue(brand);
    const add = vi.fn(() => true);
    render(
      <DescribePageHost kind="slide" view={view(add)} contents={contents()} onClose={() => {}} />,
    );
    expect(branded).toHaveBeenCalledWith({ tab: chrome.value.activeTab, teamId: 'team_1' });
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(true);
    expect(branded).toHaveBeenCalledTimes(2);
    // Never a title slide: the page goes after the page here, so no logo is placed.
    expect(branded.mock.calls[1]![0]).toEqual({ tab: chrome.value.activeTab, teamId: 'team_1' });
    expect(add).toHaveBeenCalledWith(draft, expect.objectContaining({}), 'p1', brand);
    branded.mockResolvedValue(null);
  });

  it('closes the phone’s Contents sheet once the page lands, never when it does not', async () => {
    drafted.mockResolvedValue({ draft, provider: 'built-in', model: 'm' });
    const onMade = vi.fn();
    render(
      <DescribePageHost
        kind="slide"
        view={view()}
        contents={contents()}
        onClose={() => {}}
        onMade={onMade}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(true);
    expect(onMade).toHaveBeenCalledTimes(1);
    cleanup();
    const notMade = vi.fn();
    render(
      <DescribePageHost
        kind="slide"
        view={view(vi.fn(() => false))}
        contents={contents()}
        onClose={() => {}}
        onMade={notMade}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(false);
    expect(notMade).not.toHaveBeenCalled();
  });

  it('says an article by its kind, and makes nothing when the page cannot land', async () => {
    drafted.mockResolvedValue({
      draft: { kind: 'writing', markdown: 'x' },
      provider: 'b',
      model: 'm',
    });
    render(
      <DescribePageHost
        kind="article"
        view={view()}
        contents={contents({ current: undefined })}
        onClose={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(true);
    expect(toasts.success).toHaveBeenCalledWith('Added an article');
    cleanup();
    for (const v of [view(vi.fn(() => false)), view(undefined)]) {
      render(<DescribePageHost kind="slide" view={v} contents={contents()} onClose={() => {}} />);
      fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
      expect(await made.result).toBe(false);
      cleanup();
    }
  });

  it('puts the page after the page it was asked over, with no Contents to tell', async () => {
    drafted.mockResolvedValue({ draft, provider: 'built-in', model: 'm' });
    const add = vi.fn(() => true);
    render(<DescribePageHost kind="slide" view={view(add)} after="p0" onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(true);
    expect(add).toHaveBeenCalledWith(draft, expect.objectContaining({}), 'p0', null);
  });

  it('asks nothing without an account or a document, and sends no team for a document in none', async () => {
    chrome.value = { ...chrome.value, accountUserId: null };
    render(
      <DescribePageHost kind="slide" view={view()} contents={contents()} onClose={() => {}} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    expect(await made.result).toBe(false);
    expect(drafted).not.toHaveBeenCalled();
    cleanup();
    chrome.value = { ...chrome.value, accountUserId: 'user_a', documentTeamId: null };
    drafted.mockResolvedValue({ draft, provider: 'built-in', model: 'm' });
    render(
      <DescribePageHost kind="slide" view={view()} contents={contents()} onClose={() => {}} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Make It' }));
    await made.result;
    expect(drafted.mock.calls[0]![1]).not.toHaveProperty('teamId');
  });
});
