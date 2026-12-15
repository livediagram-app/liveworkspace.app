// The missions of a board's Card Types and Board Setup tracks (docs/specs/026-plan/plan-tour.md "Boards: Card Types",
// "Boards: Board Setup"). Unlike the Practice Sprint these change the real plan (a type, the board's setup), checked
// against how it was when the track started; the finish keeps the changes or puts them back.
// The telemetry dashboard reads the `id: '…'` lines below for the mission views it expects (computed-emitters.ts).

import type { Item, ItemTypeDef, PlanBoardSetup } from '@liveplanner/items';
import { widgetsOf } from '@liveplanner/items';
import type { Mission } from './missions';
import { boardRoot } from './plan-tour-steps';

// ---------------------------------------------------------------- Card Types

export type TypesCtx = {
  // The plan's card types as the track started, and now.
  startIds: ReadonlySet<string>;
  types: readonly ItemTypeDef[];
  // The new type's fields as it was first saved, so an edit is told apart.
  firstShape: string | null;
  // The practice cards on the board (a card added during the track is one).
  practice: readonly Item[];
};

// The type the person made during the track, if any.
export const newTypeOf = (c: Pick<TypesCtx, 'startIds' | 'types'>): ItemTypeDef | undefined =>
  c.types.find((t) => !c.startIds.has(t.id));

// A type's fields, as one string to compare.
export const typeShape = (t: ItemTypeDef): string => JSON.stringify([t.fields, t.custom ?? []]);

const TYPES_BUTTON = '[data-tour-id="card-types"]';
// Card Types is a tool an Editor may unpin (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's
// buttons are tools"; Work Tracker 1845): then the way in is Tools, its icon once Tools is open, else the Tools button.
const TOOLS_TYPES = '[data-tools-item="card-types"]';
const TOOLS_BUTTON = '[data-tools-button]';
const TYPES_DOORS = [TYPES_BUTTON, TOOLS_TYPES, TOOLS_BUTTON] as const;

/** Where Card Types opens from now: its pinned button, else its icon in an open Tools, else the Tools button. */
export function cardTypesDoor(doc: Pick<Document, 'querySelector'> = document): string {
  return TYPES_DOORS.find((sel) => doc.querySelector(sel)) ?? TYPES_BUTTON;
}

export function typesMissions(boardId: string, firstName: string): Mission<TypesCtx>[] {
  return [
    {
      id: 'make-type',
      title: 'Make a Card Type',
      why: 'Open **Card Types** and add one: a Risk, a Bug, a Request.',
      // Card Types, then its Add Card Type, then the editor's name, then Save once it has one.
      points: [
        '[data-tour-id="card-type-save"]:not(:disabled)',
        '[data-tour-id="card-type-general"] input',
        '[data-add-card-type]',
        ...TYPES_DOORS,
      ],
      lesson: 'A type is a kind of card, with its own colour, glyph and fields.',
      hints: [
        {
          text: 'Press Card Types, bottom right (or in Tools), then Add Card Type.',
          ring: () => cardTypesDoor(),
        },
        {
          text: 'Name it here, pick a colour, then Save.',
          ring: () => '[data-tour-id="card-type-general"] input',
        },
      ],
      done: (c) => newTypeOf(c) !== undefined,
    },
    {
      id: 'edit-type',
      title: 'Give It a Field',
      why: 'Open your new type from **Card Types** and press **Add Field**, then save.',
      points: ['[data-tour-id="card-type-fields"] [data-add-field]', ...TYPES_DOORS],
      lesson: 'Every card of the type gets the field, ready to fill in.',
      hints: [
        { text: 'In Card Types, press your new type to edit it.', ring: () => cardTypesDoor() },
        {
          text: 'Add Field is here. Save when you are done.',
          ring: () => '[data-tour-id="card-type-fields"] [data-add-field]',
        },
      ],
      done: (c) => {
        const made = newTypeOf(c);
        return !!made && c.firstShape !== null && typeShape(made) !== c.firstShape;
      },
    },
    {
      id: 'use-type',
      onPage: true,
      title: 'Add One to the Board',
      why: `Press **Add Card** in ${firstName}, switch its type to your new one, then type a title and press Enter.`,
      points: [`${boardRoot(boardId)} [data-add-card-trigger]`],
      lesson:
        'The board takes it like any other. This card is practice, so it goes when you finish.',
      hints: [
        { text: `Add Card sits at the foot of ${firstName}. The type is under the title.` },
        {
          text: 'This one.',
          ring: () => `${boardRoot(boardId)} [data-add-card-trigger]`,
        },
      ],
      done: (c) => {
        const made = newTypeOf(c);
        return !!made && c.practice.some((i) => i.type === made.id);
      },
    },
  ];
}

// ---------------------------------------------------------------- Board Setup

export type SetupCtx = { start: PlanBoardSetup; now: PlanBoardSetup };

const startColumn = (c: SetupCtx, id: string) => c.start.columns.find((col) => col.id === id);

export function setupMissions(boardId: string): Mission<SetupCtx>[] {
  return [
    {
      id: 'rename-column',
      title: 'Rename a Column',
      why: 'Open a column’s **settings** and give it a new **Column Name**.',
      points: [
        '[aria-label="Column name"]',
        `${boardRoot(boardId)} [aria-label$=" column settings"]`,
      ],
      lesson: 'Name columns after how your team really works: the cards keep their place.',
      hints: [
        { text: 'Hover a column’s header for its cog, then edit Column Name.' },
        { text: 'This cog.', ring: () => `${boardRoot(boardId)} [aria-label$=" column settings"]` },
      ],
      done: (c) =>
        c.now.columns.some((col) => {
          const was = startColumn(c, col.id);
          return !!was && was.name !== col.name;
        }),
    },
    {
      id: 'set-wip',
      title: 'Set a WIP Limit',
      why: 'In a column’s **settings**, raise its **WIP Limit**.',
      points: [
        'button[aria-label="Raise the WIP limit"]',
        `${boardRoot(boardId)} [aria-label$=" column settings"]`,
      ],
      lesson:
        'Over its limit, a column’s count turns amber: finish something before starting more.',
      hints: [
        { text: 'Open a column’s cog and raise its WIP Limit.' },
        { text: 'Here.', ring: () => '[id^="column-"][id$="-wip"]' },
      ],
      done: (c) =>
        c.now.columns.some((col) => {
          const was = startColumn(c, col.id);
          return !!was && was.wipLimit !== col.wipLimit;
        }),
    },
    {
      id: 'add-widget',
      title: 'Add a Widget',
      why: 'Press **+** (or **Add Widgets** on a board with none) in the board’s header and pick a widget, such as Only Mine.',
      points: [`${boardRoot(boardId)} button[data-widget-add]`],
      lesson: 'Widgets count, filter and sum this board’s cards, live as they move.',
      hints: [
        { text: 'Press + at the end of the header’s widgets, or Add Widgets, and pick one.' },
        { text: 'This one.', ring: () => `${boardRoot(boardId)} button[data-widget-add]` },
      ],
      done: (c) => {
        const had = new Set(widgetsOf(c.start));
        return widgetsOf(c.now).some((w) => !had.has(w));
      },
    },
  ];
}

// Whether the board's setup changed during the track (Put It Back has something to do).
export const setupChanged = (start: PlanBoardSetup, now: PlanBoardSetup): boolean =>
  JSON.stringify(start) !== JSON.stringify(now);
