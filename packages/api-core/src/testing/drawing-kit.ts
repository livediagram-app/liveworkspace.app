import { vi, type Mock } from 'vitest';

// The stored tab and the images' bytes a drawing reads, stood in for: a product's test file puts these in its mocks of
// its own `db` and `media` (`vi.mock` factories can only import), and each test says what they answer.

/** The product's `db`, as a drawing uses it. */
export const drawingDb: Record<'getTabBody' | 'stampTabElementCount' | 'servableImageIds', Mock> = {
  getTabBody: vi.fn(),
  stampTabElementCount: vi.fn(),
  // Placement grants (docs/specs/009-elements/images.md): by default every placed image is servable.
  servableImageIds: vi.fn(async (_env: unknown, _item: string, ids: string[]) => new Set(ids)),
};

type StubImage = {
  arrayBuffer: () => Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
} | null;

/** An image's bytes by its id, or null when it is gone. */
export const imageBytes: Mock = vi.fn();

/** The product's `media`: a client that answers `imageBytes`, or none in an env without its key. */
export const drawingMedia = {
  mediaClient: (env: { MEDIA_KEY?: string }) =>
    env.MEDIA_KEY
      ? {
          bytes: async (id: string) => {
            const object = (await imageBytes(id)) as StubImage;
            if (!object) return null;
            return {
              owner: '',
              contentType: object.httpMetadata?.contentType ?? 'application/octet-stream',
              body: new Response(await object.arrayBuffer()).body,
            };
          },
        }
      : null,
};

export const PNG = {
  arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
  httpMetadata: { contentType: 'image/png' },
};

/** A first tab as `getTabBody` returns it; its count is known unless the test says otherwise. */
export const stored = (data: string, elementCount: number | null = 1) => ({
  id: 't1',
  data,
  elementCount,
});

/** Forgets what the last test arranged. */
export function resetDrawing() {
  vi.clearAllMocks();
  drawingDb.stampTabElementCount.mockResolvedValue(undefined);
  imageBytes.mockResolvedValue(null);
}
