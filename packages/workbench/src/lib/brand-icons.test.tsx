// @vitest-environment jsdom
// The Brands marks' own chunk (docs/specs/010-palette/brand-icons.md): fetched apart from the core catalogues, only
// when something asks for it, then drawn, exported and searched as a Technology mark is. Module-global state, walked
// through its one flip in declaration order: don't reorder the tests.
import { act, cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { useBrandIcons } from '../hooks/ui/useBrandIcons';
import { brandSearchKeywords, isBrandIconId, searchBrandIcons } from './brand-icons';
import {
  ensureBrandIcons,
  ensureCoreIconCatalogs,
  ensureIconCatalogs,
  getLoadedBrandIconCatalog,
  getLoadedTechIconCatalog,
  getTechIconLoaded,
  isBrandIconsLoaded,
  isIconCatalogsLoaded,
  resolveIconArtLoaded,
  subscribeIconCatalogs,
} from './icon-registry';
import { getTechIcon, isTechIconId } from './tech-icons';

afterEach(cleanup);

function Probe({ load }: { load: boolean }) {
  return <span>{useBrandIcons(load) ? 'loaded' : 'waiting'}</span>;
}

describe('a server render', () => {
  it('draws the waiting state, never the marks', () => {
    expect(renderToString(<Probe load />)).toContain('waiting');
  });
});

describe('the Brands chunk', () => {
  it('is not fetched by the core load, nor by a surface that only listens', async () => {
    await ensureCoreIconCatalogs();
    expect(isIconCatalogsLoaded()).toBe(true);
    const { getByText } = render(<Probe load={false} />);
    await act(async () => {});
    expect(getByText('waiting')).toBeTruthy();
    expect(isBrandIconsLoaded()).toBe(false);
    expect(getLoadedBrandIconCatalog()).toEqual([]);
    expect(searchBrandIcons('jira')).toEqual([]);
    // The id set answers before the chunk: a Brands mark is a coloured mark.
    expect(isBrandIconId('brand-jira')).toBe(true);
    expect(isTechIconId('brand-jira')).toBe(true);
    expect(getTechIconLoaded('brand-jira')).toBeUndefined();
  });

  it('loads once, when a surface asks, and tells the listeners', async () => {
    let notified = 0;
    const unsubscribe = subscribeIconCatalogs(() => {
      notified += 1;
    });
    const { findByText } = render(<Probe load />);
    expect(await findByText('loaded')).toBeTruthy();
    expect(ensureBrandIcons()).toBe(ensureBrandIcons());
    expect(notified).toBe(1);
    unsubscribe();
  });

  it('draws and exports a Brands mark as a coloured mark', () => {
    const jira = getTechIcon('brand-jira');
    expect(jira?.label).toBe('Jira');
    expect(resolveIconArtLoaded('brand-jira')).toMatchObject({ colored: true });
    expect(resolveIconArtLoaded('brand-jira')?.markup).toContain(`fill="${jira?.color}"`);
  });

  it('searches by name in any case and by alias, best first, within a group', () => {
    expect(searchBrandIcons('JIRA')[0]?.id).toBe('brand-jira');
    expect(searchBrandIcons('g suite')[0]?.id).toBe('brand-google-workspace');
    expect(searchBrandIcons('').length).toBe(getLoadedBrandIconCatalog().length);
    const code = searchBrandIcons('', 'code');
    expect(code.length).toBeGreaterThan(0);
    expect(code.every((b) => b.group === 'code')).toBe(true);
    expect(searchBrandIcons('zzzz-nothing')).toEqual([]);
    // Equal ranks keep catalogue order: Google Workspace's marks in the order the catalogue lists them.
    const google = searchBrandIcons('google').map((b) => b.id);
    expect(google.indexOf('brand-google-docs')).toBeLessThan(google.indexOf('brand-google-sheets'));
    expect(brandSearchKeywords(getTechIcon('brand-slack') as never)).toContain('chat meetings');
  });

  it("finds a group's marks by the longer name it once had (Work Tracker 1979)", () => {
    const groupOf = (q: string) => new Set(searchBrandIcons(q).map((b) => b.group));
    expect(groupOf('knowledge').has('docs')).toBe(true);
    expect(groupOf('meetings').has('chat')).toBe(true);
    expect(groupOf('support').has('crm')).toBe(true);
    expect(groupOf('commerce').has('commerce')).toBe(true);
    expect(searchBrandIcons('knowledge').map((b) => b.id)).toContain('brand-confluence');
    expect(searchBrandIcons('payments').map((b) => b.id)).toContain('brand-stripe');
  });

  it('offers one GitHub: the Technology catalogue drops the marks Brands stands for, yet still draws them', () => {
    expect(getLoadedTechIconCatalog().some((t) => t.id === 'github')).toBe(false);
    expect(getTechIcon('github')?.label).toBe('GitHub');
  });

  it('awaits the Brands chunk too when an export asks for every catalogue', async () => {
    await expect(ensureIconCatalogs()).resolves.toBeUndefined();
    expect(isBrandIconsLoaded()).toBe(true);
  });
});
