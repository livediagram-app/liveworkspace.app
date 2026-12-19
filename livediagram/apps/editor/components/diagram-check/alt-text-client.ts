// Diagram Check's Write with AI (docs/specs/008-canvas/diagram-check.md "Alt text"): the picture read with the
// person's own access and scaled to at most ALT_PICTURE_MAX_EDGE as a JPEG, then the api asked for its words. A
// refusal the api names throws an AiRefusal with its fixed words; anything else is a failure said in the tool's own.
import { aiRefusalOf } from '@liveworkspace/ask/ai-turns';
import {
  AI_ALT_TEXT_ERRORS,
  ALT_PICTURE_MAX_EDGE,
  CLIENT_HEADER,
  type AiAltTextRequest,
  type AiAltTextResponse,
} from '@livediagram/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from '@/lib/api/core';
import { apiFetchImageBlob } from '@/lib/api/images';

const JPEG_QUALITY = 0.82;

export type AltTextWho = {
  ownerId: string;
  documentId: string;
  tabId: string;
  shareCode: string | null;
  teamId: string | null;
};

/** The picture as a JPEG data URL no larger than ALT_PICTURE_MAX_EDGE on its longest side, or null. */
export async function pictureForAi(blob: Blob, doc: Document = document): Promise<string | null> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, ALT_PICTURE_MAX_EDGE / Math.max(bitmap.width, bitmap.height, 1));
  const canvas = doc.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // A cut-out's clear parts read as white, as the page under it most often is.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  return url.startsWith('data:image/jpeg;base64,') ? url : null;
}

/** Asks the api for a description of the tab, or of the picture `imageId`. */
export async function writeAltText(
  who: AltTextWho,
  target: { kind: 'tab' } | { kind: 'image'; imageId: string },
): Promise<string> {
  let body: AiAltTextRequest;
  if (target.kind === 'image') {
    const blob = await apiFetchImageBlob(who.ownerId, target.imageId, {
      documentId: who.documentId,
      shareCode: who.shareCode,
    });
    const picture = blob ? await pictureForAi(blob) : null;
    if (!picture) throw new Error('picture unreadable');
    body = { target: 'image', picture, teamId: who.teamId };
  } else body = { target: 'tab', teamId: who.teamId };
  const res = await apiFetch(
    `${API_BASE}/documents/${who.documentId}/tabs/${encodeURIComponent(who.tabId)}/ai-alt-text`,
    {
      method: 'POST',
      headers: await apiHeaders(who.ownerId, {
        share: who.shareCode,
        body: true,
        extra: { [CLIENT_HEADER]: 'editor' },
      }),
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    const refusal = await aiRefusalOf(res, AI_ALT_TEXT_ERRORS);
    if (refusal) throw refusal;
  }
  return (await expectOk<AiAltTextResponse>(res, 'write a description')).text;
}
