// Okafor Lowe, an architecture practice: the landing page's third example (docs/specs/019-marketing/marketing-site.md
// "Example sites"). Its home page says what its tile says, in the tile's theme.
import type { SiteTheme } from '@livesites/design/site';
import {
  article,
  band,
  cardRow,
  exampleNotice,
  exampleSite,
  facts,
  feature,
  homeHero,
  linksColumn,
  lists,
  notes,
  pageHead,
  to,
  type Block,
  type Button,
  type Card,
  type PictureRef,
  type Row,
} from '../kit';

const theme: SiteTheme = {
  preset: 'brutal',
  type: {
    heading: 'archivo',
    body: 'archivo',
    headingWeight: 800,
    headingTracking: -0.03,
    scale: 1.36,
    baseSize: 17,
  },
  palette: {
    background: '#edede8',
    surface: '#e4e4de',
    text: '#111111',
    muted: '#4f4f4a',
    accent: '#bc220d',
    'accent-ink': '#ffffff',
  },
  shape: 'square',
  motion: 'calm',
  transition: 'wipe',
  transitionSpeed: 'quick',
};
const BLACK = { hex: '#111111' };
const PAPER = { hex: '#edede8' };

const picture = (id: string, alt: string): PictureRef => ({ src: `/pictures/${id}`, alt });
const SECTION = picture(
  'section',
  'The library cut through: three floors of books and desks round a red stair, lit from a lantern in the roof',
);
const LIBRARY = picture(
  'peckham-library',
  'Peckham Library from the street: a brick gable, a great arched window and an arcade',
);
const PLAN = picture(
  'peckham-plan',
  'The ground floor plan: shelves on the left, desks on the right, the stair under the lantern',
);
const MARKET = picture(
  'yaba-market-hall',
  'Yaba Market Hall: four timber canopies over bright stalls',
);
const COLUMN = picture(
  'yaba-column',
  'A column head drawn large: five timbers meeting at one steel node',
);
const WHARF = picture(
  'granary-wharf',
  'Granary Wharf: five brick gables along a canal, a red narrowboat in front',
);
const WINDOW = picture(
  'granary-window',
  'A window at Granary Wharf under an arch of bricks laid on edge, a plant on its sill',
);
const SCHOOL = picture(
  'st-clements',
  'St Clement’s school: a saw-tooth roof, a red door and children under a covered way',
);
const WALL = picture(
  'st-clements-wall',
  'The wall in layers: brick, air, hemp, timber and lime plaster',
);
const STUDIO = picture(
  'studio',
  'Five people at the long table in the London studio, with models between them',
);
const LIME = picture('lime', 'A tub of lime, a stack of bricks and a trowel');

const CONTACT: Button = { text: 'Contact', link: to('/contact') };

const PROJECTS: Card[] = [
  {
    tag: '014 · Civic',
    title: 'Peckham Library',
    meta: 'London, 2025',
    link: to('/work/peckham-library'),
    picture: LIBRARY,
  },
  {
    tag: '013 · Market',
    title: 'Yaba Market Hall',
    meta: 'Lagos, 2024',
    link: to('/work/yaba-market-hall'),
    picture: MARKET,
  },
  {
    tag: '012 · Housing',
    title: 'Granary Wharf',
    meta: 'Leeds, 2023',
    link: to('/work/granary-wharf'),
    picture: WHARF,
  },
  {
    tag: '011 · School',
    title: 'St Clement’s',
    meta: 'London, 2022',
    link: to('/work/st-clements'),
    picture: SCHOOL,
  },
];
const allWork: Button = { text: 'All work', link: to('/work') };
const project = (
  i: number,
  lead: string,
  details: [string, string][],
  blocks: Block[],
  second: { heading: string; body: string[]; picture: PictureRef },
) => {
  const p = PROJECTS[i]!;
  const next = PROJECTS[(i + 1) % PROJECTS.length]!;
  return {
    route: (p.link as { url: string }).url,
    title: p.title,
    description: lead,
    parts: [
      pageHead({
        eyebrow: `${p.tag} · ${p.meta}`,
        heading: p.title,
        body: lead,
        picture: p.picture!,
        aspect: '16/9',
        back: allWork,
      }),
      facts(details),
      article(blocks),
      feature({ ...second }),
      band({
        title: `Next: ${next.title}`,
        body: `${next.tag}. ${next.meta}.`,
        button: { text: 'See the project', link: next.link! },
        ground: BLACK,
        ink: PAPER,
      }),
    ],
  };
};

