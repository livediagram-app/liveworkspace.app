// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-document.md "The dialog": Describe (the words, Length, Audience, Tone, Make
// Outline), Outline (rows changed in place, Regenerate, Move, Remove, Add, the Look, what it costs, Back), Build (every
// page, Cancel back to the Outline with the made pages kept, a refusal said there), and the pages landing as one.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { DocumentPageDraft, DraftOutline } from '@livedocuments/api-schema';
import { PageDraftRefusal } from '@/lib/api/page-drafts';
import { DescribeDocumentDialog, type DescribeDocumentAsks } from './DescribeDocumentDialog';
import { DESCRIBE_DOCUMENT_SAID, DESCRIBE_DOCUMENT_WORDS } from './describe-document-words';

vi.mock('@liveworkspace/workbench/components/ai/WorkbenchAiSource', () => ({
  WorkbenchAiSource: ({
    allowance,
    failure,
    id,
  }: {
    allowance?: string;
    failure?: { kind: string } | null;
    id?: string;
  }) => (
    <p id={id} data-ai-source-stub={failure ? failure.kind : 'none'}>
      {allowance}
    </p>
  ),
}));

afterEach(cleanup);

const OUTLINE: DraftOutline = {
  title: 'Team Update',
  summary: 'How the quarter went',
  style: 'strategy',
  rows: [
    { title: 'Welcome', points: ['Hello'] },
    { title: 'Numbers', points: ['Up 12%', 'Three customers'] },
    { title: 'Next', points: ['Hiring'] },
  ],
};
const pageOf = (layout: string): DocumentPageDraft => ({
  draft: { kind: 'layout', layout, label: layout, text: {} },
  notes: 'Say this.',
});

type Asks = DescribeDocumentAsks;
type MockAsks = { [K in keyof Asks]: Mock<Asks[K]> };

function asksOf(over: Partial<MockAsks> = {}): MockAsks {
  return {
    outline: over.outline ?? vi.fn<Asks['outline']>(async () => OUTLINE),
    row: over.row ?? vi.fn<Asks['row']>(async () => ({ title: 'Fresh', points: ['New point'] })),
    page: over.page ?? vi.fn<Asks['page']>(async (_o, index) => pageOf(`layout-${index}`)),
    land: over.land ?? vi.fn<Asks['land']>(async () => true),
  };
}

function open(
  asks: DescribeDocumentAsks,
  opts: { room?: number; showLook?: boolean; prompt?: string; auto?: boolean } = {},
) {
  const onClose = vi.fn();
  render(
    <DescribeDocumentDialog
      kind="slide"
      asks={asks}
      showLook={opts.showLook ?? true}
      room={opts.room ?? 20}
      switcher={<div data-switch="" />}
      onClose={onClose}
      {...(opts.prompt ? { prompt: opts.prompt, auto: !!opts.auto } : {})}
    />,
  );
  return { onClose };
}

async function toOutline() {
  const box = screen.getByRole('textbox', { name: 'Describe a Deck' });
  fireEvent.change(box, { target: { value: 'A quarterly update' } });
  fireEvent.click(screen.getByRole('button', { name: 'Make Outline' }));
  return screen.findByRole('list', { name: 'Outline' });
}

