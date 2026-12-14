// A template's page backgrounds (docs/specs/008-canvas/canvas-and-palette.md "Templates on pages"):
// always the theme's own (a Theme gradient, an animated background in a theme colouring, or the
// plain paper), never a colour of the template's own, so they follow the theme. Written against the
// Default theme's light half; withBlankPageThemed carries them to the theme the template lands in.
import { getBuiltInTheme } from '@liveknowledge/document';

// The theme every template's backgrounds are written in.
export const TEMPLATE_THEME = getBuiltInTheme(undefined, 'light');
