// @vitest-environment jsdom
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  readFindReplace,
  resetFindReplace,
  setFindReplace,
  useFindReplacePeek,
  useFindReplaceSession,
} from './find-replace-state';

// docs/specs/007-editor/find-and-replace.md "Matching" (blueprint D76): the query, options and scope outlive the view.

afterEach(() => resetFindReplace());

describe('find-replace-state', () => {
  it('keeps what was set, and tells readers', () => {
    const { result } = renderHook(() => useFindReplaceSession());
    const peek = renderHook(() => useFindReplacePeek());
    expect(result.current.query).toBe('');
    act(() => setFindReplace({ query: 'pay', scope: 'all', peeking: true }));
    expect(result.current).toMatchObject({ query: 'pay', scope: 'all' });
    expect(peek.result.current).toBe(true);
  });

  it('does nothing for a patch that changes nothing', () => {
    const before = readFindReplace();
    setFindReplace({ query: '' });
    expect(readFindReplace()).toBe(before);
  });

  it('starts over on reset', () => {
    setFindReplace({ query: 'x', matchCase: true });
    resetFindReplace();
    expect(readFindReplace()).toMatchObject({ query: '', matchCase: false });
  });

  it('renders the starting session on the server', () => {
    setFindReplace({ query: 'pay', peeking: true });
    function Probe() {
      return createElement('p', null, `${useFindReplaceSession().query}|${useFindReplacePeek()}`);
    }
    expect(renderToString(createElement(Probe))).toBe('<p>|false</p>');
  });
});
