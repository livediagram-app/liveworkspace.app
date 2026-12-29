// A wedding and portrait photographer in Bath (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@imogenhale.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960274' };

export const PHOTOGRAPHER_SITE: SiteTemplate = {
  id: 'photographer',
  name: 'Imogen Hale Photography',
  label: 'Photographer',
  blurb:
    'A wedding and portrait photographer’s portfolio, with wedding collections and prices, a day in pictures and a date check.',
  category: 'Creative',
  keywords: [
    'photographer',
    'wedding photographer',
    'portrait',
    'portfolio',
    'photography',
    'family shoot',
    'elopement',
  ],
  theme: templateTheme({
    type: themeType('cormorant-garamond', 'manrope', 500, 1.41, {
      headingTracking: -0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#fbfaf7',
      surface: '#f1eee8',
      text: '#1d1b18',
      muted: '#5d5850',
      accent: '#7a5c43',
      'accent-ink': '#fffaf3',
    },
    dark: {
      background: '#141311',
      surface: '#1f1d1a',
      text: '#f2eee7',
      muted: '#b9b2a7',
      accent: '#d1ad8b',
      'accent-ink': '#141311',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Gallery Linen',
  description:
    'Imogen Hale is a wedding and portrait photographer in Bath: natural, unposed pictures of weddings across Somerset, the Cotswolds and beyond, and family portraits at home.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Imogen Hale',
      buttons: [{ text: 'Check My Date', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Imogen Hale Photography',
      body: 'Weddings and portraits in Bath, Somerset, the Cotswolds and anywhere you would like to take me.',
      note: '© 2026 Imogen Hale Photography · Fully insured · Member of the Guild of Photographers',
      items: [
        { title: 'Studio', text: '7 Margaret’s Buildings\nBath BA1 2LP' },
        { title: 'Contact', text: 'hello@imogenhale.co.uk\n01632 960 274' },
        { title: 'Booking', text: 'Now booking 2027\nand spring 2028' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Imogen Hale, wedding and portrait photographer in Bath. Natural, unposed pictures of your day, now booking weddings for 2027 and 2028.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Wedding and portrait photographer, Bath',
            heading: 'Quiet pictures of a loud, lovely day.',
            body: 'I photograph weddings the way they really happen: the nerves, the laughing, your gran on the dance floor. No lining up, no props, just the day as you will want to remember it.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'See the Portfolio', link: pageLink('portfolio') },
            ],
            image: {
              art: 'waves',
              alt: 'A couple walking hand in hand through long grass at golden hour, the Bath stone of a manor house behind them',
            },
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Recent weddings',
            heading: 'From this summer',
            items: [
              {
                image: {
                  art: 'stripes',
                  alt: 'Confetti caught in low sun outside a village church',
                },
                title: 'Lizzie and Tom, Combe Hay',
              },
              {
                image: { art: 'portrait', alt: 'A bride laughing as her veil catches the wind' },
                title: 'The veil, mid-gust',
              },
              {
                image: {
                  art: 'arches',
                  alt: 'Guests framed in the arched doorway of a tithe barn',
                },
                title: 'The barn door',
              },
              {
                image: {
                  art: 'leaf',
                  alt: 'A bouquet of garden roses and sweet peas on a stone wall',
                },
                title: 'Sweet peas',
              },
              {
                image: { art: 'rings', alt: 'Two hands with new rings on a linen tablecloth' },
                title: 'Rings, after',
              },
              {
                image: { art: 'peaks', alt: 'A couple small against the Malvern Hills at dusk' },
                title: 'Priya and Sam, the Malverns',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Hello, I’m Imogen',
            heading: 'You will forget I am there, and that is the point.',
            body: 'I have photographed over two hundred weddings since 2015, most of them within an hour of Bath. I work alone or with one second shooter, I dress like a guest, and I would rather wait for a real moment than make one up.',
            buttons: [{ text: 'How a Wedding Day Works', link: pageLink('weddings') }],
            image: {
              art: 'portrait',
              alt: 'Imogen Hale with a camera, smiling, in a sunlit garden',
            },
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Kind words',
            heading: 'From the couples',
            items: [
              {
                text: 'We cried at the gallery. Not the posed ones, because there aren’t any, but the one of my dad reading my mum’s card. We had no idea she had caught it.',
                title: 'Lizzie Barnes',
                meta: 'Married at Combe Hay, June 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Imogen made two very camera-shy people feel completely at ease. Twenty minutes of portraits and we actually enjoyed it.',
                title: 'Priya and Sam Okoro',
                meta: 'Married in the Malverns, August 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'The gallery arrived in five weeks, every picture beautifully edited, and our album is the thing guests ask to see first.',
                title: 'Hannah Clough',
                meta: 'Married in Frome, September 2025',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Venues I know well',
            items: [
              { title: 'Combe Hay Manor' },
              { title: 'The Priston Mill' },
              { title: 'Orchard Barns, Frome' },
              { title: 'Bath Guildhall' },
              { title: 'Kingsmead Tithe Barn' },
              { title: 'The Old Rectory, Wells' },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Getting married in 2027?',
            body: 'I take thirty weddings a year. Tell me your date and venue and I will reply within two days with whether I am free.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'See Prices', link: pageLink('pricing') },
            ],
          },
        },
      ],
    },
    {
      key: 'portfolio',
      title: 'Portfolio',
      route: '/portfolio',
      description:
        'A portfolio of weddings, elopements, families and portraits by Imogen Hale, photographer in Bath. Natural light, real moments, nothing staged.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Portfolio',
            heading: 'Real days, real people, honest light.',
            body: 'A few favourite weddings told in full, then portraits and families. Most of these couples found me through a friend’s gallery.',
            buttons: [
              { text: 'Ask About Your Day', link: pageLink('contact') },
              { text: 'Wedding Collections', link: pageLink('pricing') },
            ],
            image: {
              art: 'arches',
              alt: 'A bride and her father walking through the stone archway of Bath Guildhall',
            },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Weddings in full',
            heading: 'Three days I still think about',
            body: 'Each one a whole day, from getting ready to the last song.',
            items: [
              {
                title: 'Lizzie and Tom',
                meta: 'Combe Hay Manor · June 2026',
                text: 'A garden wedding in thirty-degree heat, a string quartet under the cedar and a surprise ceilidh after dark.',
                image: {
                  art: 'sun',
                  alt: 'A couple under a cedar tree, guests blurred behind them',
                },
              },
              {
                title: 'Priya and Sam',
                meta: 'The Malverns · August 2026',
                text: 'A Hindu ceremony in the morning, a walk up the ridge at sunset.',
                image: { art: 'peaks', alt: 'Two figures on a ridge path at sunset' },
              },
              {
                title: 'Rosa and Jen',
                meta: 'Bath Guildhall · April 2026',
                text: 'Twelve guests, a register office, then fish and chips by the river.',
                image: { art: 'waves', alt: 'Two brides on the riverbank by Pulteney Weir' },
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Portraits',
            heading: 'People, close up',
            items: [
              {
                image: {
                  art: 'portrait',
                  alt: 'A grandmother laughing at the head of a long table',
                },
                title: 'Nana Joan',
                text: 'A ninetieth birthday',
              },
              {
                image: { art: 'arches', alt: 'A groom straightening his tie in a mirror' },
                title: 'Ten minutes to go',
                text: 'Wells, 2025',
              },
              {
                image: {
                  art: 'portrait',
                  alt: 'A young musician holding a cello case in a doorway',
                },
                title: 'Ffion',
                text: 'Graduation portrait',
              },
              {
                image: { art: 'blob', alt: 'A father asleep with a newborn on his chest' },
                title: 'Week one',
                text: 'Newborn at home',
              },
              {
                image: { art: 'plate', alt: 'A potter in her studio with clay on her hands' },
                title: 'Marnie, potter',
                text: 'Brand portraits',
              },
              {
                image: {
                  art: 'stripes',
                  alt: 'Two sisters in matching yellow raincoats in the rain',
                },
                title: 'The Dawe girls',
                text: 'Family session',
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Families',
            heading: 'At home and outdoors',
            items: [
              {
                image: { art: 'leaf', alt: 'A family walking through autumn woods at Prior Park' },
                title: 'Prior Park',
              },
              {
                image: { art: 'sun', alt: 'Children jumping on a bed in morning light' },
                title: 'Saturday morning',
              },
              {
                image: { art: 'waves', alt: 'A toddler running from the sea on a windy beach' },
                title: 'Weston, October',
              },
              {
                image: { art: 'grid', alt: 'A kitchen table covered in flour and small hands' },
                title: 'Baking day',
              },
              {
                image: {
                  art: 'peaks',
                  alt: 'A father carrying his son on his shoulders up a hill',
                },
                title: 'Little Solsbury Hill',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Like what you see?',
            body: 'Ask for a full wedding gallery and I will send you two to look through.',
            buttons: [{ text: 'Ask for a Gallery', link: email }],
          },
        },
      ],
    },
    {
      key: 'weddings',
      title: 'Weddings',
      route: '/weddings',
      description:
        'How Imogen Hale photographs a wedding: from the first call to the engagement shoot, the day itself and your finished gallery, with the questions couples ask.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Weddings',
            heading: 'You enjoy the day. I will remember it for you.',
            body: 'From the first coffee to the last dance, I keep to the edges and catch what happens. A few relaxed portraits, a family group list we agree beforehand, and the rest is yours.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'See Collections', link: pageLink('pricing') },
            ],
            image: {
              art: 'rings',
              alt: 'A bride fastening her mother’s pearl earrings by a window',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'From hello to album',
            heading: 'How it works',
            body: 'Simple, and the same for every couple.',
            items: [
              {
                icon: 'message',
                title: 'A call',
                text: 'Twenty minutes, by phone or video, to hear about your plans and see if we get on.',
              },
              {
                icon: 'calendar',
                title: 'Book your date',
                text: 'A short contract and a £400 retainer hold your date. The rest is due a month before.',
              },
              {
                icon: 'heart',
                title: 'Engagement walk',
                text: 'An hour somewhere you love, so we know each other by the day. Included in every full-day collection.',
              },
              {
                icon: 'image',
                title: 'Your gallery',
                text: 'Five hundred or more finished pictures in a private online gallery, within six weeks.',
              },
            ],
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'A day in pictures',
            heading: 'Lizzie and Tom’s day, in order',
            items: [
              {
                image: {
                  art: 'sun',
                  alt: 'Bridesmaids in dressing gowns drinking tea by a window',
                },
                title: 'Getting ready, 11am',
                text: 'Tea, hairspray and a lot of laughing. I arrive two hours before the ceremony.',
              },
              {
                image: { art: 'arches', alt: 'A bride walking up a church aisle with her father' },
                title: 'The ceremony, 2pm',
                text: 'I stay quiet at the back and side. No flash, ever.',
              },
              {
                image: { art: 'stripes', alt: 'Guests throwing petal confetti in sunshine' },
                title: 'Confetti and drinks',
                text: 'Groups first, quickly, from your list, so everyone can get to the bar.',
              },
              {
                image: { art: 'peaks', alt: 'The couple alone in an orchard in evening light' },
                title: 'Golden hour, 8pm',
                text: 'Fifteen minutes away from everyone, when the light goes soft.',
              },
              {
                image: { art: 'rings', alt: 'Grandparents dancing under festoon lights' },
                title: 'First dance and after',
                text: 'I stay until an hour into the evening, longer with the full day.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'What couples ask me',
            items: [
              {
                title: 'Do you travel?',
                text: 'Yes. Within sixty miles of Bath is included; beyond that I charge mileage at 45p a mile and, for anywhere over two hours away, a night’s stay.',
              },
              {
                title: 'Will you direct us?',
                text: 'Only a little, for the portraits and groups. Most of the day I simply watch and wait for things to happen.',
              },
              {
                title: 'Do we get every picture?',
                text: 'You get every good one, edited by hand. I leave out the blinks and the near-duplicates.',
              },
              {
                title: 'What if you are ill?',
                text: 'I belong to a small group of Bath photographers who cover for each other. In eleven years I have never missed a wedding.',
              },
              {
                title: 'Can we print the pictures?',
                text: 'Yes, as many as you like. Your gallery comes with a personal printing licence.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Tell me about your day.',
            body: 'Your date, your venue and a line about the two of you is plenty to start.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'Call Imogen', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'pricing',
      title: 'Pricing',
      route: '/pricing',
      description:
        'Wedding collections from £1,250 and portrait sessions from £295 with Imogen Hale Photography, Bath. Every price, what it includes and the extras.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Pricing',
            heading: 'Every price on one page.',
            body: 'No packages hidden behind a form. Every collection includes a private online gallery, a printing licence and travel within sixty miles of Bath.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'Read How It Works', link: pageLink('weddings') },
            ],
            image: {
              art: 'stack',
              alt: 'A linen wedding album open on a table beside a box of prints',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Weddings',
            heading: 'Wedding collections',
            body: 'Prices for 2027. A £400 retainer holds your date.',
            items: [
              {
                title: 'Elopement',
                meta: '£1,250',
                text: 'Up to three hours, for small weddings of up to twenty.',
                points: ['Ceremony and portraits', 'About 200 pictures', 'Online gallery'],
                button: { text: 'Ask About Elopements', link: email },
              },
              {
                title: 'Full Day',
                meta: '£2,450',
                text: 'What most couples choose: from getting ready to the first dance.',
                points: [
                  'Up to ten hours',
                  'An engagement walk',
                  '500 or more pictures',
                  'A second shooter for the ceremony',
                  'Gallery within six weeks',
                ],
                button: { text: 'Check My Date', link: pageLink('contact') },
              },
              {
                title: 'Full Day and Album',
                meta: '£3,150',
                text: 'Everything in Full Day, with a handmade album.',
                points: [
                  'A 12 by 12 linen album',
                  'Two copies for parents',
                  'Second shooter all day',
                ],
                button: { text: 'Ask About Albums', link: email },
              },
            ],
            note: 'Prices include travel within sixty miles of Bath. I am not VAT registered.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Portraits and extras',
            heading: 'Families, portraits and add-ons',
            body: 'Book any of these on their own or add them to a wedding.',
            items: [
              {
                title: 'Family session',
                meta: '£295',
                text: 'An hour at home or outdoors, around 60 finished pictures.',
                button: { text: 'Book a Session', link: email },
              },
              {
                title: 'Portrait or brand session',
                meta: '£350',
                text: 'Ninety minutes, two locations, for your website and socials.',
                button: { text: 'Book a Session', link: email },
              },
              {
                title: 'Extra hour on the day',
                meta: '£180',
                text: 'For later dancing or an early start.',
              },
              {
                title: 'Second shooter, all day',
                meta: '£450',
                text: 'Two angles on the ceremony and the speeches.',
              },
              {
                title: 'Parent albums',
                meta: '£220 each',
                text: 'Smaller copies of your own album, 8 by 8.',
              },
              {
                title: 'Gift voucher',
                meta: 'from £100',
                text: 'Towards any session, valid for a year.',
                button: { text: 'Buy a Voucher', link: email },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Paying',
            heading: 'The small print, plainly',
            items: [
              {
                title: 'When do we pay?',
                text: 'The £400 retainer when you book, the balance one month before the wedding. You can split it monthly if you like.',
              },
              {
                title: 'What if we postpone?',
                text: 'Move your date once for free, as long as I am available. Your retainer moves with you.',
              },
              {
                title: 'Do you photograph weekdays?',
                text: 'Yes, and Monday to Thursday weddings are £300 off any full-day collection.',
              },
              {
                title: 'Do you need feeding?',
                text: 'If I am with you over six hours, a hot meal would be lovely. I eat when you do, so I never miss the speeches.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Saturdays in 2027 are going fast.',
            body: 'Check yours before you book anything else.',
            buttons: [
              { text: 'Check My Date', link: pageLink('contact') },
              { text: 'Email Imogen', link: email },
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
        'Check your wedding date or book a portrait session with Imogen Hale Photography in Bath. Replies within two working days, by email or phone.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Check your date',
            heading: 'Tell me about your plans',
            body: 'I reply to every enquiry within two working days, with whether I am free and a gallery to look through.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@imogenhale.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 274' },
              { icon: 'map', title: 'Studio', text: '7 Margaret’s Buildings, Bath BA1 2LP' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Lizzie and Tom' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Wedding date', meta: 'text', text: 'Saturday 12 June 2027' },
              { title: 'Venue', meta: 'text', text: 'Where you are getting married' },
              {
                title: 'Collection',
                meta: 'select',
                text: 'Elopement, Full Day or Full Day and Album',
              },
              {
                title: 'About your day',
                meta: 'textarea',
                text: 'Guest numbers, what matters most, anything at all',
              },
            ],
            buttons: [{ text: 'Check My Date' }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'What happens next',
            heading: 'After you write',
            body: 'No hard sell, ever. If I am not right for you, I will happily suggest someone who is.',
            items: [
              {
                icon: 'mail',
                title: 'I reply in two days',
                text: 'With my availability, my prices for your date and a full wedding gallery.',
              },
              {
                icon: 'phone',
                title: 'We have a call',
                text: 'Or a coffee in Bath, if you are nearby. The Margaret’s Buildings café does a good flat white.',
              },
              {
                icon: 'calendar',
                title: 'Your date is held',
                text: 'For seven days while you decide, at no cost.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'One more',
            heading: 'Why couples book',
            items: [
              {
                text: 'We met Imogen for coffee and booked before we had finished it. She made the whole thing feel easy.',
                title: 'Rosa Lindqvist',
                meta: 'Married at Bath Guildhall, April 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
      ],
    },
  ],
};
