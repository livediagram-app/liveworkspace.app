// @vitest-environment jsdom
// Opacity in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel", Visibility and
// Background): a slider from 0% to 100% in steps of 10 for every node, and Picture Opacity for a background picture,
// set at the breakpoint shown with Reset to Desktop.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  overriddenKeys,
  resolveProps,
  type Breakpoint,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { NodeControls } from './NodeControls';
import { nearestOpacity } from './OpacityField';

const set = vi.fn();
const reset = vi.fn();
const live = { set: vi.fn(), end: vi.fn(), cancel: vi.fn() };

function editorFor(node: SiteNode, bp: Breakpoint = 'desktop'): PropEditor {
  return {
    node,
    props: resolveProps(node, bp),
    bp,
    overridden: overriddenKeys(node, bp),
    set,
    reset,
    site: blankSite('Shop'),
    live,
  };
}

const slider = (name: string) => screen.getByRole<HTMLInputElement>('slider', { name });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Opacity', () => {
  it('is offered for every kind of node, a section’s included, read out as its step', () => {
    for (const type of [
      'section',
      'stack',
      'text',
      'button',
      'link',
      'image',
      'icon',
      'divider',
    ] as const) {
      const { unmount } = render(
        <NodeControls
          editor={editorFor({ id: 'n', type, props: { opacity: 70 }, children: [] })}
        />,
      );
      expect(slider('Opacity').getAttribute('aria-valuetext')).toBe('70%');
      unmount();
    }
  });

  it('starts at full and writes a step, full again as none at Desktop', () => {
    render(<NodeControls editor={editorFor({ id: 'i', type: 'image', props: {} })} />);
    expect(slider('Opacity').getAttribute('aria-valuetext')).toBe('100%');
    fireEvent.change(slider('Opacity'), { target: { value: '5' } });
    expect(set).toHaveBeenLastCalledWith({ opacity: 50 });
    cleanup();
    render(<NodeControls editor={editorFor({ id: 'i', type: 'image', props: { opacity: 50 } })} />);
    fireEvent.change(slider('Opacity'), { target: { value: '10' } });
    expect(set).toHaveBeenLastCalledWith({ opacity: undefined });
  });

  it('is its own at Tablet, with Reset to Desktop', () => {
    const node: SiteNode = {
      id: 'b',
      type: 'button',
      props: { text: 'Go', opacity: 70 },
      overrides: { tablet: { opacity: 40 } },
    };
    render(<NodeControls editor={editorFor(node, 'tablet')} />);
    expect(slider('Opacity').getAttribute('aria-valuetext')).toBe('40%');
    fireEvent.change(slider('Opacity'), { target: { value: '10' } });
    expect(set).toHaveBeenLastCalledWith({ opacity: 100 });
    const field = screen.getByRole('slider', { name: 'Opacity' }).closest('[data-field]')!;
    fireEvent.click(field.querySelector('button[aria-label="Reset to Desktop"]')!);
    expect(reset).toHaveBeenCalledWith('opacity');
  });

  it('reads an agent’s value as the nearest step', () => {
    expect(nearestOpacity(undefined)).toBe(100);
    expect(nearestOpacity(33)).toBe(30);
    expect(nearestOpacity(96)).toBe(100);
    expect(nearestOpacity(0)).toBe(0);
  });
});

describe('Picture Opacity', () => {
  it('is a background picture’s, apart from the section’s own', () => {
    const node: SiteNode = {
      id: 'r1',
      type: 'section',
      props: { bgMedia: 'picture', bgOpacity: 30 },
      children: [],
    };
    render(<NodeControls editor={editorFor(node)} />);
    expect(slider('Picture Opacity').getAttribute('aria-valuetext')).toBe('30%');
    expect(slider('Opacity').getAttribute('aria-valuetext')).toBe('100%');
    fireEvent.change(slider('Picture Opacity'), { target: { value: '6' } });
    expect(set).toHaveBeenLastCalledWith({ bgOpacity: 60 });
  });

  it('is not offered without a picture or video', () => {
    render(
      <NodeControls editor={editorFor({ id: 'r1', type: 'section', props: {}, children: [] })} />,
    );
    expect(screen.queryByRole('slider', { name: 'Picture Opacity' })).toBeNull();
  });
});
