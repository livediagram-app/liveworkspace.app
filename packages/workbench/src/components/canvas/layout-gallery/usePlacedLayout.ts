import { useCallback, useState } from 'react';
import { useLatest } from '../../../hooks/ui/useLatest';

/**
 * The layout a gallery last placed on its page, for its tile's Placed mark (each editor's
 * docs/specs/007-editor/pages-mode.md "The layout gallery"), and only while it is on the page: an undo takes the mark
 * away with the layout, and a redo brings it back. `onPage` is the ids of the elements on the page now, null where
 * there is no tab to read. A layout lands a moment after its press (its builder loads on first use), so what it placed
 * is the ids the page did not hold at the press.
 */
export function usePlacedLayout<Id extends string>(
  onPage: readonly string[] | null,
): [Id | null, (layout: Id) => void] {
  const [placed, setPlaced] = useState<{
    layout: Id;
    before: ReadonlySet<string>;
    made: ReadonlySet<string> | null;
  } | null>(null);
  const latest = useLatest(onPage);
  const place = useCallback(
    (layout: Id) => setPlaced({ layout, before: new Set(latest.current), made: null }),
    [latest],
  );
  if (placed && !placed.made && onPage) {
    const made = onPage.filter((id) => !placed.before.has(id));
    if (made.length > 0) setPlaced({ ...placed, made: new Set(made) });
  }
  const gone = placed?.made && onPage && !onPage.some((id) => placed.made!.has(id));
  return [placed && !gone ? placed.layout : null, place];
}
