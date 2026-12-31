// Each kind's sample content (docs/specs/030-site/section-library.md "Content"): the words a fresh section shows
// until a person writes their own. Real sentences for one believable studio, never lorem ipsum, so a library preview
// reads as a section of a real site. Pure data.
import type { SectionKind } from '@livesites/design/site';
import type { SectionContent } from './section-content';

export const SECTION_SAMPLES: Partial<Record<SectionKind, SectionContent>> = {
  header: {
    brand: 'Fieldwork',
    buttons: [{ text: 'Get in Touch', link: { kind: 'url', url: '/contact' } }],
  },
  hero: {
    eyebrow: 'Design and build studio, Leeds',
    heading: 'Buildings that people are glad to walk into.',
    body: 'We design homes, schools and small civic buildings with the people who will use them, then stay on site until the last door closes softly.',
    buttons: [{ text: 'See Our Work' }, { text: 'How We Work' }],
    image: { art: 'arches', alt: 'Arched brick openings in warm light' },
  },
  features: {
    eyebrow: 'How we work',
    heading: 'Small team, whole job, no hand-offs.',
    body: 'The people who draw your building are the people who stand on site with the builder.',
    items: [
      {
        icon: 'pen',
        title: 'Drawn with you',
        text: 'Three open workshops before a single plan is fixed, so the brief is yours, not ours.',
      },
      {
        icon: 'leaf',
        title: 'Low carbon by default',
        text: 'Timber frames, lime plaster and reclaimed brick wherever the budget allows.',
      },
      {
        icon: 'clock',
        title: 'On site every week',
        text: 'A weekly visit and a written note, from the first dig to handover day.',
      },
      {
        icon: 'shield',
        title: 'Fixed fees',
        text: 'One fee agreed at the start, staged with the work, never a surprise invoice.',
      },
    ],
  },
  work: {
    eyebrow: 'Selected work',
    heading: 'Recent buildings',
    body: 'Twelve years of projects across Yorkshire, from a two-room studio to a primary school.',
    items: [
      {
        title: 'Headingley Library',
        meta: '2025 · Civic',
        text: 'A Victorian reading room opened up, with a new children\u2019s wing in oak.',
        image: { art: 'arches' },
      },
      {
        title: 'Calder Valley House',
        meta: '2024 · Home',
        text: 'A family house cut into a hillside, heated by the ground beneath it.',
        image: { art: 'peaks' },
      },
      {
        title: 'Kirkstall Primary',
        meta: '2023 · School',
        text: 'Eight classrooms around a courtyard garden the children planted.',
        image: { art: 'grid' },
      },
      {
        title: 'Granary Wharf Studios',
        meta: '2022 · Workplace',
        text: 'A grain store turned into twenty workshops for makers.',
        image: { art: 'stripes' },
      },
    ],
  },
  text: {
    eyebrow: 'Our story',
    heading: 'We started with one kitchen extension and a borrowed van.',
    body: 'Twelve years later there are nine of us, and we still take on small jobs alongside the large ones. A good porch teaches you as much as a school does.\n\nWe work within an hour of Leeds so we can be on site when it matters, and we only take on as much as we can visit every week.',
    buttons: [{ text: 'Meet the Team' }],
    image: { art: 'portrait', alt: 'The studio at work' },
  },
  gallery: {
    eyebrow: 'On site',
    heading: 'Work in progress',
    items: [
      { image: { art: 'arches', alt: 'Brick arches going up' }, title: 'Arches, week nine' },
      { image: { art: 'grid', alt: 'Timber frame from above' }, title: 'The frame from above' },
      { image: { art: 'waves', alt: 'Lime plaster detail' }, title: 'Lime plaster' },
      { image: { art: 'sun', alt: 'Evening light in the courtyard' }, title: 'Courtyard at six' },
      { image: { art: 'leaf', alt: 'The children\u2019s garden' }, title: 'The garden, planted' },
      { image: { art: 'stack', alt: 'Reclaimed bricks stacked' }, title: 'Reclaimed brick' },
    ],
  },
  video: {
    eyebrow: 'Watch',
    heading: 'Two years on one street, in four minutes.',
    body: 'We filmed the Mill Lane houses from the first dig to the day the keys were handed over.',
    buttons: [{ text: 'See the Project' }, { text: 'All Films' }],
    image: { art: 'arches', alt: 'Brick arches on Mill Lane', media: 'video' },
    items: [
      { meta: '0:00', title: 'The empty yard', text: 'What was there before.' },
      { meta: '1:05', title: 'Walls going up', text: 'Lime, brick and a wet spring.' },
      { meta: '2:20', title: 'The first roof', text: 'A crane, a street party, a roof.' },
      { meta: '3:32', title: 'Moving in', text: 'Six families, one long table.' },
      {
        meta: '4 min',
        title: 'Two years on one street',
        text: 'The whole build, start to keys.',
        image: { art: 'arches', media: 'video' },
      },
      {
        meta: '9 min',
        title: 'Laying lime',
        text: 'Why the walls can breathe.',
        image: { art: 'stack', media: 'video' },
      },
      {
        meta: '6 min',
        title: 'Up on the roof',
        text: 'Slate from the old mill, twice used.',
        image: { art: 'peaks', media: 'video' },
      },
      {
        meta: '12 min',
        title: 'The first winter',
        text: 'Four families on living there.',
        image: { art: 'sun', media: 'video' },
      },
    ],
  },
  embed: {
    eyebrow: 'Live',
    heading: 'See where the build is today.',
    body: 'The same plan our site team works from, always as it is now.',
    buttons: [{ text: 'Ask a Question' }],
    image: { art: 'grid', alt: 'The build plan', media: 'embed' },
    items: [
      {
        title: 'The plan',
        text: 'What is on this week, and what is next.',
        image: { art: 'grid', media: 'embed' },
      },
      {
        title: 'The drawings',
        text: 'Every sheet the builders have.',
        image: { art: 'waves', media: 'embed' },
      },
      {
        title: 'Book a visit',
        text: 'Saturdays, hard hats lent.',
        image: { art: 'leaf', media: 'embed' },
      },
    ],
  },
  testimonials: {
    eyebrow: 'Kind words',
    heading: 'What clients say',
    items: [
      {
        text: 'They listened for three months before they drew a line, and it shows in every room.',
        title: 'Amara Okafor',
        meta: 'Head teacher, Kirkstall Primary',
        image: { art: 'portrait' },
      },
      {
        text: 'On budget, two weeks early, and the builder asked to work with them again.',
        title: 'Tom Whitfield',
        meta: 'Homeowner, Calder Valley',
        image: { art: 'portrait' },
      },
      {
        text: 'The library is full every Saturday. That is the only review that matters.',
        title: 'Priya Shah',
        meta: 'Leeds Libraries',
        image: { art: 'portrait' },
      },
    ],
  },
  team: {
    eyebrow: 'The studio',
    heading: 'Nine people, one room',
    body: 'Architects, a structural engineer and a site manager who has seen everything twice.',
    items: [
      { title: 'Ruth Lowe', meta: 'Founding architect', image: { art: 'portrait' } },
      { title: 'Kwame Okafor', meta: 'Founding architect', image: { art: 'portrait' } },
      { title: 'Hana Ito', meta: 'Structural engineer', image: { art: 'portrait' } },
      { title: 'Dev Patel', meta: 'Site manager', image: { art: 'portrait' } },
    ],
  },
  // Prices are the one sample that is a placeholder, never a figure: a library preview or a fresh section must not
  // put a price in a currency the site does not use, or one the person did not set (section-library.md "Content").
  pricing: {
    eyebrow: 'Pricing',
    heading: 'Clear prices, agreed up front',
    body: 'Say what each option includes and what it costs, so nobody has to ask.',
    items: [
      {
        title: 'Starter',
        meta: 'Price',
        text: 'What the first option includes.',
        points: ['One thing it includes', 'Another thing it includes', 'A third thing'],
        button: { text: 'Choose Starter' },
      },
      {
        title: 'Standard',
        meta: 'Price',
        text: 'What most people choose, and why.',
        points: ['Everything in Starter', 'One thing it adds', 'Another thing it adds'],
        button: { text: 'Choose Standard' },
      },
      {
        title: 'Complete',
        meta: 'Price',
        text: 'Everything, for the biggest jobs.',
        points: ['Everything in Standard', 'One thing it adds', 'Another thing it adds'],
        button: { text: 'Choose Complete' },
      },
    ],
  },
  faq: {
    eyebrow: 'Questions',
    heading: 'Before you call',
    items: [
      {
        title: 'Do you take on small projects?',
        text: 'Yes. A porch or a loft teaches us as much as a school, and we keep room for a few each year.',
      },
      {
        title: 'How far do you travel?',
        text: 'Within an hour of Leeds, so we can be on site every week.',
      },
      {
        title: 'Can you recommend builders?',
        text: 'We tender every job, but we can introduce you to builders we have worked with for years.',
      },
      {
        title: 'How long does planning take?',
        text: 'Usually eight to thirteen weeks from submission. We handle every letter.',
      },
    ],
  },
  contact: {
    eyebrow: 'Get in touch',
    heading: 'Tell us about your building',
    body: 'A paragraph is plenty. We reply within two working days.',
    items: [
      { icon: 'map', title: 'Studio', text: '14 Mill Lane, Leeds LS6 2EB' },
      { icon: 'mail', title: 'Email', text: 'hello@fieldwork.studio' },
      { icon: 'phone', title: 'Phone', text: '0113 496 0213' },
    ],
    fields: [
      { title: 'Your name', meta: 'text', text: 'Sam Whitfield' },
      { title: 'Email', meta: 'email', text: 'you@example.com' },
      { title: 'About the project', meta: 'textarea', text: 'Where, what and roughly when' },
    ],
    buttons: [{ text: 'Send Message' }],
  },
  cta: {
    heading: 'Have a building in mind?',
    body: 'Book a feasibility visit and we will tell you honestly what is possible.',
    buttons: [{ text: 'Book a Visit' }, { text: 'Call the Studio' }],
  },
  // Invented names, each with a built-in mark, so the gallery and a new section show a logo cloud.
  logos: {
    eyebrow: 'Clients and partners',
    items: [
      { title: 'Northfold', image: { mark: 'orbit' } },
      { title: 'Halden', image: { mark: 'summit' } },
      { title: 'Millrace', image: { mark: 'bloom' } },
      { title: 'Oakbank', image: { mark: 'strata' } },
      { title: 'Calder', image: { mark: 'tide' } },
      { title: 'Kestrel', image: { mark: 'hexa' } },
    ],
  },
  stats: {
    eyebrow: 'Since 2014',
    heading: 'Twelve years in numbers',
    items: [
      { title: '86', text: 'Buildings finished' },
      { title: '9', text: 'People in the studio' },
      { title: '41%', text: 'Less embodied carbon than average' },
      { title: '2', text: 'RIBA Yorkshire awards' },
    ],
  },
  concept: {
    eyebrow: 'How a project runs',
    heading: 'From first sketch to the last door',
    body: 'Every building goes the same way: the same steps, the same people, no surprises.',
  },
  footer: {
    brand: 'Fieldwork',
    body: 'A design and build studio in Leeds, working within an hour of the city.',
    note: '\u00a9 2026 Fieldwork Studio Ltd',
    items: [
      { title: 'Studio', text: '14 Mill Lane\nLeeds LS6 2EB' },
      { title: 'Contact', text: 'hello@fieldwork.studio\n0113 496 0213' },
      { title: 'Follow', text: 'Instagram\nNewsletter' },
    ],
  },
  // Connected kinds: a heading of the section's own; what it shows comes from the source.
  articles: { eyebrow: 'Journal', heading: 'Notes from the Studio' },
  docs: {},
  form: {},
  design: { heading: 'Selected Work' },
};
