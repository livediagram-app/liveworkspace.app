// @vitest-environment jsdom
// A Logos item's Logo and a Logos section's Logo Style in the Design panel (docs/specs/004-interface-design/
// site-editor.md "Right panel", Logo in a Logos section, and Logo Style).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { overriddenKeys, resolveProps, type SiteNode } from '@livesites/design/site';
import { blankSite, buildSection, groupItems } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { LogoItemControls, logoItemOf } from './LogoItemControls';
import { LogosLook, nearestLogoHeight } from './LogosLook';
import { NodeControls } from './NodeControls';

const live = { set: vi.fn(), end: vi.fn(), cancel: vi.fn() };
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
    live,
  };
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const section = buildSection('logos.row');
const first = groupItems(section.root)[0]!;
const picture = first.children!.find((c) => c.type === 'image')!;
const words = first.children!.find((c) => c.type === 'text')!;

describe('a logo item', () => {
  it('is found from its picture, its words or the item itself', () => {
    for (const id of [picture.id, words.id, first.id]) {
      const hit = logoItemOf(section.root, id);
      expect(hit?.picture.id).toBe(picture.id);
      expect(hit?.name?.id).toBe(words.id);
    }
    expect(logoItemOf(section.root, section.root.id)).toBeNull();
  });

  it('shows its mark with its name, and Remove leaves the name as words', () => {
    render(<LogoItemControls picture={editorFor(picture)} name={editorFor(words)} showName />);
    expect(screen.getByText('Built In')).toBeTruthy();
    expect(screen.getByText('Orbit')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Northfold');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(set).toHaveBeenCalledWith({ src: undefined, mark: undefined });
  });

  it('with no picture says it is shown as words and offers Choose', () => {
    const bare = { ...picture, props: { logo: true } };
    render(<LogoItemControls picture={editorFor(bare)} name={editorFor(words)} showName={false} />);
    expect(screen.getByText('Shown as Words')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    // Its words are selected: their Content holds the name, so Name is not here too.
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('has no Frame or Alt Text of its own', () => {
    render(<NodeControls editor={editorFor(picture)} />);
    expect(screen.queryByText('Frame')).toBeNull();
    expect(screen.queryByText('Alt Text')).toBeNull();
  });
});

describe('Logo Style', () => {
  it('picks Colours by their picture, Monochrome by default', () => {
    render(<LogosLook editor={editorFor(section.root)} />);
    expect(screen.getByRole('radio', { name: 'Monochrome' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Original Colours' }));
    expect(set).toHaveBeenCalledWith({ logoTone: 'original' });
  });

  it('sizes the logos on a slider, starting from the default', () => {
    render(<LogosLook editor={editorFor(section.root)} />);
    const slider = screen.getByRole<HTMLInputElement>('slider', { name: 'Logo Height' });
    fireEvent.change(slider, { target: { value: String(Number(slider.value) + 1) } });
    expect(set).toHaveBeenCalledWith({ logoHeight: 40 });
    expect(nearestLogoHeight(undefined)).toBe(36);
    expect(nearestLogoHeight(45)).toBe(48);
  });
});
