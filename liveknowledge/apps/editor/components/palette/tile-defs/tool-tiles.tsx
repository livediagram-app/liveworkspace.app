import {
  lucideStickyNote,
  lucideType,
  lucideLetterText,
  lucideHeading1,
  lucideHeading2,
  lucidePilcrow,
  lucideQuote,
} from '@liveworkspace/icons/lucide';
import { Glyph, Prims } from '@liveknowledge/ui';
import { TILE_GLYPH_PX, type PaletteTileDef } from './types';

// The Write tiles (the text styles and the Sticky Note): one section of the palette tile catalogue,
// joined into PALETTE_TILES by palette-tile-defs.tsx in catalogue order.

// Lucide's sticky-note as its two paths: the note body takes the paper fill, the corner fold does not.
const pathD = (i: number) => {
  const p = lucideStickyNote[i];
  if (p?.t !== 'path') throw new Error('lucideStickyNote: expected a path');
  return p.d;
};
const lucideStickyNotePaths = { body: pathD(0), fold: pathD(1) };

export const TOOL_TILES: PaletteTileDef[] = [
  // --- Tools --------------------------------------------------------------
  // --- Write: the text styles (docs/specs/008-canvas/canvas-and-palette.md "Text styles") ---------------
  {
    id: 'tools:text-title',
    blurb: 'The name at the top of a page',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Title',
    description: 'Title text. Large and bold, left aligned. Double-click to edit.',
    action: { type: 'text', preset: 'title' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideType} />
      </Glyph>
    ),
  },
  {
    id: 'tools:text-subtitle',
    blurb: 'A line under the title',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Subtitle',
    description: 'Subtitle text. A quieter line under a title, left aligned.',
    action: { type: 'text', preset: 'subtitle' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideLetterText} />
      </Glyph>
    ),
  },
  {
    id: 'tools:text-heading',
    blurb: 'Starts a section',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Heading',
    description: 'Heading text. Bold, to start a section, left aligned.',
    action: { type: 'text', preset: 'heading' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideHeading1} />
      </Glyph>
    ),
  },
  {
    id: 'tools:text-subheading',
    blurb: 'Splits a section up',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Subheading',
    description: 'Subheading text. Smaller and bold, within a section, left aligned.',
    action: { type: 'text', preset: 'subheading' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideHeading2} />
      </Glyph>
    ),
  },
  {
    id: 'tools:text-paragraph',
    blurb: 'Body text that wraps',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Paragraph',
    description: 'Paragraph text. Body copy that wraps at its width, left aligned.',
    shortcut: 'T',
    action: { type: 'text', preset: 'paragraph' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucidePilcrow} />
      </Glyph>
    ),
  },
  {
    id: 'tools:text-quote',
    blurb: 'A line worth pulling out',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Quote',
    description: 'Quote text. Italic, to pull a line out of the body, left aligned.',
    dividerAfter: true,
    action: { type: 'text', preset: 'quote' },
    icon: (
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <Prims prims={lucideQuote} />
      </Glyph>
    ),
  },
  {
    id: 'tools:sticky',
    blurb: 'A coloured note card',
    section: 'tools',
    toolGroup: 'write',
    label: 'Add Sticky Note',
    caption: 'Note',
    description: 'Sticky note for short annotations.',
    shortcut: 'N',
    noTint: true,
    action: { type: 'sticky' },
    icon: (
      // The note keeps its paper colour (noTint): Lucide sticky-note, body filled.
      <Glyph size={TILE_GLYPH_PX} units={24}>
        <path d={lucideStickyNotePaths.body} fill="rgb(254 243 199)" />
        <path d={lucideStickyNotePaths.fold} />
      </Glyph>
    ),
  },
];
