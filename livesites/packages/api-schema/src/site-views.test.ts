import { describe, expect, it } from 'vitest';
import {
  SITE_VIEW_NAMES,
  isSiteItemViewName,
  isElementViewName,
  isTabViewName,
  isViewDoor,
  TAB_VIEW_NAMES,
  VIEW_NAMES,
  VIEW_PARAMETERS,
  VIEW_QUERY,
} from './site-views';

describe('design view names', () => {
  it('serves every view through one api door each', () => {
    const served = [...SITE_VIEW_NAMES, ...TAB_VIEW_NAMES];
    expect(new Set(served).size).toBe(served.length);
    expect(served.toSorted()).toEqual(VIEW_NAMES.toSorted());
  });

  it('tells tab views and doors apart from anything else', () => {
    expect(isTabViewName('comments')).toBe(true);
    expect(isTabViewName('overview')).toBe(false);
    expect(isSiteItemViewName('overview')).toBe(true);
    expect(isSiteItemViewName('comments')).toBe(false);
    expect(isViewDoor('mcp')).toBe(true);
    expect(isViewDoor('web')).toBe(false);
  });

  it('knows the element views it no longer serves', () => {
    for (const gone of [
      'outline',
      'graph',
      'layout',
      'show',
      'find',
      'pages',
      'components',
      'lint',
    ])
      expect(isElementViewName(gone), gone).toBe(true);
    for (const other of ['site', 'comments', 'overview', undefined, 3])
      expect(isElementViewName(other)).toBe(false);
  });
});

describe('view parameters', () => {
  it('lets every served view take view, json, budget and door', () => {
    for (const parameters of Object.values(VIEW_PARAMETERS)) {
      expect(parameters).toEqual(expect.arrayContaining(['view', 'json', 'budget', 'door']));
    }
  });

  it('names only real query parameters', () => {
    const names = Object.keys(VIEW_QUERY);
    for (const parameters of Object.values(VIEW_PARAMETERS))
      for (const p of parameters) expect(names).toContain(p);
  });

  it('keeps each query parameter named as itself', () => {
    for (const [key, name] of Object.entries(VIEW_QUERY)) expect(name).toBe(key);
  });
});
