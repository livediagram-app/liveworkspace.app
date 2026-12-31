// POST /api/documents/<id>/tabs/<tabId>/delta: the editor's tab save sent as the element ops since a base copy
// (docs/specs/006-document/delta-saves.md; blueprint "Behaviour and state"). The whole tab is rebuilt from the stored
// copy and the ops, proved by a digest to be exactly the tab the editor holds, and saved through the whole-tab save's
// own path (@liveworkspace/api-kit/tab-delta-door, every product's). Anything that does not line up is refused
// `409 delta_refused`, and the editor saves the tab whole.

import { answerTabDelta } from '@liveworkspace/api-kit/tab-delta-door';
import { applyElementOps, type Element, type ElementOp } from '@livedocuments/document';
import { elementsForReader } from '../comments';
import { getTab } from '../db';
import { badRequest, json } from '../responses';
import type { TabSaveDocument } from '../db/tab-save-document';
import { readBody, type DocumentRouteContext } from './context';
import { writeTabSave } from './tab-put-route';

// The caller has passed the whole-tab save's doors: not a token, and the edit gate for this tab.
export async function handleTabDelta(
  ctx: DocumentRouteContext,
  saving: TabSaveDocument,
  tabId: string,
  owner: string,
): Promise<Response> {
  const read = await readBody(ctx);
  if (read instanceof Response) return read;
  const seen = (elements: Element[]) => elementsForReader(elements, owner, saving.ownerId);
  return answerTabDelta({
    body: read,
    idKey: 'documentId',
    itemId: saving.id,
    tabId,
    readStored: () => getTab(ctx.env, saving.id, tabId),
    // The editor's ops are over the copy it was handed, so they are proved over that copy: the stored one as this saver
    // reads it. `write` still gets the stored tab itself, whose comment authors it puts back.
    apply: (elements: Element[], ops) => applyElementOps(seen(elements), ops as ElementOp[]),
    write: async (tab, stored) => {
      const saved = await writeTabSave(ctx, saving, tabId, owner, tab, { stored });
      return saved instanceof Response ? saved : { ...saved, elements: seen(saved.elements) };
    },
    badRequest,
    json,
  });
}
