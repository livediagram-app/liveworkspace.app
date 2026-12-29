// @vitest-environment jsdom
// A section's or group's Background in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel",
// Background): None, Picture or Video on Desktop's base, then Overlay, Strength, Fit and Position at the breakpoint
// shown.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  overriddenKeys,
  resolveProps,
  type Breakpoint,
  type NodeProps,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { asBackgroundPicture, BackgroundControls, nearestStrength } from './BackgroundControls';
import { NodeControls } from './NodeControls';

const live = { set: vi.fn(), end: vi.fn(), cancel: vi.fn() };
const set = vi.fn();
const baseSet = vi.fn();

function editorFor(node: SiteNode, bp: Breakpoint = 'desktop', onSet = set): PropEditor {
  return {
    node,
    props: resolveProps(node, bp),
    bp,
    overridden: overriddenKeys(node, bp),
    set: onSet,
    reset: vi.fn(),
    site: blankSite('Shop'),
    live,
  };
}
const sectionNode = (props: NodeProps = {}, overrides?: SiteNode['overrides']): SiteNode => ({
  id: 'r1',
  type: 'section',
  props,
  ...(overrides ? { overrides } : {}),
  children: [],
});
const draw = (n: SiteNode, bp: Breakpoint = 'desktop') =>
  render(<BackgroundControls editor={editorFor(n, bp)} base={editorFor(n, 'desktop', baseSet)} />);

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('Background', () => {
  it('is offered for a section and a group, never a leaf', () => {
    const { unmount } = render(<NodeControls editor={editorFor(sectionNode())} />);
    expect(screen.getByRole('radiogroup', { name: 'Background' })).toBeTruthy();
    unmount();
    render(<NodeControls editor={editorFor({ id: 't', type: 'text', props: { text: 'Hi' } })} />);
    expect(screen.queryByRole('radiogroup', { name: 'Background' })).toBeNull();
  });

  it('offers Colour, the fills, Picture and Video, and starts a first Picture or Video with a Text overlay', () => {
    draw(sectionNode());
    expect(screen.queryByText('Overlay')).toBeNull();
    expect(screen.getByRole('button', { name: 'Background Colour: Auto' })).toBeTruthy();
    const radios = within(screen.getByRole('radiogroup', { name: 'Background' })).getAllByRole(
      'radio',
    );
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Colour',
      'Gradient',
      'Pattern',
      'Design',
      'Picture',
      'Video',
    ]);
    fireEvent.click(radios[4]!);
    expect(baseSet).toHaveBeenLastCalledWith({
      bgMedia: 'picture',
      bgOverlay: { token: 'text' },
      bgOverlayOpacity: 65,
    });
    fireEvent.click(radios[5]!);
    expect(baseSet).toHaveBeenLastCalledWith(expect.objectContaining({ bgMedia: 'video' }));
  });

  it('starts each fill in the theme colours from the colour there was, at the breakpoint shown', () => {
    draw(sectionNode({ background: { token: 'accent' } }));
    const radios = within(screen.getByRole('radiogroup', { name: 'Background' })).getAllByRole(
      'radio',
    );
    fireEvent.click(radios[1]!);
    expect(set).toHaveBeenLastCalledWith({
      background: {
        kind: 'gradient',
        from: { token: 'accent' },
        to: { token: 'background' },
        angle: 160,
      },
    });
    fireEvent.click(radios[2]!);
    expect(set).toHaveBeenLastCalledWith({
      background: { kind: 'pattern', pattern: 'dots', ground: { token: 'accent' } },
    });
    fireEvent.click(radios[3]!);
    expect(set).toHaveBeenLastCalledWith({ background: { kind: 'design', design: 'soft-mesh' } });
  });

  it("sets a gradient's angle and motion, a pattern's kind and a design's", () => {
    const { unmount } = draw(
      sectionNode({
        background: { kind: 'gradient', from: { token: 'surface' }, to: { token: 'background' } },
      }),
    );
    fireEvent.change(screen.getByRole('slider', { name: 'Gradient Angle' }), {
      target: { value: '2' },
    });
    expect(set).toHaveBeenLastCalledWith({
      background: {
        kind: 'gradient',
        from: { token: 'surface' },
        to: { token: 'background' },
        angle: 90,
      },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Moves Slowly' }));
    expect(set).toHaveBeenLastCalledWith({ background: expect.objectContaining({ moving: true }) });
    unmount();
    const second = draw(sectionNode({ background: { kind: 'pattern', pattern: 'dots' } }));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Pattern' })).getByRole('radio', {
        name: 'Grid',
      }),
    );
    expect(set).toHaveBeenLastCalledWith({ background: { kind: 'pattern', pattern: 'grid' } });
    second.unmount();
    draw(sectionNode({ background: { kind: 'design', design: 'soft-mesh' } }));
    // The tile names the design in use; it opens the gallery on its family.
    fireEvent.click(screen.getByRole('button', { name: 'Design: Soft Mesh' }));
    const gallery = () => screen.getByRole('radiogroup', { name: 'Design' });
    expect(
      within(gallery()).getByRole('radio', { name: 'Soft Mesh' }).getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.click(within(gallery()).getByRole('radio', { name: 'Aurora' }));
    expect(set).toHaveBeenLastCalledWith({ background: { kind: 'design', design: 'aurora' } });
  });

  it('finds a design by its family, then sets its style, strength and motion', () => {
    const { unmount } = draw(sectionNode({ background: { kind: 'design', design: 'soft-mesh' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Design: Soft Mesh' }));
    const families = within(screen.getByRole('tablist', { name: 'Design Family' }))
      .getAllByRole('tab')
      .map((t) => t.textContent);
    // Every family that holds a design a section is offered; page Frames are not.
    expect(families).toEqual([
      'Gradients',
      'Geometric',
      'Organic',
      'Texture',
      'Light',
      'Bold',
      'Tech',
    ]);
    fireEvent.click(screen.getByRole('tab', { name: 'Organic' }));
    const organic = within(screen.getByRole('radiogroup', { name: 'Design' })).getAllByRole(
      'radio',
    );
    expect(organic.map((r) => r.textContent)).toContain('Waves');
    // Each design is shown by its picture.
    expect(organic[0]!.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/);
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Design' })).getByRole('radio', {
        name: 'Waves',
      }),
    );
    expect(set).toHaveBeenLastCalledWith({ background: { kind: 'design', design: 'waves' } });
    unmount();
    draw(sectionNode({ background: { kind: 'design', design: 'waves' } }));
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Design Style' })).getByRole('radio', {
        name: 'Top',
      }),
    );
    expect(set).toHaveBeenLastCalledWith({
      background: { kind: 'design', design: 'waves', variant: 'top' },
    });
    fireEvent.change(screen.getByRole('slider', { name: 'Design Strength' }), {
      target: { value: '4' },
    });
    expect(set).toHaveBeenLastCalledWith({
      background: { kind: 'design', design: 'waves', intensity: 1 },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Moves Slowly' }));
    expect(set).toHaveBeenLastCalledWith({
      background: { kind: 'design', design: 'waves', moving: true },
    });
  });

  it('offers no style or motion a design has not', () => {
    draw(sectionNode({ background: { kind: 'design', design: 'isometric' } }));
    expect(screen.queryByRole('radiogroup', { name: 'Design Style' })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Moves Slowly' })).toBeNull();
    expect(screen.getByRole('slider', { name: 'Design Strength' })).toBeTruthy();
  });

  it('turns a picture off when a fill is chosen, keeping it for later', () => {
    draw(
      sectionNode({
        bgMedia: 'picture',
        bgSrc: 'https://a.example/p.jpg',
        background: { token: 'surface' },
      }),
    );
    const radios = within(screen.getByRole('radiogroup', { name: 'Background' })).getAllByRole(
      'radio',
    );
    fireEvent.click(radios[0]!);
    expect(baseSet).toHaveBeenLastCalledWith({ bgMedia: undefined });
    expect(set).not.toHaveBeenCalled();
  });

  it('keeps the overlay a person chose', () => {
    draw(
      sectionNode({
        bgMedia: 'picture',
        bgSrc: 'https://a.example/p.jpg',
        bgOverlay: { token: 'accent' },
      }),
    );
    const radios = within(screen.getByRole('radiogroup', { name: 'Background' })).getAllByRole(
      'radio',
    );
    fireEvent.click(radios[5]!);
    expect(baseSet).toHaveBeenLastCalledWith({ bgMedia: 'video' });
  });

  it('takes a video link for a video, on the base, with its poster', () => {
    draw(sectionNode({ bgMedia: 'video' }));
    expect(screen.getByText('Poster')).toBeTruthy();
    const link = screen.getByRole('textbox', { name: 'Video Link' });
    fireEvent.change(link, { target: { value: 'https://a.example/loop.mp4' } });
    expect(live.set).toHaveBeenCalledWith(
      'bgVideo',
      { bgVideo: 'https://a.example/loop.mp4' },
      true,
    );
    expect(
      screen.getByText(/Phones and anyone who asks for less motion see the poster/),
    ).toBeTruthy();
  });

  it('sets the overlay strength, fit and position at the breakpoint shown', () => {
    draw(
      sectionNode(
        { bgMedia: 'picture', bgOverlay: { token: 'text' }, bgOverlayOpacity: 65 },
        { phone: { bgFocus: 'top' } },
      ),
      'phone',
    );
    expect(screen.getByRole('button', { name: 'Overlay: Text' })).toBeTruthy();
    const slider = screen.getByRole('slider', { name: 'Overlay Strength' });
    fireEvent.change(slider, { target: { value: '2' } });
    expect(set).toHaveBeenLastCalledWith({ bgOverlayOpacity: 35 });
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Background Fit' })).getByRole('radio', {
        name: 'Fit',
      }),
    );
    expect(set).toHaveBeenLastCalledWith({ bgFit: 'contain' });
    const places = within(
      screen.getByRole('radiogroup', { name: 'Background Position' }),
    ).getAllByRole('radio');
    expect(places).toHaveLength(9);
    expect(
      places.find((r) => r.getAttribute('aria-checked') === 'true')?.getAttribute('aria-label'),
    ).toBe('Top');
    fireEvent.click(places[8]!);
    expect(set).toHaveBeenLastCalledWith({ bgFocus: 'bottom-right' });
    // Its own setting at Phone shows its dot.
    expect(screen.getAllByRole('img', { name: 'Own setting here' }).length).toBeGreaterThan(0);
    expect(baseSet).not.toHaveBeenCalled();
  });

  it('hides Strength with no overlay, and names no overlay None', () => {
    draw(sectionNode({ bgMedia: 'picture' }));
    expect(screen.getByRole('button', { name: 'Overlay: None' })).toBeTruthy();
    expect(screen.queryByRole('slider', { name: 'Overlay Strength' })).toBeNull();
  });

  it("sets the background's picture through the image's own card, dropping the old description", () => {
    const view = asBackgroundPicture(
      editorFor(sectionNode({ bgMedia: 'picture', bgArt: 'sun', alt: 'Old' }), 'desktop', baseSet),
    );
    expect(view.props.art).toBe('sun');
    view.set({ src: '/api/images/x?d=s' });
    expect(baseSet).toHaveBeenLastCalledWith({ bgSrc: '/api/images/x?d=s', alt: undefined });
    view.set({ src: undefined, art: 'waves' });
    expect(baseSet).toHaveBeenLastCalledWith({ bgSrc: undefined, alt: undefined, bgArt: 'waves' });
    view.live.set('src', { src: 'https://a.example/p.jpg' }, true);
    expect(live.set).toHaveBeenLastCalledWith(
      'bgSrc',
      { bgSrc: 'https://a.example/p.jpg', alt: undefined },
      true,
    );
  });

  it('reads a stored strength between the steps as the nearest', () => {
    expect(nearestStrength(60)).toBe(65);
    expect(nearestStrength(42)).toBe(35);
    expect(nearestStrength(90)).toBe(80);
  });
});
