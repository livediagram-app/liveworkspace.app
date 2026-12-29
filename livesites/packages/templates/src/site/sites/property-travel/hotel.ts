// A boutique hotel and B&B (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'stay@thelindenharrogate.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960856' };

export const HOTEL_SITE: SiteTemplate = {
  id: 'hotel',
  name: 'The Linden',
  label: 'Boutique hotel or B&B',
  blurb:
    'A boutique hotel or B&B with its rooms and rates, breakfast menu, seasonal offers and a direct booking request.',
  category: 'Property & Travel',
  keywords: [
    'hotel',
    'boutique hotel',
    'b&b',
    'bed and breakfast',
    'guest house',
    'rooms',
    'short break',
  ],
  theme: templateTheme({
    type: themeType('playfair-display', 'newsreader', 400, 1.36, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f3f1ea',
      surface: '#fbfaf5',
      text: '#1d2a22',
      muted: '#4a5a4f',
      accent: '#2f5d43',
      'accent-ink': '#f8f5ec',
    },
    // The Linden by lamplight: deep garden green, the accent a pale lime leaf.
    dark: {
      background: '#111a15',
      surface: '#1a241e',
      text: '#efece2',
      muted: '#b6c1b8',
      accent: '#b9cf9a',
      'accent-ink': '#111a15',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Linden Green',
  description:
    'The Linden is a boutique hotel and B&B of nine rooms in a Victorian townhouse on the Stray, Harrogate, with a cooked Yorkshire breakfast and a walled garden.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'The Linden',
      buttons: [{ text: 'Book a Room', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'The Linden',
      body: 'Nine rooms on the Stray, Harrogate. Owned and run by Eleanor and James Whitaker.',
      note: '© 2026 The Linden Harrogate Ltd · AA Five Gold Stars Guest Accommodation · Registered in England 10482215',
      items: [
        { title: 'Find Us', text: '12 West Park\nHarrogate HG1 1BJ' },
        { title: 'Reception', text: 'Every day\n7am to 10pm' },
        { title: 'Contact', text: 'stay@thelindenharrogate.co.uk\n01632 960 856' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'The Linden, a boutique B&B on the Stray in Harrogate: nine individually designed rooms, a celebrated Yorkshire breakfast and a quiet walled garden.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Boutique hotel and B&B, Harrogate',
            heading: 'Nine rooms, one linden tree, and the best breakfast in Yorkshire.',
            body: 'A Victorian townhouse facing the Stray, five minutes’ walk from the Pump Room and the Montpellier Quarter, run by a family who love looking after people.',
            buttons: [
              { text: 'Book a Room', link: pageLink('book') },
              { text: 'See the Rooms', link: pageLink('rooms') },
            ],
            image: {
              art: 'arches',
              alt: 'The Linden’s stone townhouse front with its old linden tree and a lit doorway at dusk',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Welcome',
            heading: 'We bought The Linden in 2018 and spent two years restoring it room by room.',
            body: 'Big enough for a little luxury, small enough to know your name and how you take your eggs.',
            buttons: [{ text: 'Our Rooms', link: pageLink('rooms') }],
            image: {
              art: 'portrait',
              alt: 'Eleanor and James Whitaker, who run The Linden, on its front steps',
            },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'The rooms',
            heading: 'Stay in a room with a story',
            body: 'Each of our nine rooms is different. All have a king or super-king bed, a rainfall shower and Yorkshire tea on the tray.',
            items: [
              {
                title: 'The Stray Suite',
                meta: 'from £245 a night',
                text: 'Our largest room, with a bay window over the Stray and a copper bath.',
                image: { art: 'arches', alt: 'The Stray Suite’s bay window and copper bath' },
                link: pageLink('rooms'),
              },
              {
                title: 'Garden Rooms',
                meta: 'from £175 a night',
                text: 'Ground floor, with French doors to the walled garden.',
                image: { art: 'leaf', alt: 'A garden room opening onto the lawn' },
                link: pageLink('rooms'),
              },
              {
                title: 'Classic Doubles',
                meta: 'from £145 a night',
                text: 'Calm, cosy and perfect for a night or two.',
                image: { art: 'stripes', alt: 'A classic double with linen bedding' },
                link: pageLink('rooms'),
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Around the house',
            heading: 'Inside The Linden',
            items: [
              {
                image: { art: 'sun', alt: 'Morning light in the breakfast room' },
                title: 'Breakfast room',
              },
              {
                image: { art: 'rings', alt: 'Armchairs by the drawing room fire' },
                title: 'Drawing room',
              },
              {
                image: { art: 'leaf', alt: 'The walled garden with tables under the linden tree' },
                title: 'Walled garden',
              },
              {
                image: { art: 'stack', alt: 'The honesty bar with Yorkshire gins' },
                title: 'Honesty bar',
              },
              {
                image: { art: 'arches', alt: 'The original staircase and stained-glass window' },
                title: 'The staircase',
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Guests',
            heading: 'What our guests say',
            items: [
              {
                text: 'Without doubt the best B&B we have stayed in. The room was beautiful and breakfast alone is worth the trip.',
                title: 'Catherine and Neil',
                meta: 'Anniversary stay, September 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Eleanor remembered my coffee order from last year. Little things like that make a hotel.',
                title: 'David Okoro',
                meta: 'Returning guest',
                image: { art: 'portrait' },
              },
              {
                text: 'Quiet, elegant and two minutes from the Valley Gardens. We will be back for the flower show.',
                title: 'Margaret Lyle',
                meta: 'April 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Best rates when you book with us.',
            body: 'Book direct for a free bottle of Yorkshire fizz, late check-out when we can, and no booking fees.',
            buttons: [
              { text: 'Book a Room', link: pageLink('book') },
              { text: 'See Offers', link: pageLink('offers') },
            ],
          },
        },
      ],
    },
    {
      key: 'rooms',
      title: 'Rooms',
      route: '/rooms',
      description:
        'Rooms at The Linden, Harrogate: the Stray Suite, Garden Rooms and Classic Doubles, with nightly rates, what is included and room facilities.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Rooms',
            heading: 'Rest well.',
            body: 'Handmade beds, Egyptian cotton, blackout blinds and windows that open. Every rate includes our full breakfast.',
            buttons: [
              { text: 'Check Availability', link: pageLink('book') },
              { text: 'See Breakfast', link: pageLink('breakfast') },
            ],
            image: {
              art: 'stripes',
              alt: 'A super-king bed made with crisp white linen and a green throw',
            },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Choose your room',
            heading: 'Three kinds of room',
            body: 'Rates are per room per night, for two people sharing, breakfast included.',
            items: [
              {
                title: 'The Stray Suite',
                meta: 'from £245 · Sleeps 2 to 3 · 1 room',
                text: 'A first-floor suite with a bay window over the Stray, a sofa bed for a third guest, a copper roll-top bath and a separate shower.',
                image: { art: 'arches', alt: 'The Stray Suite with its copper bath in the bay' },
                link: pageLink('book'),
              },
              {
                title: 'Garden Rooms',
                meta: 'from £175 · Sleeps 2 · 3 rooms',
                text: 'On the ground floor with French doors to the walled garden. Step-free, and dogs welcome in two of them.',
                image: { art: 'leaf', alt: 'A garden room with doors open to the lawn' },
                link: pageLink('book'),
              },
              {
                title: 'Classic Doubles',
                meta: 'from £145 · Sleeps 2 · 5 rooms',
                text: 'Calm, beautifully made rooms on the upper floors, some with views over the rooftops to the Stray.',
                image: { art: 'stripes', alt: 'A classic double room under the eaves' },
                link: pageLink('book'),
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: '2027 nightly rates',
            heading: 'Rates by season',
            body: 'Two-night minimum on Fridays and Saturdays. Single occupancy £20 less.',
            items: [
              {
                title: 'Classic Double',
                meta: '£145 to £185',
                text: 'Low season Sunday to Thursday, to high season weekends.',
                points: ['Breakfast for two', 'King bed', 'Rainfall shower'],
              },
              {
                title: 'Garden Room',
                meta: '£175 to £225',
                text: 'Dogs £20 a night, in two rooms.',
                points: ['Breakfast for two', 'Garden doors', 'Step-free access'],
              },
              {
                title: 'The Stray Suite',
                meta: '£245 to £310',
                text: 'Third guest on the sofa bed, £45.',
                points: ['Breakfast for two', 'Copper bath', 'Bay window over the Stray'],
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'In every room',
            heading: 'The details',
            body: 'And if you have forgotten something, just ask at reception.',
            items: [
              {
                icon: 'star',
                title: 'Handmade beds',
                text: 'Yorkshire-made mattresses and a pillow menu.',
              },
              {
                icon: 'coffee',
                title: 'Tea tray',
                text: 'Yorkshire tea, ground coffee and homemade shortbread.',
              },
              { icon: 'globe', title: 'Fast wifi', text: 'Free throughout the house and garden.' },
              {
                icon: 'sparkles',
                title: 'Local toiletries',
                text: 'Refillable bottles from a Ripon soapmaker.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Staying with us',
            heading: 'Before you arrive',
            items: [
              {
                title: 'What time is check-in?',
                text: 'From 3pm to 9pm. Check-out is 11am, and later if the room is free.',
              },
              {
                title: 'Is there parking?',
                text: 'Six free spaces behind the house, first come first served, and a permit for on-street parking.',
              },
              {
                title: 'Can I bring my dog?',
                text: 'In our two dog-friendly Garden Rooms, for £20 a night. Beds and bowls provided.',
              },
              {
                title: 'Do you welcome children?',
                text: 'Children over eight are very welcome in the Stray Suite.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'breakfast',
      title: 'Breakfast',
      route: '/breakfast',
      description:
        'Breakfast at The Linden, Harrogate: a full Yorkshire, kippers, eggs any way, homemade granola and pastries, served 7:30 to 10am every day.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Breakfast',
            heading: 'Worth getting up for.',
            body: 'Served in the bay-windowed breakfast room from 7:30 to 10am (8 to 10:30am at weekends). Eggs from a farm in Nidderdale, sausages from the butcher on Cold Bath Road.',
            buttons: [
              { text: 'Book a Room', link: pageLink('book') },
              { text: 'Ask About Diets', link: email },
            ],
            image: {
              art: 'plate',
              alt: 'A full Yorkshire breakfast on a white plate beside a pot of tea',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'From the kitchen',
            heading: 'Cooked to order',
            body: 'All included in your room rate. Non-residents welcome at £18, booked a day ahead.',
            items: [
              {
                title: 'The Full Yorkshire',
                meta: 'Included',
                text: 'Dry-cured bacon, Cold Bath Road sausage, black pudding, eggs, mushrooms, tomato and toast.',
              },
              {
                title: 'Whitby kippers',
                meta: 'Included',
                text: 'With lemon, brown butter and toasted sourdough.',
              },
              {
                title: 'Eggs Linden',
                meta: 'Included',
                text: 'Poached eggs, smoked salmon and hollandaise on a muffin.',
              },
              {
                title: 'Vegetarian full',
                meta: 'Included',
                text: 'Halloumi, vegetarian sausage, beans, avocado, eggs and toast.',
              },
              {
                title: 'Buttermilk pancakes',
                meta: 'Included',
                text: 'With berries and maple syrup, or bacon if you like.',
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'On the sideboard',
            heading: 'Help yourself',
            body: 'Laid out from 7:30, refilled until the last guest leaves.',
            items: [
              {
                icon: 'wheat',
                title: 'Granola and pastries',
                text: 'Homemade granola, croissants and our own sourdough.',
              },
              {
                icon: 'leaf',
                title: 'Fruit and yoghurt',
                text: 'Poached Yorkshire rhubarb in season, berries and Greek yoghurt.',
              },
              {
                icon: 'coffee',
                title: 'Tea and coffee',
                text: 'Loose-leaf teas and coffee from a Harrogate roaster.',
              },
              {
                icon: 'heart',
                title: 'Every diet',
                text: 'Gluten-free, vegan and dairy-free versions of everything. Tell us when you book.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'Breakfast reviews',
            heading: 'What everyone talks about',
            items: [
              {
                text: 'The Eggs Linden alone are worth the drive from Leeds. We have now stayed six times.',
                title: 'Sophie Marsh',
                meta: 'Returning guest',
                image: { art: 'portrait' },
              },
            ],
          },
        },
      ],
    },
    {
      key: 'offers',
      title: 'Offers',
      route: '/offers',
      description:
        'Offers and packages at The Linden, Harrogate: midweek escapes, a Harrogate spa break, dinner bed and breakfast, and gift vouchers.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Offers',
            heading: 'A few reasons to come sooner.',
            body: 'Our packages are only available when you book direct, by email or on the phone.',
            buttons: [
              { text: 'Book an Offer', link: pageLink('book') },
              { text: 'Call Reception', link: phone },
            ],
            image: { art: 'rings', alt: 'Two glasses of fizz on a tray in the drawing room' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Packages',
            heading: 'Current offers',
            body: 'Prices are for two people, per stay.',
            items: [
              {
                title: 'Midweek Escape',
                meta: 'from £260',
                text: 'Two nights, Sunday to Thursday.',
                points: [
                  'Two nights in a Classic Double',
                  'Breakfast both mornings',
                  'Afternoon tea on arrival',
                ],
                button: { text: 'Book Midweek', link: pageLink('book') },
              },
              {
                title: 'Spa Break',
                meta: 'from £395',
                text: 'Two nights and the town’s Victorian baths.',
                points: [
                  'Two nights in a Garden Room',
                  'Two Turkish baths tickets',
                  'A bottle of Yorkshire fizz',
                ],
                button: { text: 'Book a Spa Break', link: pageLink('book') },
              },
              {
                title: 'Dinner, Bed and Breakfast',
                meta: 'from £235',
                text: 'One night, three courses nearby.',
                points: ['Any room', 'Dinner at our partner bistro', 'Late check-out at noon'],
                button: { text: 'Book Dinner', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Gift vouchers',
            heading: 'Give someone a night at The Linden.',
            body: 'Vouchers for any amount from £50, or for a named package. Valid for two years and posted in a linen envelope, or emailed the same day.',
            buttons: [{ text: 'Order a Voucher', link: email }],
            image: { art: 'leaf', alt: 'A gift voucher in a green envelope tied with ribbon' },
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Exclusive use for weddings and gatherings.',
            body: 'All nine rooms, from £1,850 a night.',
            buttons: [{ text: 'Email Eleanor', link: email }],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book a room at The Linden, Harrogate direct: send your dates and room choice and we will confirm within a few hours, with the best rate guaranteed.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Book direct',
            heading: 'Your room, confirmed by a real person.',
            body: 'Send your dates and we will reply within a few hours, or call reception any day between 7am and 10pm.',
            buttons: [
              { text: 'Call 01632 960 856', link: phone },
              { text: 'See the Rooms', link: pageLink('rooms') },
            ],
            image: {
              art: 'arches',
              alt: 'The Linden’s reception hall with a vase of garden flowers',
            },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Booking request',
            heading: 'Request a room',
            body: 'We hold your card details only to guarantee the booking. Nothing is charged until 7 days before you arrive.',
            items: [
              { icon: 'map', title: 'Address', text: '12 West Park, Harrogate HG1 1BJ' },
              { icon: 'clock', title: 'Reception', text: 'Every day, 7am to 10pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 856' },
              { icon: 'mail', title: 'Email', text: 'stay@thelindenharrogate.co.uk' },
            ],
            fields: [
              { title: 'Name', meta: 'text', text: 'Catherine Hale' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Arriving', meta: 'text', text: 'Friday 16 April 2027' },
              { title: 'Nights', meta: 'text', text: '2' },
              {
                title: 'Room',
                meta: 'select',
                text: 'Classic Double, Garden Room or the Stray Suite',
              },
              { title: 'Guests', meta: 'text', text: '2 adults' },
              {
                title: 'Requests',
                meta: 'textarea',
                text: 'Dietary needs, a special occasion, arrival time',
              },
            ],
            buttons: [{ text: 'Request Booking' }],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Policies',
            heading: 'Booking terms',
            items: [
              {
                title: 'Can I cancel?',
                text: 'Free up to 7 days before arrival. After that we charge the first night.',
              },
              {
                title: 'Is there a deposit?',
                text: 'No deposit. We take payment 7 days before you arrive.',
              },
              {
                title: 'How do I get here?',
                text: 'Harrogate station is eight minutes’ walk. From the A61, turn onto West Park by the Stray.',
              },
              {
                title: 'Can I book for a group?',
                text: 'Yes, up to nine rooms. Email us for group rates.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Find us on the Stray',
            body: 'Facing the green, a short walk from the town centre, the Royal Hall and the Valley Gardens.',
            buttons: [
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=West%20Park%20Harrogate',
                },
              },
            ],
            image: { art: 'leaf', alt: 'The Stray in autumn, opposite the hotel' },
          },
        },
      ],
    },
  ],
};
