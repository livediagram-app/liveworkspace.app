// One rhythm in every dashboard card (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work
// Tracker 1868): the heading 16px from the top as from the side, and a heading link whose touch press area never
// makes the heading row taller (on a phone it pushed every heading 8px further down).

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DashPanel } from '../home/DashPanel';
import { DashCard } from './DashCard';
import { CardAction } from './DashLink';

afterEach(cleanup);

describe('a dashboard card’s top (Work Tracker 1868)', () => {
  it('sets the heading row 12px down, so its 20px heading in the 28px row sits 16px from the top', () => {
    render(
      <DashCard
        id="waiting"
        title="Waiting on Me"
        link={<CardAction label="Inbox" onClick={() => {}} />}
      >
        <p>Body</p>
      </DashCard>,
    );
    const card = screen.getByRole('region', { name: 'Waiting on Me' });
    expect(card.className).toContain('pt-3');
    expect(card.className).toContain('@5xl:pt-3.5');
    expect(card.className).toContain('@5xl:px-[18px]');
    expect(card.className).toContain('p-4');
    const row = screen.getByRole('heading', { name: 'Waiting on Me' }).parentElement!;
    expect(row.className).toContain('min-h-7');
    expect(row.className).toContain('mb-3');
  });

  it('keeps the heading link a 28px pill on a touch screen, its 44px press area reaching past it', () => {
    render(
      <DashCard
        id="this-livediagram"
        title="This Canvas"
        link={<CardAction label="Share" onClick={() => {}} />}
      >
        <p>Body</p>
      </DashCard>,
    );
    const link = screen.getByRole('button', { name: 'Share' });
    expect(link.className).toContain('h-7');
    expect(link.className).toContain('touch-target');
    expect(link.className).toContain('relative');
    expect(link.className).not.toContain('pointer-coarse:h-11');
  });

  it('sets a Home panel’s heading 16px from the top, as from the side', () => {
    render(
      <DashPanel id="live-now" title="Live Now">
        <p>Body</p>
      </DashPanel>,
    );
    const row = screen.getByRole('heading', { name: 'Live Now' }).parentElement!;
    expect(row.className).toContain('pt-4');
    expect(row.className).toContain('px-4');
  });
});

describe('a Home panel’s heading', () => {
  it('is the same wherever Home’s dashboard is drawn, the editors’ panel too', () => {
    render(
      <DashPanel id="live-now" title="Live Now" count="3 new">
        <p>Body</p>
      </DashPanel>,
    );
    const heading = screen.getByRole('heading', { name: /Live Now/ });
    expect(heading.className).toContain('font-extrabold');
    expect(screen.getByText('3 new').parentElement!.className).toContain('rounded-full');
  });
});
