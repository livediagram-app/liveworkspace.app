'use client';

// A cross-plan Card field's bit on a card face (docs/specs/026-plan/item-types.md "Card fields across plans" "On the
// card face"): its cards' refs, the first three then "+N", once their briefs are read; "1 card in another plan" when
// the reader can't open that plan. Nothing while the first read is out.
import type { CustomFieldDef } from '@liveplanner/items';
import { CUSTOM_KIND_ICONS } from '../CustomFieldKindParts';
import { MetaPill } from '../plan-card-parts';
import type { PlanPalette } from '../plan-palette';
import { useCrossPlanBriefs } from './useCrossPlanBriefs';

const SHOWN = 3;

export function crossPlanFaceText(
  briefs: ReturnType<typeof useCrossPlanBriefs>,
  ids: readonly string[],
): string | null {
  if (!ids.length || !briefs) return null;
  if (briefs.status === 'unreadable')
    return `${ids.length} ${ids.length === 1 ? 'card' : 'cards'} in another plan`;
  const refs = ids.map(
    (id) => briefs.cards.get(id)?.ref ?? (briefs.missing.has(id) ? 'Missing card' : null),
  );
  if (refs.every((r) => r === null)) return null;
  const read = refs.filter((r): r is string => r !== null);
  const more = read.length - SHOWN;
  return `${read.slice(0, SHOWN).join(' ')}${more > 0 ? ` +${more}` : ''}`;
}

export function CrossPlanFacePill({
  def,
  ids,
  ownerId,
  palette,
}: {
  def: CustomFieldDef;
  ids: readonly string[];
  ownerId: string;
  palette: PlanPalette;
}) {
  const briefs = useCrossPlanBriefs(ownerId, def.linkPlan, ids);
  const text = crossPlanFaceText(briefs, ids);
  if (!text) return null;
  const where = briefs?.status === 'ok' && briefs.name ? ` in ${briefs.name}` : '';
  return (
    <MetaPill palette={palette} label={`${def.label}: ${text}${where}`}>
      <span className="flex [&_svg]:h-[11px] [&_svg]:w-[11px]">{CUSTOM_KIND_ICONS.card}</span>
      <span aria-hidden className="max-w-[10rem] truncate tabular-nums">
        {text}
      </span>
    </MetaPill>
  );
}
