'use client';
// Which Contact forms send to a plan its chooser can no longer edit (docs/specs/030-site/section-library.md "Who chose
// the plan"): the api's reach check, asked when a panel that shows it opens and again a moment after a form's plan
// changes (once the change is saved, since the check reads the saved site). Nothing is known while it loads, or when
// the check fails: no warning is shown then.
import { useEffect, useMemo, useState } from 'react';
import { isContactForm, parseSendTo, type Site } from '@livesites/design/site';
import { loadContactReach } from './publish-client';
import { usePublishState } from './publish-store';

/** How long after a plan changes the check is asked again: past the editor's autosave. */
export const REACH_SETTLE_MS = 2500;

const NONE: ReadonlySet<string> = new Set();

/** Each Contact form with a plan fully chosen, as `<section id>:<plan id>`, sorted: what the check depends on. */
export function planFormsKey(site: Site | null): string {
  if (!site) return '';
  return site.sections
    .flatMap((s) => {
      const send = isContactForm(site, s) ? parseSendTo(s.sendTo) : undefined;
      return send?.kind === 'plan' ? [`${s.id}:${send.planId}`] : [];
    })
    .sort()
    .join(',');
}

export function useContactReach(site: Site | null): ReadonlySet<string> {
  const siteId = usePublishState((s) => s.siteId);
  const who = usePublishState((s) => s.who);
  const key = planFormsKey(site);
  const [reach, setReach] = useState<{ key: string; unreachable: ReadonlySet<string> } | null>(
    null,
  );
  useEffect(() => {
    if (!siteId || !who || !key) return;
    const ctl = new AbortController();
    // The first ask is at once; one after a change waits for its save.
    const wait = reach === null ? 0 : REACH_SETTLE_MS;
    const timer = setTimeout(() => {
      loadContactReach(who, siteId, ctl.signal).then(
        (r) => !ctl.signal.aborted && setReach({ key, unreachable: new Set(r.unreachable) }),
        () => {},
      );
    }, wait);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
    // oxlint-disable-next-line react/exhaustive-deps -- `reach` only picks the first ask's wait: an answer never asks again
  }, [siteId, who, key]);
  // A form whose plan changed since the answer is not known yet: only the ones the answer was about are shown.
  return useMemo(() => {
    if (!key || !reach) return NONE;
    const then = new Set(reach.key.split(','));
    const plans = new Map(key.split(',').map((k) => [k.split(':')[0]!, k]));
    const shown = [...reach.unreachable].filter((id) => {
      const k = plans.get(id);
      return k !== undefined && then.has(k);
    });
    return shown.length ? new Set(shown) : NONE;
  }, [key, reach]);
}
