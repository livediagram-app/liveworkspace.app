// @vitest-environment jsdom
// Escape on the Connect Content sheet (docs/specs/050-connected-content/connected-content.md "Connect Content"): it
// closes the sheet wherever focus is, in the sheet, nowhere after a click on its preview, or on the canvas, and the
// editor's own Escape never sees that press.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSite, buildSection } from '@livesites/templates/site';
import { addPage, insertSection, type Site } from '@livesites/design/site';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { ConnectContentSheet } from './ConnectContentSheet';

const host = vi.hoisted(() => ({ site: null as Site | null }));
vi.mock('../useSite', () => ({ useSite: () => ({ site: host.site, commit: () => {} }) }));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user_1' } }),
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/lib/api/connected', () => ({
  connectedApi: {
    items: () => new Promise(() => {}),
    forms: () => new Promise(() => {}),
    designPages: () => new Promise(() => {}),
  },
  ConnectedError: class extends Error {},
}));

beforeEach(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  const made = addPage(blankSite('Harbour'), 'Journal');
  const section = buildSection('articles.connected');
  host.site = insertSection(made.site, made.pageId!, section);
  setSiteEditor({ panel: null, connectFor: section.id });
});
afterEach(() => {
  cleanup();
  setSiteEditor({ connectFor: null });
});

const open = () => siteEditorState().connectFor !== null;

describe('Escape on the Connect Content sheet', () => {
  it('closes it with focus in the sheet', () => {
    render(<ConnectContentSheet />);
    const search = screen.getByRole('textbox', { name: /^Search/ });
    search.focus();
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(open()).toBe(false);
  });

  it('closes it with focus nowhere, as after a click on the preview, and the editor never sees the press', () => {
    render(<ConnectContentSheet />);
    const editor = vi.fn();
    document.addEventListener('keydown', editor);
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });
    document.removeEventListener('keydown', editor);
    expect(open()).toBe(false);
    expect(editor).not.toHaveBeenCalled();
  });

  it('closes it with focus on the canvas outside the sheet', () => {
    render(
      <>
        <button type="button">Canvas</button>
        <ConnectContentSheet />
      </>,
    );
    const canvas = screen.getByRole('button', { name: 'Canvas' });
    canvas.focus();
    fireEvent.keyDown(canvas, { key: 'Escape' });
    expect(open()).toBe(false);
  });

  it('leaves it open for an input method choosing a word', () => {
    render(<ConnectContentSheet />);
    const search = screen.getByRole('textbox', { name: /^Search/ });
    fireEvent.keyDown(search, { key: 'Escape', isComposing: true });
    expect(open()).toBe(true);
  });
});