const POSTS: Card[] = [
  {
    tag: '18 September',
    title: 'Five years on at St Clement’s',
    meta: 'We go back to every building after five years to see what we got wrong.',
    link: to('/journal/five-years-on-at-st-clements'),
    picture: SCHOOL,
  },
  {
    tag: '2 July',
    title: 'In praise of lime',
    meta: 'A mortar that lets a wall be taken apart again.',
    link: to('/journal/in-praise-of-lime'),
    picture: LIME,
  },
  {
    tag: '11 May',
    title: 'Two studios, one table',
    meta: 'How London and Lagos draw the same building.',
    link: to('/journal/two-studios-one-table'),
    picture: STUDIO,
  },
];
const allPosts: Button = { text: 'All journal posts', link: to('/journal') };
const post = (i: number, blocks: Block[]) => {
  const p = POSTS[i]!;
  const next = POSTS[(i + 1) % POSTS.length]!;
  return {
    route: (p.link as { url: string }).url,
    title: p.title,
    description: p.meta!,
    parts: [
      pageHead({
        eyebrow: `Journal · ${p.tag}`,
        heading: p.title,
        body: p.meta!,
        picture: p.picture!,
        aspect: '2/1',
        back: allPosts,
      }),
      article(blocks, [{ text: `Next: ${next.title}`, link: next.link! }, allPosts]),
    ],
  };
};

/** The rest of the 38: a line each, as a practice lists its work. */
const rest = (items: [string, string][]): Row[] =>
  items.map(([title, aside]) => ({ title, aside }));

