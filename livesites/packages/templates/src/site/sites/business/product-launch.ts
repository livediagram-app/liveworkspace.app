// A hardware product's launch site (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const orders = { kind: 'email' as const, email: 'preorder@halolamp.co.uk' };
const hello = { kind: 'email' as const, email: 'hello@halolamp.co.uk' };

export const PRODUCT_LAUNCH_SITE: SiteTemplate = {
  id: 'product-launch',
  name: 'Halo Lamp',
  label: 'Product launch',
  blurb:
    'A launch site for a new product with its design story, full specifications, press quotes and pre-orders with a delivery date.',
  category: 'Business',
  keywords: [
    'product launch',
    'pre-order',
    'hardware',
    'gadget',
    'crowdfunding',
    'kickstarter',
    'lamp',
  ],
  theme: templateTheme({
    type: themeType('instrument-serif', 'inter', 400, 1.618, {
      headingTracking: -0.025,
      baseSize: 17,
    }),
    palette: {
      background: '#0e0c0a',
      surface: '#1a1613',
      text: '#f4ede4',
      muted: '#b0a597',
      accent: '#ffb547',
      'accent-ink': '#0e0c0a',
    },
    dark: {
      background: '#070605',
      surface: '#13100d',
      text: '#f4ede4',
      muted: '#a89d90',
      accent: '#ffbf5e',
      'accent-ink': '#070605',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Amber Glow',
  description:
    'Halo is a cordless table lamp turned from British ash, with a warm light that dims like a candle and runs for 40 hours on a charge. Designed in Sheffield. Pre-orders ship from March 2027.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Halo',
      buttons: [{ text: 'Pre-order £149', link: pageLink('preorder') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Halo',
      body: 'Designed and assembled at Kelham Island, Sheffield, by Halo Lamp Ltd.',
      note: '© 2026 Halo Lamp Ltd · 3 Ball Street, Sheffield S3 8DB · Company no. 14928113',
      items: [
        { title: 'Pre-orders', text: 'preorder@halolamp.co.uk' },
        { title: 'Press', text: 'hello@halolamp.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Meet Halo, a cordless lamp of British ash and warm light that dims like a candle and lasts 40 hours on one charge. Pre-order now for delivery from March 2027.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Pre-orders open · Ships March 2027',
            heading: 'Light that feels like the end of the day.',
            body: 'Halo is a cordless table lamp turned from British ash, with a glow as warm as candlelight and no flicker, glare or cable. Carry it to the table, the bath or the garden, and it lasts all week.',
            buttons: [
              { text: 'Pre-order £149', link: pageLink('preorder') },
              { text: 'The Design Story', link: pageLink('design') },
            ],
            image: {
              art: 'stack',
              alt: 'A Halo lamp glowing amber on a dark dining table, a glass of wine beside it',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Why we made it',
            heading: 'Most lamps light a room. Halo lights an evening.',
            body: 'We wanted the soft, low light of a candle without the smoke or the worry, in something beautiful enough to leave on the table when it is off. It took three years and forty-one prototypes.',
            buttons: [],
            image: { art: 'rings', alt: 'The ring of light Halo casts on a tabletop' },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Three ideas',
            heading: 'What makes it Halo',
            body: 'Small things, done carefully.',
            items: [
              {
                icon: 'sparkles',
                title: 'A warmer light',
                text: '2,200 K at full brightness, falling to a 1,800 K ember as it dims, like a flame burning down.',
              },
              {
                icon: 'zap',
                title: 'Forty hours, no cord',
                text: 'A week of evenings on one charge, then two hours on its dock.',
              },
              {
                icon: 'leaf',
                title: 'Made to last',
                text: 'Ash from Yorkshire woodland, an aluminium core and a battery you can replace yourself.',
              },
            ],
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Halo at home',
            heading: 'Wherever the evening goes',
            items: [
              {
                image: {
                  art: 'sun',
                  alt: 'Halo on a long table at a dinner party, faces lit warmly',
                },
                title: 'Dinner, longer',
              },
              {
                image: { art: 'waves', alt: 'Halo on the edge of a bath beside folded towels' },
                title: 'The bath',
              },
              {
                image: { art: 'leaf', alt: 'Halo on a garden bench at dusk' },
                title: 'The garden',
              },
              {
                image: { art: 'stack', alt: 'Halo on a bedside table next to a pile of books' },
                title: 'Bedside',
              },
              {
                image: { art: 'arches', alt: 'Two Halos in a window, the street dark outside' },
                title: 'The window',
              },
            ],
          },
        },
        {
          variant: 'stats.spotlight',
          content: {
            eyebrow: 'In numbers',
            heading: 'Small lamp, long evenings',
            items: [
              { title: '40 hrs', text: 'Of light on a single charge, on its lowest glow' },
              { title: '1,800 K', text: 'Warmest setting, the colour of a candle' },
              { title: '640 g', text: 'Light enough to carry in one hand' },
              { title: '5 yrs', text: 'Guarantee, battery included' },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Early reviews',
            heading: 'From the first people to live with it',
            items: [
              {
                text: 'The nicest light I have had on my table, and the first rechargeable lamp that does not look like a gadget.',
                title: 'Homes Quarterly',
                meta: 'Design editor’s pick, winter 2026',
              },
              {
                text: 'We have stopped lighting candles. Halo does the job without the wax all over the tablecloth.',
                title: 'Imogen & Will',
                meta: 'Prototype testers, Bath',
              },
              {
                text: 'Beautifully made, properly repairable and honest about it. More of this, please.',
                title: 'The Repair Review',
                meta: 'Four and a half stars',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'The first 2,000 ship in March 2027.',
            body: 'Pre-order today for £149, £30 less than the price in shops. Pay a £30 deposit now and the rest when it ships.',
            buttons: [
              { text: 'Pre-order Halo', link: pageLink('preorder') },
              { text: 'See the Specs', link: pageLink('specs') },
            ],
          },
        },
      ],
    },
    {
      key: 'design',
      title: 'Design',
      route: '/design',
      description:
        'The design story of Halo: three years and forty-one prototypes in a Sheffield workshop, from a candle on a kitchen table to a lamp of British ash and warm light.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'The design story',
            heading: 'It started with a candle that kept going out.',
            body: 'In the winter of 2023, Esme Calder was trying to make a long Sunday dinner last in a draughty Sheffield terrace. The candles kept blowing out and the ceiling light was too harsh. She went to the workshop on Monday and started sketching.',
            buttons: [
              { text: 'Pre-order Halo', link: pageLink('preorder') },
              { text: 'See the Specs', link: pageLink('specs') },
            ],
            image: {
              art: 'portrait',
              alt: 'Esme Calder sketching at a workbench in the Kelham Island workshop',
            },
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'Forty-one prototypes',
            heading: 'From sketch to lamp',
            items: [
              {
                image: { art: 'grid', alt: 'Pencil sketches of lamp shapes pinned to a wall' },
                title: 'Spring 2024: two hundred sketches, one shape',
              },
              {
                image: { art: 'stack', alt: 'A row of 3D-printed prototype lamps' },
                title: 'Autumn 2024: printed shells to find the size',
              },
              {
                image: { art: 'rings', alt: 'An ash blank spinning on a wood lathe' },
                title: 'Spring 2025: the first turned in ash',
              },
              {
                image: { art: 'sun', alt: 'Testing light colour against a real candle' },
                title: 'Winter 2025: tuning the light against a flame',
              },
              {
                image: { art: 'arches', alt: 'The final Halo on the workshop bench' },
                title: 'Summer 2026: number forty-one',
              },
            ],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'The details',
            heading: 'Decisions we did not compromise on',
            body: 'Each made Halo slower or dearer to make. Each was worth it.',
            items: [
              {
                icon: 'leaf',
                title: 'Turned, not moulded',
                text: 'Every shade is turned from a single piece of ash felled in managed woodland near Hebden Bridge, so no two grains are the same.',
                image: { art: 'rings', alt: 'Close-up of ash grain on a finished shade' },
              },
              {
                icon: 'lightbulb',
                title: 'Light you look at, not into',
                text: 'The LEDs face down onto a frosted glass ring, so the light spills across the table and never into your eyes.',
                image: { art: 'sun', alt: 'Light pooling under the shade onto a linen cloth' },
              },
              {
                icon: 'wrench',
                title: 'Four screws to the battery',
                text: 'No glue anywhere. When the battery wears out in eight or ten years, a new one costs £18 and takes five minutes to fit.',
                image: {
                  art: 'grid',
                  alt: 'The lamp’s base opened to show the battery and four screws',
                },
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'A note from the studio',
            heading: 'Why we are making it here',
            body: 'We could have made Halo cheaper abroad. We chose to turn the wood in Sheffield and assemble each lamp at our workshop on Ball Street, because we want to see every one before it leaves and fix anything that ever goes wrong.\n\nIt means a smaller first batch and a fair price rather than a cheap one. We hope you think it is worth the wait.\n\nEsme Calder and Ade Johnson, founders',
            buttons: [],
            image: { art: 'portrait', alt: 'Esme and Ade in the workshop doorway' },
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'The studio',
            heading: 'The five people making Halo',
            body: 'A designer, an engineer, a wood turner and two people who make sure it reaches you.',
            items: [
              { title: 'Esme Calder', meta: 'Founder, design', image: { art: 'portrait' } },
              { title: 'Ade Johnson', meta: 'Founder, engineering', image: { art: 'portrait' } },
              { title: 'Frank Bellamy', meta: 'Master turner', image: { art: 'portrait' } },
              { title: 'Kasia Nowak', meta: 'Production', image: { art: 'portrait' } },
              { title: 'Rhys Evans', meta: 'Orders and support', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Number forty-one is ready. Yours could be next.',
            body: 'Pre-orders for the first batch close when 2,000 are reserved.',
            buttons: [{ text: 'Pre-order Halo', link: pageLink('preorder') }],
          },
        },
      ],
    },
    {
      key: 'specs',
      title: 'Specs',
      route: '/specs',
      description:
        'Halo’s full specifications: size, weight, light output and colour temperature, battery life, charging, materials, what is in the box and the five-year guarantee.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Specifications',
            heading: 'Everything inside, measured.',
            body: 'Final figures from production samples, tested in our workshop and at an independent lab in Sheffield.',
            buttons: [
              { text: 'Pre-order £149', link: pageLink('preorder') },
              { text: 'Ask a Question', link: hello },
            ],
            image: { art: 'grid', alt: 'A technical drawing of Halo with its dimensions' },
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'At a glance',
            heading: 'The numbers',
            items: [
              { title: '24 cm', text: 'Tall, with a shade 16 cm across' },
              { title: '640 g', text: 'Ash shade, aluminium core and base' },
              { title: '180 lm', text: 'At its brightest, enough to read a book by' },
              { title: 'CRI 95', text: 'True colours, from 2,200 K warming to 1,800 K as it dims' },
              { title: '8–40 hrs', text: 'Battery life, from brightest to lowest' },
              { title: '2 hrs', text: 'To charge fully on the dock, by USB-C' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Materials and parts',
            heading: 'What it is made of',
            body: 'Chosen to last, and to come apart when they need to.',
            items: [
              {
                icon: 'leaf',
                title: 'Shade',
                text: 'Yorkshire ash, finished in hardwax oil. Also in smoked oak for £20 more.',
              },
              {
                icon: 'layers',
                title: 'Core and base',
                text: 'Recycled aluminium, anodised in brass, graphite or natural.',
              },
              {
                icon: 'lightbulb',
                title: 'Light',
                text: 'Twelve LEDs under a frosted glass diffuser. Rated for 50,000 hours.',
              },
              {
                icon: 'zap',
                title: 'Battery',
                text: '5,000 mAh lithium-ion, replaceable, about 800 full cycles.',
              },
              {
                icon: 'sparkles',
                title: 'Controls',
                text: 'Touch the top to switch on, turn the shade to dim. That is all.',
              },
              {
                icon: 'shield',
                title: 'Outdoors',
                text: 'IP44, so a summer shower in the garden will not hurt it.',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'In the box',
            heading: 'What arrives, and what you can add',
            body: 'Packed in recycled card and wool felt, with no plastic.',
            items: [
              {
                title: 'Halo lamp',
                meta: 'Included',
                text: 'In ash with the finish you choose.',
              },
              {
                title: 'Charging dock and USB-C cable',
                meta: 'Included',
                text: 'Use any USB-C plug you already own.',
              },
              {
                title: 'Spare battery',
                meta: '£18',
                text: 'With a screwdriver and a fitting card.',
              },
              {
                title: 'USB-C wall plug',
                meta: '£12',
                text: 'If you would rather we sent one.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Technical questions',
            heading: 'What engineers and electricians ask',
            items: [
              {
                title: 'Is it safe to leave charging overnight?',
                text: 'Yes. Charging stops at 100% and the dock is certified to UKCA and CE standards.',
              },
              {
                title: 'Does it flicker on camera?',
                text: 'No. Dimming is by constant current, not pulse-width modulation, so there is no flicker at any setting.',
              },
              {
                title: 'Can it be used plugged in?',
                text: 'Yes, on the dock it runs indefinitely at any brightness.',
              },
              {
                title: 'How will I know the battery is low?',
                text: 'At 10% the light warms and dims slowly over twenty minutes, like a candle burning down.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Seen enough?',
            body: 'Reserve yours from the first batch with a £30 deposit.',
            buttons: [{ text: 'Pre-order Halo', link: pageLink('preorder') }],
          },
        },
      ],
    },
    {
      key: 'preorder',
      title: 'Pre-order',
      route: '/pre-order',
      description:
        'Pre-order Halo for £149 with a £30 deposit, a pair for £279, or with a spare battery. The first batch of 2,000 ships from 15 March 2027, with free UK delivery.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Pre-order · First batch ships 15 March 2027',
            heading: 'Reserve yours from the first batch of 2,000.',
            body: 'A £30 deposit holds your lamp at the launch price. We take the rest a week before it ships, and you can cancel for a full refund until then.',
            buttons: [
              { text: 'Pre-order by Email', link: orders },
              { text: 'See the Specs', link: pageLink('specs') },
            ],
            image: { art: 'sun', alt: 'Halo in graphite, brass and natural on a workshop shelf' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Launch prices',
            heading: 'Choose your Halo',
            body: 'Free UK delivery. Prices include VAT. Shop price from April 2027: £179.',
            items: [
              {
                title: 'Halo',
                meta: '£149',
                text: 'One lamp with its dock.',
                points: ['Ash shade', 'Brass, graphite or natural base', 'Five-year guarantee'],
                button: { text: 'Reserve One', link: orders },
              },
              {
                title: 'Halo Pair',
                meta: '£279',
                text: 'Two lamps, two docks. For both ends of a table.',
                points: ['Everything in Halo, twice', 'Mix the finishes', 'Save £19'],
                button: { text: 'Reserve a Pair', link: orders },
              },
              {
                title: 'Halo + Spare',
                meta: '£162',
                text: 'One lamp with a spare battery.',
                points: ['Everything in Halo', 'Spare 5,000 mAh battery', 'Swap in five minutes'],
                button: { text: 'Reserve with Spare', link: orders },
              },
            ],
            note: 'A £30 deposit per lamp is taken today. Smoked oak shades add £20.',
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'What happens next',
            heading: 'From deposit to your door',
            body: 'We email you at every step, and you can change your finish until February.',
            items: [
              {
                icon: 'check',
                title: 'Today',
                text: 'Your £30 deposit reserves a lamp and its number in the batch.',
              },
              {
                icon: 'wrench',
                title: 'January 2027',
                text: 'Shades are turned and lamps assembled in Sheffield.',
              },
              {
                icon: 'mail',
                title: 'Early March',
                text: 'We take the balance and send your delivery date.',
              },
              {
                icon: 'rocket',
                title: 'From 15 March',
                text: 'Halo ships, in order of reservation, within three weeks.',
              },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Pre-order questions',
            heading: 'Before you reserve',
            items: [
              {
                title: 'What if the date slips?',
                text: 'We will tell you straight away and why. You can cancel for a full refund at any point before shipping.',
              },
              {
                title: 'Do you ship outside the UK?',
                text: 'The first batch is UK only. Europe follows in summer 2027; ask to be told.',
              },
              {
                title: 'Can I return it?',
                text: 'Yes, within 30 days of delivery for a full refund, and we pay the return postage.',
              },
              {
                title: 'Is it a good gift?',
                text: 'We hope so. Add a note in your order and we will send it in a gift box with no prices.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Reserve yours',
            heading: 'Pre-order Halo',
            body: 'Send us your details and we email a secure link for the £30 deposit within one working day.',
            items: [
              { icon: 'mail', title: 'Email', text: 'preorder@halolamp.co.uk' },
              { icon: 'calendar', title: 'First batch', text: 'Ships from 15 March 2027' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Lucy Haworth' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Choice', meta: 'select', text: 'Halo, Halo Pair or Halo + Spare' },
              { title: 'Base finish', meta: 'select', text: 'Brass, graphite or natural' },
              { title: 'Delivery postcode', meta: 'text', text: 'S3 8DB' },
              { title: 'Anything else', meta: 'textarea', text: 'A gift note, or a second finish' },
            ],
            buttons: [{ text: 'Reserve My Halo' }],
          },
        },
      ],
    },
  ],
};
