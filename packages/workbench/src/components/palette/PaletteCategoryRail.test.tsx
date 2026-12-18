// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PaletteCategoryRail } from './PaletteCategoryRail';

// The rail's pane (docs/specs/007-editor/toolbar-layout.md "The category bar"): the standard height for the Icons and
// Technology catalogues, taller for preview cards (the Diagrams gallery, Work Tracker 1922).

afterEach(cleanup);

const pane = (tall?: boolean) => {
  render(
    <PaletteCategoryRail<string>
      categories={[
        { id: 'a', label: 'A', icon: null, items: ['x'] },
        { id: 'b', label: 'B', icon: null, items: ['y'] },
      ]}
      openId={null}
      onOpen={() => {}}
      renderItems={(items) => items.join()}
      query=""
      onQueryChange={() => {}}
      matches={null}
      search={{
        placeholder: 'Search',
        ariaLabel: 'Search',
        clearAriaLabel: 'Clear',
        clearDescription: 'Clear',
      }}
      things="things"
      loading={false}
      loadingMessage=""
      {...(tall === undefined ? {} : { tall })}
    />,
  );
  return document.querySelector('[data-rail-pane]')!.className;
};

describe('the rail’s pane', () => {
  it('keeps the catalogues’ height by default', () => {
    expect(pane()).toContain('h-[min(360px,calc(100dvh-20rem))]');
  });

  it('is taller for preview cards, fitting the flyout on a phone', () => {
    const cls = pane(true);
    expect(cls).toContain('h-[min(452px,calc(100dvh-27rem))]');
    expect(cls).toContain('max-sm:h-[calc(100dvh-30rem)]');
  });
});
