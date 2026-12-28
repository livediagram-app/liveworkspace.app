// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page from './page';

afterEach(() => vi.unstubAllGlobals());

describe('/offline', () => {
  it('sends a conversion an older link asks for to the item in the editor', () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { search: '?convert=sync&item=d1', hash: '#x', replace });
    render(<Page />);
    expect(replace).toHaveBeenCalledWith('/document/d1?convert=sync&item=d1');
  });

  it("sends anything else to the Explorer's Offline view, its query and hash kept", () => {
    const replace = vi.fn();
    vi.stubGlobal('location', { search: '?from=x', hash: '#y', replace });
    render(<Page />);
    expect(replace).toHaveBeenCalledWith('/explorer/offline?from=x#y');
  });
});
