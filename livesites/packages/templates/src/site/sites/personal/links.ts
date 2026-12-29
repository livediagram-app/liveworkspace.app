// A link-in-bio page for a creator (docs/specs/030-site/site-templates.md "Personal").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const hello = { kind: 'email' as const, email: 'hello@junoreyes.co.uk' };
const collabs = { kind: 'email' as const, email: 'collabs@junoreyes.co.uk' };
const shop = { kind: 'email' as const, email: 'shop@junoreyes.co.uk' };
const youtube = { kind: 'url' as const, url: 'https://www.youtube.com/' };
const instagram = { kind: 'url' as const, url: 'https://www.instagram.com/' };
const tiktok = { kind: 'url' as const, url: 'https://www.tiktok.com/' };

export const LINKS_SITE: SiteTemplate = {
  id: 'links',
  name: 'Juno Reyes',
  label: 'Link in bio',
  blurb:
    'A bold link-in-bio page for a creator: every link as a big card, a small shop and a media kit for brand collaborations.',
  category: 'Personal',
  keywords: [
    'link in bio',
    'links',
    'creator',
    'influencer',
    'linktree',
    'media kit',
    'social media',
  ],
  theme: templateTheme({
    type: themeType('unbounded', 'plus-jakarta-sans', 800, 1.36, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#ffe45c',
      surface: '#fff4b0',
      text: '#17121c',
      muted: '#4a3d1c',
      accent: '#b3125f',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#17121c',
      surface: '#241c2c',
      text: '#fff4b0',
      muted: '#d6c9e0',
      accent: '#ff7ab8',
      'accent-ink': '#17121c',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Lemon Pop',
  description:
    'Juno Reyes makes rental-friendly DIY and colourful home videos from a flat in Bristol. Every link in one place: videos, the shop, the newsletter and brand collaborations.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Juno Reyes',
      buttons: [{ text: 'Work With Me', link: pageLink('collabs') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Juno Reyes',
      body: 'Colourful, rental-friendly DIY from a very small flat in Bristol.',
      note: '© 2026 Juno Reyes Studio · Ads and gifted items are always marked',
      items: [
        { title: 'Say hi', text: 'hello@junoreyes.co.uk' },
        { title: 'Brands', text: 'collabs@junoreyes.co.uk' },
        { title: 'Find me', text: '@junomakes everywhere' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'All of Juno Reyes’s links in one place: the latest DIY video, YouTube, Instagram, TikTok, the stencil shop, the Sunday newsletter and brand work.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: '@junomakes · Bristol',
            heading: 'Hi, I’m Juno. I paint things my landlord lets me keep.',
            body: 'Rental-friendly DIY, peel-off colour and charity-shop furniture glow-ups, every Wednesday. 410k of you and counting.',
            buttons: [
              { text: 'Latest Video', link: youtube },
              { text: 'Shop Stencils', link: pageLink('shop') },
            ],
            image: {
              art: 'portrait',
              alt: 'Juno Reyes grinning, holding a paint roller, in front of a bright pink wall',
            },
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Links',
            heading: 'Where to find me',
            body: 'Tap a card. New video every Wednesday at 6pm.',
            items: [
              {
                title: 'New: the £40 hallway',
                meta: 'Watch',
                text: 'Peel-off paint, a charity-shop mirror and one very long weekend.',
                button: { text: 'Watch on YouTube', link: youtube },
              },
              {
                title: 'Instagram',
                meta: '186k',
                text: 'Before and afters, and what I am painting this week.',
                button: { text: 'Follow on Instagram', link: instagram },
              },
              {
                title: 'TikTok',
                meta: '224k',
                text: 'One-minute fixes for rented flats.',
                button: { text: 'Follow on TikTok', link: tiktok },
              },
              {
                title: 'The stencil shop',
                meta: 'from £6',
                text: 'Reusable stencils, colour cards and my rental DIY guide.',
                button: { text: 'Visit the Shop', link: pageLink('shop') },
              },
              {
                title: 'Sunday Swatch',
                meta: 'Free',
                text: 'My weekly email: one colour, one project, one charity-shop find.',
                button: { text: 'Get the Newsletter', link: hello },
              },
            ],
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Most watched',
            heading: 'Start here',
            body: 'The videos people send to their friends.',
            items: [
              {
                title: 'Bedroom glow-up for £60',
                meta: '2.1m views',
                text: 'Removable wallpaper and a painted headboard.',
                image: {
                  art: 'blob',
                  alt: 'A small bedroom with a pink arch painted behind the bed',
                },
              },
              {
                title: 'Kitchen cupboards, no paint',
                meta: '1.4m views',
                text: 'Vinyl wraps that peel off when you move.',
                image: {
                  art: 'grid',
                  alt: 'Bright yellow kitchen cupboard doors with new brass handles',
                },
              },
              {
                title: 'The £5 chair',
                meta: '980k views',
                text: 'A charity-shop chair, sanded, painted and reupholstered.',
                image: { art: 'rings', alt: 'A wooden chair painted cobalt with a striped seat' },
              },
              {
                title: 'Landlord-proof shelves',
                meta: '760k views',
                text: 'Shelving with no drilling, honestly.',
                image: { art: 'stack', alt: 'Floating shelves of plants above a sofa' },
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Brand, agency or journalist?',
            body: 'Media kit and rates are on the Collabs page.',
            buttons: [{ text: 'Work With Me', link: pageLink('collabs') }],
          },
        },
      ],
    },
    {
      key: 'shop',
      title: 'Shop',
      route: '/shop',
      description:
        'Shop Juno Reyes’s reusable wall stencils, colour cards, the rental-friendly DIY guide and Saturday workshops in Bristol. Ordered by email, posted in two days.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The shop',
            heading: 'Stencils, swatches and a guide to not losing your deposit.',
            body: 'Everything I use in the videos, made in small batches and posted from Bristol by me and my sister Lu. Order by email and we send a payment link.',
            buttons: [
              { text: 'Order by Email', link: shop },
              { text: 'Back to Links', link: pageLink('home') },
            ],
            image: {
              art: 'stripes',
              alt: 'Colourful stencils and paint swatch cards spread across a table',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Bestsellers',
            heading: 'What people buy most',
            body: 'Reusable, washable and posted flat.',
            items: [
              {
                title: 'Arch Stencil Set',
                meta: '£24',
                text: 'Three arch sizes for walls and headboards.',
                points: ['Reusable mylar', 'Up to 1.8m tall', 'Video guide included'],
                button: { text: 'Order the Set', link: shop },
              },
              {
                title: 'Rental DIY Guide',
                meta: '£12',
                text: 'My 80-page guide, as a PDF or a printed zine.',
                points: ['Twenty projects', 'What landlords allow', 'A deposit checklist'],
                button: { text: 'Order the Guide', link: shop },
              },
              {
                title: 'Saturday Workshop',
                meta: '£45',
                text: 'Three hours in Bristol, paint and tea included.',
                points: ['Twelve places', 'Take home a painted tray', 'Monthly'],
                button: { text: 'Book a Place', link: shop },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Little things',
            heading: 'Stocking fillers',
            body: 'Good for a first flat, or a friend who just moved.',
            items: [
              {
                title: 'Colour cards, set of 24',
                meta: '£8',
                text: 'My favourite peel-off shades.',
              },
              { title: 'Mini stencils', meta: '£6', text: 'Stars, squiggles or checks.' },
              { title: 'Juno tote bag', meta: '£14', text: 'Big enough for a roller.' },
              {
                title: 'Gift card',
                meta: 'from £10',
                text: 'For anything in the shop or a workshop.',
                button: { text: 'Order a Gift Card', link: shop },
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Orders',
            heading: 'Shop questions',
            items: [
              {
                title: 'Postage?',
                text: '£3.20 in the UK, free over £35. Posted within two working days.',
              },
              { title: 'Abroad?', text: 'Europe yes, at cost. Ask first.' },
              { title: 'Returns?', text: 'Unused stencils within thirty days for a full refund.' },
              {
                title: 'Workshop refunds?',
                text: 'Full refund up to a week before, then a place on another date.',
              },
              { title: 'Wholesale?', text: 'For independent shops, yes. Email us.' },
              { title: 'Damaged?', text: 'Send a photo and we will replace it.' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want first dibs on new stencils?',
            body: 'Sunday Swatch readers get them a week early.',
            buttons: [{ text: 'Get the Newsletter', link: hello }],
          },
        },
      ],
    },
    {
      key: 'collabs',
      title: 'Collabs',
      route: '/collabs',
      description:
        'Work with Juno Reyes: audience numbers, past brand partners, collaboration packages and rates for YouTube, Instagram and TikTok, and how to get in touch.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Collabs',
            heading: 'Brands I would use anyway, made to be watched.',
            body: 'I work with about ten brands a year, mostly paint, homeware and tools. Every partnership is marked as an ad, and I only say yes to things I would buy myself.',
            buttons: [
              { text: 'Ask for the Media Kit', link: collabs },
              { text: 'Back to Links', link: pageLink('home') },
            ],
            image: {
              art: 'sun',
              alt: 'Juno filming a paint project on a phone mounted above a table',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Audience',
            heading: 'Who watches',
            items: [
              { title: '410k', text: 'Followers across three platforms' },
              { title: '8.4%', text: 'Average engagement on Instagram' },
              { title: '78%', text: 'Aged 22 to 38' },
              { title: '71%', text: 'Renting their home in the UK' },
            ],
          },
        },
        {
          variant: 'logos.wall',
          content: {
            eyebrow: 'I have worked with',
            items: [
              { title: 'Brightwall Paints' },
              { title: 'Hatch & Hook' },
              { title: 'Unstuck Wallcoverings' },
              { title: 'Second Shelf' },
              { title: 'The Tool Library' },
              { title: 'Nest Rentals' },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Packages',
            heading: 'Ways to work together',
            body: 'Starting rates for 2027. Usage rights and exclusivity are quoted separately.',
            items: [
              {
                title: 'Social Story',
                meta: '£850',
                text: 'Three Instagram stories and one TikTok.',
                points: ['Link sticker', 'One round of changes', 'Thirty-day usage'],
                button: { text: 'Ask About Stories', link: collabs },
              },
              {
                title: 'Project Video',
                meta: '£3,200',
                text: 'A full YouTube project using your product, the one most brands choose.',
                points: [
                  'A 12 to 18 minute video',
                  'Two short cut-downs',
                  'Ninety-day usage',
                  'Results report',
                ],
                button: { text: 'Plan a Project', link: collabs },
              },
              {
                title: 'Season Partner',
                meta: '£9,500',
                text: 'Three months, one project a month.',
                points: ['Three videos', 'A workshop at your shop', 'Product in the guide'],
                button: { text: 'Talk Partnerships', link: collabs },
              },
            ],
            note: 'Prices exclude VAT. Charity rates on request.',
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Brands say',
            heading: 'What partners say',
            items: [
              {
                text: 'Juno’s hallway video sold more of our peel-off range in a week than our whole spring campaign.',
                title: 'Ella Hart',
                meta: 'Marketing lead, Brightwall Paints',
                image: { art: 'portrait' },
              },
              {
                text: 'Organised, honest about what will work, and her audience trusts her completely.',
                title: 'Rob Asante',
                meta: 'Founder, Hatch & Hook',
                image: { art: 'portrait' },
              },
              {
                text: 'The briefs come back better than we sent them.',
                title: 'Mei Lin',
                meta: 'Second Shelf',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Get in touch',
            heading: 'Tell me about your brand',
            body: 'I reply within three working days. My manager, Tash, handles contracts.',
            items: [
              { icon: 'mail', title: 'Collabs', text: 'collabs@junoreyes.co.uk' },
              { icon: 'briefcase', title: 'Management', text: 'Tash Okonjo, 07700 900 726' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Brand', meta: 'text', text: 'Your brand or agency' },
              { title: 'Email', meta: 'email', text: 'you@brand.co.uk' },
              {
                title: 'Package',
                meta: 'select',
                text: 'Social Story, Project Video or Season Partner',
              },
              {
                title: 'The idea',
                meta: 'textarea',
                text: 'The product, the timing and your budget',
              },
            ],
            buttons: [{ text: 'Send to Juno' }],
          },
        },
      ],
    },
  ],
};
