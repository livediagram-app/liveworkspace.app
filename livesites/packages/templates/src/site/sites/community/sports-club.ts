// A grassroots football club in Darlington: teams, fixtures, joining and sponsors (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const secretary = { kind: 'email' as const, email: 'secretary@harrowgaterovers.co.uk' };
const welfare = { kind: 'email' as const, email: 'welfare@harrowgaterovers.co.uk' };
const sponsorship = { kind: 'email' as const, email: 'sponsors@harrowgaterovers.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Harrowgate%20Hill%20Darlington',
};

export const SPORTS_CLUB_SITE: SiteTemplate = {
  id: 'sports-club',
  name: 'Harrowgate Rovers FC',
  label: 'Sports club',
  blurb:
    'A grassroots sports club with its teams and training times, fixtures, subs, a welfare officer to contact and sponsorship packages.',
  category: 'Community',
  keywords: [
    'sports club',
    'football club',
    'grassroots',
    'junior football',
    'fixtures',
    'team',
    'sponsorship',
    'training',
  ],
  theme: templateTheme({
    type: themeType('bebas-neue', 'inter', 400, 1.41, {
      headingTracking: 0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#f4f5f7',
      surface: '#ffffff',
      text: '#0f1b2d',
      muted: '#475266',
      accent: '#8a1c3c',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0d1420',
      surface: '#162032',
      text: '#f4f5f7',
      muted: '#aab4c4',
      accent: '#e8879f',
      'accent-ink': '#0d1420',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Claret Kit',
  description:
    'Harrowgate Rovers is a grassroots football club in Darlington with nineteen teams from under-7s to veterans, girls’ and walking football, at Harrowgate Hill Rec.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Harrowgate Rovers FC',
      buttons: [{ text: 'Join the Club', link: pageLink('join') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'ROVERS',
      body: 'Grassroots football for everyone in north Darlington since 1983.',
      note: '© 2027 Harrowgate Rovers FC · England Football Accredited · Affiliated to the Durham County FA',
      items: [
        { title: 'Ground', text: 'Harrowgate Hill Rec\nThompson Street West, Darlington DL3 0PL' },
        {
          title: 'Club Welfare Officer',
          text: 'Karen Lister, 07700 900 714\nwelfare@harrowgaterovers.co.uk',
        },
        { title: 'Secretary', text: 'secretary@harrowgaterovers.co.uk\n01632 960 781' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Harrowgate Rovers FC, Darlington: nineteen grassroots football teams for boys, girls, adults and walking football. Free taster sessions every Saturday.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Grassroots football, Darlington, since 1983',
            heading: 'Nineteen teams. One badge. Everyone plays.',
            body: 'From under-7s kicking their first ball to the over-60s walking football, Rovers is a club for anyone in north Darlington who wants a game. Your first two sessions are free.',
            buttons: [
              { text: 'Book a Free Taster', link: pageLink('join') },
              { text: 'Find Your Team', link: pageLink('teams') },
            ],
            image: {
              art: 'stripes',
              alt: 'Under-10s in claret shirts celebrating a goal at Harrowgate Hill Rec',
            },
          },
        },
        {
          variant: 'stats.spotlight',
          content: {
            eyebrow: 'The club in 2026–27',
            heading: 'Rovers by numbers',
            items: [
              { title: '340', text: 'Players, aged 5 to 74' },
              { title: '19', text: 'Teams across boys, girls, adults and walking football' },
              { title: '46', text: 'FA-qualified volunteer coaches' },
              { title: '£0', text: 'Paid to any of them' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'Football for',
            heading: 'Find your game',
            body: 'Every team trains once a week and plays most weekends from September to May.',
            items: [
              {
                icon: 'star',
                title: 'Juniors, under-7s to under-16s',
                text: 'Twelve mixed and boys’ teams in the South Durham Youth League.',
                image: { art: 'stripes', alt: 'An under-9s training session with cones and bibs' },
              },
              {
                icon: 'heart',
                title: 'Girls’ football',
                text: 'Four teams from under-8s to under-14s, and Wildcats sessions for 5 to 11s.',
                image: { art: 'blob', alt: 'The under-12 girls in a team huddle' },
              },
              {
                icon: 'users',
                title: 'Men’s and women’s',
                text: 'Saturday and Sunday sides at open-age level.',
              },
              {
                icon: 'clock',
                title: 'Walking football',
                text: 'Over-50s, Tuesday mornings. No running, plenty of tea.',
              },
              {
                icon: 'shield',
                title: 'Ability football',
                text: 'A Sunday session for players with learning or physical disabilities.',
              },
            ],
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Latest',
            heading: 'Club news',
            body: 'Results, match reports and the odd bit of good news from the committee.',
            items: [
              {
                title: 'Under-12 girls into the cup semi-final',
                meta: 'Saturday 19 December',
                text: 'A 3–2 win away at Middleton Lions, with a late winner from Ellie Barnes.',
                image: { art: 'sun' },
              },
              {
                title: 'New floodlights on pitch two',
                meta: 'December 2026',
                text: 'Paid for by the summer fun day and a grant from the council’s sport fund.',
                image: { art: 'grid' },
              },
              {
                title: 'Walking football turns five',
                meta: 'November 2026',
                text: 'Cake, a commemorative match and a squad of 28 regulars.',
                image: { art: 'rings' },
              },
              {
                title: 'Coaches wanted for under-7s',
                meta: 'November 2026',
                text: 'We pay for your FA Introduction to Coaching Football course.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Our sponsors',
            heading: 'Backed by local business',
            items: [
              { title: 'Skerne Motors' },
              { title: 'North Road Fisheries' },
              { title: 'Whinfield Builders' },
              { title: 'Haughton Physio' },
              { title: 'The Brickyard Café' },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Come and have a kick about.',
            body: 'Two free sessions for any age. Boots or trainers, shin pads and a water bottle. That is all.',
            buttons: [
              { text: 'Book a Free Taster', link: pageLink('join') },
              { text: 'See the Fixtures', link: pageLink('fixtures') },
            ],
          },
        },
      ],
    },
    {
      key: 'teams',
      title: 'Teams',
      route: '/teams',
      description:
        'Harrowgate Rovers teams and training times: juniors under-7s to under-16s, girls’ football, open-age men and women, walking football and ability football.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Teams',
            heading: 'A team for every age, and a coach who knows your name.',
            body: 'Junior teams are grouped by school year, so mates play together. All training is at Harrowgate Hill Rec unless it says otherwise.',
            buttons: [
              { text: 'Book a Free Taster', link: pageLink('join') },
              { text: 'Ask the Secretary', link: secretary },
            ],
            image: {
              art: 'grid',
              alt: 'Two pitches marked out at Harrowgate Hill Rec on a frosty morning',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Training times',
            heading: 'When and where',
            body: 'Times are for the 2026–27 season. Winter training is under the floodlights on pitch two.',
            items: [
              {
                title: 'Under-7s to under-9s',
                meta: 'Saturday 9am',
                text: 'Fun, small-sided games, no league tables.',
                points: ['Five mixed teams', 'Wildcats girls’ sessions at 10am'],
              },
              {
                title: 'Under-10s to under-13s',
                meta: 'Tuesday 6pm',
                text: 'Matches on Saturday mornings.',
                points: ['Five boys’ and mixed teams', 'Two girls’ teams, Wednesday 6pm'],
              },
              {
                title: 'Under-14s to under-16s',
                meta: 'Thursday 6:30pm',
                text: 'Matches on Sunday mornings.',
                points: ['Three boys’ teams', 'One girls’ team'],
              },
              {
                title: 'Open age',
                meta: 'Wednesday 7:30pm',
                text: 'Men’s Saturday and Sunday sides, women’s Sunday side.',
                points: ['Training at the 3G pitch, Eastbourne', 'Match fee £5'],
              },
              {
                title: 'Walking and ability football',
                meta: 'Tue 10am, Sun 11am',
                text: 'Gentle, friendly and very sociable.',
                points: ['Walking football for over-50s', 'Ability football for all ages'],
              },
            ],
          },
        },
        {
          variant: 'team.grid',
          content: {
            eyebrow: 'Coaches',
            heading: 'Some of the people on the touchline',
            body: 'Every coach is a volunteer with an enhanced DBS check, FA safeguarding training and an in-date first aid certificate.',
            items: [
              {
                title: 'Steve Garbutt',
                meta: 'Under-12s · UEFA C licence',
                image: { art: 'portrait' },
              },
              { title: 'Aisha Rahman', meta: 'Girls’ section lead', image: { art: 'portrait' } },
              { title: 'Mick Dobson', meta: 'Walking football', image: { art: 'portrait' } },
              { title: 'Lauren Pickering', meta: 'Women’s first team', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'How we coach',
            heading: 'What every team signs up to',
            body: 'We are England Football Accredited, which means we are checked on all of this.',
            items: [
              {
                icon: 'users',
                title: 'Equal game time',
                text: 'In the juniors, every player plays at least half of every match. No exceptions.',
              },
              {
                icon: 'shield',
                title: 'Respect on the touchline',
                text: 'Parents sign our code of conduct. No shouting at referees, who are often fifteen.',
              },
              {
                icon: 'heart',
                title: 'Fun first',
                text: 'Under-11s do not keep league tables. Coaches are judged on players who stay, not trophies.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Found your team? Book a free taster.',
            body: 'The coach will be expecting you.',
            buttons: [{ text: 'Book a Taster', link: pageLink('join') }],
          },
        },
      ],
    },
    {
      key: 'fixtures',
      title: 'Fixtures',
      route: '/fixtures',
      description:
        'Harrowgate Rovers fixtures and results for January 2027, last season’s record, match day information and how to find the ground in Darlington.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Fixtures',
            heading: 'Come and shout for the claret.',
            body: 'Home games are free to watch. Pitch closures are posted here and on the club WhatsApp by 8am on match days.',
            buttons: [
              { text: 'Find the Ground', link: map },
              { text: 'Join a Team', link: pageLink('join') },
            ],
            image: { art: 'stripes', alt: 'Supporters along the rail at a Sunday morning match' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Coming up',
            heading: 'Next fixtures',
            body: 'Kick-off times can change. Your team’s manager has the final word.',
            items: [
              {
                title: 'Rovers U12 Girls v Middleton Lions',
                meta: 'Sat 9 Jan · 10am · Home',
                text: 'Pitch one. Cup semi-final.',
                image: { art: 'sun' },
              },
              {
                title: 'Rovers Men v Cockerton Albion',
                meta: 'Sat 9 Jan · 2pm · Home',
                text: 'Skerne Valley League, Division One.',
                image: { art: 'stripes' },
              },
              {
                title: 'Yarm Valley v Rovers U14',
                meta: 'Sun 10 Jan · 10:30am · Away',
                text: 'Meet at the Rec at 9:30am for lifts.',
                image: { art: 'grid' },
              },
              {
                title: 'Rovers Women v Shildon Railway Ladies',
                meta: 'Sun 10 Jan · 2pm · Home',
                text: 'Pitch two, under the lights if needed.',
                image: { art: 'rings' },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: '2025–26 season',
            heading: 'Last season',
            items: [
              { title: '412', text: 'Matches played across every team' },
              { title: '3', text: 'Cups won (U13 boys, U10 girls, men’s Sunday)' },
              { title: '1', text: 'Promotion, the men’s Saturday side' },
              { title: '0', text: 'Red cards for dissent, which we are proudest of' },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Match days',
            heading: 'Coming to watch',
            items: [
              {
                title: 'Where do I park?',
                text: 'On Thompson Street West, not on the grass. There are four blue badge spaces by the clubhouse.',
              },
              {
                title: 'Is there food?',
                text: 'The clubhouse hatch does bacon rolls, tea and hot chocolate on Saturday and Sunday mornings.',
              },
              {
                title: 'Can I bring my dog?',
                text: 'On a lead and away from the pitch side, please, and bag it.',
              },
              {
                title: 'Who are the referees?',
                text: 'Often young people starting out. Our touchline rule: applause only, never advice.',
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'The ground',
            heading: 'Harrowgate Hill Rec',
            body: 'Five minutes from the North Road roundabout, with changing rooms, toilets and a clubhouse.',
            items: [
              { icon: 'map', title: 'Address', text: 'Thompson Street West, Darlington DL3 0PL' },
              { icon: 'car', title: 'Parking', text: 'On the street, and four blue badge bays' },
              { icon: 'phone', title: 'Match day contact', text: '07700 900 781' },
            ],
            image: { art: 'grid', alt: 'The clubhouse and two pitches from the car park' },
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
      ],
    },
    {
      key: 'join',
      title: 'Join',
      route: '/join',
      description:
        'Join Harrowgate Rovers: two free taster sessions, then subs from £18 a month with sibling discounts and help with costs. Kit, safeguarding and how to sign up.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Join Rovers',
            heading: 'Two free sessions, then decide.',
            body: 'Tell us your age or your child’s school year and we will put you in touch with the right coach. No trials for juniors: everyone who wants to play, plays.',
            buttons: [
              { text: 'Book a Taster', link: secretary },
              { text: 'See the Teams', link: pageLink('teams') },
            ],
            image: {
              art: 'portrait',
              alt: 'A young player pulling on a claret shirt for the first time',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How to join',
            heading: 'From taster to first match',
            body: 'Most new players are signed and playing within three weeks.',
            items: [
              {
                title: 'Book a taster',
                text: 'Use the form below. The coach will reply within a few days.',
              },
              { title: 'Try two sessions', text: 'Free, no commitment. Wear what you have.' },
              {
                title: 'Register',
                text: 'We send a form, and register you with the league and the FA.',
              },
              {
                title: 'Get your kit',
                text: 'Match shirts are the club’s. You buy socks and shorts, £16.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Subs for 2026–27',
            heading: 'What it costs',
            body: 'Subs pay for pitch hire, referees, kit and insurance. If cost is a worry, speak to the secretary in confidence: no child is turned away.',
            items: [
              {
                title: 'Mini soccer (U7 to U9)',
                meta: '£18 a month',
                text: 'September to May.',
                points: ['Weekly training', 'Saturday games', 'Second sibling half price'],
                button: { text: 'Book a Taster', link: secretary },
              },
              {
                title: 'Juniors (U10 to U16)',
                meta: '£24 a month',
                text: 'September to May.',
                points: ['Weekly training', 'League and cup matches', 'Second sibling half price'],
                button: { text: 'Book a Taster', link: secretary },
              },
              {
                title: 'Adults',
                meta: '£120 a year',
                text: 'Plus £5 a match.',
                points: [
                  'Training and matches',
                  'Walking football £3 a session',
                  'Ability football free',
                ],
                button: { text: 'Get in Touch', link: secretary },
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Book a taster',
            heading: 'Tell us who wants to play',
            body: 'Parents or carers, please fill this in for anyone under 18.',
            items: [
              { icon: 'mail', title: 'Secretary', text: 'secretary@harrowgaterovers.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 781' },
            ],
            fields: [
              { title: 'Player’s name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Your email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Age group',
                meta: 'select',
                text: 'School year, or adult, walking or ability',
              },
              {
                title: 'Anything we should know?',
                meta: 'textarea',
                text: 'Experience, medical needs, or a friend already in a team',
              },
            ],
            buttons: [{ text: 'Book a Taster' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Safeguarding and welfare',
            heading: 'Keeping players safe',
            items: [
              {
                title: 'Who do I talk to if I am worried about a child?',
                text: 'Our Club Welfare Officer, Karen Lister, on 07700 900 714 or welfare@harrowgaterovers.co.uk. You can also contact the Durham County FA’s safeguarding officer. If a child is in immediate danger, call 999.',
              },
              {
                title: 'Are coaches checked?',
                text: 'Every coach and team manager has an enhanced DBS check, renewed every three years, and has completed FA safeguarding training.',
              },
              {
                title: 'Can parents stay and watch?',
                text: 'Please do. Parents of under-12s must stay on site during training and matches.',
              },
              {
                title: 'Who do I tell about medical needs?',
                text: 'Your child’s coach and the welfare officer. We keep it confidential and make sure the first aider knows.',
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Club contacts',
            heading: 'Who to ask',
            body: 'All volunteers, so please allow a day or two for a reply.',
            items: [
              { icon: 'shield', title: 'Welfare officer, Karen Lister', text: '07700 900 714' },
              {
                icon: 'mail',
                title: 'Secretary, Paul Hindmarsh',
                text: 'secretary@harrowgaterovers.co.uk',
              },
              {
                icon: 'heart',
                title: 'Girls’ section, Aisha Rahman',
                text: 'girls@harrowgaterovers.co.uk',
              },
            ],
            fields: [],
            buttons: [{ text: 'Email the Welfare Officer', link: welfare }],
          },
        },
      ],
    },
    {
      key: 'sponsors',
      title: 'Sponsors',
      route: '/sponsors',
      description:
        'Sponsor Harrowgate Rovers FC in Darlington: shirt sponsorship, pitchside boards and match balls, seen by 340 players and their families every week.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Sponsorship',
            heading: 'Put your name on a shirt that 340 families wash.',
            body: 'Sponsorship keeps our subs low and our kit decent. In return, your business is part of the most loyal crowd in north Darlington.',
            buttons: [
              { text: 'Talk to Us', link: sponsorship },
              { text: 'See the Teams', link: pageLink('teams') },
            ],
            image: {
              art: 'stripes',
              alt: 'A claret home shirt with a sponsor’s name across the front',
            },
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: '2026–27 sponsors',
            heading: 'Thank you to',
            items: [
              { title: 'Skerne Motors' },
              { title: 'North Road Fisheries' },
              { title: 'Whinfield Builders' },
              { title: 'Haughton Physio' },
              { title: 'The Brickyard Café' },
              { title: 'Cockerton Carpets' },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Packages',
            heading: 'Sponsorship for 2027–28',
            body: 'Shirt deals run for two seasons, the life of a kit.',
            items: [
              {
                title: 'Match ball',
                meta: '£60',
                text: 'One home match.',
                points: ['Named in the match report', 'A thank-you post on our pages'],
                button: { text: 'Sponsor a Match Ball', link: sponsorship },
              },
              {
                title: 'Team shirt',
                meta: '£900',
                text: 'Two seasons, one team.',
                points: [
                  'Your logo on the front of every shirt',
                  'A team photo for your wall',
                  'Logo on this page',
                ],
                button: { text: 'Sponsor a Team', link: sponsorship },
              },
              {
                title: 'Pitchside board',
                meta: '£250 a year',
                text: 'Facing the main pitch.',
                points: ['A 2.4m board, printed for you', 'Seen every Saturday and Sunday'],
                button: { text: 'Book a Board', link: sponsorship },
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Your audience',
            heading: 'Who sees your name',
            body: 'Figures from our 2026 season.',
            buttons: [{ text: 'Ask for a Pack', link: sponsorship }],
            items: [
              { title: '340', text: 'Players, most with two parents on the touchline' },
              { title: '3,200', text: 'Visitors to the Rec on a typical match weekend' },
              { title: '1,850', text: 'Followers on the club pages' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Sponsors',
            heading: 'Why they sponsor',
            items: [
              {
                text: 'Half my customers are Rovers parents. It is the best £900 I spend all year.',
                title: 'Gary Teasdale',
                meta: 'Skerne Motors',
                image: { art: 'portrait' },
              },
              {
                text: 'My lad played for the under-9s. Now my name is on their shirts. That is lovely.',
                title: 'Joanne Wilkes',
                meta: 'Haughton Physio',
                image: { art: 'portrait' },
              },
              {
                text: 'They send us a photo of the team every season. It is on the wall by the till.',
                title: 'Tony Mancini',
                meta: 'North Road Fisheries',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Want your name on the claret?',
            body: 'Email our sponsorship lead and we will send a pack within a week.',
            buttons: [{ text: 'Email About Sponsoring', link: sponsorship }],
          },
        },
      ],
    },
  ],
};
