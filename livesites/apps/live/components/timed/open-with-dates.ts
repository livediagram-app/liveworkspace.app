// The three ready-made rules with dates, opened in the timed changes' window with the page in it (docs/specs/
// 013-workspace/automations.md "The screen"): from the Templates gallery and from the places that offer one.
import { SITE_TEMPLATES, timedFormOf } from '@livesites/design/automations';
import { withoutUnasked, type ItemRuleBody } from '@liveworkspace/automations/item';
import { openTimed } from './timed-store';

const WITH_DATES: ReadonlySet<string> = new Set(['holidays', 'sale', 'summer-hours']);

/** Opens one of the three from its rule; false for any other. */
export function openWithDates(id: string, body: ItemRuleBody): boolean {
  const template = WITH_DATES.has(id) ? SITE_TEMPLATES.find((t) => t.id === id) : undefined;
  if (!template) return false;
  const form = timedFormOf(withoutUnasked(body, template.questions))!;
  const hours = form.notice ? undefined : form.parts[0]?.text;
  openTimed({
    kind: 'form',
    form: form.notice ? 'holidays' : 'part',
    name: template.name,
    // The part is the page's to say: its hours where it has some, else the one pressed.
    start: { ...form, parts: [] },
    ...(hours ? { hours } : {}),
  });
  return true;
}
