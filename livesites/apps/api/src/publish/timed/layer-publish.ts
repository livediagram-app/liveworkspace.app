// The one publish a timed change makes (docs/specs/040-publishing/timed-changes.md "The layer"; blueprint
// timed-changes.md "The publish"): the copy the live build kept, with what is up laid over it, built, checked and
// made live. The draft is never read here, so nothing anyone is still working on can go with it. It waits its turn
// behind a publish under way, and never makes live a site that isn't.
import type { Site, TimedPart } from '@livesites/design/site';
import type { BuildSummary } from '@livesites/api-schema/publish';
import { readCopy } from '../kept-copy';
import { inTurn } from '../run-publish';
import { buildChecked, PublishFailure, sendLive, type PublishContext } from '../publish-service';

/** The live build kept no copy: the site has to be published once first. */
export class NoCopy extends PublishFailure {
  constructor() {
    super('not_published', NO_COPY, 409);
  }
}
/** The site isn't live, so there is nothing to lay anything over. */
export class NotLive extends PublishFailure {
  /** Whether support is holding it: it may be live again with nobody here pressing anything. */
  readonly held: boolean;
  constructor(held: boolean) {
    super('not_published', NOT_LIVE, 409);
    this.held = held;
  }
}
export const NO_COPY = 'Publish once first, so this can go live by itself.';
export const NOT_LIVE = 'Your site isn’t live yet';

/** Whether a change could go up now, asked before anything is spent. */
export async function takesChanges(pc: PublishContext): Promise<NoCopy | NotLive | null> {
  const reg = await pc.registry.site(pc.siteId);
  if (reg?.state !== 'live' || !reg.buildId)
    return new NotLive(reg?.state === 'suspended' || reg?.state === 'taken-down');
  return (await readCopy(pc.bucket, pc.siteId, reg.buildId)) ? null : new NoCopy();
}

export type Laid = { buildId: string; base: Site; gone: TimedPart[] };

export async function layerPublish(
  pc: PublishContext,
  input: {
    by: string;
    byName: string | null;
    /** The rule as a chain names it, for the rules' share of the hour. */
    rule: string;
    timed: NonNullable<BuildSummary['timed']>;
    /** What is up once this is done, read at its turn. Null: nothing is left to do. */
    parts: () => Promise<readonly TimedPart[] | null>;
    /** The parts this is about: with none of them on the published site, nothing is published. */
    about?: readonly TimedPart[];
    /** Writes down that it is live, before the next publish has its turn. */
    live: (laid: Laid) => Promise<void>;
  },
): Promise<Laid | null> {
  return inTurn(pc.siteId, async () => {
    const reg = await pc.registry.site(pc.siteId);
    if (reg?.state !== 'live' || !reg.buildId)
      throw new NotLive(reg?.state === 'suspended' || reg?.state === 'taken-down');
    const kept = await readCopy(pc.bucket, pc.siteId, reg.buildId);
    if (!kept) throw new NoCopy();
    const parts = await input.parts();
    if (!parts) return null;
    const built = await buildChecked(pc, reg, undefined, () => {}, { kept, parts });
    const { about } = input;
    if (about?.length && about.every((p) => built.gone.includes(p)))
      return { buildId: '', base: kept.site, gone: built.gone };
    const buildId = await sendLive(
      pc,
      built,
      {
        by: input.by,
        byName: input.byName,
        rule: input.rule,
        kind: 'publish',
        ofBuild: null,
        timed: input.timed,
      },
      () => {},
    );
    const laid: Laid = { buildId, base: kept.site, gone: built.gone };
    await input.live(laid);
    return laid;
  });
}
