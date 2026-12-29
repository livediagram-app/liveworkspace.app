// An independent clothing boutique in Ludlow (docs/specs/030-site/site-templates.md "Shops & Makers").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const shop = { kind: 'email' as const, email: 'hello@wrenandwillow.co.uk' };
const styling = { kind: 'email' as const, email: 'styling@wrenandwillow.co.uk' };
const call = { kind: 'url' as const, url: 'tel:01632960418' };
const map = {
  kind: 'url' as const,
  url: 'https://www.google.com/maps/search/?api=1&query=14+Broad+Street+Ludlow+SY8+1NG',
};

export const BOUTIQUE_SITE: SiteTemplate = {
  id: 'boutique',
  name: 'Wren & Willow',
  label: 'Clothing boutique',
  blurb:
    'A clothes shop’s site with new arrivals and prices to reserve by email, a lookbook, the labels stocked, styling, alterations and hours.',
  category: 'Shops & Makers',
  keywords: ['boutique', 'clothing', 'fashion', 'womenswear', 'dress shop', 'lookbook', 'styling'],
  theme: templateTheme({
    type: themeType('playfair-display', 'dm-sans', 400, 1.36, {
      headingTracking: -0.02,
      baseSize: 17,
    }),
    palette: {
      background: '#f9f2ef',
      surface: '#f1ddd6',
      text: '#161314',
      muted: '#5d5052',
      accent: '#161314',
      'accent-ink': '#f6d8cf',
    },
    dark: {
      background: '#151213',
      surface: '#241e1f',
      text: '#f7ece8',
      muted: '#c4b3ae',
      accent: '#f0c3b8',
      'accent-ink': '#151213',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Blush Monochrome',
  description:
    'Wren & Willow is an independent womenswear boutique on Broad Street, Ludlow: new labels each season, a lookbook, personal styling, alterations and a fitting room with good light.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Wren & Willow',
      buttons: [{ text: 'Plan a Visit', link: pageLink('visit') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Wren & Willow',
      body: 'Independent womenswear on Broad Street, Ludlow, since 2014. Clothes to keep for years, chosen by two people who try everything on first.',
      note: '© 2027 Wren & Willow Ltd · 14 Broad Street, Ludlow SY8 1NG',
      items: [
        { title: 'The shop', text: '14 Broad Street\nLudlow SY8 1NG' },
        { title: 'Open', text: 'Tuesday to Saturday 9.30am to 5.30pm\nSunday 11am to 4pm' },
        { title: 'Get in touch', text: 'hello@wrenandwillow.co.uk\n01632 960 418' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Wren & Willow, an independent clothing boutique in Ludlow. New season knitwear, linen and coats, personal styling and alterations, open Tuesday to Sunday.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Broad Street, Ludlow',
            heading: 'Clothes to keep, chosen slowly.',
            body: 'An independent boutique of twenty small labels, from Shetland knitwear to Lyon silk. Come and try things on with a coffee; we will tell you honestly what suits.',
            buttons: [
              { text: 'See New In', link: pageLink('new-in') },
              { text: 'Plan a Visit', link: pageLink('visit') },
            ],
            image: {
              art: 'portrait',
              alt: 'A woman in a long camel wool coat in the shop doorway on Broad Street',
            },
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'New in',
            heading: 'Arrived this week',
            body: 'Reserve anything by email and we will hold it for three days.',
            buttons: [{ text: 'All New In', link: pageLink('new-in') }],
            items: [
              {
                title: 'Agnes wool coat',
                meta: '£245 · Marlow & Finch',
                text: 'Camel, double-faced wool, sizes 8 to 18.',
                image: { art: 'arches', alt: 'A camel wool coat on a wooden hanger' },
              },
              {
                title: 'Fair Isle cardigan',
                meta: '£138 · Haldane Knitwear',
                text: 'Hand-framed in Shetland, oat and rose.',
                image: { art: 'grid', alt: 'A Fair Isle cardigan folded on a table' },
              },
              {
                title: 'Bias silk skirt',
                meta: '£165 · Atelier Brune',
                text: 'Washed silk in ink or blush, midi length.',
                image: { art: 'waves', alt: 'A blush silk skirt moving on a rail' },
              },
              {
                title: 'Linen shirt dress',
                meta: '£119 · Sunday Linen',
                text: 'Irish linen, deep pockets, sizes 6 to 20.',
                image: { art: 'stripes', alt: 'A striped linen shirt dress on a mannequin' },
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Labels',
            heading: 'Twenty small makers, most from these islands',
            items: [
              { title: 'Haldane Knitwear' },
              { title: 'Marlow & Finch' },
              { title: 'Atelier Brune' },
              { title: 'Sunday Linen' },
              { title: 'Kinloch Tweed' },
              { title: 'Ostra Denim' },
            ],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'In the shop',
            heading: 'More than a rail of clothes',
            body: 'Two things we do that the high street does not.',
            items: [
              {
                icon: 'sparkles',
                title: 'Personal styling, an hour at a time',
                text: 'Tell Hattie what the clothes are for, a wedding, a new job, a wardrobe that has stopped working, and she pulls a rail before you arrive. £45, taken off anything you buy.',
                image: {
                  art: 'leaf',
                  alt: 'A sprig of willow in a vase by the fitting-room mirror, a rail of jackets beside it',
                },
              },
              {
                icon: 'scissors',
                title: 'Alterations upstairs',
                text: 'Ruth takes up hems, takes in waists and moves buttons in the workroom above the shop, usually within a week. Bring in clothes from anywhere.',
                image: { art: 'stack', alt: 'Pins, chalk and folded cloth on Ruth’s work table' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Kind words',
            heading: 'From the fitting room',
            items: [
              {
                text: 'Hattie found me a wedding outfit in forty minutes that I have worn five times since.',
                title: 'Clare Whitmore',
                meta: 'Church Stretton',
              },
              {
                text: 'The only shop where I am told when something does not suit me. I trust them completely.',
                title: 'Anjali Desai',
                meta: 'Shrewsbury',
              },
              {
                text: 'Ruth took up three pairs of trousers in four days, for less than the bus fare to Hereford.',
                title: 'Sue Partridge',
                meta: 'Ludlow',
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Visit',
            heading: 'Halfway up Broad Street',
            body: 'Between the Buttercross and the Broad Gate, with a fitting room big enough for a friend.',
            buttons: [{ text: 'Get Directions', link: map }],
            fields: [],
            image: {
              art: 'arches',
              alt: 'The shop front at 14 Broad Street, its window dressed in blush and black',
            },
            items: [
              {
                icon: 'clock',
                title: 'Open',
                text: 'Tuesday to Saturday 9.30am to 5.30pm, Sunday 11am to 4pm. Closed Monday.',
              },
              { icon: 'map', title: 'Find us', text: '14 Broad Street, Ludlow SY8 1NG' },
              { icon: 'phone', title: 'Call', text: '01632 960 418' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            eyebrow: 'Styling',
            heading: 'Book an hour with Hattie.',
            body: 'Tuesday to Saturday, with a rail ready when you arrive. £45, redeemable against anything you buy.',
            buttons: [
              { text: 'Book Styling', link: styling },
              { text: 'Call the Shop', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'new-in',
      title: 'New In',
      route: '/new-in',
      description:
        'New in at Wren & Willow, Ludlow: this season’s coats, knitwear, silk and linen with prices and sizes. Reserve any piece by email and we will hold it for three days.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Autumn and winter 2027',
            heading: 'New in: wool, silk and good coats.',
            body: 'Everything here is in the shop now in a full run of sizes. We do not post, but we will reserve anything for three days, and we are happy to send photos of a colour in daylight.',
            buttons: [
              { text: 'Reserve by Email', link: shop },
              { text: 'Plan a Visit', link: pageLink('visit') },
            ],
            image: {
              art: 'stripes',
              alt: 'A rail of new season coats and knits in oat, ink and blush',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'In the shop',
            heading: 'This week’s arrivals',
            body: 'Prices include VAT. Sizes 6 to 20 unless we say.',
            items: [
              {
                title: 'Agnes wool coat',
                meta: '£245',
                text: 'Marlow & Finch. Double-faced wool in camel or ink, sizes 8 to 18.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Fair Isle cardigan',
                meta: '£138',
                text: 'Haldane Knitwear. Hand-framed in Shetland, oat and rose.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Bias silk skirt',
                meta: '£165',
                text: 'Atelier Brune. Washed silk, midi length, ink or blush.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Linen shirt dress',
                meta: '£119',
                text: 'Sunday Linen. Irish linen with deep pockets, natural stripe.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Tweed tailored trouser',
                meta: '£150',
                text: 'Kinloch Tweed. Wide leg, side zip, in a soft heather check.',
                button: { text: 'Ask About Sizes', link: shop },
              },
              {
                title: 'High-rise straight jean',
                meta: '£110',
                text: 'Ostra Denim. Organic cotton, rinse wash, three leg lengths.',
                button: { text: 'Ask About Sizes', link: shop },
              },
              {
                title: 'Lambswool crew',
                meta: '£89',
                text: 'Haldane Knitwear. Twelve colours, blush the one everyone buys.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Leather tote',
                meta: '£175',
                text: 'Made in Walsall from vegetable-tanned leather, black or tan.',
                button: { text: 'Reserve', link: shop },
              },
            ],
            note: 'Pieces sell quickly in the small sizes. Ask and we will tell you what is left.',
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Up close',
            heading: 'Details worth a look',
            items: [
              {
                image: { art: 'grid', alt: 'The Fair Isle pattern of the Haldane cardigan' },
                title: 'Fair Isle, hand-framed',
              },
              {
                image: { art: 'waves', alt: 'The sheen of washed silk in daylight' },
                title: 'Washed silk',
              },
              {
                image: { art: 'rings', alt: 'Horn buttons on the Agnes coat' },
                title: 'Horn buttons',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Reserving',
            heading: 'How reserving works',
            items: [
              {
                title: 'How do I reserve?',
                text: 'Email the piece and your size. We reply the same day and hold it for three days.',
              },
              {
                title: 'Do you post?',
                text: 'Not yet. We would rather you try things on, but we can send photos in daylight.',
              },
              {
                title: 'Can I return things?',
                text: 'Within 28 days with the tags on, for a refund or a credit note.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Looking for something we have not listed?',
            body: 'Tell us. We often have it in the back, or can order it in a week.',
            buttons: [{ text: 'Ask the Shop', link: shop }],
          },
        },
      ],
    },
    {
      key: 'lookbook',
      title: 'Lookbook',
      route: '/lookbook',
      description:
        'The Wren & Willow autumn lookbook, shot around Ludlow: seven looks from this season’s labels, with what each outfit is and what it costs.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Lookbook',
            heading: 'Autumn, around town.',
            body: 'Shot on a grey October morning by the castle walls and down Mill Street, on Hattie’s friends and two of our customers.',
            buttons: [
              { text: 'Shop the Looks', link: pageLink('new-in') },
              { text: 'Book Styling', link: styling },
            ],
            image: {
              art: 'peaks',
              alt: 'A woman in a heather tweed suit on the path up Whitcliffe Common, the hills in mist behind',
            },
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Seven looks',
            heading: 'The season in pictures',
            items: [
              {
                image: { art: 'portrait', alt: 'The camel Agnes coat over a blush lambswool crew' },
                title: 'Look 1, the Agnes coat',
              },
              {
                image: {
                  art: 'arches',
                  alt: 'A silk skirt and cardigan under the arch of the Broad Gate',
                },
                title: 'Look 2, Broad Gate',
              },
              {
                image: { art: 'stripes', alt: 'A striped linen dress against a stone wall' },
                title: 'Look 3, linen into autumn',
              },
              {
                image: { art: 'leaf', alt: 'A tweed trouser and boots among fallen leaves' },
                title: 'Look 4, Whitcliffe Common',
              },
              {
                image: { art: 'waves', alt: 'The ink silk skirt moving on the Dinham Bridge' },
                title: 'Look 5, Dinham Bridge',
              },
              {
                image: { art: 'grid', alt: 'Fair Isle and denim at a café window' },
                title: 'Look 6, Saturday coffee',
              },
              {
                image: { art: 'portrait', alt: 'Black from head to toe with the tan tote' },
                title: 'Look 7, all black',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'The idea',
            heading: 'Hattie Morgan, owner',
            body: 'Buy less, buy well, wear it for ten years. Every look here is built from pieces that go with half the shop.',
            buttons: [{ text: 'About the Shop', link: pageLink('about') }],
            image: { art: 'portrait', alt: 'Hattie Morgan' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Shop the look',
            heading: 'What each look costs',
            body: 'Every piece is in the shop now. Reserve a whole look and we will hang it in the fitting room.',
            items: [
              {
                title: 'Look 1, the Agnes coat',
                meta: '£334',
                text: 'Agnes wool coat in camel £245, lambswool crew in blush £89.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Look 2, Broad Gate',
                meta: '£303',
                text: 'Bias silk skirt in ink £165, Fair Isle cardigan £138.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Look 4, Whitcliffe Common',
                meta: '£239',
                text: 'Tweed tailored trouser £150, lambswool crew in oat £89.',
                button: { text: 'Reserve', link: shop },
              },
              {
                title: 'Look 7, all black',
                meta: '£444',
                text: 'Ostra jean £110, Agnes coat in ink £245, lambswool crew £89.',
                button: { text: 'Reserve', link: shop },
              },
            ],
            note: 'Looks 3, 5 and 6 are made from pieces on the New In page.',
          },
        },
        {
          variant: 'cta.split',
          content: {
            eyebrow: 'Try it on',
            heading: 'Wear a look home.',
            body: 'Book an hour and Hattie will have your size of any look ready in the fitting room.',
            buttons: [
              { text: 'Book Styling', link: styling },
              { text: 'Plan a Visit', link: pageLink('visit') },
            ],
            image: {
              art: 'blob',
              alt: 'The fitting room curtain drawn back, a blush chair inside',
            },
          },
        },
      ],
    },
    {
      key: 'visit',
      title: 'Visit',
      route: '/visit',
      description:
        'Visit Wren & Willow at 14 Broad Street, Ludlow: opening hours, parking, personal styling appointments from £45 and alterations prices.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Visit the shop',
            heading: 'Open six days, coffee always on.',
            body: 'Tuesday to Saturday 9.30am to 5.30pm and Sunday 11am to 4pm. Park at Castle Street or Galdeford, both five minutes’ walk; the shop has a step at the door and we have a ramp.',
            buttons: [
              { text: 'Get Directions', link: map },
              { text: 'Call the Shop', link: call },
            ],
            image: {
              art: 'arches',
              alt: 'Looking up Broad Street towards the Buttercross on a Saturday morning',
            },
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Styling',
            heading: 'Personal styling appointments',
            body: 'With Hattie, in the shop or at home. Tell us what it is for when you book.',
            items: [
              {
                title: 'Styling hour',
                meta: '£45',
                text: 'A rail pulled for you, an hour in the big fitting room.',
                points: ['Taken off anything you buy', 'Tuesday to Saturday'],
                button: { text: 'Book an Hour', link: styling },
              },
              {
                title: 'Occasion styling',
                meta: '£75',
                text: 'A wedding, a party or an interview, head to toe.',
                points: ['Ninety minutes', 'Shoes and bags included'],
                button: { text: 'Book Occasion', link: styling },
              },
              {
                title: 'Wardrobe edit at home',
                meta: '£180',
                text: 'Hattie comes to you within twenty miles of Ludlow.',
                points: ['Three hours', 'A list of what to keep and add'],
                button: { text: 'Book an Edit', link: styling },
              },
            ],
            note: 'Cancel up to a day before at no charge.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Alterations',
            heading: 'Alterations by Ruth',
            body: 'In the workroom upstairs. Clothes from anywhere, ready in about a week.',
            items: [
              { title: 'Trouser or jean hem', meta: '£16', text: 'Original hem kept on denim.' },
              { title: 'Skirt or dress hem', meta: '£22', text: 'Lined or pleated from £30.' },
              { title: 'Take in a waist', meta: '£20', text: 'Trousers, skirts and dresses.' },
              { title: 'Shorten sleeves', meta: '£28', text: 'Coats and jackets, from the cuff.' },
              { title: 'New zip', meta: '£18', text: 'Skirts and trousers; coats £32.' },
              { title: 'Buttons moved', meta: '£6', text: 'Per button, while you wait.' },
            ],
            note: '15% off alterations on anything bought from us.',
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you come',
            body: 'Anything else, call 01632 960 418.',
            buttons: [{ text: 'Email Us', link: shop }],
            items: [
              {
                title: 'Can I bring a friend?',
                text: 'Please do. The fitting room has a sofa and the coffee is free.',
              },
              {
                title: 'Do you have larger sizes?',
                text: 'Most labels run 6 to 20 and some to 24. Ask before you come and we will check.',
              },
              {
                title: 'Do you sell gift cards?',
                text: 'Yes, from £25, in the shop or by phone, posted in a blush envelope.',
              },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book',
            heading: 'Book styling or ask a question',
            body: 'We reply the same day, Tuesday to Sunday.',
            items: [
              { icon: 'map', title: 'Shop', text: '14 Broad Street, Ludlow SY8 1NG' },
              { icon: 'phone', title: 'Phone', text: '01632 960 418' },
              { icon: 'mail', title: 'Email', text: 'hello@wrenandwillow.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'What for',
                meta: 'select',
                text: 'Styling hour, occasion, wardrobe edit or a question',
              },
              { title: 'Preferred day', meta: 'text', text: 'Saturday 9 October, morning' },
              {
                title: 'Anything else',
                meta: 'textarea',
                text: 'Sizes, the occasion, colours you love',
              },
            ],
            buttons: [{ text: 'Send' }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Wren & Willow: Hattie Morgan’s independent boutique in Ludlow since 2014, the small labels it stocks, the people in the shop and the workroom upstairs.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Since 2014',
            heading: 'A small shop with strong opinions.',
            body: 'Hattie Morgan opened Wren & Willow after twelve years buying for a London department store, because she wanted to sell fewer, better clothes to people she would get to know.',
            buttons: [
              { text: 'Plan a Visit', link: pageLink('visit') },
              { text: 'See New In', link: pageLink('new-in') },
            ],
            image: {
              art: 'arches',
              alt: 'Inside the shop: oak rails, a blush wall and the stairs up to the workroom',
            },
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'How we buy',
            heading: 'We wear it before we stock it',
            body: 'Every label in the shop is one we have visited, and every piece has been worn for a week by one of us first. If it bobbles, fades or fits strangely, it does not come in.\n\nMost of what we sell is made in Britain and Ireland, and the rest in small European workshops. Nothing is made for a season and thrown away.',
            buttons: [{ text: 'Meet the Labels', link: pageLink('new-in') }],
            image: {
              art: 'leaf',
              alt: 'Hattie and Ruth checking the seams of a linen dress at the workroom window',
            },
          },
        },
        {
          variant: 'team.split',
          content: {
            eyebrow: 'In the shop',
            heading: 'Three of us, most days',
            body: 'Usually two on the shop floor and Ruth upstairs.',
            items: [
              {
                title: 'Hattie Morgan',
                meta: 'Owner and stylist',
                text: 'Buys everything, styles most Saturdays.',
                image: { art: 'portrait', alt: 'Hattie Morgan' },
              },
              {
                title: 'Ruth Evans',
                meta: 'Alterations',
                text: 'Thirty years a dressmaker in Leominster.',
                image: { art: 'portrait', alt: 'Ruth Evans' },
              },
              {
                title: 'Mei Tan',
                meta: 'Shop and social',
                text: 'Takes the photos and knows every size in stock.',
                image: { art: 'portrait', alt: 'Mei Tan' },
              },
              {
                title: 'Biscuit',
                meta: 'Shop dog',
                text: 'A whippet, mostly asleep by the till.',
                image: { art: 'blob', alt: 'Biscuit the whippet asleep on a blush cushion' },
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Thirteen years',
            heading: 'The shop in numbers',
            items: [
              { title: '20', text: 'Small labels stocked' },
              { title: '85%', text: 'Made in Britain and Ireland' },
              { title: '3,400', text: 'Hems taken up upstairs' },
              { title: '6', text: 'Days a week we are open' },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            eyebrow: 'Come in',
            heading: 'Try everything on.',
            body: 'Halfway up Broad Street, Tuesday to Sunday.',
            buttons: [
              { text: 'Plan a Visit', link: pageLink('visit') },
              { text: 'Book Styling', link: styling },
            ],
          },
        },
      ],
    },
  ],
};
