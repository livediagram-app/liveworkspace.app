// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SearchPanelProps } from '@liveworkspace/explorer/search-panel';
import ExplorerSearch from './ExplorerSearch';

const panel = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/explorer/search-panel', () => ({
  SearchPanel: (props: SearchPanelProps) => {
    panel(props);
    return null;
  },
}));

// liveworkspace/docs/specs/010-site/site.md "Searching the Blog": the Explorer's Search lists the blog beside its help.
it('searches the blog as well as the Explorer’s help', () => {
  render(
    <ExplorerSearch
      helpApp="liveplanner"
      signedIn={false}
      client={{} as SearchPanelProps['client']}
      itemHref={() => ''}
      onOpen={() => {}}
      onClose={() => {}}
    />,
  );
  const props = panel.mock.lastCall![0] as SearchPanelProps;
  expect(props.searchBlog).toBe(true);
  expect(props.entries!.some((e) => e.group === 'help')).toBe(true);
});
