// A seasonal, open-fire restaurant (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'tables@fennelandfire.co.uk' };
const events = { kind: 'email' as const, email: 'events@fennelandfire.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960127' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Gloucester%20Road%20Bristol%20BS7',
};

export const RESTAURANT_SITE: SiteTemplate = {
  id: 'restaurant',
  name: 'Fennel & Fire',
  label: 'Restaurant',
  blurb:
    'A seasonal restaurant with set and à la carte menus, private dining, its story and a table booking form.',
  category: 'Food & Drink',
  keywords: [
    'restaurant',
    'bistro',
    'fine dining',
    'tasting menu',
    'menu',
    'book a table',
    'private dining',
  ],
  theme: templateTheme({
    type: themeType('dm-serif-display', 'inter', 400, 1.38, { headingTracking: -0.015 }),
    // Candlelit: a smoked-oak room, warm parchment type and an ember accent.
    palette: {
      background: '#16110e',
      surface: '#211915',
      text: '#f3e9dc',
      muted: '#c3b19f',
      accent: '#e2733f',
      'accent-ink': '#1a100b',
    },
    dark: {
      background: '#0e0a08',
      surface: '#1a1310',
      text: '#f3e9dc',
      muted: '#bfae9c',
      accent: '#ec8550',
      'accent-ink': '#140c08',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Ember Room',
  description:
    'Fennel & Fire is a seasonal restaurant on Gloucester Road, Bristol, cooking West Country produce over wood and charcoal. Lunch Thursday to Sunday, dinner Wednesday to Saturday.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Fennel & Fire',
      buttons: [{ text: 'Book a Table', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Fennel & Fire',
      body: 'Cooked over wood, from farms we can drive to.',
      note: '© 2026 Fennel & Fire Ltd · A discretionary 12.5% service charge goes to the whole team',
      items: [
        { title: 'Find Us', text: '188 Gloucester Road\nBristol BS7 8NU' },
        { title: 'Open', text: 'Lunch Thursday to Sunday\nDinner Wednesday to Saturday' },
        { title: 'Reservations', text: 'tables@fennelandfire.co.uk\n01632 960 127' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Fennel & Fire, Gloucester Road, Bristol: a seasonal menu cooked over wood and charcoal, a five-course Fire Menu and a set lunch. Book a table online.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Open-fire kitchen, Gloucester Road, Bristol',
            heading: 'Whatever the farms send, cooked over the embers.',
            body: 'Forty covers, one wood-fired grill and a menu that changes most weeks. Lunch from Thursday, dinner from Wednesday, and a table at the pass if you like to watch.',
            buttons: [
              { text: 'Book a Table', link: pageLink('book') },
              { text: 'See the Menus', link: pageLink('menus') },
            ],
            image: {
              art: 'sun',
              alt: 'Flames rising behind the grill bars as the chefs cook during dinner service',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'How we cook',
            heading: 'Owain Pryce, chef and owner',
            body: 'We light the grill at ten each morning and let it burn down to embers by service. Everything on the menu has met that fire somehow: a leek charred black and peeled, hake cooked on the bone, a peach blistered for pudding.',
            buttons: [{ text: 'Read Our Story', link: pageLink('story') }],
            image: { art: 'portrait', alt: 'Owain Pryce in his apron at the pass' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'This week',
            heading: 'A taste of tonight’s menu',
            body: 'A few dishes from this week’s card. The full menu, with allergens, is on the Menus page.',
            items: [
              {
                title: 'Charred hispi cabbage',
                meta: '£11',
                text: 'Brown butter, smoked almonds and pickled shallot.',
                points: ['Vegetarian'],
              },
              {
                title: 'Cornish hake on the bone',
                meta: '£29',
                text: 'Mussel and cider sauce, grilled fennel, sea herbs.',
              },
              {
                title: 'Hereford bavette',
                meta: '£31',
                text: 'Ember-roasted onion, beef fat potatoes and green sauce.',
              },
              {
                title: 'Blistered peach',
                meta: '£10',
                text: 'Burnt honey, bay leaf ice cream and oat crumble.',
                points: ['Vegetarian'],
              },
            ],
            note: 'Menu changes weekly. Tell us about allergies when you book and we will cook around them.',
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'The room',
            heading: 'Brick, oak and a lot of candles',
            items: [
              {
                image: {
                  art: 'arches',
                  alt: 'The dining room at dusk, candles lit on every oak table',
                },
                title: 'The dining room',
              },
              {
                image: {
                  art: 'plate',
                  alt: 'A plate of grilled hake with fennel and a mussel sauce',
                },
                title: 'Hake on the bone',
              },
              {
                image: {
                  art: 'leaf',
                  alt: 'Crates of fennel, chard and herbs at the kitchen door',
                },
                title: 'Monday’s veg delivery',
              },
              {
                image: { art: 'rings', alt: 'Glasses of orange wine on the bar' },
                title: 'Orange wine at the bar',
              },
              {
                image: { art: 'stripes', alt: 'Logs of oak and apple wood stacked by the grill' },
                title: 'Oak and apple wood',
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Guests',
            heading: 'What people say after dinner',
            items: [
              {
                text: 'The Fire Menu was the best meal we have had in Bristol, and we have eaten our way down most of Gloucester Road. The bread alone is worth the trip.',
                title: 'Hannah Okoro',
                meta: 'Anniversary dinner',
                image: { art: 'portrait' },
              },
              {
                text: 'They cooked around my coeliac partner without a single fuss or a single compromise.',
                title: 'Greg Linton',
                meta: 'Friday dinner',
                image: { art: 'portrait' },
              },
              {
                text: 'Set lunch at £28 is the bargain of the city. We go every month.',
                title: 'Priti and Sam Desai',
                meta: 'Lunch regulars',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Tables go two weeks ahead for Fridays.',
            body: 'Book online any time. We keep the six seats at the pass for walk-ins every night.',
            buttons: [
              { text: 'Book a Table', link: pageLink('book') },
              { text: 'Call Us', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'menus',
      title: 'Menus',
      route: '/menus',
      description:
        'Fennel & Fire’s menus: the five-course Fire Menu, the set lunch and the à la carte, with prices and allergens. Vegetarian and gluten-free cooking on request.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Menus',
            heading: 'Set when you want to be looked after, à la carte when you want to choose.',
            body: 'Our menus change with what arrives on Monday morning. These are this week’s, and prices include VAT. A list of the fourteen allergens in every dish is always at the pass.',
            buttons: [
              { text: 'Book a Table', link: pageLink('book') },
              { text: 'Private Dining', link: pageLink('private') },
            ],
            image: {
              art: 'plate',
              alt: 'Five small plates from the Fire Menu laid out on the oak counter',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Set menus',
            heading: 'Three ways to eat with us',
            body: 'The Fire Menu is served to the whole table. Wine pairings are poured by Ines, our sommelier.',
            items: [
              {
                title: 'Market Lunch',
                meta: '£28',
                text: 'Two courses, Thursday to Saturday lunch. Three courses £34.',
                points: ['A choice of three starters', 'Two mains', 'Bread and cultured butter'],
                button: { text: 'Book Lunch', link: pageLink('book') },
              },
              {
                title: 'The Fire Menu',
                meta: '£72',
                text: 'Five courses for the whole table, every dinner service.',
                points: [
                  'Snacks and sourdough to start',
                  'Two courses from the grill',
                  'A pre-dessert and pudding',
                  'Wine pairing £48, or a soft pairing £28',
                ],
                button: { text: 'Book the Fire Menu', link: pageLink('book') },
              },
              {
                title: 'Sunday Lunch',
                meta: '£42',
                text: 'Three courses, sittings at 12:30 and 3pm.',
                points: ['Wood-roasted joint of the week', 'Children’s plate £16'],
                button: { text: 'Book Sunday', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'À la carte',
            heading: 'To start',
            body: 'Order two or three between two to share, or one each as a starter.',
            items: [
              {
                title: 'Sourdough and cultured butter',
                meta: '£5',
                text: 'Baked here every afternoon. Contains gluten, dairy.',
                points: ['Vegetarian'],
              },
              {
                title: 'Grilled leeks, ewe’s curd',
                meta: '£10',
                text: 'Hazelnut dressing and dill. Contains dairy, nuts.',
                points: ['Vegetarian', 'Gluten-free'],
              },
              {
                title: 'Smoked mackerel tart',
                meta: '£12',
                text: 'Horseradish crème fraîche and pickled beetroot. Contains fish, gluten, dairy, egg.',
              },
              {
                title: 'Lamb belly skewer',
                meta: '£13',
                text: 'Burnt apricot, yoghurt and sumac. Contains dairy.',
                points: ['Gluten-free'],
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'From the grill',
            heading: 'Mains and sides',
            body: 'Everything here is cooked over oak and apple wood. Sides are £5.50 each.',
            items: [
              {
                title: 'Cornish hake on the bone',
                meta: '£29',
                text: 'Mussel and cider sauce, grilled fennel. Contains fish, molluscs, dairy, sulphites.',
                points: ['Gluten-free'],
              },
              {
                title: 'Hereford bavette, 250g',
                meta: '£31',
                text: 'Ember-roasted onion and green sauce. Contains mustard.',
                points: ['Gluten-free'],
              },
              {
                title: 'Celeriac cooked in the coals',
                meta: '£22',
                text: 'Miso butter, crispy kale and toasted seeds. Contains soya, dairy, sesame.',
                points: ['Vegetarian', 'Vegan without butter'],
              },
              {
                title: 'Sides',
                meta: '£5.50',
                text: 'Beef fat potatoes, charred greens or a leaf salad.',
                points: ['Ask about allergens'],
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Wine',
            heading: 'Sixty bottles, most from small growers',
            body: 'Our list leans towards low-intervention wines from Europe and a growing number from England. Twenty are poured by the glass from £7, and bottles start at £29. Ines will happily find you something at any price; just tell her what you usually like.',
            buttons: [{ text: 'Ask Ines About Wine', link: email }],
            image: { art: 'rings', alt: 'Wine glasses lined up along the bar shelf' },
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Allergies and diets',
            heading: 'Eating with us when you can’t eat everything',
            items: [
              {
                title: 'Can you cook for coeliacs?',
                text: 'Yes. Most of the menu is naturally gluten-free and we bake a gluten-free loaf to order. Tell us when you book so we can prepare it away from the flour.',
              },
              {
                title: 'Is there a vegetarian Fire Menu?',
                text: 'Always, and a vegan one with a day’s notice. It costs the same and gets just as much care.',
              },
              {
                title: 'What about nut allergies?',
                text: 'We use nuts in the kitchen, so we cannot promise a dish is free of traces. We will tell you honestly what we can do.',
              },
              {
                title: 'Can the Fire Menu be ordered by half the table?',
                text: 'It is served to everyone at the table so the courses arrive together. The à la carte is there if you want to mix and match.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'private',
      title: 'Private Dining',
      route: '/private-dining',
      description:
        'Private dining at Fennel & Fire, Bristol: the Hearth Table for twelve, the Cellar for twenty-four or the whole restaurant for up to sixty, with set menus from £65.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Private dining',
            heading: 'A long table by the fire, all to yourselves.',
            body: 'Birthdays, rehearsal dinners, the team’s Christmas or a wake that deserves a proper meal. We cook a menu for your party and look after everything else.',
            buttons: [
              { text: 'Make an Enquiry', link: events },
              { text: 'See the Menus', link: pageLink('menus') },
            ],
            image: { art: 'arches', alt: 'The vaulted brick Cellar laid for a dinner of twenty' },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'The spaces',
            heading: 'Three rooms for parties of eight to sixty',
            body: 'Every space has its own server for the night and a menu agreed with Owain beforehand.',
            items: [
              {
                icon: 'utensils',
                title: 'The Hearth Table',
                text: 'Eight to twelve guests at one oak table facing the grill. The chefs cook for you as you watch.',
              },
              {
                icon: 'home',
                title: 'The Cellar',
                text: 'Up to twenty-four seated under the brick vaults downstairs, with its own bar and playlist.',
              },
              {
                icon: 'users',
                title: 'The whole restaurant',
                text: 'Sixty seated or eighty standing, for weddings, launches and big birthdays. Sundays and Mondays.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Menus for parties',
            heading: 'Per guest, before drinks and service',
            body: 'We send a draft menu three weeks before, and change it for every dietary need in your party.',
            items: [
              {
                title: 'Supper',
                meta: '£65',
                text: 'Three courses served sharing-style down the table.',
                points: ['Snacks on arrival', 'Two sharing mains and sides', 'Pudding and coffee'],
                button: { text: 'Ask About Supper', link: events },
              },
              {
                title: 'Feast',
                meta: '£85',
                text: 'Our most chosen menu: five courses, the best of the week.',
                points: [
                  'A glass of English sparkling on arrival',
                  'Five courses from the grill',
                  'Petits fours and coffee',
                  'Printed menus with your names',
                ],
                button: { text: 'Ask About the Feast', link: events },
              },
              {
                title: 'Exclusive Hire',
                meta: '£4,500',
                text: 'Minimum spend for the whole restaurant on a Sunday or Monday.',
                points: ['Any menu, food and drink', 'Your own music', 'Use of the room from 4pm'],
                button: { text: 'Ask About Hire', link: events },
              },
            ],
            note: 'A 25% deposit holds the date. Drinks packages from £35 per guest.',
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Planning',
            heading: 'Questions organisers ask',
            items: [
              {
                title: 'How far ahead should we book?',
                text: 'Two months for December, a month for most Fridays and Saturdays, and often just a week midweek.',
              },
              {
                title: 'Can we bring our own cake?',
                text: 'Of course. There is no charge, and we will plate it and bring it out with candles.',
              },
              {
                title: 'Is the Cellar accessible?',
                text: 'It is down twelve steps with no lift, so for guests who cannot manage stairs we suggest the Hearth Table on the ground floor.',
              },
              {
                title: 'What if numbers change?',
                text: 'Final numbers are due seven days before. You can go down by two guests without charge after that.',
              },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Enquire',
            heading: 'Tell us about your party',
            body: 'Clara, our events manager, replies within one working day with dates, a draft menu and a price.',
            items: [
              { icon: 'mail', title: 'Events', text: 'events@fennelandfire.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 127' },
              { icon: 'clock', title: 'Clara is in', text: 'Tuesday to Friday, 10am to 5pm' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Date', meta: 'text', text: 'Saturday 14 March 2027' },
              { title: 'Number of guests', meta: 'select', text: '20' },
              {
                title: 'About the occasion',
                meta: 'textarea',
                text: 'A 60th birthday, a few vegetarians, cake from us',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
    {
      key: 'story',
      title: 'Our Story',
      route: '/our-story',
      description:
        'How Fennel & Fire began: a supper club in a Bedminster garden, a chef from the Brecon Beacons and the farms, fishers and growers we cook for.',
      sections: [
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'Our story',
            heading: 'It started with a grill in a back garden.',
            body: 'In 2019 I cooked a supper club for twelve strangers on a barbecue I had welded myself, in a garden in Bedminster. It rained, the fire stayed lit, and people kept coming back.\n\nFennel & Fire opened on Gloucester Road in 2022 with the same grill, rebuilt properly. We still cook almost everything over wood, we still buy from people we know by name, and we still wash up together at the end of the night.\n\nThank you for coming to eat with us. Owain',
            buttons: [{ text: 'Book a Table', link: pageLink('book') }],
            image: { art: 'portrait', alt: 'Owain Pryce, chef and owner' },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'The team',
            heading: 'The people in the kitchen and on the floor',
            body: 'Fourteen of us, a four-day week for everyone, and a staff meal at four every afternoon.',
            items: [
              {
                title: 'Owain Pryce',
                meta: 'Chef and owner',
                text: 'Grew up on a sheep farm near Brecon and learned to cook in London before coming west.',
                image: { art: 'portrait' },
              },
              { title: 'Lena Marsh', meta: 'Head chef', image: { art: 'portrait' } },
              { title: 'Ines Duarte', meta: 'Sommelier', image: { art: 'portrait' } },
              {
                title: 'Clara Whitcombe',
                meta: 'General and events manager',
                image: { art: 'portrait' },
              },
              { title: 'Tomasz Nowak', meta: 'Pastry', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Who we buy from',
            heading: 'Our suppliers, most within fifty miles',
            body: 'We print who grew or caught what on the back of every menu. These are the people we lean on most.',
            items: [
              {
                title: 'Elm Tree Farm',
                meta: 'Chew Valley · Vegetables',
                text: 'Two acres of market garden that sets the menu every Monday.',
                image: { art: 'leaf' },
              },
              {
                title: 'Day boats out of Newlyn',
                meta: 'Cornwall · Fish',
                text: 'Hake, pollock and mackerel landed the day before it reaches us.',
                image: { art: 'waves' },
              },
              {
                title: 'Hollins Beef',
                meta: 'Herefordshire · Meat',
                text: 'Grass-fed Hereford cattle, hung for thirty-five days.',
                image: { art: 'peaks' },
              },
              {
                title: 'Long Ashton Orchards',
                meta: 'Somerset · Fruit and wood',
                text: 'Apples, pears and the prunings we burn on the grill.',
                image: { art: 'blob' },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Since 2022',
            heading: 'The restaurant in numbers',
            items: [
              { title: '40', text: 'Covers, and six at the pass' },
              { title: '48', text: 'Miles to our furthest farm, Newlyn aside' },
              { title: '4', text: 'Day week for every member of the team' },
              { title: '0', text: 'Gas burners in the kitchen' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Come and sit at the pass',
            body: 'The six counter seats face the grill. Book one, or chance it as a walk-in.',
            buttons: [
              { text: 'Book a Table', link: pageLink('book') },
              { text: 'Get Directions', link: map },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book a table at Fennel & Fire, 188 Gloucester Road, Bristol. Opening hours, how bookings and deposits work, and gift vouchers.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Reservations',
            heading: 'Book a table',
            body: 'We take bookings up to eight weeks ahead for parties of up to seven. For eight or more, see Private Dining.',
            buttons: [
              { text: 'Call Us', link: phone },
              { text: 'Private Dining', link: pageLink('private') },
            ],
            image: { art: 'sun', alt: 'Candlelit tables for two by the front window' },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Request a table',
            heading: 'When would you like to come?',
            body: 'We confirm every booking by email within a few hours. Bookings for six or seven need a card to hold them.',
            items: [
              { icon: 'phone', title: 'Phone', text: '01632 960 127' },
              { icon: 'mail', title: 'Email', text: 'tables@fennelandfire.co.uk' },
              { icon: 'map', title: 'Address', text: '188 Gloucester Road, Bristol BS7 8NU' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Date', meta: 'text', text: 'Friday 12 February' },
              { title: 'Time', meta: 'text', text: '7:30pm' },
              { title: 'Party size', meta: 'select', text: '2 guests' },
              { title: 'Phone', meta: 'text', text: '07700 900 123' },
              {
                title: 'Allergies, diets or an occasion',
                meta: 'textarea',
                text: 'One vegetarian, and it is our anniversary',
              },
            ],
            buttons: [{ text: 'Request My Table' }],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Opening hours',
            heading: 'When the grill is lit',
            body: 'Closed Monday and Tuesday. We close for the first two weeks of January to rest and clean the chimney.',
            items: [
              {
                icon: 'clock',
                title: 'Lunch',
                text: 'Thursday to Saturday 12pm to 2:30pm, Sunday 12:30pm to 5pm',
              },
              {
                icon: 'utensils',
                title: 'Dinner',
                text: 'Wednesday to Saturday 6pm to 10pm, last orders 9:15pm',
              },
              {
                icon: 'map',
                title: 'Getting here',
                text: 'The 70 and 73 buses stop outside. Montpelier station is a ten-minute walk.',
              },
            ],
            image: {
              art: 'arches',
              alt: 'The restaurant’s brick front on Gloucester Road at night',
            },
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Bookings',
            heading: 'Before you book',
            items: [
              {
                title: 'Do you take a deposit?',
                text: 'Not for tables of up to five. For six or seven we hold a card and charge £20 a head only if you cancel within 48 hours.',
              },
              {
                title: 'How long is the table ours?',
                text: 'Two hours for à la carte, two and a half for the Fire Menu. Later bookings can stay until we close.',
              },
              {
                title: 'Are children welcome?',
                text: 'Yes, at lunch and before 7pm at dinner. We have two high chairs and a children’s plate for £14.',
              },
              {
                title: 'Is there step-free access?',
                text: 'Yes, through the front door to the dining room and the accessible toilet. The Cellar is downstairs only.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Gift vouchers from £50, or a Fire Menu for two.',
            body: 'Posted in a wax-sealed envelope or emailed the same day.',
            buttons: [{ text: 'Order a Voucher', link: email }],
          },
        },
      ],
    },
  ],
};
