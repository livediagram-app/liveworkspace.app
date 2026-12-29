// An architecture practice's portfolio (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const studio = { kind: 'email' as const, email: 'studio@quarryandlane.co.uk' };

export const ARCHITECT_SITE: SiteTemplate = {
  id: 'architect',
  name: 'Quarry & Lane',
  label: 'Architecture studio',
  blurb:
    'An architecture or design studio’s portfolio, with selected projects, the studio and its people, and a way to get in touch.',
  category: 'Creative',
  keywords: [
    'architect',
    'architecture',
    'studio',
    'portfolio',
    'interiors',
    'design practice',
    'projects',
  ],
  theme: 'gallery',
  description:
    'Quarry & Lane is an architecture practice in Glasgow building homes, housing and cultural buildings in stone, timber and light.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Quarry & Lane',
      buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'Quarry & Lane',
      body: 'Architects in Glasgow since 2011.',
      note: '© 2026 Quarry & Lane Architects Ltd · RIAS Chartered Practice',
      items: [
        { title: 'Studio', text: '3 Mason’s Yard\nGlasgow G40 1DA' },
        { title: 'Contact', text: 'studio@quarryandlane.co.uk\n0141 496 0285' },
        { title: 'Elsewhere', text: 'Newsletter, twice a year\nStudio open days' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Quarry & Lane designs homes, housing and cultural buildings across Scotland. A practice of eleven architects in Glasgow’s East End.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Architects, Glasgow',
            heading: 'Quiet buildings for busy lives.',
            body: 'We design homes, housing and cultural buildings that are calm to be in, built from stone, timber and daylight, and made to last a hundred years.',
            buttons: [
              { text: 'See the Work', link: pageLink('work') },
              { text: 'About the Studio', link: pageLink('studio') },
            ],
            image: { art: 'arches', alt: 'Light falling through a row of stone arches' },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Selected projects',
            heading: 'Recent work',
            body: 'Three buildings finished in the last two years.',
            items: [
              {
                title: 'Dalmarnock Library',
                meta: '2026 · Civic',
                text: 'A tenement corner made into a library, with a reading room that looks onto the Clyde.',
                image: { art: 'stack', alt: 'Tall shelves in the Dalmarnock Library reading room' },
                link: pageLink('work'),
              },
              {
                title: 'House at Ardtornish',
                meta: '2025 · Home',
                text: 'A low stone house on a sea loch, sheltered from the west wind by its own walls.',
                image: { art: 'peaks', alt: 'The house at Ardtornish low against the hills' },
                link: pageLink('work'),
              },
              {
                title: 'Barrowland Close',
                meta: '2024 · Housing',
                text: 'Thirty-two homes for a housing co-operative around a shared garden court.',
                image: {
                  art: 'grid',
                  alt: 'Deck-access windows around the Barrowland Close court',
                },
                link: pageLink('work'),
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Approach',
            heading: 'We start with how a place feels at seven in the morning.',
            body: 'Before we draw, we spend time on site at different hours and in different weather. Where does the light arrive first? Where would you want to sit?\n\nThen we design with as few materials as we can, chosen to age well and to be mended rather than replaced.',
            buttons: [{ text: 'How We Work', link: pageLink('studio') }],
            image: { art: 'sun', alt: 'Morning light on a lime-washed wall' },
          },
        },
        {
          variant: 'logos.band',
          content: {
            eyebrow: 'Clients we have built with',
            items: [
              { title: 'Glasgow Libraries' },
              { title: 'Calton Housing Co-op' },
              { title: 'Clyde Arts Trust' },
              { title: 'Morvern Estate' },
              { title: 'Riverside Schools' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Have a site, a building or a brief?',
            body: 'We take on eight to ten projects a year. Tell us about yours and we will reply within a week.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See the Work', link: pageLink('work') },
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
        'Projects by Quarry & Lane: libraries, homes, co-operative housing and arts buildings across Glasgow and the west of Scotland.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Work',
            heading: 'Fifteen years, sixty buildings, one way of working.',
            body: 'A selection of finished projects, from a two-room bothy to a public library. Each one began with a walk around the site.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'Meet the Studio', link: pageLink('studio') },
            ],
            image: { art: 'peaks', alt: 'A stone house set against the hills' },
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Built',
            heading: 'Selected projects',
            body: 'Photographs by the people who live and work in them, wherever we can.',
            items: [
              {
                title: 'Dalmarnock Library',
                meta: '2026 · Civic',
                text: 'Reading room, children’s floor and a café on the riverside.',
                image: { art: 'arches' },
              },
              {
                title: 'House at Ardtornish',
                meta: '2025 · Home',
                text: 'Three bedrooms, one long window and a wall of local whinstone.',
                image: { art: 'peaks' },
              },
              {
                title: 'Barrowland Close',
                meta: '2024 · Housing',
                text: 'Thirty-two co-operative homes with deck access and a garden court.',
                image: { art: 'grid' },
              },
              {
                title: 'Tollcross Print Studios',
                meta: '2023 · Arts',
                text: 'A former tram depot turned into studios for forty printmakers.',
                image: { art: 'stripes' },
              },
              {
                title: 'Bothy at Glen Etive',
                meta: '2022 · Retreat',
                text: 'Two rooms, a stove and a roof that sheds a Highland winter.',
                image: { art: 'waves' },
              },
              {
                title: 'Shawlands Nursery',
                meta: '2021 · Education',
                text: 'Low windows, timber floors and a garden that runs right up to the classroom.',
                image: { art: 'leaf' },
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Details',
            heading: 'Close up',
            items: [
              {
                image: { art: 'stack', alt: 'Hand-laid whinstone wall' },
                title: 'Whinstone, Ardtornish',
              },
              {
                image: { art: 'stripes', alt: 'Larch cladding weathering to silver' },
                title: 'Larch, Glen Etive',
              },
              {
                image: { art: 'arches', alt: 'Brick arches in the library reading room' },
                title: 'Reading room arches',
              },
              {
                image: { art: 'rings', alt: 'A spiral stair from below' },
                title: 'The stair, Tollcross',
              },
              {
                image: { art: 'sun', alt: 'A rooflight over a kitchen table' },
                title: 'Rooflight, Barrowland Close',
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Archive',
            heading: 'Earlier projects',
            body: 'Every building since we opened the studio.',
            items: [
              {
                title: 'Dennistoun Terrace',
                meta: '2020 · Home',
                text: 'Four storeys of a sandstone terrace, opened up from top to bottom.',
              },
              {
                title: 'Kelvin Walkway Pavilion',
                meta: '2019 · Public',
                text: 'A shelter and café on the riverside path.',
              },
              {
                title: 'Cumbrae Boathouse',
                meta: '2018 · Leisure',
                text: 'Storage for twelve boats, with a room above for the club.',
              },
              {
                title: 'Calton Mews',
                meta: '2016 · Housing',
                text: 'Eight homes on a former coal yard.',
              },
              {
                title: 'Studio for a Potter',
                meta: '2013 · Workplace',
                text: 'A kiln room and a north-lit studio in a garden in Bearsden.',
              },
              {
                title: 'Mason’s Yard',
                meta: '2011 · Our studio',
                text: 'Our own first project: the loft above a stonemason’s yard.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Something in mind?',
            body: 'Homes, housing, schools and places for the arts. Write to us about your site.',
            buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'studio',
      title: 'Studio',
      route: '/studio',
      description:
        'The Quarry & Lane studio: eleven architects and designers above a stonemason’s yard in Glasgow, and how we take a project from first visit to handover.',
      sections: [
        {
          variant: 'text.image',
          content: {
            eyebrow: 'The studio',
            heading: 'Eleven of us, above a stonemason’s yard.',
            body: 'Isla Quarry and Euan Lane founded the practice in 2011 in the loft above the yard where we still work. You can hear the chisels most mornings, which keeps us honest about materials.\n\nWe are small enough that the person who draws your building is the person who visits the site.',
            buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
            image: { art: 'stack', alt: 'Drawings pinned up across the studio wall' },
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Since 2011',
            heading: 'The practice in numbers',
            items: [
              { title: '62', text: 'Buildings finished' },
              { title: '11', text: 'People in the studio' },
              { title: '4', text: 'RIAS awards' },
              { title: '38%', text: 'Of our work is housing for co-operatives' },
            ],
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'People',
            heading: 'Who you will work with',
            body: 'Every project has a director and a project architect from the first visit to the last snag.',
            items: [
              {
                title: 'Isla Quarry',
                meta: 'Director',
                text: 'Leads our housing and civic work. Swims in the loch all year round.',
                image: { art: 'portrait' },
              },
              {
                title: 'Euan Lane',
                meta: 'Director',
                text: 'Leads homes and retreats. Has opinions about windows.',
                image: { art: 'portrait' },
              },
              {
                title: 'Nadia Farouk',
                meta: 'Associate architect',
                text: 'Ran the Dalmarnock Library from competition to opening day.',
                image: { art: 'portrait' },
              },
              {
                title: 'Callum Reid',
                meta: 'Architect',
                text: 'Timber, low energy and anything to do with roofs.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'How we work',
            heading: 'From first visit to handover',
            body: 'Every project follows the same four stages, at its own pace.',
            items: [
              {
                icon: 'compass',
                title: 'Listen',
                text: 'Two visits to the site and a long conversation about how you live or work.',
              },
              {
                icon: 'pen',
                title: 'Draw',
                text: 'Sketches and models, then drawings for planning and building warrant.',
              },
              {
                icon: 'layers',
                title: 'Detail',
                text: 'Every junction and material chosen, priced and agreed with you.',
              },
              {
                icon: 'check',
                title: 'Build',
                text: 'We are on site every fortnight until the last door is hung.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Clients',
            heading: 'In their words',
            items: [
              {
                text: 'They found light in a building everyone else had given up on.',
                title: 'Morag Linton',
                meta: 'Glasgow Libraries',
                image: { art: 'portrait' },
              },
              {
                text: 'Our members helped design their own homes. Nobody else even offered.',
                title: 'Kenny Dunlop',
                meta: 'Calton Housing Co-op',
                image: { art: 'portrait' },
              },
              {
                text: 'The house sits in the landscape as if it was always there.',
                title: 'Anna and Peter Graham',
                meta: 'House at Ardtornish',
                image: { art: 'portrait' },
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
        'Contact Quarry & Lane Architects in Glasgow about a new home, housing, a school or a cultural building. We reply within a week.',
      sections: [
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Contact',
            heading: 'Tell us about your site.',
            body: 'A few lines, a location and a rough budget are plenty to start. We reply to every enquiry within a week.',
            items: [
              { icon: 'map', title: 'Studio', text: '3 Mason’s Yard, Glasgow G40 1DA' },
              { icon: 'mail', title: 'Email', text: 'studio@quarryandlane.co.uk' },
              { icon: 'phone', title: 'Phone', text: '0141 496 0285' },
            ],
            image: { art: 'stack', alt: 'The stonemason’s yard below the studio' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Rhona MacLeod' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Where is the site?', meta: 'text', text: 'Town or postcode' },
              {
                title: 'About the project',
                meta: 'textarea',
                text: 'What you want to build, and roughly when',
              },
            ],
            buttons: [{ text: 'Email the Studio', link: studio }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before you write',
            heading: 'Questions we are often asked',
            items: [
              {
                title: 'Do you take on small projects?',
                text: 'Yes, a few each year, if the site or the brief is interesting. An extension can be as rewarding as a library.',
              },
              {
                title: 'Where do you work?',
                text: 'Mostly in Glasgow and the west of Scotland, and further for the right building.',
              },
              {
                title: 'How are your fees set?',
                text: 'As a fixed fee for each stage, agreed before we start. A first site visit costs £450 and is credited if we go on together.',
              },
              {
                title: 'Can you recommend builders?',
                text: 'We tender every project, but we can introduce you to contractors we have worked with for years.',
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the studio',
            heading: 'Euan Lane, director',
            body: 'The best brief we were ever given was one line: make it somewhere we will want to stay.',
            buttons: [],
            image: { art: 'portrait', alt: 'Euan Lane in the studio' },
          },
        },
      ],
    },
  ],
};
