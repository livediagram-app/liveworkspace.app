// Remove Background on a site's pictures (docs/specs/004-interface-design/site-editor.md "Right panel", Remove
// Background): the swap remembers the original, as one change; Restore Background swaps back; a picture changed
// meanwhile is left as it is; the cut-out is a new gallery picture, or an Offline site's own.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveProps, type Site, type SiteNode } from '@livesites/design/site';
import { blankSite } from '@livesites/templates/site';
import {
  removeBackgroundRun,
  setRemoveBackgroundRun,
} from '@liveworkspace/workbench/lib/remove-background/remove-background-store';

const { addImageFileForSite, apiFetchImageBlob, apiFetchPictureLink, fitSitePicture } = vi.hoisted(
  () => ({
    addImageFileForSite: vi.fn(),
    apiFetchImageBlob: vi.fn(),
    apiFetchPictureLink: vi.fn(),
    fitSitePicture: vi.fn(),
  }),
);
vi.mock('@/lib/upload-image', async (orig) => ({
  ...(await orig<typeof import('@/lib/upload-image')>()),
  addImageFileForSite,
}));
vi.mock('@/lib/api/images', () => ({ apiFetchImageBlob, apiFetchPictureLink }));
vi.mock('./fit-site-picture', () => ({ fitSitePicture }));
vi.mock('@liveworkspace/workbench/lib/remove-background/run-cutout', () => ({
  readEstimateMs: () => 1000,
  runCutout: async () => ({ png: new Blob(['png']), width: 4, height: 3, how: 'key' }),
}));

import {
  cutoutKey,
  cutsOut,
  placeCutout,
  readSitePicture,
  removeSiteBackground,
  restorePicture,
  stillShows,
  type PictureAt,
} from './site-cutout';

const ORIGINAL = '/api/images/orig?d=site-1';
const CUT = '/api/images/cut?d=site-1';

function siteWith(node: SiteNode): Site {
  const site = blankSite('Shop');
  return {
    ...site,
    sections: [
      {
        id: 'sec',
        pageId: site.pages[0]!.id,
        kind: 'custom',
        root: { id: 'root', type: 'section', props: {}, children: [node] },
      } as Site['sections'][number],
    ],
  };
}
const image = (props: SiteNode['props'], overrides?: SiteNode['overrides']): SiteNode => ({
  id: 'img',
  type: 'image',
  props,
  ...(overrides ? { overrides } : {}),
});
const nodeOf = (site: Site) => site.sections[0]!.root.children![0]!;
const at = (over: Partial<PictureAt> = {}): PictureAt => ({
  sectionId: 'sec',
  nodeId: 'img',
  slot: 'picture',
  bp: 'desktop',
  ...over,
});

afterEach(() => {
  vi.clearAllMocks();
  setRemoveBackgroundRun(null);
});

describe('which pictures cut out', () => {
  it("offers it for the editor's own, an Offline site's and a link's picture, never built-in art", () => {
    expect(cutsOut(ORIGINAL)).toBe(true);
    expect(cutsOut('data:image/png;base64,AAAA')).toBe(true);
    expect(cutsOut('https://example.com/logo.png')).toBe(true);
    expect(cutsOut(undefined)).toBe(false);
    expect(cutsOut('http://example.com/logo.png')).toBe(false);
    expect(cutsOut('javascript:alert(1)')).toBe(false);
  });

  it('keys a run by node, picture and breakpoint', () => {
    expect(cutoutKey(at())).toBe('site:img:picture:desktop');
    expect(cutoutKey(at({ slot: 'background', bp: 'phone' }))).toBe('site:img:background:phone');
  });
});

