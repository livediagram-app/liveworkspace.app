'use client';

// The palette's category catalogue: which categories exist, in band order,
// with the label, blurb and glyph each one wears.
//
// Its own module, holding NO component imports, so anything that needs the list (the mode
// layouts, the whiteboard dock's shape catalogue) can import it without pulling in the category
// bodies, and without the import cycle an earlier dialog reached from inside a body once closed.

import {
  BuildTabIcon,
  ConceptsTabIcon,
  ComponentsTabIcon,
  DataTabIcon,
  DiagramsTabIcon,
  DrawTabIcon,
  PopularTabIcon,
  IconsTabIcon,
  MediaTabIcon,
  MyShapesTabIcon,
  ShapesTabIcon,
  WriteTabIcon,
  EventStormingTabIcon,
  ParticipateTabIcon,
} from '@livediagram/ui';
import {
  AskGroupIcon,
  WorkshopGroupIcon,
  ModeGroupIcon,
  MoveGroupIcon,
  ReactionGroupIcon,
  RecordGroupIcon,
} from '@livediagram/ui';

/**
 * The category catalogue's IDENTITY: which categories exist, in band order,
 * with the label, blurb and glyph each one wears. No bodies.
 *
 * Split from `paletteCategoryTabs` because several surfaces need the list and only the palette
 * builds the bodies. A surface that once kept its own copy of the list drifted the moment the
 * palette changed — by the time it was noticed it was offering a Tools category that no longer
 * existed and hiding six that did.
 *
 * Order IS layout: the category picker renders the dropdown straight from this
 * array, grouping by `group` under the CATEGORY_BANDS headings (0 Common,
 * 1 Structure, 2 Decorate, 3 Dynamic, 6 Collaborate).
 */
