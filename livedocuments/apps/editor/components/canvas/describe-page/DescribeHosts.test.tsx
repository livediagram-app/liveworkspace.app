// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-document.md "Where it starts", "One edit, live, and the AI's"; describe-a-page.md "A
// guest": the switch and the scope a tab opens on; an ask from outside Contents opening the dialog (or a guest's gate)
// once its page is there; the document host's steps asked as the open document, and its landing (a Before an AI edit
// version first, one edit, the notes to the deck, the toast); the guest's gate.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAiSourceScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { DescribeDocumentAsks } from './DescribeDocumentDialog';
import { DescribeHost } from './DescribeHost';
import { DescribeDocumentHost, roomFor } from './DescribeDocumentHost';
import { DescribeRequestHost } from './DescribeRequestHost';
import { requestDescribe, resetDescribeRequestForTests } from './describe-request';

const tracked = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track: tracked }));
// Each dialog's host loads with its own chunk; here a stand-in naming which, with what it was handed.
vi.mock('next/dynamic', () => ({
  default: () =>
    function Loaded(props: {
      kind: string;
      blank?: boolean;
      scope?: string;
      pageId?: string;
      after?: string;
      ask?: { scope: string };
      switcher?: React.ReactNode;
      onClose: () => void;
    }) {
      const which = props.ask ? 'gate' : props.blank === undefined ? 'host' : 'document';
      return (
        <div
          data-loaded={which}
          data-kind={props.kind}
          data-scope={props.scope ?? props.ask?.scope ?? ''}
          data-after={props.after ?? props.pageId ?? ''}
        >
          {props.switcher}
          <button type="button" onClick={props.onClose}>
            Close It
          </button>
        </div>
      );
    },
}));
const auth = vi.hoisted(() => ({ loaded: true }));
type Chrome = {
  accountUserId: string | null;
  documentId: string | null;
  documentTeamId: string | null;
  activeTab: { id: string };
  selfParticipant: { id: string };
  sessionShareCode: string | null;
};
const chrome = vi.hoisted(() => ({
  value: {
    accountUserId: 'user_a',
    documentId: 'doc_1',
    documentTeamId: 'team_1',
    activeTab: { id: 't1' },
    selfParticipant: { id: 'user_a' },
    sessionShareCode: null,
  } as Chrome,
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChromeStore: () => ({ get: () => chrome.value }),
}));
vi.mock('./use-auth-loaded', () => ({ useAuthLoaded: () => auth.loaded }));
const toasts = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toasts }));
const step = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/document-drafts', () => ({ draftDocumentStep: step }));
const beforeAi = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/versions', () => ({ apiBeforeAiEdit: beforeAi }));
vi.mock('@livedocuments/edit-operations/pages', () => ({
  withDraftedPage: 'page-engine',
  withDraftedDocument: 'document-engine',
}));
// The kit the tab wears (draft-brand.ts, tested there): none unless a test hands one.
const branded = vi.hoisted(() => vi.fn(async (_: unknown): Promise<unknown> => null));
vi.mock('@/lib/brand-kit/draft-brand', () => ({ draftBrand: branded }));
const placed = vi.hoisted(() => vi.fn());
vi.mock('@/components/dialogs/page-design/brand-door', () => ({ placeBrandLogo: placed }));
vi.mock('@livedocuments/diagram-lint', () => ({ fitDraftedTexts: 'fit' }));
// The dialog stands in to hand out its asks.
const handed = vi.hoisted(() => ({
  asks: null as DescribeDocumentAsks | null,
  room: 0,
  look: false,
}));
vi.mock('./DescribeDocumentDialog', () => ({
  DescribeDocumentDialog: (p: { asks: DescribeDocumentAsks; room: number; showLook: boolean }) => {
    handed.asks = p.asks;
    handed.room = p.room;
    handed.look = p.showLook;
    return <div data-document-dialog="" />;
  },
}));

function SignedIn({ on, children }: { on: boolean; children: React.ReactNode }) {
  useAiSourceScope({ itemId: 'd1', teamId: null, own: on, accountId: on ? 'user_ada' : null });
  return <>{children}</>;
}

