// A monthly developer meetup, with its next talks, a call for speakers and sponsors (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const hello = { kind: 'email' as const, email: 'hello@leedsjs.co.uk' };
const sponsors = { kind: 'email' as const, email: 'sponsors@leedsjs.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Marshall%20Street%20Holbeck%20Leeds',
};

export const MEETUP_SITE: SiteTemplate = {
  id: 'meetup',
  name: 'Leeds JS',
  label: 'Tech meetup',
  blurb:
    'A free monthly meetup with its next talks, the running order, a call for speakers and sponsor packages.',
  category: 'Events',
  keywords: [
    'meetup',
    'developer',
    'javascript',
    'tech talks',
    'user group',
    'call for speakers',
    'community',
  ],
  theme: templateTheme({
    type: themeType('jetbrains-mono', 'ibm-plex-sans', 700, 1.333, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#0e1116',
      surface: '#171b22',
      text: '#e8edf2',
      muted: '#9aa6b2',
      accent: '#c6f432',
      'accent-ink': '#0e1116',
    },
    dark: {
      background: '#07090c',
      surface: '#10141a',
      text: '#e8edf2',
      muted: '#9aa6b2',
      accent: '#c6f432',
      'accent-ink': '#07090c',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Terminal Lime',
  description:
    'Leeds JS is a free JavaScript meetup on the second Thursday of every month at Hatch Works, Holbeck: two talks, pizza and people who build for the web.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'leeds.js',
      buttons: [{ text: 'Pitch a Talk', link: pageLink('speak') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'leeds.js',
      body: 'Free, monthly, run by volunteers since 2016. Everyone who follows our code of conduct is welcome.',
      note: '© 2027 Leeds JS · Not affiliated with anyone, fed by our sponsors',
      items: [
        { title: 'Next', text: 'Thursday 14 January 2027, 6:30pm' },
        { title: 'Where', text: 'Hatch Works, 4 Marshall Street, Leeds LS11 9YJ' },
        { title: 'Say hello', text: 'hello@leedsjs.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Leeds JS: a free JavaScript meetup in Holbeck on the second Thursday of the month. Two talks, pizza, and a room full of people who build for the web.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Next: Thursday 14 January 2027 · 6:30pm · Holbeck',
            heading: 'Two talks, pizza, and 120 people who write JavaScript.',
            body: 'A free meetup on the second Thursday of every month, for anyone who builds for the web, from first job to twenty years in.',
            buttons: [
              { text: 'See What’s Next', link: pageLink('events') },
              { text: 'Pitch a Talk', link: pageLink('speak') },
            ],
            image: { art: 'grid', alt: 'A packed room watching a talk projected on a brick wall' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'January’s talks',
            heading: '14 January 2027',
            body: 'Doors at 6:30pm, first talk at 7pm. Free, but please grab a ticket so we order enough pizza.',
            items: [
              {
                title: 'Signals without the hype',
                meta: 'Priya Nair · 25 min',
                text: 'What fine-grained reactivity actually changes in a real app, measured on a dashboard with 40,000 rows.',
                image: { art: 'rings' },
              },
              {
                title: 'I deleted our build step',
                meta: 'Callum Reid · 25 min',
                text: 'Import maps, native modules and what broke when a twelve-person team went back to plain files.',
                image: { art: 'stack' },
              },
              {
                title: 'Lightning: :has() is magic',
                meta: 'Jess Oduya · 5 min',
                text: 'Five minutes, eight demos, zero JavaScript. A first-time speaker.',
                image: { art: 'sun' },
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2016',
            heading: 'Ten years of second Thursdays',
            items: [
              { title: '104', text: 'Meetups so far' },
              { title: '212', text: 'Talks given' },
              { title: '58%', text: 'From first-time speakers' },
              { title: '£0', text: 'Ever charged for a ticket' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'On the night',
            heading: 'What actually happens',
            body: 'It is a friendly room. Come on your own; most people do.',
            items: [
              {
                icon: 'message',
                title: 'Two talks and a lightning one',
                text: 'Twenty-five minutes each, with questions. Recorded and captioned on our channel a week later.',
              },
              {
                icon: 'utensils',
                title: 'Pizza and soft drinks',
                text: 'Vegan, vegetarian and gluten-free boxes every time, and a few beers for those who want them.',
              },
              {
                icon: 'users',
                title: 'Hiring corner',
                text: 'A board for jobs and people looking. No recruiters working the room, please.',
              },
              {
                icon: 'shield',
                title: 'A code of conduct we enforce',
                text: 'Two named organisers are on hand every night if anything feels wrong.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'From the room',
            heading: 'Why people keep coming back',
            items: [
              {
                text: 'I gave my first ever talk here, shaking. They ran a rehearsal for me the week before. Now I speak at conferences.',
                title: 'Hana Sato',
                meta: 'Front-end developer, Leeds',
                image: { art: 'portrait' },
              },
              {
                text: 'Found my current job at the hiring corner, and two of my closest friends at the pizza table.',
                title: 'Dele Adewale',
                meta: 'Coming since 2019',
                image: { art: 'portrait' },
              },
              {
                text: 'The only meetup in the north where the talks are genuinely as good as the pizza.',
                title: 'Marta Kowalska',
                meta: 'Engineering manager, Bradford',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Fed and housed by',
            heading: 'Our sponsors',
            items: [
              { title: 'Hatch Works' },
              { title: 'Kirkgate Labs' },
              { title: 'Northern Byte' },
              { title: 'Aire Digital' },
              { title: 'Wharf Street Studio' },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Got something to show? Give a talk.',
            body: 'Half our speakers have never spoken before. We will help you shape it and rehearse it.',
            buttons: [
              { text: 'Pitch a Talk', link: pageLink('speak') },
              { text: 'Sponsor a Night', link: pageLink('sponsors') },
            ],
          },
        },
      ],
    },
    {
      key: 'events',
      title: 'Events',
      route: '/events',
      description:
        'Upcoming Leeds JS meetups and their talks, the running order of a night, the venue in Holbeck and answers on access, tickets and recordings.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Events',
            heading: 'Second Thursday of the month, every month but August.',
            body: 'Tickets open two weeks before each night and are always free. If you cannot come after all, release yours so someone on the waiting list can.',
            buttons: [
              { text: 'Email for Tickets', link: hello },
              { text: 'Find the Venue', link: map },
            ],
            image: { art: 'stripes', alt: 'Name badges laid out on the welcome desk' },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Coming up',
            heading: 'The next three nights',
            body: 'Talks are confirmed about six weeks ahead. Gaps are gaps we would love you to fill.',
            items: [
              {
                title: 'January: Less build, more web',
                meta: 'Thursday 14 January 2027',
                text: 'Priya Nair on signals, Callum Reid on deleting a build step, and a lightning talk from Jess Oduya.',
                image: { art: 'grid' },
              },
              {
                title: 'February: Accessibility night',
                meta: 'Thursday 11 February 2027',
                text: 'Screen reader testing live on stage with Sam Okoro, and Ellie Marsh on accessible charts.',
                image: { art: 'rings' },
              },
              {
                title: 'March: Your first open source PR',
                meta: 'Thursday 11 March 2027',
                text: 'A workshop night. Bring a laptop and leave with a merged pull request. One talk slot still open.',
                image: { art: 'stack' },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Running order',
            heading: 'How a night goes',
            body: 'We finish on time, because the last trains to Wakefield and Harrogate do not wait.',
            items: [
              {
                title: 'Doors, pizza and chat',
                meta: '6:30pm',
                text: 'Find a seat, find a slice.',
                points: [],
              },
              {
                title: 'Welcome and news',
                meta: '7:00pm',
                text: 'Five minutes, jobs board included.',
                points: [],
              },
              {
                title: 'First talk',
                meta: '7:05pm',
                text: 'Twenty-five minutes and questions.',
                points: [],
              },
              { title: 'Break', meta: '7:45pm', text: 'More pizza. Refill the tea.', points: [] },
              {
                title: 'Second talk, then lightning',
                meta: '8:00pm',
                text: 'The lightning talk is five minutes, strictly.',
                points: [],
              },
              {
                title: 'Pub',
                meta: '9:00pm',
                text: 'The Marshall Arms over the road, for anyone who wants to carry on.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'Before your first one',
            items: [
              {
                title: 'Do I need to be good at JavaScript?',
                text: 'No. Students, career changers and designers who write a bit of code come every month. Talks are pitched for a mixed room.',
              },
              {
                title: 'Is the venue accessible?',
                text: 'Step-free from the street, with a lift, an accessible toilet and a hearing loop. Ask for reserved seating when you book.',
              },
              {
                title: 'Are talks recorded?',
                text: 'Yes, with the speaker’s say-so, and captioned before they go up a week later. The audience is never filmed.',
              },
              {
                title: 'What if something goes wrong on the night?',
                text: 'Find either organiser in a lime lanyard, or email conduct@leedsjs.co.uk. We act on every report, in confidence.',
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'The venue',
            heading: 'Hatch Works, Holbeck',
            body: 'Twelve minutes’ walk from Leeds station, through Granary Wharf and under the arches.',
            items: [
              { icon: 'map', title: 'Address', text: '4 Marshall Street, Leeds LS11 9YJ' },
              { icon: 'clock', title: 'Doors', text: '6:30pm to 9pm, second Thursday' },
              { icon: 'mail', title: 'Email', text: 'hello@leedsjs.co.uk' },
            ],
            image: { art: 'arches', alt: 'The brick arches outside Hatch Works at dusk' },
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Want the talks in your inbox?',
            body: 'One email a month, the week tickets open.',
            buttons: [{ text: 'Ask to Join the List', link: hello }],
          },
        },
      ],
    },
    {
      key: 'speak',
      title: 'Speak',
      route: '/speak',
      description:
        'Give a talk at Leeds JS: our call for speakers is always open. First-time speakers get a mentor and a rehearsal, and we pay travel within the UK.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Call for speakers · always open',
            heading: 'Never given a talk? Good. Start here.',
            body: 'More than half of our talks come from people speaking for the first time. Tell us an idea in a paragraph and we will help with the rest.',
            buttons: [
              { text: 'Pitch a Talk', link: { kind: 'email', email: 'speak@leedsjs.co.uk' } },
              { text: 'See Past Nights', link: pageLink('events') },
            ],
            image: { art: 'portrait', alt: 'A speaker mid-sentence, a slide of code behind her' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'From an idea to the stage',
            body: 'Usually six to eight weeks, at your pace.',
            items: [
              {
                title: 'Send a paragraph',
                text: 'What you will talk about and why it matters to you. That is all.',
              },
              {
                title: 'A call with an organiser',
                text: 'Twenty minutes to shape it and pick a month that suits you.',
              },
              {
                title: 'Meet your mentor',
                text: 'A past speaker who reads your slides and listens to a run-through.',
              },
              {
                title: 'Rehearse in the room',
                text: 'An evening in the venue the week before, with the clicker and the mic.',
              },
              { title: 'Give the talk', text: 'Then let the room buy you a drink.' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What we give speakers',
            heading: 'You give us a talk, we look after you',
            body: 'Nobody makes money from Leeds JS, but nobody should be out of pocket for speaking either.',
            items: [
              {
                icon: 'car',
                title: 'Travel paid',
                text: 'Train fares within the UK, and a hotel night if you are coming from further than Manchester.',
              },
              {
                icon: 'users',
                title: 'A mentor',
                text: 'Optional, and every first-time speaker so far has said yes.',
              },
              {
                icon: 'image',
                title: 'A good recording',
                text: 'Two cameras, a clip mic and captions, yours to use however you like.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Pitch a talk',
            heading: 'Tell us your idea',
            body: 'We reply to every pitch within a fortnight, including the ones that are not right this time.',
            items: [
              { icon: 'mail', title: 'Email', text: 'speak@leedsjs.co.uk' },
              { icon: 'message', title: 'Not sure yet?', text: 'Ask us anything at a meetup' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Talk title', meta: 'text', text: 'A working title is fine' },
              { title: 'Length', meta: 'select', text: 'Lightning (5 min) or full (25 min)' },
              {
                title: 'What it is about',
                meta: 'textarea',
                text: 'A paragraph on the idea, and who would get the most from it',
              },
            ],
            buttons: [{ text: 'Send My Pitch' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Speaker questions',
            heading: 'What speakers ask us',
            items: [
              {
                title: 'Does it have to be about JavaScript?',
                text: 'Mostly. Talks on CSS, accessibility, design systems or working in teams are welcome if a web developer would get something from them.',
              },
              {
                title: 'Can I talk about my company’s product?',
                text: 'Only if the talk is useful to someone who will never buy it. Sales pitches get a polite no.',
              },
              {
                title: 'What if I get nervous?',
                text: 'Everyone does. You can have notes, a friend in the front row, and questions taken by an organiser if you prefer.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'sponsors',
      title: 'Sponsors',
      route: '/sponsors',
      description:
        'Sponsor Leeds JS: pay for a night’s pizza, a year of community support or a headline slot, in front of 120 web developers a month in Leeds.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Sponsors',
            heading: 'Keep a free meetup free.',
            body: 'Our sponsors pay for the pizza, the captions and the speakers’ train fares. In return, a room of developers knows your name and likes you for it.',
            buttons: [
              { text: 'Email About Sponsoring', link: sponsors },
              { text: 'Come to a Night', link: pageLink('events') },
            ],
            image: { art: 'stack', alt: 'Pizza boxes stacked by the stage' },
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: '2027 sponsors',
            heading: 'Thank you to',
            items: [
              { title: 'Hatch Works' },
              { title: 'Kirkgate Labs' },
              { title: 'Northern Byte' },
              { title: 'Aire Digital' },
              { title: 'Wharf Street Studio' },
              { title: 'Calls Landing' },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Packages',
            heading: 'Three ways to help',
            body: 'Prices are plus VAT. Leeds JS is run as a not-for-profit community interest company, and every penny is spent on the nights.',
            items: [
              {
                title: 'Pizza Night',
                meta: '£350',
                text: 'Feed one meetup.',
                points: [
                  'Thanked from the stage',
                  'Your logo on the night’s slides',
                  'A post on the jobs board',
                ],
                button: { text: 'Feed a Night', link: sponsors },
              },
              {
                title: 'Community',
                meta: '£1,200 a year',
                text: 'Most sponsors choose this.',
                points: [
                  'Your logo here all year',
                  'Jobs board posts every month',
                  'Two minutes on stage once a year',
                ],
                button: { text: 'Become a Sponsor', link: sponsors },
              },
              {
                title: 'Headline',
                meta: '£3,000 a year',
                text: 'For one company at a time.',
                points: [
                  'Everything in Community',
                  'Your name on the recordings',
                  'Pays every first-time speaker’s travel',
                ],
                button: { text: 'Ask About Headline', link: sponsors },
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Who comes',
            heading: 'The room, roughly',
            body: 'From our 2026 survey of 340 people who came at least once.',
            buttons: [{ text: 'Email for the Full Survey', link: sponsors }],
            items: [
              { title: '120', text: 'People on a typical night' },
              { title: '41%', text: 'With five or more years’ experience' },
              { title: '38%', text: 'Women and non-binary attendees' },
              { title: '2,400', text: 'On the monthly email list' },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Hiring web developers in Leeds?',
            body: 'There is no better room to be thanked in. Tell us what you have in mind.',
            buttons: [{ text: 'Email Us', link: sponsors }],
          },
        },
      ],
    },
  ],
};
