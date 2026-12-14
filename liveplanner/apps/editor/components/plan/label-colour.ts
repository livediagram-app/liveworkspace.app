// A label's colour: one of the Plan swatches, the same for the same label everywhere it shows, from
// @liveplanner/project (plan-palette.ts) so the api's Inbox card picture paints labels alike.
export { LABEL_COLOURS, labelColour } from '@liveplanner/project';

// A chip tinted by its own colour (set as `--chip`): a 12% tint, inked with 70% of the colour mixed toward the page's
// ink (dark in light mode, white in dark), which reads at 4.5:1 for every swatch. The label chips' look, shared by a
// Choice field's option chips.
export const TINT_CHIP =
  'bg-[color-mix(in_srgb,var(--chip)_12%,transparent)] text-[color-mix(in_srgb,var(--chip)_70%,#0f172a)] dark:text-[color-mix(in_srgb,var(--chip)_70%,#ffffff)]';