describe('the swap', () => {
  it('puts the cut-out in place, remembering the original, and Restore brings it back', () => {
    const site = siteWith(image({ src: ORIGINAL, alt: 'Mug' }));
    const cut = placeCutout(site, at(), ORIGINAL, CUT);
    expect(nodeOf(cut).props).toMatchObject({ src: CUT, originalSrc: ORIGINAL, alt: 'Mug' });
    const back = restorePicture(cut, at());
    expect(nodeOf(back).props).toEqual({ src: ORIGINAL, alt: 'Mug' });
  });

  it('keeps a background picture in its own fields', () => {
    const site = siteWith(image({ bgSrc: ORIGINAL, bgMedia: 'picture' }));
    const cut = placeCutout(site, at({ slot: 'background' }), ORIGINAL, CUT);
    expect(nodeOf(cut).props).toMatchObject({ bgSrc: CUT, bgOriginalSrc: ORIGINAL });
    expect(nodeOf(cut).props.src).toBeUndefined();
    expect(nodeOf(restorePicture(cut, at({ slot: 'background' }))).props).toEqual({
      bgSrc: ORIGINAL,
      bgMedia: 'picture',
    });
  });

  it("writes a breakpoint's own picture as its override", () => {
    const site = siteWith(
      image({ src: 'https://example.com/wide.jpg' }, { phone: { src: ORIGINAL } }),
    );
    const cut = placeCutout(site, at({ bp: 'phone' }), ORIGINAL, CUT);
    expect(nodeOf(cut).props.src).toBe('https://example.com/wide.jpg');
    expect(resolveProps(nodeOf(cut), 'phone')).toMatchObject({ src: CUT, originalSrc: ORIGINAL });
  });

  it('leaves a picture that changed meanwhile, or one already cut out, as it is', () => {
    const changed = siteWith(image({ src: '/api/images/other?d=site-1' }));
    expect(stillShows(changed, at(), ORIGINAL)).toBe(false);
    expect(placeCutout(changed, at(), ORIGINAL, CUT)).toBe(changed);
    const already = siteWith(image({ src: ORIGINAL, originalSrc: '/api/images/first?d=site-1' }));
    expect(placeCutout(already, at(), ORIGINAL, CUT)).toBe(already);
    const gone = siteWith(image({ src: ORIGINAL }));
    expect(placeCutout(gone, at({ nodeId: 'nope' }), ORIGINAL, CUT)).toBe(gone);
    expect(restorePicture(gone, at())).toBe(gone);
  });
});

describe('reading a picture', () => {
  it("reads the editor's own with the person's token, and a link's through the api", async () => {
    apiFetchImageBlob.mockResolvedValue(new Blob(['a']));
    apiFetchPictureLink.mockResolvedValue(new Blob(['b']));
    await readSitePicture('owner', ORIGINAL);
    expect(apiFetchImageBlob).toHaveBeenCalledWith('owner', 'orig', { siteId: 'site-1' });
    await readSitePicture('owner', 'https://example.com/logo.png');
    expect(apiFetchPictureLink).toHaveBeenCalledWith('owner', 'https://example.com/logo.png');
  });
});

describe('removeSiteBackground', () => {
  const run = (site: Site, commit = vi.fn()) => {
    let current = site;
    commit.mockImplementation((fn: (s: Site) => Site) => (current = fn(current)));
    return {
      done: removeSiteBackground({
        at: at(),
        src: ORIGINAL,
        alt: 'Mug.jpg',
        ownerId: 'owner',
        siteId: 'site-1',
        site: () => current,
        commit,
      }),
      current: () => current,
      commit,
    };
  };

  it('keeps the cut-out as a new gallery picture and swaps it in, shown on the card', async () => {
    apiFetchImageBlob.mockResolvedValue(new Blob(['orig']));
    addImageFileForSite.mockResolvedValue({ image: { id: 'cut', width: 4, height: 3 } });
    const r = run(siteWith(image({ src: ORIGINAL })));
    expect(removeBackgroundRun()).toMatchObject({
      elementId: 'site:img:picture:desktop',
      inline: true,
    });
    expect(await r.done).toBe(true);
    const file = addImageFileForSite.mock.calls[0]![2] as File;
    expect(file.name).toBe('Mug (no background).png');
    expect(file.type).toBe('image/png');
    expect(r.commit).toHaveBeenCalledTimes(1);
    expect(nodeOf(r.current()).props).toMatchObject({ src: CUT, originalSrc: ORIGINAL });
  });

  it("keeps an Offline site's cut-out in itself, with its transparency", async () => {
    apiFetchImageBlob.mockResolvedValue(new Blob(['orig']));
    addImageFileForSite.mockResolvedValue({ image: { id: 'data:image/png;base64,QQ==' } });
    fitSitePicture.mockResolvedValue('data:image/webp;base64,QQ==');
    const r = run(siteWith(image({ src: ORIGINAL })));
    await r.done;
    expect(fitSitePicture).toHaveBeenCalledWith('data:image/png;base64,QQ==', { alpha: true });
    expect(nodeOf(r.current()).props.src).toBe('data:image/webp;base64,QQ==');
  });

  it('says why when the picture cannot be read, and changes nothing', async () => {
    apiFetchImageBlob.mockResolvedValue(null);
    const r = run(siteWith(image({ src: ORIGINAL })));
    expect(await r.done).toBe(false);
    expect(r.commit).not.toHaveBeenCalled();
    expect(removeBackgroundRun()).toMatchObject({
      kind: 'ended',
      inline: true,
      message: "Couldn't read this picture. Try again.",
    });
  });
});
