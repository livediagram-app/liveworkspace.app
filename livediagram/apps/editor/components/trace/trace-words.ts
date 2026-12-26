// Trace's words (docs/specs/008-canvas/trace.md "The view", "Routes between two boxes", "Copy as List"): how a box is
// named, the summary line, and the plain text Copy as List puts on the clipboard.

import type { Element } from '@livediagram/document';
import type {
  TraceDirection,
  TraceHit,
  TraceRoute,
} from '@liveworkspace/element-model/trace-graph';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { kindLabel } from '@/lib/element-names';

/** The longest a name runs in the view before it is cut with an ellipsis. */
export const TRACE_NAME_MAX = 40;

/** A box's whole name: its label on one line, or its kind for a box with none ("Square (no label)"). */
export function traceName(el: Element): string {
  const label = 'label' in el && typeof el.label === 'string' ? el.label : '';
  const line = label.replace(/\s+/g, ' ').trim();
  return line || `${kindLabel(el)} (no label)`;
}

/** A name cut to TRACE_NAME_MAX with an ellipsis, for the view. */
export function shortName(name: string): string {
  return name.length > TRACE_NAME_MAX ? `${cutText(name, TRACE_NAME_MAX - 1).trimEnd()}…` : name;
}

const quoted = (name: string) => `"${name}"`;

export const boxesWord = (n: number) => `${n} ${n === 1 ? 'box' : 'boxes'}`;
export const stepsWord = (n: number) => `${n} ${n === 1 ? 'step' : 'steps'}`;
const routesWord = (n: number) => `${n} ${n === 1 ? 'route' : 'routes'}`;

/** The summary line for a traced box (`name` is cut already). */
export function traceSummary(
  name: string,
  direction: TraceDirection,
  upstream: number,
  downstream: number,
): string {
  const who = quoted(name);
  if (direction === 'downstream')
    return downstream ? `${who} affects ${boxesWord(downstream)}` : `Nothing depends on ${who}`;
  if (direction === 'upstream')
    return upstream ? `${who} depends on ${boxesWord(upstream)}` : `${who} depends on nothing`;
  if (!upstream && !downstream) return `${who} has no arrows to other boxes`;
  const on = upstream ? `depends on ${boxesWord(upstream)}` : 'depends on nothing';
  const affects = downstream ? `affects ${downstream}` : 'affects nothing';
  return `${who} ${on} and ${affects}`;
}

/** The summary line for the routes between two boxes. */
export function routesSummary(
  first: string,
  second: string,
  way: 'forward' | 'back' | 'none',
  count: number,
): string {
  if (way === 'none') return `No route between ${quoted(first)} and ${quoted(second)}`;
  if (way === 'back')
    return `Nothing runs from ${quoted(first)} to ${quoted(second)}. ${routesWord(count)} ${count === 1 ? 'runs' : 'run'} back.`;
  return `${routesWord(count)} from ${quoted(first)} to ${quoted(second)}${count > 1 ? ', shortest first' : ''}`;
}

/** The line under a capped list of routes. */
export const routesCappedNote = (count: number) => `Showing the first ${routesWord(count)}.`;

/** A route as it reads on its row and on the clipboard: "Web → API → Payments". */
export const routeLine = (names: readonly string[]) => names.join(' → ');

type NameOf = (id: string) => string;

const hitLines = (hits: readonly TraceHit[], nameOf: NameOf) =>
  hits.map((h) => `- ${nameOf(h.id)} (${stepsWord(h.steps)})`);

/** What Copy as List puts on the clipboard for a traced box: the summary, then each box with its steps, in groups for
 *  Both. Names whole. */
export function traceCopyText(
  root: string,
  direction: TraceDirection,
  upstream: readonly TraceHit[],
  downstream: readonly TraceHit[],
  nameOf: NameOf,
): string {
  const head = traceSummary(nameOf(root), direction, upstream.length, downstream.length);
  const one = direction === 'downstream' ? downstream : direction === 'upstream' ? upstream : null;
  if (one) return (one.length ? [`${head}:`, ...hitLines(one, nameOf)] : [head]).join('\n');
  const lines = [head];
  if (upstream.length)
    lines.push('', `Depends on ${boxesWord(upstream.length)}:`, ...hitLines(upstream, nameOf));
  if (downstream.length)
    lines.push('', `Affects ${boxesWord(downstream.length)}:`, ...hitLines(downstream, nameOf));
  return lines.join('\n');
}

/** What Copy as List puts on the clipboard for a chosen route. */
export function routeCopyText(route: TraceRoute, nameOf: NameOf): string {
  const names = route.boxIds.map(nameOf);
  return `Route from ${quoted(names[0]!)} to ${quoted(names[names.length - 1]!)}: ${routeLine(names)}`;
}