const page = (id: string, kind = 'slide') => ({ id, kind, orientation: 'landscape' });
const view = (pages = [page('p1')], over: Partial<PagesModeView> = {}) =>
  ({
    pages,
    elements: [],
    articles: null,
    edit: { addDraftedPage: vi.fn(() => true), addDraftedDocument: vi.fn() },
    deck: { adoptNotes: vi.fn() },
    ...over,
  }) as unknown as PagesModeView;

beforeEach(() => {
  auth.loaded = true;
  tracked.mockReset();
  toasts.success.mockReset();
  step.mockReset();
  beforeAi.mockReset();
  branded.mockReset();
  branded.mockResolvedValue(null);
  placed.mockReset();
  resetDescribeRequestForTests();
  chrome.value = { ...chrome.value, accountUserId: 'user_a', documentId: 'doc_1' };
});
afterEach(cleanup);

describe('DescribeHost', () => {
  it('opens a blank tab on the whole deck, and switches to one slide', async () => {
    render(<DescribeHost kind="slide" view={view()} onClose={() => {}} />);
    expect(document.querySelector('[data-loaded="document"]')).toBeTruthy();
    expect(tracked).toHaveBeenCalledWith('UI', 'Opened', 'DescribeDocument');
    const one = screen.getByRole('button', { name: 'One Slide' });
    fireEvent.click(one);
    expect(document.querySelector('[data-loaded="host"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole Deck' }));
    expect(document.querySelector('[data-loaded="document"]')).toBeTruthy();
    expect(tracked).toHaveBeenCalledTimes(2);
  });

  it('opens a tab with pages on one page, as asked, and a flashcard tab with no switch', () => {
    render(<DescribeHost kind="slide" view={view([page('p1'), page('p2')])} onClose={() => {}} />);
    expect(document.querySelector('[data-loaded="host"]')).toBeTruthy();
    cleanup();
    render(
      <DescribeHost
        kind="slide"
        view={view([page('p1'), page('p2')])}
        scope="document"
        pageId="p2"
        fromStart
        onClose={() => {}}
      />,
    );
    expect(document.querySelector('[data-loaded="document"][data-after="p2"]')).toBeTruthy();
    expect(tracked).not.toHaveBeenCalled();
    cleanup();
    render(
      <DescribeHost
        kind="flashcard"
        view={view([page('c1', 'flashcard')])}
        scope="document"
        onClose={() => {}}
      />,
    );
    expect(document.querySelector('[data-loaded="host"]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Whole/ })).toBeNull();
  });
});

describe('DescribeRequestHost', () => {
  it('opens the dialog once its kind’s page is there, signed in, and once only', async () => {
    const v = view([page('p1', 'article')]);
    const { rerender } = render(
      <SignedIn on>
        <DescribeRequestHost view={v} />
      </SignedIn>,
    );
    act(() => requestDescribe({ scope: 'document', kind: 'slide' }));
    expect(document.querySelector('[data-loaded]')).toBeNull();
    rerender(
      <SignedIn on>
        <DescribeRequestHost view={view([page('p1')])} />
      </SignedIn>,
    );
    expect(await screen.findByText('Close It')).toBeTruthy();
    expect(document.querySelector('[data-loaded="host"][data-scope="document"]')).toBeTruthy();
    fireEvent.click(screen.getByText('Close It'));
    expect(document.querySelector('[data-loaded]')).toBeNull();
  });

  it('gives a guest the gate, and someone who cannot add pages nothing', async () => {
    render(
      <SignedIn on={false}>
        <DescribeRequestHost view={view()} />
      </SignedIn>,
    );
    act(() => requestDescribe({ scope: 'page', pageId: 'p1' }));
    expect(await screen.findByText('Close It')).toBeTruthy();
    expect(document.querySelector('[data-loaded="gate"][data-scope="page"]')).toBeTruthy();
    cleanup();
    render(
      <SignedIn on>
        <DescribeRequestHost view={view(undefined, { edit: undefined })} />
      </SignedIn>,
    );
    act(() => requestDescribe({ scope: 'page' }));
    expect(document.querySelector('[data-loaded]')).toBeNull();
  });

  it('runs a send only on a tab holding its one blank page, never over a document already made', async () => {
    const send = { scope: 'document', kind: 'slide', prompt: 'Launch plan', auto: true } as const;
    render(
      <SignedIn on>
        <DescribeRequestHost view={view([page('p1'), page('p2')])} />
      </SignedIn>,
    );
    act(() => requestDescribe(send));
    await act(async () => {});
    expect(document.querySelector('[data-loaded]')).toBeNull();
    cleanup();
    render(
      <SignedIn on>
        <DescribeRequestHost view={view([page('p1')])} />
      </SignedIn>,
    );
    act(() => requestDescribe(send));
    expect(await screen.findByText('Close It')).toBeTruthy();
  });

  it('reads the sign-in’s return from the address', async () => {
    window.history.replaceState(null, '', '/d/1?describe=document&describePage=p1');
    render(
      <SignedIn on>
        <DescribeRequestHost view={view()} />
      </SignedIn>,
    );
    expect(await screen.findByText('Close It')).toBeTruthy();
    expect(document.querySelector('[data-after="p1"]')).toBeTruthy();
    expect(window.location.search).toBe('');
  });
});

describe('DescribeDocumentHost', () => {
  const signal = new AbortController().signal;
  const outline = {
    title: 'T',
    summary: '',
    style: 'strategy',
    rows: [{ title: 'A', points: [] }],
  };

  it('asks each step as the open document, tab, team and kind', async () => {
    render(<DescribeDocumentHost kind="slide" view={view()} blank onClose={() => {}} />);
    expect(handed.look).toBe(true);
    expect(handed.room).toBe(20);
    step.mockResolvedValueOnce({ outline, provider: 'p', model: 'm' });
    expect(await handed.asks!.outline({ prompt: 'x', pages: null }, signal)).toBe(outline);
    expect(step.mock.calls[0]![1]).toEqual({
      step: 'outline',
      prompt: 'x',
      pages: null,
      documentId: 'doc_1',
      tabId: 't1',
      kind: 'slide',
      teamId: 'team_1',
    });
    step.mockResolvedValueOnce({ row: outline.rows[0], provider: 'p', model: 'm' });
    expect(await handed.asks!.row({ prompt: 'x', pages: 3 }, outline, 0, signal)).toBe(
      outline.rows[0],
    );
    const made = { draft: { kind: 'writing', markdown: '#' } };
    step.mockResolvedValueOnce({ page: made, provider: 'p', model: 'm' });
    expect(await handed.asks!.page(outline, 0, ['a'], signal)).toBe(made);
    expect(step.mock.calls[2]![1]).toMatchObject({ step: 'page', index: 0, used: ['a'] });
    // An answer that is not the step's is a failure.
    step.mockResolvedValueOnce({ row: outline.rows[0], provider: 'p', model: 'm' });
    await expect(handed.asks!.outline({ prompt: 'x', pages: null }, signal)).rejects.toThrow();
    step.mockResolvedValueOnce({ outline, provider: 'p', model: 'm' });
    await expect(handed.asks!.row({ prompt: 'x', pages: 3 }, outline, 0, signal)).rejects.toThrow();
    step.mockResolvedValueOnce({ outline, provider: 'p', model: 'm' });
    await expect(handed.asks!.page(outline, 0, [], signal)).rejects.toThrow();
    chrome.value = { ...chrome.value, accountUserId: null };
    await expect(handed.asks!.page(outline, 0, [], signal)).rejects.toThrow(/not signed in/);
  });

  it('keeps a Before an AI edit version, lands the pages as one, sends the notes and says what was made', async () => {
    const notes = [{ pageId: 'p9', notes: 'Say it.' }];
    const add = vi.fn(() => ({
      tab: {},
      pageIds: ['p9', 'p10'],
      flow: null,
      notes,
      replaced: 'p1',
    }));
    const v = view(undefined, {
      edit: { addDraftedDocument: add } as never,
      deck: { adoptNotes: vi.fn() } as never,
    });
    const onMade = vi.fn();
    render(
      <DescribeDocumentHost
        kind="slide"
        view={v}
        blank
        after="p1"
        onClose={() => {}}
        onMade={onMade}
      />,
    );
    beforeAi.mockRejectedValueOnce(new Error('offline'));
    expect(await handed.asks!.land(outline, [])).toBe(true);
    expect(beforeAi).toHaveBeenCalledWith({ ownerId: 'user_a', shareCode: null }, 'doc_1', 't1');
    expect(add).toHaveBeenCalledWith(
      { kind: 'slide', outline, pages: [] },
      {
        withDraftedPage: 'page-engine',
        withDraftedDocument: 'document-engine',
        fitDraftedTexts: 'fit',
      },
      'p1',
      null,
    );
    expect(v.deck!.adoptNotes).toHaveBeenCalledWith(notes);
    expect(toasts.success).toHaveBeenCalledWith('Made 2 slides with AI');
    expect(onMade).toHaveBeenCalled();
  });

  it('lands the pages in the kit the tab wears, a deck on its blank tab placing the logo for its title slide', async () => {
    const brand = { kit: { name: 'Northwind' } };
    branded.mockResolvedValue(brand);
    const add = vi.fn(() => ({ tab: {}, pageIds: ['p9'], flow: null, notes: [], replaced: 'p1' }));
    const v = view(undefined, { edit: { addDraftedDocument: add } as never });
    render(<DescribeDocumentHost kind="slide" view={v} blank onClose={() => {}} />);
    // Asked as the dialog opens, so the kits' read is under way.
    expect(branded).toHaveBeenCalledWith({ tab: chrome.value.activeTab, teamId: 'team_1' });
    expect(await handed.asks!.land(outline, [])).toBe(true);
    const asked = branded.mock.calls[1]![0] as {
      titleSlide: boolean;
      placeLogo: (logo: string) => Promise<unknown>;
    };
    expect(asked).toMatchObject({
      tab: chrome.value.activeTab,
      teamId: 'team_1',
      titleSlide: true,
    });
    placed.mockResolvedValueOnce({ imageId: 'img', width: 2, height: 1 });
    expect(await asked.placeLogo('data:image/png;base64,AAAA')).toEqual({
      imageId: 'img',
      width: 2,
      height: 1,
    });
    expect(placed).toHaveBeenCalledWith('user_a', 'doc_1', 'data:image/png;base64,AAAA');
    expect(add).toHaveBeenCalledWith(expect.anything(), expect.anything(), undefined, brand);
    cleanup();
    // An article, or a deck that already has pages, makes no title slide.
    for (const [kind, blank] of [
      ['article', true],
      ['slide', false],
    ] as const) {
      branded.mockClear();
      render(<DescribeDocumentHost kind={kind} view={v} blank={blank} onClose={() => {}} />);
      await handed.asks!.land(outline, []);
      expect(branded.mock.calls[1]![0]).toMatchObject({ titleSlide: false });
      cleanup();
    }
  });

  it('lands nothing without a document, page edits, or an edit that takes', async () => {
    const add = vi.fn(() => null);
    render(
      <DescribeDocumentHost
        kind="article"
        view={view(undefined, { edit: { addDraftedDocument: add } as never })}
        blank={false}
        onClose={() => {}}
      />,
    );
    expect(handed.look).toBe(false);
    expect(await handed.asks!.land(outline, [])).toBe(false);
    cleanup();
    render(
      <DescribeDocumentHost
        kind="slide"
        view={view(undefined, { edit: undefined })}
        blank
        onClose={() => {}}
      />,
    );
    expect(await handed.asks!.land(outline, [])).toBe(false);
    chrome.value = { ...chrome.value, documentId: null };
    expect(await handed.asks!.land(outline, [])).toBe(false);
  });

  it('counts the room a tab has', () => {
    expect(roomFor('slide', 95, false)).toBe(5);
    expect(roomFor('slide', 1, true)).toBe(20);
    expect(roomFor('article', 99, false)).toBe(20);
  });
});
