// What the site's rules have up, as the editor's canvas shows it (docs/specs/040-publishing/timed-changes.md "What
// people see"): the notice as an outlined bar over the page that can't be typed in, and a tag on each part a rule
// covers. The page keeps its own words under them, so people always edit their real words. In the editor's first
// load, so it reads the status the Publish panel keeps and brings in nothing of the rules engine.
import { useMemo } from 'react';
import { builtMarkup, setHtml } from '@livesites/ui';
import { NOTICE_CSS, noticeBarHtml, type Site, type SiteNotice } from '@livesites/design/site';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';
import type { TimedChange } from '@livesites/api-schema/publish';
import { usePublishState } from '../publish/publish-store';

export type TimedMarks = {
  notice: { rule: string; html: string } | null;
  /** Each covered part's tag, by its node. */
  tags: readonly { node: string; words: string }[];
};

const SHORT = 40;
const short = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > SHORT ? `${one.slice(0, SHORT - 1).trimEnd()}…` : one;
};

/** The marks for what is showing now; null for nothing. */
export function timedMarks(
  site: Pick<Site, 'pages' | 'sections'>,
  changes: readonly TimedChange[],
  locale?: string,
): TimedMarks | null {
  const up = changes
    .filter((c) => c.state === 'showing')
    .sort((a, b) => (a.upAt ?? a.from ?? 0) - (b.upAt ?? b.from ?? 0));
  let notice: TimedMarks['notice'] = null;
  const tags = new Map<string, string>();
  for (const c of up)
    for (const p of c.parts) {
      if (p.gone || p.mine) continue;
      if (p.kind === 'notice' && p.notice)
        notice = { rule: c.rule, html: noticeBarHtml(site, p.notice as SiteNotice) };
      else if (p.nodeId && p.kind !== 'shown') {
        const what =
          typeof p.now === 'string'
            ? `“${short(p.now)}”`
            : p.kind === 'picture'
              ? 'another picture'
              : 'another link';
        tags.set(
          p.nodeId,
          `Showing ${what}${c.until === null ? '' : ` until ${DAY_MONTH.format(c.until, locale)}`}`,
        );
      }
    }
  return notice || tags.size
    ? { notice, tags: [...tags].map(([node, words]) => ({ node, words })) }
    : null;
}

export function useTimedMarks(site: Site): TimedMarks | null {
  const timed = usePublishState((s) => (s.status?.state === 'live' ? s.status.timed : undefined));
  return useMemo(() => (timed ? timedMarks(site, timed) : null), [site, timed]);
}

const RULE = 'data-timed-notice';

/** The notice's element, the same one while what it says is the same. */
export function noticeElement(
  was: { key: string; el: Element } | null,
  marks: TimedMarks | null,
): { key: string; el: Element } | null {
  const notice = marks?.notice;
  if (!notice) return null;
  const key = `${notice.rule}\n${notice.html}`;
  if (was?.key === key) return was;
  const holder = document.createElement('div');
  setHtml(holder, builtMarkup(notice.html));
  const el = holder.firstElementChild!;
  el.setAttribute(RULE, notice.rule);
  for (const a of el.querySelectorAll('a')) a.setAttribute('tabindex', '-1');
  return { key, el };
}

/** The rule whose notice a press is on, or null. */
export function noticeRuleAt(e: { composedPath: () => EventTarget[] }): string | null {
  for (const t of e.composedPath())
    if (t instanceof Element && t.hasAttribute(RULE)) return t.getAttribute(RULE);
  return null;
}

const cssText = (words: string): string =>
  `"${words.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`;

/** The rules that draw them: an outline and a pointer for the notice, a pill under each covered part. */
export function timedCss(marks: TimedMarks | null): string {
  if (!marks) return '';
  const pill =
    'position:absolute;left:0;top:100%;z-index:7;width:max-content;max-width:320px;overflow:hidden;text-overflow:ellipsis;margin-top:4px;padding:3px 9px;border-radius:999px;background:#0e7490;color:#fff;font:600 12px/18px ui-sans-serif,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:left;white-space:nowrap;pointer-events:none';
  return [
    marks.notice ? NOTICE_CSS : '',
    marks.notice
      ? `[${RULE}]{outline:2px dashed #0891b2;outline-offset:-4px;cursor:pointer}[${RULE}] *{cursor:pointer}`
      : '',
    ...marks.tags.map(({ node, words }) => {
      const sel = `[data-node="${CSS.escape(node)}"]`;
      return `${sel}{position:relative;overflow:visible}${sel}::after{content:${cssText(words)};${pill}}`;
    }),
  ]
    .filter(Boolean)
    .join('\n');
}
