// A tool's count on its Tools icon (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Marks on an icon"; Work
// Tracker 1675): the figure, its cap, its spoken label and the one badge every tool's icon wears. ChromeToolsMenu
// re-exports all of it.

import { CountBadge } from '@liveworkspace/ui';

/** A tool's count (footer-tools-menu.md "Marks on an icon"; Work Tracker 1675): the figure, what one and many of
 *  them are called for its spoken label ("1 rule", "12 rules"), the most its read returns (Meetings' 20, shown "20+"),
 *  and amber for one with a fault in it (a paused rule). */
export type ToolCount = {
  value: number;
  one: string;
  many: string;
  cap?: number;
  tone?: 'brand' | 'amber';
};

/** Past this a count reads "99+", as a phone's badge does. */
export const TOOL_COUNT_MAX = 99;

/** What the badge shows: null at 0 (no badge), "<cap>+" at its read's cap, "99+" past 99, else the figure. */
export function toolCountText({ value, cap }: Pick<ToolCount, 'value' | 'cap'>): string | null {
  if (!(value > 0)) return null;
  if (cap !== undefined && value >= cap && cap <= TOOL_COUNT_MAX) return `${cap}+`;
  if (value > TOOL_COUNT_MAX) return `${TOOL_COUNT_MAX}+`;
  return String(value);
}

/** What the badge says: "12 rules", "1 meeting", "20+ meetings"; empty at 0. */
export function toolCountLabel(count: ToolCount): string {
  const text = toolCountText(count);
  if (text === null) return '';
  return `${text} ${text === '1' ? count.one : count.many}`;
}

/** The one count badge every tool's icon wears (footer-tools-menu.md "Marks on an icon"): a brand pill (amber for a
 *  fault), its figure capped, its label spoken. Nothing at 0. */
export function ToolCountBadge({ count, id }: { count: ToolCount; id?: string }) {
  const text = toolCountText(count);
  if (text === null) return null;
  return (
    <span
      id={id}
      role="img"
      aria-label={toolCountLabel(count)}
      data-tools-count=""
      className="flex"
    >
      <CountBadge size="md" tone={count.tone ?? 'brand'}>
        {text}
      </CountBadge>
    </span>
  );
}
