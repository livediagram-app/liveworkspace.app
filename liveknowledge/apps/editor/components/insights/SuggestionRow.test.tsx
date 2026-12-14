// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeSuggestion } from '@liveknowledge/api-schema';
import { SuggestionRow } from './SuggestionRow';

// An edit suggested by an agent under Edits Suggested by Agents (docs/specs/030-knowledgebase/insights.md): its lines
// out and in, and a removal (Work Tracker 1680) as struck lines alone under "Removed from the Page".

afterEach(cleanup);

const suggestion = (extra: Partial<KnowledgeSuggestion> = {}): KnowledgeSuggestion => ({
  id: 'sg_1',
  tab: 'soup',
  title: 'Lentil Soup',
  agent: 'Claude',
  reason: 'The garnish line is out of date.',
  summary: 'The garnish line is out of date.',
  kind: 'remove',
  before: 'Garnish with parsley.',
  after: '',
  createdAt: 0,
  ...extra,
});

const DAY = 86_400_000;
const row = (s: KnowledgeSuggestion, onAccept = () => {}, now = 0) =>
  render(
    <SuggestionRow
      suggestion={s}
      now={now}
      canResolve
      accepting={false}
      dismissing={false}
      onAccept={onAccept}
      onOpenPage={() => {}}
      onDismiss={() => {}}
    />,
  );

describe('SuggestionRow', () => {
  it('shows a removal as the passage struck through, with nothing added', async () => {
    const onAccept = vi.fn();
    const { container } = row(suggestion(), onAccept);
    expect(screen.getByText('Removed from the Page')).toBeTruthy();
    const removed = container.querySelectorAll('del');
    expect(removed).toHaveLength(1);
    expect(removed[0]!.textContent).toContain('Garnish with parsley.');
    expect(removed[0]!.querySelector('.line-through')).not.toBeNull();
    expect(container.querySelectorAll('ins')).toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(onAccept).toHaveBeenCalledOnce();
  });

  it('shows a replacement as lines out and in, with no removal heading', () => {
    const { container } = row(suggestion({ kind: 'replace', after: 'Garnish with coriander.' }));
    expect(screen.queryByText('Removed from the Page')).toBeNull();
    expect(container.querySelectorAll('del')).toHaveLength(1);
    expect(container.querySelector('ins')?.textContent).toContain('Garnish with coriander.');
  });

  // Work Tracker 1703 Option 1: who suggested it beside the page, and how long it has waited on a chip, amber from a week.
  it('says who suggested it and how long it has waited, amber from a week', () => {
    row(suggestion(), undefined, DAY / 2);
    expect(screen.getByText('from Claude')).toBeTruthy();
    const chip = () => document.querySelector('[data-suggestion-wait]')!;
    expect(chip().textContent).toBe('Since today');
    expect(chip().className).not.toContain('amber');
    cleanup();
    row(suggestion(), undefined, 3 * DAY);
    expect(chip().textContent).toBe('Waiting 3 days');
    expect(chip().className).not.toContain('amber');
    cleanup();
    row(suggestion(), undefined, 9 * DAY);
    expect(chip().textContent).toBe('Waiting 9 days');
    expect(chip().className).toContain('text-amber-800');
  });
});
