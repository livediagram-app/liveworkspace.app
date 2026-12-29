// A hair and beauty salon (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960347' };
const email = { kind: 'email' as const, email: 'hello@ivyrowsalon.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Montpellier%20Walk%20Cheltenham',
};

export const SALON_SITE: SiteTemplate = {
  id: 'salon',
  name: 'Ivy Row Hair & Beauty',
  label: 'Hair and beauty salon',
  blurb:
    'A hair and beauty salon with its services, a full price list by stylist level, the team and online booking.',
  category: 'Local Services',
  keywords: [
    'salon',
    'hair salon',
    'hairdresser',
    'beauty salon',
    'balayage',
    'colourist',
    'nails',
    'brows and lashes',
    'blow-dry bar',
  ],
  theme: templateTheme({
    type: themeType('instrument-serif', 'work-sans', 400, 1.38, {
      headingTracking: -0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#f7ece8',
      surface: '#fffaf8',
      text: '#221d1f',
      muted: '#655559',
      accent: '#963c54',
      'accent-ink': '#fff7f5',
    },
    dark: {
      background: '#1a1618',
      surface: '#262022',
      text: '#f5e9e6',
      muted: '#bfaeb1',
      accent: '#e8a3b3',
      'accent-ink': '#1f1416',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Blush & Charcoal',
  description:
    'Ivy Row Hair & Beauty is a hair and beauty salon in Montpellier, Cheltenham: cuts, colour, balayage, blow-dries, brows, lashes, nails and facials, booked online.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Ivy Row',
      buttons: [{ text: 'Book Online', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Ivy Row Hair & Beauty',
      body: 'Hair, colour and beauty on Montpellier Walk, Cheltenham, since 2014.',
      note: '© 2026 Ivy Row Hair & Beauty Ltd · Free parking after 6pm on Thursdays at the Montpellier car park',
      items: [
        { title: 'Salon', text: '9 Ivy Row, Montpellier Walk\nCheltenham GL50 1SD' },
        {
          title: 'Open',
          text: 'Tuesday, Wednesday and Friday 9am to 6pm\nThursday 9am to 8pm\nSaturday 8:30am to 4pm',
        },
        { title: 'Reception', text: '01632 960 347\nhello@ivyrowsalon.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Hair and beauty salon in Montpellier, Cheltenham. Cuts from £48, balayage, lived-in colour, blow-dries, brows, lashes and nails. Book online, Tuesday to Saturday.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Montpellier, Cheltenham',
            heading: 'Colour that grows out beautifully.',
            body: 'Eight stylists, three beauty rooms and a consultation before every new colour. We cut, colour and finish hair that looks like you on a good day, and still does in ten weeks.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'portrait',
              alt: 'Colourist Freya Hall painting soft balayage through a client’s long brown hair by the salon window',
            },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'In the salon',
            heading: 'Hair on the ground floor, beauty upstairs',
            body: 'Book one, or a morning of both. We will time it so nothing is rushed.',
            items: [
              {
                icon: 'scissors',
                title: 'Cutting and styling',
                text: 'Precision bobs, long layers, curly cuts done dry, and blow-dries that last until Friday.',
                image: {
                  art: 'arches',
                  alt: 'A row of styling chairs under arched mirrors on the ground floor',
                },
              },
              {
                icon: 'sparkles',
                title: 'Colour',
                text: 'Balayage, foils, glosses and grey blending, with Olaplex in every lightening service.',
                image: {
                  art: 'waves',
                  alt: 'Swatches of warm blonde and copper colour laid out on the colour bar',
                },
              },
              {
                icon: 'flower',
                title: 'Beauty',
                text: 'Brows, lash lifts, BIAB nails, waxing and our sixty-minute facial, in three quiet rooms.',
                image: {
                  art: 'leaf',
                  alt: 'A beauty room upstairs with a treatment bed, linen towels and a trailing plant',
                },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Prices',
            heading: 'What most people book',
            body: 'Hair prices are with a Senior Stylist. Our Stylists are less, and our Creative Directors a little more.',
            note: 'Every price list is on the Prices page. New colour clients need a patch test 48 hours before.',
            items: [
              {
                title: 'Cut and finish',
                meta: '£58',
                text: 'A consultation, wash, cut and blow-dry.',
              },
              {
                title: 'Blow-dry',
                meta: '£34',
                text: 'Smooth, bouncy or undone. Longer and thicker hair £40.',
              },
              {
                title: 'Balayage',
                meta: 'from £155',
                text: 'Hand-painted, with a toner and a cut and finish.',
              },
              {
                title: 'Root colour',
                meta: '£64',
                text: 'Permanent colour to the regrowth, with a finish.',
              },
              {
                title: 'Brow shape and tint',
                meta: '£26',
                text: 'Waxed, tidied and tinted to suit your colouring.',
              },
              {
                title: 'BIAB manicure',
                meta: '£42',
                text: 'Builder gel for strong natural nails, lasting three weeks.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Reviews',
            heading: 'Rated 4.9 by 1,180 clients',
            items: [
              {
                text: 'Freya took me from box black to a soft brown over three visits, and told me honestly why it could not be one.',
                title: 'Laura Bennett',
                meta: 'Colour correction, Charlton Kings',
                image: { art: 'portrait' },
              },
              {
                text: 'The first salon where someone has cut my curls dry and understood them. I left without a frizz in sight.',
                title: 'Amira Saleh',
                meta: 'Curly cut, Leckhampton',
                image: { art: 'portrait' },
              },
              {
                text: 'My BIAB lasts the full three weeks, and Jess has never once made me feel rushed out of the chair.',
                title: 'Helen Price',
                meta: 'Nails, Prestbury',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'The team',
            heading: 'Who you will sit with',
            body: 'Every stylist trains with us every month, and every one of them specialises in something.',
            items: [
              {
                title: 'Rosie Ward',
                meta: 'Owner, Creative Director',
                text: 'Precision cuts and short hair',
                image: { art: 'portrait' },
              },
              {
                title: 'Freya Hall',
                meta: 'Colour Director',
                text: 'Balayage and colour correction',
                image: { art: 'portrait' },
              },
              {
                title: 'Kofi Mensah',
                meta: 'Senior Stylist',
                text: 'Curly and textured hair',
                image: { art: 'portrait' },
              },
              {
                title: 'Jess Morgan',
                meta: 'Beauty Therapist',
                text: 'Brows, lashes and nails',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Find us',
            heading: 'Behind the caryatids, Montpellier',
            body: 'Two minutes from the Promenade. The Montpellier car park is round the corner, and the D bus stops outside.',
            image: {
              art: 'stripes',
              alt: 'The salon’s blush-pink front on Ivy Row, with its name painted in charcoal above the window',
            },
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: '9 Ivy Row, Montpellier Walk, Cheltenham GL50 1SD',
              },
              {
                icon: 'clock',
                title: 'Opening hours',
                text: 'Tue, Wed, Fri 9am to 6pm · Thu 9am to 8pm · Sat 8:30am to 4pm',
              },
              { icon: 'phone', title: 'Reception', text: '01632 960 347' },
            ],
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'New to Ivy Row? Your first colour is 20% off.',
            body: 'Book a free fifteen-minute consultation and patch test, and we will plan your colour together.',
            buttons: [
              { text: 'Book a Consultation', link: pageLink('book') },
              { text: 'Call 01632 960 347', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Ivy Row’s hair and beauty services in Cheltenham: cuts, curly cuts, balayage, foils, grey blending, bridal hair, brows, lash lifts, BIAB nails, waxing and facials.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Services',
            heading: 'A consultation first, every single time.',
            body: 'Before scissors or colour, your stylist sits with you, looks at your hair in daylight and asks how you really wear it. Then we tell you what it will cost and how long it will take.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'arches',
              alt: 'A stylist and client talking in the mirror before a cut, a colour chart open on the counter',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Hair',
            heading: 'Cut, colour and the big days',
            body: 'Everything on the ground floor, at eight chairs and a colour bar.',
            items: [
              {
                icon: 'scissors',
                title: 'Cutting and styling',
                text: 'Classic and precision cuts, long layers, fringes trimmed free between visits, and curly cuts done dry, curl by curl, by Kofi and Rosie. Every cut ends with a finish and a lesson in how to do it at home.',
                image: {
                  art: 'grid',
                  alt: 'Sectioned hair clipped up neatly during a precision bob cut',
                },
              },
              {
                icon: 'sparkles',
                title: 'Colour and lightening',
                text: 'Balayage, babylights, full and half head foils, glosses, root colour and grey blending. Olaplex is in every lightening service at no extra cost, because healthy hair holds colour.',
                image: {
                  art: 'sun',
                  alt: 'Warm blonde balayage catching the light in the salon window',
                },
              },
              {
                icon: 'heart',
                title: 'Bridal and occasion hair',
                text: 'A trial in the salon, then we come to you on the day, anywhere within twenty miles of Cheltenham. Bridesmaids, mothers and flower girls too.',
                image: {
                  art: 'rings',
                  alt: 'A loose bridal chignon pinned with small white flowers',
                },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Beauty',
            heading: 'Upstairs, in three quiet rooms',
            body: 'Jess and Mei are Level 3 qualified beauty therapists, and every treatment begins with a skin or patch test where it needs one.',
            items: [
              {
                icon: 'star',
                title: 'Brows',
                text: 'Shaping by wax or thread, tinting and brow lamination.',
              },
              {
                icon: 'sparkles',
                title: 'Lashes',
                text: 'Lash lift and tint that lasts six to eight weeks.',
              },
              {
                icon: 'heart',
                title: 'Nails',
                text: 'BIAB, gel polish, manicures and pedicures, with a nail health check.',
              },
              {
                icon: 'leaf',
                title: 'Facials',
                text: 'Thirty or sixty minutes, matched to your skin on the day.',
              },
              {
                icon: 'flower',
                title: 'Waxing',
                text: 'Warm and hot wax for face, legs, underarms and bikini.',
              },
              {
                icon: 'clock',
                title: 'Express treatments',
                text: 'A brow tidy or a polish change in your lunch hour.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Good to know',
            heading: 'Before your appointment',
            items: [
              {
                title: 'Why do I need a patch test?',
                text: 'Hair colour and lash tint can cause a reaction even if you have used them before. We test behind your ear at least 48 hours ahead. It takes five minutes and it is free.',
              },
              {
                title: 'Do you cut curly hair?',
                text: 'Yes. Kofi and Rosie cut curls dry so they can see how each one falls. Come with your hair loose and unbrushed.',
              },
              {
                title: 'Can I bring my children?',
                text: 'Children’s cuts are £22 for under-twelves on weekdays. For your own appointments, we ask that little ones stay at home.',
              },
              {
                title: 'What products do you use?',
                text: 'Wella Professionals for colour, Olaplex for bond care and Davines for styling, all for sale at reception.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not sure what to book?',
            body: 'Book a free consultation and we will put the right service and stylist together.',
            buttons: [{ text: 'Book a Consultation', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Ivy Row Hair & Beauty price list: cuts and blow-dries by stylist level, colour, balayage and foils, brows, lashes, nails, waxing and facials. Cheltenham salon prices for 2026.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Prices',
            heading: 'Priced by stylist, agreed before we start.',
            body: 'Our hair prices depend on who you see. Colour prices are a guide, because hair length and thickness change how much colour and time a service takes. Your stylist confirms the price at your consultation.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Ask Reception', link: call },
            ],
            image: {
              art: 'stack',
              alt: 'A stack of Ivy Row price cards in blush and charcoal on the reception desk',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Cut and finish',
            heading: 'Three levels, one standard',
            body: 'Every level trains with us. The difference is years in the chair and how in demand they are.',
            items: [
              {
                title: 'Stylist',
                meta: '£48',
                text: 'Two to five years cutting, full of new ideas.',
                points: ['Wash, cut and finish', 'Blow-dry £30', 'Gents cut £30'],
                button: { text: 'Book a Stylist', link: pageLink('book') },
              },
              {
                title: 'Senior Stylist',
                meta: '£58',
                text: 'Five years and more, and our most booked.',
                points: ['Wash, cut and finish', 'Blow-dry £34', 'Gents cut £34', 'Curly cuts'],
                button: { text: 'Book a Senior', link: pageLink('book') },
              },
              {
                title: 'Creative Director',
                meta: '£72',
                text: 'Rosie and Freya, who train the team.',
                points: ['Wash, cut and finish', 'Blow-dry £40', 'Restyles and big changes'],
                button: { text: 'Book a Director', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Colour',
            heading: 'Colour and lightening',
            body: 'Prices include Olaplex in lightening services. Add a cut and finish from the list above.',
            note: 'Very long or thick hair may cost more. We tell you at consultation, never at the till.',
            items: [
              {
                title: 'Root colour',
                meta: '£64',
                text: 'Permanent colour to regrowth, with a finish.',
              },
              { title: 'Full head colour', meta: 'from £82', text: 'One shade, root to tip.' },
              { title: 'Gloss or toner', meta: '£34', text: 'Shine and tone between colours.' },
              { title: 'Half head foils', meta: 'from £98', text: 'Through the top and sides.' },
              { title: 'Full head foils', meta: 'from £132', text: 'All over, fine or chunky.' },
              { title: 'Balayage', meta: 'from £155', text: 'Hand-painted, with a toner.' },
              {
                title: 'Grey blending',
                meta: 'from £75',
                text: 'Softens grey without a hard regrowth line.',
              },
              {
                title: 'Colour correction',
                meta: 'by consultation',
                text: 'Quoted after a strand test.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Beauty',
            heading: 'Brows, lashes, nails and skin',
            body: 'All with Jess or Mei, upstairs. Patch tests for tints are free, at least 48 hours ahead.',
            items: [
              { title: 'Brow shape and tint', meta: '£26', text: 'Wax or thread, with a tint.' },
              { title: 'Brow lamination', meta: '£45', text: 'Including a shape and tint.' },
              { title: 'Lash lift and tint', meta: '£48', text: 'Lasts six to eight weeks.' },
              { title: 'BIAB manicure', meta: '£42', text: 'Removal of your old set £8.' },
              {
                title: 'Signature facial',
                meta: '£72',
                text: 'Sixty minutes, with a hand and arm massage.',
              },
              { title: 'Half leg wax', meta: '£26', text: 'Full leg £38.' },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Paying',
            heading: 'Price questions',
            body: 'If anything on the list is unclear, ask at reception or ring us.',
            buttons: [{ text: 'Email Reception', link: email }],
            items: [
              {
                title: 'Do you take a deposit?',
                text: 'For colour appointments over £100 and for bridal hair, we take £25 when you book, taken off your bill on the day.',
              },
              {
                title: 'What if I cancel?',
                text: 'Free up to 48 hours before. After that we keep the deposit, or charge half the service if there was none.',
              },
              {
                title: 'Do you sell gift vouchers?',
                text: 'Yes, for any amount or any service, at reception or by phone, posted in a card the same day.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Found what you want?',
            body: 'Book online any time, or call reception during opening hours.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Call 01632 960 347', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'team',
      title: 'Our Team',
      route: '/team',
      description:
        'Meet the stylists, colourists and beauty therapists at Ivy Row Hair & Beauty in Cheltenham, and what each one specialises in.',
      sections: [
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'Our team',
            heading: 'Eight stylists and two therapists',
            body: 'Rosie opened Ivy Row in 2014 with two chairs and a borrowed dryer. Today the team is ten, and most of them trained here.',
            items: [
              {
                title: 'Rosie Ward',
                meta: 'Owner and Creative Director',
                text: 'Rosie trained in London and came home to Cheltenham to open her own salon. She still cuts four days a week and loves a dramatic short restyle.',
                image: {
                  art: 'portrait',
                  alt: 'Rosie Ward, the salon’s owner, with a short silver crop, standing by her chair',
                },
              },
              {
                title: 'Freya Hall',
                meta: 'Colour Director',
                text: 'Balayage and colour correction',
              },
              { title: 'Kofi Mensah', meta: 'Senior Stylist', text: 'Curly and textured hair' },
              { title: 'Hannah Lee', meta: 'Senior Stylist', text: 'Long hair and bridal' },
              { title: 'Ollie Dean', meta: 'Stylist', text: 'Gents cuts and fades' },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the owner',
            heading: 'Rosie Ward, who opened Ivy Row in 2014',
            body: 'Good hair is not a trend. It is a cut that sits right when you have dried it yourself, on a Tuesday, in the rain.',
            buttons: [],
            image: { art: 'portrait', alt: 'Rosie Ward, owner of Ivy Row' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'Also in the salon',
            heading: 'Stylists and beauty',
            body: 'Book any of them by name online, or ask reception who would suit you.',
            items: [
              {
                title: 'Priya Shah',
                meta: 'Stylist',
                text: 'Our blow-dry queen. Big bouncy finishes and sleek, glassy lengths.',
                image: { art: 'portrait' },
              },
              {
                title: 'Ellie Ford',
                meta: 'Graduate Stylist',
                text: 'Trained here from a Saturday junior. Cuts from £38 while she builds her book.',
                image: { art: 'portrait' },
              },
              {
                title: 'Jess Morgan',
                meta: 'Beauty Therapist',
                text: 'Nails and brows. BIAB, gel and lamination, with a steady hand.',
                image: { art: 'portrait' },
              },
              {
                title: 'Mei Chen',
                meta: 'Beauty Therapist',
                text: 'Skin and facials, and the calmest room in the building.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Since 2014',
            heading: 'Twelve years on Ivy Row',
            items: [
              { title: '10', text: 'Stylists and therapists' },
              { title: '6', text: 'Trained here from Saturday juniors' },
              { title: '4.9', text: 'From 1,180 reviews' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Want to join us?',
            body: 'We are looking for a Senior Stylist with a love of colour, four days a week. Send us a few photos of your work.',
            buttons: [
              { text: 'Email Rosie', link: email },
              { text: 'Book With the Team', link: pageLink('book') },
            ],
            image: {
              art: 'blob',
              alt: 'The colour bar at the back of the salon, bowls and brushes ready for the day',
            },
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book a hair or beauty appointment at Ivy Row in Cheltenham, or a free colour consultation and patch test. Cancellation and patch test policy.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book',
            heading: 'Book an appointment',
            body: 'Tell us what you would like and when, and reception will confirm by text within two hours of opening. New colour clients, we will book your patch test too.',
            note: 'We use your details to manage your appointments, and only send offers if you ask us to.',
            items: [
              { icon: 'phone', title: 'Reception', text: '01632 960 347' },
              { icon: 'mail', title: 'Email', text: 'hello@ivyrowsalon.co.uk' },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Tue, Wed, Fri 9am to 6pm. Thu 9am to 8pm. Sat 8:30am to 4pm.',
              },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Sophie Turner' },
              { title: 'Mobile', meta: 'text', text: '07700 900 418' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Service', meta: 'text', text: 'Balayage and a cut' },
              { title: 'Stylist, if you have one', meta: 'text', text: 'Any Senior Stylist' },
              {
                title: 'Days and times that suit',
                meta: 'textarea',
                text: 'Thursday evening or Saturday morning',
              },
            ],
            buttons: [{ text: 'Request an Appointment' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Before you come',
            heading: 'Booking, patch tests and cancelling',
            items: [
              {
                title: 'How far ahead should I book?',
                text: 'Two to three weeks for a Saturday or a Director, about a week otherwise. Thursday evenings go fastest.',
              },
              {
                title: 'When do I need a patch test?',
                text: 'Before your first colour or tint with us, and again if it has been six months since your last. Pop in any time we are open, at least 48 hours before.',
              },
              {
                title: 'What is your cancellation policy?',
                text: 'Change or cancel for free up to 48 hours before. Later than that, we keep any deposit or charge half the service.',
              },
              {
                title: 'I am running late. What happens?',
                text: 'Ring us. Up to fifteen minutes we can usually still do everything; after that we may need to shorten or move the appointment.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Rather talk it through?',
            body: 'Reception is open whenever the salon is. We are happy to help you choose.',
            buttons: [
              { text: 'Call 01632 960 347', link: call },
              { text: 'Email Reception', link: email },
            ],
          },
        },
      ],
    },
  ],
};
