// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ITEM_TYPES,
  parsePullRequestUrl,
  type CardPullRequest,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { itemVoteKey, type TabVote } from '@liveplanner/project';
import { CardVoteProvider, type CardVote } from '../CardVoteContext';
import { CardThreadsProvider } from '../threads/CardThreadsContext';
import { contextOf, fakeThreads } from '../threads/thread-test-kit';
import { CardComposer } from './CardComposer';
import {
  BlockedChips,
  FileChips,
  MadeChanged,
  PullRequestCards,
  PullRequestName,
  checksWords,
  failingRunsWords,
  fileChipsOf,
  pullRequestPeopleWords,
} from './DetailParts';
import { ProgressCards, ProgressRings, type Progress } from './ProgressParts';
import { DateStripView, PresenceDiscs, TimeBar, WaitsOn } from './TimeParts';
import { dateStripOf } from './card-layout-data';

// docs/specs/026-plan/plan-board.md "The card layouts" "The parts": each part on its own, hidden when the card has
// nothing for it.

const prs = vi.hoisted(() => ({ list: [] as CardPullRequest[] }));
vi.mock('../pull-request-store', () => ({ useCardPullRequests: () => prs.list }));
vi.mock('./CardAskAi', () => ({
  default: ({ cardRef }: { cardRef: string }) => <p>Asking about {cardRef}</p>,
  askAboutCard: (ref: string, text: string) => `About ${ref}: ${text.trim()}`,
}));

afterEach(() => {
  cleanup();
  prs.list = [];
});

const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const card = (id: string, fields: Item['fields'] = {}): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: 'r',
  fields: { title: `Card ${id}`, ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: BY,
  updatedBy: BY,
});
const TYPE: ItemTypeDef = ITEM_TYPES[1];

const progressOf = (extra: Partial<Progress> = {}): Progress => ({
  checklist: { done: 4, total: 7 },
  subtasks: {
    cards: [card('a', { status: 'done' }), card('b', { status: 'doing' }), card('c'), card('d')],
    done: 1,
  },
  onOpen: vi.fn(),
  onChecklist: vi.fn(),
  statusNames: new Map([['doing', 'In Progress']]),
  doneOf: (c) => c.fields['status'] === 'done',
  ...extra,
});

describe('progress', () => {
  it('draws subtasks and checklist as cards, each opening where it is edited', () => {
    const p = progressOf();
    render(<ProgressCards progress={p} />);
    const subtasks = screen.getByRole('region', { name: 'Subtasks' });
    expect(
      within(subtasks)
        .getByRole('progressbar', { name: 'Subtasks done' })
        .getAttribute('aria-valuenow'),
    ).toBe('1');
    expect(within(subtasks).getByText('and 1 more under Linked Cards')).toBeTruthy();
    fireEvent.click(within(subtasks).getByRole('button', { name: /Card b/ }));
    expect(p.onOpen).toHaveBeenCalledWith('b');
    const checklist = screen.getByRole('region', { name: 'Checklist' });
    fireEvent.click(within(checklist).getByRole('button', { name: 'Open Checklist' }));
    expect(p.onChecklist).toHaveBeenCalled();
  });

  it('lists the checklist’s first steps, ticked in place, and the rest as a count', () => {
    const onTick = vi.fn();
    const rows = Array.from({ length: 6 }, (_, i) => ({ text: `Step ${i}`, done: i < 2 }));
    const { rerender } = render(
      <ProgressCards
        progress={progressOf({ checklist: { done: 2, total: 6 }, checklistRows: rows, onTick })}
      />,
    );
    const checklist = screen.getByRole('region', { name: 'Checklist' });
    const boxes = within(checklist).getAllByRole('checkbox');
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Step 0',
      'Step 1',
      'Step 2',
      'Step 3',
    ]);
    expect(boxes[0]!.getAttribute('aria-checked')).toBe('true');
    expect(within(checklist).getByText('and 2 more')).toBeTruthy();
    fireEvent.click(boxes[2]!);
    expect(onTick).toHaveBeenCalledWith(2);
    // Someone who can't edit reads them.
    rerender(
      <ProgressCards
        progress={progressOf({ checklistRows: rows.slice(0, 2), onTick: undefined })}
      />,
    );
    expect(screen.getAllByRole('checkbox').every((b) => (b as HTMLButtonElement).disabled)).toBe(
      true,
    );
    expect(screen.queryByText(/more$/)).toBeNull();
  });

  it('leaves the checklist out above a tab that holds it, not where the tabs are elsewhere', () => {
    const p = progressOf({ checklistShown: true, checklistRows: [{ text: 'A', done: false }] });
    const { rerender } = render(<ProgressCards progress={p} aboveTabs />);
    expect(screen.queryByRole('region', { name: 'Checklist' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Subtasks' })).toBeTruthy();
    rerender(<ProgressCards progress={p} />);
    expect(screen.getByRole('region', { name: 'Checklist' })).toBeTruthy();
    rerender(<ProgressCards progress={{ ...p, subtasks: null }} aboveTabs />);
    expect(document.querySelector('[data-card-progress]')).toBeNull();
  });

  it('draws nothing with neither', () => {
    const { container, rerender } = render(
      <ProgressCards progress={progressOf({ checklist: null, subtasks: null })} />,
    );
    rerender(<ProgressCards progress={progressOf({ checklist: null, subtasks: null })} />);
    expect(container.innerHTML).toBe('');
  });

  it('draws rings with the next open subtask, or the checklist’s way in', () => {
    const p = progressOf();
    const { rerender } = render(<ProgressRings progress={p} colour="#7c3aed" />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /Next:/ }));
    expect(p.onOpen).toHaveBeenCalledWith('b');
    rerender(<ProgressRings progress={progressOf({ subtasks: null })} colour="#7c3aed" />);
    expect(screen.getByRole('button', { name: 'Open Checklist' })).toBeTruthy();
    rerender(
      <ProgressRings progress={progressOf({ subtasks: null, checklist: null })} colour="#7c3aed" />,
    );
    expect(screen.queryAllByRole('progressbar')).toHaveLength(0);
  });
});

