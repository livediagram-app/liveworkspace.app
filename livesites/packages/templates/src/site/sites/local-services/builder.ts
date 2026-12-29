// A builder for extensions and renovations (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960418' };
const email = { kind: 'email' as const, email: 'quotes@ashdownbuild.co.uk' };

export const BUILDER_SITE: SiteTemplate = {
  id: 'builder',
  name: 'Ashdown Build',
  label: 'Builder or renovator',
  blurb:
    'A building firm with its services and guide costs, finished projects, how a job runs from survey to sign-off, and a quote form.',
  category: 'Local Services',
  keywords: [
    'builder',
    'building contractor',
    'extension',
    'loft conversion',
    'renovation',
    'kitchen extension',
    'garage conversion',
    'construction',
    'trades',
  ],
  theme: templateTheme({
    type: themeType('archivo', 'ibm-plex-sans', 800, 1.3, {
      headingUpper: true,
      headingTracking: -0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#1d252b',
      surface: '#28323a',
      text: '#eef1f3',
      muted: '#a9b4bc',
      accent: '#f2c230',
      'accent-ink': '#1a1f23',
    },
    dark: {
      background: '#12171b',
      surface: '#1c2329',
      text: '#eef1f3',
      muted: '#a0acb5',
      accent: '#f5c83f',
      'accent-ink': '#12171b',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Site Yellow',
  description:
    'Ashdown Build are builders in Derby for house extensions, loft and garage conversions and whole-house renovations, with fixed written quotes and our own trades.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Ashdown Build',
      buttons: [{ text: 'Get a Quote', link: pageLink('quote') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Ashdown Build',
      body: 'Extensions, conversions and renovations across Derby and south Derbyshire, since 2009.',
      note: '© 2026 Ashdown Build Ltd · Registered in England no. 06938214 · FMB member · TrustMark registered',
      items: [
        { title: 'Yard', text: 'Unit 3, Ashdown Yard, Raynesway\nDerby DE21 7BE' },
        { title: 'Office', text: 'Monday to Friday 7:30am to 5pm\nSite visits by appointment' },
        { title: 'Talk to Us', text: '01632 960 418\nquotes@ashdownbuild.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Builders in Derby for single and double storey extensions, loft and garage conversions and renovations. Fixed written quotes, our own trades, a ten-year guarantee.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Extensions and renovations, Derby',
            heading: 'Built by the people who priced it.',
            body: 'We are a team of fourteen: bricklayers, joiners, a plasterer and a site manager who answers his phone. We quote in writing, line by line, and the price you sign is the price you pay.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'See Our Projects', link: pageLink('projects') },
            ],
            image: {
              art: 'stack',
              alt: 'Courses of red brick rising on a new rear extension in Allestree, scaffolding behind',
            },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Checked and covered',
            heading: 'The paperwork that protects you',
            items: [
              { title: 'Federation of Master Builders' },
              { title: 'TrustMark registered' },
              { title: '10-year guarantee' },
              { title: '£10m public liability' },
              { title: 'Building Control signed off' },
              { title: 'CHAS accredited' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'What we build',
            heading: 'More room, without moving house.',
            body: 'Every job run by one site manager, from the first spade to Building Control’s completion certificate.',
            items: [
              {
                icon: 'home',
                title: 'Single and double storey extensions',
                text: 'Kitchen-diners, garden rooms and extra bedrooms, with steels, bifolds and rooflights. Most of our work.',
                image: {
                  art: 'grid',
                  alt: 'A finished kitchen extension with a long rooflight and grey aluminium bifold doors',
                },
              },
              {
                icon: 'layers',
                title: 'Loft conversions',
                text: 'Dormer and hip-to-gable lofts, usually in six to eight weeks.',
              },
              {
                icon: 'wrench',
                title: 'Garage conversions',
                text: 'A study, a gym or a bedroom in about four weeks.',
              },
              {
                icon: 'compass',
                title: 'Whole-house renovations',
                text: 'Walls out, rewires, new floors and plaster, for houses that need everything at once. We work round you or while you are away.',
                image: {
                  art: 'arches',
                  alt: 'A Victorian terrace in Derby stripped back to brick, mid-renovation',
                },
              },
            ],
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Recent projects',
            heading: 'Finished this year',
            body: 'Every one signed off by Building Control, and every client happy to show you round.',
            items: [
              {
                title: 'Kitchen extension, Allestree',
                meta: '2026 · 34 m² · 14 weeks',
                text: 'A 1960s semi opened up at the back into one long kitchen-diner, with a steel beam where the wall was and a vaulted rooflight over the table.',
                image: {
                  art: 'sun',
                  alt: 'Evening light through a vaulted rooflight over a dining table in an Allestree extension',
                },
              },
              {
                title: 'Dormer loft, Littleover',
                meta: '2026 · 2 bedrooms · 8 weeks',
                text: 'Two bedrooms and a shower room in a roof that held a water tank.',
                image: {
                  art: 'peaks',
                  alt: 'A rear dormer clad in dark grey, newly built on a Littleover semi',
                },
              },
              {
                title: 'Garage to study, Mickleover',
                meta: '2025 · 16 m² · 4 weeks',
                text: 'Insulated, plastered and wired, with a window where the door was.',
                image: {
                  art: 'grid',
                  alt: 'A converted garage, now a bright study with a desk under a new window',
                },
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2009',
            heading: 'Seventeen years of Derby houses',
            body: 'Most of our work comes from neighbours of people we have already built for.',
            items: [
              { title: '240', text: 'Extensions built' },
              { title: '14', text: 'Our own trades, no subcontracting' },
              { title: '92%', text: 'Finished on or before the date we gave' },
              { title: '10 yrs', text: 'Guarantee on every job' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Reviews',
            heading: 'From the people we built for',
            items: [
              {
                text: 'Gary rang us every Friday with where they were and what was next. The extension finished a week early and to the pound.',
                title: 'Sarah and Imran Qureshi',
                meta: 'Kitchen extension, Allestree',
                image: { art: 'portrait' },
              },
              {
                text: 'They found rotten joists when the ceiling came down. They showed us, priced it there and then, and did not touch it until we said yes.',
                title: 'Mark Hollis',
                meta: 'Renovation, Normanton',
                image: { art: 'portrait' },
              },
              {
                text: 'The site was swept every evening. With two kids and a dog in the house, that mattered more than anything.',
                title: 'Becky Lowe',
                meta: 'Loft conversion, Littleover',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Thinking of extending?',
            body: 'Book a free site visit. We will tell you honestly what it will cost, whether you need planning permission, and how soon we could start.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Call 01632 960 418', link: call },
            ],
            image: {
              art: 'peaks',
              alt: 'A new pitched roof on a side extension, the tiles just finished',
            },
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Ashdown Build services in Derby: single and double storey extensions, loft conversions, garage conversions, knock-throughs and whole-house renovations, with guide costs.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Services',
            heading: 'Extensions, lofts and the big jobs in between.',
            body: 'We work on homes within twenty miles of Derby. We do not take on more than six jobs at once, so the site manager is on your site every day.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'How We Work', link: pageLink('how') },
            ],
            image: {
              art: 'stack',
              alt: 'Pallets of blocks, timber and insulation boards stacked ready at the Ashdown yard',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Our main work',
            heading: 'What we build most',
            body: 'We can draw it too: our architectural technician prepares plans and Building Regulations drawings for £1,450.',
            items: [
              {
                icon: 'home',
                title: 'Extensions',
                text: 'Rear, side-return, wrap-around and two storey. We dig the footings, build the shell, fit the steels, roof it, and plaster and wire it ready for your kitchen. Most single storey extensions fall under permitted development; we will tell you at the first visit.',
                image: {
                  art: 'grid',
                  alt: 'A rear extension with a flat roof and three rooflights, nearly finished',
                },
              },
              {
                icon: 'layers',
                title: 'Loft conversions',
                text: 'Velux, dormer and hip-to-gable. New stairs that meet fire regulations, a steel floor, insulation to the latest standard, and a shower room if there is the head height.',
                image: {
                  art: 'peaks',
                  alt: 'A hip-to-gable loft conversion with scaffold still up, seen from the garden',
                },
              },
              {
                icon: 'compass',
                title: 'Renovations',
                text: 'Walls knocked through, rewiring, damp treatment, new floors, plaster and joinery. We co-ordinate every trade and keep one programme, so nothing waits on anything else.',
                image: {
                  art: 'arches',
                  alt: 'Two rooms knocked into one in a terrace, a new steel beam above the opening',
                },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Guide costs',
            heading: 'What jobs usually cost',
            body: 'Guides from our jobs in 2026, including VAT, for the building work up to plaster. Your written quote is fixed and specific to your house.',
            note: 'Kitchens, bathrooms and flooring are extra unless you ask us to supply them.',
            items: [
              {
                title: 'Single storey rear extension',
                meta: 'from £52,000',
                text: 'Around 20 m², flat roof with rooflights, bifold doors.',
              },
              {
                title: 'Double storey extension',
                meta: 'from £95,000',
                text: 'Kitchen below, bedroom and shower room above.',
              },
              {
                title: 'Dormer loft conversion',
                meta: 'from £48,000',
                text: 'One bedroom and a shower room.',
              },
              {
                title: 'Garage conversion',
                meta: 'from £18,500',
                text: 'Single garage to a habitable room.',
              },
              {
                title: 'Knock-through with steel',
                meta: 'from £4,800',
                text: 'Engineer’s calculations and Building Control included.',
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Also',
            heading: 'Smaller jobs we take on',
            body: 'Booked into gaps between bigger builds, usually within six weeks.',
            items: [
              {
                icon: 'wrench',
                title: 'Porches and canopies',
                text: 'Brick or oak-framed, from about £9,000.',
              },
              {
                icon: 'shield',
                title: 'Structural repairs',
                text: 'Lintels, cracked walls and failed bay windows, put right and certified.',
              },
              {
                icon: 'leaf',
                title: 'Garden walls and outbuildings',
                text: 'Brick walls, garden offices and workshops with power.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not sure what your job involves?',
            body: 'Describe it and we will tell you who you need and roughly what it costs.',
            buttons: [{ text: 'Get a Quote', link: pageLink('quote') }],
          },
        },
      ],
    },
    {
      key: 'projects',
      title: 'Projects',
      route: '/projects',
      description:
        'Extensions, loft conversions and renovations built by Ashdown Build across Derby: Allestree, Littleover, Mickleover, Darley Abbey, Duffield and more.',
      sections: [
        {
          variant: 'work.showcase',
          content: {
            eyebrow: 'Projects',
            heading: 'Houses we have made bigger',
            body: 'A few of the forty or so jobs we finish each year. Ask us and we will put you in touch with the owners.',
            items: [
              {
                title: 'Wrap-around extension, Darley Abbey',
                meta: '2026 · 46 m² · 18 weeks',
                text: 'A side return and rear extension joined into one L-shaped kitchen, living and utility space, with a glazed corner onto the garden.',
                image: {
                  art: 'grid',
                  alt: 'A glazed corner of a wrap-around extension in Darley Abbey, looking onto the lawn',
                },
              },
              {
                title: 'Victorian terrace renovation, Normanton',
                meta: '2025 · whole house · 22 weeks',
                text: 'Rewired, re-plastered and re-roofed, the back two rooms knocked through, and the original fireplaces and cornices kept.',
                image: {
                  art: 'arches',
                  alt: 'A restored fireplace in a renovated Normanton terrace, new plaster around it',
                },
              },
              {
                title: 'Two storey side extension, Duffield',
                meta: '2025 · 38 m² · 20 weeks',
                text: 'A double garage became a boot room and study, with a fourth bedroom and en suite above, brick-matched to the 1930s house.',
                image: {
                  art: 'stack',
                  alt: 'A two storey side extension in Duffield, its new brick matched to the original house',
                },
              },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'On site',
            heading: 'How they go up',
            items: [
              {
                image: { art: 'stack', alt: 'Footings poured and the first blocks laid' },
                title: 'Week two, footings',
              },
              {
                image: { art: 'grid', alt: 'Steel beams lifted into place across a new opening' },
                title: 'Steels in',
              },
              {
                image: { art: 'peaks', alt: 'Roof timbers going on a side extension' },
                title: 'The roof goes on',
              },
              {
                image: { art: 'sun', alt: 'Rooflights fitted, light pouring into the shell' },
                title: 'Rooflights fitted',
              },
              {
                image: { art: 'waves', alt: 'Fresh skim plaster drying on the new walls' },
                title: 'Plastered',
              },
              {
                image: { art: 'arches', alt: 'The finished kitchen extension handed over' },
                title: 'Handover day',
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Our 2026',
            heading: 'How last year went',
            items: [
              { title: '41', text: 'Jobs finished and signed off by Building Control' },
              { title: '38', text: 'Finished on or before the date in the contract' },
              { title: '£0', text: 'Charged above a signed quote without a written change' },
              { title: '4.9', text: 'Average from 186 reviews on TrustMark and Google' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want to see one in person?',
            body: 'We can arrange a visit to a finished job near you, with the owner’s blessing.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Email Us', link: email },
            ],
          },
        },
      ],
    },
    {
      key: 'how',
      title: 'How We Work',
      route: '/how-we-work',
      description:
        'How Ashdown Build runs a job: a free survey, a fixed written quote, a JCT contract, staged payments, a weekly update and Building Control sign-off.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'How we work',
            heading: 'No surprises, in writing, from day one.',
            body: 'Building work goes wrong when nobody wrote it down. So we write everything down: the quote, the contract, the programme, every change and what it costs.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Call 01632 960 418', link: call },
            ],
            image: {
              art: 'grid',
              alt: 'Site manager Gary Ashdown going through a printed programme with a client at their kitchen table',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'The process',
            heading: 'Four stages, one site manager',
            body: 'The same person is with you from the first visit to the last snag.',
            items: [
              {
                title: 'Visit and quote',
                text: 'Free, within a week of your call. A written quote follows in ten working days.',
              },
              {
                title: 'Drawings and approval',
                text: 'Plans, planning or permitted development, Building Regulations and party wall notices.',
              },
              {
                title: 'Contract and programme',
                text: 'A JCT homeowner contract and a week-by-week plan with a start and finish date.',
              },
              {
                title: 'Build and sign-off',
                text: 'Weekly updates every Friday, then Building Control’s certificate and your guarantee.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'Paying',
            heading: 'You pay for work done, never in advance of it.',
            body: 'There is no big deposit. We invoice in stages as each one is finished: footings, shell, roof, first fix, plaster and completion. Each stage is on your contract before we start, with its price.\n\nYou keep back 5% for three months and pay it after our snagging visit. If something changes on site, we price it in writing and wait for your yes.',
            buttons: [{ text: 'Ask About Payments', link: email }],
            image: {
              art: 'portrait',
              alt: 'Lisa Ashdown, who runs the office and the accounts',
            },
          },
        },
        {
          variant: 'team.split',
          content: {
            eyebrow: 'Who you will see',
            heading: 'The people on your job',
            body: 'All employed by us, all with CSCS cards, and most of them have been with us for over five years.',
            items: [
              {
                title: 'Gary Ashdown',
                meta: 'Founder and site manager',
                image: { art: 'portrait' },
              },
              {
                title: 'Lisa Ashdown',
                meta: 'Office, quotes and accounts',
                image: { art: 'portrait' },
              },
              { title: 'Tomasz Nowak', meta: 'Lead bricklayer', image: { art: 'portrait' } },
              { title: 'Dean Fox', meta: 'Joiner and roofer', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'What people ask before they sign',
            body: 'If yours is not here, ring Lisa in the office.',
            buttons: [{ text: 'Call the Office', link: call }],
            items: [
              {
                title: 'Do I need planning permission?',
                text: 'Many single storey rear extensions up to 3 m (6 m with prior approval) do not. Lofts often do not. We check at the first visit and handle the application if you do.',
              },
              {
                title: 'Can we stay in the house?',
                text: 'Usually, yes. We keep the old back wall up until the new room is watertight, so you only lose your kitchen for two to three weeks.',
              },
              {
                title: 'How soon can you start?',
                text: 'We are booking starts from about four months ahead. Drawings and approvals often take that long anyway.',
              },
              {
                title: 'What about the neighbours?',
                text: 'We serve the party wall notices, knock on doors before we start and give them our number.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Ready to talk about your house?',
            body: 'A site visit costs nothing and commits you to nothing.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Call 01632 960 418', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'quote',
      title: 'Get a Quote',
      route: '/quote',
      description:
        'Ask Ashdown Build for a free site visit and a fixed written quote for an extension, loft conversion, garage conversion or renovation in Derby.',
      sections: [
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Get a quote',
            heading: 'Book a free site visit',
            body: 'Tell us about your house and what you have in mind. Lisa will ring you within two working days to book Gary in.',
            note: 'Monday to Friday, 7:30am to 5pm. We only use your details to arrange your quote.',
            items: [
              { icon: 'phone', title: 'Office', text: '01632 960 418' },
              { icon: 'mail', title: 'Email', text: 'quotes@ashdownbuild.co.uk' },
              {
                icon: 'map',
                title: 'Yard',
                text: 'Unit 3, Ashdown Yard, Raynesway, Derby DE21 7BE',
              },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Chris Holland' },
              { title: 'Phone', meta: 'text', text: '07700 900 562' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Postcode', meta: 'text', text: 'DE22 2BT' },
              {
                title: 'What would you like built?',
                meta: 'textarea',
                text: 'Rear kitchen extension, about 5 m by 4 m, no plans yet',
              },
              { title: 'When would you like to start?', meta: 'text', text: 'Spring 2027' },
            ],
            buttons: [{ text: 'Request a Site Visit' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'What happens next',
            heading: 'After you send this',
            items: [
              {
                title: 'Do you charge for the visit or the quote?',
                text: 'No. Both are free. Drawings, if you need them, are £1,450 and are yours to keep whoever builds.',
              },
              {
                title: 'How detailed is the quote?',
                text: 'Every stage and item is priced, from skip hire to sockets. Provisional sums are marked clearly, with what they depend on.',
              },
              {
                title: 'How long is a quote valid?',
                text: 'Ninety days. After that we check material prices and confirm or update it in writing.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Rather just talk?',
            body: 'Ring the office and Lisa will take the details over the phone.',
            buttons: [{ text: 'Call 01632 960 418', link: call }],
          },
        },
      ],
    },
  ],
};
