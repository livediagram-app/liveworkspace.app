'use client';
// The category bar's glyphs (docs/specs/004-interface-design/site-editor.md "The category bar"): each kind's, by
// LIBRARY_KINDS' icon name, a Connected kind's app logo, and each variant's on its card, a sketch of how it lays its
// content out. Built once at module scope.
import type { ComponentType, ReactNode } from 'react';
import { BrandMark } from '@liveworkspace/brand';
import {
  lucideALargeSmall,
  lucideAlignCenterHorizontal,
  lucideAlignCenterVertical,
  lucideAlignLeft,
  lucideAppWindow,
  lucideArrowLeftRight,
  lucideArrowRight,
  lucideBetweenHorizontalStart,
  lucideBetweenVerticalEnd,
  lucideBetweenVerticalStart,
  lucideBookmark,
  lucideBookOpenText,
  lucideBriefcase,
  lucideCalendar,
  lucideChartPie,
  lucideChartColumn,
  lucideCircle,
  lucideColumns2,
  lucideColumns3,
  lucideCompass,
  lucideCrown,
  lucideFilm,
  lucidePlay,
  lucideGitCommitHorizontal,
  lucideGrid3x3,
  lucideHash,
  lucideHeading1,
  lucideHeading2,
  lucideImage,
  lucideImagePlus,
  lucideImages,
  lucideImageUpscale,
  lucideLayers,
  lucideLayoutGrid,
  lucideLayoutTemplate,
  lucideLetterText,
  lucideLink,
  lucideList,
  lucideListChecks,
  lucideListOrdered,
  lucideListTree,
  lucideMail,
  lucideMap,
  lucideMaximize2,
  lucideMegaphone,
  lucideMenu,
  lucideMessageCircle,
  lucideMinus,
  lucideNewspaper,
  lucidePalette,
  lucidePanelLeft,
  lucidePanelLeftOpen,
  lucidePanelRight,
  lucidePanelsTopLeft,
  lucidePanelTop,
  lucidePenTool,
  lucidePhone,
  lucidePictureInPicture2,
  lucidePresentation,
  lucideQuote,
  lucideReceipt,
  lucideRows2,
  lucideScan,
  lucideSearch,
  lucideSend,
  lucideSparkles,
  lucideSquare,
  lucideSquareKanban,
  lucideStar,
  lucideStickyNote,
  lucideTable,
  lucideTableCellsSplit,
  lucideTag,
  lucideTextAlignCenter,
  lucideTextCursorInput,
  lucideTextQuote,
  lucideTicket,
  lucideToggleRight,
  lucideType,
  lucideUnderline,
  lucideUser,
  lucideUsers,
  lucideUtensils,
  lucideWandSparkles,
  lucideWorkflow,
  lucideMountain,
  lucideVideo,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import type { CONNECTED_LIBRARY_KINDS } from '@livesites/templates/site';
import { CONCEPT_TILES } from '@/components/palette/tile-defs/concept-tiles';
import { CONCEPT_TILE_VARIANT } from './site-galleries';

type Glyph = ComponentType<{ size?: number }>;
const g = (icon: Parameters<typeof lucideGlyph>[0]): Glyph => lucideGlyph(icon, 18);

/** LIBRARY_KINDS' icon names. */
const KIND_GLYPHS: Readonly<Record<string, Glyph>> = {
  sparkles: g(lucideSparkles),
  // The Intro gallery: a page's top, the header over its opening.
  intro: g(lucideAppWindow),
  layers: g(lucideLayers),
  pen: g(lucidePenTool),
  book: g(lucideBookOpenText),
  image: g(lucideImage),
  play: g(lucidePlay),
  embed: g(lucideAppWindow),
  quote: g(lucideQuote),
  users: g(lucideUsers),
  ticket: g(lucideTicket),
  message: g(lucideMessageCircle),
  mail: g(lucideMail),
  'arrow-right': g(lucideArrowRight),
  star: g(lucideStar),
  chart: g(lucideChartColumn),
  compass: g(lucideCompass),
  map: g(lucideMap),
  bookmark: g(lucideBookmark),
  palette: g(lucidePalette),
  // The Connected gallery, and Describe a New One.
  link: g(lucideLink),
  wand: g(lucideWandSparkles),
};

/** Each variant's glyph on its card, by id. */
const VARIANT_GLYPHS: Readonly<Record<string, Glyph>> = {
  'hero.split': g(lucideColumns2),
  'hero.centred': g(lucideTextAlignCenter),
  'hero.statement': g(lucideHeading1),
  'hero.panel': g(lucidePanelLeft),
  'hero.editorial': g(lucideNewspaper),
  'hero.cover': g(lucideImageUpscale),
  'features.grid': g(lucideLayoutGrid),
  'features.list': g(lucideList),
  'features.alternating': g(lucideArrowLeftRight),
  'features.cards': g(lucideColumns3),
  'features.bento': g(lucideLayoutTemplate),
  'features.steps': g(lucideGitCommitHorizontal),
  'work.grid': g(lucideLayoutGrid),
  'work.index': g(lucideRows2),
  'work.feature': g(lucideMaximize2),
  'work.carousel': g(lucideBetweenVerticalStart),
  'work.cases': g(lucideBriefcase),
  'work.showcase': g(lucideFilm),
  'text.prose': g(lucideAlignLeft),
  'text.split': g(lucideColumns2),
  'text.image': g(lucideImagePlus),
  'text.quote': g(lucideTextQuote),
  'text.statement': g(lucideHeading2),
  'text.letter': g(lucideStickyNote),
  'gallery.grid': g(lucideGrid3x3),
  'gallery.mosaic': g(lucideLayoutTemplate),
  'gallery.strip': g(lucideFilm),
  'gallery.feature': g(lucideImages),
  'gallery.story': g(lucideListOrdered),
  'gallery.framed': g(lucideScan),
  'video.stage': g(lucidePlay),
  'video.beside': g(lucideColumns2),
  'video.panel': g(lucidePanelLeft),
  'video.chapters': g(lucideListOrdered),
  'video.bleed': g(lucideMaximize2),
  'video.tall': g(lucideColumns3),
  'video.playlist': g(lucideFilm),
  'video.episodes': g(lucideRows2),
  'embed.wide': g(lucidePanelTop),
  'embed.beside': g(lucideColumns2),
  'embed.window': g(lucideAppWindow),
  'embed.panel': g(lucidePanelLeft),
  'embed.tabs': g(lucideLayoutTemplate),
  'embed.cover': g(lucideImage),
  'embed.shelf': g(lucidePanelsTopLeft),
  'embed.column': g(lucideTextAlignCenter),
  'testimonials.cards': g(lucidePanelsTopLeft),
  'testimonials.single': g(lucideQuote),
  'testimonials.columns': g(lucideColumns2),
  'testimonials.spotlight': g(lucideMaximize2),
  'testimonials.centred': g(lucideTextAlignCenter),
  'testimonials.rows': g(lucideRows2),
  'team.grid': g(lucideUsers),
  'team.list': g(lucideList),
  'team.cards': g(lucidePanelsTopLeft),
  'team.circles': g(lucideCircle),
  'team.split': g(lucidePanelLeft),
  'team.feature': g(lucideUser),
  'pricing.cards': g(lucideColumns3),
  'pricing.table': g(lucideTable),
  'pricing.simple': g(lucideColumns2),
  'pricing.highlight': g(lucideCrown),
  'pricing.columns': g(lucideBetweenVerticalEnd),
  'pricing.menu': g(lucideReceipt),
  'faq.list': g(lucidePanelLeft),
  'faq.grid': g(lucideColumns2),
  'faq.stacked': g(lucideTextAlignCenter),
  'faq.numbered': g(lucideListOrdered),
  'faq.tiles': g(lucideLayoutGrid),
  'faq.panel': g(lucidePanelLeftOpen),
  'contact.split': g(lucideColumns2),
  'contact.form': g(lucideTextCursorInput),
  'contact.details': g(lucideMail),
  'contact.panel': g(lucidePanelLeft),
  'contact.picture': g(lucideImage),
  'contact.directory': g(lucidePhone),
  'cta.band': g(lucidePanelTop),
  'cta.centred': g(lucideTextAlignCenter),
  'cta.split': g(lucideImagePlus),
  'cta.type': g(lucideHeading1),
  'cta.card': g(lucidePictureInPicture2),
  'cta.bar': g(lucideMegaphone),
  'logos.row': g(lucideBetweenHorizontalStart),
  'logos.grid': g(lucideGrid3x3),
  'logos.band': g(lucidePanelTop),
  'logos.badges': g(lucideTag),
  'logos.list': g(lucideList),
  'logos.wall': g(lucideALargeSmall),
  'logos.tiles': g(lucideTable),
  'logos.marquee': g(lucideArrowLeftRight),
  'stats.row': g(lucideHash),
  'stats.cards': g(lucidePanelsTopLeft),
  'stats.split': g(lucideColumns2),
  'stats.band': g(lucideRows2),
  'stats.ledger': g(lucideList),
  'stats.spotlight': g(lucideMaximize2),
  // Layouts over a picture (variants/backdrop.ts).
  'hero.photo': g(lucideMountain),
  'hero.video': g(lucideVideo),
  'hero.photo-card': g(lucidePictureInPicture2),
  'text.photo': g(lucideImage),
  'features.photo': g(lucideImages),
  'testimonials.photo': g(lucideQuote),
  'testimonials.photo-cards': g(lucideTextQuote),
  'contact.photo': g(lucideMail),
  'cta.photo': g(lucideFilm),
  'cta.photo-panel': g(lucideAppWindow),
  'stats.photo': g(lucideChartColumn),
  'header.classic': g(lucidePanelTop),
  'header.centred': g(lucideAlignCenterHorizontal),
  'header.bar': g(lucideMenu),
  'header.split': g(lucideAlignCenterVertical),
  'header.pill': g(lucideToggleRight),
  'header.stacked': g(lucideRows2),
  'footer.simple': g(lucideMinus),
  'footer.columns': g(lucideColumns3),
  'footer.big': g(lucideType),
  'footer.centred': g(lucideAlignCenterHorizontal),
  'footer.statement': g(lucideLetterText),
  'footer.card': g(lucideSquare),
};

/** Each Connected variant's glyph on its card, by id: a sketch of its Show (connected-content.md "Layouts"). The
 *  kind's own tile keeps its app's logo. */
const CONNECTED_GLYPHS: Readonly<Record<string, Glyph>> = {
  'articles.connected': g(lucideColumns3),
  'articles.list': g(lucideRows2),
  'articles.featured': g(lucidePanelLeft),
  'articles.index': g(lucideCalendar),
  'articles.carousel': g(lucideBetweenVerticalStart),
  'articles.magazine': g(lucideNewspaper),
  'docs.connected': g(lucidePanelLeft),
  'docs.rail': g(lucidePanelRight),
  'docs.focus': g(lucideTextAlignCenter),
  'docs.cards': g(lucideLayoutGrid),
  'docs.help': g(lucideSearch),
  'docs.contents': g(lucideListTree),
  'form.connected': g(lucideTextCursorInput),
  'form.columns': g(lucideTableCellsSplit),
  'form.card': g(lucidePanelsTopLeft),
  'form.split': g(lucideColumns2),
  'form.inline': g(lucideSend),
  'form.underlined': g(lucideUnderline),
  'design.connected': g(lucideGrid3x3),
  'design.showcase': g(lucideMaximize2),
  'design.filmstrip': g(lucideFilm),
  'design.browser': g(lucideAppWindow),
  'design.stack': g(lucideRows2),
  'design.mosaic': g(lucideLayoutTemplate),
  'diagram.connected': g(lucideWorkflow),
  'diagram.framed': g(lucideSquare),
  'diagram.split': g(lucideColumns2),
  'diagram.gallery': g(lucideLayoutGrid),
  'diagram.zoom': g(lucideSearch),
  'diagram.tabs': g(lucidePanelTop),
  'cards.connected': g(lucideLayoutGrid),
  'cards.list': g(lucideList),
  'cards.menu': g(lucideUtensils),
  'cards.table': g(lucideTable),
  'cards.board': g(lucideSquareKanban),
  'cards.checklist': g(lucideListChecks),
  'cards.agenda': g(lucideCalendar),
  'deck.connected': g(lucidePresentation),
  'deck.filmstrip': g(lucideFilm),
  'deck.grid': g(lucideGrid3x3),
  'deck.featured': g(lucideStickyNote),
  'deck.stack': g(lucideRows2),
  'deck.split': g(lucideColumns2),
  'infographic.connected': g(lucideChartPie),
  'infographic.framed': g(lucideSquare),
  'infographic.split': g(lucideColumns2),
  'infographic.scroll': g(lucideScan),
  'infographic.gallery': g(lucideLayoutGrid),
  'infographic.lightbox': g(lucideMaximize2),
};

// The Concept Graphic's variants by the palette's own Concepts glyphs (concept-tiles.tsx), so a graphic reads the same
// on a site's bar as in a canvas palette; the kind's own is the Pyramid's.
const CONCEPT_GLYPHS: Readonly<Record<string, Glyph>> = Object.fromEntries(
  CONCEPT_TILES.flatMap((t) => {
    const variant = CONCEPT_TILE_VARIANT[t.id];
    const glyph: Glyph = () => <>{t.icon}</>;
    return variant ? [[variant, glyph] as const] : [];
  }),
);

const Fallback = KIND_GLYPHS.layers!;

/** A kind's glyph by its LIBRARY_KINDS icon name. */
export function kindGlyph(icon: string): ReactNode {
  const Glyph =
    KIND_GLYPHS[icon] ??
    (icon === 'concept' ? CONCEPT_GLYPHS['concept.pyramid'] : undefined) ??
    Fallback;
  return <Glyph />;
}

/** A variant card's glyph, else its kind's. */
export function variantGlyph(variantId: string, kindIcon: string): ReactNode {
  const Glyph =
    VARIANT_GLYPHS[variantId] ?? CONCEPT_GLYPHS[variantId] ?? KIND_GLYPHS[kindIcon] ?? Fallback;
  return <Glyph />;
}

/** A Connected variant's card glyph, or null for one with none (its kind's app logo then). */
export function connectedVariantGlyph(variantId: string): ReactNode {
  const Glyph = CONNECTED_GLYPHS[variantId];
  return Glyph ? <Glyph /> : null;
}

/** A Connected kind's glyph: its app's logo. */
export function appGlyph(app: (typeof CONNECTED_LIBRARY_KINDS)[number]['app']): ReactNode {
  return <BrandMark app={app} className="size-[18px] shrink-0" />;
}

/** The glyphs this module knows each variant by, for its test. */
export const VARIANT_GLYPH_IDS: readonly string[] = [
  ...Object.keys(VARIANT_GLYPHS),
  ...Object.keys(CONCEPT_GLYPHS),
];
/** The Connected variants this module has glyphs for, for its test. */
export const CONNECTED_GLYPH_IDS: readonly string[] = Object.keys(CONNECTED_GLYPHS);
/** The kind icon names this module draws, for its test. */
export const KIND_GLYPH_NAMES: readonly string[] = [...Object.keys(KIND_GLYPHS), 'concept'];
