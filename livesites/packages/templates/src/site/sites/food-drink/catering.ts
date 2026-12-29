// Event and wedding caterers (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'events@longtablekitchen.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960452' };

export const CATERING_SITE: SiteTemplate = {
  id: 'catering',
  name: 'Long Table Kitchen',
  label: 'Caterer',
  blurb:
    'Event and wedding caterers with sample menus priced per head, wedding and corporate packages and an enquiry form.',
  category: 'Food & Drink',
  keywords: [
    'catering',
    'caterer',
    'wedding catering',
    'event catering',
    'corporate catering',
    'private chef',
    'canapés',
  ],
  theme: templateTheme({
    type: themeType('eb-garamond', 'manrope', 500, 1.36, { headingTracking: -0.01 }),
    // Linen and sage: a pressed tablecloth, sage leaves and dark herb green type.
    palette: {
      background: '#f3f1ea',
      surface: '#faf9f4',
      text: '#232a24',
      muted: '#555f57',
      accent: '#5b7154',
      'accent-ink': '#f8f7f1',
    },
    dark: {
      background: '#1a1f1b',
      surface: '#232a25',
      text: '#eeece3',
      muted: '#b9bfb5',
      accent: '#a9c09f',
      'accent-ink': '#1a1f1b',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Linen & Sage',
  description:
    'Long Table Kitchen cooks for weddings, celebrations and company events across the Cotswolds and Oxfordshire: seasonal sharing feasts, canapés and served dinners from £38 a head.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Long Table Kitchen',
      buttons: [{ text: 'Check Your Date', link: pageLink('enquire') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Long Table Kitchen',
      body: 'Seasonal food for long tables, cooked in a barn kitchen near Stow-on-the-Wold.',
      note: '© 2026 Long Table Kitchen Ltd · Registered in England 13048827 · Food hygiene rating 5',
      items: [
        { title: 'Kitchen', text: 'Unit 3, Hill Barn\nStow-on-the-Wold GL54 1JX' },
        { title: 'Talk to Us', text: 'events@longtablekitchen.co.uk\n01632 960 452' },
        { title: 'Office Hours', text: 'Monday to Friday\n9am to 5:30pm' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Long Table Kitchen, Cotswolds caterers: wedding breakfasts, sharing feasts, canapés and corporate food cooked from what local farms grow. Menus from £38 a head.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Wedding and event caterers, the Cotswolds',
            heading: 'Generous food for long tables and the people around them.',
            body: 'We cook seasonal sharing feasts, served dinners and canapés for weddings, parties and company days, in barns, marquees, gardens and village halls across the Cotswolds and Oxfordshire.',
            buttons: [
              { text: 'Check Your Date', link: pageLink('enquire') },
              { text: 'See Sample Menus', link: pageLink('menus') },
            ],
            image: {
              art: 'stack',
              alt: 'Platters of roast lamb, grains and herbs passed down a long wedding table',
            },
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Recommended caterer at',
            heading: 'Venues we cook at most',
            items: [
              { title: 'Hill Barn Estate' },
              { title: 'Windrush Meadows' },
              { title: 'The Old Tithe Barn' },
              { title: 'Coln Valley Farm' },
              { title: 'Evenlode House' },
            ],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'What we do',
            heading: 'Three kinds of day, one kitchen',
            body: 'Whatever the event, the same team cooks it and the same team serves it.',
            items: [
              {
                icon: 'heart',
                title: 'Weddings',
                text: 'Canapés on the lawn, a wedding breakfast to share, and bacon rolls at eleven when the dancing slows. About forty a year, never two on the same day.',
                image: {
                  art: 'arches',
                  alt: 'A barn laid for a wedding breakfast, candles down the tables',
                },
              },
              {
                icon: 'users',
                title: 'Celebrations',
                text: 'Big birthdays, anniversaries, christenings and wakes, for twenty to two hundred, at home or anywhere you like.',
                image: { art: 'sun', alt: 'A garden party with a long trestle table under a tree' },
              },
              {
                icon: 'briefcase',
                title: 'Company events',
                text: 'Working lunches, away days, summer parties and client dinners, with invoices your finance team will like.',
                image: { art: 'stripes', alt: 'Boxed lunches and salads laid out for a meeting' },
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Since 2017',
            heading: 'Nine seasons of feeding people',
            items: [
              { title: '380', text: 'Weddings cooked' },
              { title: '30', text: 'Miles to our furthest supplier' },
              { title: '24', text: 'Chefs and front of house on a busy Saturday' },
              { title: '4.9', text: 'Average review from couples' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Couples and clients',
            heading: 'After the day',
            items: [
              {
                text: 'The food was the thing everyone talked about. Our grandmothers went back for thirds of the lamb.',
                title: 'Esme and Callum Hart',
                meta: 'Wedding at Windrush Meadows',
                image: { art: 'portrait' },
              },
              {
                text: 'They fed 140 people in a field in the rain and nobody noticed anything but how good it was.',
                title: 'Jonty Ashworth',
                meta: '50th birthday, Chipping Norton',
                image: { art: 'portrait' },
              },
              {
                text: 'Our away day lunches are the only part of the agenda people never complain about.',
                title: 'Rachel Odum',
                meta: 'Operations director, Cirencester',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Have a date in mind?',
            body: 'Tell us the date, the place and how many, and we will send a sample menu and a quote within three working days.',
            buttons: [
              { text: 'Check Your Date', link: pageLink('enquire') },
              { text: 'Call the Office', link: phone },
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
        'Sample menus from Long Table Kitchen: sharing feasts, served dinners and canapé receptions, priced per head, with vegetarian, vegan and allergy-friendly cooking.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Sample menus',
            heading: 'A starting point, then we cook it for you.',
            body: 'These are examples from this year. Every menu is written for your day, your season and your guests, and changes as many times as you need.',
            buttons: [
              { text: 'Ask for a Menu', link: pageLink('enquire') },
              { text: 'Wedding Packages', link: pageLink('weddings') },
            ],
            image: {
              art: 'plate',
              alt: 'Roast squash, herbs and new potatoes on a wide serving plate',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Per head',
            heading: 'Three ways to feed a wedding',
            body: 'Prices are per guest, including VAT, chefs, waiting staff, crockery and linen.',
            items: [
              {
                title: 'Garden Party',
                meta: '£48',
                text: 'Relaxed, from big bowls and boards.',
                points: ['Three canapés', 'Grazing table', 'Two puddings'],
                button: { text: 'Ask About This Menu', link: pageLink('enquire') },
              },
              {
                title: 'The Long Table',
                meta: '£72',
                text: 'Our most chosen: three courses passed down the table to share.',
                points: [
                  'Four canapés on arrival',
                  'Sharing starters and bread',
                  'Two roasted mains, four sides',
                  'Pudding served to each guest',
                ],
                button: { text: 'Ask About This Menu', link: pageLink('enquire') },
              },
              {
                title: 'Served Dinner',
                meta: '£88',
                text: 'Three plated courses with a choice for each guest.',
                points: ['Five canapés', 'A cheese course to share'],
                button: { text: 'Ask About This Menu', link: pageLink('enquire') },
              },
            ],
            note: 'Minimum of 50 guests on a Saturday from May to September. Children under twelve are half price.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'The Long Table, summer 2026',
            heading: 'An example menu',
            body: 'Exactly as one couple served it in June. Every course can be made vegetarian, vegan or gluten-free.',
            items: [
              {
                title: 'Canapés',
                meta: 'On arrival',
                text: 'Crab on rye, pea and mint arancini, Cotswold rarebit, beetroot and goat’s curd tartlet.',
              },
              {
                title: 'To share',
                meta: 'Starter',
                text: 'Burrata, peaches and basil; charred broccoli with chilli; sourdough and cultured butter.',
              },
              {
                title: 'Mains',
                meta: 'From the fire',
                text: 'Slow-roast shoulder of Cotswold lamb, salsa verde; whole roast chicken, tarragon.',
                points: ['Vegetarian: whole roast cauliflower, romesco'],
              },
              {
                title: 'Pudding',
                meta: 'Served',
                text: 'Strawberries, elderflower posset and shortbread, or chocolate and olive oil cake.',
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Where it comes from',
            heading: 'We cook what the fields around us grow.',
            body: 'Lamb from a farm near Bourton, vegetables from a walled garden in Moreton, cheese from the Cotswolds and Oxfordshire, and flour milled a few miles down the Windrush. In March we will talk you out of strawberries, and you will thank us.',
            buttons: [{ text: 'Meet the Kitchen', link: pageLink('enquire') }],
            image: {
              art: 'peaks',
              alt: 'Sheep grazing on a Cotswold hillside above the kitchen barn',
            },
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Dietary needs',
            heading: 'Cooking for everyone',
            items: [
              {
                title: 'Can you cater for allergies?',
                text: 'Yes. We ask for every guest’s needs six weeks before, label every plate and brief every server. Our kitchen handles nuts, so we cannot promise a nut-free environment.',
              },
              {
                title: 'Is the vegetarian option an afterthought?',
                text: 'Never. Half our couples now choose a fully vegetarian menu, and we cook it with the same care.',
              },
              {
                title: 'Can we have a tasting?',
                text: 'Yes, for two at our kitchen once you have booked, included in the Long Table and Served Dinner. For two more guests it is £45 each.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'weddings',
      title: 'Weddings',
      route: '/weddings',
      description:
        'Wedding catering by Long Table Kitchen in the Cotswolds: how we plan with you, what is included, evening food, drinks and bar options, and what couples say.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Weddings',
            heading: 'A wedding breakfast your guests will talk about for years.',
            body: 'We cook about forty weddings a year and never two on the same day, so the person you plan with is the person in the kitchen on the day.',
            buttons: [
              { text: 'Check Your Date', link: pageLink('enquire') },
              { text: 'See Sample Menus', link: pageLink('menus') },
            ],
            image: {
              art: 'arches',
              alt: 'A candlelit barn with long tables dressed with linen and greenery',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Planning together',
            heading: 'From first email to the last dance',
            body: 'Most couples book twelve to eighteen months ahead.',
            items: [
              {
                icon: 'calendar',
                title: 'Hold your date',
                text: 'A quote within three days, and a 25% deposit to secure it.',
              },
              {
                icon: 'utensils',
                title: 'Taste the menu',
                text: 'Come to the kitchen for a tasting about six months before.',
              },
              {
                icon: 'pen',
                title: 'Final details',
                text: 'Numbers, diets and a timeline agreed six weeks before.',
              },
              {
                icon: 'heart',
                title: 'On the day',
                text: 'We arrive at ten and leave when the last plate is washed.',
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Extras',
            heading: 'Evening food and the bar',
            body: 'Add any of these to a wedding menu. Prices per guest including VAT.',
            items: [
              {
                title: 'Evening food',
                meta: '£12',
                text: 'Bacon or halloumi baps, wood-fired pizza or a cheese table at nine.',
              },
              {
                title: 'Drinks reception',
                meta: '£22',
                text: 'Two glasses of English sparkling or a cocktail, with soft drinks.',
              },
              {
                title: 'Full bar',
                meta: 'from £850',
                text: 'Our licensed bar with two bartenders for the evening, or cash bar on request.',
              },
              {
                title: 'Children’s menu',
                meta: '£18',
                text: 'Three courses for under-twelves, served first.',
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Recent weddings',
            heading: 'A few long tables from 2026',
            items: [
              {
                image: { art: 'plate', alt: 'Sharing platters of lamb and grains' },
                title: 'Lamb for 120',
                text: 'Windrush Meadows',
              },
              {
                image: { art: 'leaf', alt: 'A tablescape of herbs and candles' },
                title: 'Midsummer table',
                text: 'Coln Valley Farm',
              },
              {
                image: { art: 'rings', alt: 'Canapés on slate on the lawn' },
                title: 'Canapés on the lawn',
                text: 'Evenlode House',
              },
              {
                image: { art: 'sun', alt: 'A dessert table of cakes and fruit' },
                title: 'Pudding table',
                text: 'Hill Barn Estate',
              },
              {
                image: { art: 'waves', alt: 'A marquee open to the river at dusk' },
                title: 'Supper by the river',
                text: 'The Old Tithe Barn',
              },
              {
                image: { art: 'arches', alt: 'Lanterns hung along the beams of a barn' },
                title: 'Bacon rolls at eleven',
                text: 'Windrush Meadows',
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Couples',
            heading: 'In their words',
            items: [
              {
                text: 'From the tasting to the last bacon roll, Hattie made us feel like the only wedding they had all year. The food was the best part of the day, and our day was perfect.',
                title: 'Nia and Joe Pemberton',
                meta: 'August 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'They cooked a vegan feast for 90 that converted my rugby-playing brothers.',
                title: 'Sophie Grant',
                meta: 'June 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Calm, kind and endlessly organised when our venue changed six weeks out.',
                title: 'Imran and Tess Qureshi',
                meta: 'September 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Dates for summer 2027 are going.',
            body: 'We take one wedding a day. Ask about yours before someone else does.',
            buttons: [{ text: 'Check Your Date', link: pageLink('enquire') }],
          },
        },
      ],
    },
    {
      key: 'corporate',
      title: 'Corporate',
      route: '/corporate',
      description:
        'Corporate catering in the Cotswolds and Oxfordshire: working lunches, breakfasts, away days, summer parties and client dinners from Long Table Kitchen.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Corporate catering',
            heading: 'Lunch that makes people glad they came in.',
            body: 'Delivered boxes and platters for meetings, staffed buffets for away days, and dinners for clients you want to impress. Monday to Friday, with 48 hours’ notice.',
            buttons: [
              { text: 'Ask for a Quote', link: pageLink('enquire') },
              { text: 'Email the Office', link: email },
            ],
            image: { art: 'grid', alt: 'A table of salads, sandwiches and cakes for a meeting' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Per person',
            heading: 'Office food, priced simply',
            body: 'Minimum of ten. Delivery is free within fifteen miles of Stow on orders over £150.',
            items: [
              {
                title: 'Breakfast',
                meta: '£12',
                text: 'Pastries, granola pots, fruit and fresh juice.',
                points: ['Delivered by 8:30am', 'Vegan choices included'],
                button: { text: 'Order Breakfast', link: email },
              },
              {
                title: 'Working Lunch',
                meta: '£17',
                text: 'Our most ordered, delivered on platters.',
                points: [
                  'Sandwiches on our own bread',
                  'Two seasonal salads',
                  'Fruit and a cake',
                  'Everything labelled for allergens',
                ],
                button: { text: 'Order Lunch', link: email },
              },
              {
                title: 'Drinks Reception',
                meta: '£34',
                text: 'Staffed, with six canapés and a glass of something.',
                points: ['Waiting staff included', 'Glassware and linen'],
                button: { text: 'Ask About This', link: email },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Working with us',
            heading: 'Made easy for whoever is organising',
            body: 'We know you have other things to do.',
            items: [
              {
                icon: 'clock',
                title: 'On time',
                text: 'Delivered in a fifteen-minute slot, set out and ready.',
              },
              {
                icon: 'shield',
                title: 'Labelled',
                text: 'All fourteen allergens on every platter, and named diets.',
              },
              {
                icon: 'leaf',
                title: 'No plastic',
                text: 'Compostable boxes, real plates for staffed events.',
              },
              {
                icon: 'briefcase',
                title: 'Invoiced',
                text: 'Thirty-day accounts for regular clients, with POs on every invoice.',
              },
            ],
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: 'Clients',
            heading: 'We feed teams at',
            items: [
              { title: 'Cotswold Rural Trust' },
              { title: 'Evenlode Architects' },
              { title: 'Windrush Vets' },
              { title: 'Oxford Field Studies' },
              { title: 'Burford Wealth' },
              { title: 'Kingham Clinic' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Regular order, or a one-off?',
            body: 'Send us the date, headcount and any diets. We reply the same working day.',
            buttons: [
              { text: 'Ask for a Quote', link: pageLink('enquire') },
              { text: 'Call the Office', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'enquire',
      title: 'Enquire',
      route: '/enquire',
      description:
        'Enquire about catering from Long Table Kitchen: check your date, tell us about your wedding or event, and get a sample menu and quote within three working days.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Enquire',
            heading: 'Tell us about your day.',
            body: 'A few details are enough to start. We will check the date, send a sample menu and a quote within three working days, and then talk it all through on the phone.',
            buttons: [
              { text: 'Call the Office', link: phone },
              { text: 'See Sample Menus', link: pageLink('menus') },
            ],
            image: { art: 'leaf', alt: 'A handwritten menu card beside a sprig of rosemary' },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Check your date',
            heading: 'Your event',
            body: 'Nothing is booked until you have a quote and pay a deposit.',
            items: [
              { icon: 'mail', title: 'Email', text: 'events@longtablekitchen.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 452' },
              { icon: 'clock', title: 'Office', text: 'Monday to Friday, 9am to 5:30pm' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Alex Morgan and Sam Reid' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Type of event', meta: 'select', text: 'Wedding' },
              { title: 'Date', meta: 'text', text: 'Saturday 12 June 2027' },
              { title: 'Venue', meta: 'text', text: 'Coln Valley Farm' },
              { title: 'Guests', meta: 'text', text: '110 day, 140 evening' },
              {
                title: 'Tell us more',
                meta: 'textarea',
                text: 'The kind of food you love, rough budget per head, any diets',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'Who you’ll talk to',
            heading: 'The people planning your day',
            body: 'A small team, so you deal with the same people from first call to the last plate.',
            items: [
              {
                title: 'Hattie Sinclair',
                meta: 'Founder and head chef',
                text: 'Trained in London, came home to the Cotswolds and started cooking in a borrowed barn in 2017.',
                image: { art: 'portrait' },
              },
              {
                title: 'Felix Amadi',
                meta: 'Events manager',
                text: 'Plans every timeline and runs every wedding, clipboard in hand.',
                image: { art: 'portrait' },
              },
              {
                title: 'Rosie Turnbull',
                meta: 'Office and corporate orders',
                text: 'Answers the phone, the emails and every question about invoices.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Booking',
            heading: 'Before you enquire',
            items: [
              {
                title: 'How far do you travel?',
                text: 'Anywhere within about forty miles of Stow-on-the-Wold, which covers the Cotswolds, Oxford, Cheltenham and Stratford.',
              },
              {
                title: 'Do you need a kitchen at the venue?',
                text: 'No. We bring a field kitchen to barns and marquees, and just need water and a power supply.',
              },
              {
                title: 'How do payments work?',
                text: 'A 25% deposit to book, 50% three months before and the rest two weeks before, with final numbers.',
              },
              {
                title: 'What if we need to postpone?',
                text: 'We move your deposit to a new date within eighteen months at no charge.',
              },
            ],
          },
        },
      ],
    },
  ],
};