describe('another app’s Send To', () => {
  it('opens with the words sent, and runs Make Outline then Build without a press', async () => {
    const asks = asksOf();
    const { onClose } = open(asks, { prompt: '# Retro\n\n- Hire', auto: true });
    await waitFor(() => expect(asks.land).toHaveBeenCalledOnce());
    expect(asks.outline.mock.calls[0]![0].prompt).toBe('# Retro\n\n- Hire');
    expect(asks.page).toHaveBeenCalledTimes(3);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('only fills the words without `auto`, and builds once after a refusal', async () => {
    const asks = asksOf();
    open(asks, { prompt: 'Facts' });
    expect(
      screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Describe a Deck' }).value,
    ).toBe('Facts');
    expect(asks.outline).not.toHaveBeenCalled();
    cleanup();
    const refused = asksOf({
      page: vi.fn<Asks['page']>(async () => {
        throw new Error('no');
      }),
    });
    open(refused, { prompt: 'Facts', auto: true });
    // The build fails: back on the Outline, with no second build of its own.
    expect(await screen.findByText(DESCRIBE_DOCUMENT_SAID.failed)).toBeTruthy();
    // Two pages are asked at once; a second build would ask the third.
    const asked = refused.page.mock.calls.length;
    expect(asked).toBeLessThan(3);
    await new Promise((r) => setTimeout(r, 20));
    expect(refused.page).toHaveBeenCalledTimes(asked);
    expect(refused.land).not.toHaveBeenCalled();
  });
});

describe('DescribeDocumentDialog', () => {
  it('sends the words with Length, Audience and Tone, and shows the outline to change', async () => {
    const asks = asksOf();
    open(asks);
    expect(screen.getByRole('heading', { name: 'Describe a Deck' })).toBeTruthy();
    expect(document.querySelector('[data-switch]')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Make Outline' }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Length' }), {
      target: { value: '10' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Audience' }), {
      target: { value: ' Investors ' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Tone' }), {
      target: { value: 'bold' },
    });
    const list = await toOutline();
    expect(asks.outline.mock.calls[0]![0]).toEqual({
      prompt: 'A quarterly update',
      pages: 10,
      audience: 'Investors',
      tone: 'bold',
    });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Build 3 Slides' })).toBeTruthy();
    expect(screen.getByText(/Uses 3 of your 30 built-in AI questions a day/)).toBeTruthy();
    // The Look, a recipe chosen by AI, changeable.
    const look = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Look' });
    expect(look.value).toBe('strategy');
    fireEvent.change(look, { target: { value: 'editorial' } });
    expect(look.value).toBe('editorial');
  });

  it('sends Auto and leaves out an empty audience and an Auto tone', async () => {
    const asks = asksOf();
    open(asks, { showLook: false });
    await toOutline();
    expect(asks.outline.mock.calls[0]![0]).toEqual({ prompt: 'A quarterly update', pages: null });
    expect(screen.queryByRole('combobox', { name: 'Look' })).toBeNull();
  });

  it('changes rows in place: title, points, move, remove, add, and Regenerate one', async () => {
    const asks = asksOf();
    open(asks);
    await toOutline();
    fireEvent.change(screen.getByRole('textbox', { name: 'Slide 1 title' }), {
      target: { value: 'Hello All' },
    });
    const points = screen.getByRole('textbox', { name: 'Slide 2 key points, one a line' });
    fireEvent.change(points, { target: { value: 'One\n\n Two ' } });
    fireEvent.focusOut(points);
    expect((points as HTMLTextAreaElement).value).toBe('One\nTwo');
    expect(screen.getByRole('button', { name: 'Move Slide 1 Up' }).hasAttribute('disabled')).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Slide 1 Down' }));
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Slide 2 title' }).value).toBe(
      'Hello All',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Move Slide 2 Up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Slide 3' }));
    expect(screen.getByRole('button', { name: 'Build 2 Slides' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Slide' }));
    // An empty row is not built.
    expect(screen.getByRole('button', { name: 'Build 2 Slides' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate Slide 2' }));
    await waitFor(() =>
      expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Slide 2 title' }).value).toBe(
        'Fresh',
      ),
    );
    expect(asks.row.mock.calls[0]![2]).toBe(1);
    // Back keeps the words.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Describe a Deck' }).value,
    ).toBe('A quarterly update');
  });

  it('builds every page and lands them as one, closing', async () => {
    const asks = asksOf();
    const { onClose } = open(asks);
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(asks.page).toHaveBeenCalledTimes(3);
    const [outline, pages] = asks.land.mock.calls[0]!;
    expect(outline.rows.map((r) => r.title)).toEqual(['Welcome', 'Numbers', 'Next']);
    expect(pages.map((p) => (p.draft.kind === 'layout' ? p.draft.layout : ''))).toEqual([
      'layout-0',
      'layout-1',
      'layout-2',
    ]);
  });

  it('stops on a refusal, says it on the Outline, and asks only for the rest next time', async () => {
    let fail = true;
    const asks = asksOf({
      page: vi.fn<Asks['page']>(async (_o, index) => {
        if (index === 2 && fail)
          throw new PageDraftRefusal(429, 'page_draft_built_in_limit', 'Used up.', null);
        return pageOf(`layout-${index}`);
      }),
    });
    const { onClose } = open(asks);
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    expect(await screen.findByText('Used up.')).toBeTruthy();
    // Two pages are made and kept: building again costs only the one left.
    expect(screen.getByText(/Uses 1 of your 30 built-in AI questions a day/)).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Outline' })).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    fail = false;
    asks.page.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(asks.page.mock.calls.map((c) => c[1])).toEqual([2]);
  });

  it('says a failure in its own words, and when the pages could not land', async () => {
    const asks = asksOf({ land: vi.fn<Asks['land']>(async () => false) });
    open(asks);
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    expect(await screen.findByText(DESCRIBE_DOCUMENT_SAID.notAdded)).toBeTruthy();
    // Every page was made: building again spends nothing.
    expect(screen.getByText(/building again asks AI for nothing/)).toBeTruthy();
    cleanup();
    const failing = asksOf({
      outline: vi.fn<Asks['outline']>(async () => {
        throw new Error('offline');
      }),
    });
    open(failing);
    fireEvent.change(screen.getByRole('textbox', { name: 'Describe a Deck' }), {
      target: { value: 'x' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Make Outline' }));
    expect(await screen.findByText(DESCRIBE_DOCUMENT_SAID.failed)).toBeTruthy();
    cleanup();
    const throwing = asksOf({
      land: vi.fn<Asks['land']>(async () => {
        throw new Error('lost');
      }),
    });
    open(throwing);
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    expect(await screen.findByText(DESCRIBE_DOCUMENT_SAID.failed)).toBeTruthy();
  });

  it('refuses an outline longer than the tab has room for', async () => {
    const asks = asksOf();
    open(asks, { room: 2 });
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    expect(await screen.findByText(DESCRIBE_DOCUMENT_SAID.tooMany(2, 'slide'))).toBeTruthy();
    expect(asks.page).not.toHaveBeenCalled();
  });

  it('Cancel during the build goes back to the Outline with nothing landed', async () => {
    let release: () => void = () => {};
    const asks = asksOf({
      page: vi.fn<Asks['page']>(
        (_o, index, _u, signal) =>
          new Promise<DocumentPageDraft>((resolve, reject) => {
            if (index === 0) return resolve(pageOf('first'));
            release = () => resolve(pageOf('late'));
            signal.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      ),
    });
    open(asks);
    await toOutline();
    fireEvent.click(screen.getByRole('button', { name: 'Build 3 Slides' }));
    expect(await screen.findByRole('progressbar', { name: 'Pages made' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/Making slide \d of 3/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('list', { name: 'Outline' })).toBeTruthy();
    release();
    expect(asks.land).not.toHaveBeenCalled();
  });

  it('names every kind', () => {
    for (const kind of ['infographic', 'article'] as const) {
      render(
        <DescribeDocumentDialog
          kind={kind}
          asks={asksOf()}
          showLook={false}
          room={20}
          onClose={() => {}}
        />,
      );
      expect(
        screen.getByRole('heading', { name: DESCRIBE_DOCUMENT_WORDS[kind].title }),
      ).toBeTruthy();
      cleanup();
    }
  });
});
