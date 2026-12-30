// @vitest-environment jsdom
// The Design panel's Motion (docs/specs/004-interface-design/site-editor.md "Right panel", Motion): the entrance as
// tiles named inside them, its timings once one is chosen, Stagger Children for a box, Hover where it means
// something, and Play replaying it on the canvas.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  overriddenKeys,
  resolveProps,
  type NodeProps,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { MotionControls } from './MotionControls';
import { playOnCanvas } from './motion-play';
import { resetPanelFoldsForTests, setPanelFolded } from '../panel-folds';

const set = vi.fn();

function editorFor(node: SiteNode): PropEditor {
  return {
    node,
    props: resolveProps(node, 'desktop'),
    bp: 'desktop',
    overridden: overriddenKeys(node, 'desktop'),
    set,
    reset: vi.fn(),
    site: blankSite('Shop'),
    live: { set: vi.fn(), end: vi.fn(), cancel: vi.fn() },
  };
}
const node = (type: SiteNode['type'], props: NodeProps = {}): SiteNode => ({
  id: `n-${type}`,
  type,
  props,
});

beforeEach(() => {
  vi.clearAllMocks();
  // Motion starts folded (panel-folds.ts FOLDED_AT_FIRST); these tests work in it open.
  resetPanelFoldsForTests();
  setPanelFolded('Motion', false);
});
afterEach(cleanup);

describe('Motion', () => {
  it('gives every Entrance name the same two-line box, centred, so a wrapped name keeps its tile one height', () => {
    render(<MotionControls editor={editorFor(node('text', { text: 'Hi' }))} />);
    const tiles = within(screen.getByRole('radiogroup', { name: 'Entrance' })).getAllByRole(
      'radio',
    );
    for (const t of tiles) {
      const box = t.querySelector('[data-tile-caption]')!;
      expect(box.className).toContain('h-6');
      expect(box.className).toContain('justify-center');
      expect(box.firstElementChild!.className).toContain('line-clamp-2');
      expect(box.firstElementChild!.className).toContain('text-center');
    }
  });

  it('offers the entrances as tiles named inside them, and nothing else until one is chosen', () => {
    render(<MotionControls editor={editorFor(node('text', { text: 'Hi' }))} />);
    const tiles = within(screen.getByRole('radiogroup', { name: 'Entrance' })).getAllByRole(
      'radio',
    );
    expect(tiles.map((t) => t.textContent)).toEqual([
      'None',
      'Fade',
      'Fade Up',
      'Fade Down',
      'Fade Left',
      'Fade Right',
      'Zoom In',
      'Zoom Out',
      'Blur In',
      'Slide Up',
      'Flip',
      'Rise',
    ]);
    expect(screen.queryByRole('slider', { name: 'Duration' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Play/ })).toBeNull();
    // A text node has no hover.
    expect(screen.queryByRole('radiogroup', { name: 'Hover' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Fade Up' }));
    expect(set).toHaveBeenCalledWith({ anim: { effect: 'fade-up' } });
  });

  it('sets the timings of a chosen entrance, the theme’s until moved', () => {
    render(<MotionControls editor={editorFor(node('image', { anim: { effect: 'zoom-in' } }))} />);
    // The theme's Motion is Calm: 0.7 s, read out as the theme's.
    const duration = screen.getByRole('slider', { name: 'Duration' });
    expect(duration.getAttribute('aria-valuetext')).toBe('0.7 s');
    expect(
      document.querySelector('[data-field="Duration"] [data-field-readout]')?.textContent,
    ).toBe('0.7 sTheme');
    fireEvent.change(duration, { target: { value: '0' } });
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'zoom-in', duration: 200 } });
    fireEvent.change(screen.getByRole('slider', { name: 'Delay' }), { target: { value: '3' } });
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'zoom-in', delay: 300 } });
    fireEvent.click(screen.getByRole('radio', { name: 'Bouncy' }));
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'zoom-in', easing: 'bouncy' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Every Time' }));
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'zoom-in', repeat: true } });
    // A picture may have a hover; a picture never staggers.
    fireEvent.click(screen.getByRole('radio', { name: 'Lift' }));
    expect(set).toHaveBeenLastCalledWith({ hover: 'lift' });
    expect(screen.queryByText('Stagger Children')).toBeNull();
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Entrance' })).getByRole('radio', {
        name: 'None',
      }),
    );
    expect(set).toHaveBeenLastCalledWith({ anim: undefined });
  });

  it('staggers a group’s children with a step', () => {
    const { rerender } = render(
      <MotionControls editor={editorFor(node('stack', { anim: { effect: 'fade-up' } }))} />,
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Stagger Children' }));
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'fade-up', stagger: 80 } });
    rerender(
      <MotionControls
        editor={editorFor(node('stack', { anim: { effect: 'fade-up', stagger: 80 } }))}
      />,
    );
    const step = screen.getByRole('slider', { name: 'Step' });
    expect(step.getAttribute('aria-valuetext')).toBe('80 ms');
    fireEvent.change(step, { target: { value: '6' } });
    expect(set).toHaveBeenLastCalledWith({ anim: { effect: 'fade-up', stagger: 300 } });
  });
});

