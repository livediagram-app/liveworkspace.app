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
    file: 'livediagram-intro-5.mp4',
    published: '2026-12-08',
    seconds: 154.8,
    chapters: ch(
      ['Templates', 5.6],
      ['Shapes', 17.1],
      ['Shape Pen', 28.9],
      ['Share', 44],
      ['Any device', 56.2],
      ['Theming', 67.9],
      ['Import and export', 80.3],
      ['Build with AI', 93.9],
      ['Automations', 106.1],
      ['Teams', 116.3],
    ),
  },
  liveplanner: {
    file: 'liveplanner-intro-1.mp4',
    published: '2026-12-08',
    seconds: 135.9,
    chapters: ch(
      ['Templates', 5.6],
      ['Cards', 15],
      ['Custom fields', 26],
      ['Automations', 42.1],
      ['Inbox', 54],
      ['Forms', 65.3],
      ['Sheets', 80.1],
      ['Dashboards', 92.3],
      ['Any device', 103.7],
    ),
  },
  livedocuments: {
    file: 'livedocuments-intro-2.mp4',
    published: '2026-12-09',
    seconds: 130.4,
    chapters: ch(
      ['Templates', 5.6],
      ['Editing', 18.2],
      ['Built-in AI', 27.8],
      ['Tab Style', 38.4],
      ['Live together', 55.2],
      ['Infographics', 69],
      ['Present', 80.5],
      ['Export', 92.8],
      ['Any device', 103.2],
    ),
  },
  livedesign: {
    file: 'livedesign-intro-1.mp4',
    published: '2026-12-09',
    seconds: 90.5,
    chapters: ch(
      ['Templates', 5.6],
      ['3D printing', 14.7],
      ['Photos', 30.7],
      ['Wireframes', 40.6],
      ['Export', 53.2],
      ['Any device', 61.3],
    ),
  },
  livehuddle: {
    file: 'livehuddle-intro-2.mp4',
    published: '2026-12-09',
    seconds: 132.9,
    chapters: ch(
      ['Spaces', 5.6],
      ['Walk', 17.2],
      ['Proximity audio', 26.2],
      ['Screens', 35.6],
      ['Play together', 46.7],
      ['Your character', 62.4],
      ['Say and react', 70.7],
      ['Build', 80.8],
      ['Any place', 93.4],
      ['Any device', 104.6],
    ),
  },
  liveknowledge: {
    file: 'liveknowledge-intro-1.mp4',
    published: '2026-12-08',
    seconds: 105.7,
    chapters: ch(
      ['Templates', 5.6],
      ['Writing', 21.3],
      ['Page health', 35],
      ['Ask', 43.7],
      ['Describe to set up', 55.2],
      ['Insights', 67.8],
      ['Any device', 76.2],
    ),
  },
  liveworkspace: {
    file: 'liveworkspace-intro-2.mp4',
    published: '2026-12-11',
    seconds: 293.3,
    chapters: ch(
      ['livediagram', 7.0],
      ['liveplanner', 27.0],
      ['livedocuments', 47.0],
      ['livedesign', 67.0],
      ['livehuddle', 87.0],
      ['liveknowledge', 107.0],
      ['Work flows between them', 127.0],
      ['Work together, live', 184.0],
      ['One account', 198.0],
      ['Build with AI', 213.0],
      ['Build with CLI', 236.0],
      ['Private by design', 261.0],
      ['Open source', 273.0],
    ),
  },
};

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
