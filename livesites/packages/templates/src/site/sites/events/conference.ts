// A two-day conference (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const hello = { kind: 'email' as const, email: 'hello@offcutfestival.co.uk' };

export const EVENT_SITE: SiteTemplate = {
  id: 'event',
  name: 'Offcut 2027',
  label: 'Conference or festival',
  blurb: 'A conference or festival with its programme, speakers, venue and tickets.',
  category: 'Events',
  keywords: [
    'conference',
    'festival',
    'summit',
    'tickets',
    'speakers',
    'programme',
    'design event',
  ],
  theme: 'brutal',
  description:
    'Offcut is a two-day conference on design, making and craft at The Plate Works, Kelham Island, Sheffield, on 18 and 19 June 2027.',
  header: {
    variant: 'header.bar',
    content: { brand: 'OFFCUT 27', buttons: [{ text: 'Get Tickets', link: pageLink('tickets') }] },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'OFFCUT',
      body: 'A conference on design, making and the bits left over.',
      note: '© 2026 Offcut Events CIC · Run by volunteers, paid for by tickets',
      items: [
        { title: 'When', text: '18 to 19 June 2027\nDoors 9am both days' },
        { title: 'Where', text: 'The Plate Works\nKelham Island, Sheffield S3 8RY' },
        { title: 'Ask', text: 'hello@offcutfestival.co.uk\n0114 496 0571' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Offcut 2027: two days of talks, workshops and a makers’ fair on design and craft in Sheffield, 18 and 19 June. Tickets from £65.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: '18 to 19 June 2027 · Kelham Island, Sheffield',
            heading: 'Two days on design, making and the bits left over.',
            body: 'Thirty-four speakers, twelve workshops and a fair of makers selling their offcuts, in an old cutlery works by the river Don.',
            buttons: [
              { text: 'Get Tickets', link: pageLink('tickets') },
              { text: 'See the Programme', link: pageLink('programme') },
            ],
            image: { art: 'stripes', alt: 'Bold type printed on offcuts of coloured paper' },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Offcut in numbers',
            heading: 'Our seventh year',
            items: [
              { title: '2', text: 'Days' },
              { title: '34', text: 'Speakers' },
              { title: '12', text: 'Hands-on workshops' },
              { title: '600', text: 'Seats, and no more' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What’s on',
            heading: 'Talks are only half of it.',
            body: 'Every ticket gets you into everything below, apart from the supper.',
            items: [
              {
                icon: 'message',
                title: 'Talks',
                text: 'Twenty-minute talks in the main hall, no slides allowed after the second minute without a good reason.',
                image: {
                  art: 'arches',
                  alt: 'The main hall under its brick arches, every seat taken',
                },
              },
              {
                icon: 'pen',
                title: 'Workshops',
                text: 'Letterpress, bookbinding, timber joints, risograph and more, in groups of twelve.',
                image: { art: 'stack', alt: 'Type cases and paper stacked on a workshop bench' },
              },
              {
                icon: 'layers',
                title: 'The Offcut Fair',
                text: 'Forty makers selling seconds, samples and leftover stock, all weekend in the yard.',
                image: { art: 'grid', alt: 'Makers’ stalls in rows across the cobbled yard' },
              },
              {
                icon: 'heart',
                title: 'The Long Table',
                text: 'Saturday supper for three hundred at one table down the length of the forge.',
                image: { art: 'plate', alt: 'Plates laid down the long table in the forge' },
              },
            ],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Speaking this year',
            heading: 'A few of the thirty-four',
            body: 'Designers, makers, printers and one boatbuilder.',
            items: [
              {
                title: 'Adaeze Rowntree',
                meta: 'Type designer, Leeds',
                image: { art: 'portrait' },
              },
              {
                title: 'Jonah Pirelli-Shaw',
                meta: 'Furniture maker, Frome',
                image: { art: 'portrait' },
              },
              {
                title: 'Mei Lindqvist',
                meta: 'Risograph printer, Glasgow',
                image: { art: 'portrait' },
              },
              { title: 'Bernard Okoye', meta: 'Boatbuilder, Bristol', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Last year',
            heading: 'What people said about 2026',
            items: [
              {
                text: 'I came home with a new skill and a box of scraps.',
                title: 'Holly Brennan',
                meta: 'Illustrator',
                image: { art: 'portrait' },
              },
              {
                text: 'Came for the talks. Coming back for the supper.',
                title: 'Marcus Ilori',
                meta: 'Product designer',
                image: { art: 'portrait' },
              },
              {
                text: 'Warm, loud and full of people who make things.',
                title: 'Siân Pryce',
                meta: 'Ceramicist',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Early bird tickets end on 31 March.',
            body: 'Six hundred seats, two days, everything included. Last year we sold out in May.',
            buttons: [
              { text: 'Get Tickets', link: pageLink('tickets') },
              { text: 'Meet the Speakers', link: pageLink('speakers') },
            ],
          },
        },
      ],
    },
    {
      key: 'programme',
      title: 'Programme',
      route: '/programme',
      description:
        'The Offcut 2027 programme: talks, workshops and the Long Table supper across Friday 18 and Saturday 19 June in Sheffield.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Programme',
            heading: 'Two days, one hall, twelve rooms.',
            body: 'Talks run in the main hall from 10am. Workshops run alongside and need booking on the day, first come, first served.',
            buttons: [
              { text: 'Get Tickets', link: pageLink('tickets') },
              { text: 'See the Speakers', link: pageLink('speakers') },
            ],
            image: { art: 'grid', alt: 'The programme printed on a big sheet of newsprint' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Day one · Friday 18 June',
            heading: 'Material',
            body: 'Where things come from, and what we owe them.',
            items: [
              {
                title: 'Doors, coffee and the fair',
                meta: '09:00 · The Yard',
                text: 'Coffee from a cart, pastries from the bakery over the road.',
              },
              {
                title: 'Every letter is a decision',
                meta: '10:00 · Main Hall',
                text: 'Adaeze Rowntree on drawing a typeface for a city’s street signs.',
              },
              {
                title: 'The ash tree problem',
                meta: '11:00 · Main Hall',
                text: 'Jonah Pirelli-Shaw on making furniture from a dying species.',
              },
              {
                title: 'Workshops, first session',
                meta: '13:30 · Rooms 1 to 12',
                text: 'Letterpress, joints, natural dyes and nine more.',
              },
              {
                title: 'Ink is cheap, paper is not',
                meta: '15:30 · Main Hall',
                text: 'Mei Lindqvist on running a print studio on what other people throw away.',
              },
              {
                title: 'Drinks in the yard',
                meta: '18:00 · The Yard',
                text: 'A band, a bar and the fair open late.',
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'Our one rule',
            heading: 'The Offcut organisers',
            body: 'Every talk has to show something the speaker made with their own hands.',
            buttons: [],
            image: { art: 'blob', alt: 'A speaker holding up a hand-bound book' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Day two · Saturday 19 June',
            heading: 'Repair',
            body: 'Mending, reusing and making things last.',
            items: [
              {
                title: 'Doors and the fair',
                meta: '09:00 · The Yard',
                text: 'Forty makers, one yard, a great deal of string.',
              },
              {
                title: 'A boat is never finished',
                meta: '10:00 · Main Hall',
                text: 'Bernard Okoye on forty years of repairing the same wooden boats.',
              },
              {
                title: 'Patch, darn, keep',
                meta: '11:00 · Main Hall',
                text: 'Ottoline Grieve on visible mending and why it makes clothes better.',
              },
              {
                title: 'Workshops, second session',
                meta: '13:30 · Rooms 1 to 12',
                text: 'Every workshop runs again for those who missed out.',
              },
              {
                title: 'Closing talk: the leftovers',
                meta: '16:00 · Main Hall',
                text: 'Every speaker, five minutes each, on the thing they could not throw away.',
              },
              {
                title: 'The Long Table',
                meta: '19:00 · The Forge',
                text: 'Supper for three hundred. Separate ticket, sells out first.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Workshops fill up by lunchtime',
            body: 'Your ticket includes one workshop each day. Sign-up sheets go up at the door at 9am.',
            buttons: [{ text: 'Get Tickets', link: pageLink('tickets') }],
          },
        },
      ],
    },
    {
      key: 'speakers',
      title: 'Speakers',
      route: '/speakers',
      description:
        'Meet the Offcut 2027 speakers and workshop leaders: type designers, furniture makers, printers, menders and a boatbuilder.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Speakers',
            heading: 'People who make things, talking about how.',
            body: 'We pick speakers for what they have made, not how many followers they have. About half have never given a talk before.',
            buttons: [
              { text: 'See the Programme', link: pageLink('programme') },
              { text: 'Get Tickets', link: pageLink('tickets') },
            ],
            image: { art: 'rings', alt: 'The main hall from the back row' },
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'Main hall',
            heading: 'Speakers',
            body: 'Talks are twenty minutes, with ten for questions from the floor.',
            items: [
              {
                title: 'Adaeze Rowntree',
                meta: 'Type designer, Leeds',
                text: 'Draws typefaces for wayfinding, including the new signs for two northern cities.',
                image: { art: 'portrait' },
              },
              {
                title: 'Jonah Pirelli-Shaw',
                meta: 'Furniture maker, Frome',
                text: 'Makes chairs from ash felled by disease, and worries about what comes next.',
                image: { art: 'portrait' },
              },
              {
                title: 'Mei Lindqvist',
                meta: 'Risograph printer, Glasgow',
                text: 'Runs a print studio stocked almost entirely with other people’s waste paper.',
                image: { art: 'portrait' },
              },
              {
                title: 'Bernard Okoye',
                meta: 'Boatbuilder, Bristol',
                text: 'Has repaired wooden boats on the harbourside since 1986.',
                image: { art: 'portrait' },
              },
              {
                title: 'Ottoline Grieve',
                meta: 'Textile artist, Hebden Bridge',
                text: 'Teaches visible mending to anyone who will sit still long enough.',
                image: { art: 'portrait' },
              },
              {
                title: 'Kofi Brandreth',
                meta: 'Product designer, London',
                text: 'Designs kitchen tools that come apart so they can be fixed.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Hosts',
            heading: 'Your hosts for the weekend',
            body: 'Rosa Achterberg and Dan Whitely started Offcut in a pub back room in 2019 with sixty chairs and a borrowed projector. They will be on stage between every talk, keeping time badly.',
            buttons: [{ text: 'Write to Us', link: hello }],
            image: { art: 'portrait', alt: 'Rosa and Dan on stage' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'Workshops',
            heading: 'Workshop leaders',
            body: 'Twelve rooms, twelve makers, twelve people per session.',
            items: [
              { title: 'Hal Moreton', meta: 'Letterpress', image: { art: 'portrait' } },
              { title: 'Priya Nandakumar', meta: 'Natural dyes', image: { art: 'portrait' } },
              { title: 'Ewan Stott', meta: 'Timber joints', image: { art: 'portrait' } },
              { title: 'Clem Adjei', meta: 'Bookbinding', image: { art: 'portrait' } },
              { title: 'Sasha Varga', meta: 'Risograph', image: { art: 'portrait' } },
              { title: 'Lou Hennessy', meta: 'Basket weaving', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Want to speak next year?',
            body: 'The call for 2028 opens in September. Tell us what you have made.',
            buttons: [{ text: 'Write to Us', link: hello }],
          },
        },
      ],
    },
    {
      key: 'venue',
      title: 'Venue',
      route: '/venue',
      description:
        'Offcut 2027 is at The Plate Works, Kelham Island, Sheffield: getting there by train, tram or bike, access, food and where to stay.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Venue',
            heading: 'An old cutlery works on the river Don.',
            body: 'The Plate Works made knives and forks for a hundred years. Now it has a main hall under the old roof trusses, twelve workshop rooms and a cobbled yard.',
            buttons: [
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Kelham%20Island%20Sheffield',
                },
              },
              { text: 'Get Tickets', link: pageLink('tickets') },
            ],
            image: { art: 'arches', alt: 'Brick arches along the old works’ yard' },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Access',
            heading: 'Built for everyone to get in.',
            body: 'If anything would make your day easier, email us before you come and we will sort it.',
            items: [
              {
                icon: 'check',
                title: 'Step-free throughout',
                text: 'Lifts to every floor, level yard and accessible toilets on each level.',
              },
              {
                icon: 'message',
                title: 'Captions and a loop',
                text: 'Live captions on every talk and a hearing loop in the main hall.',
              },
              {
                icon: 'leaf',
                title: 'A quiet room',
                text: 'Soft chairs, low light and no talking, open both days.',
              },
              {
                icon: 'users',
                title: 'Bring a carer free',
                text: 'Carers and personal assistants come free. Just tell us their name.',
              },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'The space',
            heading: 'Around the works',
            items: [
              {
                image: { art: 'grid', alt: 'Roof trusses above the main hall' },
                title: 'The main hall',
              },
              {
                image: { art: 'stack', alt: 'Workbenches lined up in a workshop room' },
                title: 'Workshop rooms',
              },
              { image: { art: 'arches', alt: 'The cobbled yard with stalls' }, title: 'The yard' },
              {
                image: { art: 'sun', alt: 'The long table laid in the forge' },
                title: 'The forge',
              },
              {
                image: { art: 'waves', alt: 'The river Don beside the works' },
                title: 'The river',
              },
              { image: { art: 'stripes', alt: 'Signage painted on brick' }, title: 'Old signs' },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Getting there',
            heading: 'Finding the works',
            body: 'There is no parking at the venue. The tram stops five minutes away and the station is a twenty-minute walk.',
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: 'The Plate Works, Alma Street, Sheffield S3 8RY',
              },
              {
                icon: 'compass',
                title: 'By tram',
                text: 'Shalesmoor stop, then five minutes on foot',
              },
              {
                icon: 'globe',
                title: 'By train',
                text: 'Sheffield station, then the tram or a twenty-minute walk',
              },
            ],
            image: { art: 'grid', alt: 'A map of Kelham Island with the works marked' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Robin Ashby' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Your question', meta: 'textarea', text: 'Access, travel or anything else' },
            ],
            buttons: [{ text: 'Email Us', link: hello }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'On the day',
            heading: 'Practical questions',
            items: [
              {
                title: 'Is food included?',
                text: 'Lunch both days and coffee all day, all vegetarian, with vegan and gluten-free choices. The Long Table supper is a separate ticket.',
              },
              {
                title: 'Where should I stay?',
                text: 'We hold rooms at two hotels in Kelham Island at a festival rate. The code comes with your ticket.',
              },
              {
                title: 'Can I bring children?',
                text: 'Under-12s come free with an adult, and the fair has a making table just for them.',
              },
              {
                title: 'Is there a cloakroom?',
                text: 'Yes, free, by the main door. Big bags and fair purchases welcome.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'tickets',
      title: 'Tickets',
      route: '/tickets',
      description:
        'Tickets for Offcut 2027 in Sheffield: two-day passes from £145, day passes, concessions at £65 and the Long Table supper.',
      sections: [
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Tickets',
            heading: 'Six hundred seats. Pick yours.',
            body: 'Every ticket includes talks, one workshop a day, lunch, coffee and the fair. Prices include VAT and booking fees.',
            items: [
              {
                title: 'Early Bird',
                meta: '£145',
                text: 'Two days, until 31 March.',
                points: [
                  'Both days of talks',
                  'Two workshops',
                  'Lunch and coffee',
                  'Drinks on Friday',
                ],
                button: { text: 'Buy Early Bird', link: hello },
              },
              {
                title: 'Two-Day Pass',
                meta: '£195',
                text: 'Two days, from 1 April.',
                points: [
                  'Both days of talks',
                  'Two workshops',
                  'Lunch and coffee',
                  'Drinks on Friday',
                ],
                button: { text: 'Buy a Pass', link: hello },
              },
              {
                title: 'Reduced',
                meta: '£65',
                text: 'Two days, limited to 100.',
                points: [
                  'Students, unwaged and retired',
                  'Everything in the full pass',
                  'No proof needed, we trust you',
                ],
                button: { text: 'Buy Reduced', link: hello },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Good to know',
            heading: 'Fair tickets, fairly sold',
            body: 'We are a community interest company. Every penny over costs goes into next year’s free places.',
            items: [
              {
                icon: 'star',
                title: 'The Long Table, £38',
                text: 'Saturday’s supper for three hundred, three courses and local beer. Add it to any ticket.',
              },
              {
                icon: 'ticket',
                title: 'Transfer for free',
                text: 'Can’t come? Give your ticket to anyone. Just email us their name.',
              },
              {
                icon: 'heart',
                title: 'Forty free places',
                text: 'Paid for by sponsors, for people who could not otherwise come. Apply by email.',
              },
              {
                icon: 'users',
                title: 'Groups of five or more',
                text: 'Ten per cent off for studios, schools and friends booking together.',
              },
              {
                icon: 'calendar',
                title: 'Refunds until 1 May',
                text: 'Full refund, no questions, until six weeks before.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'About tickets',
            items: [
              {
                title: 'Is there a day ticket?',
                text: 'Yes, £110 for either day, on sale from 1 May if seats are left.',
              },
              {
                title: 'Do I need to book workshops?',
                text: 'No. Sign-up sheets go up at 9am each day, first come, first served.',
              },
              {
                title: 'Can I get an invoice?',
                text: 'Yes. Every booking email has a VAT invoice attached.',
              },
              {
                title: 'Will talks be recorded?',
                text: 'Yes, for ticket holders only, a month after the event.',
              },
            ],
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: 'Made possible by',
            items: [
              { title: 'Don Valley Print' },
              { title: 'Kelham Brewing' },
              { title: 'Steelyard' },
              { title: 'Ash & Oak' },
              { title: 'Paper Mill Lane' },
              { title: 'The Forge Trust' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Booking for a whole studio or class?',
            body: 'Groups of five or more get ten per cent off. Write to us and we will send an invoice.',
            buttons: [
              { text: 'Email Us', link: hello },
              { text: 'See the Venue', link: pageLink('venue') },
            ],
          },
        },
      ],
    },
  ],
};
