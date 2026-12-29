// A holiday cottage let direct by its owners (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'stay@oldboathousecraster.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960742' };

export const HOLIDAY_LET_SITE: SiteTemplate = {
  id: 'holiday-let',
  name: 'The Old Boathouse',
  label: 'Holiday cottage',
  blurb:
    'A holiday cottage or let booked direct, with the house shown room by room, seasonal rates, a local guide and a booking enquiry.',
  category: 'Property & Travel',
  keywords: [
    'holiday cottage',
    'holiday let',
    'self catering',
    'cottage',
    'airbnb',
    'seaside',
    'book direct',
  ],
  theme: templateTheme({
    type: themeType('dm-serif-display', 'outfit', 400, 1.38, { headingTracking: -0.02 }),
    palette: {
      background: '#f1ede5',
      surface: '#faf8f3',
      text: '#1f2a30',
      muted: '#4c585e',
      accent: '#2f6372',
      'accent-ink': '#ffffff',
    },
    // A North Sea night: wet slate, the teal lifted to sea-glass.
    dark: {
      background: '#141b1f',
      surface: '#1d262b',
      text: '#ece8df',
      muted: '#b2bcc0',
      accent: '#7fb6c4',
      'accent-ink': '#141b1f',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Driftwood',
  description:
    'The Old Boathouse is a three-bedroom holiday cottage on the harbour at Craster, Northumberland. Sleeps six, dogs welcome, with sea views from every room.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'The Old Boathouse',
      buttons: [{ text: 'Check Dates', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'The Old Boathouse',
      body: 'A harbourside cottage in Craster, Northumberland, let by Kate and Rob Armstrong. Book direct and save the fees.',
      note: '© 2026 The Old Boathouse, Craster · Gold rated by VisitEngland',
      items: [
        { title: 'Address', text: 'The Old Boathouse, Harbour Road\nCraster NE66 3TW' },
        { title: 'Contact', text: 'stay@oldboathousecraster.co.uk\n01632 960 742' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Stay at The Old Boathouse, a dog-friendly holiday cottage on Craster harbour, Northumberland. Three bedrooms, sleeps six, a wood burner and the sea outside.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Holiday cottage, Craster harbour, Northumberland',
            heading: 'Wake up to the tide coming in.',
            body: 'A stone boathouse turned family cottage, twenty steps from the harbour wall. Three bedrooms, a wood burner, and the walk to Dunstanburgh Castle from the front door.',
            buttons: [
              { text: 'Check Dates', link: pageLink('book') },
              { text: 'See the House', link: pageLink('house') },
            ],
            image: {
              art: 'waves',
              alt: 'The whitewashed boathouse on Craster harbour at dawn, fishing boats moored in front',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'At a glance',
            heading: 'The house in numbers',
            items: [
              { title: '6', text: 'Guests' },
              { title: '3', text: 'Bedrooms' },
              { title: '2', text: 'Bathrooms' },
              { title: '2', text: 'Dogs welcome' },
            ],
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Inside and out',
            heading: 'Have a look round',
            items: [
              {
                image: {
                  art: 'arches',
                  alt: 'The sitting room window looking straight onto the harbour',
                },
                title: 'The harbour window',
                text: 'The best seat in the house, with binoculars on the sill.',
              },
              {
                image: { art: 'sun', alt: 'The kitchen table set for breakfast in morning light' },
                title: 'Kitchen',
              },
              {
                image: { art: 'stripes', alt: 'The main bedroom under exposed roof beams' },
                title: 'Main bedroom',
              },
              {
                image: { art: 'rings', alt: 'The wood burner lit, with logs stacked beside it' },
                title: 'Wood burner',
              },
              {
                image: { art: 'leaf', alt: 'The walled garden with a bench and a fire pit' },
                title: 'The garden',
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Why guests come back',
            heading: 'Everything you need, nothing you don’t',
            body: 'We have stayed here ourselves for twenty summers, so we know what makes a holiday easy.',
            items: [
              {
                icon: 'paw',
                title: 'Dogs welcome',
                text: 'Up to two, with a boot room, towels and a hose for sandy paws.',
              },
              {
                icon: 'home',
                title: 'Properly warm',
                text: 'Underfloor heating, a wood burner and logs included all year.',
              },
              {
                icon: 'globe',
                title: 'Fast wifi',
                text: 'Fibre broadband, for streaming or the odd work call.',
              },
              {
                icon: 'car',
                title: 'Private parking',
                text: 'Space for two cars behind the house, rare in Craster.',
              },
              {
                icon: 'utensils',
                title: 'A welcome hamper',
                text: 'Craster kippers, local bread, milk and a bottle of wine.',
              },
              {
                icon: 'compass',
                title: 'Walks from the door',
                text: 'Dunstanburgh, Howick and the coast path, no car needed.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Guest book',
            heading: 'From the visitors’ book',
            items: [
              {
                text: 'We watched seals from the sofa and walked to the castle every morning. The kids want to live here.',
                title: 'The Patel family',
                meta: 'August 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Spotless, cosy and so thoughtfully stocked. The kippers in the hamper were a stroke of genius.',
                title: 'Helen and Jim',
                meta: 'October 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Our spaniel had the time of her life on Embleton beach. Already booked for next spring.',
                title: 'Laura Bennett',
                meta: 'March 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Book direct and save the booking fees.',
            body: 'The same cottage, the same dates, 12% less than on the big sites. We reply to every enquiry within a day.',
            buttons: [
              { text: 'Check Dates', link: pageLink('book') },
              { text: 'See Rates', link: pageLink('rates') },
            ],
            image: { art: 'sun', alt: 'The harbour at low tide in evening light' },
          },
        },
      ],
    },
    {
      key: 'house',
      title: 'The House',
      route: '/the-house',
      description:
        'Inside The Old Boathouse, Craster: three bedrooms, two bathrooms, an open kitchen and sitting room with sea views, a walled garden and parking.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'The house',
            heading: 'Built for boats in 1840, for families since 2003.',
            body: 'Thick stone walls, wide oak floors and windows that frame the harbour. It is snug in January and full of light in June.',
            buttons: [
              { text: 'Check Dates', link: pageLink('book') },
              { text: 'See Rates', link: pageLink('rates') },
            ],
            image: {
              art: 'arches',
              alt: 'The sitting room with a wood burner, sofas and a big harbour window',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Room by room',
            heading: 'Where you will sleep, cook and sit',
            body: 'All bedrooms are upstairs. Bed linen and towels are included.',
            items: [
              {
                icon: 'home',
                title: 'Open-plan living',
                text: 'Ground floor: kitchen with a range cooker and dishwasher, a big oak table for eight, and two sofas facing the wood burner and the sea.',
                image: {
                  art: 'sun',
                  alt: 'The kitchen and dining table in the open-plan ground floor',
                },
              },
              {
                icon: 'star',
                title: 'Main bedroom',
                text: 'A super-king bed under the roof beams, a window seat over the harbour, and an en suite with a walk-in shower.',
                image: { art: 'arches', alt: 'The main bedroom’s super-king bed and window seat' },
              },
              {
                icon: 'heart',
                title: 'Second and third bedrooms',
                text: 'A double, and a twin that converts to a king. The family bathroom has a roll-top bath.',
                image: { art: 'stripes', alt: 'The twin bedroom with striped blankets' },
              },
              {
                icon: 'leaf',
                title: 'Garden and boot room',
                text: 'A sheltered walled garden with a fire pit and a table for six, and a boot room for wetsuits, wellies and dogs.',
                image: { art: 'leaf', alt: 'The walled garden and its fire pit at dusk' },
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Details',
            heading: 'The little things',
            items: [
              {
                image: { art: 'rings', alt: 'Logs stacked beside the wood burner' },
                title: 'Logs included',
              },
              {
                image: { art: 'stack', alt: 'A shelf of local walking guides and novels' },
                title: 'The bookshelf',
              },
              {
                image: { art: 'waves', alt: 'Binoculars on the windowsill facing the sea' },
                title: 'Seal spotting',
              },
              {
                image: { art: 'grid', alt: 'Board games stacked on a cupboard' },
                title: 'Rainy day games',
              },
              {
                image: { art: 'sun', alt: 'Buckets, spades and a windbreak by the back door' },
                title: 'Beach kit',
              },
              {
                image: { art: 'plate', alt: 'The welcome hamper on the kitchen table' },
                title: 'A welcome hamper',
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Facilities',
            heading: 'What is in the house',
            items: [
              { title: 'Range cooker and dishwasher' },
              { title: 'Washer-dryer in the boot room' },
              { title: 'Fibre wifi and smart TV' },
              { title: 'Travel cot and high chair' },
              { title: 'EV charger, 7kW' },
              { title: 'Bed linen and towels' },
              { title: 'Outdoor shower for dogs and wetsuits' },
              { title: 'Parking for two cars' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Summer weeks book up by February.',
            body: 'Send us your dates and we will hold them for 48 hours while you decide.',
            buttons: [{ text: 'Enquire Now', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'rates',
      title: 'Rates',
      route: '/rates',
      description:
        'Rates for The Old Boathouse, Craster, by season: weekly prices, short breaks, arrival days, deposits, dogs and our cancellation policy.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Rates',
            heading: 'Prices by season, everything included.',
            body: 'Heating, logs, linen, towels, wifi, the welcome hamper and the cleaning are all in the price. The only extra is £25 per dog per stay.',
            buttons: [
              { text: 'Check Dates', link: pageLink('book') },
              { text: 'Ask a Question', link: email },
            ],
            image: { art: 'sun', alt: 'Afternoon sun on the boathouse’s front door' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: '2027 rates',
            heading: 'A week at the Boathouse',
            body: 'Weekly stays start on Friday. Sleeps six.',
            items: [
              {
                title: 'Low Season',
                meta: '£875',
                text: 'January to March and November.',
                points: ['3-night breaks from £420', 'Any arrival day', 'Logs and wood burner'],
                button: { text: 'Check Low Season', link: pageLink('book') },
              },
              {
                title: 'Mid Season',
                meta: '£1,250',
                text: 'April to June, September and October.',
                points: [
                  '3-night breaks from £595',
                  'Friday or Monday arrivals',
                  'Easter week at high rate',
                ],
                button: { text: 'Check Mid Season', link: pageLink('book') },
              },
              {
                title: 'High Season',
                meta: '£1,695',
                text: 'July, August and Christmas.',
                points: ['Weekly stays only', 'Friday arrivals', 'Book early'],
                button: { text: 'Check High Season', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Also good to know',
            heading: 'Short breaks and extras',
            body: 'Short breaks are three or four nights, outside July and August.',
            items: [
              {
                title: 'Weekend, Friday to Monday',
                meta: 'from £420',
                text: 'Three nights in low season.',
              },
              {
                title: 'Midweek, Monday to Friday',
                meta: 'from £480',
                text: 'Four nights in low season.',
              },
              { title: 'Dogs', meta: '£25', text: 'Per dog, per stay. Two at most.' },
              {
                title: 'Early check-in',
                meta: '£40',
                text: 'From 12 noon, when the diary allows.',
              },
              {
                title: 'Deposit',
                meta: '25%',
                text: 'To confirm. The balance is due eight weeks before you arrive.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'House rules',
            heading: 'Rules and policies',
            items: [
              {
                title: 'What time is check-in and check-out?',
                text: 'Arrive from 4pm, leave by 10am. A key safe by the door means you can arrive whenever suits.',
              },
              {
                title: 'Can we bring our dog?',
                text: 'Yes, up to two well-behaved dogs. They are welcome downstairs but not on beds or sofas, please.',
              },
              {
                title: 'Can we smoke or have parties?',
                text: 'No smoking inside or in the garden, and no parties or events. Quiet hours are 10pm to 8am, for our neighbours on the harbour.',
              },
              {
                title: 'What if we need to cancel?',
                text: 'Your deposit is refundable up to twelve weeks before arrival. After that we refund in full if we can rebook your dates. We strongly suggest travel insurance.',
              },
              {
                title: 'Is there a security deposit?',
                text: 'No. We trust our guests, and we ask you to tell us about any breakages so we can fix them for the next family.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'guide',
      title: 'Local Guide',
      route: '/local-guide',
      description:
        'Our local guide to Craster and the Northumberland coast: walks, beaches, castles, where to eat, the best kippers and rainy day ideas.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Local guide',
            heading: 'Twenty summers of favourite places.',
            body: 'Castles, beaches and pubs we love, most of them within a ten-minute drive. A printed copy waits on the kitchen table.',
            buttons: [
              { text: 'Check Dates', link: pageLink('book') },
              {
                text: 'Open the Map',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Craster%20Northumberland',
                },
              },
            ],
            image: {
              art: 'peaks',
              alt: 'Dunstanburgh Castle’s ruins on the headland above the sea',
            },
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'A perfect day',
            heading: 'Our favourite day out, from the door',
            items: [
              {
                image: { art: 'arches', alt: 'The coast path to Dunstanburgh Castle' },
                title: 'Morning: walk to Dunstanburgh',
                text: 'Thirty minutes along the cliffs to the castle. Go early and you will have it to yourselves.',
              },
              {
                image: { art: 'waves', alt: 'Embleton Bay’s long sandy beach' },
                title: 'Late morning: Embleton Bay',
                text: 'Carry on round the headland to a mile of sand. Dogs allowed all year.',
              },
              {
                image: { art: 'plate', alt: 'Smoked kippers on a plate with brown bread' },
                title: 'Lunch: kippers in Craster',
                text: 'Back to the village for kipper pâté sandwiches by the harbour.',
              },
              {
                image: { art: 'leaf', alt: 'Howick Hall’s woodland garden in spring' },
                title: 'Afternoon: Howick Hall gardens',
                text: 'A mile south, with tea where Earl Grey was blended.',
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Further afield',
            heading: 'Worth the drive',
            body: 'All within half an hour of Craster.',
            items: [
              {
                icon: 'compass',
                title: 'Alnwick Castle and Garden',
                text: 'Twenty minutes inland. Book the garden’s treehouse restaurant ahead.',
              },
              {
                icon: 'ticket',
                title: 'Farne Islands boat trip',
                text: 'Puffins from April to July, seals all year, from Seahouses harbour.',
              },
              {
                icon: 'bag',
                title: 'Alnwick market',
                text: 'Thursdays and Saturdays in the market place, for local cheese, bread and fish.',
              },
              {
                icon: 'utensils',
                title: 'Pubs with views',
                text: 'The little pub on the green at Low Newton, with a beer garden above the beach.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From Kate and Rob',
            heading: 'Our one piece of advice',
            body: 'Leave the car behind for at least one day. The coast path runs from our front door in both directions, and every mile is beautiful.\n\nIf the weather turns, light the fire, open a board game and watch the waves hit the harbour wall. It is our favourite kind of day here.',
            buttons: [{ text: 'Email Us a Question', link: email }],
            image: { art: 'portrait', alt: 'Kate and Rob Armstrong on the harbour wall' },
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book The Old Boathouse in Craster direct: send your dates and party size, and Kate or Rob will confirm availability and the price within a day.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Book direct',
            heading: 'Send us your dates.',
            body: 'Tell us when you would like to come and who is coming, and we will reply within a day with availability and the exact price.',
            buttons: [
              { text: 'Call 01632 960 742', link: phone },
              { text: 'See Rates', link: pageLink('rates') },
            ],
            image: {
              art: 'waves',
              alt: 'The boathouse door, with a doormat and a pair of wellies',
            },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Booking enquiry',
            heading: 'Check availability',
            body: 'There is nothing to pay until we confirm your dates.',
            items: [
              { icon: 'map', title: 'Address', text: 'Harbour Road, Craster NE66 3TW' },
              { icon: 'mail', title: 'Email', text: 'stay@oldboathousecraster.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 742, 9am to 6pm' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Laura Bennett' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Arrival date', meta: 'text', text: 'Friday 14 May 2027' },
              { title: 'Nights', meta: 'select', text: '3, 4 or 7 nights' },
              { title: 'Guests and dogs', meta: 'text', text: '4 adults, 2 children, 1 dog' },
              {
                title: 'Anything else',
                meta: 'textarea',
                text: 'A special occasion, accessibility needs, early check-in',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How booking works',
            heading: 'From enquiry to arrival',
            body: 'Simple, personal and with no booking fees.',
            items: [
              { title: 'We reply', text: 'Within a day, with availability and the price.' },
              { title: 'You confirm', text: 'Pay a 25% deposit by bank transfer or card.' },
              {
                title: 'Balance due',
                text: 'Eight weeks before arrival, with a reminder from us.',
              },
              { title: 'Arrival guide', text: 'A week before, with the key code and directions.' },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Getting here',
            heading: 'Travel and arrival',
            items: [
              {
                title: 'How do we get there?',
                text: 'Craster is seven miles north of Alnwick, off the A1. Alnmouth station is fifteen minutes by taxi.',
              },
              {
                title: 'Is the cottage accessible?',
                text: 'The ground floor is step-free, but all bedrooms are up a steep staircase. Call us to talk it through.',
              },
              {
                title: 'Is there a shop?',
                text: 'A small one in Craster for basics. The nearest supermarket is in Alnwick.',
              },
            ],
          },
        },
      ],
    },
  ],
};
