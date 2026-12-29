// @vitest-environment jsdom
// A header's Logo in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel", Logo).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  overriddenKeys,
  resolveProps,
  type NodeProps,
  type SiteNode,
} from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { NodeControls } from './NodeControls';
import { headerBrand } from './LogoControls';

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
const brand = (props: NodeProps = {}): SiteNode => ({
  id: 'n-brand',
  type: 'link',
  name: 'Brand',
  props: { text: 'Shop', variant: 'ghost', ...props },
});

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('header logo', () => {
  it('finds the brand of every header, and none in another kind of section', () => {
    const header = { ...buildSection('header.pill'), pageId: '@header' };
    expect(headerBrand(header, header.root)?.name).toBe('Brand');
    const footer = { ...buildSection('footer.simple'), pageId: '@footer' };
    expect(headerBrand(footer, footer.root)).toBeNull();
  });

  it('offers Choose a Logo with none, and no built-in picture', () => {
    const b = brand();
    render(<NodeControls editor={editorFor(b)} logo={editorFor(b)} />);
    expect(screen.getByText('No Logo')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose a Logo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose' })).toBeTruthy();
    expect(screen.queryByText('Built In')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('replaces and removes a logo, leaving the name', () => {
    const b = brand({ src: 'https://example.com/logo.png' });
    render(<NodeControls editor={editorFor(b)} logo={editorFor(b)} />);
    expect(screen.getByRole('button', { name: 'Replace Logo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(set).toHaveBeenCalledWith({ src: undefined });
  });

  it('shows no Logo for a link that is not a header brand', () => {
    render(<NodeControls editor={editorFor(brand())} />);
    expect(screen.queryByText('No Logo')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Choose a Logo' })).toBeNull();
  });
});
