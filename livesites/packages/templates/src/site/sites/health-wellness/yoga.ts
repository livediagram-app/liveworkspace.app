// A yoga studio (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'namaste@stillwateryoga.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960615' };

export const YOGA_SITE: SiteTemplate = {
  id: 'yoga',
  name: 'Stillwater Yoga',
  label: 'Yoga or pilates studio',
  blurb:
    'A yoga or pilates studio with its classes, a weekly timetable, class passes and memberships, and the teachers who lead them.',
  category: 'Health & Wellness',
  keywords: [
    'yoga',
    'pilates',
    'studio',
    'meditation',
    'timetable',
    'classes',
    'vinyasa',
    'yin yoga',
  ],
  theme: templateTheme({
    type: themeType('instrument-serif', 'manrope', 400, 1.55, { headingTracking: -0.015 }),
    palette: {
      background: '#eeece8',
      surface: '#f8f7f4',
      text: '#23222b',
      muted: '#55535f',
      accent: '#5e5480',
      'accent-ink': '#ffffff',
    },
    // Dusk over the Forth: slate violet, the accent a pale lavender sky.
    dark: {
      background: '#1b1a22',
      surface: '#25242e',
      text: '#ecebf0',
      muted: '#b7b4c4',
      accent: '#b3a6e0',
      'accent-ink': '#1b1a22',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Stone & Dusk',
  description:
    'Stillwater Yoga is a small yoga studio in Stockbridge, Edinburgh: vinyasa, yin, hatha and pregnancy yoga in classes of no more than eighteen, seven days a week.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Stillwater Yoga',
      buttons: [{ text: 'See the Timetable', link: pageLink('timetable') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Stillwater Yoga',
      body: 'Breathe out. You are allowed to be a beginner here.',
      note: '© 2026 Stillwater Yoga Studio Ltd · All teachers Yoga Alliance or BWY qualified and insured',
      items: [
        { title: 'Studio', text: '9 Raeburn Place\nEdinburgh EH4 1HU' },
        { title: 'Desk Hours', text: 'Every day\n6:30am to 8:30pm' },
        { title: 'Contact', text: 'namaste@stillwateryoga.co.uk\n01632 960 615' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Stillwater Yoga in Stockbridge, Edinburgh: small, friendly yoga classes for every body, from first-timers to daily practitioners. Your first week is £20.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Yoga studio, Stockbridge, Edinburgh',
            heading: 'Slow down. Come back to yourself.',
            body: 'A light, quiet studio above Raeburn Place, with classes for stiff beginners, busy parents and lifelong yogis alike. Mats, blocks and herbal tea all provided.',
            buttons: [
              { text: 'Try a Week for £20', link: pageLink('prices') },
              { text: 'See the Timetable', link: pageLink('timetable') },
            ],
            image: {
              art: 'sun',
              alt: 'A calm yoga studio with wooden floors and tall windows at sunrise, mats laid out in rows',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Why Stillwater',
            heading: 'We opened in 2019 because we wanted a studio that felt like a breath out.',
            body: 'Eighteen mats, never more. Teachers who learn your name. No mirrors, no music you have to keep up with, no one watching but you.',
            buttons: [{ text: 'Meet the Teachers', link: pageLink('teachers') }],
            image: { art: 'blob', alt: 'A folded blanket and a block on a yoga mat' },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Classes',
            heading: 'Find the class for today',
            body: 'Every class is open to beginners unless it says otherwise.',
            items: [
              {
                icon: 'zap',
                title: 'Vinyasa flow',
                text: 'Breath-led movement that builds heat. Strong, steady and sweaty.',
              },
              {
                icon: 'leaf',
                title: 'Yin',
                text: 'Long, supported holds that ease tight hips and busy minds.',
              },
              {
                icon: 'star',
                title: 'Hatha',
                text: 'Classic postures, taught slowly with plenty of help.',
              },
              {
                icon: 'heart',
                title: 'Pregnancy yoga',
                text: 'From twelve weeks to birth, with breathing for labour.',
              },
              {
                icon: 'sparkles',
                title: 'Meditation',
                text: 'Thirty minutes of guided stillness. No experience needed.',
              },
              {
                icon: 'users',
                title: 'Beginners’ course',
                text: 'Four Sunday afternoons that cover everything you need.',
              },
            ],
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'The studio',
            heading: 'A room full of light',
            items: [
              {
                image: { art: 'sun', alt: 'Morning sun across the studio floor' },
                title: 'The main studio',
                text: 'South-facing, with underfloor heating.',
              },
              {
                image: { art: 'leaf', alt: 'Plants along the studio windowsill' },
                title: 'The window',
              },
              {
                image: { art: 'stack', alt: 'Bolsters and blankets stacked on shelves' },
                title: 'Props for everyone',
              },
              {
                image: { art: 'rings', alt: 'Cups of herbal tea on a tray' },
                title: 'Tea after class',
              },
              {
                image: { art: 'arches', alt: 'The stone stairway up to the studio' },
                title: 'Up the stairs',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Students',
            heading: 'From the mats',
            items: [
              {
                text: 'I was the least flexible person I knew. Two years on, Sunday yin is the best hour of my week.',
                title: 'Fraser Lindsay',
                meta: 'Member since 2024',
                image: { art: 'portrait' },
              },
              {
                text: 'Isla’s pregnancy classes got me through both my babies, and the breathing actually helped on the day.',
                title: 'Priya Nair',
                meta: 'Pregnancy yoga',
                image: { art: 'portrait' },
              },
              {
                text: 'Small classes, kind teachers, and nobody minds if you lie in child’s pose for half of it.',
                title: 'Morag Duncan',
                meta: 'Early morning regular',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Your first week, unlimited, £20.',
            body: 'Come to as many classes as you like in seven days. Book online or just turn up.',
            buttons: [
              { text: 'Start Your Week', link: pageLink('prices') },
              { text: 'See the Timetable', link: pageLink('timetable') },
            ],
          },
        },
      ],
    },
    {
      key: 'classes',
      title: 'Classes',
      route: '/classes',
      description:
        'Classes at Stillwater Yoga, Edinburgh: vinyasa, yin, hatha, pregnancy yoga, meditation and a four-week beginners’ course, and what to expect.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Classes',
            heading: 'Strong days, soft days, and the days in between.',
            body: 'Each class is graded from gentle to strong so you can pick what you need. Not sure? Start with hatha.',
            buttons: [
              { text: 'See the Timetable', link: pageLink('timetable') },
              { text: 'Ask Us', link: email },
            ],
            image: { art: 'peaks', alt: 'A student in a gentle side bend by the studio window' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Our classes',
            heading: 'What each one feels like',
            body: 'All classes are 60 or 75 minutes, unless shown on the timetable.',
            items: [
              {
                icon: 'zap',
                title: 'Vinyasa flow · Strong',
                text: 'Sun salutations, standing sequences and an inversion or two, linked with the breath. You will leave warm and a bit wobbly.',
                image: { art: 'stripes', alt: 'A full vinyasa class moving into warrior two' },
              },
              {
                icon: 'star',
                title: 'Hatha · Steady',
                text: 'The foundations, held a little longer and explained clearly. The best place to start, and to come back to.',
                image: { art: 'sun', alt: 'A teacher adjusting a student’s triangle pose' },
              },
              {
                icon: 'leaf',
                title: 'Yin · Gentle',
                text: 'Floor-based postures held for three to five minutes, with bolsters and blankets. Deeply calming, especially in the evening.',
                image: { art: 'leaf', alt: 'Students resting over bolsters under soft lamplight' },
              },
              {
                icon: 'heart',
                title: 'Pregnancy yoga · Gentle',
                text: 'Safe, supportive practice for every trimester, with time to chat with other parents-to-be over tea.',
                image: { art: 'blob', alt: 'Expectant mothers in a supported seated stretch' },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Your first class',
            heading: 'What to expect',
            body: 'Arrive ten minutes early the first time so we can say hello.',
            items: [
              {
                title: 'Come as you are',
                text: 'Wear something comfortable. We practise barefoot.',
              },
              {
                title: 'Tell the teacher',
                text: 'Mention any injuries, pregnancy or anything you are unsure about.',
              },
              {
                title: 'Take what you need',
                text: 'Grab a mat, a block and a blanket. Everything is cleaned between classes.',
              },
              {
                title: 'Stay for tea',
                text: 'Fresh mint tea in the lounge after every evening class.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'New to yoga? Join the next beginners’ course.',
            body: 'Four Sunday afternoons, starting 10 January 2027. £60, mat included.',
            buttons: [{ text: 'Book the Course', link: pageLink('prices') }],
          },
        },
      ],
    },
    {
      key: 'timetable',
      title: 'Timetable',
      route: '/timetable',
      description:
        'The weekly class timetable at Stillwater Yoga, Stockbridge: early morning, lunchtime and evening yoga seven days a week, with each teacher and level.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Timetable',
            heading: 'Seven days a week, from 6:45am.',
            body: 'This is our regular week. Book a place online up to seven days ahead, or turn up and take a spare mat.',
            buttons: [
              { text: 'Buy a Class Pass', link: pageLink('prices') },
              { text: 'Call the Desk', link: phone },
            ],
            image: { art: 'grid', alt: 'The studio’s chalkboard timetable by the door' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Weekly classes',
            heading: 'The week at Stillwater',
            body: 'Levels: gentle, steady or strong. Every class welcomes beginners unless marked.',
            items: [
              {
                title: 'Monday',
                meta: '4 classes',
                text: 'A gentle start to the week.',
                points: [
                  '6:45am Vinyasa flow, Ewan',
                  '12:15pm Hatha (45 min), Isla',
                  '6pm Vinyasa flow, Ewan',
                  '7:30pm Yin, Grace',
                ],
              },
              {
                title: 'Tuesday',
                meta: '4 classes',
                text: 'Strong morning, soft evening.',
                points: [
                  '6:45am Vinyasa flow, Ewan',
                  '9:30am Pregnancy yoga, Isla',
                  '6pm Hatha, Grace',
                  '7:30pm Meditation (30 min), Grace',
                ],
              },
              {
                title: 'Wednesday',
                meta: '4 classes',
                text: 'Lunchtime flow for the city.',
                points: [
                  '6:45am Hatha, Isla',
                  '12:15pm Vinyasa (45 min), Ewan',
                  '6pm Vinyasa flow, Ewan',
                  '7:30pm Yin, Grace',
                ],
              },
              {
                title: 'Thursday',
                meta: '4 classes',
                text: 'Pregnancy yoga in the evening.',
                points: [
                  '6:45am Vinyasa flow, Ewan',
                  '12:15pm Hatha (45 min), Isla',
                  '6pm Pregnancy yoga, Isla',
                  '7:30pm Yin, Grace',
                ],
              },
              {
                title: 'Friday',
                meta: '3 classes',
                text: 'Wind down for the weekend.',
                points: [
                  '6:45am Hatha, Isla',
                  '12:15pm Vinyasa (45 min), Ewan',
                  '6pm Candlelit yin (75 min), Grace',
                ],
              },
              {
                title: 'Saturday',
                meta: '3 classes',
                text: 'Our busiest morning. Book ahead.',
                points: [
                  '8:30am Vinyasa flow (75 min), Ewan',
                  '10am Hatha, Isla',
                  '11:30am Family yoga (45 min), Isla',
                ],
              },
              {
                title: 'Sunday',
                meta: '3 classes',
                text: 'Slow Sundays.',
                points: [
                  '9:30am Hatha, Grace',
                  '11am Yin (75 min), Grace',
                  '2pm Beginners’ course (90 min), Isla',
                ],
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Booking',
            heading: 'Booking and changes',
            items: [
              {
                title: 'Do I have to book?',
                text: 'It is best to, especially on Saturday mornings. If a class has space, you can also just turn up.',
              },
              {
                title: 'How late can I cancel?',
                text: 'Up to four hours before class and your credit goes back on your pass.',
              },
              {
                title: 'What if I am late?',
                text: 'Doors close five minutes after the start so the room can settle. We hope you understand.',
              },
              {
                title: 'Are there holiday changes?',
                text: 'We run a reduced timetable over Christmas and New Year. It is posted here from 1 December.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'New here? Your first week is £20, unlimited.',
            body: 'Seven days, as many classes as you like.',
            buttons: [{ text: 'See Prices', link: pageLink('prices') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Prices at Stillwater Yoga, Edinburgh: the £20 intro week, drop-in classes, class passes, monthly memberships and concessions for students.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Prices',
            heading: 'Come once, or come every day.',
            body: 'Passes are valid for every class on the timetable, except courses and workshops.',
            buttons: [
              { text: 'Email the Studio', link: email },
              { text: 'See the Timetable', link: pageLink('timetable') },
            ],
            image: { art: 'stack', alt: 'Rolled mats lined up along the studio wall' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Memberships',
            heading: 'Passes and memberships',
            body: 'Memberships roll monthly. Pause or cancel with a month’s notice.',
            items: [
              {
                title: 'Intro Week',
                meta: '£20',
                text: 'Seven days, unlimited, first visit only.',
                points: [
                  'Any class on the timetable',
                  'Mat and props included',
                  'A welcome tea on us',
                ],
                button: { text: 'Start Your Week', link: email },
              },
              {
                title: 'Unlimited',
                meta: '£89 a month',
                text: 'For three or more classes a week.',
                points: ['Every class, every day', 'Book fourteen days ahead', '10% off workshops'],
                button: { text: 'Become a Member', link: email },
              },
              {
                title: '10 Class Pass',
                meta: '£115',
                text: 'Use within four months.',
                points: ['Any class on the timetable', 'Share with a partner', 'Pause for illness'],
                button: { text: 'Buy a Pass', link: email },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Single classes and courses',
            heading: 'Everything else',
            body: 'Concessions are a third off for students, over-65s and anyone on Universal Credit.',
            items: [
              { title: 'Drop-in class', meta: '£14', text: 'Any 45, 60 or 75-minute class.' },
              {
                title: 'Drop-in, concession',
                meta: '£9',
                text: 'For students, over-65s and those on benefits.',
              },
              { title: 'Meditation', meta: '£7', text: 'Thirty minutes, Tuesday evenings.' },
              {
                title: 'Beginners’ course',
                meta: '£60',
                text: 'Four Sunday sessions of 90 minutes.',
              },
              {
                title: 'Private session',
                meta: '£65',
                text: 'One-to-one at the studio, 60 minutes.',
              },
              { title: 'Mat hire', meta: 'Free', text: 'Always. Bring your own if you prefer.' },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Visit',
            heading: 'Find the studio',
            body: 'Up the stone stairs beside the bookshop. Sadly there is no lift, so call us about private sessions on the ground floor.',
            items: [
              { icon: 'map', title: 'Studio', text: '9 Raeburn Place, Edinburgh EH4 1HU' },
              { icon: 'clock', title: 'Desk Hours', text: 'Every day, 6:30am to 8:30pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 615' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Fraser Lindsay' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'Your question',
                meta: 'textarea',
                text: 'Memberships, private sessions, anything at all',
              },
            ],
            buttons: [{ text: 'Send Message' }],
          },
        },
      ],
    },
    {
      key: 'teachers',
      title: 'Teachers',
      route: '/teachers',
      description:
        'Meet the teachers at Stillwater Yoga in Edinburgh: who they are, what they teach, their training and the classes you can find them in each week.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Teachers',
            heading: 'Three teachers, one quiet room.',
            body: 'Every teacher at Stillwater has at least 500 hours of training and teaches what they love most.',
            buttons: [
              { text: 'See the Timetable', link: pageLink('timetable') },
              { text: 'Book a Private Session', link: email },
            ],
            image: {
              art: 'portrait',
              alt: 'The three Stillwater teachers sitting together on the studio floor',
            },
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'Meet them',
            heading: 'Who will be at the front of the room',
            body: 'All Yoga Alliance or BWY qualified, first-aid trained and fully insured.',
            items: [
              {
                title: 'Grace Whitelaw',
                meta: 'Founder · Yin and meditation',
                text: 'Grace trained in Mysore and London and opened Stillwater after twenty years as a nurse. She teaches the slow classes and makes the tea.',
                image: { art: 'portrait', alt: 'Grace Whitelaw, the studio’s founder' },
              },
              {
                title: 'Ewan Baird',
                meta: 'Vinyasa flow',
                text: 'A former rugby player who came to yoga for a bad back and stayed. His classes are strong, clear and often funny.',
                image: { art: 'portrait', alt: 'Ewan Baird in a lunge' },
              },
              {
                title: 'Isla Fraser',
                meta: 'Hatha, pregnancy and family yoga',
                text: 'Isla is a mother of three with specialist pregnancy and postnatal training. She teaches beginners better than anyone we know.',
                image: { art: 'portrait', alt: 'Isla Fraser smiling at the front of class' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'A word from Grace',
            heading: 'Why we teach',
            items: [
              {
                text: 'Nobody needs to touch their toes. We just want you to leave a little lighter than you arrived.',
                title: 'Grace Whitelaw',
                meta: 'Founder, Stillwater Yoga',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Prefer one-to-one?',
            body: 'Private sessions with any of our teachers, at the studio or at home in Edinburgh.',
            buttons: [
              { text: 'Ask About Privates', link: email },
              { text: 'See Prices', link: pageLink('prices') },
            ],
          },
        },
      ],
    },
  ],
};
