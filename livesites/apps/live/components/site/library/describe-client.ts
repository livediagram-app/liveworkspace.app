'use client';
// Where describing with AI reaches the api (docs/specs/030-site/site-ai.md): an Editor's session sends its words to
// `POST /api/site-ai`, which builds the model's request itself. Anyone else has no sender, and the field is not drawn.
import { useCallback } from 'react';
import type { SiteAiPurpose } from '@livesites/api-schema';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { apiSiteAi } from '@/lib/api/site-ai';
import { useSite } from '../useSite';

/** One description: the words in, the model's reply out (already read once by the api). */
export type DescribeSend = (words: string, signal: AbortSignal) => Promise<string>;

/** The sender for `purpose` in this session, or null when it may not describe (not an Editor, or no site yet open). */
export function useDescribeSender(purpose: SiteAiPurpose): DescribeSend | null {
  const ctx = useOptionalEditorContext();
  const { canEdit } = useSite();
  const designId = ctx?.designId ?? null;
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const send = useCallback<DescribeSend>(
    (words, signal) => apiSiteAi(ownerId!, { designId: designId!, purpose, words }, signal),
    [ownerId, designId, purpose],
  );
  return canEdit && designId && ownerId ? send : null;
}
