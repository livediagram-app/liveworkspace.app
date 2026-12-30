// A Cards section drawn (docs/specs/050-connected-content/connected-content.md "Cards"; blueprint
// model-and-render.md "Drawing"): a liveplanner plan's cards in its Show, each slot showing the field the link maps
// to it (`resolveSlots`), sorted and cut to the link's count at draw time so changing them reads nothing again.
// Read-only: a done card's tick is drawn, never a control. No script, no inline handler.
import {
  resolveSlots,
  SHOW_SLOTS,
  type CardSlot,
  type ConnectedCard,
  type ConnectedCardField,
  type ConnectedCards,
} from '@liveworkspace/connected-content';
import type { ConnectedCtx } from './connected-html';
import { connectedSrc, noticeHtml, siteDate } from './connected-html';
import { escapeHtml } from './render-html';
import type { SectionSource } from './types';

type CardsSource = Extract<SectionSource, { kind: 'cards' }>;

/** What one draw knows: the fields, the field each slot shows, and how to read a card's slot. */
type Drawn = {
  fields: Map<string, ConnectedCardField>;
  slots: Record<CardSlot, string>;
  ctx: ConnectedCtx;
};

const NUMERIC = new Set(['number', 'percent', 'rating']);

const isoOf = (v: string) => v.slice(0, 10);
const dateMs = (v: string) => Date.parse(`${isoOf(v)}T00:00:00Z`);

/** A slot's raw value on a card, or undefined. */
function raw(d: Drawn, card: ConnectedCard, slot: CardSlot): string | string[] | undefined {
  const id = d.slots[slot];
  if (!id) return undefined;
  const v = card.values[id];
  if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) return undefined;
  return v;
}

/** A slot's value written as the site shows it, or '' when it has none. */
function words(d: Drawn, card: ConnectedCard, slot: CardSlot): string {
  const v = raw(d, card, slot);
  if (v === undefined) return '';
  const field = d.fields.get(d.slots[slot]);
  const kind = field?.kind;
  if (kind === 'checkbox') return v === 'true' ? (field?.label ?? '') : '';
  if (kind === 'date' || kind === 'datetime') {
    const ms = typeof v === 'string' ? dateMs(v) : Number.NaN;
    return Number.isFinite(ms) ? siteDate(ms) : '';
  }
  const list = Array.isArray(v) ? v : [v];
  if (slot === 'badge') return list[0] ?? '';
  const text = list.join(', ');
  if (slot === 'subtitle' && kind && NUMERIC.has(kind) && field)
    return `${field.label}: ${text}${kind === 'percent' ? '%' : ''}`;
  if (slot === 'body') return text.length > 400 ? `${text.slice(0, 399).trimEnd()}…` : text;
  return text;
}

const titleOf = (d: Drawn, card: ConnectedCard) => words(d, card, 'title') || 'Untitled';

function timeHtml(d: Drawn, card: ConnectedCard, cls: string): string {
  const v = raw(d, card, 'date');
  const text = words(d, card, 'date');
  if (!text || typeof v !== 'string') return '';
  return `<time class="${cls}" datetime="${escapeHtml(isoOf(v))}">${escapeHtml(text)}</time>`;
}

const badgeHtml = (d: Drawn, card: ConnectedCard) => {
  const b = words(d, card, 'badge');
  return b ? `<span class="ls-cx-badge">${escapeHtml(b)}</span>` : '';
};

const spanOf = (cls: string, text: string, tag = 'span') =>
  text ? `<${tag} class="${cls}">${escapeHtml(text)}</${tag}>` : '';

function pictureHtml(d: Drawn, card: ConnectedCard, cls: string): string {
  const v = raw(d, card, 'picture');
  const address = Array.isArray(v) ? v[0] : v;
  const src = address ? connectedSrc(address, d.ctx.editor) : null;
  if (!src) return '';
  return `<figure class="${cls}"><img src="${escapeHtml(src)}" alt="${escapeHtml(titleOf(d, card))}" loading="lazy" decoding="async"></figure>`;
}

