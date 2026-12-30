// @vitest-environment jsdom
// Style and the right panel are never open together (docs/specs/004-interface-design/site-editor.md "Style", Opening):
// the store closes the panel however Style is opened, keeps what was still being typed, and lets a selection take over.
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rightPanelContent } from './chrome/right-panel';
import { LinkField } from './design/LinkField';
import {
  resetSiteEditorForTests,
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
} from './site-editor-store';
import { useShuffle } from './useShuffle';
import { blankSite } from '@livesites/templates/site';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const right = () => rightPanelContent(siteEditorState(), true);

beforeEach(() => resetSiteEditorForTests());
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('opening Style', () => {
  it.each([
    ['Design', { selection: { sectionId: 's1' } }, 'design'],
    ['a node’s Design', { selection: { sectionId: 's1', nodeId: 'n1' } }, 'design'],
    ['Connect Content', { panel: 'connect', connectFor: 's1' }, 'connect'],
    [
      'Connect Content over a selection',
      { panel: 'connect', connectFor: 's1', selection: { sectionId: 's1' } },
      'connect',
    ],
    ['a phone’s Design sheet', { panel: 'design', selection: { sectionId: 's1' } }, 'design'],
  ] as const)('closes the right panel holding %s, and it stays closed after', (_, open, held) => {
    setSiteEditor(open);
    expect(right()).toBe(held);
    setSiteEditor({ panel: 'style', styleView: null });
    expect(siteEditorState()).toMatchObject({ panel: 'style', selection: null, connectFor: null });
    expect(right()).toBeNull();
    setSiteEditor({ panel: null });
    expect(right()).toBeNull();
  });

  it('opens as it did with the panel already closed', () => {
    const before = siteEditorState();
    setSiteEditor({ panel: 'style' });
    expect(siteEditorState()).toEqual({ ...before, panel: 'style' });
  });

  it('closes it for Shuffle too', () => {
    setSiteEditor({ selection: { sectionId: 's1' } });
    const { result } = renderHook(() => useShuffle());
    act(() => result.current());
    expect(siteEditorState().panel).toBe('style');
    expect(right()).toBeNull();
  });

  it('gives way to a selection, the one it let go of included', () => {
    const selection = { sectionId: 's1' };
    setSiteEditor({ selection });
    setSiteEditor({ panel: 'style', styleView: 'type' });
    setSiteEditor({ selection });
    expect(siteEditorState()).toMatchObject({ panel: null, styleView: null, selection });
    expect(right()).toBe('design');
  });
});

describe('an edit still being typed as Style opens', () => {
  it('is saved from a field of the panel that goes with it', () => {
    const onChange = vi.fn();
    function Panel() {
      const open = useSiteEditor((s) => s.selection !== null);
      return open ? (
        <LinkField site={blankSite('Shop')} value={{ kind: 'url', url: '' }} onChange={onChange} />
      ) : null;
    }
    setSiteEditor({ selection: { sectionId: 's1', nodeId: 'n1' } });
    render(<Panel />);
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Web Address' });
    act(() => field.focus());
    fireEvent.change(field, { target: { value: 'example.com' } });
    expect(onChange).not.toHaveBeenCalled();
    act(() => setSiteEditor({ panel: 'style' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ kind: 'url', url: 'https://example.com' });
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('is left from words typed on the page, inside the frame’s shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const words = document.createElement('textarea');
    host.attachShadow({ mode: 'open' }).append(words);
    const blurred = vi.fn();
    words.addEventListener('blur', blurred);
    words.focus();
    setSiteEditor({ editing: { sectionId: 's1', nodeId: 'n1' } });
    setSiteEditor({ panel: 'style' });
    expect(blurred).toHaveBeenCalledTimes(1);
    expect(siteEditorState().editing).toBeNull();
  });

  it('leaves the focus on a button, and on a field of Style’s own once it is open', () => {
    document.body.innerHTML = '<button id="b">Style</button><input id="f" />';
    const button = document.getElementById('b')!;
    button.focus();
    setSiteEditor({ panel: 'style' });
    expect(document.activeElement).toBe(button);
    const field = document.getElementById('f')!;
    field.focus();
    setSiteEditor({ panel: 'style', styleView: 'type' });
    expect(document.activeElement).toBe(field);
  });
});