describe('Play', () => {
  /** A frame drawing the node, as the canvas does: a shadow root on a `[data-site-frame]` host. */
  function frameWith(nodeId: string) {
    const host = document.createElement('div');
    host.setAttribute('data-site-frame', 'desktop');
    document.body.append(host);
    const el = document.createElement('section');
    el.setAttribute('data-node', nodeId);
    host.attachShadow({ mode: 'open' }).append(el);
    return { host, el };
  }

  it('replays the node in every frame drawing it', () => {
    const { host, el } = frameWith('n-section');
    render(<MotionControls editor={editorFor(node('section', { anim: { effect: 'fade' } }))} />);
    fireEvent.click(screen.getByRole('button', { name: /Play/ }));
    expect(el.classList.contains('ls-a-in')).toBe(true);
    expect(playOnCanvas('nowhere')).toBe(0);
    host.remove();
  });

  it('plays a change once the canvas has drawn it', () => {
    vi.useFakeTimers();
    const { host, el } = frameWith('n-text');
    render(<MotionControls editor={editorFor(node('text', { text: 'Hi' }))} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Flip' }));
    expect(el.classList.contains('ls-a-in')).toBe(false);
    act(() => {
      vi.advanceTimersByTime(100);
      vi.runAllTimers();
    });
    expect(el.classList.contains('ls-a-in')).toBe(true);
    vi.useRealTimers();
    host.remove();
  });
});

describe('Theme Reveal', () => {
  it('is a switch that says what it is, and turns the theme reveal on and off', () => {
    render(<MotionControls editor={editorFor(node('text', { text: 'Hi' }))} />);
    const sw = screen.getByRole('switch', { name: 'Theme Reveal' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(
      screen.getByText("Rises in with the theme's Motion, so the whole site moves alike."),
    ).toBeTruthy();
    fireEvent.click(sw);
    expect(set).toHaveBeenCalledWith({ reveal: 'theme', anim: undefined });
  });

  it('replaces an entrance, and says so before it does', () => {
    render(<MotionControls editor={editorFor(node('text', { anim: { effect: 'fade' } }))} />);
    expect(screen.getByText(/Turning it on replaces the Entrance\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Theme Reveal' }));
    expect(set).toHaveBeenCalledWith({ reveal: 'theme', anim: undefined });
  });

  it('is turned off by choosing an entrance, which it says while on; Play replays it', () => {
    render(<MotionControls editor={editorFor(node('text', { reveal: 'theme' }))} />);
    expect(screen.getByRole('switch', { name: 'Theme Reveal' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByText(/Choosing an Entrance turns it off\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Play/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Fade Up' }));
    expect(set).toHaveBeenCalledWith({ anim: { effect: 'fade-up' }, reveal: undefined });
    fireEvent.click(screen.getByRole('switch', { name: 'Theme Reveal' }));
    expect(set).toHaveBeenCalledWith({ reveal: undefined });
  });

  it("says it stays still while the theme's Motion is None", () => {
    const editor = editorFor(node('text', { text: 'Hi' }));
    editor.site = { ...editor.site, theme: { ...editor.site.theme, motion: 'none' } };
    render(<MotionControls editor={editor} />);
    expect(
      screen.getByText(/Still while the theme's Motion is None\. Choose one in Style\./),
    ).toBeTruthy();
  });
});
