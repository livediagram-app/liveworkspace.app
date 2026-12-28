// @vitest-environment jsdom
// docs/specs/026-plan/public-roadmap.md "Publish Roadmap": the plan's roadmaps read fresh, the tab's board in its two
// states (Not published, Published), the defaults (triage columns hidden, Description, voting on), Publish Roadmap
// with the settings chosen, a change that saves at once and keeps the link (and goes back when the save fails), the
// suggestion form rules, Copy Link, Unpublish behind its confirm, the privacy note, the board picker, and the
// failures. The tab menu's row draws only with the door the host sets.
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useLayoutEffect, useState } from 'react';
import { typeShowsVotes, type ItemTypeCatalogue, type ItemTypeDef } from '@liveplanner/items';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PublishedRoadmap,
  RoadmapBoard,
  RoadmapsResponse,
  RoadmapSettings,
} from '@liveplanner/api-schema';
import { RoadmapDialog, namesOf } from './RoadmapDialog';
import { RoadmapHost } from './RoadmapHost';
import { RoadmapSettingsForm } from './RoadmapSettingsForm';
import { previewZoom } from './RoadmapPreview';
import { useRoadmapToolsItem } from './roadmap-tools-item';

const client = vi.hoisted(() => ({
  readRoadmaps: vi.fn(),
  saveRoadmap: vi.fn(),
  unpublishRoadmap: vi.fn(),
}));
vi.mock('./roadmap-client', () => client);
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

const SCOPE = { ownerId: 'user_1', projectId: 'p1' };
const BOARD: RoadmapBoard = {
  id: 'b1',
  title: 'Product',
  tabName: 'Board',
  tabId: 't1',
  columns: [
    { status: 'inbox', name: 'Under Review', color: null },
    { status: 'todo', name: 'Planned', color: null },
    { status: 'doing', name: 'In Progress', color: null },
    { status: 'done', name: 'Shipped', color: null },
  ],
  types: [
    { id: 'feature', name: 'Feature', glyph: 'sparkles', color: 'violet' },
    { id: 'bug', name: 'Bug', glyph: 'sparkles', color: 'violet' },
  ],
  publishable: true,
};
const OTHER: RoadmapBoard = { ...BOARD, id: 'b2', title: 'Bugs' };
const FORMS = [
  { code: 'f-hidden', heading: 'Suggest an Idea', tabName: 'Ideas', statuses: ['inbox'] },
  { code: 'f-shown', heading: 'Bug Report', tabName: 'Bugs', statuses: ['todo'] },
];
const CODE = 'lpr_AbCdEfGhIjKlMnOpQrStUv';
const DEFAULTS: RoadmapSettings = {
  title: 'Product',
  columns: ['todo', 'doing', 'done'],
  types: ['feature', 'bug'],
  fields: ['description'],
  voting: true,
  formCode: null,
  ideas: { status: 'inbox' },
};
const live = (s: Partial<RoadmapSettings> = {}): PublishedRoadmap => ({
  ...DEFAULTS,
  ...s,
  boardId: 'b1',
  code: CODE,
  path: `/roadmap/p1/${CODE}`,
  createdAt: 1,
});
const writeText = vi.fn();

const open = async (r: Partial<RoadmapsResponse>) => {
  client.readRoadmaps.mockResolvedValue({ roadmaps: [], boards: [BOARD], forms: FORMS, ...r });
  const onClose = vi.fn();
  render(<RoadmapDialog scope={SCOPE} startTabId="t1" onClose={onClose} />);
  await waitFor(() => expect(stateOf()).not.toBe('loading'));
  return onClose;
};
const stateOf = () =>
  document.querySelector('[data-roadmap-dialog-state]')!.getAttribute('data-roadmap-dialog-state');
