// A goldsmith in Birmingham's Jewellery Quarter (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'studio@analisjewellery.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960561' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Vyse%20Street%20Birmingham',
};

export const JEWELLER_SITE: SiteTemplate = {
  id: 'jeweller',
  name: 'Ana Lis Jewellery',
  label: 'Jeweller or goldsmith',
  blurb:
    'A goldsmith’s studio with priced collections, bespoke engagement rings, jewellery care and repairs, and appointments.',
  category: 'Shops & Makers',
  keywords: [
    'jeweller',
    'jewellery',
    'goldsmith',
    'engagement rings',
    'wedding rings',
    'bespoke',
    'repairs',
  ],
  theme: templateTheme({
    type: themeType('cormorant-garamond', 'work-sans', 500, 1.36, {
      headingTracking: 0,
      baseSize: 16,
    }),
    palette: {
      background: '#0f0e0c',
      surface: '#1a1815',
      text: '#f4efe6',
      muted: '#b5ad9f',
      accent: '#c9a961',
      'accent-ink': '#0f0e0c',
    },
    dark: {
      background: '#070706',
      surface: '#13120f',
      text: '#f4efe6',
      muted: '#aea697',
      accent: '#d4b46c',
      'accent-ink': '#070706',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Black & Gold',
  description:
    'Ana Lis Jewellery is a goldsmith’s studio in Birmingham’s Jewellery Quarter: rings, earrings and necklaces in recycled gold, bespoke engagement rings, and repairs.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Ana Lis',
      buttons: [{ text: 'Book an Appointment', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Ana Lis',
      body: 'Made by hand on Vyse Street, in the Jewellery Quarter.',
      note: '© 2026 Ana Lis Jewellery Ltd · Member of the National Association of Jewellers',
      items: [
        { title: 'Studio', text: '64 Vyse Street\nBirmingham B18 6HF' },
        { title: 'Open', text: 'Tuesday to Saturday\n10am to 5pm' },
        { title: 'Contact', text: 'studio@analisjewellery.co.uk\n01632 960 561' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Handmade fine jewellery in recycled gold from Ana Lis, a goldsmith in Birmingham’s Jewellery Quarter. Collections, bespoke engagement rings and repairs.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Goldsmith, Jewellery Quarter, Birmingham',
            heading: 'Gold, worked by hand, to be worn for a lifetime.',
            body: 'Rings, earrings and necklaces made at my bench on Vyse Street in recycled 18ct gold and platinum, each one hallmarked a few streets away.',
            buttons: [
              { text: 'See the Collections', link: pageLink('collections') },
              { text: 'Design a Ring', link: pageLink('bespoke') },
            ],
            image: {
              art: 'rings',
              alt: 'A hammered gold band and a solitaire diamond ring on black slate',
            },
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'The studio',
            heading: 'Ana Lisowska, goldsmith',
            body: 'I trained at the School of Jewellery around the corner and spent nine years at other people’s benches. Now every piece that leaves this studio has passed through my hands, start to finish.',
            buttons: [
              { text: 'Visit the Studio', link: pageLink('contact') },
              { text: 'How I Work', link: pageLink('bespoke') },
            ],
            image: { art: 'portrait', alt: 'Ana at her bench, a loupe in one eye, filing a ring' },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Collections',
            heading: 'Made in small runs',
            body: 'Three collections, each made to order in your size.',
            buttons: [{ text: 'All Collections', link: pageLink('collections') }],
            items: [
              {
                title: 'Furnace',
                meta: 'Rings from £420',
                text: 'Bands forged and hammered, so light catches every facet of the metal.',
                image: { art: 'rings', alt: 'Three hammered gold bands stacked on a finger' },
              },
              {
                title: 'Canal',
                meta: 'Earrings from £280',
                text: 'Hoops and drops that move like water under the Quarter’s old bridges.',
                image: { art: 'waves', alt: 'Gold drop earrings with a rippled surface' },
              },
              {
                title: 'Seed',
                meta: 'Pendants from £360',
                text: 'Tiny gold forms set with ethically sourced sapphires.',
                image: { art: 'blob', alt: 'A small gold pendant with a blue sapphire' },
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Made responsibly',
            heading: 'What goes into every piece',
            items: [
              { title: '100%', text: 'Recycled gold and platinum, certified' },
              { title: '4 weeks', text: 'From your order to your hand' },
              { title: '1773', text: 'The year the Assay Office that hallmarks each piece opened' },
              { title: 'Free', text: 'Cleaning and checks for life on anything I make' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Clients',
            heading: 'Kind words',
            items: [
              {
                text: 'Ana turned my grandmother’s old ring into the engagement ring I had been picturing for years. I still cannot stop looking at it.',
                title: 'Rachel Okonjo',
                meta: 'Bespoke engagement ring',
                image: { art: 'portrait' },
              },
              {
                text: 'Our wedding bands were forged from the same bar of gold. She sent photos at every stage.',
                title: 'Tom and Priya Ward',
                meta: 'Matching wedding bands',
                image: { art: 'portrait' },
              },
              {
                text: 'I wear my Canal hoops every day and she cleans them for nothing every spring.',
                title: 'Helen Achebe',
                meta: 'Canal earrings',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'An engagement ring, made for one person.',
            body: 'Book an hour at the studio. No charge, no pressure, and tea.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('contact') },
              { text: 'About Bespoke', link: pageLink('bespoke') },
            ],
          },
        },
      ],
    },
    {
      key: 'collections',
      title: 'Collections',
      route: '/collections',
      description:
        'Ana Lis collections with prices: hammered Furnace rings, Canal earrings and Seed pendants in recycled 18ct gold, made to order in Birmingham.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Collections',
            heading: 'Furnace, Canal and Seed.',
            body: 'Every piece is made to order within four weeks, in yellow, rose or white 18ct gold. Ask about anything you see and I will reply with sizes, metals and a time to come and try it on.',
            buttons: [
              { text: 'Ask About a Piece', link: email },
              { text: 'Book a Try-On', link: pageLink('contact') },
            ],
            image: { art: 'arches', alt: 'Rings displayed in a glass case in the studio window' },
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Furnace',
            heading: 'Forged bands',
            items: [
              {
                image: { art: 'rings', alt: 'A wide hammered yellow gold band' },
                title: 'Furnace wide band · £680',
              },
              {
                image: { art: 'rings', alt: 'A slim hammered rose gold stacking ring' },
                title: 'Furnace stacker · £420',
              },
              {
                image: { art: 'sun', alt: 'A gold signet ring with a hammered face' },
                title: 'Furnace signet · £890',
              },
              {
                image: { art: 'stack', alt: 'Three stacking rings in three golds' },
                title: 'Trio of stackers · £1,180',
              },
              {
                image: { art: 'blob', alt: 'A platinum band with a single set diamond' },
                title: 'Platinum and diamond · £1,450',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Canal and Seed',
            heading: 'Earrings and pendants',
            body: 'Prices are for 18ct yellow gold; rose and white gold cost the same.',
            note: 'Chains are 18ct gold, 45cm, adjustable to 40cm, and included in pendant prices.',
            items: [
              {
                title: 'Canal hoops, small',
                meta: '£280',
                text: '14mm, rippled surface, hinged clasp.',
                points: ['Made in four weeks'],
                button: { text: 'Ask About This', link: email },
              },
              {
                title: 'Canal drops',
                meta: '£460',
                text: 'Long rippled drops that move when you do.',
                points: ['Made in four weeks'],
                button: { text: 'Ask About This', link: email },
              },
              {
                title: 'Seed pendant, sapphire',
                meta: '£360',
                text: 'A 2mm Sri Lankan sapphire in a gold seed.',
                points: ['Traceable stone'],
                button: { text: 'Ask About This', link: email },
              },
              {
                title: 'Seed pendant, diamond',
                meta: '£520',
                text: 'A 0.1ct lab-grown or mined diamond, your choice.',
                points: ['Certified stone'],
                button: { text: 'Ask About This', link: email },
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Every piece',
            heading: 'What comes with it',
            body: 'From the moment you order to years after you wear it.',
            items: [
              {
                icon: 'shield',
                title: 'Hallmarked',
                text: 'Assayed and marked in Birmingham, the anchor on the inside.',
              },
              {
                icon: 'leaf',
                title: 'Recycled metal',
                text: 'Certified recycled gold and platinum from a Quarter refiner.',
              },
              {
                icon: 'sparkles',
                title: 'Free resizing',
                text: 'One free resize in the first year, for rings without stones all round.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Not quite right? I can make it so.',
            body: 'A wider band, a different stone, your own initials. Most changes cost little or nothing.',
            buttons: [{ text: 'Talk About Bespoke', link: pageLink('bespoke') }],
            image: { art: 'grid', alt: 'Wax ring models laid out on a sketchbook page' },
          },
        },
      ],
    },
    {
      key: 'bespoke',
      title: 'Bespoke',
      route: '/bespoke',
      description:
        'Bespoke engagement rings, wedding rings and remodelled heirlooms by Ana Lis in Birmingham. How the process works, guide prices and how to book a consultation.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Bespoke',
            heading: 'Your ring, from the first sketch.',
            body: 'Engagement rings, matching wedding bands and heirlooms remade. You choose the stone with me, see the design in wax, and watch it come to life.',
            buttons: [
              { text: 'Book a Consultation', link: pageLink('contact') },
              { text: 'Call the Studio', link: phone },
            ],
            image: {
              art: 'rings',
              alt: 'Loose sapphires and diamonds on a folded paper beside a ring sketch',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'The process',
            heading: 'Six to eight weeks, in four steps',
            body: 'You can stop at any point before the gold is cast, and only pay for what is done.',
            items: [
              {
                icon: 'coffee',
                title: 'Consultation',
                text: 'An hour at the studio, free. We talk, sketch and try on shapes.',
              },
              {
                icon: 'star',
                title: 'Choosing the stone',
                text: 'I source three to compare, each with its origin and certificate.',
              },
              {
                icon: 'pen',
                title: 'Wax and approval',
                text: 'A wax model to try on. A 50% deposit starts the making.',
              },
              {
                icon: 'sparkles',
                title: 'Made and hallmarked',
                text: 'Cast, set and polished here, assayed in Birmingham, ready to collect.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Guide prices',
            heading: 'Where bespoke begins',
            body: 'Stone prices vary most; I will always show you options at different budgets.',
            note: 'Prices include VAT and hallmarking. Payment in two halves: at approval and at collection.',
            items: [
              {
                title: 'Wedding bands',
                meta: 'from £540',
                text: 'Matched or made to sit against an engagement ring.',
                points: ['Any profile or finish', 'Engraving included', 'Four weeks'],
                button: { text: 'Ask About Bands', link: email },
              },
              {
                title: 'Engagement rings',
                meta: 'from £1,800',
                text: 'A solitaire, a trilogy or something entirely new.',
                points: ['Stone sourcing', 'Wax model to try on', 'Free resize for a year'],
                button: { text: 'Book a Consultation', link: pageLink('contact') },
              },
              {
                title: 'Heirloom remakes',
                meta: 'from £650',
                text: 'Old gold and stones made into something you will wear.',
                points: ['Your metal refined', 'Stones tested and reset', 'Six weeks'],
                button: { text: 'Ask About a Remake', link: email },
              },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Recent commissions',
            heading: 'Rings with a story',
            body: 'Shared with their owners’ blessing.',
            buttons: [],
            items: [
              {
                title: 'Grandmother’s diamond, new setting',
                meta: 'Heirloom remake',
                text: 'A 1950s cluster ring melted down and its centre stone reset in a slim platinum band.',
                image: {
                  art: 'rings',
                  alt: 'An old cluster ring beside the new platinum solitaire it became',
                },
              },
              {
                title: 'A teal sapphire for a sailor',
                meta: 'Engagement ring',
                text: 'A Montana sapphire the colour of the sea off Anglesey, set low so it would not snag on rigging.',
                image: { art: 'waves', alt: 'A teal sapphire set low in a rose gold band' },
              },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Bespoke',
            heading: 'Questions couples ask',
            body: 'Anything else, ask me at the consultation.',
            buttons: [{ text: 'Book a Consultation', link: pageLink('contact') }],
            items: [
              {
                title: 'Can I bring my own stone?',
                text: 'Yes. I will check it under the loupe first and tell you honestly whether it will take a setting.',
              },
              {
                title: 'Lab-grown or mined diamonds?',
                text: 'Both, with certificates. Lab-grown cost about a third as much; I will show you each side by side.',
              },
              {
                title: 'What if I don’t know their size?',
                text: 'Borrow a ring they wear on that finger, or propose with the ring and resize it for free afterwards.',
              },
              {
                title: 'How far ahead should I come?',
                text: 'Ideally three months before you need it. I can rush in four weeks for a fee, if the stone is in.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'care',
      title: 'Care',
      route: '/care',
      description:
        'Jewellery care, cleaning, resizing and repairs at Ana Lis in Birmingham’s Jewellery Quarter. Repair prices, turnaround times and how to look after gold at home.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Care and repairs',
            heading: 'Jewellery is meant to be worn. That is how it wears.',
            body: 'I clean, check and repair jewellery from any maker, not only my own. Bring it in on any open day; most small repairs are ready within a week.',
            buttons: [
              { text: 'Book a Repair', link: pageLink('contact') },
              { text: 'Ask a Question', link: email },
            ],
            image: { art: 'grid', alt: 'A ring held in a clamp under a bench lamp for repair' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Repair prices',
            heading: 'Common repairs',
            body: 'Prices are for gold; silver is usually a little less. I always quote before starting.',
            items: [
              {
                title: 'Clean and check',
                meta: 'Free',
                text: 'For anything I made, for life. £15 for other pieces.',
              },
              {
                title: 'Ring resize, up or down',
                meta: 'from £45',
                text: 'Up to two sizes. Five working days.',
              },
              {
                title: 'Re-tip claws',
                meta: 'from £30 a claw',
                text: 'Worn claws rebuilt so your stone stays put.',
              },
              {
                title: 'Chain repair',
                meta: 'from £25',
                text: 'Broken links soldered while you wait, most days.',
              },
              {
                title: 'Re-polish and plate',
                meta: 'from £40',
                text: 'White gold re-plated in rhodium, scratches polished out.',
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'At home',
            heading: 'Looking after gold',
            body: 'A few habits keep everything bright between visits.',
            items: [
              {
                icon: 'heart',
                title: 'Last on, first off',
                text: 'Put jewellery on after perfume and creams, and take it off for the gym, the pool and the garden.',
                image: { art: 'blob', alt: 'Rings resting in a small ceramic dish by a basin' },
              },
              {
                icon: 'sparkles',
                title: 'Warm water and soap',
                text: 'A soft toothbrush, a drop of washing-up liquid and warm water clean most pieces. Dry with a lint-free cloth.',
                image: { art: 'waves', alt: 'A gold ring being cleaned with a soft brush' },
              },
              {
                icon: 'shield',
                title: 'A check once a year',
                text: 'Bring rings in each year and I will check every claw and setting under the loupe.',
                image: { art: 'sun', alt: 'A loupe over a diamond ring on the bench' },
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Repairs',
            heading: 'Good to know',
            buttons: [{ text: 'Email the Studio', link: email }],
            items: [
              {
                title: 'Can you repair jewellery made elsewhere?',
                text: 'Almost always. Costume jewellery and plated metals are the exception: I will tell you if a repair is not worth it.',
              },
              {
                title: 'Is my jewellery insured while you have it?',
                text: 'Yes, fully, from the moment I write your receipt until you collect it.',
              },
              {
                title: 'Can you value jewellery for insurance?',
                text: 'Yes, with a written valuation for £45 for the first piece and £20 for each after.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact',
      route: '/contact',
      description:
        'Book an appointment at the Ana Lis studio on Vyse Street, Birmingham Jewellery Quarter. Opening hours, how to find us and a form for bespoke enquiries.',
      sections: [
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Appointments',
            heading: 'Come to the studio',
            body: 'Appointments are an hour, free, and just you and me. Walk-ins are welcome for repairs and browsing.',
            image: { art: 'arches', alt: 'The studio’s arched shop window on Vyse Street at dusk' },
            items: [
              { icon: 'map', title: 'Studio', text: '64 Vyse Street, Birmingham B18 6HF' },
              { icon: 'mail', title: 'Email', text: 'studio@analisjewellery.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 561' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'What it is about', meta: 'select', text: 'Engagement ring' },
              { title: 'Preferred day', meta: 'text', text: 'A Saturday morning' },
              {
                title: 'Tell me more',
                meta: 'textarea',
                text: 'Ideas, a budget, a stone you love',
              },
            ],
            buttons: [{ text: 'Request an Appointment' }],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Opening hours',
            heading: 'When the studio is open',
            body: 'Closed Sunday and Monday, and the first week of January.',
            items: [
              { icon: 'clock', title: 'Tuesday to Friday', text: '10am to 5pm' },
              { icon: 'clock', title: 'Saturday', text: '10am to 4pm' },
              {
                icon: 'calendar',
                title: 'Late appointments',
                text: 'Thursday until 7pm, by arrangement',
              },
            ],
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Finding the studio',
            heading: 'In the heart of the Quarter',
            body: 'Opposite the Chamberlain Clock, on the corner of Vyse Street and Warstone Lane.',
            items: [
              {
                icon: 'compass',
                title: 'By train or tram',
                text: 'Jewellery Quarter station is a three-minute walk.',
              },
              {
                icon: 'car',
                title: 'Parking',
                text: 'Pay-and-display on Vyse Street, or the Warstone Lane car park.',
              },
              {
                icon: 'users',
                title: 'Access',
                text: 'Step-free entrance and a seat at the counter. Let me know if you need anything else.',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Memberships',
            heading: 'Trained, registered and hallmarked',
            items: [
              { title: 'National Association of Jewellers' },
              { title: 'Birmingham Assay Office' },
              { title: 'School of Jewellery alumni' },
              { title: 'Responsible Jewellery Council' },
              { title: 'Goldsmiths’ Company award, 2024' },
            ],
          },
        },
      ],
    },
  ],
};
