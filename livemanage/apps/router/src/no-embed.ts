// A person can't be embedded anywhere (livemanage/docs/specs/013-workspace/privacy.md), so a pasted share link never
// unfolds: every ask is refused the same way, without asking liveworkspace's previews and without naming the person.
import { OEMBED_PATH } from '@liveworkspace/media/oembed';

export const noEmbed = {
  isOEmbedPath: (pathname: string) => pathname === OEMBED_PATH || pathname === `${OEMBED_PATH}/`,
  oembed: async (): Promise<Response> =>
    Response.json(
      { error: 'not_found' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    ),
};
