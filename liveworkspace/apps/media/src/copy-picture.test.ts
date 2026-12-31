// One picture copied into another gallery (copy-picture.ts), at its edges: what lands at the same moment, a store that
// fails part way. Never a row without its bytes, never bytes without a row.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { copyPicture } from './copy-picture';
import { galleryFrom } from './own-space/gallery';
import { getImage } from './images';
import { world, type World } from './picture-moves/testing';

let w: World;
beforeEach(() => {
  w = world();
});
const copy = async (id: string, maxBytes: number | null = null) =>
  copyPicture(
    w.env,
    w.env.MEDIA!,
    'livediagram.app',
    (await getImage(w.env, id))!,
    galleryFrom('team:t', null, null),
    {
      maxBytes,
    },
  );

describe('copying a picture', () => {
  it('answers the one that landed there with the same bytes meanwhile', async () => {
    const id = w.picture('user_a', [], 'same');
    let raced = '';
    const put = w.env.MEDIA!.put.bind(w.env.MEDIA!);
    vi.spyOn(w.env.MEDIA!, 'put').mockImplementation(async (...args) => {
      raced = w.picture('team:t', [], 'same');
      return put(...(args as Parameters<typeof put>)) as never;
    });
    expect(await copy(id)).toBe(raced);
    expect(w.objects.size).toBe(2);
  });

  it('leaves no bytes behind when there is no room, or the row fails', async () => {
    const id = w.picture('user_a', []);
    expect(await copy(id, 5)).toBe('full');
    w.sql.exec("CREATE TRIGGER no BEFORE INSERT ON images BEGIN SELECT RAISE(FAIL, 'down'); END");
    await expect(copy(id)).rejects.toThrow('down');
    expect([...w.objects.keys()]).toEqual([id]);
  });
});
