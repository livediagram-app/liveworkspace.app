// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Item } from '@liveplanner/items';
import { PlanCardFace } from './PlanCardFace';
import { planPalette } from './plan-palette';

// docs/specs/026-plan/plan-board.md "Detailed": two lines of the description, as plain words with its Markdown
// marks dropped (Work Tracker 1618).
afterEach(cleanup);

const PERSON = { id: 'p', name: 'Sam Reed', color: '#2563eb' };
const withDescription = (description: string): Item => ({
  id: 'item-1',
  type: 'task',
  key: 7,
  rank: 'i',
  fields: { title: 'Ship the release', description },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});

const face = (description: string) =>
  render(
    <PlanCardFace
      item={withDescription(description)}
      palette={planPalette('light', {})}
      fields={['description']}
      size="detailed"
    />,
  );

describe('card face description', () => {
  it('drops bold, links, lists and code marks, clamped to two lines', () => {
    face(
      'A **bold** card, see [the spec](https://example.com).\n\n- first\n- second\n\nRun `pnpm test`.',
    );
    const line = screen.getByText(/A bold card/);
    expect(line.textContent).toBe('A bold card, see the spec. first second Run pnpm test.');
    expect(line.className).toContain('line-clamp-2');
  });

  it('shows nothing when the description is only marks', () => {
    const { container } = face('** __ `');
    expect(container.querySelector('p')).toBeNull();
  });

  it('shows nothing for a blank description', () => {
    const { container } = face('   ');
    expect(container.querySelector('p')).toBeNull();
  });
});
