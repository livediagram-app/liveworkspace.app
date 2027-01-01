import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';
import { drawingDb, imageBytes, PNG, resetDrawing, stored } from './drawing-kit';

// An item drawn for liveworkspace's previews (liveworkspace/docs/specs/006-media/previews.md): the platform stores and
// serves it, so these pin only the drawing. The tab body, its count stamp and the images' bytes are stood in for
// (`drawing-kit`); the renderer stays real, it's pure.

type DrawOptions = { defer?: (p: Promise<unknown>) => void; appearance?: 'dark' | 'light' };

export function describeDrawing(f: {
  draw: Bound<
    [env: object, item: object, tabId: string | null, opts?: DrawOptions, community?: boolean],
    Promise<string | null>
  >;
  /** The item `d1`, as the product's store answers one. */
  item: object;
  /** A shape the product draws, and one that shows its label (a signpost's is drawn apart in livehuddle). */
  shape: string;
  labelled: string;
  penColourHex: Bound<[name: string, appearance: 'light' | 'dark'], string>;
  PEN_INK: { light: string; dark: string };
  /** Whether a drawing stamps an unknown element count on the tab it parsed (livedocuments and liveknowledge keep the
   *  count on the write). */
  counts: boolean;
  /** Whether a drawing embeds the images it places. liveplanner's draws its placeholder and reads none. */
  images: boolean;
  /** What a tab with pages draws: its first page alone, or every element for a product with no Pages tab any more.
   *  Null for liveplanner, which never had one. */
  pages: 'first' | 'every' | null;
  /** What a Charcoal tab is drawn with once migrated, for a product that still reads one. */
  charcoal: string | null;
  /** The two canvases, for a product whose drawing takes the reader's appearance. */
  appearances: { dark: string; light: string } | null;
  /** What its owner's drawing of a comment thread shows, for a product whose drawing knows a Community visit. */
  community: { owner: string; hidden?: string } | null;
}): void {
  // A deploy with the media service, so a drawing inlines its images.
  const ENV = { MEDIA_KEY: 'k' };
  const draw = (
    opts: DrawOptions & { tabId?: string | null; community?: boolean } = {},
  ): Promise<string | null> =>
    f.draw(
      ENV,
      f.item,
      opts.tabId ?? null,
      opts.defer ? { defer: opts.defer } : {},
      opts.community ?? false,
    );
  // A one-shape first tab, in the on-disk `tabs.data` shape (the body minus its id and name).
  const TAB_DATA = JSON.stringify({
    elements: [{ id: 'e1', type: 'shape', shape: f.shape, x: 0, y: 0, width: 100, height: 80 }],
  });

  describe('an item drawn', () => {
    beforeEach(resetDrawing);

    it('draws the first tab, or the one asked for', async () => {
      drawingDb.getTabBody.mockResolvedValue(stored(TAB_DATA));
      expect(await draw()).toContain('<svg');
      expect(drawingDb.getTabBody).toHaveBeenLastCalledWith(ENV, 'd1');
      await draw({ tabId: 't2' });
      expect(drawingDb.getTabBody).toHaveBeenLastCalledWith(ENV, 'd1', 't2');
    });

    it('draws nothing for an empty item', async () => {
      drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [] }), 0));
      expect(await draw()).toBeNull();
    });

    it('draws nothing for an item with no tabs, or a body it cannot read', async () => {
      drawingDb.getTabBody.mockResolvedValue(null);
      expect(await draw()).toBeNull();
      drawingDb.getTabBody.mockResolvedValue(stored('not json'));
      expect(await draw()).toBeNull();
    });

    describe.runIf(f.counts)('with an element count to keep', () => {
      // The lazy backfill: a tab stored before the count existed gets it from this parse, so an old empty item is asked
      // for at most once.
      // The lazy backfill (migration 0059): a tab stored before the count existed gets it from this parse,
      // so an old empty item is asked for at most once.
      it('records an unknown count from the body it parsed, empty or drawn', async () => {
        drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [] }), null));
        expect(await draw()).toBeNull();
        expect(drawingDb.stampTabElementCount).toHaveBeenCalledWith(ENV, 't1', 0);
        drawingDb.getTabBody.mockResolvedValue(stored(TAB_DATA, null));
        expect(await draw()).toContain('<svg');
        expect(drawingDb.stampTabElementCount).toHaveBeenLastCalledWith(ENV, 't1', 1);
      });

      it('writes nothing for a count already known, or a body it cannot count', async () => {
        drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [] }), 0));
        await draw();
        drawingDb.getTabBody.mockResolvedValue(stored('not json', null));
        expect(await draw()).toBeNull();
        expect(drawingDb.stampTabElementCount).not.toHaveBeenCalled();
      });

      it('hands the count stamp to `defer`, and a failed stamp never fails the drawing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [] }), null));
        drawingDb.stampTabElementCount.mockRejectedValue(new Error('d1 busy'));
        const deferred: Promise<unknown>[] = [];
        expect(await draw({ defer: (p) => deferred.push(p) })).toBeNull();
        expect(deferred).toHaveLength(1);
        await deferred[0];
        expect(warn).toHaveBeenCalledWith(
          '[thumbnail] count stamp failed',
          expect.objectContaining({ tabId: 't1' }),
        );
      });
    });

    describe.runIf(f.images)('with images', () => {
      it('embeds a referenced image as a base64 data URL', async () => {
        const tabData = JSON.stringify({
          elements: [
            { id: 'e1', type: 'image', x: 0, y: 0, width: 100, height: 80, imageId: 'img-1' },
          ],
        });
        drawingDb.getTabBody.mockResolvedValue(stored(tabData));
        imageBytes.mockImplementation(async (key: string) => (key === 'img-1' ? PNG : null));

        const out = await draw();

        expect(out).toContain('<image');
        // btoa of bytes [1,2,3,4] is "AQIDBA==".
        expect(out).toContain('data:image/png;base64,AQIDBA==');
        expect(out).not.toContain('stroke-dasharray="4 4"'); // not the placeholder
      });

      it('keeps the placeholder when the referenced image is gone, or there is no media service', async () => {
        const tabData = JSON.stringify({
          elements: [
            { id: 'e1', type: 'image', x: 0, y: 0, width: 100, height: 80, imageId: 'gone' },
          ],
        });
        drawingDb.getTabBody.mockResolvedValue(stored(tabData));

        const out = await draw();
        expect(out).toContain('stroke-dasharray="4 4"'); // dashed placeholder
        expect(out).not.toContain('<image');
        expect(await f.draw({}, f.item, null)).toContain('stroke-dasharray="4 4"');
      });

      // An id the item may not serve (docs/specs/009-elements/images.md, "Placement grants")
      // is never read and keeps the placeholder.
      it('keeps the placeholder for an image the item may not serve, without reading it', async () => {
        const tabData = JSON.stringify({
          elements: [
            { id: 'e1', type: 'image', x: 0, y: 0, width: 100, height: 80, imageId: 'foreign' },
          ],
        });
        drawingDb.getTabBody.mockResolvedValue(stored(tabData));
        drawingDb.servableImageIds.mockResolvedValueOnce(new Set());
        imageBytes.mockResolvedValue(PNG);

        const out = await draw();

        expect(drawingDb.servableImageIds).toHaveBeenCalledWith(ENV, 'd1', ['foreign']);
        expect(imageBytes).not.toHaveBeenCalledWith('foreign');
        expect(out).toContain('stroke-dasharray="4 4"');
        expect(out).not.toContain('<image');
      });
    });

    describe.runIf(f.pages)('a tab with pages', () => {
      const A4 = { orientation: 'portrait', size: 'a4', kind: 'infographic' };
      const PICTURE = 'b'.repeat(32);
      const ON_FIRST = 'c'.repeat(32);
      const ON_SECOND = 'd'.repeat(32);
      const labelled = { type: 'shape', shape: f.labelled, y: 40, width: 100, height: 80 };
      const image = { type: 'image', y: 200, width: 100, height: 80 };
      // Two A4 pages side by side (the second starts past the first's 794px width), each with a labelled shape and an
      // image; the first page has a picture background.
      const tabData = JSON.stringify({
        opensIn: 'pages',
        pages: [
          {
            id: 'p1',
            ...A4,
            background: { fill: { kind: 'image', imageId: PICTURE, tone: '#336699' } },
          },
          { id: 'p2', ...A4 },
        ],
        elements: [
          { ...labelled, id: 'a', x: 40, label: 'Cover' },
          { ...image, id: 'ia', x: 40, imageId: ON_FIRST },
          { ...labelled, id: 'b', x: 2000, label: 'Later' },
          { ...image, id: 'ib', x: 2000, imageId: ON_SECOND },
        ],
      });

      beforeEach(() => {
        imageBytes.mockResolvedValue(PNG);
        drawingDb.getTabBody.mockResolvedValue(stored(tabData, 4));
      });

      describe.runIf(f.pages === 'first')('as its first page', () => {
        it('draws the first page alone, at its own size', async () => {
          const out = (await draw())!;
          expect(out).toContain('Cover');
          expect(out).not.toContain('Later');
          // The page's own frame, not the bounds of everything on the canvas, nor the grid of every page.
          expect(out).toMatch(/^<svg [^>]*width="794" height="1123"/);
        });

        it("reads only the first page's images, its picture background among them", async () => {
          await draw();
          const read = imageBytes.mock.calls.map(([key]) => key as string);
          expect(read).toEqual(expect.arrayContaining([ON_FIRST, PICTURE]));
          expect(read).not.toContain(ON_SECOND);
        });

        it('skips a malformed stored page rather than failing the drawing', async () => {
          const parsed = JSON.parse(tabData) as { pages: unknown[] };
          drawingDb.getTabBody.mockResolvedValue(
            stored(JSON.stringify({ ...parsed, pages: [null, 5, ...parsed.pages] })),
          );
          const out = (await draw())!;
          expect(out).toContain('Cover');
          expect(out).not.toContain('Later');
        });

        it('draws the first page for one tab too', async () => {
          const tabImage = (await draw({ tabId: 't1' }))!;
          expect(tabImage).toContain('Cover');
          expect(tabImage).not.toContain('Later');
        });
      });

      it.runIf(f.pages === 'every')(
        "draws every element, as a Diagram tab draws, and reads only the elements' images",
        async () => {
          imageBytes.mockResolvedValue(PNG);
          drawingDb.getTabBody.mockResolvedValue(stored(tabData, 4));
          const out = (await draw())!;
          expect(out).toContain('Cover');
          expect(out).toContain('Later');
          const read = imageBytes.mock.calls.map(([key]) => key as string);
          expect(read).toEqual(expect.arrayContaining([ON_FIRST, ON_SECOND]));
          expect(read).not.toContain(PICTURE);
        },
      );
    });

    // Retired schemes (docs/specs/011-theme/retired-schemes.md): the drawing parses `tabs.data` itself, so it runs the
    // same stored-tab migration as every other read.
    it.runIf(f.charcoal)('renders the migrated tab, not the colours Charcoal baked', async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      drawingDb.getTabBody.mockResolvedValue(
        stored(
          JSON.stringify({
            theme: 'charcoal',
            backgroundColor: '#2b2b33',
            patternColor: '#636373',
            elements: [
              {
                id: 'e1',
                type: 'shape',
                shape: f.shape,
                x: 0,
                y: 0,
                width: 100,
                height: 80,
                fillColor: '#2c2c33',
              },
            ],
          }),
        ),
      );
      const out = await draw();
      expect(out).not.toContain('#2c2c33');
      expect(out).not.toContain('#2b2b33');
      expect(out).toContain(f.charcoal!);
    });

    // Stock colours are first-class: a drawing draws a colour stored by name in its version for the page, on any tab.
    it('draws Blue and Ink by name in the light page version', async () => {
      const shape = { type: 'shape', shape: f.shape, x: 0, y: 0, width: 100, height: 80 };
      drawingDb.getTabBody.mockResolvedValue(
        stored(
          JSON.stringify({
            elements: [
              { ...shape, id: 'e1', penColour: 'blue' },
              { ...shape, id: 'e2', x: 200, penColour: 'ink' },
            ],
          }),
          2,
        ),
      );
      const out = await draw();
      expect(out).toContain(f.penColourHex('blue', 'light'));
      expect(out).toContain(f.PEN_INK.light);
    });

    // The preview the Explorer asks for is the tab as a person in their appearance sees it, whichever half the last save
    // stored.
    describe.runIf(f.appearances)('in the reader’s appearance', () => {
      const ink = {
        id: 'e1',
        type: 'shape',
        shape: f.shape,
        x: 0,
        y: 0,
        width: 100,
        height: 80,
        penColour: 'ink',
      };

      it('draws a Default tab stored light on the dark canvas in dark', async () => {
        drawingDb.getTabBody.mockResolvedValue(stored(JSON.stringify({ elements: [ink] })));
        const out = await f.draw(ENV, f.item, null, { appearance: 'dark' });
        expect(out).toContain(`fill="${f.appearances!.dark}"`);
        expect(out).toContain(f.PEN_INK.dark);
      });

      it('draws a Default tab stored dark on the light canvas in light, and as stored with none', async () => {
        drawingDb.getTabBody.mockResolvedValue(
          stored(JSON.stringify({ backgroundColor: f.appearances!.dark, elements: [ink] })),
        );
        const light = await f.draw(ENV, f.item, null, { appearance: 'light' });
        expect(light).toContain(`fill="${f.appearances!.light}"`);
        expect(light).toContain(f.PEN_INK.light);
        expect(await f.draw(ENV, f.item, null, {})).toContain(`fill="${f.appearances!.dark}"`);
      });
    });

    // docs/specs/025-community/community.md "Viewing a post's item": a drawing through the post's link is drawn from the
    // redacted tab, so a comment thread and its people never reach the public card image.
    describe.runIf(f.community)('for a Community post', () => {
      const comment = {
        id: 'm1',
        text: 'Secret launch plan',
        authorId: 'user_jane',
        authorName: 'Jane Doe',
        authorColor: '#0ea5e9',
        createdAt: 1,
      };
      const COMMENTED = JSON.stringify({
        elements: [
          {
            id: 'c1',
            type: 'shape',
            shape: 'comment-pin',
            x: 0,
            y: 0,
            width: 260,
            height: 200,
            commentThread: { comments: [comment] },
          },
          {
            id: 'e1',
            type: 'shape',
            shape: f.labelled,
            x: 300,
            y: 0,
            width: 100,
            height: 80,
            label: 'Public box',
          },
        ],
      });

      it('draws without the conversation, on any tab', async () => {
        drawingDb.getTabBody.mockResolvedValue(stored(COMMENTED, 2));
        const owners = await draw();
        expect(owners).toContain(f.community!.owner);
        if (f.community!.hidden) expect(owners).not.toContain(f.community!.hidden);

        const community = await draw({ community: true });
        // The rest of the board still draws (labels wrap, so one word of it).
        expect(community).toContain('Public');
        expect(community).not.toContain('Secret launch plan');
        expect(community).not.toContain('Jane Doe');
        expect(await draw({ tabId: 't1', community: true })).not.toContain('Secret launch plan');
      });
    });
  });
}
