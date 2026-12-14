// The shape of a slide deck template built from the slide layouts (template-builders-layout-decks.ts): its kinds,
// its slides and its backgrounds. Types only, so a deck's content can name them without importing the builder.
import type {
  PageMotion,
  PageMotionColouringId,
  ShapeElement,
  ThemeGradientName,
} from '@livedocuments/document';
import type { PageLayoutId } from './page-layouts';

export type LayoutDeckKind =
  | 'launch-keynote'
  | 'quarterly-review'
  | 'team-welcome'
  | 'workshop-kickoff'
  | 'class-lesson'
  | 'board-update';

// A slide chart's own figures (docs/specs/008-canvas/blueprints/template-content.md "Deck chart data"), merged over
// the first chart its layout makes so the bars say what the words say.
export type DeckChart = Partial<
  Pick<
    ShapeElement,
    'pieSlices' | 'lineCategories' | 'lineSeries' | 'chartLegend' | 'chartLegendPosition'
  >
>;

export type DeckSlide = {
  name: string;
  layout: PageLayoutId;
  // The layout's text, in the order it writes it (the same count: layout-decks.test.ts pins it).
  labels: readonly string[];
  // Its points come in one column at a time while presenting (template-content.md "Builds"): this many equal columns
  // across the slide, below its heading and above its source line.
  build?: number;
  chart?: DeckChart;
  // Each progress ring's or bar's fill, in the order the layout draws them, so it shows the figure written beside it.
  progress?: readonly number[];
  // Its picture frame drawn as a sample portrait (samplePortrait), so a slide about a person ships with one: a
  // template carries no picture bytes of its own.
  portrait?: true;
};

export type LayoutDeck = {
  // The opening and closing slides' animated background, in one of the theme's colourings (a
  // template's backgrounds are the theme's own: template-backgrounds).
  motion: PageMotion;
  dark: PageMotionColouringId;
  // The slides between: one of the theme's soft gradients.
  light: ThemeGradientName;
  slides: readonly DeckSlide[];
};
