// An independent bookshop in Hay-on-Wye (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'books@themarginhay.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960583' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Castle%20Street%20Hay-on-Wye',
};

export const BOOKSHOP_SITE: SiteTemplate = {
  id: 'bookshop',
  name: 'The Margin',
  label: 'Independent bookshop',
  blurb:
    'An independent bookshop with staff picks and prices, author events, a monthly book club and how to find the shop.',
  category: 'Shops & Makers',
  keywords: [
    'bookshop',
    'books',
    'bookseller',
    'independent',
    'book club',
    'author events',
    'second-hand',
  ],
  theme: templateTheme({
    type: themeType('libre-caslon-text', 'libre-caslon-text', 700, 1.333, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f7f3ea',
      surface: '#fffdf8',
      text: '#1c1a17',
      muted: '#514c44',
      accent: '#b3261e',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#171512',
      surface: '#211e1a',
      text: '#f2ede2',
      muted: '#bdb5a6',
      accent: '#e8635a',
      'accent-ink': '#171512',
    },
    shape: 'square',
    motion: 'none',
  }),
  look: 'Caslon Red',
  description:
    'The Margin is an independent bookshop on Castle Street, Hay-on-Wye: new and second-hand books chosen by people who read them, author evenings and a monthly book club.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'The Margin',
      buttons: [{ text: 'Order a Book', link: email }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'The Margin',
      body: 'New and second-hand books on Castle Street, Hay-on-Wye, since 2009.',
      note: '© 2026 The Margin Books Ltd · A member of the Booksellers Association',
      items: [
        { title: 'Shop', text: '18 Castle Street\nHay-on-Wye HR3 5DF' },
        { title: 'Open', text: 'Every day\n9:30am to 5:30pm' },
        { title: 'Ask', text: 'books@themarginhay.co.uk\n01632 960 583' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'The Margin, an independent bookshop in Hay-on-Wye: new and second-hand books, staff picks, author events and a book club. Open every day on Castle Street.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Independent bookshop, Hay-on-Wye',
            heading: 'Three floors of books, and someone who has read yours.',
            body: 'New books on the ground floor, second-hand and antiquarian above, and a reading chair by the window that is nearly always taken. Open every day.',
            buttons: [
              { text: 'This Month’s Picks', link: pageLink('books') },
              { text: 'Find the Shop', link: pageLink('visit') },
            ],
            image: {
              art: 'stripes',
              alt: 'Cloth spines leaning along a floor-to-ceiling shelf under the attic roof',
            },
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'From the counter',
            heading: 'We stock what we would press into a friend’s hands.',
            body: 'Not everything, on purpose. Esther, Rhodri and Mai read most of what is on the tables, and anything else in print we will order in by tomorrow.',
            buttons: [{ text: 'Ask Us to Order', link: email }],
            image: {
              art: 'grid',
              alt: 'The shelves by the window, a handwritten card on every book',
            },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Staff picks',
            heading: 'What we are pressing on people',
            body: 'One book each, this month. Hand-written cards on the table by the door.',
            buttons: [{ text: 'All the Picks', link: pageLink('books') }],
            items: [
              {
                title: 'The Long Coast Path',
                meta: 'Esther · £18.99 hardback',
                text: 'A walker’s memoir of the Welsh coast that made the whole shop want to leave for a fortnight.',
                image: { art: 'waves', alt: 'A hardback with a sea-blue cover on the picks table' },
              },
              {
                title: 'A Lantern for the Orchard',
                meta: 'Rhodri · £9.99 paperback',
                text: 'A quiet, devastating first novel set on a Herefordshire cider farm.',
                image: { art: 'leaf', alt: 'A paperback with an apple tree on its cover' },
              },
              {
                title: 'Small Engines',
                meta: 'Mai · £10.99 paperback',
                text: 'Short stories about machines and the people who mend them. Funnier than it sounds.',
                image: {
                  art: 'rings',
                  alt: 'A short-story collection with a cog on its cover',
                },
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'The shop',
            heading: 'Castle Street since 2009',
            items: [
              { title: '40,000', text: 'Books on three floors' },
              { title: '1 day', text: 'To order almost any book in print' },
              { title: '62', text: 'Author evenings last year' },
              { title: '7', text: 'Days a week, all year' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Readers',
            heading: 'Why people make the trip',
            items: [
              {
                text: 'I asked for something like the last book I loved and walked out with three I had never heard of. All three were right.',
                title: 'Gwen Arthur',
                meta: 'Brecon, a regular',
                image: { art: 'portrait' },
              },
              {
                text: 'They found a 1950s Ordnance Survey map of my grandfather’s farm in a box upstairs.',
                title: 'Owain Prys',
                meta: 'Map collector',
                image: { art: 'portrait' },
              },
              {
                text: 'Saturday storytime is the one thing my two will put their shoes on for without being asked.',
                title: 'Becky Holt',
                meta: 'Storytime parent',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Next event: Thursday 21 January, 7pm.',
            body: 'Hywel Morgan reads from his new history of the drovers’ roads. Tickets £5, redeemable against the book.',
            buttons: [
              { text: 'See All Events', link: pageLink('events') },
              { text: 'Reserve a Seat', link: email },
            ],
          },
        },
      ],
    },
    {
      key: 'books',
      title: 'Books',
      route: '/books',
      description:
        'Books at The Margin: staff picks with prices, new releases, second-hand and antiquarian finds, and how to order any book for collection or post.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Books',
            heading: 'Chosen by people who read them.',
            body: 'We have no website shop, on purpose. Email or ring us and we will put a copy aside, order one in, or post it to you the same day.',
            buttons: [
              { text: 'Order by Email', link: email },
              { text: 'Ring the Shop', link: phone },
            ],
            image: {
              art: 'stack',
              alt: 'The new books table, piled with hardbacks and handwritten cards',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'New this month',
            heading: 'On the front table',
            body: 'Signed copies while they last. Prices are the publishers’ own; we never charge more.',
            note: 'Any book in print ordered by 3pm arrives by noon the next working day.',
            items: [
              {
                title: 'The Drovers’ Roads, Hywel Morgan',
                meta: '£25.00',
                text: 'History. How cattle walked from Wales to Smithfield, and what they left behind.',
                points: ['Signed', 'Hardback'],
                button: { text: 'Reserve a Copy', link: email },
              },
              {
                title: 'A Lantern for the Orchard, Ffion Rees',
                meta: '£9.99',
                text: 'Fiction. Rhodri’s pick and our best seller since September.',
                points: ['Paperback'],
                button: { text: 'Reserve a Copy', link: email },
              },
              {
                title: 'Field Notes from the Black Mountains',
                meta: '£16.99',
                text: 'Nature. A year of walks above Hay, with drawings.',
                points: ['Local author', 'Hardback'],
                button: { text: 'Reserve a Copy', link: email },
              },
              {
                title: 'The Moth Who Ate the Library',
                meta: '£7.99',
                text: 'Children, 5 to 8. Our bedtime favourite this winter.',
                points: ['Paperback', 'Signed'],
                button: { text: 'Reserve a Copy', link: email },
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Upstairs',
            heading: 'Second-hand and antiquarian finds',
            items: [
              {
                image: { art: 'stripes', alt: 'A row of cloth-bound Victorian travel books' },
                title: 'Murray’s Handbook for South Wales, 1877 · £85',
              },
              {
                image: { art: 'arches', alt: 'A first edition with a faded green dust jacket' },
                title: 'Under Milk Wood, first edition, 1954 · £320',
              },
              {
                image: { art: 'peaks', alt: 'A folding map of the Brecon Beacons on linen' },
                title: 'Ordnance Survey map on linen, 1921 · £40',
              },
              {
                image: { art: 'leaf', alt: 'A botanical book open at a hand-coloured plate' },
                title: 'British Wild Flowers, hand-coloured, 1890 · £140',
              },
              {
                image: {
                  art: 'waves',
                  alt: 'A Penguin paperback of sea stories with an orange spine',
                },
                title: 'The Cruel Sea, Penguin, 1956 · £12',
              },
              {
                image: { art: 'rings', alt: 'A boxed set of Welsh poetry pamphlets' },
                title: 'Gregynog Press poems, 1930s, boxed set · £260',
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'How to buy',
            heading: 'Without a basket, but quickly',
            body: 'Most orders take one email and arrive the next day.',
            items: [
              {
                icon: 'mail',
                title: 'Email or ring',
                text: 'Tell us the title, or just what you liked last. We reply within the hour while the shop is open.',
              },
              {
                icon: 'book',
                title: 'We set it aside',
                text: 'Books in stock wait behind the counter for a week with your name in them.',
              },
              {
                icon: 'bag',
                title: 'Collect or post',
                text: 'UK postage is £3.50 a book, free over £40, wrapped in brown paper.',
              },
              {
                icon: 'heart',
                title: 'Gift wrapping',
                text: 'Free, with a handwritten note from you or a recommendation from us.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Selling books? We buy good collections.',
            body: 'Email a few photos of the shelves and we will tell you if we can make an offer.',
            buttons: [{ text: 'Email Rhodri', link: email }],
          },
        },
      ],
    },
    {
      key: 'events',
      title: 'Events',
      route: '/events',
      description:
        'Author talks, readings and children’s storytimes at The Margin bookshop in Hay-on-Wye. Dates, ticket prices and how to reserve a seat.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Events',
            heading: 'Readings among the shelves.',
            body: 'Forty chairs in the back room, a glass of wine and an author who has come a long way to meet you. Tickets are £5 and come off the book.',
            buttons: [
              { text: 'Reserve a Seat', link: email },
              { text: 'Join the Book Club', link: pageLink('club') },
            ],
            image: {
              art: 'arches',
              alt: 'Rows of chairs facing a reading lamp in the back room of the shop',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Coming up',
            heading: 'Winter and spring 2027',
            body: 'Doors open at 6:30pm unless we say otherwise.',
            items: [
              {
                title: 'Hywel Morgan: The Drovers’ Roads',
                meta: '£5',
                text: 'Thursday 21 January, 7pm. A talk with old maps and older songs.',
                button: { text: 'Reserve', link: email },
              },
              {
                title: 'Saturday storytime',
                meta: 'Free',
                text: 'Every Saturday, 10:30am. Picture books for under-sevens, on the rug.',
                button: { text: 'Just Come', link: pageLink('visit') },
              },
              {
                title: 'Ffion Rees in conversation',
                meta: '£5',
                text: 'Thursday 18 February, 7pm. Our book of the year, and the orchard behind it.',
                button: { text: 'Reserve', link: email },
              },
              {
                title: 'Poetry open mic',
                meta: '£3',
                text: 'Friday 5 March, 7:30pm. Five minutes each, sign up on the night.',
                button: { text: 'Reserve', link: email },
              },
            ],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Recent guests',
            heading: 'Who has read here lately',
            body: 'Thank you to every author who has made the trip up Castle Street.',
            items: [
              { title: 'Anwen Price', meta: 'Novelist', image: { art: 'portrait' } },
              { title: 'Dr Kofi Mensah', meta: 'Historian', image: { art: 'portrait' } },
              { title: 'Lily Chambers', meta: 'Children’s author', image: { art: 'portrait' } },
              { title: 'Gethin Lloyd', meta: 'Poet', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Events',
            heading: 'Good to know',
            items: [
              {
                title: 'Is the back room accessible?',
                text: 'Yes, it is on the ground floor, with a ramp at the side door. Tell us and we will keep a seat at the front.',
              },
              {
                title: 'What does the ticket get me?',
                text: 'A seat, a glass of wine or juice, and £5 off the book on the night.',
              },
              {
                title: 'Do you host festival events?',
                text: 'During the Hay festival week we run our own fringe readings. The programme goes up in April.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'club',
      title: 'Book Club',
      route: '/book-club',
      description:
        'The Margin Book Club meets on the last Tuesday of each month in Hay-on-Wye. This season’s books, how to join, the price and what a meeting is like.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Book club',
            heading: 'One book a month, and plenty of disagreement.',
            body: 'We meet on the last Tuesday of the month at 7pm in the back room. Members get the book at 15% off and a slice of Mai’s bara brith.',
            buttons: [
              { text: 'Join the Club', link: email },
              { text: 'Author Events', link: pageLink('events') },
            ],
            image: { art: 'rings', alt: 'Cups of tea and marked-up paperbacks round a long table' },
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'This season',
            heading: 'The next four books',
            items: [
              {
                image: { art: 'leaf', alt: 'The cover of A Lantern for the Orchard' },
                title: 'January: A Lantern for the Orchard',
                text: 'Ffion Rees. Tuesday 26 January.',
              },
              {
                image: { art: 'waves', alt: 'The cover of a translated Norwegian novel' },
                title: 'February: The Ice Year',
                text: 'Translated from the Norwegian. Tuesday 23 February.',
              },
              {
                image: { art: 'peaks', alt: 'The cover of a Black Mountains nature book' },
                title: 'March: Field Notes',
                text: 'Followed by a walk on Hay Bluff. Tuesday 30 March.',
              },
              {
                image: { art: 'sun', alt: 'The cover of a classic in a new edition' },
                title: 'April: Cold Comfort Farm',
                text: 'Our spring classic. Tuesday 27 April.',
              },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Membership',
            heading: 'Come once, or every month',
            body: 'You do not have to finish the book. Truly.',
            items: [
              {
                title: 'Drop in',
                meta: '£4',
                text: 'Any single meeting.',
                points: ['Tea and cake', 'No need to book'],
                button: { text: 'Tell Us You Are Coming', link: email },
              },
              {
                title: 'Member',
                meta: '£30 a year',
                text: 'For regulars.',
                points: [
                  'Every meeting',
                  '15% off every club book',
                  'The club newsletter',
                  'Vote on next season',
                ],
                button: { text: 'Become a Member', link: email },
              },
              {
                title: 'Gift',
                meta: '£30',
                text: 'A year of the club for someone else.',
                points: ['A card and the next book', 'Wrapped'],
                button: { text: 'Order a Gift', link: email },
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Members',
            heading: 'What it is like',
            items: [
              {
                text: 'I moved to Hay knowing no one. Two years on, half my friends are from the club.',
                title: 'Carys Bevan',
                meta: 'Member since 2024',
                image: { art: 'portrait' },
              },
              {
                text: 'I have read books I would never have picked up, and argued about them happily.',
                title: 'Martin Ojo',
                meta: 'Member since 2021',
                image: { art: 'portrait' },
              },
              {
                text: 'The best Tuesday of the month, and the bara brith is not a small part of it.',
                title: 'Jenny Hale',
                meta: 'Member since 2019',
                image: { art: 'portrait' },
              },
            ],
          },
        },
      ],
    },
    {
      key: 'visit',
      title: 'Visit',
      route: '/visit',
      description:
        'Visit The Margin at 18 Castle Street, Hay-on-Wye: opening hours, how to get here, parking, access, dogs and what is on each floor of the shop.',
      sections: [
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Visit',
            heading: 'The red door on Castle Street',
            body: 'Opposite the clock tower, two minutes’ walk from the main car park on Oxford Road.',
            image: {
              art: 'arches',
              alt: 'The bookshop’s red front door with a cart of £1 books outside',
            },
            items: [
              { icon: 'map', title: 'Address', text: '18 Castle Street, Hay-on-Wye HR3 5DF' },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Every day 9:30am to 5:30pm, Sundays 10am to 4pm',
              },
              { icon: 'phone', title: 'Phone', text: '01632 960 583' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Looking for', meta: 'textarea', text: 'A title, an author, or a feeling' },
            ],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Inside',
            heading: 'Three floors and a cellar',
            body: 'Floor plans by the till if you get lost. People do.',
            items: [
              {
                icon: 'book',
                title: 'Ground floor',
                text: 'New fiction, non-fiction, local books and the picks table.',
              },
              {
                icon: 'heart',
                title: 'The children’s room',
                text: 'Through the arch at the back, with a rug and a box of toys.',
              },
              {
                icon: 'layers',
                title: 'First floor',
                text: 'Second-hand history, travel, nature and poetry.',
              },
              {
                icon: 'star',
                title: 'The attic',
                text: 'Antiquarian and rare books. Ask and we will unlock the cases.',
              },
              {
                icon: 'paw',
                title: 'Dogs welcome',
                text: 'Our shop dog Bramble will want to say hello.',
              },
              {
                icon: 'users',
                title: 'Access',
                text: 'Step-free on the ground floor; the upper floors are up narrow stairs.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Before you come',
            heading: 'Visitors ask',
            items: [
              {
                title: 'Where do I park?',
                text: 'The Oxford Road car park, £4.50 for the day. Castle Street itself is one-way and has no parking.',
              },
              {
                title: 'Can you hold a book till I arrive?',
                text: 'Of course. Email or ring and it will be behind the counter.',
              },
              {
                title: 'Are you open in festival week?',
                text: 'Yes, longer: 9am to 8pm every day, and very busy.',
              },
              {
                title: 'Do you have toilets?',
                text: 'We do not, sorry. The public toilets are by the car park.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Can’t come in? We post every day.',
            body: 'Email us a title, or a person to buy for, and we will choose and send.',
            buttons: [
              { text: 'Order by Email', link: email },
              { text: 'Ring the Shop', link: phone },
            ],
          },
        },
      ],
    },
  ],
};