/** The cards in the link's order, cut to its count. Hide Done Cards is the read's, and kept here too, so a read made
 *  before it was ticked draws the same. */
function ordered(source: CardsSource, d: Drawn, cards: readonly ConnectedCard[]): ConnectedCard[] {
  const list = source.hideDone ? cards.filter((c) => !c.done) : [...cards];
  const by = (slotOrField: string, desc = false) => {
    const val = (c: ConnectedCard) => {
      const v = c.values[slotOrField];
      return typeof v === 'string' ? v : '';
    };
    list.sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (!x && !y) return 0;
      if (!x) return 1;
      if (!y) return -1;
      return desc ? (x < y ? 1 : x > y ? -1 : 0) : x < y ? -1 : x > y ? 1 : 0;
    });
  };
  switch (source.sort) {
    case 'title':
      list.sort((a, b) =>
        titleOf(d, a).localeCompare(titleOf(d, b), 'en', { sensitivity: 'base' }),
      );
      break;
    case 'date':
      if (d.slots.date) by(d.slots.date);
      break;
    case 'newest':
      by('createdAt', true);
      break;
    case 'changed':
      by('updatedAt', true);
      break;
  }
  return source.count > 0 ? list.slice(0, source.count) : list;
}

/** The cards grouped by column, in the columns' order; a column with none is left out. */
function groups(content: ConnectedCards, cards: readonly ConnectedCard[]) {
  const out: { name: string; done: boolean; cards: ConnectedCard[] }[] = [];
  const known = new Set<string>();
  for (const col of content.columns) {
    known.add(col.status);
    const mine = cards.filter((c) => c.status === col.status);
    if (mine.length) out.push({ name: col.name, done: !!col.done, cards: mine });
  }
  const rest = cards.filter((c) => !known.has(c.status));
  if (rest.length) out.push({ name: 'Other', done: false, cards: rest });
  return out;
}

const countPill = (n: number) =>
  `<span class="ls-cx-count" aria-label="${n} ${n === 1 ? 'card' : 'cards'}">${n}</span>`;

function gridCard(d: Drawn, card: ConnectedCard): string {
  const line =
    spanOf('ls-cx-kc-sub', words(d, card, 'subtitle')) +
    spanOf('ls-cx-price', words(d, card, 'price'), 'strong');
  const meta = badgeHtml(d, card) + timeHtml(d, card, 'ls-cx-kc-date');
  return `<article class="ls-cx-kc">${pictureHtml(d, card, 'ls-cx-kc-pic')}<div class="ls-cx-kc-body">${meta ? `<div class="ls-cx-kc-meta">${meta}</div>` : ''}<h3 class="ls-t-h3">${escapeHtml(titleOf(d, card))}</h3>${line ? `<p class="ls-cx-kc-line">${line}</p>` : ''}${spanOf('ls-cx-kc-text', words(d, card, 'body'), 'p')}</div></article>`;
}

function listRow(d: Drawn, card: ConnectedCard): string {
  const end = words(d, card, 'price')
    ? spanOf('ls-cx-price', words(d, card, 'price'), 'strong')
    : timeHtml(d, card, 'ls-cx-kl-date');
  return `<article class="ls-cx-kl">${pictureHtml(d, card, 'ls-cx-kl-pic')}<div class="ls-cx-kl-main"><h3 class="ls-cx-kl-t">${escapeHtml(titleOf(d, card))}</h3>${spanOf('ls-cx-kl-sub', words(d, card, 'subtitle'), 'p')}${spanOf('ls-cx-kl-text', words(d, card, 'body'), 'p')}</div>${end ? `<div class="ls-cx-kl-end">${end}</div>` : ''}</article>`;
}

