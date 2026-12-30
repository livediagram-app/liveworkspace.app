// The emoji a preview draws (docs/specs/015-api/mcp-server.md §5 "Fonts"): @liveworkspace/mcp-kit's, and the reaction
// pad's, an element only livediagram has.
import { emojiGlyphsOf as glyphsOf } from '@liveworkspace/mcp-kit/preview-emoji';
import { REACTION_DEFAULT, REACTION_EMOJI, type Element } from '@livediagram/document';

export { previewEmoji } from '@liveworkspace/mcp-kit/preview-emoji';

export const emojiGlyphsOf = (elements: readonly Element[]): string[] =>
  glyphsOf(elements, (el) =>
    el.type === 'shape' && el.shape === 'reaction-pad'
      ? REACTION_EMOJI[el.reaction ?? REACTION_DEFAULT]
      : undefined,
  );
