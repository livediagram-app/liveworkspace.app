// @vitest-environment jsdom

// An empty page's Use a Layout invite (docs/specs/007-editor/pages-mode.md "An empty page offers a layout,
// quietly"): an Editor's empty slide shows it, a press opens the page's title-bar Layouts popover; a page with
// something on it, or a session that may not edit (a Participant or Viewer, whose view has no edit), shows none.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, newSlidePage, type Element } from '@livedocuments/document';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import { track } from '@/lib/telemetry';
import { registerTabStyleOpen } from '@/lib/tab-style-opener';
import { CanvasPages } from './CanvasPages';
import { appearanceRowLine } from './PageAppearanceButton';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => cleanup());

const pages = layOutPages([newSlidePage('s1', 'slide'), newSlidePage('s2', 'slide')]);
const onSecond = {
  id: 'box',
  type: 'shape',
  shape: 'rectangle',
  x: pages[1]!.rect.x + 100,
  y: pages[1]!.rect.y + 100,
  width: 200,
  height: 100,
} as unknown as Element;

const edit = new Proxy(
  { contentCount: () => 0, applyToAllReach: () => 0, canTidy: () => false },
  { get: (target, key) => (key in target ? target[key as keyof typeof target] : vi.fn()) },
);

function view(editable: boolean): PagesModeView {
  return {
    pages,
    elements: [onSecond],
    focusPage: vi.fn(),
    setLayoutPreview: vi.fn(),
    themeBackgrounds: [],
    ...(editable ? { edit } : {}),
  } as unknown as PagesModeView;
}

const invites = () => [...document.querySelectorAll('[data-empty-page-invite]')];

describe('the Use a Layout invite', () => {
  it("shows on an Editor's empty page alone, and opens its Layouts popover", () => {
    render(<CanvasPages view={view(true)} zoom={1} />);
    expect(invites().map((el) => el.getAttribute('data-empty-page-invite'))).toEqual(['s1']);
    fireEvent.click(screen.getByRole('button', { name: 'Use a Layout' }));
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'EmptyPageInvite');
    expect(document.querySelector('[data-page-layouts-popover]')).not.toBeNull();
    // The gallery is in hand: the invite steps aside until it closes.
    expect(invites()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(invites().map((el) => el.getAttribute('data-empty-page-invite'))).toEqual(['s1']);
  });

  it('steps aside while a palette tool is armed, and in zen', () => {
    render(<CanvasPages view={view(true)} zoom={1} placing />);
    expect(invites()).toEqual([]);
    cleanup();
    render(<CanvasPages view={view(true)} zoom={1} bare />);
    expect(invites()).toEqual([]);
  });

  // Work Tracker 1660: a deck's invites say slide; an infographic's say page.
  it("speaks in the tab's kind word", () => {
    const undo = registerTabStyleOpen(vi.fn());
    render(<CanvasPages view={view(true)} zoom={1} />);
    const [invite] = invites();
    expect(invite!.textContent).toContain('Start from a ready-made slide');
    const design = document.querySelector('[data-empty-page-invite-also]')!;
    expect(design.textContent).toContain('Background and art behind your slides');
    cleanup();
    const sheets = layOutPages([{ id: 'i1', orientation: 'portrait', kind: 'infographic' }]);
    render(<CanvasPages view={{ ...view(true), pages: sheets, elements: [] }} zoom={1} />);
    expect(invites()[0]!.textContent).toContain('Start from a ready-made page');
    expect(document.querySelector('[data-empty-page-invite-also]')!.textContent).toContain(
      'Background and art behind your pages',
    );
    undo();
  });

  it("words Appearance's rows in the kind word too", () => {
    expect(appearanceRowLine('layout', 'slide')).toBe('Start the slide from a layout');
    expect(appearanceRowLine('background', 'flashcard')).toBe(
      'Background and art behind your cards',
    );
    expect(appearanceRowLine('background', 'article')).toBe('Background and art behind your pages');
    expect(appearanceRowLine('text', 'article')).toBe('Sizes and spacing of the writing');
  });

  it('is never shown to a Participant or Viewer (no edit on their view)', () => {
    render(<CanvasPages view={view(false)} zoom={1} />);
    expect(invites()).toEqual([]);
  });
});
