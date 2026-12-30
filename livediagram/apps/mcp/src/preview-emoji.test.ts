import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { emojiGlyphsOf } from './preview-emoji';

const box = { x: 0, y: 0, width: 80, height: 80 };
const el = (id: string, extra: object) => ({ id, type: 'shape', ...box, ...extra }) as Element;

// @liveworkspace/mcp-kit tests the emoji it fetches and draws; here, the elements livediagram adds.
describe('preview emoji', () => {
  it('finds the emoji a tab draws: stickers, emoji icons and reaction pads, once each', () => {
    expect(
      emojiGlyphsOf([
        el('a', { shape: 'sticker', stickerId: 'emoji-thumbs-up' }),
        el('b', { shape: 'icon', iconId: 'emoji-thumbs-up' }),
        el('c', { shape: 'icon', iconId: 'clock' }),
        el('d', { shape: 'reaction-pad', reaction: 'applause' }),
        el('e', { shape: 'reaction-pad' }),
        el('f', { shape: 'square' }),
        { id: 'g', type: 'text', ...box, label: '🚀' },
      ]),
    ).toEqual(['👍', '👏', '🎉']);
  });
});
