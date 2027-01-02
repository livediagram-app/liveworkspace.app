import { fileOf } from '@liveworkspace/files';
import type { Item } from '@liveworkspace/index-client';

/** The item as the host's thumbnail asks for it, its picture's own version in place of the item's (a rename never fetches
 *  it again); null for a file with no picture, which is never asked for. Any other item is itself. */
export function pictured(item: Item): Item | null {
  const file = fileOf(item);
  if (!file) return item;
  return file.thumb === undefined ? null : { ...item, updatedAt: file.thumb };
}
