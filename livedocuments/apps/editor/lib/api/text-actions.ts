// AI on selected text's call (docs/specs/007-editor/ai-text-actions.md; blueprint "Interfaces and contracts"):
// `POST /api/text-actions` with the selected words as rich text, answered with the new words. A refusal the api names
// throws a TextActionRefusal carrying its fixed words (and, for a key that failed, whose key and how, for the source
// line); anything else throws as a failure the card says in its own words. Aborted with its signal on a cancel.
import { readAiKeyFailure, type AiKeyFailure } from '@liveworkspace/ai/key-failure';
import {
  TEXT_ACTION_ERRORS,
  TEXT_ACTIONS_PATH,
  type TextActionError,
  type TextActionRequest,
  type TextActionResponse,
} from '@livedocuments/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from './core';

export class TextActionRefusal extends Error {
  readonly status: number;
  readonly code: TextActionError;
  // `ai_key_failed`: whose key failed and how (never the key).
  readonly aiKey: AiKeyFailure | null;
  constructor(status: number, code: TextActionError, message: string, aiKey: AiKeyFailure | null) {
    super(message);
    this.name = 'TextActionRefusal';
    this.status = status;
    this.code = code;
    this.aiKey = aiKey;
  }
}

const isCode = (v: unknown): v is TextActionError =>
  typeof v === 'string' && (TEXT_ACTION_ERRORS as readonly string[]).includes(v);

async function refusalOf(res: Response): Promise<TextActionRefusal | null> {
  const body = (await res
    .clone()
    .json()
    .catch(() => null)) as { error?: unknown; message?: unknown } | null;
  if (!body || !isCode(body.error) || typeof body.message !== 'string') return null;
  return new TextActionRefusal(res.status, body.error, body.message, readAiKeyFailure(body));
}

/** Asks for the new words as `accountId` (their account's token rides apiHeaders). */
export async function runTextAction(
  accountId: string,
  request: TextActionRequest,
  signal: AbortSignal,
): Promise<TextActionResponse> {
  const res = await apiFetch(`${API_BASE}/${TEXT_ACTIONS_PATH}`, {
    method: 'POST',
    headers: await apiHeaders(accountId, { body: true }),
    body: JSON.stringify(request),
    signal,
  });
  if (!res.ok) {
    const refusal = await refusalOf(res);
    if (refusal) throw refusal;
  }
  return expectOk<TextActionResponse>(res, 'ai text action');
}
