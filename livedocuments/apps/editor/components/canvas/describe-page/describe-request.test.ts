// @vitest-environment jsdom
// docs/specs/007-editor/describe-a-page.md "A guest" and describe-a-document.md "Where it starts": the one ask, taken
// once; the sign-in's return address; the ask read from the address and taken out of it; which scope a tab opens on.
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { documentSendFragment } from '@liveworkspace/index-client';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import {
  adoptDescribeAskFromAddress,
  describeAskIn,
  describeSignInHref,
  requestDescribe,
  resetDescribeRequestForTests,
  takeDescribeRequest,
  useDescribeRequest,
  withoutDescribeAsk,
} from './describe-request';
import { describesWhole, openingScope, tabIsBlank } from './describe-scope';
import { buildLabel, countOf, madeToast, makingLine } from './describe-document-words';

afterEach(() => {
  resetDescribeRequestForTests();
  window.history.replaceState(null, '', '/');
});

describe('the describe ask', () => {
  it('waits until taken, once', () => {
    const { result } = renderHook(() => useDescribeRequest());
    expect(result.current).toBeNull();
    act(() => requestDescribe({ scope: 'document', kind: 'slide' }));
    expect(result.current).toEqual({ scope: 'document', kind: 'slide' });
    let taken = null;
    act(() => {
      taken = takeDescribeRequest();
    });
    expect(taken).toEqual({ scope: 'document', kind: 'slide' });
    expect(result.current).toBeNull();
    expect(takeDescribeRequest()).toBeNull();
  });

  it('reads an address, and only a scope it knows', () => {
    expect(describeAskIn('?describe=page&describePage=p3')).toEqual({
      scope: 'page',
      pageId: 'p3',
    });
    expect(describeAskIn('?describe=document')).toEqual({ scope: 'document' });
    expect(describeAskIn('?describe=everything')).toBeNull();
    expect(describeAskIn('')).toBeNull();
    expect(withoutDescribeAsk('https://x.test/d/1?share=ab&describe=page&describePage=p3#t')).toBe(
      'https://x.test/d/1?share=ab#t',
    );
  });

  it('signs a guest in back to this very address, the dialog asked open over the page here', () => {
    const signIn = (back: string) => `/sign-in/?redirect_url=${encodeURIComponent(back)}`;
    const here = { pathname: '/d/1', search: '?share=ab&describePage=old', hash: '#tab' };
    expect(describeSignInHref(here, { scope: 'page', pageId: 'p2' }, signIn)).toBe(
      `/sign-in/?redirect_url=${encodeURIComponent('/d/1?share=ab&describePage=p2&describe=page#tab')}`,
    );
    expect(describeSignInHref(here, { scope: 'document' }, signIn)).toBe(
      `/sign-in/?redirect_url=${encodeURIComponent('/d/1?share=ab&describe=document#tab')}`,
    );
  });

  it('adopts the address’s ask, once, and takes it out of the address', () => {
    window.history.replaceState(null, '', '/d/1?share=ab&describe=document&describePage=p1');
    adoptDescribeAskFromAddress();
    expect(window.location.search).toBe('?share=ab');
    expect(takeDescribeRequest()).toEqual({ scope: 'document', pageId: 'p1' });
    adoptDescribeAskFromAddress();
    expect(takeDescribeRequest()).toBeNull();
  });

  // describe-a-document.md "Another app's Send To": the outline in the fragment opens the whole document and runs.
  it('adopts a send from the fragment, once, and takes it out of the address', () => {
    const fragment = documentSendFragment({ kind: 'slides', prompt: '# Retro\n\n- Hire' });
    window.history.replaceState(null, '', `/document/D?describe=page#${fragment}`);
    adoptDescribeAskFromAddress();
    // The send wins over a search ask, and both leave the address, so a refresh asks nothing.
    expect(window.location.hash).toBe('');
    expect(window.location.search).toBe('');
    expect(takeDescribeRequest()).toEqual({
      scope: 'document',
      kind: 'slide',
      prompt: '# Retro\n\n- Hire',
      auto: true,
    });
    window.history.replaceState(
      null,
      '',
      `/document/D#${documentSendFragment({ kind: 'infographic', prompt: 'Facts' })}`,
    );
    adoptDescribeAskFromAddress();
    expect(takeDescribeRequest()?.kind).toBe('infographic');
    adoptDescribeAskFromAddress();
    expect(takeDescribeRequest()).toBeNull();
  });

  it('takes a send that does not read out of the address and opens nothing', () => {
    window.history.replaceState(null, '', '/document/D#send=not-a-send');
    adoptDescribeAskFromAddress();
    expect(window.location.hash).toBe('');
    expect(takeDescribeRequest()).toBeNull();
  });
});

describe('the scope a tab opens on', () => {
  const page = (id: string, kind?: string) => ({
    id,
    orientation: 'landscape',
    ...(kind ? { kind } : {}),
  });
  const view = (pages: object[], elements: object[] = []) =>
    ({ pages, elements, articles: null }) as unknown as PagesModeView;

  it('opens on the whole document for a tab holding only its blank page, else one page', () => {
    expect(openingScope(view([page('p1', 'slide')]), 'slide')).toBe('document');
    expect(openingScope(view([page('p1')]), 'slide')).toBe('document');
    expect(openingScope(view([page('p1', 'slide'), page('p2', 'slide')]), 'slide')).toBe('page');
    expect(openingScope(view([page('p1', 'slide')], [{ id: 'e' }]), 'slide')).toBe('page');
    expect(tabIsBlank(view([page('p1', 'infographic')]), 'slide')).toBe(false);
  });

  it('never opens a flashcard tab on the whole', () => {
    expect(describesWhole('flashcard')).toBe(false);
    expect(openingScope(view([page('p1', 'flashcard')]), 'flashcard')).toBe('page');
  });
});

describe('the words', () => {
  it('counts and names the build', () => {
    expect(countOf('slide', 1)).toBe('1 slide');
    expect(countOf('article', 3)).toBe('3 sections');
    expect(buildLabel('slide', 10)).toBe('Build 10 Slides');
    expect(buildLabel('infographic', 1)).toBe('Build 1 Page');
    expect(madeToast('slide', 10)).toBe('Made 10 slides with AI');
    expect(madeToast('article', 4)).toBe('Made an article with AI');
    expect(makingLine('slide', 3, 10)).toBe('Making slide 3 of 10');
  });
});