// A column, type or field's switch. Columns, Card Types and Fields start closed, one open at a time, so this opens
// whichever holds it.
const chip = (label: string): HTMLElement => {
  // A row's name is its label, then its line of detail.
  const name = (n: string) => n.startsWith(label);
  const found = screen.queryByRole('switch', { name });
  if (found) return found;
  for (const head of document.querySelectorAll<HTMLElement>('[data-toggle-list] > button')) {
    if (head.getAttribute('aria-expanded') === 'true') continue;
    fireEvent.click(head);
    const shown = screen.queryByRole('switch', { name });
    if (shown) return shown;
  }
  return screen.getByRole('switch', { name });
};

beforeEach(() => {
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// A promise answered by hand.
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
}

describe('Not published', () => {
  it('starts with triage columns hidden, every type, Description and voting, and publishes them', async () => {
    await open({});
    expect(stateOf()).toBe('draft');
    expect(screen.getByText(/Anyone with the link can see the chosen columns/)).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Product');
    expect(chip('Under Review').getAttribute('aria-checked')).toBe('false');
    expect(chip('Planned').getAttribute('aria-checked')).toBe('true');
    expect(chip('Description').getAttribute('aria-checked')).toBe('true');
    expect(chip('Labels').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('switch', { name: /Voting/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(chip('Labels'));
    fireEvent.click(chip('Bug'));
    client.saveRoadmap.mockResolvedValue({ roadmap: live() });
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap' }));
    await waitFor(() => expect(stateOf()).toBe('published'));
    expect(client.saveRoadmap).toHaveBeenCalledWith(SCOPE, 'b1', {
      ...DEFAULTS,
      types: ['feature'],
      fields: ['description', 'labels'],
    });
    expect(track).toHaveBeenCalledWith('Plan', 'Created', 'Roadmap');
  });

  it('keeps the last column and the last type ticked, and waits for a title', async () => {
    await open({});
    fireEvent.click(chip('Planned'));
    fireEvent.click(chip('In Progress'));
    expect((chip('Shipped') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(chip('Bug'));
    expect((chip('Feature') as HTMLButtonElement).disabled).toBe(true);
    const title = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(title, { target: { value: '   ' } });
    fireEvent.blur(title);
    expect(title.value).toBe('Product');
    fireEvent.change(title, { target: { value: 'Public Roadmap' } });
    fireEvent.keyDown(title, { key: 'Enter' });
    client.saveRoadmap.mockResolvedValue({ roadmap: live() });
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap' }));
    await waitFor(() => expect(client.saveRoadmap).toHaveBeenCalled());
    expect(client.saveRoadmap.mock.calls[0]![2]).toMatchObject({
      title: 'Public Roadmap',
      columns: ['done'],
      types: ['feature'],
    });
  });

  it('offers only a form whose cards land in a hidden column, and lets it go when that column shows', async () => {
    await open({});
    const select = screen.getByLabelText<HTMLSelectElement>('Suggest an Idea');
    const options = [...select.options];
    expect(options.map((o) => o.textContent)).toEqual([
      'On This Page',
      'None',
      'Suggest an Idea',
      'Bug Report (its cards would show on the roadmap at once)',
    ]);
    expect(options[3]!.disabled).toBe(true);
    fireEvent.change(select, { target: { value: 'f-hidden' } });
    expect(select.value).toBe('f-hidden');
    expect(
      screen.getByText('Suggestions land in a hidden column until you move them.'),
    ).toBeTruthy();
    fireEvent.click(chip('Under Review'));
    expect(select.value).toBe('');
  });

  it('says so when the plan has no form to take suggestions', async () => {
    await open({ forms: [] });
    fireEvent.change(screen.getByLabelText('Suggest an Idea'), { target: { value: '' } });
    expect(
      // Outside an editor no form can be made here, so it says how to take suggestions.
      screen.getByText(
        'Hide a column below to take suggestions: they wait there until you move them.',
      ),
    ).toBeTruthy();
  });

  it('takes ideas on the page by default, landing in a hidden column, and says when they would show at once', async () => {
    await open({});
    const land = screen.getByLabelText<HTMLSelectElement>('New Ideas Land In');
    expect(land.value).toBe('inbox');
    expect([...land.options].map((o) => o.textContent)).toEqual([
      'Under Review (hidden)',
      'Planned',
      'In Progress',
      'Shipped',
    ]);
    expect(screen.getByText(/They wait in Under Review until you move them/)).toBeTruthy();
    fireEvent.change(land, { target: { value: 'todo' } });
    expect(screen.getByText(/they show on the roadmap at once/)).toBeTruthy();
    // Choosing a form lets the page's ideas go.
    fireEvent.change(screen.getByLabelText('Suggest an Idea'), { target: { value: 'f-hidden' } });
    expect(screen.queryByLabelText('New Ideas Land In')).toBeNull();
    fireEvent.change(screen.getByLabelText('Suggest an Idea'), { target: { value: '__page__' } });
    expect(screen.getByLabelText<HTMLSelectElement>('New Ideas Land In').value).toBe('inbox');
  });

  it('publishes the Intro, trimmed, and none when it is left empty', async () => {
    await open({});
    const intro = screen.getByLabelText<HTMLInputElement>(/Intro/);
    fireEvent.change(intro, { target: { value: '  Tell us what to build.  ' } });
    fireEvent.blur(intro);
    client.saveRoadmap.mockResolvedValue({ roadmap: live() });
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap' }));
    await waitFor(() => expect(client.saveRoadmap).toHaveBeenCalled());
    expect(client.saveRoadmap.mock.calls[0]![2]).toMatchObject({ intro: 'Tell us what to build.' });
  });

  // Work Tracker 1661: the read's render lands outside a keystroke, so React may run the new form's effects only after
  // the first key typed into it. The fields once took their text from the settings in such an effect, which then wiped
  // the key typed before it (the flaky "publishes the Intro" above, under a busy CI runner). Typed here in a layout
  // effect, after the form is in the page and before its own effects run: the same order, every time.
  it('keeps what is typed the moment the settings appear, before their effects have run', () => {
    const typeInto = (field: HTMLInputElement, value: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    function TypeAtOnce() {
      useLayoutEffect(() => {
        typeInto(
          document.querySelector<HTMLInputElement>('[data-roadmap-intro]')!,
          'Ideas welcome.',
        );
        typeInto(screen.getByLabelText<HTMLInputElement>('Title'), 'Public Roadmap');
      }, []);
      return null;
    }
    const onChange = vi.fn();
    render(
      <>
        <RoadmapSettingsForm
          board={BOARD}
          forms={FORMS}
          settings={DEFAULTS}
          disabled={false}
          onChange={onChange}
        />
        <TypeAtOnce />
      </>,
    );
    const intro = screen.getByLabelText<HTMLInputElement>(/Intro/);
    expect(intro.value).toBe('Ideas welcome.');
    fireEvent.blur(intro);
    expect(onChange).toHaveBeenLastCalledWith({ ...DEFAULTS, intro: 'Ideas welcome.' });
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Public Roadmap');
  });

  it('says a publish failed and stays as it was', async () => {
    await open({});
    client.saveRoadmap.mockRejectedValue(new Error('no'));
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap' }));
    expect(await screen.findByText('Couldn’t save. Try again.')).toBeTruthy();
    expect(stateOf()).toBe('draft');
  });
});

describe('Published', () => {
  it('shows the live link to copy and open, and saves a change at once keeping the link', async () => {
    await open({ roadmaps: [live()] });
    expect(document.querySelector('[data-roadmap-status="published"]')?.textContent).toContain(
      'Live',
    );
    const url = `${window.location.origin}/roadmap/p1/${CODE}`;
    expect(screen.getByLabelText<HTMLInputElement>('Roadmap link').value).toBe(url);
    expect(screen.getByRole('link', { name: 'Open Roadmap' }).getAttribute('href')).toBe(url);
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
    expect(track).toHaveBeenCalledWith('Plan', 'Copied', 'Roadmap');
    client.saveRoadmap.mockResolvedValue({ roadmap: live({ voting: false }) });
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() => expect(client.saveRoadmap).toHaveBeenCalled());
    expect(client.saveRoadmap.mock.calls[0]![2]).toMatchObject({ voting: false });
    expect(track).toHaveBeenCalledWith('Plan', 'Changed', 'Roadmap');
  });

  it('saves two quick changes in turn, the first’s answer never putting back the second', async () => {
    await open({ roadmaps: [live()] });
    const first = deferred<{ roadmap: PublishedRoadmap }>();
    const second = deferred<{ roadmap: PublishedRoadmap }>();
    client.saveRoadmap.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const voting = screen.getByRole('switch', { name: /Voting/ });
    fireEvent.click(voting);
    fireEvent.click(chip('Labels'));
    expect(client.saveRoadmap).toHaveBeenCalledTimes(1);
    first.resolve({ roadmap: live({ voting: false }) });
    await waitFor(() => expect(client.saveRoadmap).toHaveBeenCalledTimes(2));
    expect(chip('Labels').getAttribute('aria-checked')).toBe('true');
    const sent = client.saveRoadmap.mock.calls[1]![2] as RoadmapSettings;
    expect(sent.voting).toBe(false);
    expect(sent.fields).toContain('labels');
    second.resolve({ roadmap: live(sent) });
    await waitFor(() => expect(track).toHaveBeenCalledTimes(2));
    expect(chip('Labels').getAttribute('aria-checked')).toBe('true');
    expect(voting.getAttribute('aria-checked')).toBe('false');
  });

  it('saves a change without a column, type or form that has gone since, which the api would refuse', async () => {
    const gone = live({
      columns: ['todo', 'removed'],
      types: ['bug', 'deleted'],
      ideas: { status: 'removed' },
    });
    await open({ roadmaps: [gone] });
    client.saveRoadmap.mockResolvedValue({ roadmap: live() });
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() =>
      expect(client.saveRoadmap).toHaveBeenCalledWith(SCOPE, 'b1', {
        ...DEFAULTS,
        columns: ['todo'],
        types: ['bug'],
        voting: false,
        ideas: null,
      }),
    );
    cleanup();
    client.saveRoadmap.mockClear();
    await open({ roadmaps: [live({ formCode: 'f-gone', ideas: null })] });
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() =>
      expect(client.saveRoadmap).toHaveBeenCalledWith(
        SCOPE,
        'b1',
        expect.objectContaining({ formCode: null }),
      ),
    );
  });

  it('puts a change back when its save fails', async () => {
    await open({ roadmaps: [live()] });
    client.saveRoadmap.mockRejectedValue(new Error('no'));
    fireEvent.click(chip('Labels'));
    expect(await screen.findByText('Couldn’t save. Try again.')).toBeTruthy();
    expect(chip('Labels').getAttribute('aria-checked')).toBe('false');
  });

  it('puts the title back, in the field and the preview, when its save fails', async () => {
    await open({ roadmaps: [live({ title: 'Kept' })] });
    client.saveRoadmap.mockRejectedValue(new Error('no'));
    const title = screen.getByLabelText<HTMLInputElement>('Title');
    fireEvent.change(title, { target: { value: 'Not Saved' } });
    fireEvent.blur(title);
    expect(await screen.findByText('Couldn’t save. Try again.')).toBeTruthy();
    expect(title.value).toBe('Kept');
    const preview = document.querySelector('[data-roadmap-preview]')!;
    await waitFor(() => expect(preview.textContent).toContain('Kept'));
    expect(preview.textContent).not.toContain('Not Saved');
  });

  it('selects the link to copy by hand without a clipboard', async () => {
    await open({ roadmaps: [live()] });
    writeText.mockRejectedValue(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: 'Copy Link' }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Roadmap link')));
  });

  it('unpublishes behind a confirm, back to Not published with the same settings', async () => {
    await open({ roadmaps: [live({ title: 'Kept' })] });
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    expect(screen.getByText('Unpublish this roadmap?')).toBeTruthy();
    client.unpublishRoadmap.mockResolvedValue(undefined);
    fireEvent.click(
      within(document.querySelector('[data-confirm-popover]') as HTMLElement).getByRole('button', {
        name: 'Unpublish',
      }),
    );
    await waitFor(() => expect(stateOf()).toBe('draft'));
    expect(client.unpublishRoadmap).toHaveBeenCalledWith(SCOPE, 'b1');
    expect(track).toHaveBeenCalledWith('Plan', 'Ended', 'Roadmap');
    expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Kept');
  });

  it('says an unpublish failed and keeps the link', async () => {
    await open({ roadmaps: [live()] });
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    client.unpublishRoadmap.mockRejectedValue(new Error('no'));
    fireEvent.click(
      within(document.querySelector('[data-confirm-popover]') as HTMLElement).getByRole('button', {
        name: 'Unpublish',
      }),
    );
    expect(await screen.findByText('Couldn’t save. Try again.')).toBeTruthy();
    expect(stateOf()).toBe('published');
  });
});

describe('boards', () => {
  it('picks among several boards on the tab, marking a published one', async () => {
    await open({ boards: [BOARD, OTHER], roadmaps: [live()] });
    const picker = screen.getByRole('group', { name: 'Board' });
    const pills = within(picker).getAllByRole('button');
    expect(pills.map((p) => p.textContent)).toEqual(['Product', 'Bugs']);
    expect(within(pills[0]!).getByLabelText('published')).toBeTruthy();
    fireEvent.click(pills[1]!);
    expect(stateOf()).toBe('draft');
    expect(pills[1]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(pills[0]!);
    expect(stateOf()).toBe('published');
  });

  it('says an All Cards board has nothing to publish, and a tab whose board is not saved yet', async () => {
    const onClose = await open({ boards: [{ ...BOARD, publishable: false }] });
    expect(screen.getByText('This board has no columns to publish.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
    cleanup();
    await open({ boards: [] });
    expect(stateOf()).toBe('no-board');
  });

  it('offers Try Again when the read fails', async () => {
    client.readRoadmaps.mockRejectedValueOnce(new Error('no'));
    render(<RoadmapDialog scope={SCOPE} startTabId="t1" onClose={vi.fn()} />);
    expect(await screen.findByText('Couldn’t load your roadmap.')).toBeTruthy();
    client.readRoadmaps.mockResolvedValue({ roadmaps: [], boards: [BOARD], forms: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(stateOf()).toBe('draft'));
  });
});

// The wide dialog (Work Tracker 1623, spec "The dialog"): the status strip, the labelled sections and the preview.
describe('the layout', () => {
  it('says a draft is not published, and groups the settings into labelled sections', async () => {
    await open({ boards: [BOARD, OTHER] });
    const strip = document.querySelector('[data-roadmap-status]')!;
    expect(strip.getAttribute('data-roadmap-status')).toBe('draft');
    expect(strip.textContent).toContain('Not published');
    expect(screen.queryByLabelText('Roadmap link')).toBeNull();
    expect(screen.getByText('A public page of the cards you choose.')).toBeTruthy();
    for (const name of ['Board', 'Page', 'What Shows', 'Visitors'])
      expect(screen.getByRole('region', { name })).toBeTruthy();
    // Title and Suggest an Idea sit in Page; Voting in Visitors.
    const page = screen.getByRole('region', { name: 'Page' });
    expect(within(page).getByLabelText('Title')).toBeTruthy();
    expect(within(page).getByLabelText('Suggest an Idea')).toBeTruthy();
    expect(
      within(screen.getByRole('region', { name: 'Visitors' })).getByRole('switch', {
        name: /Voting/,
      }),
    ).toBeTruthy();
  });

  it('has no Board section when there is nothing to choose', async () => {
    await open({});
    expect(screen.queryByRole('region', { name: 'Board' })).toBeNull();
  });

  it('previews the chosen columns, following each change and the title as it is typed', async () => {
    await open({});
    const preview = () => document.querySelector('[data-roadmap-preview]')!;
    const columns = () =>
      [...preview().querySelectorAll('[data-roadmap-column] h2')].map((h) => h.textContent);
    expect(columns()).toEqual(['Planned', 'In Progress', 'Shipped']);
    expect(preview().textContent).toContain('Product');
    expect(preview().textContent).toContain('Vote for the ideas you want most.');
    // A picture only: nothing in it can be pressed or read out twice.
    expect(preview().querySelector('[inert]')).toBeTruthy();
    fireEvent.click(chip('Under Review'));
    expect(columns()).toEqual(['Under Review', 'Planned', 'In Progress', 'Shipped']);
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    expect(preview().textContent).not.toContain('Vote for the ideas you want most.');
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Typed Title' } });
    await waitFor(() => expect(preview().textContent).toContain('Typed Title'));
    // Nothing was saved for the typing: a draft only moves.
    expect(client.saveRoadmap).not.toHaveBeenCalled();
  });

  it('shows Suggest an Idea on the preview with ideas on the page or a form, and not with None', async () => {
    await open({});
    const preview = document.querySelector('[data-roadmap-preview]')!;
    const suggest = screen.getByLabelText('Suggest an Idea');
    fireEvent.change(suggest, { target: { value: '' } });
    expect(preview.textContent).not.toContain('Suggest an Idea');
    fireEvent.change(suggest, { target: { value: 'f-hidden' } });
    expect(preview.textContent).toContain('Suggest an Idea');
    fireEvent.change(suggest, { target: { value: '__page__' } });
    expect(preview.textContent).toContain('Suggest an Idea');
  });

  it('shows the Intro on the preview once it is set', async () => {
    await open({});
    const intro = screen.getByLabelText(/Intro/);
    fireEvent.change(intro, { target: { value: 'Tell us what to build.' } });
    fireEvent.blur(intro);
    expect(document.querySelector('[data-roadmap-preview]')!.textContent).toContain(
      'Tell us what to build.',
    );
  });

  it('puts the live link in the frame’s address bar once published', async () => {
    await open({ roadmaps: [live()] });
    expect(document.querySelector('[data-roadmap-preview]')!.textContent).toContain(
      `/roadmap/p1/${CODE}`,
    );
  });

  it('builds and draws no preview on a phone or a narrow window', async () => {
    const before = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query === '(max-width: 767.98px)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      await open({});
      expect(document.querySelector('[data-roadmap-preview]')).toBeNull();
      // The settings are all there, in one column.
      expect(screen.getByLabelText('Title')).toBeTruthy();
    } finally {
      window.matchMedia = before;
    }
  });

  it('says where the preview shows while a board cannot be published', async () => {
    await open({ boards: [{ ...BOARD, publishable: false }] });
    expect(screen.getByText('The preview shows here once a board can be published.')).toBeTruthy();
  });

  it('scales the page to fit its pane, within a readable range', () => {
    expect(previewZoom(0, 3)).toBe(0.66);
    expect(previewZoom(10_000, 1)).toBe(0.66);
    expect(previewZoom(100, 6)).toBe(0.36);
    // Three columns of 320 with their gaps and padding are 1040 wide: 520 shows them at half size.
    expect(previewZoom(520, 3)).toBe(0.5);
  });
});

// The Tools row that opens it (roadmap-tools-item), in place of the old tab menu row.
function ToolsRow() {
  const item = useRoadmapToolsItem();
  return item ? (
    <button type="button" onClick={(e) => item.onSelect(e.currentTarget)}>
      {item.label}
    </button>
  ) : null;
}

describe('the Tools row', () => {
  // Share roles (spec "Share roles"): an Editor, Participant or Viewer on a share link holds no scope
  // (roadmapScopeFor, roadmap-gate.test.ts), so nothing of Publish Roadmap is drawn or read for them.
  it.each(['Editor', 'Participant', 'Viewer'])(
    'gives a share link’s %s no row, no dialog and no read',
    (role) => {
      render(
        <RoadmapHost scope={null} hasBoards activeTabId="t1">
          <ToolsRow />
          <span>{role}</span>
        </RoadmapHost>,
      );
      expect(screen.queryByRole('button', { name: 'Publish Roadmap…' })).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.querySelector('[data-roadmap-dialog-state]')).toBeNull();
      expect(client.readRoadmaps).not.toHaveBeenCalled();
    },
  );

  it('opens its own dialog, outside Tools, named with an ellipsis', () => {
    const { result } = renderHook(() => useRoadmapToolsItem(), {
      wrapper: ({ children }) => (
        <RoadmapHost scope={SCOPE} hasBoards activeTabId="t1">
          {children}
        </RoadmapHost>
      ),
    });
    const seen = { item: result.current };
    expect(seen.item).toMatchObject({ label: 'Publish Roadmap…', group: 'collaborate' });
    // Not drawn inside Tools: Tools closes and the wide dialog opens as a modal.
    expect(seen.item?.inPlace).toBeUndefined();
  });

  it('shows only with a scope and a board on the plan, and opens the dialog', async () => {
    const { rerender } = render(
      <RoadmapHost scope={null} hasBoards activeTabId="t1">
        <ToolsRow />
      </RoadmapHost>,
    );
    expect(screen.queryByRole('button', { name: 'Publish Roadmap…' })).toBeNull();
    rerender(
      <RoadmapHost scope={SCOPE} hasBoards={false} activeTabId="t1">
        <ToolsRow />
      </RoadmapHost>,
    );
    expect(screen.queryByRole('button', { name: 'Publish Roadmap…' })).toBeNull();
    client.readRoadmaps.mockResolvedValue({ roadmaps: [], boards: [BOARD], forms: [] });
    rerender(
      <RoadmapHost scope={SCOPE} hasBoards activeTabId="t1">
        <ToolsRow />
      </RoadmapHost>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap…' }));
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'Roadmap');
    await waitFor(() => expect(client.readRoadmaps).toHaveBeenCalledWith(SCOPE));
  });
});

// Votes on a public roadmap (public-roadmap.md "The settings"): once published with Voting on, every chosen type whose
// cards would not show a vote gets Votes on its own, as one change to the plan's card types; it is never offered.
describe('Votes on a public roadmap', () => {
  const type = (id: string, label: string, fields: string[]): ItemTypeDef => ({
    id,
    label,
    newTitle: `New ${label}`,
    glyph: 'task',
    color: '#000000',
    fields,
  });
  const FEATURE = type('feature', 'Feature', ['title', 'status']);
  const BUG = type('bug', 'Bug', ['title', 'status']);
  const VOTED_BUG = type('bug', 'Bug', ['title', 'status', 'votes']);
  const saves = vi.fn();

  // The plan's card types as the editor keeps them: a save shows at once, unless `sticks` is off.
  function Harness({ types, sticks = true }: { types: ItemTypeDef[]; sticks?: boolean }) {
    const [catalogue, setCatalogue] = useState<ItemTypeCatalogue>({ version: 1, types });
    return (
      <RoadmapDialog
        scope={SCOPE}
        startTabId="t1"
        onClose={vi.fn()}
        cardTypes={{
          catalogue,
          types: catalogue.types,
          saveCatalogue: (next) => {
            saves(next);
            if (sticks) setCatalogue(next);
          },
        }}
      />
    );
  }
  const openWith = async (
    types: ItemTypeDef[],
    r: Partial<RoadmapsResponse> = {},
    sticks = true,
  ) => {
    client.readRoadmaps.mockResolvedValue({ roadmaps: [], boards: [BOARD], forms: [], ...r });
    // A published roadmap's settings save as they change, answered as sent.
    client.saveRoadmap.mockImplementation((_s: unknown, _b: unknown, next: RoadmapSettings) =>
      Promise.resolve({ roadmap: live(next) }),
    );
    render(<Harness types={types} sticks={sticks} />);
    await waitFor(() => expect(stateOf()).not.toBe('loading'));
  };
  const saved = (n = 0) => saves.mock.calls[n]![0] as ItemTypeCatalogue;
  const shows = (c: ItemTypeCatalogue, id: string) =>
    typeShowsVotes(c.types.find((t) => t.id === id)!);
  const added = (names: string) => screen.queryByText(`${names} cards now show their votes.`);

  it('adds nothing to a draft, then Votes for every chosen type at Publish, as one change', async () => {
    await openWith([FEATURE, BUG, type('note', 'Note', ['title'])]);
    expect(stateOf()).toBe('draft');
    // Never offered.
    expect(screen.queryByRole('button', { name: 'Add Votes' })).toBeNull();
    expect(screen.queryByText(/don’t show votes yet/)).toBeNull();
    expect(saves).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap' }));
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    expect(shows(saved(), 'feature')).toBe(true);
    expect(shows(saved(), 'bug')).toBe(true);
    // A type the roadmap does not show is left as it was.
    expect(saved().types.find((t) => t.id === 'note')!.fields).toEqual(['title']);
    expect(added('Feature and Bug')).toBeTruthy();
  });

  it('adds Votes on opening a roadmap published without them, to its chosen types only', async () => {
    await openWith([FEATURE, BUG], { roadmaps: [live({ types: ['bug'] })] });
    expect(stateOf()).toBe('published');
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    expect(shows(saved(), 'bug')).toBe(true);
    expect(shows(saved(), 'feature')).toBe(false);
    expect(added('Bug')).toBeTruthy();
    // The roadmap's own settings are not saved for it.
    expect(client.saveRoadmap).not.toHaveBeenCalled();
  });

  it('adds Votes to a type a published roadmap gains later', async () => {
    await openWith([FEATURE, VOTED_BUG], { roadmaps: [live({ types: ['bug'] })] });
    expect(saves).not.toHaveBeenCalled();
    fireEvent.click(chip('Feature'));
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    expect(shows(saved(), 'feature')).toBe(true);
    expect(added('Feature')).toBeTruthy();
  });

  it('adds nothing with Voting off, and Votes once it is turned back on', async () => {
    await openWith([FEATURE, BUG], { roadmaps: [live({ voting: false })] });
    expect(saves).not.toHaveBeenCalled();
    expect(added('Feature and Bug')).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    expect(shows(saved(), 'feature')).toBe(true);
    expect(added('Feature and Bug')).toBeTruthy();
    // Turned off, the line goes with it.
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() => expect(added('Feature and Bug')).toBeNull());
  });

  it('tries a type once per opening, so a save that does not take is not repeated', async () => {
    await openWith([FEATURE, BUG], { roadmaps: [live()] }, false);
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    fireEvent.click(screen.getByRole('switch', { name: /Voting/ }));
    await waitFor(() => expect(client.saveRoadmap).toHaveBeenCalledTimes(2));
    expect(saves).toHaveBeenCalledTimes(1);
  });

  it('adds nothing when every chosen type shows votes, or without the plan’s card types', async () => {
    await openWith([type('feature', 'Feature', ['title', 'votes']), VOTED_BUG], {
      roadmaps: [live()],
    });
    expect(saves).not.toHaveBeenCalled();
    cleanup();
    await open({ roadmaps: [live()] });
    expect(stateOf()).toBe('published');
    expect(screen.queryByText(/now show their votes/)).toBeNull();
  });

  it('reaches the dialog from the host', async () => {
    client.readRoadmaps.mockResolvedValue({ roadmaps: [live()], boards: [BOARD], forms: [] });
    const catalogue: ItemTypeCatalogue = { version: 1, types: [FEATURE, BUG] };
    render(
      <RoadmapHost
        scope={SCOPE}
        hasBoards
        activeTabId="t1"
        itemTypes={{
          catalogue,
          types: catalogue.types,
          saveCatalogue: saves,
          saveType: vi.fn(),
          deleteType: vi.fn(),
          addTypes: vi.fn(),
          quietChange: vi.fn(),
          receive: vi.fn(),
        }}
      >
        <ToolsRow />
      </RoadmapHost>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Publish Roadmap…' }));
    await waitFor(() => expect(saves).toHaveBeenCalledTimes(1));
    expect(shows(saved(), 'feature')).toBe(true);
  });

  it('joins names as a sentence', () => {
    expect(namesOf([])).toBe('');
    expect(namesOf(['Project'])).toBe('Project');
    expect(namesOf(['Project', 'Bug', 'Task'])).toBe('Project, Bug and Task');
  });
});
