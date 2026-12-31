// @vitest-environment jsdom
// A Work project's Link in the Design panel (docs/specs/004-interface-design/site-editor.md "Right panel", Link): the
// one link field, for the project and its parts, never beside a button's own, and an unsafe address said so.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nodePath, resolveProps, type SiteNode } from '@livesites/design/site';
import { SLOTS, blankSite, buildSection, groupItems } from '@livesites/templates/site';
import type { PropEditor } from '../SiteDesignPanel';
import { ItemLinkControls, linkedItemOf } from './ItemLinkControls';

afterEach(cleanup);

const site = blankSite('Shop');
const section = { ...buildSection('work.cases'), pageId: site.pages[0]!.id };
const item = groupItems(section.root)[1]!;
const part = (name: string) => {
  const find = (n: SiteNode): SiteNode | undefined =>
    n.name === name ? n : (n.children ?? []).map(find).find(Boolean);
  return find(item)!;
};

const editor = (set: PropEditor['set'], node = item): PropEditor => ({
  node,
  props: resolveProps(node, 'desktop'),
  bp: 'desktop',
  overridden: new Set(),
  set,
  reset: vi.fn(),
  site,
  live: { set: vi.fn(), end: vi.fn(), cancel: vi.fn() },
});

describe('which project a selection links', () => {
  it('is the project itself, its picture or any of its words', () => {
    for (const node of [item, part(SLOTS.itemImage), part(SLOTS.itemTitle), part(SLOTS.itemText)])
      expect(linkedItemOf(section, section.root, node)?.id).toBe(item.id);
    expect(nodePath(section.root, item.id).at(-2)!.name).toBe(SLOTS.items);
  });

  it('is none for the section, its heading, a button of its own or another kind', () => {
    expect(linkedItemOf(section, section.root, section.root)).toBeNull();
    const button: SiteNode = { id: 'own', type: 'button', props: { text: 'Buy' } };
    const root = {
      ...section.root,
      children: [{ ...item, children: [...item.children!, button] }],
    };
    expect(linkedItemOf(section, root, button)).toBeNull();
    const features = buildSection('features.cards');
    const feature = groupItems(features.root)[0]!;
    expect(linkedItemOf(features, features.root, feature)).toBeNull();
  });
});

describe('Link', () => {
  it('points the project at a page or an address', () => {
    const set = vi.fn();
    render(<ItemLinkControls editor={editor(set)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Page' }));
    expect(set).toHaveBeenCalledWith({ link: { kind: 'page', pageId: site.pages[0]!.id } });
    fireEvent.click(screen.getByRole('radio', { name: 'Website' }));
    expect(set).toHaveBeenLastCalledWith({ link: { kind: 'url', url: '' } });
  });

  it('says when an address can’t be a link', () => {
    const linked = { ...item, props: { ...item.props, link: { kind: 'url', url: '' } as const } };
    render(<ItemLinkControls editor={editor(vi.fn(), linked)} />);
    const field = screen.getByRole('textbox', { name: 'Web Address' });
    fireEvent.change(field, { target: { value: 'javascript:alert(1)' } });
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/can’t be a link/)).toBeTruthy();
    fireEvent.change(field, { target: { value: 'example.com/work' } });
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });
});
