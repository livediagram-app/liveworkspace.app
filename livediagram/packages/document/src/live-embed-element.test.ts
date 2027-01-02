// A live embed's stored fields (liveworkspace/docs/specs/004-index/live-embeds.md "Security", "Snapshots"): the link
// and snapshot checked on every element, and an export drawing the snapshot, never the file.
import { COARSE_PICTURE, SHARP_PICTURE } from '@liveworkspace/model-core/testing/pictures';
import { describe, expect, it } from 'vitest';
import { createVideo } from './factories';
import { describeBoxedExport } from './svg-render-describe';
import { elementValidationIssue } from './validate';
import { isElementFieldName } from './element-fields';

const POSTER = COARSE_PICTURE;
const live = (over: Record<string, unknown> = {}) => ({
  ...createVideo(0, 0, 'live'),
  liveItem: { app: 'liveplanner', itemId: 'p1' },
  liveName: 'Roadmap',
  livePoster: POSTER,
  ...over,
});

describe('a live embed element', () => {
  it('stores its link and snapshot', () => {
    for (const field of ['liveItem', 'liveName', 'livePoster'])
      expect(isElementFieldName('video', field)).toBe(true);
    expect(elementValidationIssue(live())).toBeNull();
    expect(elementValidationIssue(createVideo(0, 0, 'live'))).toBeNull();
  });

  it('refuses a link with a share code, another app, a long name or a picture that is not a raster', () => {
    expect(
      elementValidationIssue(live({ liveItem: { app: 'liveplanner', itemId: 'p1', code: 'x' } }))
        ?.field,
    ).toBe('liveItem');
    expect(
      elementValidationIssue(live({ liveItem: { app: 'livehuddle', itemId: 'p1' } }))?.field,
    ).toBe('liveItem');
    expect(elementValidationIssue(live({ liveName: 'x'.repeat(201) }))?.field).toBe('liveName');
    expect(
      elementValidationIssue(live({ livePoster: 'data:image/svg+xml;base64,PHN2Zz4=' }))?.field,
    ).toBe('livePoster');
  });

  it('exports as the file’s own picture when the export was given it, else its coarse one', () => {
    const given = (id: string) => (id === 'live:p1' ? SHARP_PICTURE : undefined);
    expect(describeBoxedExport(live() as never, { resolveImageHref: given }).shape).toMatchObject({
      kind: 'image',
      href: SHARP_PICTURE,
    });
    // A page's thumbnail resolves ids to addresses, which an export must not hold.
    expect(
      describeBoxedExport(live() as never, { resolveImageHref: (id) => `/api/images/${id}` }).shape,
    ).toMatchObject({ href: POSTER });
  });

  it('never draws a stored picture that is not coarse', () => {
    const shape = describeBoxedExport(live({ livePoster: SHARP_PICTURE }) as never).shape;
    expect(JSON.stringify(shape)).not.toContain(SHARP_PICTURE);
  });

  it('exports as its snapshot picture, or its plain card without one', () => {
    expect(describeBoxedExport(live() as never).shape).toMatchObject({
      kind: 'image',
      href: POSTER,
    });
    const plain = describeBoxedExport(live({ livePoster: undefined }) as never).shape;
    expect(plain).not.toMatchObject({ kind: 'image', href: POSTER });
  });
});
