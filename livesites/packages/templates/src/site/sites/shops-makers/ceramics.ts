// A potter's studio and shop in Cornwall (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'studio@kilnandclay.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960512' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Commercial%20Road%20Penryn',
};

export const CERAMICS_SITE: SiteTemplate = {
  id: 'ceramics',
  name: 'Kiln & Clay',
  label: 'Potter or ceramics studio',
  blurb:
    'A potter’s studio and shop with tableware and prices, commissions, wheel workshops and a story of the clay.',
  category: 'Shops & Makers',
  keywords: [
    'pottery',
    'ceramics',
    'potter',
    'stoneware',
    'tableware',
    'workshops',
    'maker',
    'studio',
  ],
  theme: templateTheme({
    type: themeType('fraunces', 'ibm-plex-sans', 500, 1.38, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#efe6da',
      surface: '#f7f1e9',
      text: '#2e2620',
      muted: '#5e5248',
      accent: '#2f6f73',
      'accent-ink': '#f4fbfa',
    },
    dark: {
      background: '#221d19',
      surface: '#2d2620',
      text: '#efe6da',
      muted: '#c4b6a6',
      accent: '#7fbcbc',
      'accent-ink': '#1b1714',
    },
    shape: 'round',
    motion: 'calm',
  }),
  look: 'Earth & Glaze',
  description:
    'Kiln & Clay is a pottery studio and shop in Penryn, Cornwall: wheel-thrown stoneware for the table, glazed with Cornish ash and clay, plus commissions and beginners’ workshops.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Kiln & Clay',
      buttons: [{ text: 'Shop the Shelves', link: pageLink('shop') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Kiln & Clay',
      body: 'Stoneware thrown, trimmed and fired by hand in an old net loft above the Penryn River.',
      note: '© 2026 Kiln & Clay Pottery · Every piece is food, oven and dishwasher safe unless we say otherwise',
      items: [
        { title: 'Studio Shop', text: '7 Commercial Road\nPenryn TR10 8AG' },
        { title: 'Open', text: 'Thursday to Saturday\n10am to 4pm' },
        { title: 'Write', text: 'studio@kilnandclay.co.uk\n01632 960 512' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Wheel-thrown stoneware mugs, bowls and plates made in Penryn, Cornwall, glazed with ash from the studio stove. Shop the shelves or book a workshop.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Pottery studio and shop, Penryn',
            heading: 'Pots for everyday tables, glazed with the colours of the Fal.',
            body: 'I throw every mug, bowl and plate on one wheel in a net loft by the river, and fire them in small batches. When a glaze runs out, that colour is gone until the next firing.',
            buttons: [
              { text: 'Shop the Shelves', link: pageLink('shop') },
              { text: 'Book a Workshop', link: pageLink('workshops') },
            ],
            image: {
              art: 'blob',
              alt: 'A stack of sea-green stoneware bowls on a wooden bench by the studio window',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'How the pots are made',
            heading: 'Slow work you can feel in your hand.',
            body: 'Each piece takes about three weeks from a lump of clay to your shelf.',
            items: [
              {
                icon: 'layers',
                title: 'Thrown and trimmed',
                text: 'Thrown in the morning, handled at teatime and trimmed the next day, so the weight sits low and the rim is thin.',
              },
              {
                icon: 'leaf',
                title: 'Ash from the stove',
                text: 'Our green glaze is made with wood ash from the studio stove, sieved and washed by hand.',
              },
              {
                icon: 'sparkles',
                title: 'Fired to 1280°C',
                text: 'Hard, non-porous stoneware that goes from oven to table to dishwasher for years.',
              },
              {
                icon: 'heart',
                title: 'Seconds, honestly priced',
                text: 'A pot with a glaze run or a wobble goes on the seconds shelf at a third off, never in the bin.',
              },
            ],
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'On the shelves now',
            heading: 'From the last firing',
            body: 'Made in batches of twenty or so. Ask and I will put one aside for a week.',
            buttons: [{ text: 'See Everything', link: pageLink('shop') }],
            items: [
              {
                title: 'Tide mug',
                meta: '£34 · Sea-green ash glaze',
                text: 'Holds a generous 350ml, with a thumb rest on the handle.',
                image: { art: 'rings', alt: 'A green mug with a pale speckled rim' },
              },
              {
                title: 'Harbour pasta bowl',
                meta: '£42 · Oatmeal and iron',
                text: 'Wide and shallow, 23cm across, with a rolled rim.',
                image: { art: 'blob', alt: 'An oatmeal pasta bowl with brown iron flecks' },
              },
              {
                title: 'Dinner plate',
                meta: '£48 · Celadon',
                text: '27cm, with a raw foot ring that shows the clay underneath.',
                image: { art: 'sun', alt: 'A pale blue-green dinner plate from above' },
              },
              {
                title: 'Bud vase',
                meta: '£26 · Tenmoku',
                text: 'Small enough for one stem from the hedge.',
                image: {
                  art: 'arches',
                  alt: 'A dark brown bud vase holding a sprig of sea thrift',
                },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Workshops',
            heading: 'Learn on the wheel',
            body: 'Six people at most, every tool and firing included, tea on the go.',
            items: [
              {
                title: 'Wheel taster',
                meta: '£75',
                text: 'Saturdays, 10am to 1pm. Two pots glazed, fired and ready four weeks later.',
                points: ['No experience needed'],
                button: { text: 'Book a Taster', link: pageLink('workshops') },
              },
              {
                title: 'Six-week course',
                meta: '£295',
                text: 'Tuesday evenings from 12 January 2027: centring, throwing, handles and glazing.',
                points: [],
                button: { text: 'See the Course', link: pageLink('workshops') },
              },
              {
                title: 'Private session for two',
                meta: '£180',
                text: 'A weekday morning of your choosing, with prosecco or tea.',
                points: ['A good present'],
                button: { text: 'Ask for a Date', link: pageLink('workshops') },
              },
            ],
            note: 'Gift vouchers for any workshop, valid for a year.',
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'From people who use them',
            heading: 'Kind words',
            items: [
              {
                text: 'I bought two mugs in 2021 and have since filled a whole dresser. Every one is my favourite on a different morning.',
                title: 'Helen Treloar',
                meta: 'Falmouth',
                image: { art: 'portrait' },
              },
              {
                text: 'Our restaurant serves every plate on Kiln & Clay. Guests turn them over to see who made them.',
                title: 'Jory Penhale',
                meta: 'Chef, The Quay Kitchen',
                image: { art: 'portrait' },
              },
              {
                text: 'The workshop was the calmest three hours of my year, and my wonky bowl is now the fruit bowl.',
                title: 'Nadia Farouk',
                meta: 'Taster workshop',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Something made just for your table?',
            body: 'A set of twelve, a wedding gift or a glaze to match your kitchen tiles. Tell me what you have in mind.',
            buttons: [
              { text: 'Ask About a Commission', link: pageLink('commissions') },
              { text: 'Visit the Studio', link: pageLink('about') },
            ],
            image: { art: 'peaks', alt: 'The net loft studio seen from the riverbank at low tide' },
          },
        },
      ],
    },
    {
      key: 'shop',
      title: 'Shop',
      route: '/shop',
      description:
        'Handmade stoneware from Kiln & Clay with prices: mugs, bowls, plates, jugs and vases. Order by email for collection in Penryn or UK delivery.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Shop',
            heading: 'What is on the shelves this month.',
            body: 'There is no basket here yet. Email me with what you would like and I will reply with the total and postage, and hold it for you.',
            buttons: [
              { text: 'Order by Email', link: email },
              { text: 'How Delivery Works', link: pageLink('about') },
            ],
            image: { art: 'stack', alt: 'Wooden shelves of mugs and bowls in the studio shop' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Cups and bowls',
            heading: 'For every day',
            body: 'Each is a little different from its neighbour. Sizes are a guide, within a few millimetres.',
            note: 'Glazes: sea-green ash, oatmeal and iron, celadon and tenmoku. Say which you would like.',
            items: [
              {
                title: 'Tide mug',
                meta: '£34',
                text: '350ml, thrown with a thumb rest handle.',
                points: ['All four glazes', 'Dishwasher safe'],
                button: { text: 'Order This', link: email },
              },
              {
                title: 'Espresso cup',
                meta: '£22',
                text: '90ml, no handle, warm in two hands.',
                points: ['Sold singly or in fours'],
                button: { text: 'Order This', link: email },
              },
              {
                title: 'Breakfast bowl',
                meta: '£30',
                text: '15cm, deep enough for porridge or ramen.',
                points: ['All four glazes', 'Microwave safe'],
                button: { text: 'Order This', link: email },
              },
              {
                title: 'Harbour pasta bowl',
                meta: '£42',
                text: '23cm and shallow, the one most people come back for.',
                points: ['Oatmeal or celadon'],
                button: { text: 'Order This', link: email },
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'For the table',
            heading: 'Plates, jugs and serving pieces',
            items: [
              {
                image: { art: 'sun', alt: 'A celadon dinner plate with a raw clay rim' },
                title: 'Dinner plate · £48',
                text: '27cm, celadon or oatmeal',
              },
              {
                image: { art: 'blob', alt: 'A small side plate holding a slice of saffron bun' },
                title: 'Side plate · £28',
                text: '19cm, all four glazes',
              },
              {
                image: { art: 'arches', alt: 'A tall tenmoku jug pouring milk' },
                title: 'Pouring jug · £56',
                text: '1 litre, drips nowhere',
              },
              {
                image: { art: 'rings', alt: 'A wide sea-green serving bowl full of salad' },
                title: 'Serving bowl · £85',
                text: '32cm, made to order',
              },
              {
                image: { art: 'waves', alt: 'A pair of small oatmeal dipping dishes' },
                title: 'Dipping dishes · £18',
                text: 'A pair, for salt or oil',
              },
              {
                image: { art: 'leaf', alt: 'A tenmoku bud vase holding a single fern' },
                title: 'Bud vase · £26',
                text: 'Tenmoku or ash green',
              },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Sets',
            heading: 'Gifts and whole tables',
            body: 'Sets are made to order in the glaze you choose. Allow four to six weeks.',
            items: [
              {
                title: 'Morning pair',
                meta: '£64',
                text: 'Two Tide mugs, gift wrapped.',
                points: ['Any one glaze', 'Tissue and a handwritten card', 'Ready in two weeks'],
                button: { text: 'Order a Pair', link: email },
              },
              {
                title: 'Table for four',
                meta: '£390',
                text: 'Everything for four places.',
                points: [
                  'Four dinner plates',
                  'Four pasta bowls',
                  'Four mugs',
                  'Free delivery in Cornwall',
                ],
                button: { text: 'Order a Table Set', link: email },
              },
              {
                title: 'Seconds box',
                meta: '£45',
                text: 'Three or four pots with small marks.',
                points: ['My choice of pieces', 'At least a third off', 'Collection only'],
                button: { text: 'Reserve a Box', link: email },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Ordering',
            heading: 'Before you order',
            items: [
              {
                title: 'Do you post?',
                text: 'Yes, anywhere in the UK, double boxed by Royal Mail Tracked. A mug costs £6.50 to send; a table set is quoted.',
              },
              {
                title: 'How do I pay?',
                text: 'By bank transfer or a card link I send by email once we have agreed the order.',
              },
              {
                title: 'What if it arrives broken?',
                text: 'Send me a photo within a week and I will make you another or refund you, whichever you prefer.',
              },
              {
                title: 'Can I visit to choose?',
                text: 'Please do. The studio shop is open Thursday to Saturday, 10am to 4pm.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'commissions',
      title: 'Commissions',
      route: '/commissions',
      description:
        'Commission handmade tableware from Kiln & Clay: restaurant sets, wedding gifts and glazes matched to your kitchen. How it works, prices and lead times.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Commissions',
            heading: 'A set made for your table, and nobody else’s.',
            body: 'I take on eight commissions a year alongside the shop, from a dozen plates for a family to a whole service for a restaurant.',
            buttons: [
              { text: 'Start a Commission', link: email },
              { text: 'See the Shop', link: pageLink('shop') },
            ],
            image: {
              art: 'grid',
              alt: 'Test tiles in a dozen glaze colours laid out on the bench',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'Four steps, about ten weeks',
            body: 'You see and hold samples before I make the full set.',
            items: [
              {
                icon: 'message',
                title: 'We talk it through',
                text: 'On the phone or in the studio: how many, what for, and the colours you love.',
              },
              {
                icon: 'pen',
                title: 'Test tiles and a sample',
                text: 'I fire three glaze tests and one sample piece, posted to you for £40, taken off the final bill.',
              },
              {
                icon: 'layers',
                title: 'Making',
                text: 'Your set is thrown, dried and fired twice, with photos along the way.',
              },
              {
                icon: 'check',
                title: 'Delivery',
                text: 'Hand delivered in Cornwall, or packed and couriered anywhere in the UK.',
              },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Past commissions',
            heading: 'Recent tables',
            body: 'A few of the sets that have left the studio this year.',
            buttons: [],
            items: [
              {
                title: 'The Quay Kitchen, Falmouth',
                meta: 'Restaurant · 120 pieces',
                text: 'Plates and sharing bowls in a speckled oatmeal glaze that makes fish look its best.',
                image: {
                  art: 'waves',
                  alt: 'Plates of seafood on oatmeal stoneware at the restaurant pass',
                },
              },
              {
                title: 'A wedding in Mylor',
                meta: 'Wedding · 60 cups',
                text: 'Little cups for the toast, each guest’s initial pressed in the foot, taken home as a keepsake.',
                image: { art: 'rings', alt: 'Rows of small celadon cups on a wedding table' },
              },
              {
                title: 'A farmhouse kitchen, Lizard',
                meta: 'Home · 24 pieces',
                text: 'A blue-green glaze matched to a Victorian tile found under the lino.',
                image: { art: 'grid', alt: 'An old blue tile beside a matching new mug' },
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Guide prices',
            heading: 'What commissions cost',
            body: 'A firm quote follows our first conversation. Prices include VAT.',
            note: 'A 30% deposit secures your place in the making calendar.',
            items: [
              {
                title: 'Gift',
                meta: 'from £120',
                text: 'A few pieces with a name, a date or a glaze of your own.',
                points: ['Up to six pieces', 'Personal stamp or inscription', 'About six weeks'],
                button: { text: 'Ask About a Gift', link: email },
              },
              {
                title: 'Home set',
                meta: 'from £480',
                text: 'Tableware for a family, made to match.',
                points: ['Twelve to forty pieces', 'Glaze tests and a sample', 'About ten weeks'],
                button: { text: 'Ask About a Set', link: email },
              },
              {
                title: 'Restaurant',
                meta: 'Quoted',
                text: 'Full services, with spares and reorders.',
                points: ['Chef’s sample session', 'Spares held for a year', 'Twelve weeks or more'],
                button: { text: 'Talk to Me', link: phone },
              },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Start a commission',
            heading: 'Tell me about your table',
            body: 'A few lines is plenty. I reply within three working days, often sooner.',
            items: [
              { icon: 'mail', title: 'Email', text: 'studio@kilnandclay.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 512' },
              { icon: 'calendar', title: 'Booking', text: 'Taking commissions for spring 2027' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Morwenna Hicks' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'What you would like', meta: 'text', text: 'Eight plates and eight bowls' },
              { title: 'Needed by', meta: 'text', text: 'June 2027' },
              {
                title: 'Anything else',
                meta: 'textarea',
                text: 'Colours you love, who it is for, a photo of your kitchen',
              },
            ],
            buttons: [{ text: 'Send My Enquiry' }],
          },
        },
      ],
    },
    {
      key: 'workshops',
      title: 'Workshops',
      route: '/workshops',
      description:
        'Pottery workshops in Penryn, Cornwall: a three-hour wheel taster, a six-week evening course and private sessions for two. Dates, prices and what to expect.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Workshops',
            heading: 'Get your hands in the clay.',
            body: 'Small classes of six at most, on proper wheels, with tea and a lot of laughing at the first wobble. No experience needed.',
            buttons: [
              { text: 'Book a Place', link: email },
              { text: 'Questions', link: phone },
            ],
            image: { art: 'rings', alt: 'Six potters’ wheels in a row under the studio skylights' },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Classes',
            heading: 'Choose your workshop',
            body: 'All clay, glazes, firing and aprons are included. Your pots are ready to collect, or post, four weeks later.',
            note: 'Gift vouchers for any workshop, posted or emailed, valid for a year.',
            items: [
              {
                title: 'Wheel taster',
                meta: '£75',
                text: 'Saturdays, 10am to 1pm.',
                points: ['Three hours', 'Two pots glazed and fired', 'Ages 14 and up'],
                button: { text: 'Book a Taster', link: email },
              },
              {
                title: 'Six-week course',
                meta: '£295',
                text: 'Tuesday evenings, 6:30pm to 9pm, from 12 January 2027.',
                points: [
                  'Centring, throwing and trimming',
                  'Handles, lids and spouts',
                  'Glaze your own work',
                  'Six people at most',
                ],
                button: { text: 'Join the Course', link: email },
              },
              {
                title: 'Private session for two',
                meta: '£180',
                text: 'A weekday of your choosing.',
                points: ['Three hours', 'Prosecco or tea', 'Four pots fired'],
                button: { text: 'Ask for a Date', link: email },
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'In class',
            heading: 'A Saturday taster',
            items: [
              {
                image: { art: 'rings', alt: 'A beginner centring clay on the wheel' },
                title: 'Centring',
              },
              {
                image: { art: 'blob', alt: 'Hands cupping a freshly thrown bowl' },
                title: 'First bowl',
              },
              {
                image: { art: 'grid', alt: 'Glaze buckets lined up by the sink' },
                title: 'Glaze bench',
              },
              {
                image: { art: 'sun', alt: 'Tea and saffron buns on the window sill' },
                title: 'Tea break',
              },
              {
                image: { art: 'stack', alt: 'Finished student pots ready for collection' },
                title: 'Fired and ready',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Good to know',
            heading: 'Questions people ask',
            buttons: [{ text: 'Ask Something Else', link: email }],
            items: [
              {
                title: 'Will I make something I can use?',
                text: 'Usually, yes. Most people take home a small bowl or a cup from a taster. If yours collapses, so did mine for the first month.',
              },
              {
                title: 'What should I wear?',
                text: 'Clothes you do not mind getting muddy, short nails if you can, and no rings. Aprons are provided.',
              },
              {
                title: 'Is the studio accessible?',
                text: 'The studio is up one flight of stairs, I am sorry to say. I run seated hand-building sessions on the ground floor on request.',
              },
              {
                title: 'Can I cancel?',
                text: 'Up to seven days before, for a full refund. After that I will happily move you to another date.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'Meet Tamsin Rowe, the potter behind Kiln & Clay in Penryn: how the studio began, the Cornish materials she uses, and how to visit the studio shop.',
      sections: [
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'About',
            heading: 'Hello, I am Tamsin.',
            body: 'I trained at Falmouth, spent four years throwing for a pottery in Bovey Tracey, and came home in 2018 with a second-hand kick wheel and a kiln I could barely afford.\n\nKiln & Clay is still just me, with my partner Ben packing orders on Fridays. I make what I want to eat from, and I hope you will too.',
            buttons: [
              { text: 'Shop the Shelves', link: pageLink('shop') },
              { text: 'Write to Me', link: email },
            ],
            image: { art: 'portrait', alt: 'Tamsin at the wheel with clay up to her elbows' },
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'The studio',
            heading: 'Since 2018',
            items: [
              { title: '3 weeks', text: 'From a lump of clay to your shelf' },
              { title: '11,400', text: 'Pots fired, give or take a few' },
              { title: '12', text: 'Miles to the clay pit at St Agnes' },
              { title: '640', text: 'People taught to throw their first bowl' },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Where else to find the pots',
            heading: 'Stockists and memberships',
            items: [
              { title: 'Cornwall Crafts Association' },
              { title: 'Craft Potters Association' },
              { title: 'Penryn Makers Market' },
              { title: 'The Quay Kitchen' },
              { title: 'Tregenna Gallery, St Ives' },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Visit',
            heading: 'The studio shop',
            body: 'Up the steps beside the chandlery. If the door is shut on an open day, I am at the kiln: knock loudly.',
            image: {
              art: 'arches',
              alt: 'The studio door at the top of granite steps above the river',
            },
            items: [
              { icon: 'map', title: 'Address', text: '7 Commercial Road, Penryn TR10 8AG' },
              { icon: 'clock', title: 'Open', text: 'Thursday to Saturday, 10am to 4pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 512' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Morwenna Hicks' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Message', meta: 'textarea', text: 'Planning a visit, or a question' },
            ],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Come and throw a pot with me.',
            body: 'Saturday tasters run most weeks, six people at most.',
            buttons: [
              { text: 'See Workshops', link: pageLink('workshops') },
              { text: 'Call the Studio', link: phone },
            ],
          },
        },
      ],
    },
  ],
};
