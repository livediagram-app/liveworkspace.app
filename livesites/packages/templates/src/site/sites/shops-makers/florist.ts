// A florist in Norwich (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'flowers@wildstems.co.uk' };
const weddings = { kind: 'email' as const, email: 'weddings@wildstems.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960547' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Magdalen%20Street%20Norwich',
};

export const FLORIST_SITE: SiteTemplate = {
  id: 'florist',
  name: 'Wild Stems',
  label: 'Florist',
  blurb:
    'A seasonal florist with bouquets and prices, wedding flowers, weekly subscriptions and an order form for local delivery.',
  category: 'Shops & Makers',
  keywords: [
    'florist',
    'flowers',
    'bouquets',
    'wedding flowers',
    'flower delivery',
    'subscription',
    'seasonal',
  ],
  theme: templateTheme({
    type: themeType('instrument-serif', 'plus-jakarta-sans', 400, 1.36, {
      headingTracking: -0.02,
      baseSize: 17,
    }),
    palette: {
      background: '#fdf0f0',
      surface: '#fff8f7',
      text: '#1f2e22',
      muted: '#4f5d51',
      accent: '#b23a62',
      'accent-ink': '#fff5f7',
    },
    dark: {
      background: '#172119',
      surface: '#1f2b21',
      text: '#fbeaea',
      muted: '#c9bcbc',
      accent: '#f08aa9',
      'accent-ink': '#172119',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Petal & Stem',
  description:
    'Wild Stems is a florist on Magdalen Street, Norwich: seasonal, mostly British-grown bouquets, wedding flowers, weekly subscriptions and same-day delivery across the city.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Wild Stems',
      buttons: [{ text: 'Send Flowers', link: pageLink('order') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Wild Stems',
      body: 'Flowers grown nearby, picked this week, arranged the way they fell in the bucket.',
      note: '© 2026 Wild Stems Floristry Ltd · Member of the British Florist Association',
      items: [
        { title: 'Shop', text: '41 Magdalen Street\nNorwich NR3 1LQ' },
        { title: 'Open', text: 'Monday to Saturday\n9am to 5:30pm' },
        { title: 'Order', text: 'flowers@wildstems.co.uk\n01632 960 547' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Seasonal bouquets from Wild Stems, a florist in Norwich, with same-day delivery across the city, wedding flowers and weekly flower subscriptions.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Florist, Magdalen Street, Norwich',
            heading: 'Flowers that look like they were picked this morning. They were.',
            body: 'Most of our stems come from three Norfolk growers, cut on Tuesday and Friday. Order by 1pm for delivery in Norwich the same day.',
            buttons: [
              { text: 'Send Flowers', link: pageLink('order') },
              { text: 'See This Week’s Flowers', link: pageLink('flowers') },
            ],
            image: {
              art: 'leaf',
              alt: 'A loose bouquet of pink ranunculus, sweet peas and eucalyptus wrapped in brown paper',
            },
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Our growers and friends',
            items: [
              { title: 'Flowers from the Farm' },
              { title: 'Wensum Valley Blooms' },
              { title: 'Briar Lane Nursery' },
              { title: 'British Florist Association' },
              { title: 'Norwich Lanes' },
            ],
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'This week',
            heading: 'Bouquets from £35',
            body: 'Made to order from whatever is best in the buckets. Every one comes in water, ready for a vase.',
            buttons: [{ text: 'Order a Bouquet', link: pageLink('order') }],
            items: [
              {
                title: 'The Hedgerow',
                meta: '£35',
                text: 'Garden roses, scabious, wild carrot and grasses.',
                image: { art: 'leaf', alt: 'A small hedgerow bouquet in creams and greens' },
              },
              {
                title: 'The Blush',
                meta: '£48',
                text: 'Pinks and peaches: ranunculus, sweet peas and spray roses.',
                image: { art: 'blob', alt: 'A pale pink bouquet tied with ribbon' },
              },
              {
                title: 'The Big Gesture',
                meta: '£75',
                text: 'Twice the size, double the dahlias, for when words will not do.',
                image: { art: 'sun', alt: 'A large bouquet of deep red and orange dahlias' },
              },
              {
                title: 'Jam Jar Posy',
                meta: '£22',
                text: 'A tiny bunch in a jar for a desk, a bedside or a thank you.',
                image: { art: 'rings', alt: 'A jam jar of cornflowers and sweet williams' },
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Why Wild Stems',
            heading: 'Grown nearby, never flown in for the sake of it',
            body: 'We buy British from March to November and say so when we cannot.',
            items: [
              {
                icon: 'flower',
                title: 'Seasonal, so it lasts',
                text: 'Flowers cut a day ago, not a week ago in another country, last up to ten days.',
              },
              {
                icon: 'leaf',
                title: 'No floral foam',
                text: 'We arrange in moss, chicken wire and water, so nothing goes to landfill.',
              },
              {
                icon: 'car',
                title: 'Delivered by bike',
                text: 'Inside the ring road our cargo bike does the rounds twice a day.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Kind words',
            heading: 'Sent with love',
            items: [
              {
                text: 'My mum rang me in tears, in the good way. The flowers lasted almost two weeks.',
                title: 'Priya Natarajan',
                meta: 'Ordered for Mother’s Day',
                image: { art: 'portrait' },
              },
              {
                text: 'Lottie understood our wedding colours better than we did. Every table looked like a garden.',
                title: 'Georgia and Sam Holt',
                meta: 'Married at Elsing Hall',
                image: { art: 'portrait' },
              },
              {
                text: 'The Friday subscription is the best thing in our office. People fight over the vase.',
                title: 'Tom Ashby',
                meta: 'Ashby Architects, Norwich',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Order by 1pm, delivered today.',
            body: 'Same-day delivery anywhere in Norwich, Monday to Saturday, from £6.',
            buttons: [
              { text: 'Send Flowers', link: pageLink('order') },
              { text: 'Call the Shop', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'flowers',
      title: 'Flowers',
      route: '/flowers',
      description:
        'Wild Stems bouquets, posies, vases and dried flowers with prices. Seasonal, mostly British-grown, made to order in Norwich and delivered the same day.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Flowers',
            heading: 'Choose a size, we choose the flowers.',
            body: 'We make every bouquet from what is freshest that day, in the colours you pick. Tell us who it is for and we will do the rest.',
            buttons: [
              { text: 'Order Now', link: pageLink('order') },
              { text: 'Ask Us First', link: email },
            ],
            image: {
              art: 'leaf',
              alt: 'Buckets of tulips, anemones and foliage along the shop floor',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Hand-tied bouquets',
            heading: 'Three sizes, any colour',
            body: 'Delivered in an aqua pack of water with a handwritten card.',
            items: [
              {
                title: 'Classic',
                meta: '£35',
                text: 'About fifteen stems.',
                points: ['Your choice of colours', 'Handwritten card', 'Lasts a week or more'],
                button: { text: 'Order Classic', link: pageLink('order') },
              },
              {
                title: 'Generous',
                meta: '£55',
                text: 'The one most people send.',
                points: [
                  'About thirty stems',
                  'Focal flowers of the week',
                  'Handwritten card',
                  'Flower food and care card',
                ],
                button: { text: 'Order Generous', link: pageLink('order') },
              },
              {
                title: 'Showstopper',
                meta: '£85',
                text: 'Big, wild and unforgettable.',
                points: ['Fifty stems or more', 'Premium blooms', 'Delivered by hand'],
                button: { text: 'Order Showstopper', link: pageLink('order') },
              },
            ],
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Also in the shop',
            heading: 'Vases, posies and dried flowers',
            items: [
              {
                image: {
                  art: 'blob',
                  alt: 'A stoneware vase with a tall arrangement of delphiniums',
                },
                title: 'Vase arrangement · from £65',
              },
              {
                image: { art: 'rings', alt: 'A jam jar posy of cornflowers' },
                title: 'Jam jar posy · £22',
              },
              {
                image: { art: 'stripes', alt: 'A dried bunch of lavender, bunny tails and wheat' },
                title: 'Dried bunch · £28',
              },
              {
                image: { art: 'arches', alt: 'A wreath of dried hydrangea and eucalyptus' },
                title: 'Dried wreath · £45',
              },
              {
                image: { art: 'leaf', alt: 'A potted olive tree wrapped in hessian' },
                title: 'Potted olive · £38',
              },
              {
                image: { art: 'sun', alt: 'A single stem sunflower in a bottle' },
                title: 'Single stem · £8',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'For sad days',
            heading: 'Sympathy and funeral flowers',
            body: 'Call us and we will help you choose. We work with every funeral director in Norwich.',
            note: 'We ask for two working days for funeral work. Ring us if it is sooner and we will always try.',
            items: [
              {
                title: 'Sympathy bouquet',
                meta: '£50',
                text: 'Soft whites and greens, delivered to the family.',
                button: { text: 'Order This', link: pageLink('order') },
              },
              {
                title: 'Casket spray',
                meta: 'from £180',
                text: 'Garden flowers in the colours they loved.',
                button: { text: 'Talk to Us', link: phone },
              },
              {
                title: 'Wreath',
                meta: 'from £85',
                text: 'Moss-based, no foam, laid with seasonal flowers.',
                button: { text: 'Talk to Us', link: phone },
              },
              {
                title: 'Letters and names',
                meta: 'from £60 a letter',
                text: 'Spelt in chrysanthemums or meadow flowers.',
                button: { text: 'Talk to Us', link: phone },
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you order',
            buttons: [{ text: 'Ask Us Anything', link: email }],
            items: [
              {
                title: 'Can I choose exact flowers?',
                text: 'You choose the colours and the mood. If you need a particular flower, ask first and we will say honestly if it is in season.',
              },
              {
                title: 'Are they safe for cats?',
                text: 'Tell us and we will leave out lilies and anything else harmful to pets.',
              },
              {
                title: 'How long will they last?',
                text: 'Seven to ten days with fresh water every other day and a snip of the stems.',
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
        'Wedding flowers by Wild Stems in Norwich and across Norfolk: bouquets, buttonholes, arches and tables. Packages, how it works and how to book a consultation.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Weddings',
            heading: 'Flowers for your day, gathered from the fields around it.',
            body: 'We take one wedding a weekend from April to October, so the person you meet is the person who arranges your flowers, and is there on the day.',
            buttons: [
              { text: 'Book a Consultation', link: weddings },
              { text: 'Call Lottie', link: phone },
            ],
            image: {
              art: 'arches',
              alt: 'A meadow-style flower arch in a barn at a Norfolk wedding',
            },
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'One wedding',
            heading: 'Georgia and Sam, Elsing Hall',
            items: [
              {
                image: {
                  art: 'leaf',
                  alt: 'A trailing bridal bouquet of garden roses and jasmine',
                },
                title: 'The bouquet',
                text: 'Garden roses, jasmine and Norfolk grasses.',
              },
              {
                image: { art: 'rings', alt: 'Buttonholes of single cornflowers laid in a row' },
                title: 'Buttonholes',
                text: 'One cornflower each, wired by hand.',
              },
              {
                image: { art: 'arches', alt: 'Flowers framing the old church door' },
                title: 'The church door',
                text: 'Moved to the barn after the ceremony.',
              },
              {
                image: { art: 'sun', alt: 'Long tables with bud vases in the evening sun' },
                title: 'The long tables',
                text: 'Ninety bud vases, every one different.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Packages',
            heading: 'Where most couples start',
            body: 'Every wedding is quoted after we meet; these are honest starting points.',
            note: 'Our minimum spend for a Saturday in June to September is £1,500.',
            items: [
              {
                title: 'The Couple',
                meta: '£650',
                text: 'For a small wedding or a register office.',
                points: [
                  'Bridal bouquet',
                  'Two buttonholes',
                  'Two corsages',
                  'Delivered on the morning',
                ],
                button: { text: 'Ask About This', link: weddings },
              },
              {
                title: 'The Gathering',
                meta: '£1,800',
                text: 'For about eighty guests.',
                points: [
                  'Bridal and three bridesmaid bouquets',
                  'Eight buttonholes',
                  'Ten table arrangements',
                  'Set up and clear down',
                ],
                button: { text: 'Ask About This', link: weddings },
              },
              {
                title: 'The Whole Day',
                meta: 'from £3,500',
                text: 'Ceremony to evening, nothing left bare.',
                points: [
                  'Everything in The Gathering',
                  'Arch or meadow aisle',
                  'Cake flowers and bar',
                ],
                button: { text: 'Ask About This', link: weddings },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'From first coffee to the last petal',
            body: 'Most couples book nine to twelve months ahead.',
            items: [
              {
                icon: 'coffee',
                title: 'Consultation',
                text: 'An hour at the shop, free, with your pictures and colours.',
              },
              {
                icon: 'pen',
                title: 'Proposal',
                text: 'A written plan and quote within a week. £250 holds your date.',
              },
              {
                icon: 'flower',
                title: 'Mock-up',
                text: 'A sample table centre a month before, for you to see and smell.',
              },
              {
                icon: 'heart',
                title: 'The day',
                text: 'We deliver, set up, move the arch, and clear away after.',
              },
            ],
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Book a consultation',
            heading: 'Tell us about your wedding',
            body: 'Lottie replies to every wedding enquiry herself, within two working days.',
            items: [
              { icon: 'mail', title: 'Email', text: 'weddings@wildstems.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 547' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Georgia and Sam' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Wedding date', meta: 'text', text: 'Saturday 12 June 2027' },
              { title: 'Venue', meta: 'text', text: 'Elsing Hall, Norfolk' },
              {
                title: 'Your ideas',
                meta: 'textarea',
                text: 'Colours, guest numbers, a link to your mood board',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
    {
      key: 'subscriptions',
      title: 'Subscriptions',
      route: '/subscriptions',
      description:
        'Weekly or fortnightly seasonal flower subscriptions from Wild Stems in Norwich, for homes and offices. Prices, delivery days and how to pause or cancel.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Subscriptions',
            heading: 'Fresh flowers every Friday, without remembering to order.',
            body: 'A seasonal bouquet delivered weekly or fortnightly, different every time. Pause it when you are away, stop it whenever you like.',
            buttons: [
              { text: 'Start a Subscription', link: email },
              { text: 'Send a One-Off', link: pageLink('order') },
            ],
            image: {
              art: 'stripes',
              alt: 'A kitchen table with a fresh Friday bouquet in a glass jug',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Plans',
            heading: 'For the home or the office',
            body: 'Delivery inside the Norwich ring road is included.',
            note: 'Outside the ring road, add £4 a delivery up to ten miles.',
            items: [
              {
                title: 'Fortnightly',
                meta: '£30 a delivery',
                text: 'A Classic bouquet every other Friday.',
                points: ['About fifteen stems', 'Pause anytime'],
                button: { text: 'Choose Fortnightly', link: email },
              },
              {
                title: 'Weekly',
                meta: '£28 a delivery',
                text: 'Our favourite: something new every Friday.',
                points: [
                  'About fifteen stems',
                  'First vase free',
                  'Skip a week by text',
                  'Cancel with a week’s notice',
                ],
                button: { text: 'Choose Weekly', link: email },
              },
              {
                title: 'Office',
                meta: 'from £60 a week',
                text: 'A reception arrangement, changed in place.',
                points: ['We bring and keep the vase', 'Monthly invoice'],
                button: { text: 'Ask About Offices', link: email },
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'What arrives',
            heading: 'A little of each season, all year round.',
            body: 'Tulips and narcissi in spring, sweet peas and roses in summer, dahlias in autumn, and in winter dried grasses, amaryllis and evergreens.\n\nEach bouquet comes with a card naming every flower and where it grew.',
            buttons: [{ text: 'Start a Subscription', link: email }],
            image: {
              art: 'leaf',
              alt: 'A bouquet card listing each flower beside a jug of dahlias',
            },
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Subscriptions',
            heading: 'Good to know',
            buttons: [{ text: 'Email the Shop', link: email }],
            items: [
              {
                title: 'Can I give one as a gift?',
                text: 'Yes: a gift of four, eight or twelve deliveries, paid up front, from £112.',
              },
              {
                title: 'What if nobody is in?',
                text: 'We leave flowers somewhere safe and shady, or with a neighbour, and text you a photo.',
              },
              {
                title: 'How do I pay?',
                text: 'Monthly by direct debit, after we send you a short form by email.',
              },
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
        'Order flowers from Wild Stems for same-day delivery in Norwich or collection from Magdalen Street. Delivery prices, cut-off times and the order form.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Order flowers',
            heading: 'Tell us who, when and what colours.',
            body: 'Fill in the form and we will call or email to take payment and confirm. Orders before 1pm go out the same day.',
            buttons: [
              { text: 'Call to Order', link: phone },
              { text: 'See the Flowers', link: pageLink('flowers') },
            ],
            image: { art: 'blob', alt: 'Lottie tying a bouquet at the shop counter' },
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Your order',
            heading: 'Order a bouquet',
            body: 'We confirm every order by email within an hour while the shop is open.',
            items: [
              { icon: 'mail', title: 'Email', text: 'flowers@wildstems.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 547' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Your email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Size', meta: 'select', text: 'Generous, £55' },
              { title: 'Delivery date', meta: 'text', text: 'Friday 14 May' },
              {
                title: 'Deliver to',
                meta: 'textarea',
                text: 'Their name, address and a phone number',
              },
              {
                title: 'Card message',
                meta: 'textarea',
                text: 'Happy birthday, love from all of us',
              },
            ],
            buttons: [{ text: 'Send My Order' }],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Delivery',
            heading: 'Delivery and collection',
            body: 'Monday to Saturday. We cannot deliver on Sundays or bank holidays.',
            items: [
              {
                title: 'Collect from the shop',
                meta: 'Free',
                text: 'Ready in two hours, or at the time you choose.',
              },
              {
                title: 'Inside the ring road',
                meta: '£6',
                text: 'By cargo bike, same day if ordered by 1pm.',
              },
              {
                title: 'Up to ten miles',
                meta: '£10',
                text: 'Wymondham, Wroxham, Poringland and between.',
              },
              { title: 'Anywhere in Norfolk', meta: '£15', text: 'Next day, by our van.' },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'The shop',
            heading: 'Come and choose in person',
            body: 'Just up from Anglia Square. Bring a jar and we will fill it for £10.',
            image: {
              art: 'arches',
              alt: 'The Wild Stems shop front with buckets of flowers on the pavement',
            },
            items: [
              { icon: 'map', title: 'Address', text: '41 Magdalen Street, Norwich NR3 1LQ' },
              { icon: 'clock', title: 'Open', text: 'Monday to Saturday 9am to 5:30pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 547' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Message', meta: 'textarea', text: 'A question about an order' },
            ],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
      ],
    },
  ],
};
