// What a field metric's tile shows (docs/specs/026-plan/plan-views.md "Field metrics"): a field widget's summary
// (fieldSummaryOf, the measure a board's field widget reads) as a metric tile's hero figure, the line under it and its
// picture, for each view. Pure: MetricTile draws it in a Dashboard slot, metricTileArt in an export, and Add to Slot's
// Fields cards preview it.
import type { FieldWidgetView } from '@liveplanner/items';
import { fieldNumberText, type CategoryValue, type FieldSummary } from './field-widget-stats';
import type { MetricBar, MetricModel } from './metric-tile-model';
import { OVERDUE_RED, PHASE_COLOURS } from './phase-colours';
import { percentDone } from './widget-stats';

const SOON_AMBER = '#d97706';
// A value's colour when its field gives none (a Choice option with no colour of its own, a text value).
const VALUE_COLOURS = ['#3b82f6', '#8b5cf6', '#14b8a6', '#f59e0b', '#ec4899', '#22c55e', '#64748b'];

export const fallbackValueColour = (value: CategoryValue, index: number): string =>
  value.color ?? VALUE_COLOURS[index % VALUE_COLOURS.length]!;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// The line under a number's figure: how many of the field's cards hold a value.
const heldLine = (filled: number, cards: number) =>
  filled === cards
    ? `Across ${plural(cards, 'card', 'cards')}`
    : `${filled} of ${plural(cards, 'card', 'cards')} with a value`;

export const FIELD_NO_VALUES: MetricModel = { hero: '–', line: 'No values yet', visual: null };

export function fieldMetricModel(
  view: FieldWidgetView,
  summary: FieldSummary | undefined,
  // A category value's colour (a Choice option's, a label's, a person's own); the editor passes the board pill's.
  colourOf: (value: CategoryValue, index: number) => string = fallbackValueColour,
): MetricModel {
  if (!summary || summary.filled === 0) return FIELD_NO_VALUES;
  switch (summary.shape) {
    case 'number': {
      const s = summary;
      const text = (n: number) => fieldNumberText(s, n);
      const average = s.sum / s.filled;
      const held = heldLine(s.filled, s.cards);
      switch (view) {
        case 'sum':
          return { hero: text(s.sum), line: held, visual: null };
        case 'average':
          return { hero: text(average), unit: 'avg', line: held, visual: null };
        case 'range':
          return { hero: text(s.min), unit: `to ${text(s.max)}`, line: held, visual: null };
        case 'stars': {
          const scale = s.scale ?? 5;
          return {
            hero: average.toFixed(1),
            unit: `of ${scale}`,
            line: held,
            visual: { kind: 'ring', pct: Math.round((average / scale) * 100) },
          };
        }
        default:
          // Spread: the cards counted, and how many fall in each eighth of the range.
          return {
            hero: String(s.filled),
            unit: s.filled === 1 ? 'card' : 'cards',
            line: `From ${text(s.min)} to ${text(s.max)}`,
            visual: { kind: 'columns', counts: [...s.bins] },
          };
      }
    }
    case 'category': {
      const rows: MetricBar[] = summary.values.map((v, i) => ({
        key: v.key,
        label: v.label,
        count: v.count,
        color: colourOf(v, i),
      }));
      const top = summary.values[0]!;
      const total = rows.reduce((n, r) => n + r.count, 0);
      if (view === 'donut') {
        const share = Math.round((top.count / Math.max(1, total)) * 100);
        return {
          hero: String(share),
          unit: '%',
          // A card with several values counts under each, so the share is then of the values picked, not of the cards.
          line: `${top.label}, of ${total === summary.filled ? '' : `${total} picks on `}${plural(summary.filled, 'card', 'cards')}`,
          visual: { kind: 'split', parts: rows, total },
        };
      }
      return {
        hero: String(top.count),
        unit: top.label,
        line: `${plural(rows.length, 'value', 'values')} over ${plural(summary.filled, 'card', 'cards')}`,
        visual: { kind: 'bars', rows, total },
      };
    }
    case 'ticked': {
      const pct = percentDone(summary.ticked, summary.total);
      return {
        hero: `${summary.ticked}/${summary.total}`,
        unit: 'ticked',
        line: `${pct}% done`,
        tone: summary.total && summary.ticked === summary.total ? PHASE_COLOURS.done : undefined,
        visual: { kind: 'ring', pct },
      };
    }
    case 'date': {
      if (view === 'timeline')
        return {
          hero: String(summary.ahead),
          unit: 'in 4 weeks',
          line: `${summary.overdue} overdue`,
          visual: {
            kind: 'columns',
            counts: [...summary.weeks],
            colors: [OVERDUE_RED, SOON_AMBER],
          },
        };
      const { overdue, soon } = summary;
      return {
        hero: String(overdue),
        unit: 'overdue',
        line: overdue + soon ? `${soon} due in the next 7 days` : 'Nothing due in the next 7 days',
        tone: overdue ? OVERDUE_RED : undefined,
        visual:
          overdue + soon
            ? {
                kind: 'split',
                parts: [
                  { key: 'overdue', label: 'Overdue', count: overdue, color: OVERDUE_RED },
                  { key: 'soon', label: 'Due soon', count: soon, color: SOON_AMBER },
                ],
                total: overdue + soon,
              }
            : null,
      };
    }
  }
}
