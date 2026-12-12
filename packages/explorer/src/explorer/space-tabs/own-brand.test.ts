import { describe, expect, it } from 'vitest';
import { explorerPath, viewFromLocation } from '../../views';
import { assetKindOfView, assetViewOf, spaceTabOfView } from './space';

// My Work's Brand (owner, 2026-12-12): the person's own kit as the Assets folder's last kind, as a team's is.
describe("My Work's Brand", () => {
  it('is an Assets kind of My Work, at /explorer/brand', () => {
    const view = assetViewOf('brand', null);
    expect(view).toEqual({ kind: 'brand' });
    expect(assetKindOfView(view)).toBe('brand');
    expect(spaceTabOfView(view)).toEqual({ space: { team: null }, tab: 'assets' });
    const path = explorerPath(view);
    expect(path).toBe('/explorer/brand');
    expect(viewFromLocation(path, new URLSearchParams())).toEqual({ kind: 'brand' });
  });

  it("leaves a team's Brand on its team view", () => {
    expect(assetViewOf('brand', 't1')).toEqual({ kind: 'team', id: 't1', tab: 'brand' });
  });
});
