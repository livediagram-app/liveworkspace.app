import { lucideImage } from '@liveworkspace/icons/lucide';
import { Glyph, Prims } from '@livehuddle/ui';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The Media tiles: one section of the palette tile catalogue,
// joined into PALETTE_TILES by palette-tile-defs.tsx in catalogue order.

export const MEDIA_TILES: PaletteTileDef[] = [
  {
    id: 'tools:image',
    blurb: 'Place an uploaded picture',
    section: 'media',
    label: 'Add Image',
    // Write's third tile (docs/specs/002-project-scope/not-in-livehuddle.md "Images are back"), only where uploads work
    // (`needsImage`). No `9` key.
    description: 'Place a frame, then upload a picture or pick one from your gallery.',
    noTint: true,
    needsImage: true,
    action: { type: 'image' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideImage} />
      </Glyph>
    ),
  },
  {
    id: 'tools:avatar',
    blurb: 'A circular photo of a person',
    section: 'media',
    label: 'Add Avatar',
    description:
      'Avatar. A circular image. Click to drop or drag to size; double-click it to pick / upload a photo.',
    noTint: true,
    needsImage: true,
    action: { type: 'component', kind: 'avatar' },
    icon: (
      <Glyph size={18} units={24}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="9.5" r="3" />
        <path d="M6.5 19a6 6 0 0 1 11 0" />
      </Glyph>
    ),
  },
];
