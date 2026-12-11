// @vitest-environment jsdom
// Needs Attention's figure tiles in named rows (docs/specs/030-knowledgebase/insights.md "The figure tiles", Work
// Tracker 1704): every state of the three, none, one, many and overflow, their words said, and the phone's strip.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  KnowledgeConflict,
  KnowledgeOverviewResponse,
  KnowledgeQuestion,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import { AttentionTiles } from './FigureTiles';
import { DashboardLoading } from './DashboardLoading';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 11, 12);
const question = (n: number, asked: number, byPeople = asked): KnowledgeQuestion => ({
  key: `q${n}`,
  question: `Question number ${n}?`,
  asked,
  byPeople,
  agents: [],
  lastAt: n,
});
const side = (title: string) => ({
  passageId: title,
  tab: title,
  firstBlock: 'b',
  title,
  text: '',
  trust: 'verified' as const,
});
const conflict = (n: number, days: number): KnowledgeConflict => ({
  id: `c${n}`,
  question: '',
  a: side(`Page A${n}`),
  b: side(`Page B${n}`),
  foundAt: NOW - days * DAY - 1000,
});
const suggestion = (n: number, days: number) =>
  ({ id: `s${n}`, createdAt: NOW - days * DAY - 1000 }) as KnowledgeSuggestion;

function draw(over: Partial<KnowledgeOverviewResponse>) {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  render(
    <AttentionTiles
      overview={
        {
          questions: [],
          conflicts: [],
          suggestions: [],
          ...over,
        } as unknown as KnowledgeOverviewResponse
      }
      onShow={() => {}}
    />,
  );
}
const tile = (name: RegExp) => screen.getByRole('button', { name });
// The tile's description: its line and its rows' words (the hover card may add its own id beside it).
const said = (el: HTMLElement) =>
  el
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')[0];

describe('the three tiles', () => {
  it('with none: the figure 0, its line, and a tick saying what lands there', () => {
    draw({});
    expect(tile(/^Open Questions: 0$/).textContent).toContain(
      'Every question answered. Ask logs one when no page answers it.',
    );
    expect(tile(/^Pages That Disagree: 0$/).textContent).toContain('None found');
    expect(tile(/^Suggested Edits: 0$/).textContent).toContain('None waiting.');
    expect(document.querySelectorAll('[data-tile-empty]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-attention]')).toHaveLength(0);
  });

  it('with one of each', () => {
    draw({
      questions: [question(1, 3, 1)],
      conflicts: [conflict(1, 2)],
      suggestions: [suggestion(1, 3)],
    });
    expect(said(tile(/^Open Questions: 1, needs attention$/))).toBe(
      'Asked 3 times, 2 by agents. Most asked: Question number 1?, 3 asks.',
    );
    expect(said(tile(/^Pages That Disagree/))).toBe(
      'Found 2 days ago. Open longest: Page A1 and Page B1, 2 days.',
    );
    expect(said(tile(/^Suggested Edits/))).toBe(
      'Waiting 3 days. Waiting today: 0; this week: 1; a week or more: 0.',
    );
    expect(document.querySelectorAll('[data-question-row]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-wait-bucket]')).toHaveLength(3);
  });

  it('with many and overflow: three rows each, the rest counted, a week or more in amber', () => {
    draw({
      questions: Array.from({ length: 47 }, (_, n) => question(n, n === 0 ? 852 : 1 + (n % 5))),
      conflicts: Array.from({ length: 99 }, (_, n) => conflict(n, n === 0 ? 41 : n % 3)),
      suggestions: [0, 0, 2, 9, 30].map((days, n) => suggestion(n, days)),
    });
    expect(tile(/^Open Questions/).textContent).toContain('+44 more');
    expect(tile(/^Open Questions/).textContent).toContain('852');
    const rows = [...document.querySelectorAll<HTMLElement>('[data-conflict-days]')];
    expect(rows.map((r) => r.dataset.conflictDays)).toEqual(['41', '2', '2']);
    expect(within(rows[0]!).getByText('41 days').className).toContain('amber');
    expect(within(rows[1]!).getByText('2 days').className).toBe('');
    expect(tile(/^Pages That Disagree/).textContent).toContain('+96 more');
    expect(tile(/^Pages That Disagree/).textContent).toContain('Oldest open 41 days');
    const older = document.querySelector<HTMLElement>('[data-wait-bucket="older"]')!;
    expect(within(older).getByText('2').className).toContain('amber');
    expect(tile(/^Suggested Edits/).textContent).toContain('Oldest waits 30 days');
    // A tile is never pressed: it goes to its container.
    expect(tile(/^Suggested Edits/).hasAttribute('aria-pressed')).toBe(false);
  });

  it('on a phone, a strip of the five counts in urgency order, amber on Disagree and Approvals', () => {
    draw({
      conflicts: [conflict(1, 2)],
      suggestions: [suggestion(1, 3)],
      approvals: { total: 2, pages: [] },
      openComments: { total: 0, threads: [] },
    });
    const strip = screen.getByRole('navigation', { name: 'Go to' });
    expect(
      within(strip)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['1 Disagree', '2 Approvals', '1 Edits', '0 Comments', '0 Questions']);
    expect(
      [...strip.querySelectorAll('[data-attention-jump]')].map(
        (b) => b.querySelector('.bg-amber-500') !== null,
      ),
    ).toEqual([true, true, false, false, false]);
  });
});

describe('loading', () => {
  it('draws Needs Attention’s own shape, three tiles over its containers', () => {
    render(<DashboardLoading topic="attention" />);
    expect(screen.getByRole('status', { name: 'Loading Insights' })).toBeTruthy();
    expect(document.querySelectorAll('.min-h-\\[214px\\]')).toHaveLength(3);
    cleanup();
    render(<DashboardLoading />);
    expect(document.querySelector('[data-loading-attention]')).toBeNull();
  });
});
