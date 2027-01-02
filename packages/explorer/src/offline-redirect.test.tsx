// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflineRedirect } from './offline-redirect';
import { thisBrowserViewHref } from './offline-redirect-here';

// An app's old Offline page (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"): a
// conversion an older link asks for goes to the item in the app's editor, anything else to /explorer/offline, which the
// router sends on to liveworkspace.app.

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('thisBrowserViewHref', () => {
  it('sends a conversion to the item at the app’s own address', () => {
    expect(thisBrowserViewHref('/project/', { search: '?convert=sync&item=p 1', hash: '#x' })).toBe(
      '/project/p%201?convert=sync&item=p+1',
    );
    expect(
      thisBrowserViewHref('/design/', { search: '?convert=take-offline&item=d1', hash: '' }),
    ).toBe('/design/d1?convert=take-offline&item=d1');
  });

  it('sends anything else to the Explorer’s Offline view, its query and hash kept', () => {
    expect(
      thisBrowserViewHref('/document/', { search: '?convert=rename&item=d1', hash: '#h' }),
    ).toBe('/explorer/offline?convert=rename&item=d1#h');
    expect(thisBrowserViewHref('/document/', { search: '', hash: '' })).toBe('/explorer/offline');
  });
});

describe('OfflineRedirect', () => {
  it('replaces the page with where it goes, and says so meanwhile', () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { search: '?convert=delete&item=k1', hash: '', replace });
    render(<OfflineRedirect app="liveknowledge" />);
    expect(replace).toHaveBeenCalledWith('/document/k1?convert=delete&item=k1');
    expect(screen.getByRole('status').textContent).toBe('Opening Offline in the Explorer…');
  });
});
