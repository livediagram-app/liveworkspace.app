// A neighbourhood bakery and cafe (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const email = { kind: 'email' as const, email: 'hello@harbourandhearth.co.uk' };

export const BAKERY_SITE: SiteTemplate = {
  id: 'bakery',
  name: 'Harbour & Hearth',
  label: 'Bakery or cafe',
  blurb:
    'A neighbourhood bakery and cafe with its menu, opening hours, a journal and orders for collection.',
  category: 'Food & Drink',
  keywords: [
    'bakery',
    'cafe',
    'coffee shop',
    'sourdough',
    'patisserie',
    'menu',
    'orders',
    'collection',
  ],
  theme: 'warm-craft',
  description:
    'Harbour & Hearth is a bakery and cafe on Harbour Street, Whitstable: sourdough from a wood-fired oven, buns, pastries and coffee, seven days a week.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Harbour & Hearth',
      buttons: [{ text: 'Order Ahead', link: pageLink('order') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Harbour & Hearth',
      body: 'Bread, buns and coffee at the harbour end of the high street since 2016.',
      note: '© 2026 Harbour & Hearth Bakery Ltd · Prices include VAT',
      items: [
        { title: 'Find Us', text: '22 Harbour Street\nWhitstable CT5 1AQ' },
        { title: 'Open', text: 'Tuesday to Sunday\n7am to 3pm' },
        { title: 'Say Hello', text: 'hello@harbourandhearth.co.uk\n01632 960 418' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Sourdough, buns and coffee baked every morning in a wood-fired oven on Harbour Street, Whitstable. Open Tuesday to Sunday from 7am.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Bakery and cafe, Harbour Street',
            heading: 'Bread at six, coffee by the sea at seven.',
            body: 'We bake sourdough, cardamom buns and pastries every morning in the wood-fired oven behind the shop, and we pour coffee until the last loaf has gone.',
            buttons: [
              { text: 'See the Menu', link: pageLink('menu') },
              { text: 'Plan Your Visit', link: pageLink('visit') },
            ],
            image: { art: 'plate', alt: 'A dark-crusted sourdough loaf cooling on the counter' },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'How we bake',
            heading: 'Slow bread, shaped by hand, eaten the same day.',
            body: 'Nothing here is made in a factory or frozen overnight. If it is on the counter, it came out of our oven that morning.',
            items: [
              {
                icon: 'wheat',
                title: 'Kent flour',
                text: 'Stoneground wheat and rye from a mill twelve miles inland, delivered every Monday.',
              },
              {
                icon: 'clock',
                title: 'Thirty-hour dough',
                text: 'Every loaf proves slowly overnight, which gives it its tang and keeps it fresh for days.',
              },
              {
                icon: 'leaf',
                title: 'Nothing wasted',
                text: 'Yesterday’s bread becomes today’s pudding, croutons or breadcrumbs for the chippy next door.',
              },
              {
                icon: 'heart',
                title: 'Made by six of us',
                text: 'Two bakers on the early shift, four at the counter, and one very patient sourdough starter.',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'On the counter',
            heading: 'What to come in for',
            body: 'The four things people queue for. Everything else is on the Menu page.',
            items: [
              {
                title: 'Country sourdough',
                meta: '£5.20',
                text: 'Thirty hours from flour to crust, out of the oven by seven.',
                points: ['Vegan'],
              },
              {
                title: 'Cardamom knot',
                meta: '£3.40',
                text: 'Swedish-style, knotted by hand and glazed with sugar syrup.',
                points: [],
              },
              {
                title: 'Almond croissant',
                meta: '£3.60',
                text: 'Yesterday’s croissant, filled with frangipane and baked again.',
                points: [],
              },
              {
                title: 'Flat white',
                meta: '£3.40',
                text: 'Our seasonal espresso, any milk at no extra charge.',
                points: [],
              },
            ],
            note: 'Prices include VAT, to eat in or take away.',
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'From the bakehouse',
            heading: 'This morning’s bake',
            items: [
              {
                image: { art: 'plate', alt: 'Country sourdough with a flour-dusted crust' },
                title: 'Country sourdough',
              },
              {
                image: { art: 'rings', alt: 'Cardamom buns knotted and glazed' },
                title: 'Cardamom knots',
              },
              {
                image: { art: 'sun', alt: 'Morning light across the cafe counter' },
                title: 'The counter at seven',
              },
              {
                image: { art: 'stack', alt: 'A tower of croissants on a cooling rack' },
                title: 'Butter croissants',
              },
              {
                image: { art: 'leaf', alt: 'Rosemary on a tray of focaccia' },
                title: 'Rosemary focaccia',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Regulars',
            heading: 'What the queue says',
            items: [
              {
                text: 'The best sourdough on this stretch of coast, and they still remember my order after a month away.',
                title: 'Bryony Tate',
                meta: 'Regular since 2017',
                image: { art: 'portrait' },
              },
              {
                text: 'We cycle over from Herne Bay every Saturday for the cardamom knots. Worth every hill.',
                title: 'Femi and Jo Adeyinka',
                meta: 'Saturday regulars',
                image: { art: 'portrait' },
              },
              {
                text: 'They baked our wedding loaves and somehow the bread was the thing everyone talked about.',
                title: 'Ciaran Moult',
                meta: 'Celebration order',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Opening hours',
            heading: 'Six mornings a week',
            body: 'Closed on Mondays so the bakers can sleep.',
            items: [
              { icon: 'clock', title: 'Tuesday to Saturday', text: '7am to 3pm' },
              { icon: 'clock', title: 'Sunday', text: '8am to 2pm' },
              { icon: 'map', title: 'Find us', text: '22 Harbour Street' },
              { icon: 'phone', title: 'Call', text: '01632 960 418' },
            ],
            fields: [],
            buttons: [{ text: 'Plan Your Visit', link: pageLink('visit') }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want a loaf kept back for Saturday?',
            body: 'Order by Thursday at noon and we will have it wrapped and waiting with your name on it.',
            buttons: [
              { text: 'Order for Collection', link: pageLink('order') },
              { text: 'See the Menu', link: pageLink('menu') },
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
        'Our daily menu: sourdough and rye loaves, buns, pastries, coffee and lunch, with prices. Vegan and lower-gluten choices marked.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Menu',
            heading: 'Baked this morning, gone by the afternoon.',
            body: 'The counter changes with the season and the flour, so treat this as a good guide rather than a promise. Prices include VAT, to eat in or take away.',
            buttons: [
              { text: 'Order Ahead', link: pageLink('order') },
              { text: 'Opening Hours', link: pageLink('visit') },
            ],
            image: {
              art: 'stripes',
              alt: 'Loaves lined up on the wooden shelves behind the counter',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Bread',
            heading: 'Loaves',
            body: 'Out of the oven by seven every day we are open. Sliced for free if you ask.',
            items: [
              {
                title: 'Country Sourdough',
                meta: '£5.20',
                text: 'Our everyday white and wholemeal loaf, with a deep crust and an open crumb.',
              },
              {
                title: 'Seeded Rye',
                meta: '£5.80',
                text: 'Dense, dark and full of sunflower, linseed and pumpkin seeds.',
              },
              {
                title: 'Spelt and Honey',
                meta: '£5.50',
                text: 'Softer and sweeter, with honey from hives on the Blean.',
              },
              {
                title: 'Harbour White',
                meta: '£4.20',
                text: 'A soft sandwich tin loaf, the one children ask for.',
              },
              {
                title: 'Rosemary Focaccia',
                meta: '£4.00',
                text: 'Olive oil, sea salt and rosemary from the yard. Fridays and Saturdays.',
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Coffee',
            heading: 'Roasted two streets away, poured by people who care.',
            body: 'Our beans come from a small roastery on Oxford Street, a seasonal espresso blend and a single origin on filter that changes every month.\n\nOat milk costs nothing extra. Bring your own cup and we take 30p off.',
            buttons: [],
            image: { art: 'rings', alt: 'A flat white with a leaf poured on top' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Counter',
            heading: 'Buns, pastries and coffee',
            body: 'Vegan choices are marked on the counter every day. Ask us about allergens; we will always tell you exactly what is in something.',
            items: [
              {
                title: 'Buns and Pastries',
                meta: 'from £2.80',
                text: 'Fresh from 7am.',
                points: [
                  'Cardamom knot £3.40',
                  'Butter croissant £2.80',
                  'Almond croissant £3.60',
                  'Seasonal fruit danish £3.80',
                ],
              },
              {
                title: 'Coffee and Tea',
                meta: 'from £2.60',
                text: 'Any milk, no extra charge.',
                points: [
                  'Espresso £2.60',
                  'Flat white £3.40',
                  'Filter, by the cup £3.00',
                  'Pot of loose-leaf tea £3.20',
                ],
              },
              {
                title: 'Lunch',
                meta: 'from £6.50',
                text: 'From 11:30 until it runs out.',
                points: [
                  'Soup of the day with bread £6.50',
                  'Cheese and pickle toastie £7.20',
                  'Focaccia with tomatoes £6.80',
                ],
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Good to know',
            heading: 'Questions at the counter',
            items: [
              {
                title: 'Do you make gluten-free bread?',
                text: 'Not yet. Our bakehouse is full of flour, so we cannot promise anything is safe for coeliacs. Our spelt loaf is lower in gluten but not free of it.',
              },
              {
                title: 'What is vegan?',
                text: 'Every loaf, the focaccia and at least two pastries a day. Look for the green card on the counter.',
              },
              {
                title: 'When does the bread sell out?',
                text: 'On Saturdays, often by eleven. Order ahead and we will keep yours back.',
              },
              {
                title: 'Can I buy flour or starter?',
                text: 'Yes. A jar of our starter is £3 and a bag of the same Kent flour we bake with is £4.50.',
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
        'Find Harbour & Hearth at 22 Harbour Street, Whitstable. Opening hours, seating, access, dogs and how to get here by train or bike.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Visit',
            heading: 'At the harbour end of the high street.',
            body: 'The door is propped open, with twenty-four seats inside, two benches out front facing the boats, and a counter you can see the ovens from.',
            buttons: [
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Harbour%20Street%20Whitstable',
                },
              },
              { text: 'See the Menu', link: pageLink('menu') },
            ],
            image: { art: 'waves', alt: 'The harbour wall a few steps from the shop' },
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Find us',
            heading: 'Hours and where we are',
            body: 'Closed on Mondays so the bakers can sleep. We open on bank holidays except Christmas Day and Boxing Day.',
            items: [
              { icon: 'map', title: 'Address', text: '22 Harbour Street, Whitstable CT5 1AQ' },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Tuesday to Saturday 7am to 3pm, Sunday 8am to 2pm',
              },
              { icon: 'phone', title: 'Phone', text: '01632 960 418' },
            ],
            image: { art: 'arches', alt: 'The shop front on Harbour Street, door open' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Your question', meta: 'textarea', text: 'Ask us anything about a visit' },
            ],
            buttons: [{ text: 'Email Us', link: email }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Before you come',
            heading: 'A few things worth knowing',
            body: 'If anything here makes a visit harder for you, give us a ring and we will sort it out.',
            items: [
              {
                icon: 'heart',
                title: 'Dogs welcome',
                text: 'Inside and out, with a water bowl by the door and a biscuit jar behind the counter.',
              },
              {
                icon: 'users',
                title: 'Step-free inside',
                text: 'A level entrance, a wide aisle and an accessible toilet at the back.',
              },
              {
                icon: 'compass',
                title: 'Ten minutes from the station',
                text: 'Walk down Harbour Street from Whitstable station, or lock your bike to the rails outside.',
              },
              {
                icon: 'coffee',
                title: 'Laptops after lunch',
                text: 'We keep the big table free for families until 1pm, then it is yours.',
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Inside',
            heading: 'The shop',
            items: [
              { image: { art: 'arches', alt: 'The bread oven’s brick arch' }, title: 'The oven' },
              {
                image: { art: 'sun', alt: 'Window seats in the morning sun' },
                title: 'Window seats',
              },
              { image: { art: 'grid', alt: 'Tiled floor by the counter' }, title: 'The counter' },
              {
                image: { art: 'waves', alt: 'The benches outside facing the harbour' },
                title: 'Out front',
              },
              { image: { art: 'leaf', alt: 'Herbs growing in the back yard' }, title: 'The yard' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Coming on a Saturday?',
            body: 'We sell out early at weekends. Order ahead and skip the queue.',
            buttons: [{ text: 'Order Ahead', link: pageLink('order') }],
          },
        },
      ],
    },
    {
      key: 'journal',
      title: 'Journal',
      route: '/journal',
      description:
        'Notes from the Harbour & Hearth bakehouse: new loaves, the flour we use, recipes to try at home and what is coming next season.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Journal',
            heading: 'Notes from the bakehouse',
            body: 'Recipes, flour, the people we buy from and the odd story from the early shift. A new note most months.',
            buttons: [
              { text: 'Get the Bake List', link: email },
              { text: 'Visit the Shop', link: pageLink('visit') },
            ],
            image: { art: 'peaks', alt: 'Flour sacks stacked in the store room' },
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Latest',
            heading: 'Recent notes',
            body: 'Written by Nell at the counter and Marcus in the bakehouse, usually after the lunch rush.',
            items: [
              {
                title: 'Why our rye takes three days',
                meta: 'November 2026 · Bread',
                text: 'A sour, a soak and a long cold prove, and why we will not hurry any of them.',
                image: { art: 'stack' },
              },
              {
                title: 'A morning at the mill',
                meta: 'October 2026 · Flour',
                text: 'We spent a day with the family who grow and grind our wheat, and came home covered in it.',
                image: { art: 'peaks' },
              },
              {
                title: 'Cardamom knots at home',
                meta: 'September 2026 · Recipe',
                text: 'Our most asked-for recipe, scaled down for one tray and an ordinary oven.',
                image: { art: 'rings' },
              },
              {
                title: 'Ten years of the starter',
                meta: 'August 2026 · Story',
                text: 'The jar that has baked every loaf we have ever sold, and the one time we nearly lost it.',
                image: { art: 'blob' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the bakehouse',
            heading: 'Marcus Fenn, head baker',
            body: 'Good bread is mostly waiting. The trick is to wait on purpose.',
            buttons: [],
            image: { art: 'portrait', alt: 'Marcus shaping loaves at the bench' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'The Saturday bake list, every Thursday',
            body: 'One short email a week with what is coming out of the oven, so you can order before it sells out.',
            buttons: [
              { text: 'Ask to Join', link: email },
              { text: 'Order Ahead', link: pageLink('order') },
            ],
          },
        },
      ],
    },
    {
      key: 'order',
      title: 'Order',
      route: '/order',
      description:
        'Order bread, buns and celebration bakes from Harbour & Hearth for collection in Whitstable. Order by noon for the next morning.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Order ahead',
            heading: 'Order by noon, collect the next morning.',
            body: 'Loaves, boxes of buns and celebration bakes, wrapped and waiting with your name on them. You pay when you collect.',
            buttons: [
              { text: 'Place an Order', link: email },
              { text: 'See the Menu', link: pageLink('menu') },
            ],
            image: { art: 'stack', alt: 'Paper-wrapped loaves labelled with names' },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'Three steps, no account',
            body: 'We keep it simple, because we would rather be baking.',
            items: [
              {
                icon: 'pen',
                title: 'Tell us what you want',
                text: 'Fill in the form below or email us with what you would like and which day.',
                image: { art: 'grid', alt: 'An order slip on the counter' },
              },
              {
                icon: 'check',
                title: 'We confirm by email',
                text: 'Within a few hours on any day we are open, with the total and a collection time.',
                image: { art: 'rings', alt: 'Buns lined up on a tray' },
              },
              {
                icon: 'clock',
                title: 'Collect from 8am',
                text: 'Skip the queue and ask at the end of the counter. Pay by card or cash.',
                image: { art: 'sun', alt: 'Morning sun on the shop front' },
              },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Boxes and bakes',
            heading: 'For the weekend, the office or a party',
            body: 'Everything is made to order. Give us 48 hours for boxes and a week for cakes.',
            items: [
              {
                title: 'Weekend Box',
                meta: '£18',
                text: 'Breakfast for four.',
                points: [
                  'A country sourdough',
                  'Four cardamom knots',
                  'Four butter croissants',
                  'A jar of our marmalade',
                ],
                button: { text: 'Order a Box', link: email },
              },
              {
                title: 'Office Box',
                meta: '£42',
                text: 'For a meeting of twelve.',
                points: [
                  'Twelve mixed pastries',
                  'Twelve mini buns',
                  'A focaccia, sliced',
                  'Paper napkins and no plastic',
                ],
                button: { text: 'Order for Work', link: email },
              },
              {
                title: 'Celebration Cake',
                meta: 'from £38',
                text: 'Serves twelve to twenty.',
                points: [
                  'Brown butter sponge or chocolate rye',
                  'Seasonal fruit and cream',
                  'A handwritten message',
                ],
                button: { text: 'Ask About Cakes', link: email },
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
                title: 'Do you deliver?',
                text: 'Within Whitstable on Saturday mornings for orders over £30, by bike. Further than that, we are sorry, collection only.',
              },
              {
                title: 'Can I change my order?',
                text: 'Up to noon the day before. After that the dough is already proving.',
              },
              {
                title: 'Do I pay in advance?',
                text: 'Only for cakes, which need a £10 deposit. Everything else you pay for when you collect.',
              },
              {
                title: 'Can you cater for allergies?',
                text: 'Tell us in your order and we will be honest about what we can and cannot do safely.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Place an order',
            heading: 'What can we bake for you?',
            body: 'We reply to every order by email to confirm it. Nothing is final until we do.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@harbourandhearth.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 418' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Collection day', meta: 'text', text: 'Saturday 9am' },
              {
                title: 'Your order',
                meta: 'textarea',
                text: 'Two country sourdough and a box of cardamom knots',
              },
            ],
            buttons: [{ text: 'Send My Order' }],
          },
        },
      ],
    },
  ],
};
