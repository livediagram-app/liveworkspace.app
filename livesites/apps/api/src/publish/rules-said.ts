// What the site's rules last did, for the panel and a connected section (docs/specs/040-publishing/publishing.md
// "Publishing by a rule"): every stopped publish nothing has gone live since, one for each rule and the newest first,
// and the last publish connected content made. Kept by rule-publish.ts and site-publish-kit.ts.
import type { PublishStatus, StoppedPublish } from '@livesites/api-schema/publish';
import { STOPPED, STOPPED_SHOWN_MAX } from './constants';
import { metaGet, metaUnder } from './publish-schema';

export async function rulesSaid(
  db: D1Database,
): Promise<Pick<PublishStatus, 'stopped' | 'republished'>> {
  const [stops, republished] = await Promise.all([
    metaUnder(db, STOPPED),
    metaGet(db, 'republished'),
  ]);
  const stopped = stops
    .map((value) => JSON.parse(value) as StoppedPublish)
    .sort((a, b) => b.at - a.at)
    .slice(0, STOPPED_SHOWN_MAX);
  return {
    ...(stopped.length ? { stopped } : {}),
    ...(republished
      ? { republished: JSON.parse(republished) as NonNullable<PublishStatus['republished']> }
      : {}),
  };
}