describe('the Details parts', () => {
  const status = (state: 'open' | 'merged', checks?: 'passing' | 'failing' | 'running') => ({
    key: 'o/r#4',
    url: 'https://github.com/o/r/pull/4',
    title: 'Storage layer',
    state,
    updatedAt: 0,
    ...(checks ? { checks } : {}),
  });

  it('draws an open pull request as a card with its checks bar, a merged one as a line', () => {
    prs.list = [
      {
        ref: parsePullRequestUrl('https://github.com/o/r/pull/4')!,
        status: status('open', 'running'),
      },
      {
        ref: parsePullRequestUrl('https://github.com/o/r/pull/5')!,
        status: { ...status('merged'), key: 'o/r#5' },
      },
    ];
    render(<PullRequestCards item={card('x')} type={TYPE} now={60_000} />);
    expect(screen.getByText('Checks running')).toBeTruthy();
    expect(document.querySelector('[data-pull-request-card="folded"]')!.textContent).toMatch(
      /Merged/,
    );
  });

  it('counts its suites in the bar and its words, and names its opener and requested reviewers', () => {
    prs.list = [
      {
        ref: parsePullRequestUrl('https://github.com/o/r/pull/4')!,
        status: {
          ...status('open', 'failing'),
          suites: { passing: 2, running: 0, failing: 1 },
          author: 'maya',
          reviewers: ['leo'],
        },
      },
    ];
    render(<PullRequestCards item={card('x')} type={TYPE} now={0} />);
    expect(screen.getByText('2 of 3 checks passing, 1 failing')).toBeTruthy();
    const segments = [...document.querySelectorAll('[data-checks-segment]')];
    expect(segments.map((s) => s.getAttribute('data-checks-segment'))).toEqual([
      'passing',
      'failing',
    ]);
    expect(screen.getByText('Opened by maya · Review requested from leo')).toBeTruthy();
  });

  it('counts its check runs over its suites, names the failing ones, and draws its reviews (Work Tracker 1844)', () => {
    prs.list = [
      {
        ref: parsePullRequestUrl('https://github.com/o/r/pull/4')!,
        status: {
          ...status('open', 'failing'),
          suites: { passing: 1, running: 0, failing: 1 },
          runs: { passing: 5, running: 1, failing: 2 },
          failingRuns: ['e2e', 'lint'],
          approvedBy: ['ana', 'kim', 'raj'],
          changesRequestedBy: ['leo'],
          author: 'maya',
          reviewers: ['leo', 'sam'],
        },
      },
    ];
    render(<PullRequestCards item={card('x')} type={TYPE} now={0} />);
    expect(screen.getByText('5 of 8 checks passing, 1 running, 2 failing')).toBeTruthy();
    const segments = [...document.querySelectorAll<HTMLElement>('[data-checks-segment]')];
    expect(segments.map((s) => s.style.flexGrow)).toEqual(['5', '1', '2']);
    expect(screen.getByText('Failing: e2e, lint')).toBeTruthy();
    const reviews = screen.getByRole('list', { name: 'Reviews' });
    expect(within(reviews).getByText('Approved by ana, kim +1')).toBeTruthy();
    expect(within(reviews).getByText('Changes requested by leo')).toBeTruthy();
    // leo reviewed, so only sam is still asked.
    expect(screen.getByText('Opened by maya · Review requested from sam')).toBeTruthy();
  });

  it('falls back to what it drew before the App hears reviews and runs', () => {
    prs.list = [
      {
        ref: parsePullRequestUrl('https://github.com/o/r/pull/4')!,
        status: { ...status('open', 'passing'), suites: { passing: 2, running: 0, failing: 0 } },
      },
    ];
    render(<PullRequestCards item={card('x')} type={TYPE} now={0} />);
    expect(screen.getByText('2 of 2 checks passing')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Reviews' })).toBeNull();
    expect(document.querySelector('[data-pull-request-failing]')).toBeNull();
  });

  it('cuts the repository first, so the number always shows', () => {
    render(<PullRequestName name="a-very-long-organisation/a-very-long-repository#4217" />);
    const name = document.querySelector('[data-pull-request-name]')!;
    const [repo, number] = [...name.children];
    expect(repo!.textContent).toBe('a-very-long-organisation/a-very-long-repository');
    expect(repo!.className).toContain('truncate');
    expect(number!.textContent).toBe('#4217');
    expect(number!.className).toContain('shrink-0');
    cleanup();
    render(<PullRequestName name="#9" />);
    expect(document.querySelector('[data-pull-request-name]')!.textContent).toBe('#9');
  });

  it('words the checks and the people from what is kept', () => {
    expect(checksWords({})).toBeNull();
    expect(checksWords({ checks: 'passing' })).toBe('Checks passing');
    expect(checksWords({ checks: 'passing', suites: { passing: 0, running: 0, failing: 0 } })).toBe(
      'Checks passing',
    );
    expect(checksWords({ checks: 'running', suites: { passing: 1, running: 1, failing: 0 } })).toBe(
      '1 of 2 checks passing, 1 running',
    );
    expect(checksWords({ checks: 'passing', suites: { passing: 1, running: 0, failing: 0 } })).toBe(
      '1 of 1 check passing',
    );
    expect(checksWords({ checks: 'failing', runs: { passing: 0, running: 0, failing: 1 } })).toBe(
      '0 of 1 check passing, 1 failing',
    );
    expect(failingRunsWords({})).toBeNull();
    expect(failingRunsWords({ failingRuns: ['unit'] })).toBe('Failing: unit');
    expect(pullRequestPeopleWords({})).toBeNull();
    expect(pullRequestPeopleWords({ reviewers: ['a'], approvedBy: ['a'] })).toBeNull();
    expect(pullRequestPeopleWords({ reviewers: ['a', 'b', 'c', 'd'] })).toBe(
      'Review requested from a, b +2',
    );
  });

  it('draws no pull requests when the card has none', () => {
    const { container } = render(<PullRequestCards item={card('x')} type={TYPE} now={0} />);
    expect(container.innerHTML).toBe('');
  });

  it('gathers attachments, Link fields and Sent From as chips', () => {
    const type: ItemTypeDef = {
      ...TYPE,
      custom: [{ id: 'f-doc', label: 'Spec', kind: 'link' }],
    };
    const item = card('x', {
      attachments: [
        { id: 'i1', name: 'cover.png', size: 1, type: 'image/png' },
        { id: 'i2', name: 'brief.pdf', size: 1, type: 'application/pdf' },
      ],
      'f-doc': 'https://example.com/spec',
    });
    const chips = fileChipsOf(item, type);
    expect(chips.map((c) => [c.name, c.kind])).toEqual([
      ['cover.png', 'picture'],
      ['brief.pdf', 'file'],
      ['Spec', 'link'],
    ]);
    const onAttachments = vi.fn();
    render(<FileChips chips={chips} onAttachments={onAttachments} />);
    expect(screen.getByRole('link', { name: 'Spec' }).getAttribute('href')).toBe(
      'https://example.com/spec',
    );
    fireEvent.click(screen.getByRole('button', { name: 'brief.pdf' }));
    expect(onAttachments).toHaveBeenCalled();
  });

  it('keeps an attachment chip still with nowhere to show it, and draws no chips for none', () => {
    const { container, rerender } = render(
      <FileChips chips={[{ key: 'a', name: 'a.png', kind: 'picture' }]} />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<FileChips chips={[]} />);
    expect(container.innerHTML).toBe('');
  });

  const voteOf = (votes: string[], extra: Partial<TabVote> = {}): CardVote => ({
    vote: {
      active: true,
      revealed: false,
      votesPerPerson: 3,
      votes: { [itemVoteKey('x')]: votes },
      ...extra,
    },
    selfId: 'me',
    voteMax: 3,
    layers: undefined,
    reviewActive: false,
    focusKey: null,
    onCast: vi.fn(),
    onRetract: vi.fn(),
  });

  it('casts and takes back a dot while a session vote runs', () => {
    const vote = voteOf(['you']);
    const { rerender } = render(
      <CardVoteProvider value={vote}>
        <MadeChanged meta={<p>Created by Maya</p>} item={card('x')} offersVotes={false} />
      </CardVoteProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Vote for this card, 1 votes' }));
    expect(vote.onCast).toHaveBeenCalledWith(itemVoteKey('x'));
    const mine = voteOf(['me', 'you'], { hideCounts: true });
    rerender(
      <CardVoteProvider value={mine}>
        <MadeChanged meta={<p>Created by Maya</p>} item={card('x')} offersVotes={false} />
      </CardVoteProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Take back your vote, 1 votes' }));
    expect(mine.onRetract).toHaveBeenCalled();
  });

  it('shows the votes a card holds outside a vote, and nothing beside the footer without any', () => {
    const { rerender } = render(
      <MadeChanged
        meta={<p>Created by Maya</p>}
        item={card('x', { votes: { a: 2, b: 1 } })}
        offersVotes
      />,
    );
    expect(screen.getByRole('img', { name: '3 votes' })).toBeTruthy();
    rerender(<MadeChanged meta={<p>Created by Maya</p>} item={card('x')} offersVotes />);
    expect(document.querySelector('[data-made-changed]')).toBeNull();
    expect(screen.getByText('Created by Maya')).toBeTruthy();
  });

  it('opens the first blocker from the Blocked chip, and counts the rest', () => {
    const onOpen = vi.fn();
    const { container, rerender } = render(
      <BlockedChips
        blockers={[
          { itemId: 'b1', text: 'WI-1 One' },
          { itemId: 'b2', text: 'WI-2 Two' },
        ]}
        onOpen={onOpen}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Blocked by WI-1 \+1/ }));
    expect(onOpen).toHaveBeenCalledWith('b1');
    rerender(<BlockedChips blockers={[]} onOpen={onOpen} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the time parts', () => {
  it('draws the strip of days and its line', () => {
    const now = new Date(2026, 11, 15, 12).getTime();
    render(
      <DateStripView strip={dateStripOf('2026-12-10', '2026-12-12', now)!} colour="#7c3aed" />,
    );
    expect(screen.getByText('3 days late')).toBeTruthy();
    expect(
      screen.getAllByRole('listitem').some((d) => /today/.test(d.getAttribute('aria-label')!)),
    ).toBe(true);
  });

  it('draws the time bar, folded on a phone, and nothing without a status', () => {
    const spans = [
      { status: 'in-review~ab12', from: 0, to: 2 * 86_400_000, current: false },
      { status: 'doing', from: 2 * 86_400_000, to: 6 * 86_400_000, current: true },
    ];
    const names = new Map([['doing', 'In Progress']]);
    const { container, rerender } = render(
      <TimeBar spans={spans} names={names} colourOf={() => '#000'} compact={false} />,
    );
    expect(screen.getByRole('listitem', { name: /^In Progress: \d+ days, now$/ })).toBeTruthy();
    expect(screen.getByText('In Review')).toBeTruthy();
    rerender(<TimeBar spans={spans} names={names} colourOf={() => '#000'} compact />);
    expect(screen.queryByText('In Review')).toBeNull();
    rerender(<TimeBar spans={[]} names={names} colourOf={() => '#000'} compact />);
    expect(container.innerHTML).toBe('');
  });

  it('lists what it waits on, a question pointing at its thread', () => {
    const onOpen = vi.fn();
    const onQuestion = vi.fn();
    const reasons = [
      { kind: 'blocker' as const, itemId: 'b', text: 'WI-1 One' },
      { kind: 'question' as const, threadId: 't', text: 'Which band?' },
      { kind: 'late' as const, text: 'Due yesterday' },
    ];
    const { rerender } = render(
      <WaitsOn reasons={reasons} onOpen={onOpen} onQuestion={onQuestion} compact={false} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'WI-1 One' }));
    fireEvent.click(screen.getByRole('button', { name: 'Which band?' }));
    expect(onOpen).toHaveBeenCalledWith('b');
    expect(onQuestion).toHaveBeenCalledWith('t');
    expect(screen.getByText('Due yesterday')).toBeTruthy();
    rerender(<WaitsOn reasons={reasons} onOpen={onOpen} compact />);
    expect(screen.getByText(/and 2 more/)).toBeTruthy();
  });

  it('says who else has the card open', () => {
    const { container, rerender } = render(
      <PresenceDiscs presence={{ name: 'Leo', color: '#16a34a', state: 'edit' }} />,
    );
    expect(screen.getByText('Leo is editing')).toBeTruthy();
    rerender(<PresenceDiscs presence={undefined} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('the composer', () => {
  function composer(canAsk: boolean, canComment = true) {
    const fake = fakeThreads([]);
    const onMode = vi.fn();
    const view = (mode: 'comment' | 'ask') => (
      <CardThreadsProvider value={contextOf(fake.threads, { canComment })}>
        <CardComposer
          item={card('x')}
          type={{
            ...TYPE,
            fields: [...TYPE.fields, 'f-talk'],
            custom: [{ id: 'f-talk', label: 'Talk', kind: 'comments' }],
          }}
          cardRef="WI-1"
          mode={mode}
          onMode={onMode}
          canAsk={canAsk}
          replyTo={null}
          onReplyDone={vi.fn()}
        />
      </CardThreadsProvider>
    );
    return { fake, onMode, view, ...render(view('comment')) };
  }

  it('switches between Comment and Ask AI, by click and by arrow key', async () => {
    const { onMode, rerender, view } = composer(true);
    const tabs = screen.getByRole('tablist', { name: 'Write' });
    fireEvent.click(within(tabs).getByRole('tab', { name: 'Ask AI' }));
    expect(onMode).toHaveBeenCalledWith('ask');
    fireEvent.keyDown(within(tabs).getByRole('tab', { name: 'Comment' }), { key: 'ArrowRight' });
    expect(onMode).toHaveBeenLastCalledWith('ask');
    rerender(view('ask'));
    expect(await screen.findByText('Asking about WI-1')).toBeTruthy();
  });

  it('starts a thread in the type’s first Comments field', () => {
    const { fake } = composer(false);
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a comment' }), {
      target: { value: 'Hi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }));
    expect(fake.threads.act).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'start', itemId: 'x', text: 'Hi' }),
    );
  });

  it('offers Ask AI alone to someone who cannot comment, and nothing with neither', async () => {
    composer(true, false);
    expect(await screen.findByText('Asking about WI-1')).toBeTruthy();
    cleanup();
    const { container } = composer(false, false);
    expect(container.innerHTML).toBe('');
  });

  it('asks Plan AI about the card by its number', async () => {
    const { askAboutCard } = await vi.importActual<typeof import('./CardAskAi')>('./CardAskAi');
    expect(askAboutCard('WI-142', ' what is left? ')).toBe('About WI-142: what is left?');
  });
});
