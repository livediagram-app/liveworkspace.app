// Send To, livediagram's side (liveworkspace/docs/specs/004-index/send-to.md; docs/specs/013-workspace/send-to-plan.md
// "What it sends", send-to-knowledge.md): what the element menu, the selection menu and a read-only session's toolbar
// button hand the dialog. Its Plan tile opens Make Plan Cards' preview for two or more shapes or stickies with words,
// as the selection's one way to a plan (make-plan-cards.md "Where"), else the shared picker; its Knowledge Base tile
// and its Slide Deck and Infographic read this app's capture of the selection, its frames and arrows included.
import type { Element } from '@livediagram/document';
import { canSendKnowledgeHere } from '@liveworkspace/workbench/components/send-to-knowledge/send-to-knowledge-entry';
import type { SendToAsk } from '@liveworkspace/workbench/components/send-to/send-to-entry';
import { captureSelected } from '@/lib/knowledge-send';
import { canMakePlanCards, openMakePlanCards } from '@/lib/plan-cards/make-entry';
import { countPlanShapes } from '@/lib/plan-cards/read-shapes';

/** The dialog's ask for these elements, read as Send To is pressed. */
export function sendToAsk(elements: readonly Element[]): SendToAsk {
  const ids = elements.map((e) => e.id);
  // countPlanShapes stops at the second shape, so a large selection costs two hits, not a walk.
  const makeCards = canMakePlanCards() && countPlanShapes(elements, 2) >= 2;
  return {
    elements,
    ...(makeCards ? { plan: () => openMakePlanCards({ only: ids }) } : {}),
    ...(canSendKnowledgeHere() ? { knowledge: () => captureSelected(ids) } : {}),
  };
}
