// An independent estate and letting agent (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@ashbyandwren.co.uk' };
const lettings = { kind: 'email' as const, email: 'lettings@ashbyandwren.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960963' };

export const ESTATE_AGENT_SITE: SiteTemplate = {
  id: 'estate-agent',
  name: 'Ashby & Wren',
  label: 'Estate or letting agent',
  blurb:
    'An independent estate and letting agent with homes for sale and to let, selling and landlord fees, and a free valuation form.',
  category: 'Property & Travel',
  keywords: [
    'estate agent',
    'letting agent',
    'property',
    'homes for sale',
    'valuation',
    'lettings',
    'landlord',
  ],
  theme: templateTheme({
    type: themeType('space-grotesk', 'ibm-plex-sans', 700, 1.33, { headingTracking: -0.03 }),
    palette: {
      background: '#f7f8fa',
      surface: '#ffffff',
      text: '#0e1a33',
      muted: '#4a5670',
      accent: '#13285a',
      'accent-ink': '#ffffff',
    },
    // Oxford at night: midnight navy, the accent a clear cornflower.
    dark: {
      background: '#0a1124',
      surface: '#121a31',
      text: '#edf0f7',
      muted: '#aab3c8',
      accent: '#8fb0ff',
      'accent-ink': '#0a1124',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Oxford Navy',
  description:
    'Ashby & Wren is an independent estate and letting agent in Summertown, Oxford, selling and letting homes across north Oxford, Jericho and the villages.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Ashby & Wren',
      buttons: [
        { text: 'Free Valuation', link: pageLink('valuation') },
        { text: '01632 960 963', link: phone },
      ],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Ashby & Wren',
      body: 'Independent estate and letting agents in Summertown since 2009.',
      note: '© 2026 Ashby & Wren Ltd · Propertymark NAEA and ARLA member · The Property Ombudsman · Client Money Protection with Propertymark',
      items: [
        { title: 'Office', text: '214 Banbury Road, Summertown\nOxford OX2 7BY' },
        { title: 'Open', text: 'Mon to Fri 8:30am to 6pm\nSaturday 9am to 4pm' },
        { title: 'Contact', text: 'hello@ashbyandwren.co.uk\n01632 960 963' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Ashby & Wren, independent estate agents in Summertown, Oxford: homes for sale and to rent in north Oxford, Jericho and nearby villages. Free valuations.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Independent estate agents, Summertown, Oxford',
            heading: 'Oxford homes, sold and let by people who live here.',
            body: 'We are a team of nine, selling and letting houses and flats across north Oxford, Jericho, Headington and the villages. One negotiator from valuation to keys.',
            buttons: [
              { text: 'Book a Free Valuation', link: pageLink('valuation') },
              { text: 'Homes for Sale', link: pageLink('buy') },
            ],
            image: {
              art: 'arches',
              alt: 'A Victorian red-brick villa in north Oxford with a For Sale board by the gate',
            },
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Our record',
            heading: 'Selling Oxford homes since 2009',
            body: 'Figures from our sales in the twelve months to November 2026.',
            items: [
              { title: '98.6%', text: 'Of asking price achieved, on average' },
              { title: '31 days', text: 'Average time to agree a sale' },
              { title: '214', text: 'Homes sold and let this year' },
              { title: '4.9', text: 'Average review from 380 clients' },
            ],
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Just listed',
            heading: 'New to the market',
            body: 'A few of the homes we have listed this month. See them all on Buy.',
            items: [
              {
                title: 'Lonsdale Road, Summertown',
                meta: '£1,250,000 · 4 bed semi-detached',
                text: 'A bay-fronted Edwardian family house with a 90ft west-facing garden, a short walk from the Summertown shops.',
                image: { art: 'peaks', alt: 'The gables of an Edwardian semi-detached house' },
                link: pageLink('buy'),
              },
              {
                title: 'Walton Street, Jericho',
                meta: '£685,000 · 2 bed terrace',
                text: 'A pretty Victorian cottage with a courtyard garden, two minutes from the canal.',
                image: { art: 'grid', alt: 'A painted terraced cottage in Jericho' },
                link: pageLink('buy'),
              },
              {
                title: 'Islip Road, Headington',
                meta: '£525,000 · 3 bed semi',
                text: 'A 1930s semi with a loft room, off-road parking and room to extend (STPP).',
                image: { art: 'stack', alt: 'A 1930s semi-detached house with a driveway' },
                link: pageLink('buy'),
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Why Ashby & Wren',
            heading: 'How we are different',
            body: 'Independent, local and accountable, with no call centre in between.',
            items: [
              {
                icon: 'users',
                title: 'One person, start to finish',
                text: 'The negotiator who values your home shows it, sells it and chases the solicitors.',
              },
              {
                icon: 'image',
                title: 'Photography that sells',
                text: 'Professional photos, floor plans and a video tour on every home, included in our fee.',
              },
              {
                icon: 'chart',
                title: 'Honest valuations',
                text: 'We price to sell, with the evidence on paper. Never a high figure just to win the instruction.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Reviews',
            heading: 'What our clients say',
            items: [
              {
                text: 'Sold in nine days for over the asking price. Claire kept us informed at every stage and calmed us down when the chain wobbled.',
                title: 'Rebecca and Tom Hale',
                meta: 'Sold, Summertown',
                image: { art: 'portrait' },
              },
              {
                text: 'Found us a tenant in a week and have managed our flat brilliantly for four years. Never a single problem left hanging.',
                title: 'Dr Ahmed Siddiqui',
                meta: 'Landlord, Jericho',
                image: { art: 'portrait' },
              },
              {
                text: 'As first-time buyers we had a hundred questions. Every one was answered, usually the same day.',
                title: 'Lily Chen',
                meta: 'Bought, Headington',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'What is your home worth?',
            body: 'A free, no-obligation valuation by a local expert, usually within 48 hours.',
            buttons: [
              { text: 'Book a Valuation', link: pageLink('valuation') },
              { text: 'Call the Office', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'buy',
      title: 'Buy',
      route: '/buy',
      description:
        'Homes for sale in Oxford with Ashby & Wren: houses and flats in Summertown, Jericho, Headington and the villages, with prices and viewings.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Homes for sale',
            heading: 'Find your next Oxford home.',
            body: 'Register with us and hear about new homes before they reach the portals, often a day or two ahead.',
            buttons: [
              { text: 'Register as a Buyer', link: email },
              { text: 'Book a Viewing', link: phone },
            ],
            image: { art: 'grid', alt: 'A row of Victorian terraces in Jericho' },
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'For sale',
            heading: 'Available now',
            body: 'Prices are guide prices. Call to arrange a viewing, including evenings and Saturdays.',
            items: [
              {
                title: 'Lonsdale Road, Summertown',
                meta: '£1,250,000 · 4 bed · 2 bath',
                text: 'Edwardian semi-detached house with a 90ft garden. Freehold, EPC D.',
                image: { art: 'arches', alt: 'An Edwardian semi with a bay window and tiled path' },
              },
              {
                title: 'Walton Street, Jericho',
                meta: '£685,000 · 2 bed · 1 bath',
                text: 'Victorian terrace with a courtyard. Freehold, EPC D.',
                image: { art: 'grid', alt: 'A painted Victorian cottage on Walton Street' },
              },
              {
                title: 'Islip Road, Headington',
                meta: '£525,000 · 3 bed · 1 bath',
                text: '1930s semi with loft room and parking. Freehold, EPC C.',
                image: { art: 'stack', alt: 'A 1930s house with a driveway' },
              },
              {
                title: 'Woodstock Road, North Oxford',
                meta: '£450,000 · 2 bed flat',
                text: 'Second-floor apartment in a converted villa, with a lift. Share of freehold, EPC C.',
                image: { art: 'stripes', alt: 'A tall Victorian villa converted into flats' },
              },
              {
                title: 'High Street, Old Marston',
                meta: '£875,000 · 4 bed detached',
                text: 'Stone cottage with an orchard garden. Freehold, EPC E.',
                image: { art: 'leaf', alt: 'A stone cottage with a garden of apple trees' },
              },
              {
                title: 'Cranham Street, Jericho',
                meta: '£395,000 · 1 bed flat',
                text: 'Light, modern flat with a balcony, ideal for a first buyer. Leasehold, EPC B.',
                image: { art: 'sun', alt: 'A bright modern flat with a small balcony' },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Buying with us',
            heading: 'From viewing to keys',
            body: 'We look after buyers too. It is how a sale gets over the line.',
            items: [
              { title: 'Register', text: 'Tell us what you are looking for and your budget.' },
              { title: 'View', text: 'Accompanied viewings, evenings and Saturdays included.' },
              { title: 'Offer', text: 'We put your offer forward in writing the same day.' },
              { title: 'Progress', text: 'Weekly updates until exchange and completion.' },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Buyers’ questions',
            heading: 'Before you offer',
            items: [
              {
                title: 'What do you need from me to make an offer?',
                text: 'Proof of funds or a mortgage agreement in principle, your solicitor’s details and ID for our anti-money laundering checks.',
              },
              {
                title: 'Can you recommend a mortgage adviser?',
                text: 'Yes, an independent adviser we work with. We may receive a referral fee, which we will always tell you about.',
              },
              { title: 'Do you charge buyers?', text: 'Never. Our fee is paid by the seller.' },
              {
                title: 'Is the price negotiable?',
                text: 'Sometimes. We will pass on any sensible offer, and tell you honestly how much interest there is.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'sell',
      title: 'Sell',
      route: '/sell',
      description:
        'Selling your home with Ashby & Wren in Oxford: our fees, marketing, photography and floor plans, and how we take you from valuation to completion.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Sell with us',
            heading: 'Sold well, not just sold quickly.',
            body: 'Selling a home is one of the biggest decisions you will make. We give you an honest price, beautiful marketing and someone to call every step of the way.',
            buttons: [
              { text: 'Book a Valuation', link: pageLink('valuation') },
              { text: 'Call the Office', link: phone },
            ],
            image: {
              art: 'arches',
              alt: 'A bright hallway with a staircase, staged for photographs',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Our fees',
            heading: 'Selling fees',
            body: 'All fees include VAT. No sale, no fee, and no tie-in after twelve weeks.',
            items: [
              {
                title: 'Essential',
                meta: '1.2%',
                text: 'Our full service, sole agency.',
                points: [
                  'Valuation and pricing advice',
                  'Photography and floor plan',
                  'Listed on every major portal',
                  'Accompanied viewings',
                ],
                button: { text: 'Book a Valuation', link: pageLink('valuation') },
              },
              {
                title: 'Premium',
                meta: '1.5%',
                text: 'For homes over £750,000, most choose this.',
                points: [
                  'Everything in Essential',
                  'Video tour and twilight photos',
                  'Printed brochure',
                  'Featured listing for six weeks',
                  'Weekly vendor report',
                ],
                button: { text: 'Ask About Premium', link: pageLink('valuation') },
              },
              {
                title: 'Fixed Fee',
                meta: '£4,500',
                text: 'For flats under £400,000.',
                points: ['Everything in Essential', 'Fixed, whatever the price'],
                button: { text: 'Ask About Fixed Fee', link: email },
              },
            ],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'How we market your home',
            heading: 'Everything included',
            body: 'Your home only gets one first week on the market. We make it count.',
            items: [
              {
                icon: 'image',
                title: 'Photography and floor plans',
                text: 'A professional photographer, a measured floor plan and a short video tour, all ready before launch.',
                image: { art: 'sun', alt: 'A photographer shooting a sunny sitting room' },
              },
              {
                icon: 'globe',
                title: 'Online and off',
                text: 'Every major portal, our own buyer list of 2,400, and a window display on Banbury Road.',
                image: { art: 'grid', alt: 'Property details in the Summertown office window' },
              },
              {
                icon: 'chart',
                title: 'Weekly reports',
                text: 'Views, enquiries, feedback from every viewing and our honest advice, every Monday.',
                image: { art: 'stripes', alt: 'A weekly report on a laptop screen' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'A seller’s view',
            heading: 'Sold in a week',
            items: [
              {
                text: 'Their valuation was lower than two others, and they sold for more than either quoted. That honesty is rare.',
                title: 'Martin Bryce',
                meta: 'Sold, Old Marston, 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Thinking of selling this year?',
            body: 'Book a free valuation and get a written market appraisal within 48 hours.',
            buttons: [{ text: 'Book a Valuation', link: pageLink('valuation') }],
            image: {
              art: 'arches',
              alt: 'An Ashby & Wren Sold board outside a north Oxford house',
            },
          },
        },
      ],
    },
    {
      key: 'let',
      title: 'Let',
      route: '/let',
      description:
        'Lettings and property management in Oxford with Ashby & Wren: homes to rent, landlord services and fees, and what tenants need to know.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Lettings',
            heading: 'Letting, done properly.',
            body: 'We manage 180 homes across Oxford for landlords who want good tenants, a well-kept property and no surprises.',
            buttons: [
              { text: 'Get a Rental Valuation', link: pageLink('valuation') },
              { text: 'Email Lettings', link: lettings },
            ],
            image: { art: 'stack', alt: 'Keys on an Ashby & Wren key ring' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Landlord fees',
            heading: 'Landlord services',
            body: 'A percentage of the monthly rent, including VAT.',
            items: [
              {
                title: 'Let Only',
                meta: '8%',
                text: 'We find and check the tenant.',
                points: [
                  'Marketing and viewings',
                  'Referencing and Right to Rent',
                  'Tenancy agreement',
                ],
                button: { text: 'Ask About Let Only', link: lettings },
              },
              {
                title: 'Fully Managed',
                meta: '14%',
                text: 'We look after everything.',
                points: [
                  'Everything in Let Only',
                  'Rent collection',
                  'Repairs and inspections',
                  'Deposit protection',
                ],
                button: { text: 'Ask About Management', link: lettings },
              },
              {
                title: 'Rent Guarantee',
                meta: '17%',
                text: 'Managed, with rent insured.',
                points: [
                  'Everything in Fully Managed',
                  'Rent paid if the tenant cannot',
                  'Legal cover',
                ],
                button: { text: 'Ask About Guarantee', link: lettings },
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'To let',
            heading: 'Homes to rent',
            body: 'Rents are per calendar month. Holding deposit one week’s rent; security deposit five weeks’ rent.',
            items: [
              {
                title: 'St Margaret’s Road, North Oxford',
                meta: '£2,450 pcm · 3 bed house',
                text: 'Unfurnished, garden, available February.',
                image: { art: 'arches' },
              },
              {
                title: 'Juxon Street, Jericho',
                meta: '£1,650 pcm · 2 bed flat',
                text: 'Furnished, canal views, available now.',
                image: { art: 'waves' },
              },
              {
                title: 'Old Road, Headington',
                meta: '£1,350 pcm · 1 bed flat',
                text: 'Unfurnished, parking, near the hospitals.',
                image: { art: 'grid' },
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'For tenants',
            heading: 'Renting with us',
            items: [
              {
                title: 'Do you charge tenants fees?',
                text: 'No. Under the Tenant Fees Act we charge only rent, a refundable holding deposit and a security deposit.',
              },
              {
                title: 'Where is my deposit held?',
                text: 'Registered with the Deposit Protection Service within 30 days. We send you the certificate.',
              },
              {
                title: 'Who do I call if something breaks?',
                text: 'Our property manager, on weekdays. For emergencies there is an out-of-hours line, 24 hours a day.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'valuation',
      title: 'Valuation',
      route: '/valuation',
      description:
        'Book a free sales or rental valuation with Ashby & Wren in Oxford. A local expert visits within 48 hours with a written appraisal and pricing evidence.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Free valuation',
            heading: 'A real price, with the evidence.',
            body: 'One of our valuers visits, looks round properly and sends you a written appraisal with comparable sales. Free, and with no obligation to instruct us.',
            buttons: [
              { text: 'Call 01632 960 963', link: phone },
              { text: 'How We Sell', link: pageLink('sell') },
            ],
            image: { art: 'grid', alt: 'A floor plan sketched during a valuation visit' },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Book a valuation',
            heading: 'Tell us about your home',
            body: 'We will call you within a working day to arrange a time.',
            items: [
              {
                icon: 'map',
                title: 'Office',
                text: '214 Banbury Road, Summertown, Oxford OX2 7BY',
              },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Mon to Fri 8:30am to 6pm, Saturday 9am to 4pm',
              },
              { icon: 'phone', title: 'Phone', text: '01632 960 963' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Rebecca Hale' },
              { title: 'Phone', meta: 'text', text: '07700 900 000' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'Property address and postcode',
                meta: 'text',
                text: '12 Lonsdale Road, OX2 7EW',
              },
              { title: 'Valuation type', meta: 'select', text: 'Sales, rental, or both' },
              { title: 'Bedrooms', meta: 'select', text: '1, 2, 3, 4 or 5+' },
              {
                title: 'Anything we should know',
                meta: 'textarea',
                text: 'When you hope to move, any work you have done, best times to visit',
              },
            ],
            buttons: [{ text: 'Request Valuation' }],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Regulated and protected',
            heading: 'Memberships',
            items: [
              { title: 'Propertymark NAEA' },
              { title: 'Propertymark ARLA' },
              { title: 'The Property Ombudsman' },
              { title: 'Client Money Protection' },
              { title: 'Deposit Protection Service' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Just curious? Pop in.',
            body: 'Our Summertown office is open six days a week, with coffee on and the local market in our heads.',
            buttons: [
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Banbury%20Road%20Summertown%20Oxford',
                },
              },
              { text: 'Email Us', link: email },
            ],
          },
        },
      ],
    },
  ],
};
