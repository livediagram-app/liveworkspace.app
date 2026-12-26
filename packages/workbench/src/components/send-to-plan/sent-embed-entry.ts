// What a send from an article's writing made, embedded back under its words (liveworkspace/docs/specs/004-index/
// send-to-plan.md "The selection menu"; liveknowledge's links-and-embeds.md "What a send made", Work Tracker 1619). An
// app that keeps it (liveknowledge) registers what to do with the file a send went to; the selection menu and the page
// toolbar hand a send that entry as its `onSent`, and the send's dialog calls it once the send succeeds. A module-level
// relay, as the send entries are: one editor runs per page.
import { cutText } from '@liveworkspace/model-core/text-cut';
import { LIVE_NAME_MAX, type LiveItem, type LiveTab } from '@liveworkspace/element-model/live-item';
import type { LiveEmbedChoice } from '../live-embed/choose-live-embed';

/** The file a send's words went to: its app and id, its name as the send named it, and the tab drawn on, if any. */
export type SentTarget = { item: LiveItem; name: string; tab?: LiveTab };

/** Told once a send succeeds, with the file it went to. */
export type OnSent = (target: SentTarget) => void;

/** The app's embed of a send's file, under the block `blockId` of the writing `flow`. */
export type SentEmbedEntry = (flow: string, blockId: string, target: SentTarget) => void;

let entry: SentEmbedEntry | null = null;

/** Registers the app's entry (null takes it away); answers the unregister. */
export function setSentEmbedEntry(next: SentEmbedEntry | null): () => void {
  entry = next;
  return () => {
    if (entry === next) entry = null;
  };
}

/** The `onSent` a send from this writing's block hands its dialog, or undefined where nothing is embedded back. */
export function sentEmbedOf(
  flow: string | null | undefined,
  blockId: string | null | undefined,
): OnSent | undefined {
  const e = entry;
  if (!e || !flow || !blockId) return undefined;
  return (target) => e(flow, blockId, target);
}

/** The live embed's choice for a send's file (withLiveEmbedChoice): its link, its name within the cap, its tab. */
export function sentEmbedChoice(target: SentTarget): LiveEmbedChoice {
  return {
    liveItem: target.item,
    liveName: cutText(target.name.trim(), LIVE_NAME_MAX) || 'Untitled',
    ...(target.tab ? { liveTab: target.tab } : {}),
  };
}
