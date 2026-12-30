// @vitest-environment jsdom
// An empty page's first prompt (docs/specs/004-interface-design/site-editor.md "Sections"): the editor-only slot
// between the header and the footer, and the card's quick picks and Browse All Sections.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { variantsOf } from '@livesites/templates/site';
import { resetSiteEditorForTests, siteEditorState } from './site-editor-store';
import type { EditorPageRender } from './site-render-cache';
import {
  BROWSE_GALLERY,
  EMPTY_PAGE_PICKS,
  EMPTY_SLOT_ID,
  EmptyPageCard,
  emptySlotHeight,
  pageIsEmpty,
  withEmptySlot,
} from './EmptyPageCard';

class NoResize {
  observe() {}
  disconnect() {}
}

const page = (...kinds: EditorPageRender['sections'][number]['kind'][]): EditorPageRender => ({
  open: '<div class="ls-site">',
  shared: '',
  sections: kinds.map((kind, i) => ({
    id: `s${i}`,
    kind,
    html: `<section data-section="s${i}"></section>`,
    css: '',
  })),
});

beforeEach(() => {
  resetSiteEditorForTests();
  vi.stubGlobal('ResizeObserver', NoResize);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the empty page slot', () => {
  it('is empty with only the header and the footer', () => {
    expect(pageIsEmpty(page('header', 'footer'))).toBe(true);
    expect(pageIsEmpty(page())).toBe(true);
    expect(pageIsEmpty(page('header', 'hero', 'footer'))).toBe(false);
  });

  it('puts the slot after the header, with no section id and no inline style', () => {
    const out = withEmptySlot(page('header', 'footer'), 480.4);
    expect(out.sections.map((s) => s.id)).toEqual(['s0', EMPTY_SLOT_ID, 's1']);
    const slot = out.sections[1]!;
    expect(slot.html).not.toContain('data-section');
    expect(slot.html).not.toContain('style=');
    expect(slot.css).toBe('.ls-editor-empty-slot{height:480px}');
  });

  it('starts the page with the slot when there is no header', () => {
    expect(withEmptySlot(page('footer'), 300).sections[0]!.id).toBe(EMPTY_SLOT_ID);
  });

  it('keeps room for the card at screen size whatever the zoom', () => {
    expect(emptySlotHeight(300, 1)).toBe(412);
    expect(emptySlotHeight(300, 0.5)).toBe(824);
    // Never more than six times, as the canvas's other screen-sized chrome.
    expect(emptySlotHeight(300, 0.01)).toBe(412 * 6);
  });
});

describe('EmptyPageCard', () => {
  it('offers Hero, Features, About and Contact, each adding a real layout', () => {
    const onAdd = vi.fn();
    render(<EmptyPageCard zoom={1} onAdd={onAdd} onHeight={() => {}} />);
    expect(screen.getByText('Add Your First Section')).toBeTruthy();
    const picks = screen.getByRole('group', { name: 'Quick Picks' }).querySelectorAll('button');
    expect([...picks].map((b) => b.textContent)).toEqual(['Hero', 'Features', 'About', 'Contact']);
    fireEvent.click(screen.getByRole('button', { name: 'About' }));
    expect(onAdd).toHaveBeenCalledWith('text.image');
    for (const pick of EMPTY_PAGE_PICKS)
      expect(variantsOf(pick.kind).some((v) => v.id === pick.variant)).toBe(true);
  });

  it('opens the Intro gallery from Browse All Sections', () => {
    render(<EmptyPageCard zoom={1} onAdd={() => {}} onHeight={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Browse All Sections' }));
    expect(siteEditorState().barRequest?.id).toBe(BROWSE_GALLERY);
  });
});
