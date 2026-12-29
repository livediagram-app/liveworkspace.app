// A bao food truck (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@bigbaoenergy.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:07700900417' };

export const FOOD_TRUCK_SITE: SiteTemplate = {
  id: 'food-truck',
  name: 'Big Bao Energy',
  label: 'Food truck or street food',
  blurb:
    'A street food truck with its menu and prices, a weekly schedule of where to find it and a form to book it for events.',
  category: 'Food & Drink',
  keywords: [
    'food truck',
    'street food',
    'food van',
    'bao',
    'market stall',
    'event catering',
    'wedding food',
  ],
  theme: templateTheme({
    type: themeType('unbounded', 'outfit', 800, 1.36, { headingTracking: -0.03 }),
    // Loud: chilli red on a steamed-bun cream, a plum night for dark mode.
    palette: {
      background: '#fff4d6',
      surface: '#ffffff',
      text: '#2a1530',
      muted: '#5e4a63',
      accent: '#d42a1f',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1e1124',
      surface: '#2a1932',
      text: '#fff4d6',
      muted: '#d5c3d6',
      accent: '#ff7a59',
      'accent-ink': '#1e1124',
    },
    shape: 'round',
    motion: 'snappy',
  }),
  look: 'Chilli Pop',
  description:
    'Big Bao Energy is a bao truck in Leeds: fluffy steamed buns with Korean fried chicken, braised pork belly and crispy tofu, at markets and pitches across the city every week, and bookable for weddings and parties.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Big Bao Energy',
      buttons: [{ text: 'Book the Truck', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Big Bao Energy',
      body: 'Steamed buns, loud sauces and a very red truck, all over Leeds.',
      note: '© 2026 Big Bao Energy Ltd · Food hygiene rating 5 · Registered with Leeds City Council',
      items: [
        { title: 'Find Us', text: 'Leeds Dock, Kirkgate and\nmarkets across West Yorkshire' },
        { title: 'Say Hello', text: 'hello@bigbaoenergy.co.uk\n07700 900 417' },
        { title: 'Follow', text: 'Instagram @bigbaoenergy\nfor today’s pitch' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Big Bao Energy: steamed bao with Korean fried chicken, pork belly and crispy tofu from a red truck in Leeds. Find this week’s pitches or book us for your wedding.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Bao truck, Leeds',
            heading: 'Soft buns. Crunchy chicken. Big energy.',
            body: 'We steam every bao to order in the back of a 1979 Citroën van, fill it with something crispy, sticky or spicy and hand it through the hatch. Three bao is a lunch; five is a celebration.',
            buttons: [
              { text: 'Find Us This Week', link: pageLink('where') },
              { text: 'See the Menu', link: pageLink('menu') },
            ],
            image: {
              art: 'blob',
              alt: 'The red bao truck with its hatch open and a queue at Leeds Dock',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'The big three',
            heading: 'Most people start here',
            body: 'Every bao is £5.50, or any three for £15.',
            items: [
              {
                title: 'Kimchi Fried Chicken',
                meta: '£5.50',
                text: 'Double-fried thigh, gochujang glaze, kimchi slaw.',
                points: ['Spicy', 'Dairy-free'],
                button: { text: 'Full Menu', link: pageLink('menu') },
              },
              {
                title: 'Sticky Pork Belly',
                meta: '£5.50',
                text: 'Our bestseller, braised for six hours.',
                points: [
                  'Hoisin and five-spice',
                  'Pickled cucumber',
                  'Crushed peanuts',
                  'Coriander',
                ],
                button: { text: 'Full Menu', link: pageLink('menu') },
              },
              {
                title: 'Crispy Salt and Pepper Tofu',
                meta: '£5.50',
                text: 'Vegan, and the one meat-eaters steal.',
                points: ['Vegan', 'Sriracha mayo'],
                button: { text: 'Full Menu', link: pageLink('menu') },
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2021',
            heading: 'Five years on the road',
            body: 'From a gazebo at Kirkgate Market to a truck at weddings across Yorkshire.',
            items: [
              { title: '212k', text: 'Bao handed through the hatch' },
              { title: '6', text: 'Pitches a week, all over Leeds' },
              { title: '140', text: 'Weddings and parties fed' },
              { title: '5', text: 'Food hygiene rating, the top score' },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'From the hatch',
            heading: 'What you’ll be eating',
            items: [
              {
                image: { art: 'plate', alt: 'Three bao in a cardboard tray with pickles' },
                title: 'The trio',
              },
              {
                image: { art: 'sun', alt: 'Kimchi fried chicken bao dripping with glaze' },
                title: 'KFC bao',
              },
              {
                image: { art: 'rings', alt: 'Bamboo steamers stacked in the truck' },
                title: 'The steamers',
              },
              {
                image: { art: 'blob', alt: 'The red truck at a festival at dusk' },
                title: 'Festival nights',
              },
              {
                image: { art: 'leaf', alt: 'Crispy tofu bao topped with coriander' },
                title: 'Tofu bao',
              },
              {
                image: { art: 'stripes', alt: 'Bao fries with gochujang mayo' },
                title: 'Loaded fries',
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'Wedding review',
            heading: 'What a bride said',
            items: [
              {
                text: 'We had Big Bao Energy instead of a sit-down dinner and our guests still talk about it. The queue was part of the party.',
                title: 'Chloe Barraclough',
                meta: 'Married at a barn near Otley, July 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Want the truck at your party?',
            body: 'Weddings, birthdays, office lunches and festivals, anywhere within an hour of Leeds. Packages from £13 a head.',
            buttons: [
              { text: 'Book the Truck', link: pageLink('book') },
              { text: 'Find Us This Week', link: pageLink('where') },
            ],
          },
        },
      ],
    },
    {
      key: 'menu',
      title: 'Menu',
      route: '/menu',
      description:
        'The Big Bao Energy menu: steamed bao, loaded fries, sides and drinks, with prices, allergens and vegan choices.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Menu',
            heading: 'Everything £5.50. Any three for £15.',
            body: 'Our bao are steamed to order and made with an egg-free, dairy-free dough. Card only, no cash, because we lost a float in the Aire once and never again.',
            buttons: [
              { text: 'Find Us This Week', link: pageLink('where') },
              { text: 'Book the Truck', link: pageLink('book') },
            ],
            image: { art: 'plate', alt: 'Five different bao lined up along the hatch counter' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Bao',
            heading: 'The buns',
            body: 'Our dough contains wheat and soya. Ask us about any other allergen and we will show you the sheet.',
            items: [
              {
                title: 'Kimchi Fried Chicken',
                meta: '£5.50',
                text: 'Gochujang glaze, kimchi slaw, sesame. Contains gluten, soya, sesame.',
                points: ['Spicy'],
              },
              {
                title: 'Sticky Pork Belly',
                meta: '£5.50',
                text: 'Hoisin, pickled cucumber, peanuts. Contains gluten, soya, peanuts.',
              },
              {
                title: 'Salt and Pepper Tofu',
                meta: '£5.50',
                text: 'Sriracha mayo, spring onion, chilli. Contains gluten, soya.',
                points: ['Vegan'],
              },
              {
                title: 'Hot Honey Halloumi',
                meta: '£5.50',
                text: 'Chilli honey, pickled red onion, mint. Contains gluten, soya, dairy.',
                points: ['Vegetarian'],
              },
              {
                title: 'Bulgogi Beef',
                meta: '£6',
                text: 'Short rib, pear, gochugaru, crispy shallots. Contains gluten, soya, sesame.',
              },
              {
                title: 'Special of the week',
                meta: '£6',
                text: 'Check Instagram on Monday mornings. Last week: crispy duck with plum.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'On the side',
            heading: 'Fries, sides and drinks',
            body: 'Our fryer is shared, so nothing fried is safe for a coeliac. Sorry.',
            items: [
              {
                title: 'Loaded Bao Fries',
                meta: '£6',
                text: 'Gochujang mayo, spring onion, sesame and crispy shallots.',
              },
              {
                title: 'Smacked Cucumber',
                meta: '£3.50',
                text: 'Garlic, chilli oil and black vinegar. Vegan.',
              },
              {
                title: 'Yuzu Lemonade or Soda',
                meta: '£3',
                text: 'Made by a friend in Hebden Bridge, or a can of something cold.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Ordering',
            heading: 'At the hatch',
            items: [
              {
                title: 'Do you take cash?',
                text: 'No, card and phone payments only. It makes the queue quicker too.',
              },
              {
                title: 'Can I order ahead?',
                text: 'For ten or more bao, message us by 10am and we will have them ready at a set time.',
              },
              {
                title: 'Is it very spicy?',
                text: 'Only the ones marked spicy, and we can go easy on the sauce if you ask.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Hungry now? See where we are today.',
            body: 'Six pitches a week, Tuesday to Sunday.',
            buttons: [{ text: 'Where We Are', link: pageLink('where') }],
          },
        },
      ],
    },
    {
      key: 'where',
      title: 'Where We Are',
      route: '/where-we-are',
      description:
        'Where to find Big Bao Energy this week: our regular pitches in Leeds city centre, Kirkstall, Chapel Allerton and the weekend markets, with times.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'This week',
            heading: 'Follow the red truck.',
            body: 'Our regular pitches are below. We post any change on Instagram by 9am, and if it pours with rain we sometimes stay home.',
            buttons: [
              { text: 'Order for Ten or More', link: email },
              { text: 'See the Menu', link: pageLink('menu') },
            ],
            image: {
              art: 'grid',
              alt: 'A street map of Leeds marked with the truck’s weekly stops',
            },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Weekly pitches',
            heading: 'Where we park, day by day',
            body: 'Lunch pitches run from 11:30am until we sell out, usually around 2:30pm.',
            items: [
              {
                title: 'Tuesday · Leeds Dock',
                meta: '11:30am to 2:30pm',
                text: 'By the water, opposite the footbridge. Good for office lunches.',
                image: { art: 'waves' },
              },
              {
                title: 'Wednesday · Park Square',
                meta: '11:30am to 2:30pm',
                text: 'On the south side of the square, under the plane trees.',
                image: { art: 'leaf' },
              },
              {
                title: 'Thursday · Kirkstall Abbey',
                meta: '5pm to 9pm',
                text: 'The Thursday night street food market, with music in summer.',
                image: { art: 'arches' },
              },
              {
                title: 'Friday · Chapel Allerton',
                meta: '5pm to 9pm',
                text: 'Outside the arts centre on Harrogate Road, with the beer van.',
                image: { art: 'sun' },
              },
              {
                title: 'Saturday and Sunday · Markets',
                meta: '11am to 4pm',
                text: 'A different market each weekend across West Yorkshire. Check Instagram on Friday.',
                image: { art: 'stripes' },
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Get in touch',
            heading: 'Can’t find us?',
            body: 'We are closed on Mondays, and for two weeks in January while the truck has its service.',
            items: [
              { icon: 'message', title: 'Instagram', text: '@bigbaoenergy, updated every morning' },
              { icon: 'phone', title: 'Text or call', text: '07700 900 417' },
              { icon: 'mail', title: 'Email', text: 'hello@bigbaoenergy.co.uk' },
            ],
            image: { art: 'blob', alt: 'Mei handing a tray of bao through the hatch' },
            fields: [],
            buttons: [{ text: 'Email Us', link: email }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Finding us',
            heading: 'Questions from the queue',
            items: [
              {
                title: 'How long is the queue?',
                text: 'Ten minutes at the lunchtime peak, longer at Kirkstall on a sunny Thursday. Bao take two minutes to steam.',
              },
              {
                title: 'Do you sell out?',
                text: 'Pork belly goes first, usually by two. Come early for the full menu.',
              },
              {
                title: 'Can we park our truck at your market?',
                text: 'We love new pitches. Email us the details and we will tell you honestly if we can fit it in.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book the Truck',
      route: '/book-the-truck',
      description:
        'Book the Big Bao Energy truck for weddings, parties, festivals and office lunches within an hour of Leeds. Per-head packages from £13 with a 50-guest minimum.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Book the truck',
            heading: 'Bao for your wedding, your party or your whole office.',
            body: 'We bring the truck, the steamers, the napkins and the noise, and we leave your field the way we found it.',
            buttons: [
              { text: 'Ask for a Date', link: email },
              { text: 'Call Mei', link: phone },
            ],
            image: {
              art: 'sun',
              alt: 'The truck at a wedding in a field, fairy lights strung from the hatch',
            },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Packages',
            heading: 'Per head, for fifty guests or more',
            body: 'Prices include VAT, the truck, two or three staff and compostable packaging.',
            items: [
              {
                title: 'Street Food',
                meta: '£13',
                text: 'Two bao each, choose two fillings.',
                points: ['Two hours of service', 'Vegan option always included'],
                button: { text: 'Ask About This', link: email },
              },
              {
                title: 'Feast',
                meta: '£19',
                text: 'Our most booked, for weddings.',
                points: [
                  'Three bao each, four fillings',
                  'Loaded fries for everyone',
                  'Three hours of service',
                  'A tasting for the couple',
                ],
                button: { text: 'Ask About This', link: email },
              },
              {
                title: 'Late Night',
                meta: '£9',
                text: 'An evening snack after the speeches.',
                points: ['One bao and fries each', 'One hour of service'],
                button: { text: 'Ask About This', link: email },
              },
            ],
            note: 'Travel is free within 20 miles of Leeds, then 90p a mile. A £250 deposit holds your date.',
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'From first email to last bao',
            body: 'Most weddings book eight to twelve months ahead.',
            items: [
              {
                icon: 'mail',
                title: 'Tell us the date',
                text: 'Send the date, place and roughly how many people.',
              },
              {
                icon: 'check',
                title: 'Hold it',
                text: 'We send a quote; a £250 deposit secures the truck.',
              },
              {
                icon: 'utensils',
                title: 'Taste it',
                text: 'Couples come to a pitch and try everything, free.',
              },
              {
                icon: 'heart',
                title: 'We turn up',
                text: 'An hour before service, with everything we need.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Events',
            heading: 'What planners ask',
            items: [
              {
                title: 'What do you need on site?',
                text: 'A flat spot of about seven by three metres and access for a van. We bring our own generator, or plug into a 16 amp supply.',
              },
              {
                title: 'Do you have insurance?',
                text: 'Yes: £5 million public liability, a level 5 hygiene rating and gas safety certificates. We send copies to every venue.',
              },
              {
                title: 'Can you do dietary needs?',
                text: 'Vegan and vegetarian always. We cannot promise nut-free or gluten-free, because the truck handles both.',
              },
              {
                title: 'How far will you travel?',
                text: 'Anywhere within about an hour of Leeds: Harrogate, York, the Dales and Manchester included.',
              },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book',
            heading: 'Check a date',
            body: 'Mei replies within two days with availability and a quote.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@bigbaoenergy.co.uk' },
              { icon: 'phone', title: 'Mei', text: '07700 900 417' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Event date', meta: 'text', text: 'Saturday 17 July 2027' },
              { title: 'Guests', meta: 'select', text: '120' },
              {
                title: 'Venue and plans',
                meta: 'textarea',
                text: 'A barn near Ilkley, evening food after the ceremony',
              },
            ],
            buttons: [{ text: 'Check My Date' }],
          },
        },
      ],
    },
  ],
};