function menuHtml(content: ConnectedCards, d: Drawn, cards: readonly ConnectedCard[]): string {
  const gs = groups(content, cards);
  const one = gs.length === 1;
  const items = (list: readonly ConnectedCard[]) =>
    list
      .map((c) => {
        const price = words(d, c, 'price');
        return `<li class="ls-cx-mi"><div class="ls-cx-mi-line"><span class="ls-cx-mi-name">${escapeHtml(titleOf(d, c))}</span>${badgeHtml(d, c)}<span class="ls-cx-mi-dots" aria-hidden="true"></span>${price ? `<span class="ls-cx-mi-price">${escapeHtml(price)}</span>` : ''}</div>${spanOf('ls-cx-mi-words', words(d, c, 'body'), 'p')}</li>`;
      })
      .join('');
  const body = gs
    .map(
      (g) =>
        `<section class="ls-cx-mg">${one ? '' : `<h3 class="ls-cx-mg-h">${escapeHtml(g.name)}</h3>`}<ul class="ls-cx-mg-list">${items(g.cards)}</ul></section>`,
    )
    .join('');
  return `<div class="ls-cx-cards ls-cx-menu${one ? ' ls-cx-menu-one' : ''}">${body}</div>`;
}

function tableHtml(source: CardsSource, d: Drawn, cards: readonly ConnectedCard[]): string {
  const cols = (SHOW_SLOTS.table ?? []).filter((s) => d.slots[s]);
  const numeric = (s: CardSlot) => {
    const k = d.fields.get(d.slots[s])?.kind;
    return s === 'price' || (!!k && (NUMERIC.has(k) || k === 'currency'));
  };
  const head = cols
    .map(
      (s) =>
        `<th scope="col"${numeric(s) ? ' class="ls-num"' : ''}>${escapeHtml(d.fields.get(d.slots[s])?.label ?? s)}</th>`,
    )
    .join('');
  const cell = (c: ConnectedCard, s: CardSlot) => {
    if (s === 'title') return `<th scope="row">${escapeHtml(titleOf(d, c))}</th>`;
    if (s === 'badge') return `<td>${badgeHtml(d, c)}</td>`;
    if (s === 'date') return `<td class="ls-cx-tdate">${timeHtml(d, c, '')}</td>`;
    // A number in a table cell is the number alone: its field heads the column.
    const v = raw(d, c, s);
    const text =
      s === 'subtitle' && numeric(s)
        ? Array.isArray(v)
          ? v.join(', ')
          : (v ?? '')
        : words(d, c, s);
    return `<td${numeric(s) ? ' class="ls-num"' : ''}>${escapeHtml(text)}</td>`;
  };
  const rows = cards.map((c) => `<tr>${cols.map((s) => cell(c, s)).join('')}</tr>`).join('');
  return `<div class="ls-cx-cards ls-cx-twrap" role="region" aria-label="${escapeHtml(source.name || 'Cards')}"${d.ctx.editor ? '' : ' tabindex="0"'}><table class="ls-cx-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function boardHtml(content: ConnectedCards, d: Drawn, cards: readonly ConnectedCard[]): string {
  const cols = groups(content, cards)
    .map((g) => {
      const items = g.cards
        .map((c) => {
          const meta = badgeHtml(d, c) + timeHtml(d, c, 'ls-cx-bc-date');
          return `<li class="ls-cx-bc">${pictureHtml(d, c, 'ls-cx-bc-pic')}<span class="ls-cx-bc-t">${escapeHtml(titleOf(d, c))}</span>${meta ? `<span class="ls-cx-bc-meta">${meta}</span>` : ''}</li>`;
        })
        .join('');
      return `<section class="ls-cx-bcol"><header class="ls-cx-bcol-h"><h3>${escapeHtml(g.name)}</h3>${countPill(g.cards.length)}</header><ul class="ls-cx-bcol-list">${items}</ul></section>`;
    })
    .join('');
  return `<div class="ls-cx-cards ls-cx-board">${cols}</div>`;
}

function remindersHtml(content: ConnectedCards, d: Drawn, cards: readonly ConnectedCard[]): string {
  const body = groups(content, cards)
    .map((g) => {
      const rows = g.cards
        .map((c) => {
          const t = escapeHtml(titleOf(d, c));
          return `<li class="ls-cx-rr${c.done ? ' is-done' : ''}"><span class="ls-cx-tick${c.done ? ' is-done' : ''}" role="img" aria-label="${c.done ? 'Done' : 'Not done'}"></span><span class="ls-cx-rr-t">${c.done ? `<s>${t}</s>` : t}</span>${badgeHtml(d, c)}${timeHtml(d, c, 'ls-cx-rr-date')}</li>`;
        })
        .join('');
      return `<details class="ls-cx-rg" open><summary><span class="ls-cx-rg-h">${escapeHtml(g.name)}</span>${countPill(g.cards.length)}</summary><ul class="ls-cx-rg-list">${rows}</ul></details>`;
    })
    .join('');
  return `<div class="ls-cx-cards ls-cx-rem">${body}</div>`;
}

function agendaHtml(d: Drawn, cards: readonly ConnectedCard[]): string {
  const days = new Map<string, ConnectedCard[]>();
  const none: ConnectedCard[] = [];
  for (const c of cards) {
    const v = raw(d, c, 'date');
    const iso = typeof v === 'string' && Number.isFinite(dateMs(v)) ? isoOf(v) : '';
    if (!iso) none.push(c);
    else days.set(iso, [...(days.get(iso) ?? []), c]);
  }
  const item = (c: ConnectedCard) =>
    `<li class="ls-cx-ai"><div class="ls-cx-ai-head"><h4 class="ls-cx-ai-t">${escapeHtml(titleOf(d, c))}</h4>${badgeHtml(d, c)}</div>${spanOf('ls-cx-ai-sub', words(d, c, 'subtitle'), 'p')}${spanOf('ls-cx-ai-text', words(d, c, 'body'), 'p')}</li>`;
  const day = (head: string, list: readonly ConnectedCard[]) =>
    `<section class="ls-cx-day"><h3 class="ls-cx-day-h">${head}</h3><ul class="ls-cx-day-list">${list.map(item).join('')}</ul></section>`;
  const out = [...days.keys()].sort().map((iso) => {
    const ms = dateMs(iso);
    const date = new Date(ms);
    const head = `<time datetime="${iso}"><span class="ls-cx-day-n">${date.getUTCDate()}</span><span class="ls-cx-day-m">${escapeHtml(siteDate(ms).split(' ').slice(1).join(' '))}</span></time>`;
    return day(head, days.get(iso)!);
  });
  if (none.length) out.push(day('<span class="ls-cx-day-m">No Date</span>', none));
  return `<div class="ls-cx-cards ls-cx-agenda">${out.join('')}</div>`;
}

export function cardsHtml(source: CardsSource, content: ConnectedCards, ctx: ConnectedCtx): string {
  const d: Drawn = {
    fields: new Map(content.fields.map((f) => [f.id, f] as const)),
    slots: resolveSlots(content.fields, source.slots),
    ctx,
  };
  const cards = ordered(source, d, content.cards);
  if (!cards.length) return noticeHtml(`${source.name || 'This plan'} has no cards to show.`);
  switch (source.show) {
    case 'list':
      return `<div class="ls-cx-cards ls-cx-klist">${cards.map((c) => listRow(d, c)).join('')}</div>`;
    case 'menu':
      return menuHtml(content, d, cards);
    case 'table':
      return tableHtml(source, d, cards);
    case 'board':
      return boardHtml(content, d, cards);
    case 'checklist':
      return remindersHtml(content, d, cards);
    case 'agenda':
      return agendaHtml(d, cards);
    default:
      return `<div class="ls-cx-cards ls-cx-kgrid">${cards.map((c) => gridCard(d, c)).join('')}</div>`;
  }
}