export const PALETTE_CATEGORIES: {
  id: string;
  label: string;
  group?: number;
  fullWidth?: boolean;
  description: string;
  // The name the category wore before it was renamed (docs/specs/010-palette/palette-top-level-categories.md
  // "Names that say what is inside"): the element search still finds its tiles by it.
  aliases?: string;
  icon: React.ReactNode;
}[] = [
  {
    // Popular (docs/specs/007-editor/editor-modes.md "The palette per mode"): every mode's
    // landing category, twelve tiles that mode is most often built from, picked across its
    // categories by its palette layout. No band: it draws from every category at once, so it
    // spans the row above the first heading rather than sitting under one.
    id: 'popular',
    label: 'Popular',
    fullWidth: true,
    description: 'The tiles most reached for in this mode, from across its categories.',
    icon: <PopularTabIcon />,
  },
  {
    // Participate (docs/specs/013-workspace/share-roles.md): a Participant's whole palette, what it may add. In no
    // mode's layout: participantPaletteCategories offers it, and only to a Participant.
    id: 'participate',
    label: 'Participate',
    fullWidth: true,
    description: 'Add stickies and text to the board.',
    icon: <ParticipateTabIcon />,
  },
  {
    id: 'shapes',
    label: 'Shapes',
    group: 0,
    // A gallery with a side switch (ShapesCategoryTab, Work Tracker 1918): Basic (with the Arrow and the Line since
    // Work Tracker 1977), Flowchart, BPMN, the other notations and Other.
    description:
      'The basic shapes with arrows and lines, the flowchart and BPMN notations, and more, a side each.',
    icon: <ShapesTabIcon />,
  },
  {
    // My shapes (docs/specs/013-workspace/shape-libraries.md): the owner's imported shape libraries,
    // after Shapes in the Common band; offered only when there is a shape to place.
    id: 'my-shapes',
    label: 'My shapes',
    group: 0,
    description: 'Shapes from your imported libraries, ready to place.',
    icon: <MyShapesTabIcon />,
  },
  {
    id: 'write',
    label: 'Text',
    aliases: 'Write',
    group: 0,
    description: 'The wordy elements: pages, text, sticky notes, annotations and pointer notes.',
    icon: <WriteTabIcon />,
  },

  {
    // Draw (Work Tracker 1921, owner 2026-12-18: "there's a category called pen, it really should be called draw"):
    // what a stroke or a drag makes. Its old name stays a search alias. The id never changed. Draw mode is the mode
    // switch's, never shown beside this category's name (the bar shows only in Diagram and Workshop), and every line
    // that names both says which: "the Draw category", "Draw mode".
    id: 'draw',
    label: 'Draw',
    aliases: 'Pen',
    group: 0,
    description: 'Draw by hand: the pencil, shape pen, highlighter and polygon.',
    icon: <DrawTabIcon />,
  },
  {
    id: 'build',
    label: 'Build',
    group: 1,
    description:
      'The structural elements: mind nodes, org charts, flowcharts, sequence diagrams, lanes, frames, stacks, boundaries, a diagram key, tables, and Sankey diagrams.',
    icon: <BuildTabIcon />,
  },
  {
    // Diagrams and Layout (docs/specs/010-palette/build-category.md "In Diagram: Diagrams and Layout"): Diagram mode's
    // Build as two, what is built apart from what it is laid out in. No tiles of their own: Diagram's layout lists
    // Build's (and a few of Components') in them.
    id: 'diagrams',
    label: 'C4 model',
    group: 1,
    description:
      'The structures that grow as you type: mind nodes, org charts, flowcharts, sequence diagrams, tables and entities.',
    icon: <DiagramsTabIcon />,
  },
  {
    // Concept graphics (docs/specs/009-elements/concept-graphics.md): the shapes ideas come in, as single elements.
    id: 'concepts',
    label: 'Diagrams',
    aliases: 'Concepts Smart Diagrams',
    group: 1,
    description:
      'Diagrams that grow as you type or lay out their own rows: mind nodes, org charts, flowcharts, sequence diagrams, a layer stack, a pyramid, a funnel, a cycle, a hub and spoke, onion rings, chevrons, a timeline and a Sankey. Add, reorder and retitle rows in place.',
    icon: <ConceptsTabIcon />,
  },
  {
    id: 'layout',
    label: 'Containers',
    aliases: 'Layout',
    group: 1,
    description:
      'What a diagram is arranged and labelled with: lanes, frames, stacks, boundaries, a diagram key, cards, badges and step numbers, and its pictures: an image or an avatar.',
    icon: <BuildTabIcon />,
  },
  {
    id: 'components',
    label: 'Components',
    group: 1,
    description:
      'Ready-made blocks that follow the tab theme: the Card, Badge and Step number, the web components (Banner, Callout, Stat row, Process, Hero, Header) and the code block, checklist and entity. Each is one element that re-flows as you resize it, with every line of text editable in place.',
    icon: <ComponentsTabIcon />,
  },
  {
    // Event Storming (docs/specs/021-event-storming/event-storming.md): the workshop notation as a first-class
    // kit. Structure band — like Build, it's a set you reach for when
    // deciding how a board is arranged, not a decoration or a behaviour.
    id: 'event-storming',
    label: 'Event Storming',
    group: 1,
    description:
      'The sticky-note workshop notation: events, commands, actors, policies, read models, and more.',
    icon: <EventStormingTabIcon />,
  },
  {
    id: 'icons',
    label: 'Icons',
    group: 2,
    // Every mark, on four sides (IconsCategoryTab, Work Tracker 1910): the line art, Tech, Brands and the stickers.
    description: 'Single-colour glyphs, tech and brand marks, and colour stickers.',
    icon: <IconsTabIcon />,
  },
  {
    id: 'media',
    label: 'Media',
    group: 2,
    description: 'Pictures and figures: an uploaded image or a circular avatar.',
    icon: <MediaTabIcon />,
  },
  {
    id: 'data',
    label: 'Data',
    group: 3,
    description:
      'Charts and meters: pie, bar and line charts, progress bars and rings, and ratings.',
    icon: <DataTabIcon />,
  },
  // The Collaborate elements (docs/specs/010-palette/palette-top-level-categories.md): everything whose
  // content arrives at RUNTIME rather than being drawn by the author, the ones that do something when
  // pressed and the ones that collect what the room thinks. Their own Collaborate band. Six categories, one per group, in
  // room-first order: Workshop offers them in place of one Collaborate category with a group
  // browser inside it, since every group is something a facilitator reaches for mid-session and a
  // parent category was a click in front of each (docs/specs/012-collaboration/workshop-mode.md
  // "The palette"). Their tiles: COLLABORATE_CATEGORY_GROUPS.
  {
    id: 'collab-ask',
    // Polls & Votes (Work Tracker 1987; Ask until then): what its tiles are. Facilitate's first group on the bar.
    label: 'Polls & Votes',
    group: 6,
    description:
      'Put a question to the room: dot votes, polls, quizzes, estimates, a temperature check, an idea box and a Q&A board.',
    icon: <AskGroupIcon />,
  },
  {
    id: 'collab-tools',
    label: 'Tools',
    group: 6,
    description:
      'Run the session: a timer or a stopwatch, a reveal zone, a done check and a picker.',
    icon: <WorkshopGroupIcon />,
  },
  {
    id: 'collab-record',
    label: 'Record',
    group: 6,
    description:
      'Leave a record on the canvas: comments, actions, an agenda, decisions and a roll call.',
    icon: <RecordGroupIcon />,
  },
  {
    id: 'collab-react',
    label: 'React',
    group: 6,
    description: 'Pads that throw confetti, sparkles, hearts, applause or fireworks for everyone.',
    icon: <ReactionGroupIcon />,
  },
  {
    id: 'collab-mode',
    label: 'Selection Mode',
    group: 6,
    description:
      'Buttons that hand everyone a selection mode: select, pan, laser, spotlight and more.',
    icon: <ModeGroupIcon />,
  },
  {
    id: 'collab-navigate',
    label: 'Navigate',
    group: 6,
    description: 'Take people somewhere: a bring-focus button and a link card.',
    icon: <MoveGroupIcon />,
  },
];
