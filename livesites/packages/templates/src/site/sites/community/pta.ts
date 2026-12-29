// A primary school PTA: its events, volunteering and fundraising (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const pta = { kind: 'email' as const, email: 'friends@elmwoodprimary.co.uk' };
const treasurer = { kind: 'email' as const, email: 'treasurer@elmwoodprimary.co.uk' };

export const PTA_SITE: SiteTemplate = {
  id: 'pta',
  name: 'Friends of Elmwood Primary',
  label: 'School PTA',
  blurb:
    'A school PTA site with the year’s events, easy ways to volunteer, what the money paid for and who to contact.',
  category: 'Community',
  keywords: [
    'pta',
    'school',
    'parents',
    'friends of',
    'fundraising',
    'summer fair',
    'volunteer',
    'primary school',
  ],
  theme: templateTheme({
    type: themeType('fraunces', 'manrope', 600, 1.33, {
      headingTracking: -0.025,
      baseSize: 18,
    }),
    palette: {
      background: '#f3f8ff',
      surface: '#ffffff',
      text: '#14213d',
      muted: '#46557a',
      accent: '#c62f2f',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#101a2e',
      surface: '#18243d',
      text: '#f3f8ff',
      muted: '#b8c4dc',
      accent: '#ff8a7a',
      'accent-ink': '#101a2e',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Crayon Box',
  description:
    'Friends of Elmwood Primary is the parents, carers and staff association of Elmwood Primary School, Leicester: events, volunteering and fundraising for the children.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Friends of Elmwood',
      buttons: [{ text: 'Lend a Hand', link: pageLink('volunteer') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Friends of Elmwood Primary',
      body: 'Every parent, carer and member of staff at Elmwood is a Friend. No joining fee, no meetings you have to go to.',
      note: '© 2027 Friends of Elmwood Primary School · Registered charity no. 1162518',
      items: [
        { title: 'School', text: 'Elmwood Primary School\nElmwood Road, Leicester LE2 3PQ' },
        { title: 'Contact the PTA', text: 'friends@elmwoodprimary.co.uk' },
        {
          title: 'Safeguarding concerns',
          text: 'Mrs Okoro, Designated Safeguarding Lead\nSchool office 01632 960 650',
        },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Friends of Elmwood Primary, the school’s PTA in Leicester: what is coming up, what last year’s fundraising paid for, and how to help for as little as an hour.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Elmwood Primary School PTA, Leicester',
            heading: 'Discos, cake sales and a new reading shed. Made by parents.',
            body: 'We are the parents, carers and teachers who raise money for the extras that make Elmwood a lovely place to be six. Every grown-up at the school is already a member.',
            buttons: [
              { text: 'What’s Coming Up', link: pageLink('events') },
              { text: 'Lend a Hand', link: pageLink('volunteer') },
            ],
            image: {
              art: 'blob',
              alt: 'Children in the new reading shed, cushions and bunting everywhere',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: '2025–26',
            heading: 'Last school year, together',
            items: [
              { title: '£14,280', text: 'Raised' },
              { title: '11', text: 'Events run' },
              { title: '96', text: 'Parents who helped at least once' },
              { title: '420', text: 'Children who benefited' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Where it went',
            heading: 'What your cake money bought',
            body: 'The staff tell us what would help most, and the committee votes in the open each term.',
            items: [
              {
                icon: 'book',
                title: 'The reading shed',
                text: '£6,400 for a cabin on the field with 600 new books, opened in June.',
              },
              {
                icon: 'car',
                title: 'Cheaper trips',
                text: '£3,100 off every class trip, so no child misses out because of the cost.',
              },
              {
                icon: 'music',
                title: 'Year 6 leavers’ show',
                text: '£1,200 for lighting, costumes and the hoodies they will not take off.',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Coming up',
            heading: 'This term',
            body: 'Everything is on the school calendar too. Put the summer fair in your diary now.',
            items: [
              {
                title: 'Spring disco',
                meta: 'Fri 12 Feb',
                text: 'Reception to Year 2 at 3:30pm, Years 3 to 6 at 5pm. £3 with squash and crisps.',
                points: [],
              },
              {
                title: 'Mother’s Day gift room',
                meta: 'Thu 4 Mar',
                text: 'Gifts at £2 each, wrapped by the children themselves.',
                points: [],
              },
              {
                title: 'Easter bonnet parade',
                meta: 'Fri 26 Mar',
                text: 'On the playground at 2:30pm, judged by the lunchtime team.',
                points: [],
              },
              {
                title: 'Quiz night (grown-ups only)',
                meta: 'Sat 17 Apr',
                text: 'In the school hall, tables of six, £5 a head.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'From the head',
            heading: 'Why it matters',
            items: [
              {
                text: 'Our budget covers the essentials. Friends of Elmwood pays for the bits the children remember for the rest of their lives.',
                title: 'Mr Daniel Kaur',
                meta: 'Headteacher, Elmwood Primary',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Got an hour this term?',
            body: 'That is all it takes. Sign up for one job, once.',
            buttons: [{ text: 'Lend a Hand', link: pageLink('volunteer') }],
          },
        },
      ],
    },
    {
      key: 'events',
      title: 'Events',
      route: '/events',
      description:
        'Friends of Elmwood events for 2027: discos, the Christmas fair, quiz night, the summer fair and more, with dates, prices and what to bring.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Events 2027',
            heading: 'Something to look forward to every half term.',
            body: 'Most events are straight after school on the field or in the hall. Children must be with a grown-up unless it says otherwise.',
            buttons: [
              { text: 'Help at an Event', link: pageLink('volunteer') },
              { text: 'Ask a Question', link: pta },
            ],
            image: { art: 'stripes', alt: 'Bunting across the playground on summer fair day' },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'The big three',
            heading: 'Our main events',
            body: 'These raise about two thirds of the year’s money, and need the most hands.',
            items: [
              {
                title: 'Sponsored walk',
                meta: 'Friday 21 May 2027, all day',
                text: 'Every class walks laps of the field. Sponsor forms come home in book bags.',
                image: { art: 'leaf' },
              },
              {
                title: 'Summer fair',
                meta: 'Saturday 26 June 2027, 11am to 3pm',
                text: 'Bouncy castle, the teachers’ stocks, a dog show and a barbecue. Our biggest day.',
                image: { art: 'sun' },
              },
              {
                title: 'Christmas fair',
                meta: 'Friday 3 December 2027, 3:15 to 6pm',
                text: 'Santa’s grotto (£3), the tombola, a class-made craft stall and mulled apple juice.',
                image: { art: 'rings' },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Prices',
            heading: 'What things cost',
            body: 'We keep everything cheap on purpose. If cost is ever a worry, have a quiet word with the school office and it is sorted, no questions.',
            items: [
              {
                title: 'Discos',
                meta: '£3',
                text: 'Each child, with a drink and crisps.',
                points: ['Three a year', 'Grown-ups free'],
              },
              {
                title: 'Summer fair',
                meta: 'Free entry',
                text: 'Rides and stalls 50p to £2.',
                points: [
                  'Wristband for unlimited bouncy castle £5',
                  'Card payments at every stall',
                ],
              },
              {
                title: 'Quiz night',
                meta: '£5',
                text: 'Per grown-up, with a curry from the Year 4 parents.',
                points: ['Tables of six', 'Bring your own drinks'],
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Good to know',
            heading: 'Event questions',
            items: [
              {
                title: 'Can I pay by card?',
                text: 'Yes, at every event. We still take cash, and the tombola loves coins.',
              },
              {
                title: 'Are events accessible?',
                text: 'The hall and field are step-free, and there is a quiet room at every disco. Ask us about anything else.',
              },
              {
                title: 'Can I donate a prize?',
                text: 'Please. Leave unwanted gifts (in date, unopened) in the box by the office.',
              },
              {
                title: 'Can younger siblings come?',
                text: 'Yes, to everything except the discos, which are for Elmwood children only.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Could you run a stall at the summer fair?',
            body: 'Two hours, a cash tin and lots of thanks.',
            buttons: [{ text: 'Volunteer', link: pageLink('volunteer') }],
          },
        },
      ],
    },
    {
      key: 'volunteer',
      title: 'Volunteer',
      route: '/volunteer',
      description:
        'Volunteer with Friends of Elmwood: bake, run a stall for an hour, lend a skill or join the committee. No meetings required, and how safeguarding works.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Volunteer',
            heading: 'One hour, once, is a real help.',
            body: 'Nobody has to come to meetings or sign up for the year. Tell us what you can do and when, and we will only ask when it fits.',
            buttons: [
              { text: 'Sign Up Below', link: pta },
              { text: 'See the Events', link: pageLink('events') },
            ],
            image: { art: 'portrait', alt: 'Parents laughing behind the cake stall' },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Ways to help',
            heading: 'Pick whatever suits you',
            body: 'Working parents: plenty of these can be done from home or on a Saturday.',
            items: [
              {
                icon: 'utensils',
                title: 'Bake',
                text: 'A tray of something for a cake sale. Shop-bought is fine; we will not tell.',
              },
              {
                icon: 'clock',
                title: 'An hour at an event',
                text: 'Run the tombola or the face painting while someone else has a break.',
              },
              {
                icon: 'briefcase',
                title: 'Lend a skill',
                text: 'Design a poster, check our accounts, or ask your employer to match fund us.',
              },
              {
                icon: 'users',
                title: 'Class rep',
                text: 'Pass on news to your child’s class WhatsApp group. Ten minutes a month.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From our chair',
            heading: 'Dear Elmwood grown-ups,',
            body: 'I joined the PTA because my daughter came home from a disco covered in glitter and happier than I had seen her all term. I stayed because it is the easiest way to meet other parents.\n\nWe are not cliquey, I promise. Come and say hello at the gate, or just sign up for one hour below.\n\nFarah Siddiqui, chair (mum of Zara, Year 3)',
            buttons: [{ text: 'Email Farah', link: pta }],
            image: { art: 'portrait', alt: 'Farah Siddiqui at the school gate' },
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'The committee',
            heading: 'Who keeps it ticking',
            body: 'Elected at the AGM every September. Anyone can stand.',
            items: [
              { title: 'Farah Siddiqui', meta: 'Chair', image: { art: 'portrait' } },
              { title: 'Ben Achterberg', meta: 'Treasurer', image: { art: 'portrait' } },
              { title: 'Chloe Mensah', meta: 'Secretary', image: { art: 'portrait' } },
              { title: 'Miss Holt', meta: 'Staff rep, Year 2', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Sign up',
            heading: 'Tell us how you could help',
            body: 'We keep your details only to ask you about PTA jobs, and never share them.',
            items: [
              { icon: 'mail', title: 'Email', text: 'friends@elmwoodprimary.co.uk' },
              { icon: 'message', title: 'In person', text: 'Look for the red lanyards at pick-up' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Your child’s class', meta: 'text', text: 'For example, Oak (Year 3)' },
              {
                title: 'I could help with',
                meta: 'select',
                text: 'Baking, events, a skill, class rep',
              },
              {
                title: 'Anything else?',
                meta: 'textarea',
                text: 'When you are free, or a skill we might not have thought of',
              },
            ],
            buttons: [{ text: 'Count Me In' }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Volunteering and safeguarding',
            heading: 'Before you help',
            items: [
              {
                title: 'Do I need a DBS check?',
                text: 'Not for most PTA jobs, because a member of staff is always present when children are. Anyone running a regular activity with children has an enhanced check, arranged by the school.',
              },
              {
                title: 'Who do I tell if I am worried about a child?',
                text: 'Mrs Okoro, the school’s Designated Safeguarding Lead, on 01632 960 650, the same day. If a child is in immediate danger, call 999. Never investigate yourself.',
              },
              {
                title: 'Can I take photos at events?',
                text: 'Of your own children only, please, and not on social media if other children are in them. Some children must not be photographed.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'fundraising',
      title: 'Fundraising',
      route: '/fundraising',
      description:
        'How Friends of Elmwood raises money and spends it: last year’s accounts, the Elmwood 100 Club, match funding from employers and local businesses who help.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Fundraising',
            heading: 'Every penny, counted and spent on the children.',
            body: 'We are a registered charity, our accounts are checked every year by an independent examiner, and we publish what we spend here.',
            buttons: [
              { text: 'Join the 100 Club', link: treasurer },
              { text: 'Ask the Treasurer', link: treasurer },
            ],
            image: { art: 'stack', alt: 'Jars of coins lined up on a classroom windowsill' },
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Spent in 2025–26',
            heading: 'Where the £14,280 went',
            items: [
              { title: '£6,400', text: 'The reading shed and its books' },
              { title: '£3,100', text: 'Lowering the cost of every class trip' },
              { title: '£1,900', text: 'Playground games and outdoor kit' },
              { title: '£1,200', text: 'Year 6 leavers’ show and hoodies' },
              { title: '£1,680', text: 'Kept back for next year’s float and insurance' },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Easy ways to give',
            heading: 'Regular giving',
            body: 'Small, regular amounts help us plan. Gift Aid adds 25% if you pay UK tax.',
            items: [
              {
                title: 'Elmwood 100 Club',
                meta: '£2 a month',
                text: 'A monthly prize draw.',
                points: [
                  'Half the pot goes to prizes',
                  'Drawn at Friday assembly',
                  'Over-18s only',
                ],
                button: { text: 'Join the 100 Club', link: treasurer },
              },
              {
                title: 'Match funding',
                meta: 'Doubles it',
                text: 'The one that raises most.',
                points: [
                  'Many employers match what you raise',
                  'We fill in the forms with you',
                  'Raised £2,300 last year',
                ],
                button: { text: 'Ask About Matching', link: treasurer },
              },
              {
                title: 'Uniform swap',
                meta: 'Pay what you can',
                text: 'Pre-loved uniform, every Friday.',
                points: ['By the office, 3:15pm', 'Donations washed please'],
                button: { text: 'Find Out More', link: pta },
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Local businesses who helped this year',
            heading: 'Thank you',
            items: [
              { title: 'Stoneygate Bakery' },
              { title: 'Clarendon Park Pharmacy' },
              { title: 'Queens Road Lettings' },
              { title: 'Knighton Hardware' },
              { title: 'The Corner Café' },
              { title: 'Leicester Print Co.' },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Contacts',
            heading: 'Who to ask',
            body: 'For anything about your child’s learning or welfare, talk to the school, not the PTA.',
            items: [
              { icon: 'mail', title: 'PTA', text: 'friends@elmwoodprimary.co.uk' },
              { icon: 'chart', title: 'Treasurer, Ben', text: 'treasurer@elmwoodprimary.co.uk' },
              {
                icon: 'shield',
                title: 'Safeguarding, Mrs Okoro (DSL)',
                text: 'School office, 01632 960 650',
              },
              { icon: 'home', title: 'School office', text: 'office@elmwoodprimary.co.uk' },
            ],
            fields: [],
            buttons: [{ text: 'Email the PTA', link: pta }],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Rather give your time?',
            body: 'One hour at one event makes a difference.',
            buttons: [{ text: 'Volunteer', link: pageLink('volunteer') }],
          },
        },
      ],
    },
  ],
};
