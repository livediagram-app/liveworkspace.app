import {
  standardOptions,
  type ColourGroup,
} from '@liveworkspace/workbench/components/colour/colour-options';

// A page's colours: the soft standard colours, then the strong ones, for light paper (a page is
// designed on light paper; its stored colours are light-paper hexes).
export const PAGE_COLOUR_GROUPS: readonly ColourGroup[] = [
  { heading: 'Light', options: standardOptions('soft', 'light', 'hex') },
  { heading: 'Dark', options: standardOptions('strong', 'light', 'hex') },
];
