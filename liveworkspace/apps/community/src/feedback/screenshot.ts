// The screenshot's home (liveworkspace/docs/specs/007-community/feedback.md "Sending"): stored through the media
// service before anything is forwarded, as liveplanner's picture, owned by the Feedback plan's owner and uploaded for
// that plan, so the service keeps it while the card places it and the board shows it to the plan's owner and team.
// Over the MEDIA binding when the Worker has one (a fetch to the service's route on this zone would stall).
import { accountsFetch } from '@liveworkspace/auth-client';
import type { FeedbackScreenshot } from '@liveworkspace/feedback';
import { createMediaClient, imageDimensions, sniffImageType } from '@liveworkspace/media';
import type { Env } from '../env';

export type StoredScreenshot =
  | { ok: true; id: string }
  // `invalid`: the bytes are not the picture their type says; `failed`: the service did not take it.
  | { ok: false; reason: 'invalid' | 'failed'; status?: number };

export async function storeScreenshot(
  env: Pick<Env, 'MEDIA' | 'MEDIA_URL'>,
  media: { key: string; owner: string },
  planId: string,
  shot: FeedbackScreenshot,
  bytes: Uint8Array,
): Promise<StoredScreenshot> {
  if (sniffImageType(bytes) !== shot.type) return { ok: false, reason: 'invalid' };
  const size = imageDimensions(bytes, shot.type);
  if (!size) return { ok: false, reason: 'invalid' };
  const client = createMediaClient({
    app: 'liveplanner.app',
    key: media.key,
    url: env.MEDIA_URL,
    ...(env.MEDIA ? { fetch: accountsFetch(env.MEDIA) } : {}),
  });
  const answer = await client.upload({
    owner: media.owner,
    bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    contentType: shot.type,
    byteSize: bytes.byteLength,
    width: size.width,
    height: size.height,
    originalName: shot.type === 'image/png' ? 'feedback.png' : 'feedback.webp',
    document: planId,
  });
  if (!answer.ok) return { ok: false, reason: 'failed', status: answer.status };
  return { ok: true, id: answer.value.image.id };
}
