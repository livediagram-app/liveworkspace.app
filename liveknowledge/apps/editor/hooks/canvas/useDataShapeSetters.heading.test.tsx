// @vitest-environment jsdom
// docs/specs/009-elements/web-components-and-no-groups.md: a heading line is stored no longer than the design's check takes, whatever
// sent it, since one line past it would have the whole tab's save refused.
import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createShape, PAGE_HEADING_MAX, type Element } from '@liveknowledge/document';
import { useDataShapeSetters } from './useDataShapeSetters';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

it('cuts a heading and a subtitle to the length a page keeps, never inside an emoji', () => {
  let els: Element[] = [{ ...createShape('banner', 0, 0), id: 'p' }];
  const { result } = renderHook(() =>
    useDataShapeSetters({
      currentSelectionIds: () => new Set<string>(),
      commit: (map: (els: Element[]) => Element[]) => {
        els = map(els);
      },
      elements: () => els,
    } as never),
  );
  result.current.setPageHeading('p', 'pageTitle', 'a'.repeat(PAGE_HEADING_MAX + 50));
  result.current.setPageHeading(
    'p',
    'pageSubtitle',
    'b'.repeat(PAGE_HEADING_MAX - 1) + '\u{1F600}',
  );
  expect(els[0]).toMatchObject({
    pageTitle: 'a'.repeat(PAGE_HEADING_MAX),
    pageSubtitle: 'b'.repeat(PAGE_HEADING_MAX - 1),
  });
  result.current.setPageHeading('p', 'pageTitle', '  ');
  expect((els[0] as { pageTitle?: string }).pageTitle).toBeUndefined();
});
