// The copy of the site each publish keeps beside its build (docs/specs/040-publishing/timed-changes.md "The layer";
// blueprint timed-changes.md "The kept copy"): the site as it was published, before anything was laid over it, with
// what its connected sections and media held at that moment. A timed change is laid over this and never over the
// draft, so nobody's unfinished edits are ever read. Under `_host/`, which the host never serves (it holds where a
// form's answers go), and gone with its build's files.
import type { MediaState, Site } from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';
import type { ShownSources } from '../connected/source-check';

type KeptMedia = {
  gone?: string[];
  tabOnly?: string[];
  refuses?: string[];
  posters?: Readonly<Record<string, string>>;
};
export type KeptCopy = {
  v: 1;
  site: Site;
  connected: Record<string, ConnectedContent>;
  /** The pictures that content draws, and those of them from the web. */
  pictures: string[];
  webPictures: string[];
  media: KeptMedia;
  captions: Record<string, { sha: string }>;
  badge: boolean;
  shown: ShownSources;
};

const keyOf = (siteId: string, buildId: string) =>
  `sites/${siteId}/${buildId}/_host/published.json`;

export const keptMedia = (state: MediaState): KeptMedia => ({
  ...(state.gone?.size ? { gone: [...state.gone] } : {}),
  ...(state.tabOnly?.size ? { tabOnly: [...state.tabOnly] } : {}),
  ...(state.refuses?.size ? { refuses: [...state.refuses] } : {}),
  ...(state.posters ? { posters: state.posters } : {}),
});

export const mediaOfKept = (kept: KeptMedia, fileHref: MediaState['fileHref']): MediaState => ({
  gone: new Set(kept.gone),
  tabOnly: new Set(kept.tabOnly),
  refuses: new Set(kept.refuses),
  posters: kept.posters ?? {},
  ...(fileHref ? { fileHref } : {}),
});

export const keepCopy = (bucket: R2Bucket, siteId: string, buildId: string, copy: KeptCopy) =>
  bucket.put(keyOf(siteId, buildId), JSON.stringify(copy), {
    httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: 'no-store' },
  });

/** The copy a build kept; null for one published before copies were, or whose files are gone. */
export async function readCopy(
  bucket: R2Bucket,
  siteId: string,
  buildId: string,
): Promise<KeptCopy | null> {
  const object = await bucket.get(keyOf(siteId, buildId));
  if (!object) return null;
  try {
    const copy = JSON.parse(await object.text()) as KeptCopy;
    return copy.v === 1 ? copy : null;
  } catch {
    return null;
  }
}
