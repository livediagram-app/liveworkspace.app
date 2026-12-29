// A fortieth birthday party with the plan, directions and replies (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'ollieis40@ollieshaw.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Stokes%20Croft%20Bristol',
};

export const PARTY_SITE: SiteTemplate = {
  id: 'party',
  name: 'Ollie’s Big 40th',
  label: 'Birthday party',
  blurb:
    'A birthday party page with the plan for the night, how to get there and get home, and a reply form with a song request.',
  category: 'Events',
  keywords: ['party', 'birthday', '40th', 'celebration', 'rsvp', 'invitation', 'anniversary'],
  theme: templateTheme({
    type: themeType('bricolage-grotesque', 'plus-jakarta-sans', 800, 1.33, {
      headingTracking: -0.04,
      baseSize: 18,
    }),
    palette: {
      background: '#fff7d6',
      surface: '#ffffff',
      text: '#1d1a3a',
      muted: '#4a4670',
      accent: '#d01f80',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1a1633',
      surface: '#252046',
      text: '#fff7d6',
      muted: '#c9c4e8',
      accent: '#ff6fb8',
      'accent-ink': '#1a1633',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Confetti Pop',
  description:
    'Ollie Shaw turns 40 on Saturday 17 April 2027, upstairs at The Wheelwright on Stokes Croft, Bristol, from 7pm until late. The plan, directions and your reply.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Ollie’s 40th',
      buttons: [{ text: 'I’m Coming', link: pageLink('rsvp') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Ollie’s Big 40th',
      body: 'Saturday 17 April 2027, 7pm until the lights come on.',
      note: '© 2027 Ollie Shaw · No presents, just dancing',
      items: [
        { title: 'Where', text: 'Upstairs at The Wheelwright\n81 Stokes Croft, Bristol BS1 3RD' },
        { title: 'Questions', text: 'ollieis40@ollieshaw.co.uk\nNadia: 07700 900 531' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'You are invited to Ollie’s 40th: Saturday 17 April 2027, upstairs at The Wheelwright, Stokes Croft, Bristol. Pizza, a band, a DJ and far too much cake.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Saturday 17 April 2027 · 7pm · Bristol',
            heading: 'Ollie is turning forty. Come and help him pretend he isn’t.',
            body: 'Upstairs at The Wheelwright on Stokes Croft, with pizza, a very loud band, a DJ until late and the cake Nadia will not tell him about.',
            buttons: [
              { text: 'I’m Coming', link: pageLink('rsvp') },
              { text: 'See the Plan', link: pageLink('plan') },
            ],
            image: {
              art: 'blob',
              alt: 'Ollie in a paper crown blowing out candles, aged about six',
            },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'The numbers',
            heading: 'A night of nice round figures',
            items: [
              { title: '40', text: 'Years, apparently' },
              { title: '7pm', text: 'Doors open' },
              { title: '3', text: 'Tiers of cake' },
              { title: '0', text: 'Presents, please' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What’s happening',
            heading: 'The short version',
            body: 'The long version, with times, is on The Plan.',
            items: [
              {
                icon: 'utensils',
                title: 'Pizza at eight',
                text: 'Wood-fired, from the oven downstairs, with vegan and gluten-free ones marked.',
              },
              {
                icon: 'music',
                title: 'The Spare Ribs',
                text: 'Ollie’s old uni band, back together for one night only. Earplugs at the bar.',
              },
              {
                icon: 'sparkles',
                title: 'Dress code: 1987',
                text: 'Come dressed as anything from the year he was born. Shoulder pads are encouraged.',
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Forty years in pictures',
            heading: 'The evidence',
            items: [
              {
                image: { art: 'blob', alt: 'Baby Ollie asleep in a washing basket' },
                title: '1987',
              },
              {
                image: { art: 'stripes', alt: 'Ollie in a school uniform two sizes too big' },
                title: '1993',
              },
              {
                image: { art: 'rings', alt: 'Ollie with a guitar and an unwise haircut' },
                title: '2005',
              },
              {
                image: { art: 'waves', alt: 'Ollie and Nadia on the beach at Woolacombe' },
                title: '2014',
              },
              {
                image: { art: 'sun', alt: 'Ollie at the top of Pen y Fan, wet but smiling' },
                title: '2026',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Character references',
            heading: 'What people say about Ollie',
            items: [
              {
                text: 'He still owes me a fiver from 2004. I will be collecting.',
                title: 'Jamal Ortiz',
                meta: 'Best mate since Year 7',
                image: { art: 'portrait' },
              },
              {
                text: 'The kindest man I know, and the worst at parallel parking.',
                title: 'Nadia Shaw',
                meta: 'Wife, party planner',
                image: { art: 'portrait' },
              },
              {
                text: 'He was a lovely baby. Very loud. Nothing has changed.',
                title: 'Linda Shaw',
                meta: 'Mum',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Can you come? Tell us by 20 March.',
            body: 'So we know how much pizza to order and whether we need a bigger dance floor.',
            buttons: [{ text: 'Reply Now', link: pageLink('rsvp') }],
          },
        },
      ],
    },
    {
      key: 'plan',
      title: 'The Plan',
      route: '/the-plan',
      description:
        'The plan for Ollie’s 40th: doors at 7pm, pizza at 8, The Spare Ribs at 9, a very short speech, then the DJ until 1am. Food, drinks and the dress code.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The plan',
            heading: 'Seven till one, and a bacon roll for the brave.',
            body: 'The whole upstairs room is ours for the night, with its own bar, a stage and a balcony over Stokes Croft.',
            buttons: [
              { text: 'I’m Coming', link: pageLink('rsvp') },
              { text: 'Getting There', link: pageLink('getting-there') },
            ],
            image: {
              art: 'rings',
              alt: 'Fairy lights strung over the upstairs room at The Wheelwright',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Running order',
            heading: 'How the night goes',
            body: 'Roughly. It is a party, not a train timetable.',
            items: [
              {
                title: '7pm · Doors',
                text: 'A welcome drink and a badge with your best Ollie story on it.',
              },
              { title: '8pm · Pizza', text: 'Straight from the oven, until everyone is full.' },
              {
                title: '9pm · The Spare Ribs',
                text: 'Forty-five minutes of covers from 2006. Ollie on bass.',
              },
              {
                title: '10:15pm · Cake and a speech',
                text: 'Nadia has promised it will be under three minutes.',
              },
              {
                title: '10:30pm · DJ until 1am',
                text: 'Your song requests, plus a lot of Prince.',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Food and drink',
            heading: 'What’s on, and what’s on us',
            body: 'Tell us about allergies on your reply and the kitchen will make you something safe.',
            items: [
              {
                title: 'Welcome drink',
                meta: 'On us',
                text: 'Prosecco, a 1987 cocktail (a Harvey Wallbanger) or something soft.',
                points: [],
              },
              {
                title: 'Pizza',
                meta: 'On us',
                text: 'Margherita, nduja and honey, mushroom and truffle, and a vegan one.',
                points: [],
              },
              {
                title: 'The bar',
                meta: 'Tab till 9pm',
                text: 'Ollie is buying the first round. After that it is your round.',
                points: [],
              },
              {
                title: 'The cake',
                meta: 'Three tiers',
                text: 'Chocolate, lemon and a mystery layer. Nobody will tell Ollie.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'Things people have asked',
            items: [
              {
                title: 'Do I really have to dress up?',
                text: 'No, but you will feel left out when Jamal arrives as a full Ghostbuster. Anything from 1987 counts, even just the hair.',
              },
              {
                title: 'Can I bring the kids?',
                text: 'This one is grown-ups only, sorry. Ollie is doing a family lunch in the park on the Sunday, details on the reply.',
              },
              {
                title: 'Can I bring a partner or a friend?',
                text: 'Partners, yes, of course. Friends, ask Nadia first, the room holds 120.',
              },
              {
                title: 'What should I give him?',
                text: 'Nothing at all. If you insist, there is a jar on the bar for the children’s ward at the BRI, where Ollie spent most of 1994.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Let us know you are coming',
            body: 'Two minutes, and you get to pick a song.',
            buttons: [{ text: 'Reply Now', link: pageLink('rsvp') }],
          },
        },
      ],
    },
    {
      key: 'getting-there',
      title: 'Getting There',
      route: '/getting-there',
      description:
        'How to get to The Wheelwright, 81 Stokes Croft, Bristol, by bus, train or car, how to get home after the party, and places to stay for the night.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Getting there',
            heading: 'Top of Stokes Croft, up the green stairs.',
            body: 'The Wheelwright is ten minutes’ walk from Broadmead. Go in through the pub and up the stairs at the back, past the photo booth.',
            buttons: [
              { text: 'Open the Map', link: map },
              { text: 'I’m Coming', link: pageLink('rsvp') },
            ],
            image: {
              art: 'arches',
              alt: 'The Wheelwright’s green door and painted sign on Stokes Croft',
            },
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Where',
            heading: 'Upstairs at The Wheelwright',
            body: 'There is a lift for anyone who would rather not do the stairs: ask at the bar and they will take you up.',
            items: [
              { icon: 'map', title: 'Address', text: '81 Stokes Croft, Bristol BS1 3RD' },
              { icon: 'clock', title: 'When', text: 'Saturday 17 April 2027, 7pm to 1am' },
              { icon: 'phone', title: 'Lost?', text: 'Ring Nadia on 07700 900 531' },
            ],
            image: { art: 'grid', alt: 'Stokes Croft at night, its murals lit by street lamps' },
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Getting home',
            heading: 'Plan your way back before you arrive',
            body: 'Taxis get busy after midnight on a Saturday in Bristol.',
            items: [
              {
                icon: 'car',
                title: 'Taxis',
                text: 'Book ahead with Croft Cars on 01632 960 287, and tell them it is for Ollie’s party.',
              },
              {
                icon: 'compass',
                title: 'Last trains',
                text: 'From Temple Meads, the last to Bath is 11:42pm and to Cardiff 11:20pm.',
              },
              {
                icon: 'clock',
                title: 'Night buses',
                text: 'The 72 stops outside and runs every half hour until 3am.',
              },
              {
                icon: 'home',
                title: 'Parking',
                text: 'There is none nearby. Cabot Circus car park is a twelve-minute walk.',
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Staying over',
            heading: 'Beds within stumbling distance',
            body: 'Prices for a double on the Saturday, roughly, in January.',
            items: [
              {
                title: 'The Croft Rooms',
                meta: 'from £95',
                text: 'Five minutes’ walk, above a bakery.',
                points: ['Late check-in until 2am', 'Breakfast from £8'],
              },
              {
                title: 'Kingsdown House B&B',
                meta: 'from £120',
                text: 'Quiet, up the hill, worth the climb.',
                points: ['Ask for the room with the view', 'Two-night minimum'],
              },
              {
                title: 'Ollie’s sofa',
                meta: 'Free',
                text: 'For three people, first come, first served.',
                points: ['Breakfast is toast', 'The cat will sit on you'],
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not replied yet?',
            body: 'We need numbers by 20 March.',
            buttons: [{ text: 'Reply Now', link: pageLink('rsvp') }],
          },
        },
      ],
    },
    {
      key: 'rsvp',
      title: 'RSVP',
      route: '/rsvp',
      description:
        'Reply to Ollie’s 40th invitation: who is coming, any dietary needs, the song that will get you dancing and whether you are coming to the Sunday lunch.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'RSVP by 20 March',
            heading: 'In or out?',
            body: 'Either way, Ollie wants to know. If you cannot make it, send him a message anyway: Nadia is putting them all in a book.',
            buttons: [
              { text: 'See the Plan', link: pageLink('plan') },
              { text: 'Email Nadia', link: email },
            ],
            image: { art: 'stack', alt: 'A tower of party hats on the bar' },
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Your reply',
            heading: 'Tell us who is coming',
            body: 'We will email to say we have it, and again the week before with anything that has changed.',
            items: [
              { icon: 'mail', title: 'Email', text: 'ollieis40@ollieshaw.co.uk' },
              { icon: 'phone', title: 'Nadia', text: '07700 900 531' },
            ],
            fields: [
              {
                title: 'Your names',
                meta: 'text',
                text: 'You, and your partner if they are coming',
              },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Coming?', meta: 'select', text: 'Yes, wouldn’t miss it, or sadly not' },
              { title: 'Dietary needs', meta: 'text', text: 'Allergies, vegan, anything else' },
              {
                title: 'Sunday lunch in the park?',
                meta: 'select',
                text: 'Yes or no, and how many',
              },
              { title: 'A song for the DJ', meta: 'text', text: 'The one that gets you dancing' },
              {
                title: 'A message for Ollie',
                meta: 'textarea',
                text: 'For the book. Be nice. Or don’t.',
              },
            ],
            buttons: [{ text: 'Send My Reply' }],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Replying',
            heading: 'Quick answers',
            items: [
              {
                title: 'Can I change my reply?',
                text: 'Yes, until 10 April. Send it again or email us; the newest one counts.',
              },
              {
                title: 'Is it a surprise?',
                text: 'No, he knows. The cake is the surprise, so keep that one quiet.',
              },
              {
                title: 'Can I help?',
                text: 'Nadia would love a hand putting up decorations from 5pm. Say so in your message.',
              },
              {
                title: 'Will there be photos?',
                text: 'A photo booth by the stairs, and everything ends up in a shared album the week after.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Sorted? Now plan your way home.',
            body: 'Taxis, last trains and a sofa or two.',
            buttons: [{ text: 'Getting There', link: pageLink('getting-there') }],
          },
        },
      ],
    },
  ],
};
