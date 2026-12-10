// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const selectPage = vi.fn<(editor: unknown, id: string) => void>();
vi.mock('./select-page', () => ({
  selectPage: (editor: unknown, id: string) => {
    selectPage(editor, id);
  },
}));
const editor = { activeId: 'a', tabs: [{ id: 'a' }, { id: 'b' }] };
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useEditorChromeStore: () => ({ get: () => editor }),
}));

import { pageOfHash, useFollowAddressPage } from './useFollowAddressPage';

function goTo(hash: string) {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

describe('the knowledgebase follows its address’s page', () => {
  afterEach(() => {
    selectPage.mockReset();
    window.location.hash = '';
  });

  it('reads the page from a fragment with or without other parameters', () => {
    expect(pageOfHash('#t=b')).toBe('b');
    expect(pageOfHash('#t=b&suggestion=s1')).toBe('b');
    expect(pageOfHash('#el=x')).toBeNull();
    expect(pageOfHash('')).toBeNull();
  });

  it('opens a page of this knowledgebase the address names after the load, and nothing else', () => {
    renderHook(() => useFollowAddressPage());
    act(() => goTo('#t=b'));
    expect(selectPage).toHaveBeenCalledWith(editor, 'b');
    selectPage.mockReset();
    // The open page, a page of no knowledgebase here, and no page at all change nothing.
    act(() => goTo('#t=a'));
    act(() => goTo('#t=gone'));
    act(() => goTo('#el=x'));
    expect(selectPage).not.toHaveBeenCalled();
  });
});
