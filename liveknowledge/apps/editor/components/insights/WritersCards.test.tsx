// @vitest-environment jsdom
// Edits Over 14 Days, Top Contributors and Pages With One Writer (docs/specs/030-knowledgebase/insights.md, Work
// Tracker 1699, 1700): their figures, rows, states and the pages they open.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeOneWriterPage, KnowledgeWriter } from '@liveknowledge/api-schema';
import { EditsLine, EditsTrendCard } from './EditsTrendCard';
import { ONE_WRITER_SHOWN, OneWriterCard, TopContributorsCard } from './WritersCards';

afterEach(cleanup);

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const NOW = 1000 * DAY;
const days = (pairs: [number, number][]) =>
  pairs.map(([people, agents], at) => ({
    day: `2026-12-${String(at + 1).padStart(2, '0')}`,
    people,
    agents,
  }));
const fourteen = (last: [number, number]) =>
  days([...Array.from({ length: 13 }, () => [0, 0] as [number, number]), last]);
const region = (name: string) => within(screen.getByRole('region', { name }));

describe('Edits Over 14 Days', () => {
  it('shows the edits, people and agents apart, the bars’ words and the agents’ share', () => {
    render(<EditsTrendCard edits={{ days: fourteen([78, 48]) }} />);
    const card = region('Edits Over 14 Days');
    expect(card.getByText('126')).toBeTruthy();
    expect(card.getByText('edits in 14 days')).toBeTruthy();
    expect(card.getByText('78 by people')).toBeTruthy();
    expect(card.getByText('38% by agents')).toBeTruthy();
    expect(card.getByText('Agents made 48 of the 126 edits.')).toBeTruthy();
    expect(card.getByRole('img').getAttribute('aria-label')).toBe(
      'Edits by day over the last 14 days: 78 by people, 48 by agents.',
    );
    expect(card.getByText('14 days ago')).toBeTruthy();
  });

  it('with none says how edits are counted, and with a full log draws the days it holds', () => {
    render(<EditsTrendCard edits={{ days: fourteen([0, 0]) }} />);
    expect(region('Edits Over 14 Days').getByText('No Edits Yet.')).toBeTruthy();
    expect(document.querySelector('[data-edits-share]')).toBeNull();
    cleanup();
    render(<EditsTrendCard edits={{ days: fourteen([3, 1]), keptSince: '2026-12-10' }} />);
    const card = region('Edits Over 14 Days');
    expect(card.getByText('edits since 10 Dec')).toBeTruthy();
    expect(card.getByText('10 Dec')).toBeTruthy();
    expect(card.getByText(/^Edits are kept 30 days/)).toBeTruthy();
    expect(document.querySelectorAll('[data-spark-day]')).toHaveLength(1);
  });

  it('gives the Reading tile one line of it', () => {
    render(<EditsLine edits={{ days: fourteen([78, 48]) }} />);
    const line = document.querySelector<HTMLElement>('[data-edits-line]')!;
    expect(line.textContent).toContain('126 edits in 14 days');
    expect(line.textContent).toContain('38% agents');
    cleanup();
    render(<EditsLine edits={{ days: fourteen([0, 0]) }} />);
    expect(document.querySelector('[data-edits-line]')!.textContent).toBe('No edits in 14 days');
  });
});

describe('Top Contributors', () => {
  const writers: KnowledgeWriter[] = [
    { person: { name: 'Priya Raman', color: '#7c3aed' }, pages: 24, lastAt: NOW - 2 * HOUR },
    { agent: 'Claude Code', person: { name: 'Priya Raman' }, pages: 19, lastAt: NOW - HOUR },
    { agent: 'Cursor', pages: 6, lastAt: NOW - 8 * DAY },
    { pages: 1, lastAt: NOW - 3 * DAY },
  ];

  it('ranks people and agents apart, an agent for its person, each said whole', () => {
    render(<TopContributorsCard writers={writers} now={NOW} />);
    const rows = [...document.querySelectorAll<HTMLElement>('[data-writer]')];
    expect(rows.map((r) => r.dataset.writer)).toEqual(['person', 'agent', 'agent', 'person']);
    expect(rows.map((r) => r.querySelector('.sr-only')!.textContent)).toEqual([
      'Priya Raman, 24 pages, last edit 2 hours ago',
      'Claude Code for Priya Raman, 19 pages, last edit 1 hour ago',
      'Cursor, 6 pages, last edit last week',
      'Former Member, 1 page, last edit 3 days ago',
    ]);
    const bars = [...document.querySelectorAll<HTMLElement>('[data-writer-bar]')];
    expect(bars[0]!.style.width).toBe('100%');
    expect(bars[1]!.className).toContain('bg-brand-400');
    expect(bars[0]!.className).toContain('bg-brand-700');
    // The sparkle marks the agent on its person's avatar (the row is said whole by its words).
    expect(rows[1]!.querySelector('[data-ai-writer]')).not.toBeNull();
    expect(rows[0]!.querySelector('[data-ai-writer]')).toBeNull();
  });

  it('with none says who will show', () => {
    render(<TopContributorsCard writers={[]} now={NOW} />);
    expect(region('Top Contributors').getByText('No Writers Yet')).toBeTruthy();
  });
});

describe('Pages With One Writer', () => {
  const pages: KnowledgeOneWriterPage[] = Array.from({ length: 10 }, (_, n) => ({
    tab: `p${n}`,
    title: n === 0 ? '' : `Page ${n}`,
    ...(n === 1 ? {} : { writer: { name: 'Mia Chen' } }),
    lastAt: NOW - (240 - n) * DAY,
  }));

  it('lists each with its writer and last edit, opening its page, six before Show All', async () => {
    const onOpenPage = vi.fn();
    render(<OneWriterCard pages={pages} now={NOW} onOpenPage={onOpenPage} />);
    const card = region('Pages With One Writer');
    expect(document.querySelectorAll('[data-one-writer]')).toHaveLength(ONE_WRITER_SHOWN);
    expect(card.getByText('Untitled Page')).toBeTruthy();
    expect(card.getByText('Former Member')).toBeTruthy();
    expect(card.getAllByText('Edited 8 months ago').length).toBeGreaterThan(0);
    fireEvent.click(card.getByRole('button', { name: /^Page 2/ }));
    expect(onOpenPage).toHaveBeenCalledWith('p2');
    fireEvent.click(card.getByRole('button', { name: 'Show All 10' }));
    await card.findByRole('button', { name: 'Show Fewer' });
    expect(document.querySelectorAll('[data-one-writer]')).toHaveLength(10);
    expect(card.getByText(/^Writers are kept from when/)).toBeTruthy();
  });

  it('with none says every page has two writers', () => {
    render(<OneWriterCard pages={[]} now={NOW} onOpenPage={() => {}} />);
    expect(
      region('Pages With One Writer').getByText('Every Page Has Two Writers or More'),
    ).toBeTruthy();
  });
});
