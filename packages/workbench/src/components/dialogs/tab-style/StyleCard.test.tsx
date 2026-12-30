// @vitest-environment jsdom
// The Style home's parts (liveworkspace/docs/specs/011-workbench/tab-style.md "The Style home's parts"): a card names
// its part and value, draws its picture and opens on a press, shown but not offered when disabled; the Quick Picks
// heading holds the product's controls left of Shuffle.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StyleCard, StyleShuffleHeading } from './StyleCard';

afterEach(cleanup);

describe('StyleCard', () => {
  it('names its part and value, draws its picture in a quiet well, and opens on a press', () => {
    const onClick = vi.fn();
    render(<StyleCard label="Type" value="Inter" thumb={<span>Aa</span>} onClick={onClick} />);
    const card = screen.getByRole('button', { name: 'Type: Inter' });
    expect(card.textContent).toContain('Aa');
    expect(card.firstElementChild!.className).toContain('bg-slate-50');
    fireEvent.click(card);
    expect(onClick).toHaveBeenCalled();
  });

  it('takes its picture’s own fill, and is shown but not offered when disabled', () => {
    const onClick = vi.fn();
    render(
      <StyleCard
        label="Background"
        value="Paper"
        thumb={null}
        thumbClassName="bg-white"
        thumbStyle={{ background: 'red' }}
        disabled
        onClick={onClick}
        className="extra"
      />,
    );
    const card = screen.getByRole('button', { name: 'Background: Paper' });
    expect((card.firstElementChild as HTMLElement).style.background).toBe('red');
    expect(card.className).toContain('extra');
    fireEvent.click(card);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('StyleShuffleHeading', () => {
  it('holds its title, the controls and Shuffle', () => {
    const onShuffle = vi.fn();
    render(
      <StyleShuffleHeading
        title="Quick Picks"
        controls={<button type="button">Keep</button>}
        onShuffle={onShuffle}
        controlsData={{ 'data-controls': '' }}
        shuffleData={{ 'data-shuffle': '' }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Quick Picks' })).toBeTruthy();
    expect(document.querySelector('[data-controls]')!.textContent).toContain('Keep');
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect(onShuffle).toHaveBeenCalled();
    expect(document.querySelector('[data-shuffle]')).not.toBeNull();
  });
});
