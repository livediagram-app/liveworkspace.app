'use client';
// What a place offers, and how one is opened (docs/specs/013-workspace/automations.md "Offered where it helps"): the
// site's rules, which templates they do already, and the three this kind of site sees first. Null for anyone but who
// may make rules, and until the rules are known, so nothing is offered that is on.
import { useMemo } from 'react';
import { firstFor, SITE_TEMPLATES, suggestedFor } from '@livesites/design/automations';
import { siteKindOf } from '@livesites/templates/site/kinds';
import { templatesOn, type ItemTemplate } from '@liveworkspace/automations/item';
import type { ItemListedRule } from '@liveworkspace/automations-ui/item/plumbing';
import { runsAi } from '@liveworkspace/automations-ui/runs-ai';
import { localZone } from '@liveworkspace/automations-ui/screen-clock';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useSiteItem } from '@/components/automations/site-item';
import { useSiteRefs } from '@/components/automations/site-refs';
import { useShortcutRules } from '@/components/shortcuts/use-shortcut-rules';
import { useSite } from '@/components/site/useSite';
import { openWithDates } from '@/components/timed/open-with-dates';

export type Offers = {
  siteId: string;
  rules: readonly ItemListedRule[];
  /** The site's own three, whatever is on already left to the next. */
  suggested: readonly string[];
  /** Every one of the site's own first three is on. */
  allOn: boolean;
  /** These, less any that is on or can't be shown, at most `max`. */
  of: (ids: readonly string[], max?: number) => ItemTemplate[];
  open: (template: ItemTemplate) => void;
  /** Every rule on the site. */
  openAll: () => void;
};

/** How many any one place offers. */
const OFFERED_MAX = 3;

const byId = new Map<string, ItemTemplate>(SITE_TEMPLATES.map((t) => [t.id, t]));

export function useOffers(): Offers | null {
  const shortcut = useShortcutRules();
  const { site } = useSite();
  const { form } = useSiteRefs();
  const { tabs, people } = useSiteItem();
  const ai = useAiEnabled();
  const access = shortcut?.access;
  const ready = shortcut?.status === 'ready';
  const rules = shortcut?.rules;
  const openAll = shortcut?.openAll;
  const template = site?.settings.template;
  const hasForm = form.length > 0;
  return useMemo(() => {
    if (!access || !ready || !rules || !openAll) return null;
    const item = { tabs, people, timeZone: localZone() };
    const on = templatesOn(SITE_TEMPLATES, rules, item);
    const offered = (id: string): boolean => {
      const t = byId.get(id);
      return !!t && (ai || !runsAi(t.build(item).body));
    };
    const kind = siteKindOf(template)?.kind ?? null;
    return {
      siteId: access.scope.itemId,
      rules,
      suggested: suggestedFor(kind, { on, form: hasForm, offered }),
      allOn: firstFor(kind)
        .filter((id) => offered(id) && (hasForm || id !== 'enquiry-email'))
        .every((id) => on.has(id)),
      of: (ids, max = OFFERED_MAX) =>
        [...new Set(ids)]
          .filter((id) => !on.has(id) && offered(id))
          .slice(0, max)
          .map((id) => byId.get(id)!),
      open: (t) => {
        access.plumbing.track('template_opened', t.id);
        if (!openWithDates(t.id, t.build(item).body))
          access.open({ view: 'templates', start: t.id, alone: true });
      },
      openAll,
    };
  }, [access, ready, rules, openAll, tabs, people, ai, template, hasForm]);
}
