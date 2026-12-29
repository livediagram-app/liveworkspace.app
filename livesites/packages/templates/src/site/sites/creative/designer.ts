// A freelance brand and product designer in London (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'theo@theopark.co.uk' };

export const DESIGNER_SITE: SiteTemplate = {
  id: 'designer',
  name: 'Theo Park',
  label: 'Designer portfolio',
  blurb:
    'A brand and product designer’s portfolio: case studies up front, an archive, ways to work together and a short brief form.',
  category: 'Creative',
  keywords: [
    'designer',
    'graphic designer',
    'brand designer',
    'product designer',
    'freelance',
    'case studies',
    'ux',
  ],
  theme: templateTheme({
    type: themeType('inter', 'inter', 700, 1.36, { headingTracking: -0.045, baseSize: 17 }),
    palette: {
      background: '#ffffff',
      surface: '#f1f1ef',
      text: '#0d0d0d',
      muted: '#555555',
      accent: '#d23a10',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0d0d0d',
      surface: '#1a1a1a',
      text: '#f4f4f2',
      muted: '#a8a8a8',
      accent: '#ff6a3d',
      'accent-ink': '#0d0d0d',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Signal Orange',
  description:
    'Theo Park is an independent brand and product designer in London, making identities, websites and apps for start-ups, studios and cultural organisations.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Theo Park',
      buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'Theo Park',
      body: 'Brand and product design, from a desk in Hackney.',
      note: '© 2026 Theo Park Design Ltd · Registered in England, 14829307',
      items: [
        { title: 'Studio', text: 'Unit 4, 22 Mare Street\nLondon E8 4RT' },
        { title: 'Email', text: 'theo@theopark.co.uk\n07700 900 318' },
        { title: 'Now', text: 'Booking from\nMarch 2027' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Theo Park, independent brand and product designer in London. Identities, websites and apps for start-ups, studios and arts organisations.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Brand and product designer, London',
            heading: 'Identities and interfaces that do one thing clearly.',
            body: 'I help small teams look as good as their work: a name set properly, a system that scales, a product people understand on the first go. Twelve years in, still hands on every pixel.',
            buttons: [
              { text: 'See the Work', link: pageLink('work') },
              { text: 'Start a Project', link: pageLink('contact') },
            ],
            image: { art: 'grid', alt: 'A wall of printed brand guidelines pinned in a neat grid' },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Selected work',
            heading: 'Three recent projects',
            body: 'Each one from a first workshop to launch, with the same small team.',
            buttons: [{ text: 'All Work', link: pageLink('work') }],
            items: [
              {
                title: 'Wren Bank',
                meta: 'Identity and app · 2026',
                text: 'A savings app for people paid by the hour. A wordmark, a type system and an onboarding flow that cut drop-off by a third.',
                image: {
                  art: 'rings',
                  alt: 'The Wren Bank app on two phones, its orange savings ring on screen',
                },
              },
              {
                title: 'Thamesmead Arts',
                meta: 'Identity and signage · 2025',
                text: 'A modular logo built from the estate’s concrete grid, on everything from banners to bin lorries.',
                image: {
                  art: 'stripes',
                  alt: 'Thamesmead Arts banners on lamp posts along a canal',
                },
              },
              {
                title: 'Field Notes Coffee',
                meta: 'Packaging and website · 2025',
                text: 'Bags that tell you how the coffee tastes before you read a word, and a shop that sells out every Friday.',
                image: {
                  art: 'stack',
                  alt: 'A stack of coffee bags in four colours on a café counter',
                },
              },
            ],
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: 'Clients',
            items: [
              { title: 'Wren Bank' },
              { title: 'Thamesmead Arts' },
              { title: 'Field Notes Coffee' },
              { title: 'Hollow Press' },
              { title: 'Lea Valley Cycles' },
              { title: 'Brightside Health' },
              { title: 'Studio Ama' },
              { title: 'Kiln Rooms' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Clients say',
            heading: 'Working with Theo',
            items: [
              {
                text: 'Theo asked better questions about our business than our investors did, and the brand shows it.',
                title: 'Nadia Shah',
                meta: 'Founder, Wren Bank',
                image: { art: 'portrait' },
              },
              {
                text: 'Clear thinking, clear files, no drama. Our in-house team still uses his system every day.',
                title: 'Owen Clarke',
                meta: 'Director, Thamesmead Arts',
                image: { art: 'portrait' },
              },
              {
                text: 'He made something that feels like us, only more sure of itself.',
                title: 'Ines Duarte',
                meta: 'Co-founder, Field Notes Coffee',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Got a brief? Or half of one?',
            body: 'I take on four projects at a time. Next start date: March 2027.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'Email Theo', link: email },
            ],
          },
        },
      ],
    },
    {
      key: 'work',
      title: 'Work',
      route: '/work',
      description:
        'Case studies and an archive of brand identities, websites, apps and packaging designed by Theo Park for clients in London and beyond.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Work',
            heading: 'Twelve years of making things clearer.',
            body: 'Identities, products and the odd book. Each project is shown as it shipped, with the problem it set out to solve.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'About Theo', link: pageLink('about') },
            ],
            image: {
              art: 'stripes',
              alt: 'Layered printed proofs of a type specimen on a light table',
            },
          },
        },
        {
          variant: 'work.showcase',
          content: {
            eyebrow: 'In depth',
            heading: 'Featured projects',
            body: 'The brief, what I made, and what changed after launch.',
            items: [
              {
                title: 'Wren Bank',
                meta: 'Identity, app design · 2026',
                text: 'Brief: help shift workers save without thinking about it. I designed the identity and the whole app, and ran six rounds of testing with real users in Leyton. Sign-ups doubled in the first quarter.',
                image: { art: 'rings', alt: 'Wren Bank savings screens laid out side by side' },
              },
              {
                title: 'Thamesmead Arts',
                meta: 'Identity, wayfinding · 2025',
                text: 'A new arts programme for a 1960s estate. The logo is drawn from the estate’s own grid and works at any size, from a ticket to a twenty-metre hoarding.',
                image: {
                  art: 'grid',
                  alt: 'A large painted hoarding with the Thamesmead Arts grid logo',
                },
              },
              {
                title: 'Hollow Press',
                meta: 'Series design · 2024',
                text: 'Covers and a typographic system for twelve translated novellas, each with its own colour and the same calm layout.',
                image: {
                  art: 'stack',
                  alt: 'Twelve slim paperbacks fanned out in a rainbow of colours',
                },
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Archive',
            heading: 'More projects',
            body: 'Smaller jobs and earlier work, most recent first.',
            items: [
              {
                title: 'Field Notes Coffee',
                meta: '2025 · Packaging',
                text: 'Bags, labels and an online shop.',
                image: { art: 'stack' },
              },
              {
                title: 'Lea Valley Cycles',
                meta: '2024 · Identity',
                text: 'A workshop and café rebrand, down to the spoke cards.',
                image: { art: 'rings' },
              },
              {
                title: 'Brightside Health',
                meta: '2023 · Product',
                text: 'A booking flow for NHS physiotherapy clinics.',
                image: { art: 'grid' },
              },
              {
                title: 'Kiln Rooms',
                meta: '2022 · Website',
                text: 'Class bookings for a ceramics studio in Peckham.',
                image: { art: 'blob' },
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Want the full case study deck?',
            body: 'I can send a PDF with process, sketches and results.',
            buttons: [{ text: 'Ask for the Deck', link: email }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Theo Park: twelve years designing brands and products, how projects run, what they cost and the clients he works best with.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'About',
            heading: 'One designer, start to finish.',
            body: 'I worked at two London agencies for seven years before going on my own in 2019. Now the person you meet is the person who does the work, with a developer and a copywriter I trust when a job needs them.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See the Work', link: pageLink('work') },
            ],
            image: {
              art: 'portrait',
              alt: 'Theo Park at his desk with a sketchbook and a large monitor',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'What I do',
            heading: 'Four things, done properly',
            body: 'Most projects mix two or three of these.',
            items: [
              {
                icon: 'pen',
                title: 'Brand identity',
                text: 'Names set in type, logos, colour, and the guidelines that keep it all together.',
              },
              {
                icon: 'layers',
                title: 'Product and UX',
                text: 'Apps and web tools, from research and flows to a design system your developers enjoy.',
              },
              {
                icon: 'globe',
                title: 'Websites',
                text: 'Designed in the browser with a developer I have worked with since 2018.',
              },
              {
                icon: 'book',
                title: 'Print and packaging',
                text: 'Books, bags, labels and signs, with proofs checked on press.',
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Since 2014',
            heading: 'The short version',
            items: [
              { title: '12', text: 'Years in design' },
              { title: '64', text: 'Projects shipped' },
              { title: '4', text: 'Clients at a time, at most' },
              { title: '70%', text: 'Of work from repeat clients' },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Working together',
            heading: 'Three ways to start',
            body: 'Fixed fees, agreed before we begin, paid in three stages.',
            items: [
              {
                title: 'Brand Sprint',
                meta: '£4,800',
                text: 'Two weeks to a clear direction.',
                points: ['A strategy workshop', 'Two identity routes', 'A starter guide'],
                button: { text: 'Ask About a Sprint', link: email },
              },
              {
                title: 'Full Identity',
                meta: '£12,500',
                text: 'Six to eight weeks, the one most clients choose.',
                points: [
                  'Research and workshops',
                  'Logo, type and colour',
                  'Full guidelines',
                  'Launch assets',
                ],
                button: { text: 'Start a Project', link: pageLink('contact') },
              },
              {
                title: 'Design Partner',
                meta: '£3,200 a month',
                text: 'Two days a week for product teams.',
                points: ['Product and UX design', 'Weekly reviews', 'Three-month minimum'],
                button: { text: 'Ask About Retainers', link: email },
              },
            ],
            note: 'Prices exclude VAT. Website builds are quoted with my developer.',
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Sound like a fit?',
            body: 'Send me a few lines about the project and when you need it.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'Email Theo', link: email },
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
        'Start a brand or product design project with Theo Park in London. Send a short brief and get a reply with a rough fee and timeline within two days.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Start a project',
            heading: 'Tell me what you are making',
            body: 'A few lines is plenty. I reply within two working days with questions, a rough fee and when I could start.',
            items: [
              { icon: 'mail', title: 'Email', text: 'theo@theopark.co.uk' },
              { icon: 'phone', title: 'Phone', text: '07700 900 318' },
              { icon: 'map', title: 'Studio', text: '22 Mare Street, London E8 4RT' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Nadia Shah' },
              { title: 'Email', meta: 'email', text: 'you@company.co.uk' },
              {
                title: 'What you need',
                meta: 'select',
                text: 'Identity, product, website or print',
              },
              { title: 'Budget', meta: 'select', text: 'Under £5k, £5k to £15k, over £15k' },
              {
                title: 'The project',
                meta: 'textarea',
                text: 'What it is, who it is for and when you need it',
              },
            ],
            buttons: [{ text: 'Send the Brief' }],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Before you write',
            heading: 'Good to know',
            items: [
              {
                title: 'Do you work with start-ups?',
                text: 'Often. I can stage a brand sprint now and the full identity after your raise.',
              },
              {
                title: 'Do you work remotely?',
                text: 'Yes, with clients from Glasgow to Lisbon. Workshops are better in person if we can.',
              },
              {
                title: 'Who owns the work?',
                text: 'You do, in full, once the final invoice is paid. I ask only to show it here.',
              },
              {
                title: 'Can you just do a logo?',
                text: 'Rarely on its own. A logo without a system tends to cost you more later.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Rather talk it through?',
            body: 'Book a free twenty-minute call.',
            buttons: [{ text: 'Email to Book', link: email }],
          },
        },
      ],
    },
  ],
};
