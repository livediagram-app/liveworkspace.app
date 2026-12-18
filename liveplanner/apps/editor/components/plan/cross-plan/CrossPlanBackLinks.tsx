'use client';

// A card's Linked From Other Plans section (docs/specs/026-plan/item-types.md "Back-links"): the cards of other plans
// whose Card fields link here, as this plan's room records them, each read through its own plan's briefs with the
// reader's own access, so a row shows only to someone who can open both plans, and never for a linking card in the
// Trash or archived. Pressing a row opens that card in its plan, in a new tab. Not drawn when there is no row to show.
import type { BackLink, CardBrief } from '@liveplanner/api-schema';
import { lucideExternalLink } from '@liveworkspace/icons/lucide';
import { Chip, CheckIcon, lucideGlyph } from '@liveplanner/ui';
import { useEffect, useId, useState } from 'react';
import { fetchBackLinks } from '../../../lib/api/card-briefs';
import type { ItemsScope } from '../../../lib/api/items';
import { crossPlanCardHref } from '../../../lib/card-address';
import { ACCENT_TEXT, accentVars } from '../plan-palette';
import { PlanTypeGlyph } from '../plan-type-glyph';
import { briefsOf, wantBriefs } from './brief-store';
import { useBriefsVersion } from './useCrossPlanBriefs';

const OpenIcon = lucideGlyph(lucideExternalLink, 12);

// `briefsOf`, keyed by the store's version so a render reads it again whenever the store changes.
const briefsAt = (plan: string, _version: number) => briefsOf(plan);

type Row = { link: BackLink; card: CardBrief; planName: string };

export function CrossPlanBackLinks({
  scope,
  itemId,
}: {
  scope: ItemsScope | null | undefined;
  itemId: string;
}) {
  const headingId = useId();
  const [links, setLinks] = useState<readonly BackLink[]>([]);
  const ownerId = scope?.ownerId ?? '';
  const projectId = scope?.projectId;
  const shareCode = scope?.shareCode ?? null;
  const tabId = scope?.tabId ?? null;
  // Read as the card opens, and again when the window comes back into focus. A tab-scoped session reads none (the
  // door answers only a whole-plan reader).
  useEffect(() => {
    if (!projectId || tabId) return undefined;
    let live = true;
    const read = () =>
      void fetchBackLinks({ ownerId, projectId, shareCode, tabId: null }, itemId).then((l) => {
        if (live) setLinks(l);
      });
    read();
    window.addEventListener('focus', read);
    return () => {
      live = false;
      window.removeEventListener('focus', read);
      setLinks([]);
    };
  }, [ownerId, projectId, shareCode, tabId, itemId]);
  // Each linking plan's cards, wanted in the brief store while they show.
  useEffect(() => {
    const byPlan = new Map<string, string[]>();
    for (const l of links) byPlan.set(l.plan, [...(byPlan.get(l.plan) ?? []), l.item]);
    const releases = [...byPlan].map(([plan, ids]) => wantBriefs(ownerId, plan, ids));
    return () => releases.forEach((r) => r());
  }, [links, ownerId]);
  // The store's version is read into the rows below: the store is mutable, so without it the React Compiler keeps the
  // rows it drew before the briefs arrived and the section never shows.
  const version = useBriefsVersion();
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const link of links) {
    const briefs = briefsAt(link.plan, version);
    const card = briefs?.status === 'ok' ? briefs.cards.get(link.item) : undefined;
    const key = `${link.plan} ${link.item}`;
    if (!card || card.trashed || card.archived || seen.has(key)) continue;
    seen.add(key);
    rows.push({ link, card, planName: briefs!.name });
  }
  if (!rows.length) return null;
  return (
    <section aria-labelledby={headingId} data-back-links="" className="mb-8">
      <h3
        id={headingId}
        className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100"
      >
        Linked From Other Plans
        <Chip className="bg-slate-100 px-1.5 text-[11px] font-medium tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          {rows.length}
        </Chip>
      </h3>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900/40">
        {rows.map(({ link, card, planName }) => {
          const type = briefsOf(link.plan)?.types.get(card.type);
          const status = card.column;
          return (
            <li key={`${link.plan} ${link.item}`}>
              <a
                href={crossPlanCardHref(link.plan, card.id)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Linked from ${card.ref} ${card.title} in ${planName}${status ? `, ${status}` : ''}${card.done ? ', done' : ''} (opens in a new tab)`}
                className="group flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 pointer-coarse:py-3 dark:hover:bg-slate-800/60 dark:focus-visible:bg-slate-800/60"
              >
                {type ? (
                  <span className={`shrink-0 ${ACCENT_TEXT}`} style={accentVars(type.color)}>
                    <PlanTypeGlyph glyph={type.glyph} size={14} />
                  </span>
                ) : null}
                <span className="shrink-0 text-[12px] tabular-nums text-slate-600 dark:text-slate-400">
                  {card.ref}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
                    {card.title || 'Untitled'}
                  </span>
                  <span className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                    in {planName}
                  </span>
                </span>
                {card.done ? (
                  <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                    <CheckIcon size={13} />
                  </span>
                ) : null}
                {status ? (
                  <span className="max-w-[9rem] shrink-0 truncate rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                    <span className="text-optical-line">{status}</span>
                  </span>
                ) : null}
                <span className="shrink-0 text-slate-400 transition group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-200">
                  <OpenIcon />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
