'use client';

// Send to Plan for elements (each app's docs/specs/013-workspace/send-to-plan.md "What it sends"): a selection's words,
// one card each or one with a checklist, sent from Send To's Plan tile (liveworkspace/docs/specs/004-index/send-to.md),
// and livehuddle's Send All. Its glyph is liveplanner's logo.
import { BrandMark } from '@liveworkspace/brand';
import { canSendHere, sendFromHere, type SendNoun } from './send-to-plan-entry';

/** Send to Plan's glyph, at a menu row's size: liveplanner's logo (owner, 2026-11-23), as Send to Diagram wears
 *  livediagram's. */
export function SendToPlanMenuIcon({ size = 16 }: { size?: number }) {
  return <BrandMark app="liveplanner" className="shrink-0" style={{ width: size, height: size }} />;
}

type Sendable = { id: string; type: string; label?: unknown };
type Placed = Sendable & { x?: number; y?: number };

/** An element's words to send: its label, trimmed. */
export const elementWords = (el: Sendable): string =>
  typeof el.label === 'string' ? el.label.trim() : '';

/** What the picker calls an element of this type. */
export const elementNoun = (type: string): SendNoun =>
  type === 'sticky' ? 'sticky' : type === 'shape' ? 'shape' : 'element';

/** A selection's Send to Plan: each element with words, one card each or a checklist. */
export function sendElements(targets: readonly Sendable[]): void {
  const withWords = targets.filter((t) => elementWords(t) !== '');
  const one = withWords.length === 1 ? withWords[0] : undefined;
  sendFromHere(
    'element',
    one
      ? elementNoun(one.type)
      : withWords.every((t) => t.type === 'sticky')
        ? 'stickies'
        : 'elements',
    withWords.map((t) => ({ elementId: t.id, text: elementWords(t) })),
  );
}

/** Whether a selection holds anything to send. */
export const canSendElements = (targets: readonly Sendable[]): boolean =>
  canSendHere() && targets.some((t) => elementWords(t) !== '');

/**
 * A tab menu's Send All (livehuddle's docs/specs/013-workspace/send-to-plan.md): every sticky on the tab with words, in
 * reading order (top to bottom, then left to right), or null when there is none or this session cannot send.
 */
export function sendAllStickies(tabId: string, elements: readonly Placed[]): (() => void) | null {
  const stickies = elements
    .filter((e) => e.type === 'sticky' && elementWords(e) !== '')
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  if (stickies.length === 0 || !canSendHere()) return null;
  return () =>
    sendFromHere(
      'element',
      stickies.length === 1 ? 'sticky' : 'stickies',
      stickies.map((t) => ({ elementId: t.id, text: elementWords(t) })),
      tabId,
    );
}
