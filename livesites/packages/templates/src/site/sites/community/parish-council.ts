// A village parish council in Oxfordshire: its meetings, councillors, where to report a problem and its news
// (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const clerk = { kind: 'email' as const, email: 'clerk@littlehaddonparishcouncil.org.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960447' };
const fixMyStreet = { kind: 'url' as const, url: 'https://www.fixmystreet.com' };

export const PARISH_COUNCIL_SITE: SiteTemplate = {
  id: 'parish-council',
  name: 'Little Haddon Parish Council',
  label: 'Parish or town council',
  blurb:
    'A village parish council with its meeting dates and agendas, its councillors and clerk, where to report a problem, and village news.',
  category: 'Community',
  keywords: [
    'parish council',
    'town council',
    'community council',
    'village',
    'council meetings',
    'agenda',
    'minutes',
    'local council',
  ],
  theme: templateTheme({
    type: themeType('ibm-plex-sans', 'ibm-plex-sans', 600, 1.25, {
      headingTracking: -0.015,
      baseSize: 18,
    }),
    // A noticeboard: white paper, a deep civic green, ink-black text.
    palette: {
      background: '#ffffff',
      surface: '#eef4f1',
      text: '#14201b',
      muted: '#46554e',
      accent: '#0d5c4a',
      'accent-ink': '#ffffff',
    },
    // The same board by lamplight: a green-black, the green lifted to a clear mint.
    dark: {
      background: '#0f1916',
      surface: '#172520',
      text: '#ecf3ef',
      muted: '#b0c1b9',
      accent: '#79cfb3',
      'accent-ink': '#0f1916',
    },
    shape: 'square',
    motion: 'none',
  }),
  look: 'Civic Green',
  description:
    'Little Haddon Parish Council looks after the village green, play area, allotments and footpaths of Little Haddon, Oxfordshire. Meetings, councillors, news and how to report a problem.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Little Haddon Council',
      buttons: [{ text: 'Report a Problem', link: pageLink('report') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Little Haddon Parish Council',
      body: 'The parish council for Little Haddon, Oxfordshire, in the district of South Oxfordshire.',
      note: '© 2026 Little Haddon Parish Council · Accessibility statement and transparency documents on request from the clerk',
      items: [
        { title: 'Clerk', text: 'Helen Marsh\nMonday, Wednesday and Thursday mornings' },
        {
          title: 'Contact',
          text: 'clerk@littlehaddonparishcouncil.org.uk\n01632 960 447',
        },
        { title: 'Meetings', text: 'Little Haddon Village Hall\nChurch Lane, OX44 7RD' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Little Haddon Parish Council, Oxfordshire: meeting dates and agendas, your councillors, the precept, village news and how to report a pothole, streetlight or fly-tipping.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Little Haddon, Oxfordshire',
            heading: 'Your village council, run by your neighbours.',
            body: 'Seven volunteer councillors and a part-time clerk look after the green, the play area, the allotments and the footpaths, and speak up for Little Haddon on planning and roads.',
            buttons: [
              { text: 'Report a Problem', link: pageLink('report') },
              { text: 'Next Meeting', link: pageLink('meetings') },
            ],
            image: {
              art: 'leaf',
              alt: 'The village green with the old horse chestnut tree, the bus shelter and the church beyond',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Next meeting',
            heading: 'Full council, open to everyone',
            body: 'Tuesday 12 January 2027 at 7:30pm in the Village Hall. The agenda goes up on the noticeboard and this site by Wednesday 6 January. Fifteen minutes at the start are for residents to speak.',
            buttons: [
              { text: 'All Meeting Dates', link: pageLink('meetings') },
              { text: 'Email the Clerk', link: clerk },
            ],
            image: {
              art: 'grid',
              alt: 'The parish noticeboard by the village hall door',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Who does what',
            heading: 'Three councils, three different jobs',
            body: 'Most of what people ask us about is looked after by the district or the county. Here is who to contact first.',
            items: [
              {
                icon: 'home',
                title: 'Little Haddon Parish Council',
                text: 'The green, play area, allotments, benches, bus shelter, village footpath lights, and our comments on planning applications.',
              },
              {
                icon: 'briefcase',
                title: 'South Oxfordshire District Council',
                text: 'Bins and recycling, planning decisions, council tax, fly-tipping, dog fouling, housing and licensing.',
              },
              {
                icon: 'car',
                title: 'Oxfordshire County Council',
                text: 'Roads, potholes, streetlights, pavements, gritting, public rights of way, schools and social care.',
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'The precept',
            heading: 'What the parish costs you',
            body: 'The precept is the parish share of your council tax, set every January at a public meeting.',
            buttons: [{ text: 'How It Is Spent', link: pageLink('news') }],
            items: [
              { title: '£71.20', text: 'A year for a Band D home in 2026 to 2027' },
              { title: '£38,400', text: 'Raised in all, from 540 homes' },
              { title: '£9,800', text: 'For the green, verges and play area' },
              { title: '0', text: 'Councillor allowances: they are volunteers' },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'News',
            heading: 'Latest from the council',
            body: 'Notices, decisions and things happening in the village.',
            buttons: [{ text: 'All News', link: pageLink('news') }],
            items: [
              {
                title: 'Play area reopens',
                meta: '2 December 2026',
                text: 'New swings, a basket seat and safer surfacing, paid for by a district grant and the precept.',
                image: { art: 'rings', alt: 'The new basket swing in the play area' },
              },
              {
                title: 'Draft budget for 2027',
                meta: '18 November 2026',
                text: 'Councillors propose holding the precept at £71.20. Comments by 8 January, please.',
                image: { art: 'stack', alt: 'Budget papers on the clerk’s desk' },
              },
              {
                title: 'Hedge cutting on Mill Lane',
                meta: '4 November 2026',
                text: 'Mill Lane footpath closes 11 to 15 January while the county cuts back the hedges.',
                image: { art: 'peaks', alt: 'The Mill Lane footpath between hedges' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Spotted a pothole, a broken light or fly-tipping?',
            body: 'Our guide tells you exactly who to report it to, and the quickest way.',
            buttons: [{ text: 'Report a Problem', link: pageLink('report') }],
          },
        },
      ],
    },
    {
      key: 'meetings',
      title: 'Meetings',
      route: '/meetings',
      description:
        'Little Haddon Parish Council meeting dates for 2027, agendas and minutes, how to speak at a meeting and the Annual Parish Meeting.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Meetings',
            heading: 'Every meeting is open to the public.',
            body: 'Full council meets on the second Tuesday of each month, except August, at 7:30pm in the Village Hall. Agendas are published at least three clear days before, and draft minutes within a month.',
            buttons: [
              { text: 'Ask for an Agenda', link: clerk },
              { text: 'Our Councillors', link: pageLink('councillors') },
            ],
            image: {
              art: 'arches',
              alt: 'Chairs set out in rows in Little Haddon Village Hall',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: '2027 dates',
            heading: 'Meetings this year',
            body: 'All at 7:30pm in the Village Hall unless the agenda says otherwise.',
            items: [
              {
                title: 'Full council, precept set',
                meta: 'Tue 12 Jan',
                text: 'Agenda by 6 January.',
                points: [],
              },
              {
                title: 'Full council',
                meta: 'Tue 9 Feb',
                text: 'Agenda by 3 February.',
                points: [],
              },
              { title: 'Full council', meta: 'Tue 9 Mar', text: 'Agenda by 3 March.', points: [] },
              {
                title: 'Annual Parish Meeting',
                meta: 'Tue 13 Apr',
                text: 'A meeting of residents, with reports from the year and cake.',
                points: [],
              },
              {
                title: 'Annual Meeting of the Council',
                meta: 'Tue 11 May',
                text: 'Chair and vice-chair elected.',
                points: [],
              },
              {
                title: 'Full council',
                meta: 'Tue 8 Jun',
                text: 'Year-end accounts approved.',
                points: [],
              },
              {
                title: 'Full council',
                meta: 'Tue 13 Jul',
                text: 'The last meeting before the summer break.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Having your say',
            heading: 'How to speak at a meeting',
            body: 'You do not need to book, but it helps the chair to know.',
            items: [
              {
                title: 'Arrive by 7:25pm',
                text: 'Sign the sheet by the door with your name and topic.',
              },
              {
                title: 'Public session',
                text: 'The first fifteen minutes are for residents, up to three minutes each.',
              },
              {
                title: 'Councillors listen',
                text: 'They cannot decide anything in that slot, but can add it to a later agenda.',
              },
              {
                title: 'Read the minutes',
                text: 'What was said is recorded in the minutes, published within a month.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'About meetings',
            items: [
              {
                title: 'Where are the agendas and minutes?',
                text: 'On the noticeboards by the Village Hall and the shop, and from the clerk by email. We keep six years of minutes.',
              },
              {
                title: 'Can I film or record a meeting?',
                text: 'Yes, anyone may record or report on a public meeting. Please tell the chair beforehand.',
              },
              {
                title: 'Do you decide planning applications?',
                text: 'No. South Oxfordshire District Council decides them. We comment on every one in the parish, at the next meeting.',
              },
              {
                title: 'Is the hall accessible?',
                text: 'Yes: step-free from the car park, an accessible toilet and a hearing loop. Tell the clerk if you need anything else.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Want an item on the agenda?',
            body: 'Send it to the clerk at least ten days before the meeting, with any papers councillors should read.',
            buttons: [
              { text: 'Email the Clerk', link: clerk },
              { text: 'Call 01632 960 447', link: phone },
            ],
            image: { art: 'stripes', alt: 'The council’s folders of minutes on a shelf' },
          },
        },
      ],
    },
    {
      key: 'councillors',
      title: 'Councillors',
      route: '/councillors',
      description:
        'The seven councillors and clerk of Little Haddon Parish Council: who they are, what each looks after, and how to stand for the council.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Councillors',
            heading: 'Seven volunteers, all living in the village.',
            body: 'Parish councillors are unpaid and elected every four years; the next election is in May 2027. Each looks after a few things, so you know who to ask.',
            buttons: [
              { text: 'Email the Clerk', link: clerk },
              { text: 'Meeting Dates', link: pageLink('meetings') },
            ],
            image: {
              art: 'rings',
              alt: 'Councillors around the table at a meeting in the Village Hall',
            },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'Your councillors',
            heading: 'Who looks after what',
            body: 'Write to any councillor through the clerk, who passes every message on.',
            items: [
              {
                title: 'Cllr David Pryce',
                meta: 'Chair',
                text: 'Finance and the precept',
                image: { art: 'portrait' },
              },
              {
                title: 'Cllr Anjali Rao',
                meta: 'Vice-chair',
                text: 'Planning applications',
                image: { art: 'portrait' },
              },
              {
                title: 'Cllr Margaret Ellwood',
                meta: 'Councillor',
                text: 'The green and the play area',
                image: { art: 'portrait' },
              },
              {
                title: 'Cllr Tom Hughes',
                meta: 'Councillor',
                text: 'Roads, traffic and speedwatch',
                image: { art: 'portrait' },
              },
              {
                title: 'Cllr Sarah Kemp',
                meta: 'Councillor',
                text: 'Allotments and footpaths',
                image: { art: 'portrait' },
              },
              {
                title: 'Cllr Joseph Adebayo',
                meta: 'Councillor',
                text: 'Young people and the youth club',
                image: { art: 'portrait' },
              },
              {
                title: 'Helen Marsh',
                meta: 'Clerk and RFO',
                text: 'Agendas, minutes, accounts and enquiries',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'A seat is free',
            heading: 'Could you be a councillor?',
            body: 'We have one vacancy, filled by co-option until the May 2027 election. You need to be 18 or over and live or work in or near the parish. It takes about four hours a month.\n\nNo experience needed: the Oxfordshire Association of Local Councils runs free training for new councillors.',
            buttons: [{ text: 'Ask the Clerk', link: clerk }],
            image: {
              art: 'stack',
              alt: 'A pile of planning papers and a cup of tea on the meeting table',
            },
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Contact',
            heading: 'Getting hold of us',
            body: 'The clerk answers every message within three working days.',
            items: [
              { icon: 'mail', title: 'Clerk', text: 'clerk@littlehaddonparishcouncil.org.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 447' },
              { icon: 'map', title: 'Post', text: '3 Orchard Close, Little Haddon OX44 7RE' },
            ],
            fields: [],
            buttons: [],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Come along to a meeting first.',
            body: 'The best way to see what the council does is to sit in on one. Tuesday evenings, 7:30pm.',
            buttons: [
              { text: 'Meeting Dates', link: pageLink('meetings') },
              { text: 'Email the Clerk', link: clerk },
            ],
          },
        },
      ],
    },
    {
      key: 'report',
      title: 'Report a Problem',
      route: '/report-a-problem',
      description:
        'How to report a problem in Little Haddon: potholes and streetlights to Oxfordshire County Council, bins and fly-tipping to South Oxfordshire, and the green, play area and benches to the parish.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Report a problem',
            heading: 'Tell the right council, and it gets fixed sooner.',
            body: 'Roads and lights belong to the county, bins and fly-tipping to the district, and the green and play area to us. If you are not sure, tell the clerk, who will pass it on.',
            buttons: [
              { text: 'Report Online', link: fixMyStreet },
              { text: 'Email the Clerk', link: clerk },
            ],
            image: {
              art: 'peaks',
              alt: 'The High Street running downhill past the war memorial',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Where to report',
            heading: 'Who fixes what',
            body: 'FixMyStreet sends a report with a photo and a pin on a map to the right council for you.',
            items: [
              {
                icon: 'car',
                title: 'Potholes and pavements',
                text: 'Oxfordshire County Council. Measure the hole if you can.',
              },
              {
                icon: 'lightbulb',
                title: 'Streetlights',
                text: 'The county, quoting the number on the post. Lights marked LH are ours.',
              },
              {
                icon: 'shield',
                title: 'Fly-tipping',
                text: 'South Oxfordshire District Council. Do not touch it; photograph it.',
              },
              {
                icon: 'home',
                title: 'Bins and recycling',
                text: 'South Oxfordshire, through their missed collection form.',
              },
              {
                icon: 'leaf',
                title: 'The green and play area',
                text: 'The parish council. Broken equipment is taped off the same day.',
              },
              {
                icon: 'compass',
                title: 'Footpaths and stiles',
                text: 'The county’s rights of way team; tell us too, so we can chase.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Report to the parish',
            heading: 'Something on parish land?',
            body: 'For the green, play area, allotments, benches, bus shelter and our footpath lights.',
            items: [],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email or phone', meta: 'text', text: 'So the clerk can reply' },
              { title: 'Where is it?', meta: 'text', text: 'For example, the bench by the pond' },
              { title: 'What is wrong?', meta: 'textarea', text: 'A sentence or two is plenty' },
            ],
            buttons: [{ text: 'Send Report' }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Danger on the road right now?',
            body: 'A fallen tree, flooding or a dangerous hole: call the county’s 24-hour line on 01632 960 900. In an emergency, call 999.',
            buttons: [
              { text: 'Call 01632 960 900', link: { kind: 'url', url: 'tel:01632960900' } },
            ],
          },
        },
      ],
    },
    {
      key: 'news',
      title: 'News',
      route: '/news',
      description:
        'News from Little Haddon Parish Council: decisions, the play area, the 2027 budget, road closures, grants for village groups and how the precept is spent.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'News',
            heading: 'What the council has been doing.',
            body: 'Decisions from our meetings, notices from the district and county, and what is coming up in the village.',
            buttons: [
              { text: 'Get the Newsletter', link: clerk },
              { text: 'Meeting Dates', link: pageLink('meetings') },
            ],
            image: {
              art: 'sun',
              alt: 'The village fete on the green in summer, with bunting between the trees',
            },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Recent',
            heading: 'Notices and decisions',
            body: 'The newest first. Older news is in the minutes.',
            buttons: [],
            items: [
              {
                title: 'The play area reopens',
                meta: '2 December 2026',
                text: 'New swings, a basket seat for children of every ability and safer surfacing. £24,600, of which £18,000 came from a district grant.',
                image: { art: 'rings', alt: 'Children on the new basket swing in the play area' },
              },
              {
                title: 'Draft budget for 2027 to 2028',
                meta: '18 November 2026',
                text: 'Councillors propose holding the precept at £71.20 for a Band D home. The draft is on the noticeboard; send comments to the clerk by 8 January.',
                image: { art: 'stack', alt: 'The draft budget pinned to the parish noticeboard' },
              },
              {
                title: 'Mill Lane footpath closure',
                meta: '4 November 2026',
                text: 'Closed 11 to 15 January 2027 while the county cuts back the hedges. Use the diversion along Church Lane.',
                image: { art: 'peaks', alt: 'The Mill Lane footpath between tall hedges' },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Where the money goes',
            heading: 'The 2026 to 2027 budget',
            body: 'How the £38,400 precept is spent this year.',
            note: 'The full accounts and annual governance return are published each July.',
            items: [
              {
                title: 'Clerk and running costs',
                meta: '£14,200',
                text: 'Salary, insurance, the audit and the hall hire.',
                points: [],
              },
              {
                title: 'Green, verges and play area',
                meta: '£9,800',
                text: 'Mowing, inspections and repairs.',
                points: [],
              },
              {
                title: 'Footpath lights and benches',
                meta: '£4,100',
                text: 'Electricity, maintenance and two new benches.',
                points: [],
              },
              {
                title: 'Grants to village groups',
                meta: '£3,000',
                text: 'The youth club, the fete and the over-60s lunch.',
                points: [],
              },
              {
                title: 'Saving for the hall roof',
                meta: '£7,300',
                text: 'Towards the repair due in 2028.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Get the Haddon Herald by email',
            body: 'A short note after each meeting, about once a month.',
            buttons: [{ text: 'Ask to Join', link: clerk }],
          },
        },
      ],
    },
  ],
};
