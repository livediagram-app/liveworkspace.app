// An illustrator in Margate (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'studio@pipmarlowe.co.uk' };
const shop = { kind: 'email' as const, email: 'shop@pipmarlowe.co.uk' };

export const ILLUSTRATOR_SITE: SiteTemplate = {
  id: 'illustrator',
  name: 'Pip Marlowe',
  label: 'Illustrator',
  blurb:
    'An illustrator’s colourful portfolio with a print shop, the clients and commission rates, and a form to ask for a drawing.',
  category: 'Creative',
  keywords: [
    'illustrator',
    'illustration',
    'artist',
    'prints',
    'commissions',
    'picture books',
    'editorial',
  ],
  theme: templateTheme({
    type: themeType('bricolage-grotesque', 'outfit', 800, 1.36, {
      headingTracking: -0.03,
      baseSize: 18,
    }),
    palette: {
      background: '#fbf1dc',
      surface: '#fff9ec',
      text: '#22183a',
      muted: '#5a4e66',
      accent: '#3446c9',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1b1830',
      surface: '#262242',
      text: '#fbf1dc',
      muted: '#c9c0dd',
      accent: '#9aa6ff',
      'accent-ink': '#1b1830',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Riso Blue',
  description:
    'Pip Marlowe is an illustrator in Margate drawing for magazines, picture books, packaging and walls, with risograph prints and cards for sale.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Pip Marlowe',
      buttons: [{ text: 'Commission Me', link: pageLink('commissions') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Pip Marlowe',
      body: 'Drawings for print, screen and walls, from a studio by the sea.',
      note: '© 2026 Pip Marlowe Illustration · Member of the Association of Illustrators',
      items: [
        { title: 'Studio', text: 'Studio 3, 9 King Street\nMargate CT9 1DD' },
        { title: 'Say hello', text: 'studio@pipmarlowe.co.uk\n07700 900 562' },
        { title: 'Open studio', text: 'First Saturday of the month\n11am to 4pm' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Pip Marlowe, illustrator in Margate: editorial illustration, picture books, packaging and murals, plus risograph prints and cards to buy.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Illustrator, Margate',
            heading: 'Bright, busy drawings with a lot going on in the corners.',
            body: 'I draw for magazines, publishers, brands and the odd very large wall. Everything starts in pencil and ends in colour you can feel from across the room.',
            buttons: [
              { text: 'See the Portfolio', link: pageLink('portfolio') },
              { text: 'Shop Prints', link: pageLink('shop') },
            ],
            image: {
              art: 'blob',
              alt: 'A busy, colourful illustration of Margate seafront crowded with tiny people',
            },
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Lately',
            heading: 'Fresh off the drawing board',
            items: [
              {
                image: {
                  art: 'waves',
                  alt: 'A swimmer in a striped costume diving into a blue tidal pool',
                },
                title: 'Walpole Bay, for Coast magazine',
              },
              {
                image: {
                  art: 'leaf',
                  alt: 'A jungle of houseplants with a cat hiding among the leaves',
                },
                title: 'The Plant Shop, a book cover',
              },
              {
                image: { art: 'sun', alt: 'A yellow sun over a beach hut painted with faces' },
                title: 'Beach huts, print',
              },
              {
                image: {
                  art: 'blob',
                  alt: 'A crowd of cartoon dogs at a dog show, each with a rosette',
                },
                title: 'Best in Show, editorial',
              },
              {
                image: {
                  art: 'stripes',
                  alt: 'A tin of biscuits wrapped in a pattern of tiny bakers',
                },
                title: 'Biscuit tin for Dunmore’s',
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What I draw',
            heading: 'Hire me for',
            body: 'If it can be printed, painted or posted, I can probably draw it.',
            items: [
              {
                icon: 'book',
                title: 'Picture books',
                text: 'Four published so far, for readers aged three to eight. Character design, spreads and covers.',
              },
              {
                icon: 'pen',
                title: 'Editorial',
                text: 'Spot illustrations and covers for magazines and newspapers, often on a two-day turnaround.',
              },
              {
                icon: 'bag',
                title: 'Packaging and brands',
                text: 'Tins, labels and patterns that make people pick a thing up off the shelf.',
              },
              {
                icon: 'home',
                title: 'Murals',
                text: 'Painted walls for schools, cafés and libraries, designed with the people who use them.',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Drawn for',
            items: [
              { title: 'Coast magazine' },
              { title: 'Little Lantern Books' },
              { title: 'Dunmore’s Biscuits' },
              { title: 'Thanet Reading Rooms' },
              { title: 'The Weekend Paper' },
              { title: 'Turnstone Gallery' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Kind words',
            heading: 'From editors and clients',
            items: [
              {
                text: 'Pip turned a dry piece on pension reform into the cover everyone talked about. On time, and very funny.',
                title: 'Hattie Moss',
                meta: 'Art director, The Weekend Paper',
                image: { art: 'portrait' },
              },
              {
                text: 'The children helped design the mural and still point out the bits they drew. It changed the whole library.',
                title: 'Dev Raman',
                meta: 'Thanet Reading Rooms',
                image: { art: 'portrait' },
              },
              {
                text: 'Our biscuit tin sold out twice. People keep the tins long after the biscuits have gone.',
                title: 'Claire Dunmore',
                meta: 'Dunmore’s Biscuits',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Got something that needs drawing?',
            body: 'Tell me what it is, where it will live and when you need it. I usually reply the same day.',
            buttons: [
              { text: 'Commission Me', link: pageLink('commissions') },
              { text: 'Email the Studio', link: email },
            ],
            image: {
              art: 'grid',
              alt: 'Pip’s desk covered in pencils, paint pots and half-finished sketches',
            },
          },
        },
      ],
    },
    {
      key: 'portfolio',
      title: 'Portfolio',
      route: '/portfolio',
      description:
        'Illustration portfolio of Pip Marlowe: editorial covers, picture books, packaging, patterns and murals, drawn in Margate for clients across the UK.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Portfolio',
            heading: 'Drawings, sorted by where they ended up.',
            body: 'Books, magazines, packaging and walls. Ask and I can send a PDF portfolio for your sector.',
            buttons: [
              { text: 'Ask for a PDF', link: email },
              { text: 'Commission Me', link: pageLink('commissions') },
            ],
            image: {
              art: 'stripes',
              alt: 'A long panorama illustration of a busy high street in bold blues and yellows',
            },
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Picture books',
            heading: 'Books I have illustrated',
            body: 'All with Little Lantern Books, and all still in print.',
            items: [
              {
                title: 'Gull Trouble',
                meta: '2026 · Ages 3 to 6',
                text: 'A seagull steals a chip and the whole town gives chase.',
                image: {
                  art: 'waves',
                  alt: 'The cover of Gull Trouble, a seagull with a chip in its beak',
                },
              },
              {
                title: 'The Night Bus',
                meta: '2025 · Ages 4 to 7',
                text: 'Everyone who rides the last bus home, and where they are going.',
                image: { art: 'stack', alt: 'A double-decker bus glowing at night' },
              },
              {
                title: 'Granny’s Allotment',
                meta: '2024 · Ages 3 to 6',
                text: 'Shortlisted for the Saltmarsh Picture Book Prize.',
                image: { art: 'leaf', alt: 'A granny in wellies among giant marrows' },
              },
              {
                title: 'Bigger Than a Whale',
                meta: '2023 · Ages 5 to 8',
                text: 'My first book, about measuring things that are very, very big.',
                image: { art: 'blob', alt: 'A child holding a tape measure up to a blue whale' },
              },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'Editorial',
            heading: 'Covers and spots',
            items: [
              {
                image: {
                  art: 'sun',
                  alt: 'A magazine cover of sunbathers shaped like a pension pot',
                },
                title: 'The Weekend Paper',
              },
              {
                image: { art: 'rings', alt: 'Hands passing a teapot round a table' },
                title: 'Coast, Christmas issue',
              },
              {
                image: { art: 'grid', alt: 'A city of tiny lit windows with a figure in each' },
                title: 'Night shifts',
              },
              {
                image: { art: 'peaks', alt: 'Walkers on a cliff path drawn as a winding ribbon' },
                title: 'The coast path',
              },
              {
                image: { art: 'blob', alt: 'A dog show judge surrounded by excited dogs' },
                title: 'Best in Show',
              },
              {
                image: { art: 'leaf', alt: 'A greenhouse bursting with tomatoes' },
                title: 'Grow your own',
              },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'Walls',
            heading: 'Murals',
            items: [
              {
                image: {
                  art: 'arches',
                  alt: 'A library wall painted with children reading in trees',
                },
                title: 'Cliftonville Library',
              },
              {
                image: { art: 'waves', alt: 'A café wall of sea creatures in bright blues' },
                title: 'The Tidal Café',
              },
              {
                image: { art: 'sun', alt: 'A school playground wall with a giant painted sun' },
                title: 'Palm Bay Primary',
              },
              {
                image: {
                  art: 'stripes',
                  alt: 'A stairwell painted with stripes and climbing figures',
                },
                title: 'Turnstone Gallery stairs',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'See something you would like on your wall?',
            body: 'Many of these are prints in the shop.',
            buttons: [{ text: 'Shop Prints', link: pageLink('shop') }],
          },
        },
      ],
    },
    {
      key: 'shop',
      title: 'Shop',
      route: '/shop',
      description:
        'Buy risograph prints, greetings cards, tote bags and zines by Pip Marlowe, printed in Margate. Order by email and collect or have them posted.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Shop',
            heading: 'Prints, cards and other small joys.',
            body: 'Risograph printed two streets away, in soy inks on recycled paper. Order by email, and I post every Tuesday and Friday, wrapped in last week’s offcuts.',
            buttons: [
              { text: 'Order by Email', link: shop },
              { text: 'See the Portfolio', link: pageLink('portfolio') },
            ],
            image: {
              art: 'stack',
              alt: 'A pile of risograph prints in pink, blue and yellow, edges curling',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Prints',
            heading: 'Risograph prints',
            body: 'Signed and numbered, editions of fifty.',
            items: [
              {
                title: 'Beach Huts',
                meta: '£35',
                text: 'A3, three colours. Margate’s huts, each with a face.',
                button: { text: 'Order This Print', link: shop },
              },
              {
                title: 'Walpole Bay',
                meta: '£35',
                text: 'A3, three colours. The tidal pool on a hot day.',
                button: { text: 'Order This Print', link: shop },
              },
              {
                title: 'The Night Bus',
                meta: '£28',
                text: 'A4, two colours, from the picture book.',
                button: { text: 'Order This Print', link: shop },
              },
              {
                title: 'Gull Trouble',
                meta: '£28',
                text: 'A4, two colours. The chip thief himself.',
                button: { text: 'Order This Print', link: shop },
              },
            ],
            note: 'Prints are posted flat in card. Frames not included.',
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Smaller things',
            heading: 'Cards, totes and zines',
            body: 'Good for presents, or a present to yourself.',
            items: [
              {
                title: 'Greetings cards',
                meta: '£3.50',
                text: 'Six designs, blank inside, with kraft envelopes.',
                points: ['Any six for £18'],
                button: { text: 'Order Cards', link: shop },
              },
              {
                title: 'Tote bag',
                meta: '£16',
                text: 'Heavy cotton, screen printed with the seagull.',
                button: { text: 'Order a Tote', link: shop },
              },
              {
                title: 'Sketchbook zine',
                meta: '£8',
                text: 'Thirty-two pages of drawings from a year on the seafront.',
                button: { text: 'Order a Zine', link: shop },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Ordering',
            heading: 'Posting and collecting',
            items: [
              {
                title: 'How much is postage?',
                text: '£3.50 for cards and zines, £5 for prints, free over £60 anywhere in the UK.',
              },
              {
                title: 'Can I collect?',
                text: 'Yes, from the studio on King Street on open studio days, or any weekday by arrangement.',
              },
              {
                title: 'Do you post abroad?',
                text: 'To Europe and the US, at cost. Ask and I will tell you the price before you pay.',
              },
              {
                title: 'Can I return something?',
                text: 'Within thirty days, unused. Prints damaged in the post are replaced, no questions asked.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want a print that is not here?',
            body: 'Most book spreads can be printed to order.',
            buttons: [{ text: 'Ask About a Print', link: shop }],
          },
        },
      ],
    },
    {
      key: 'clients',
      title: 'Clients',
      route: '/clients',
      description:
        'Publishers, magazines, brands and councils Pip Marlowe has illustrated for, with two projects told in full and what the clients said.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Clients',
            heading: 'Thirty clients, and most of them come back.',
            body: 'From a two-day newspaper spot to a two-year picture book series, here is who I have drawn for and how it went.',
            buttons: [
              { text: 'Commission Me', link: pageLink('commissions') },
              { text: 'See the Portfolio', link: pageLink('portfolio') },
            ],
            image: {
              art: 'rings',
              alt: 'A table of printed books, magazines and biscuit tins Pip has illustrated',
            },
          },
        },
        {
          variant: 'logos.wall',
          content: {
            eyebrow: 'Clients include',
            items: [
              { title: 'Little Lantern Books' },
              { title: 'The Weekend Paper' },
              { title: 'Coast magazine' },
              { title: 'Dunmore’s Biscuits' },
              { title: 'Thanet Reading Rooms' },
              { title: 'Turnstone Gallery' },
              { title: 'Cliftonville Community Trust' },
              { title: 'Harbour Arm Market' },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Two projects in full',
            heading: 'How a commission goes',
            body: 'From the first sketch to the thing on the shelf.',
            items: [
              {
                title: 'A biscuit tin that sold out twice',
                meta: 'Dunmore’s Biscuits · Packaging',
                text: 'A pattern of tiny bakers hiding forty in-jokes about the family firm. Six weeks from brief to print, and a reprint before Christmas.',
                image: {
                  art: 'stripes',
                  alt: 'Dunmore’s biscuit tin with its pattern of tiny bakers',
                },
              },
              {
                title: 'A library wall the children drew',
                meta: 'Thanet Reading Rooms · Mural',
                text: 'Two workshops with sixty children, their drawings combined into a twelve-metre wall, painted over a half term.',
                image: {
                  art: 'arches',
                  alt: 'Children pointing at their drawings in the finished library mural',
                },
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'In their words',
            heading: 'What clients say',
            items: [
              {
                text: 'Pip is the illustrator I call when the brief is hard and the deadline is harder. She has never missed one.',
                title: 'Hattie Moss',
                meta: 'Art director, The Weekend Paper',
                image: { art: 'portrait' },
              },
              {
                text: 'Four books in, and every one has a detail children find on the tenth reading.',
                title: 'Femi Adebayo',
                meta: 'Publisher, Little Lantern Books',
                image: { art: 'portrait' },
              },
              {
                text: 'Warm, quick, and full of ideas we would never have had.',
                title: 'Joss Penney',
                meta: 'Harbour Arm Market',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Want to be on the list?',
            body: 'I have room for two new commissions from February.',
            buttons: [
              { text: 'Commission Me', link: pageLink('commissions') },
              { text: 'Email the Studio', link: email },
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
        'Commission an illustration from Pip Marlowe: how it works, rates for editorial, books, packaging and murals, and a form to send your brief.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Commissions',
            heading: 'From a pencil rough to the finished thing.',
            body: 'Every commission has two rounds of roughs and one round of colour changes in the fee. You see the idea before I spend a day on it.',
            buttons: [
              { text: 'Send a Brief', link: email },
              { text: 'See Clients', link: pageLink('clients') },
            ],
            image: {
              art: 'leaf',
              alt: 'Pencil roughs pinned beside the finished colour illustration',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'Four steps',
            body: 'The same for a spot illustration as for a wall.',
            items: [
              {
                icon: 'message',
                title: 'Brief',
                text: 'You tell me what, where, how big and when.',
              },
              { icon: 'pen', title: 'Roughs', text: 'Two or three pencil ideas within a week.' },
              {
                icon: 'sparkles',
                title: 'Colour',
                text: 'The chosen idea drawn up in full colour.',
              },
              {
                icon: 'check',
                title: 'Files',
                text: 'Print-ready files and the licence, in writing.',
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Rates',
            heading: 'What it usually costs',
            body: 'A guide. Fees depend on use, so I quote every job in writing.',
            items: [
              {
                title: 'Editorial spot',
                meta: 'from £250',
                text: 'One illustration for a magazine or newspaper, single use.',
              },
              {
                title: 'Editorial cover',
                meta: 'from £900',
                text: 'A front cover, print and online.',
              },
              {
                title: 'Packaging or pattern',
                meta: 'from £1,800',
                text: 'Includes a three-year licence for one product.',
              },
              {
                title: 'Mural',
                meta: 'from £120 a m²',
                text: 'Design, workshops and painting, paint included.',
              },
            ],
            note: 'Picture books are quoted per book, with the publisher.',
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you commission',
            items: [
              {
                title: 'How far ahead should I book?',
                text: 'Four to six weeks for most work, two days for editorial if I have the space.',
              },
              {
                title: 'Can you draw my pet, house or wedding?',
                text: 'Yes, once a month I take a personal commission. A framed A4 drawing is £180.',
              },
              {
                title: 'Who owns the illustration?',
                text: 'I keep the copyright and license it to you for the use we agree. Buy-outs are possible.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Send a brief',
            heading: 'What would you like drawn?',
            body: 'I reply within one working day.',
            items: [
              { icon: 'mail', title: 'Email', text: 'studio@pipmarlowe.co.uk' },
              { icon: 'phone', title: 'Phone', text: '07700 900 562' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Hattie Moss' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Kind of work',
                meta: 'select',
                text: 'Editorial, book, packaging, mural or personal',
              },
              { title: 'Deadline', meta: 'text', text: 'When you need final files' },
              {
                title: 'The brief',
                meta: 'textarea',
                text: 'What it is for, where it will be seen, and your budget',
              },
            ],
            buttons: [{ text: 'Send My Brief' }],
          },
        },
      ],
    },
  ],
};