export const ARCHITECTS_SITE = exampleSite({
  name: 'Okafor Lowe',
  description:
    'An example architecture site made with livesites: civic buildings, schools and homes in brick, timber and lime, from London and Lagos.',
  theme,
  cta: CONTACT,
  footer: {
    line: 'Architects of civic buildings, schools and homes. London and Lagos.',
    columns: [
      linksColumn('Work', [
        ['Peckham Library', '/work/peckham-library'],
        ['Yaba Market Hall', '/work/yaba-market-hall'],
        ['Granary Wharf', '/work/granary-wharf'],
        ['St Clement’s', '/work/st-clements'],
      ]),
      linksColumn('Practice', [
        ['The practice', '/practice'],
        ['Journal', '/journal'],
        ['Contact', '/contact'],
      ]),
    ],
  },
  pages: [
    {
      route: '/',
      title: 'Home',
      description:
        'A practice of 22 architects making civic buildings, schools and homes in brick, timber and lime.',
      parts: [
        homeHero({
          eyebrow: 'London / Lagos',
          heading: 'Buildings that age in public.',
          body: 'A practice of 22 architects making civic buildings, schools and homes in brick, timber and lime. Built to be repaired.',
          primary: { text: 'Selected work', link: to('/work') },
          secondary: { text: 'The practice', link: to('/practice') },
          picture: SECTION,
        }),
        cardRow({
          heading: 'Selected work',
          aside: { text: 'All 38', link: to('/work') },
          cards: PROJECTS,
        }),
        feature({
          eyebrow: 'How we build',
          heading: 'Every joint can be undone',
          body: [
            'Most buildings are glued together, so the first thing that fails takes its neighbours with it. We bolt, peg and bed in lime, so that one part can be mended without touching the rest.',
            'It costs about the same. It asks more of the drawing, which is the part we enjoy.',
          ],
          picture: WALL,
          link: { text: 'Read about lime', link: to('/journal/in-praise-of-lime') },
        }),
        band({
          title: 'Five years on at St Clement’s',
          body: 'We go back to every building after five years to see what we got wrong.',
          button: { text: 'Read the journal', link: to('/journal/five-years-on-at-st-clements') },
          ground: BLACK,
          ink: PAPER,
        }),
      ],
    },
    {
      route: '/work',
      title: 'Work',
      description: 'All 38 buildings by Okafor Lowe, four of them in detail.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Work',
          heading: 'Thirty-eight buildings, all still standing',
          body: 'Four we would show you first, then the rest. Fourteen are numbered commissions. The others are repairs and small things, which we think of as the same job.',
        }),
        cardRow({ heading: 'Selected', cards: PROJECTS, columns: 2 }),
        lists([
          {
            heading: 'New buildings',
            rows: rest([
              ['010 Surulere Clinic', 'Lagos, 2021'],
              ['009 Ropewalk Studios', 'Bristol, 2020'],
              ['008 Ebute Metta Primary', 'Lagos, 2019'],
              ['007 Tanner Street Homes', 'London, 2018'],
              ['006 Makoko Reading Room', 'Lagos, 2017'],
              ['005 Brockley Chapel', 'London, 2016'],
              ['004 Ikorodu Ferry Hall', 'Lagos, 2015'],
              ['003 Deptford Boathouse', 'London, 2014'],
              ['002 Kirkgate Almshouses', 'Leeds, 2013'],
              ['001 House for a Carpenter', 'London, 2012'],
            ]),
          },
          {
            heading: 'Repairs',
            rows: rest([
              ['Camberwell Baths', 'London, 2025'],
              ['Old Customs House', 'Lagos, 2025'],
              ['Nunhead Library', 'London, 2024'],
              ['Holbeck Mill', 'Leeds, 2024'],
              ['Broad Street Arcade', 'Lagos, 2023'],
              ['Walworth Town Hall', 'London, 2023'],
              ['Spike Island Sheds', 'Bristol, 2022'],
              ['Apapa Signal Box', 'Lagos, 2022'],
              ['Rye Lane Chapel', 'London, 2021'],
              ['Armley Schoolroom', 'Leeds, 2021'],
              ['Yaba Post Office', 'Lagos, 2020'],
              ['Ladywell Lodge', 'London, 2019'],
            ]),
          },
          {
            heading: 'Homes mended',
            rows: rest([
              ['Choumert Road', 'London, 2025'],
              ['Ajayi Terrace', 'Lagos, 2024'],
              ['Telegraph Hill', 'London, 2023'],
              ['Chapel Allerton', 'Leeds, 2022'],
              ['Shomolu Yard', 'Lagos, 2021'],
              ['Honor Oak Rise', 'London, 2020'],
            ]),
          },
          {
            heading: 'Small things',
            rows: rest([
              ['A bus shelter', 'London, 2024'],
              ['Six market stalls', 'Lagos, 2023'],
              ['A bandstand', 'Leeds, 2021'],
              ['A bell tower', 'Lagos, 2019'],
              ['A gate', 'London, 2018'],
              ['A very good bench', 'London, 2016'],
            ]),
          },
        ]),
      ],
    },
    project(
      0,
      'A branch library on a narrow site, stacked round one stair and lit from the top.',
      [
        ['Client', 'The borough'],
        ['Size', '1,840 m²'],
        ['Finished', 'March 2025'],
        ['Made of', 'Brick, lime, larch'],
      ],
      [
        { h: 'The problem was daylight' },
        {
          p: 'The site is eighteen metres wide with buildings hard against both sides, so most of the walls could have no windows. The old library had solved this with strip lights, and people read in their coats.',
        },
        {
          p: 'We put a lantern on the roof and hung the floors back from it. Daylight falls three storeys down the middle of the building, and the stair climbs up through it. You are never more than nine metres from the sky.',
        },
        { h: 'What people asked for' },
        {
          p: 'We spent four Saturdays at a table outside the old building. People asked for toilets, warmth, somewhere to charge a phone, and a door that did not look like a bank’s. Nobody asked for an atrium. They got all of the first four.',
        },
      ],
      {
        heading: 'One room with books round the edge',
        body: [
          'Shelves go to the east, where the light is kind to spines. Desks go to the west, where there is something to look at. Everything between them is stair.',
          'Every shelf is on wheels. Twice a year the whole floor is cleared for a dance.',
        ],
        picture: PLAN,
      },
    ),
    project(
      1,
      'A roof for three hundred traders, built in eleven stages so that the market never closed.',
      [
        ['Client', 'The traders’ association'],
        ['Size', '6,200 m²'],
        ['Finished', 'November 2024'],
        ['Made of', 'Ekki timber, steel, air'],
      ],
      [
        { h: 'Shade first' },
        {
          p: 'The market had been under plastic sheets for twenty years. What it needed was shade that let the heat out. Each canopy is a wide timber tray on a single column, with a gap above it that pulls warm air up and away.',
        },
        {
          p: 'At midday in March it is seven degrees cooler under the roof than beside it. We measured it ourselves, holding a thermometer and a bag of oranges.',
        },
        { h: 'Eleven stages' },
        {
          p: 'Nobody who sells tomatoes can close for a year. The canopies went up one at a time, from Sunday night to Thursday morning, and each row of stalls moved over for four days and then moved back.',
        },
      ],
      {
        heading: 'One joint, used 176 times',
        body: [
          'Five timbers meet at the top of every column. They are held by one steel node with bolts you can reach from a ladder, so a split beam can be swapped in a morning.',
          'The carpenters made the first one. We corrected our drawing to match it.',
        ],
        picture: COLUMN,
      },
    ),
    project(
      2,
      'Forty-four homes on a canal, in five gables, each with its own front door to the water.',
      [
        ['Client', 'A housing co-operative'],
        ['Homes', '44, all rented'],
        ['Finished', 'June 2023'],
        ['Made of', 'Reclaimed brick, oak'],
      ],
      [
        { h: 'A street, not a block' },
        {
          p: 'The brief was for one building of forty-four flats. We drew it as five houses standing shoulder to shoulder, each with one stair and about nine neighbours, because nine is roughly the number of people you can nod to by name.',
        },
        {
          p: 'The bricks came from the mill that stood here until the nineties. There were enough for three of the gables. The other two are new, and paler, and we decided not to hide it.',
        },
        { h: 'After the first winter' },
        {
          p: 'Heating bills came in at a little under a third of the local average. Two balconies drip on the ones below when it rains hard from the east. That is being fixed, at our expense.',
        },
      ],
      {
        heading: 'Every opening laid by hand',
        body: [
          'Over each window is a flat arch of nine bricks standing on edge. There are 212 of them. Four bricklayers did them all, and each can still tell you which are theirs.',
        ],
        picture: WINDOW,
      },
    ),
    project(
      3,
      'A primary school for 210 children, with a roof for the light and a long porch for the rain.',
      [
        ['Client', 'A school trust'],
        ['Size', '2,100 m²'],
        ['Finished', 'September 2022'],
        ['Made of', 'Brick, timber, hemp'],
      ],
      [
        { h: 'North light' },
        {
          p: 'Five classrooms sit in a row under five saw-tooth roofs, each facing north, so the light is even all day and nobody has to squint at the board. In the first week the lights were left off until October.',
        },
        { h: 'The porch' },
        {
          p: 'London rains on about a hundred school mornings a year. The covered way runs the whole length of the front, so that two hundred children can arrive, queue, argue and be collected in the dry. It was the cheapest thing we built and is the most loved.',
        },
      ],
      {
        heading: 'A wall you can take apart',
        body: [
          'The outside is brick in lime, then a gap, then hemp, then timber. Nothing is glued to anything else. When a classroom needed a new door in its third year, it took two people and a weekend.',
          'We got the plaster wrong. That story is in the journal.',
        ],
        picture: WALL,
      },
    ),
    {
      route: '/practice',
      title: 'Practice',
      description: 'Twenty-two architects in London and Lagos, and how they work.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Practice',
          heading: 'Twenty-two people who like going back',
          body: 'Ngozi Okafor and Peter Lowe began working together in 2012, on a house for a carpenter who corrected all of their details. They have tried to be corrected ever since.',
          picture: STUDIO,
        }),
        facts([
          ['Architects', '22'],
          ['Buildings', '38'],
          ['Studios', 'London and Lagos'],
          ['Started', '2012'],
        ]),
        notes({
          heading: 'How we work',
          items: [
            {
              title: 'Listen on site',
              text: 'We set up a table where the building will be and stay until people stop being polite.',
            },
            {
              title: 'Draw it at full size',
              text: 'If a joint matters we draw it as large as it is, then ask the person who will make it.',
            },
            {
              title: 'Go back',
              text: 'Every building gets a visit after one year and after five. We publish what we find, including the embarrassing parts.',
            },
          ],
        }),
        lists([
          {
            heading: 'London',
            rows: [
              { title: 'Peter Lowe', text: 'Founding partner', aside: 'Civic' },
              { title: 'Hannah Birch', text: 'Partner', aside: 'Schools' },
              { title: 'Tomasz Reyl', text: 'Associate', aside: 'Housing' },
              { title: 'Priya Nair', text: 'Associate', aside: 'Repairs' },
            ],
          },
          {
            heading: 'Lagos',
            rows: [
              { title: 'Ngozi Okafor', text: 'Founding partner', aside: 'Civic' },
              { title: 'Tunde Bello', text: 'Partner', aside: 'Markets' },
              { title: 'Amara Eze', text: 'Associate', aside: 'Timber' },
              { title: 'Femi Adeyemi', text: 'Associate', aside: 'Repairs' },
            ],
          },
        ]),
        band({
          title: 'Have something that needs mending?',
          body: 'New buildings are welcome too. We take on about four a year.',
          button: CONTACT,
          ground: BLACK,
          ink: PAPER,
        }),
      ],
    },
    {
      route: '/journal',
      title: 'Journal',
      description: 'Return visits, materials and how two studios work together.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Journal',
          heading: 'What we got wrong, and other notes',
          body: 'Return visits, materials, and how the two studios get along.',
        }),
        cardRow({ heading: 'Latest posts', cards: POSTS, columns: 3 }),
      ],
    },
    post(0, [
      {
        p: 'The school opened in 2022, so strictly this is a little early. But the head teacher had a list, and when a head teacher has a list you go.',
      },
      { h: 'What works' },
      {
        p: 'The porch. It is used for queueing, for reading, for a summer fair, and by one particular child for thinking. The saw-tooth roof still needs no electric light before October.',
      },
      { h: 'What does not' },
      {
        p: 'The lime plaster in the corridor. We specified a soft finish because it is beautiful and lets the wall breathe. Two hundred and ten children walk along it every day with two hundred and ten bags, and it is now beautiful only above shoulder height.',
      },
      {
        picture: WALL,
        aspect: '3/2',
        caption: 'The layers of the wall. The last one is the trouble.',
      },
      { h: 'What we are doing about it' },
      {
        p: 'A timber rail goes in at bag height this half term, at our cost. It bolts to the frame through the plaster, and because nothing in that wall is glued it will take one day.',
      },
      {
        p: 'We have drawn the same rail into the two schools on our boards now. That is the real reason to go back.',
      },
    ]),
    post(1, [
      { p: 'Cement is strong, quick and permanent. Two of those are useful.' },
      { h: 'A mortar that gives' },
      {
        p: 'Walls move. They warm up, cool down and settle. Cement mortar is harder than the brick it holds, so when the wall moves it is the brick that cracks. Lime is softer. The crack goes through the joint, and then, given a little rain and a little time, lime heals itself.',
      },
      { h: 'Bricks with a second life' },
      {
        p: 'At Granary Wharf we built three gables from a mill that had been knocked down. It was possible only because the mill was built in lime: the old mortar came off with a hammer and the bricks were as good as new. Had it been cement we would have had rubble.',
      },
      { h: 'The catch' },
      {
        p: 'It is slow. It cannot be laid in frost, and it wants to be kept damp for days, like a cheese. Build a programme that allows for it and nobody minds. Forget to, and everybody does.',
      },
    ]),
    post(2, [
      {
        p: 'Lagos is an hour ahead of London for half of the year and level with it for the rest. That is the whole secret of how we work.',
      },
      { h: 'The table' },
      {
        p: 'Each studio has one long table, made by the same carpenter to the same drawing. Anything on the table can be picked up by anyone. Models go back and forth in hand luggage, and have been searched more often than we have.',
      },
      { h: 'Who draws what' },
      {
        p: 'Every building is drawn in both places. The studio that is further away draws the details, because it has to ask what the nearer one has stopped noticing. Why does the gutter go there? Does it really rain sideways? It does.',
      },
      { h: 'Fridays' },
      {
        p: 'On Friday afternoon both tables stop and one person shows something unfinished. There are two rules: no slides, and nobody may say “interesting”.',
      },
    ]),
    {
      route: '/contact',
      title: 'Contact',
      description: 'Okafor Lowe is an example site, so there is nobody to write to here.',
      parts: [
        exampleNotice({
          eyebrow: 'This is an example site',
          heading: 'There is nobody at this address',
          body: [
            'Okafor Lowe is made up, and so are its buildings. We made it with livesites to show what an architecture practice’s site can look like, so this page has no form and asks you for nothing.',
            'On your own site, this is where a contact form would go. Messages come straight to your inbox.',
          ],
          back: { text: 'Back to the Work', link: to('/work') },
        }),
      ],
    },
  ],
});
