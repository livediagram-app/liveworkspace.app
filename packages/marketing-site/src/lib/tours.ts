// Each site's tour (liveworkspace/docs/specs/006-media/tours.md): its intro video in the media bucket, its length and
// its chapters, the steps of the composition that rendered it (each step's start, to a tenth of a second). A new cut
// is a new file name, never a changed file under an old one: the route caches a file for a year.

// No imports: the tour's button loads this with the landing page, so it stays plain data (its address, which needs
// the sites list, is tour-url.ts, loaded by the player alone).

export type TourSite =
  | 'livediagram'
  | 'liveplanner'
  | 'livedocuments'
  | 'livedesign'
  | 'livehuddle'
  | 'liveknowledge'
  | 'liveworkspace';

export type TourChapter = { name: string; at: number };

export type Tour = {
  /** The file under the bucket's `tours/`. */
  file: string;
  /** Its length in seconds. */
  seconds: number;
  /** The day the cut went up (an ISO date), the `uploadDate` its structured data gives. */
  published: string;
  chapters: readonly TourChapter[];
};

const ch = (...steps: [string, number][]): TourChapter[] =>
  steps.map(([name, at]) => ({ name, at }));

export const TOURS: Record<TourSite, Tour> = {
  livediagram: {
    file: 'livediagram-intro-6.mp4',
    published: '2026-12-12',
    seconds: 292.6,
    chapters: ch(
      ['Templates', 7.0],
      ['Shapes', 24.0],
      ['Shape Pen', 49.0],
      ['Ready-made diagrams', 69.5],
      ['Theming', 87.0],
      ['Present', 107.0],
      ['Walkthroughs', 126.0],
      ['Work together', 144.0],
      ['Any device', 161.4],
      ['Teams', 177.4],
      ['Import and export', 204.4],
      ['Build with AI', 220.4],
      ['Ask', 237.4],
      ['Automations', 254.4],
    ),
  },
  liveplanner: {
    file: 'liveplanner-intro-2.mp4',
    published: '2026-12-12',
    seconds: 362,
    chapters: ch(
      ['Describe a plan', 7.0],
      ['Cards', 34.6],
      ['Custom fields', 54.1],
      ['Stand-ups', 75.9],
      ['Timeline', 97.7],
      ['Sheets', 109.2],
      ['Forms', 136.8],
      ['Dashboards', 162.0],
      ['Work together', 175.3],
      ['Any device', 201.5],
      ['Automations', 217.5],
      ['Build with AI', 258.8],
      ['Ask', 280.8],
      ['Import', 307.2],
      ['Teams', 322.7],
    ),
  },
  livedocuments: {
    file: 'livedocuments-intro-3.mp4',
    published: '2026-12-12',
    seconds: 358.7,
    chapters: ch(
      ['Templates', 7.0],
      ['Describe a slide', 39.0],
      ['Styles', 56.0],
      ['Builds and animations', 77.4],
      ['Work together', 107.2],
      ['Word import', 126.0],
      ['Tidy', 144.2],
      ['Present', 154.3],
      ['Walkthroughs', 176.7],
      ['Ask', 202.3],
      ['Build with AI', 221.5],
      ['Export', 247.5],
      ['Automations', 270.9],
      ['Any device', 307.2],
      ['Teams', 321.2],
    ),
  },
  livedesign: {
    file: 'livedesign-intro-2.mp4',
    published: '2026-12-12',
    seconds: 321.3,
    chapters: ch(
      ['Templates', 7.0],
      ['Logos', 22.8],
      ['Wireframes', 62.4],
      ['Inspect', 88.1],
      ['Photos', 102.0],
      ['3D models', 125.7],
      ['Finishes', 138.6],
      ['AI in 3D', 157.4],
      ['3D printing', 174.2],
      ['Work together', 189.0],
      ['Build with AI', 206.1],
      ['Walkthroughs', 236.1],
      ['Any device', 259.9],
      ['Teams', 278.4],
    ),
  },
  livehuddle: {
    file: 'livehuddle-intro-3.mp4',
    published: '2026-12-12',
    seconds: 334.9,
    chapters: ch(
      ['Spaces', 7.0],
      ['A living world', 24.8],
      ['Your character', 47.2],
      ['Walk and sit', 64.9],
      ['Proximity audio', 79.2],
      ['Plans on the wall', 101.5],
      ['Take the stage', 121.9],
      ['Knock first', 135.1],
      ['Play together', 154.0],
      ['Celebrate', 170.3],
      ['Build', 185.5],
      ['Wrap up', 222.1],
      ['Automations', 246.5],
      ['Any device', 291.2],
      ['Teams', 304.4],
    ),
  },
  liveknowledge: {
    file: 'liveknowledge-intro-2.mp4',
    published: '2026-12-12',
    seconds: 298.2,
    chapters: ch(
      ['Describe to set up', 7.0],
      ['Import from Notion', 32.8],
      ['Writing', 52.4],
      ['Live embeds', 71.3],
      ['Page health', 100.6],
      ['Required reading', 113.5],
      ['Ask', 144.0],
      ['Ask across apps', 159.0],
      ['Build with AI', 173.9],
      ['Insights', 189.9],
      ['Publish', 204.3],
      ['Automations', 222.9],
      ['Any device', 260.0],
      ['Teams', 273.2],
    ),
  },
  liveworkspace: {
    file: 'liveworkspace-intro-3.mp4',
    published: '2026-12-13',
    seconds: 295.5,
    chapters: ch(
      ['livediagram', 14.5],
      ['liveplanner', 36.0],
      ['livedocuments', 50.0],
      ['livedesign', 70.0],
      ['livehuddle', 84.0],
      ['liveknowledge', 109.0],
      ['Work flows between them', 129.0],
      ['Work together, live', 186.0],
      ['One account', 200.0],
      ['Build with AI', 215.0],
      ['Build with CLI', 238.0],
      ['Private by design', 263.0],
      ['Open source', 275.0],
    ),
  },
};

/** The muted 720p copy beside a tour's cut (`<name>-720p-muted.mp4`), which liveworkspace.app's apps section plays as
 *  the app's preview. */
export function tourPreviewFile(site: TourSite): string {
  return TOURS[site].file.replace(/\.mp4$/, '-720p-muted.mp4');
}

/** A length or a time as the player shows it: `2:35`. */
export function tourLength(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What the tour's button is called: "Watch the livediagram tour, 2:35". */
export function tourLabel(site: TourSite): string {
  return `Watch the ${site} tour, ${tourLength(TOURS[site].seconds)}`;
}

/** The chapter playing at `time`: the last that has started, or -1 before the first. */
export function chapterAt(chapters: readonly TourChapter[], time: number): number {
  let at = -1;
  chapters.forEach((c, i) => {
    if (time >= c.at) at = i;
  });
  return at;
}
