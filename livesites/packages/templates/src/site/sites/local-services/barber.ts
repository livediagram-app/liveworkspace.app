// A barbershop (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960552' };
const email = { kind: 'email' as const, email: 'chair@sharpandlow.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Argyle%20Street%20Finnieston%20Glasgow',
};

export const BARBER_SITE: SiteTemplate = {
  id: 'barber',
  name: 'Sharp & Low',
  label: 'Barbershop',
  blurb:
    'A barbershop with its price list, the barbers and their chairs, opening hours and online booking.',
  category: 'Local Services',
  keywords: [
    'barber',
    'barbershop',
    'haircut',
    'skin fade',
    'beard trim',
    'hot towel shave',
    'grooming',
    'walk-ins',
  ],
  theme: templateTheme({
    type: themeType('bebas-neue', 'work-sans', 400, 1.41, { headingTracking: 0.01, baseSize: 17 }),
    palette: {
      background: '#16120f',
      surface: '#211b17',
      text: '#f2e8d5',
      muted: '#bcae96',
      accent: '#d65a4f',
      'accent-ink': '#160d0c',
    },
    dark: {
      background: '#0d0b0a',
      surface: '#181412',
      text: '#f2e8d5',
      muted: '#b3a68f',
      accent: '#d8584d',
      'accent-ink': '#120a09',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Oxblood & Cream',
  description:
    'Sharp & Low is a barbershop on Argyle Street in Finnieston, Glasgow: skin fades, classic cuts, beard work and hot towel shaves, booked online or walk in.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Sharp & Low',
      buttons: [{ text: 'Book a Chair', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Sharp & Low',
      body: 'Sit down, switch off, leave sharp.',
      note: '© 2026 Sharp & Low Barbers Ltd · Card only, no cash',
      items: [
        { title: 'The Shop', text: '1147 Argyle Street, Finnieston\nGlasgow G3 8ND' },
        {
          title: 'Open',
          text: 'Tuesday to Friday 10am to 8pm\nSaturday 9am to 5pm\nSunday 11am to 4pm',
        },
        { title: 'Get Hold of Us', text: '01632 960 552\nchair@sharpandlow.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Barbers in Finnieston, Glasgow. Skin fades from £24, classic cuts, beard trims and hot towel shaves by five barbers. Book online or walk in, Tuesday to Sunday.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Barbers · Argyle Street, Finnieston',
            heading: 'Proper cuts. Hot towels. No rush.',
            body: 'Five chairs, five barbers and forty-five minutes for every cut, so nobody is hurried out of the chair. Book online, or walk in and we will put the kettle on.',
            buttons: [
              { text: 'Book a Chair', link: pageLink('book') },
              { text: 'Price List', link: pageLink('services') },
            ],
            image: {
              art: 'portrait',
              alt: 'A barber finishing a skin fade with a straight razor under a warm lamp',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'The usual',
            heading: 'What most people sit down for',
            body: 'Every cut includes a hot towel, a wash if you want one, and a styling product of your choice.',
            note: 'Every cut, beard and shave is on the Services page.',
            buttons: [{ text: 'See All Prices', link: pageLink('services') }],
            items: [
              {
                title: 'Skin fade',
                meta: '£24',
                text: 'Foil-close at the sides, blended by hand, finished with a razor line.',
              },
              {
                title: 'Classic cut',
                meta: '£22',
                text: 'Scissors and clippers, short back and sides or longer on top.',
              },
              {
                title: 'Cut and beard',
                meta: '£34',
                text: 'Any cut, plus a beard shaped and lined up.',
              },
              {
                title: 'Hot towel shave',
                meta: '£28',
                text: 'Three hot towels, a pre-shave oil and a straight razor.',
              },
              {
                title: 'Young gents, under 12',
                meta: '£15',
                text: 'Tuesday to Friday, before 4pm.',
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'In the chair',
            heading: 'Recent work',
            items: [
              {
                image: {
                  art: 'portrait',
                  alt: 'A mid skin fade with a hard part, seen from the side',
                },
                title: 'Mid fade, hard part',
                text: 'By Jamie',
              },
              {
                image: { art: 'stripes', alt: 'A full beard shaped short with a sharp cheek line' },
                title: 'Beard sculpt',
                text: 'By Rab',
              },
              {
                image: { art: 'rings', alt: 'Hot towels rolled and steaming in the cabinet' },
                title: 'Towels on',
                text: 'Every cut',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'A longer textured crop with a low taper at the neck',
                },
                title: 'Textured crop',
                text: 'By Leila',
              },
              {
                image: { art: 'grid', alt: 'Clippers, guards and combs laid out on a cream towel' },
                title: 'Laid out for the day',
                text: 'Cleaned between every cut',
              },
              {
                image: {
                  art: 'arches',
                  alt: 'Five red leather chairs in a row on a Saturday morning',
                },
                title: 'Saturday, 9am',
                text: 'Five chairs, five barbers',
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the first chair',
            heading: 'Davie Low, founder',
            body: 'A barbershop should be the one place nobody looks at their phone for forty-five minutes.',
            buttons: [{ text: 'Meet the Barbers', link: pageLink('barbers') }],
            image: { art: 'portrait', alt: 'Davie Low at his chair by the front window' },
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Five stars on Google, 870 times',
            heading: 'Overheard in the chair',
            items: [
              {
                text: 'Best fade in Glasgow and I have tried most of them. Jamie listens, then does what you meant rather than what you said.',
                title: 'Connor M.',
                meta: 'Every three weeks since 2022',
                image: { art: 'portrait' },
              },
              {
                text: 'Took my dad for a hot towel shave on his seventieth. He has not stopped talking about it.',
                title: 'Aileen R.',
                meta: 'Gift voucher',
                image: { art: 'portrait' },
              },
              {
                text: 'Walked in on a Saturday, waited twenty minutes with a coffee, walked out looking better than my wedding photos.',
                title: 'Tariq H.',
                meta: 'Walk-in',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Find the shop',
            heading: 'Two minutes from Exhibition Centre station',
            body: 'Look for the red-and-cream pole between the cafe and the record shop. Walk-ins welcome, but weekends are busy, so book if you can.',
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: '1147 Argyle Street, Finnieston, Glasgow G3 8ND',
              },
              {
                icon: 'clock',
                title: 'Hours',
                text: 'Tuesday to Friday 10am to 8pm, Saturday 9am to 5pm, Sunday 11am to 4pm. Closed Mondays.',
              },
              { icon: 'phone', title: 'Phone', text: '01632 960 552' },
            ],
            image: {
              art: 'stripes',
              alt: 'The Sharp & Low shopfront at dusk, the barber’s pole lit in the window',
            },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Callum Reid' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Message',
                meta: 'textarea',
                text: 'Questions about vouchers, groups or weddings',
              },
            ],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Your chair is waiting.',
            body: 'Pick a barber and a time. It takes thirty seconds.',
            buttons: [{ text: 'Book a Chair', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'The Sharp & Low price list: skin fades, classic cuts, long hair, beard trims and sculpts, hot towel shaves, young gents and wedding party grooming in Finnieston.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Price list',
            heading: 'Cuts, beards and shaves.',
            body: 'Prices are the same whichever barber you book. Every appointment is forty-five minutes, so there is time to talk about what you want and get it right.',
            buttons: [
              { text: 'Book a Chair', link: pageLink('book') },
              { text: 'Meet the Barbers', link: pageLink('barbers') },
            ],
            image: {
              art: 'stripes',
              alt: 'Five leather barber’s chairs in a row under mirrors and brass lamps',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Hair',
            heading: 'Cuts',
            body: 'All with a hot towel and a wash on request.',
            note: 'Over-65s £4 off any cut, Tuesday to Thursday.',
            items: [
              {
                title: 'Skin fade',
                meta: '£24',
                text: 'Bald or foil at the sides, blended up by hand.',
              },
              {
                title: 'Taper or scissor fade',
                meta: '£23',
                text: 'A softer, grown-out fade, finished with scissors.',
              },
              {
                title: 'Classic cut',
                meta: '£22',
                text: 'Short back and sides, side parts and everything in between.',
              },
              {
                title: 'Long hair and restyle',
                meta: '£30',
                text: 'Shoulder length or a big change. Allow an hour.',
              },
              {
                title: 'Clipper all over',
                meta: '£14',
                text: 'One grade, neck tidied and lined up.',
              },
              {
                title: 'Young gents, under 12',
                meta: '£15',
                text: 'Any cut, Tuesday to Friday before 4pm.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Beards and shaves',
            heading: 'The razor work',
            body: 'Our straight razors are single-use blades, changed for every customer. Hot towels are washed at 90 degrees after every use.',
            items: [
              {
                title: 'Beard trim',
                meta: '£14',
                text: 'Length taken down, neck and cheeks lined up.',
              },
              {
                title: 'Beard sculpt',
                meta: '£20',
                text: 'Reshaped, hot towel, razor lines and beard oil.',
              },
              {
                title: 'Hot towel shave',
                meta: '£28',
                text: 'The full ritual: three towels, lather, razor, balm.',
              },
              { title: 'Cut and beard', meta: '£34', text: 'Any cut, plus a trim or sculpt.' },
              {
                title: 'Head shave',
                meta: '£22',
                text: 'Razor-smooth, with a hot towel and moisturiser.',
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Every appointment',
            heading: 'What comes with the chair',
            body: 'Small things, but they are why people drive across the city to sit in ours.',
            items: [
              {
                icon: 'clock',
                title: 'Forty-five minutes',
                text: 'Never booked back to back. Time to talk, time to get it right.',
              },
              {
                icon: 'coffee',
                title: 'Coffee or tea',
                text: 'From the cafe next door, on us, while you wait.',
              },
              { icon: 'sparkles', title: 'Hot towel', text: 'With every cut, not as an extra.' },
              {
                icon: 'shield',
                title: 'Clean tools',
                text: 'Clippers and combs disinfected between every customer.',
              },
              {
                icon: 'music',
                title: 'Records on',
                text: 'Soul, funk and the odd bit of Teenage Fanclub on the turntable.',
              },
              {
                icon: 'check',
                title: 'Free tidy-up',
                text: 'A neck and line tidy within ten days of your cut, any time.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'Asked at the till',
            items: [
              {
                title: 'Do you take walk-ins?',
                text: 'Yes, whenever a chair is free. Weekday afternoons are quietest. On Saturdays, book or expect to wait.',
              },
              {
                title: 'Do you cut women’s or afro hair?',
                text: 'Short cuts for anyone, any hair type. Leila and Marcus specialise in afro and textured hair, so book with one of them.',
              },
              {
                title: 'Do you do weddings?',
                text: 'We open early on Saturdays for groom and party bookings, up to six people, with a dram for the groom. Email us to arrange it.',
              },
              {
                title: 'Can I buy a gift voucher?',
                text: 'In the shop or by phone, any amount from £20. They last a year.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Know what you want?',
            body: 'Pick a barber and a time, and you will be in the chair in no time.',
            buttons: [
              { text: 'Book a Chair', link: pageLink('book') },
              { text: 'Call the Shop', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'barbers',
      title: 'Barbers',
      route: '/barbers',
      description:
        'Meet the five barbers at Sharp & Low in Finnieston, Glasgow: who specialises in fades, beards, long hair and afro hair, and which days each one works.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The barbers',
            heading: 'Five chairs, five people worth knowing.',
            body: 'Between us we have cut hair for over sixty years. Book anyone; you will get the same price and the same forty-five minutes.',
            buttons: [
              { text: 'Book a Chair', link: pageLink('book') },
              { text: 'Price List', link: pageLink('services') },
            ],
            image: {
              art: 'portrait',
              alt: 'The five Sharp & Low barbers lined up outside the shop in black aprons',
            },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'Who is who',
            heading: 'Pick your barber',
            body: 'Everyone can do everything, but we all have the cuts we love most.',
            items: [
              {
                title: 'Davie Low',
                meta: 'Founder · Classic cuts and shaves',
                text: 'Twenty-two years with scissors, trained in Govan, opened Sharp & Low in 2015. Works Tuesday to Saturday.',
                image: { art: 'portrait' },
              },
              {
                title: 'Jamie Sharp',
                meta: 'Co-founder · Fades',
                text: 'The cleanest skin fade in the West End. Wednesday to Sunday.',
                image: { art: 'portrait' },
              },
              {
                title: 'Leila Mensah',
                meta: 'Afro and textured hair',
                text: 'Twists, tapers and curls. Tuesday to Friday.',
                image: { art: 'portrait' },
              },
              {
                title: 'Rab Fraser',
                meta: 'Beards',
                text: 'If your beard has a plan, Rab is your man. Thursday to Sunday.',
                image: { art: 'portrait' },
              },
              {
                title: 'Marcus Bell',
                meta: 'Long hair and restyles',
                text: 'Scissor work and big changes. Tuesday, Friday and Saturday.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'The Monday school',
            heading: 'We train the next ones.',
            body: 'Every Monday, when the shop is shut, two apprentices learn on the floor with Davie. After a year they cut free for students on Tuesday evenings. Fancy it? Ask in the shop.',
            buttons: [{ text: 'Ask About Training', link: email }],
            image: { art: 'stack', alt: 'An apprentice practising a fade on a training head' },
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'The shop',
            heading: 'Inside 1147 Argyle Street',
            items: [
              {
                image: { art: 'arches', alt: 'The shopfront with its gold lettering' },
                title: 'Out front',
              },
              {
                image: { art: 'stripes', alt: 'The row of chairs and mirrors' },
                title: 'The chairs',
              },
              {
                image: { art: 'rings', alt: 'A record spinning on the turntable by the till' },
                title: 'The records',
              },
              {
                image: { art: 'grid', alt: 'Black and white tiled floor swept after closing' },
                title: 'The floor',
              },
              {
                image: { art: 'portrait', alt: 'Rab mid-shave with a customer under a hot towel' },
                title: 'Shave in progress',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Found your barber?',
            body: 'Book them by name. Regulars usually book their next cut at the till.',
            buttons: [{ text: 'Book a Chair', link: pageLink('book') }],
            image: { art: 'portrait', alt: 'Jamie lining up a fade with a trimmer' },
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book a haircut, beard trim or hot towel shave at Sharp & Low in Finnieston, Glasgow. Choose your barber and time, or call the shop on 01632 960 552.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Book',
            heading: 'Pick a barber, pick a time.',
            body: 'Tell us what you are after and when suits, and we will text you back to confirm within the hour while we are open.',
            buttons: [
              { text: 'Call the Shop', link: call },
              { text: 'Price List', link: pageLink('services') },
            ],
            image: {
              art: 'stripes',
              alt: 'An empty barber’s chair, freshly swept, ready for the next customer',
            },
          },
        },
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Ask for a chair',
            heading: 'Your booking',
            body: 'Tuesday to Sunday. Last bookings an hour before we close.',
            note: 'Running late? Ring us. After fifteen minutes we may have to give your chair to a walk-in.',
            items: [
              { icon: 'phone', title: 'Phone', text: '01632 960 552' },
              { icon: 'map', title: 'Shop', text: '1147 Argyle Street, Glasgow G3 8ND' },
            ],
            image: { art: 'portrait', alt: 'Leila shaping a textured taper at her chair' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Callum Reid' },
              { title: 'Mobile', meta: 'text', text: '07700 900 318' },
              { title: 'What are you after?', meta: 'text', text: 'Skin fade and beard trim' },
              { title: 'Barber', meta: 'text', text: 'Anyone, or a name' },
              {
                title: 'When suits?',
                meta: 'textarea',
                text: 'Thursday after 5pm, or Saturday morning',
              },
            ],
            buttons: [{ text: 'Ask for a Chair' }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'House rules',
            heading: 'Keeping it fair for everyone',
            body: 'We keep these short because we rarely need them.',
            items: [
              {
                icon: 'clock',
                title: 'Cancel by midnight',
                text: 'Free to cancel or move up to midnight before your cut. Text the number you booked from.',
              },
              {
                icon: 'zap',
                title: 'No-shows',
                text: 'Miss two bookings without a word and we will ask for a £10 deposit next time.',
              },
              {
                icon: 'users',
                title: 'Bring the kids',
                text: 'Under-12s welcome with an adult, weekdays before 4pm.',
              },
              {
                icon: 'heart',
                title: 'Nervous in the chair?',
                text: 'Tell us. We will book you the quiet last slot of the day and take it slowly.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Just want to walk in?',
            body: 'Come on down. Weekday afternoons are your best bet.',
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
      ],
    },
  ],
};
