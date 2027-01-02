// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrowLineControls, ArrowPointerControls } from './arrow-controls';

// docs/specs/008-canvas/canvas-and-palette.md: the Line and Pointer choices are icons alone, so each carries a name, in
// a group with a name of its own (Work Tracker 2180).
afterEach(cleanup);

const line = (over: Partial<Parameters<typeof ArrowLineControls>[0]> = {}) => {
  const props: Parameters<typeof ArrowLineControls>[0] = {
    thickness: 'medium',
    style: 'curved',
    strokeStyle: 'dashed',
    routeBehind: false,
    exactStart: true,
    onSetThickness: vi.fn(),
    onSetStyle: vi.fn(),
    onSetStrokeStyle: vi.fn(),
    onSetRouteBehind: vi.fn(),
    onSetExactStart: vi.fn(),
    ...over,
  };
  render(<ArrowLineControls {...props} />);
  return props;
};
const pointer = (over: Partial<Parameters<typeof ArrowPointerControls>[0]> = {}) => {
  const props: Parameters<typeof ArrowPointerControls>[0] = {
    ends: 'to',
    headSize: 'medium',
    headShape: 'diamond',
    onSetEnds: vi.fn(),
    onSetHeadSize: vi.fn(),
    onSetHeadShape: vi.fn(),
    ...over,
  };
  render(<ArrowPointerControls {...props} />);
  return props;
};
const group = (name: string) => within(screen.getByRole('group', { name }));
const names = (name: string) =>
  group(name)
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label'));
const chosen = (name: string) =>
  group(name)
    .getAllByRole('button', { pressed: true })
    .map((b) => b.getAttribute('aria-label'));

describe('ArrowLineControls', () => {
  it('names every choice within its group and says which is chosen', () => {
    line();
    expect(names('Thickness')).toEqual(['Thin', 'Medium', 'Thick', 'Extra thick']);
    expect(names('Line Style')).toEqual(['Straight', 'Curved', 'Angled']);
    expect(names('Line Pattern')).toEqual([
      'Solid',
      'Dashed',
      'Dotted',
      'Dash-dot',
      'Long dash',
      'Dash-dot-dot',
    ]);
    expect(chosen('Thickness')).toEqual(['Medium']);
    expect(chosen('Line Style')).toEqual(['Curved']);
    expect(chosen('Line Pattern')).toEqual(['Dashed']);
  });

  it('sets what its name says', () => {
    const props = line();
    fireEvent.click(group('Thickness').getByRole('button', { name: 'Thick' }));
    fireEvent.click(group('Line Style').getByRole('button', { name: 'Angled' }));
    fireEvent.click(group('Line Pattern').getByRole('button', { name: 'Long dash' }));
    fireEvent.click(screen.getByRole('button', { name: /^Pass Behind Boxes/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Start at Exact Anchor/ }));
    expect(props.onSetThickness).toHaveBeenCalledWith('thick');
    expect(props.onSetStyle).toHaveBeenCalledWith('angled');
    expect(props.onSetStrokeStyle).toHaveBeenCalledWith('long-dash');
    expect(props.onSetRouteBehind).toHaveBeenCalledWith(true);
    expect(props.onSetExactStart).toHaveBeenCalledWith(false);
  });

  it('leaves out the rows with no value', () => {
    line({ thickness: null, style: null, strokeStyle: null, routeBehind: null, exactStart: null });
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws the pattern alone, or under the line style alone', () => {
    line({ thickness: null, style: null });
    expect(screen.getAllByRole('group')).toHaveLength(1);
    cleanup();
    line({ thickness: null });
    expect(screen.getAllByRole('group')).toHaveLength(2);
  });
});

describe('ArrowPointerControls', () => {
  it('names every choice within its group and says which is chosen', () => {
    pointer();
    expect(names('Pointer Ends')).toEqual(['Start only', 'End only', 'Both ends', 'No pointers']);
    expect(names('Arrowhead Size')).toEqual(['Small', 'Medium', 'Large', 'Extra large']);
    expect(names('Arrowhead Shape')).toHaveLength(12);
    expect(names('Arrowhead Shape')).not.toContain(null);
    expect(chosen('Pointer Ends')).toEqual(['End only']);
    expect(chosen('Arrowhead Size')).toEqual(['Medium']);
    expect(chosen('Arrowhead Shape')).toEqual(['Filled diamond']);
  });

  it('sets what its name says', () => {
    const props = pointer();
    fireEvent.click(group('Pointer Ends').getByRole('button', { name: 'Both ends' }));
    fireEvent.click(group('Arrowhead Size').getByRole('button', { name: 'Large' }));
    fireEvent.click(group('Arrowhead Shape').getByRole('button', { name: 'Hollow dot' }));
    expect(props.onSetEnds).toHaveBeenCalledWith('both');
    expect(props.onSetHeadSize).toHaveBeenCalledWith('large');
    expect(props.onSetHeadShape).toHaveBeenCalledWith('circle-hollow');
  });

  it('offers no head choices with no pointer', () => {
    pointer({ ends: 'none' });
    expect(screen.getAllByRole('group')).toHaveLength(1);
  });

  it('says the description once, in the hover card, and carries it for a screen reader', async () => {
    pointer();
    const both = group('Pointer Ends').getByRole('button', { name: 'Both ends' });
    const described = document.getElementById(both.getAttribute('aria-describedby')!);
    expect(described!.textContent).toBe('Arrowheads on both ends (a two-way connector).');
    fireEvent.pointerEnter(both.parentElement!, { pointerType: 'mouse' });
    expect((await screen.findByRole('tooltip')).textContent).toBe(described!.textContent);
    expect(document.querySelectorAll('[data-hint]')).toHaveLength(1);
    expect(document.querySelector('[data-hint]')!.getAttribute('data-hint')).toBe('hover-card');
  });
});
