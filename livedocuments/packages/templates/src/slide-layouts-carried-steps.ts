// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builder for its Timeline layout, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox, verticalSteps } from './page-layout-kit';

const MILESTONES = [
  ['2022', 'Founded', 'Two people and a spare room.'],
  ['2023', 'First customer', 'A local bakery, still with us.'],
  ['2024', 'Series A', 'Funding to build the team.'],
  ['2025', 'Went global', 'Customers in 48 countries.'],
  ['2026', 'What is next', 'Say where you are heading.'],
] as const;

function timeline(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const head = heading(k, 'Our journey', 'From a spare room to 48 countries.');
  if (!k.wide) {
    return [
      ...head.els,
      ...verticalSteps(
        k,
        head.top,
        MILESTONES.map(([, name, note]) => [name, note] as const),
        (i) => MILESTONES[i]![0],
        'md',
      ),
    ];
  }
  // One Timeline (docs/specs/009-elements/concept-graphics.md "Timeline"): each milestone's name, and its year as its
  // when, taking turns above and below the spine, in the room between the heading and the stats.
  const statsTop = k.box.height - u * 20;
  return [
    ...head.els,
    k.shape('timeline-rail', 0, head.top, W, Math.max(u * 30, statsTop - u * 4 - head.top), {
      conceptRows: MILESTONES.map(([year, name]) => ({ label: name, note: year })),
    }),
    k.shape('stat-row', 0, k.box.height - u * 20, W, u * 20, {
      borderRadius: 'md',
      stats: [
        { value: '4', caption: 'Years' },
        { value: '48', caption: 'Countries' },
        { value: '120', caption: 'People' },
      ],
    }),
  ];
}

export const slideTimeline = (b: LayoutBox): Element[] => timeline(kit(b));
