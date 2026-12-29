// A barn wedding venue in Suffolk (docs/specs/030-site/site-templates.md "Events").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const weddings = { kind: 'email' as const, email: 'weddings@thornburybarn.co.uk' };
const call = { kind: 'url' as const, url: 'tel:01632960583' };
const map = {
  kind: 'url' as const,
  url: 'https://www.google.com/maps/search/?api=1&query=Thornbury+Barn+Brent+Eleigh+Road+Lavenham',
};

export const WEDDING_VENUE_SITE: SiteTemplate = {
  id: 'wedding-venue',
  name: 'Thornbury Barn',
  label: 'Wedding venue',
  blurb:
    'A wedding venue’s site with its spaces and capacities, packages priced by season and day, open days, rooms to stay in and suppliers.',
  category: 'Events',
  keywords: ['wedding venue', 'barn wedding', 'venue hire', 'ceremony', 'reception', 'open day'],
  theme: templateTheme({
    type: themeType('newsreader', 'manrope', 400, 1.33, {
      headingTracking: -0.02,
      baseSize: 17,
    }),
    palette: {
      background: '#f5efe3',
      surface: '#ebe0cb',
      text: '#2b2119',
      muted: '#65564a',
      accent: '#6f4a2b',
      'accent-ink': '#fbf5ea',
    },
    dark: {
      background: '#17130f',
      surface: '#251f19',
      text: '#f3ebdd',
      muted: '#c2b4a2',
      accent: '#d3a676',
      'accent-ink': '#17130f',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Oak & Cream',
  description:
    'Thornbury Barn is a restored 1790s threshing barn near Lavenham, Suffolk, licensed for ceremonies, for one wedding a day of up to 150 guests, with rooms for sixteen on the farm.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Thornbury Barn',
      buttons: [{ text: 'Book a Viewing', link: pageLink('visit') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Thornbury Barn',
      body: 'Green oak, old brick and an orchard, a mile from Lavenham.',
      note: '© 2027 Thornbury Farm Partnership · Brent Eleigh Road, Lavenham, Suffolk CO10 9PB',
      items: [
        { title: 'Find us', text: 'Brent Eleigh Road\nLavenham, Suffolk CO10 9PB' },
        { title: 'Talk to Jo', text: 'weddings@thornburybarn.co.uk\n01632 960 583' },
        {
          title: 'Viewings',
          text: 'Tuesday to Saturday, by appointment\nOpen days four times a year',
        },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Thornbury Barn, a licensed barn wedding venue near Lavenham in Suffolk: one wedding a day, 150 seated, an orchard ceremony and rooms for sixteen. Prices from £3,200.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Barn weddings near Lavenham, Suffolk',
            heading: 'One wedding a day, in a barn from 1790.',
            body: 'A threshing barn of green oak and old brick, an orchard for your vows and a farmhouse for the morning after. The whole farm is yours from 11am to midnight.',
            buttons: [
              { text: 'Book a Viewing', link: pageLink('visit') },
              { text: 'See Packages', link: pageLink('packages') },
            ],
            image: {
              art: 'arches',
              alt: 'The oak cruck frame of the threshing barn lit with festoon lights at dusk',
            },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'At a glance',
            heading: 'The farm in numbers',
            items: [
              { title: '150', text: 'Guests seated for dinner' },
              { title: '200', text: 'Guests in the evening' },
              { title: '16', text: 'Guests sleep on the farm' },
              { title: '1', text: 'Wedding a day, never two' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'The spaces',
            heading: 'Three places for one day',
            body: 'Vows, drinks and dinner, a short walk from each other across the yard.',
            items: [
              {
                icon: 'heart',
                title: 'The Orchard',
                text: 'Licensed for ceremonies under the old Bramley trees, 150 seated. The Cart Lodge if it rains.',
                image: { art: 'leaf', alt: 'Rows of chairs between apple trees in blossom' },
              },
              {
                icon: 'utensils',
                title: 'The Threshing Barn',
                text: 'Dinner and dancing under a forty-foot oak roof, 150 seated, 200 in the evening.',
                image: { art: 'arches', alt: 'Long tables laid beneath the barn’s oak trusses' },
              },
              {
                icon: 'coffee',
                title: 'The Granary',
                text: 'Our bar and lounge, with a wood burner and a terrace over the fields.',
                image: {
                  art: 'stack',
                  alt: 'The brick granary with its doors open onto a terrace',
                },
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Prices',
            heading: 'Exclusive use, priced by season',
            body: 'Saturday prices for 2027 and 2028. Weekdays and winter cost less.',
            items: [
              {
                title: 'Winter',
                meta: '£5,400',
                text: 'November to March. Log fires lit and candles everywhere.',
                points: ['Fridays and Sundays £4,200', 'Weekdays £3,200'],
                button: { text: 'See Every Date', link: pageLink('packages') },
              },
              {
                title: 'Summer',
                meta: '£9,800',
                text: 'May to September. Long light, the orchard and the terrace.',
                points: ['Fridays and Sundays £7,900', 'Weekdays £5,600'],
                button: { text: 'See Every Date', link: pageLink('packages') },
              },
              {
                title: 'Spring and autumn',
                meta: '£7,800',
                text: 'April and October. Blossom or apples on the trees.',
                points: ['Fridays and Sundays £6,200', 'Weekdays £4,400'],
                button: { text: 'See Every Date', link: pageLink('packages') },
              },
            ],
            note: 'Includes the barn, orchard, granary, furniture and your coordinator. Catering by our approved caterers.',
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'Married here',
            heading: 'Hannah and Theo, September 2026',
            items: [
              {
                text: 'Jo made the day feel like ours, and the barn at night took everyone’s breath away.',
                title: 'Hannah and Theo Ashworth',
                meta: '140 guests, an orchard ceremony',
                image: {
                  art: 'portrait',
                  alt: 'Hannah and Theo laughing under the apple trees after their vows',
                },
              },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'Weddings here',
            heading: 'Through the year',
            items: [
              {
                image: { art: 'leaf', alt: 'Blossom over the orchard aisle in April' },
                title: 'April',
              },
              { image: { art: 'sun', alt: 'Guests on the terrace at golden hour' }, title: 'June' },
              {
                image: { art: 'arches', alt: 'The barn doors open on a warm night' },
                title: 'August',
              },
              {
                image: { art: 'peaks', alt: 'Morning mist over the Brett valley' },
                title: 'October',
              },
              {
                image: { art: 'rings', alt: 'Candles and a fire in the granary' },
                title: 'December',
              },
              {
                image: { art: 'waves', alt: 'Frost on the fields behind the barn' },
                title: 'February',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            eyebrow: 'Open day',
            heading: 'Come and see it laid for a wedding.',
            body: 'Our next open day is Sunday 7 March 2027, 11am to 3pm, with the barn dressed, the caterers cooking and Jo on hand. Or book a private viewing any Tuesday to Saturday.',
            buttons: [
              { text: 'Book a Viewing', link: pageLink('visit') },
              { text: 'Call Jo', link: call },
            ],
            image: {
              art: 'sun',
              alt: 'Couples walking up the farm track towards the barn on an open day',
            },
          },
        },
      ],
    },
    {
      key: 'weddings',
      title: 'Weddings',
      route: '/weddings',
      description:
        'Weddings at Thornbury Barn: a licensed ceremony in the orchard or Cart Lodge, how the day runs from 11am to midnight, and answers to the questions couples ask.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Your wedding here',
            heading: 'Vows, dinner and dancing, without moving your guests.',
            body: 'Thornbury is licensed for civil ceremonies and partnerships, so you can marry in the orchard or the Cart Lodge, eat in the barn and dance until midnight, all on one farm. Celebrants and blessings are welcome too.',
            buttons: [
              { text: 'See Packages', link: pageLink('packages') },
              { text: 'Book a Viewing', link: pageLink('visit') },
            ],
            image: {
              art: 'leaf',
              alt: 'A couple saying their vows under a birch arch in the orchard',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'The day',
            heading: 'How a Thornbury day runs',
            body: 'A Saturday in summer. Every wedding is planned with Jo, so yours can be different.',
            items: [
              {
                title: '11am, the farm is yours',
                text: 'Suppliers arrive, the farmhouse fills with flowers and hairspray.',
              },
              {
                title: '2pm, the ceremony',
                text: 'In the orchard, with the Cart Lodge ready if the weather turns.',
              },
              {
                title: '5pm, dinner in the barn',
                text: 'Drinks on the granary terrace, then long tables under the oak.',
              },
              {
                title: 'Midnight, carriages',
                text: 'Music ends at 11.30pm; sixteen of you walk to bed.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From Jo',
            heading: 'Why we only do one a day',
            body: 'When Tom and I restored the barn in 2015 we promised ourselves it would never feel like a conveyor belt. So there is one wedding a day, I am with you from the first viewing to the last dance, and we never rush you out.\n\nWe have hosted 412 weddings now. I still cry at most of them.',
            buttons: [
              { text: 'Write to Jo', link: weddings },
              { text: 'See the Spaces', link: pageLink('spaces') },
            ],
            image: { art: 'portrait', alt: 'Jo Hartley, who runs Thornbury Barn' },
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Questions',
            heading: 'What couples ask us',
            items: [
              {
                title: 'How do we book the registrars?',
                text: 'Through the Suffolk Registration Service once your date is held with us. We give you the form.',
              },
              {
                title: 'Can we bring our own caterer?',
                text: 'You choose from four approved caterers who know the barn kitchen. Your own cake and sweets are welcome.',
              },
              {
                title: 'Is there a curfew?',
                text: 'Music finishes at 11.30pm and the bar at midnight, for our neighbours in the village.',
              },
              {
                title: 'Is the farm accessible?',
                text: 'The barn, granary and orchard path are step-free, with an accessible toilet and one ground floor bedroom.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            eyebrow: 'Dates',
            heading: 'Summer 2028 Saturdays are going.',
            body: 'Ask Jo which dates are free and she will hold one for a week.',
            buttons: [
              { text: 'Check a Date', link: weddings },
              { text: 'See Prices', link: pageLink('packages') },
            ],
          },
        },
      ],
    },
    {
      key: 'spaces',
      title: 'The Spaces',
      route: '/spaces',
      description:
        'The spaces at Thornbury Barn: the Threshing Barn for 150, the licensed Orchard and Cart Lodge, the Granary bar and the farmhouse, with capacities for each.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The spaces',
            heading: 'Green oak, old brick and an orchard.',
            body: 'Four buildings and an orchard around a cobbled yard, restored by the family who have farmed here since 1931. Everything is a short walk from everything else.',
            buttons: [
              { text: 'Book a Viewing', link: pageLink('visit') },
              { text: 'See Packages', link: pageLink('packages') },
            ],
            image: {
              art: 'stack',
              alt: 'The barn, granary and cart lodge around the cobbled yard from above',
            },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Each space',
            heading: 'Where each part of the day happens',
            body: 'All included in exclusive use.',
            buttons: [{ text: 'Ask for the Floor Plan', link: weddings }],
            items: [
              {
                title: 'The Threshing Barn',
                meta: '150 seated · 200 evening',
                text: 'A 1790 aisled barn with a forty-foot oak roof, a sprung oak dance floor and underfloor heating for winter.',
                image: { art: 'arches', alt: 'The barn laid with long tables and candles' },
              },
              {
                title: 'The Orchard',
                meta: 'Licensed · 150 seated',
                text: 'Sixty Bramley and Cox trees with an aisle mown through the middle and a birch arch at the end.',
                image: { art: 'leaf', alt: 'An aisle of chairs through the orchard' },
              },
              {
                title: 'The Cart Lodge',
                meta: 'Licensed · 120 seated',
                text: 'Open-fronted and timber-framed, looking onto the orchard: the ceremony room when it rains.',
                image: { art: 'grid', alt: 'Chairs under the timber frame of the cart lodge' },
              },
              {
                title: 'The Granary',
                meta: 'Bar and lounge · 80',
                text: 'Our own bar, sofas by the wood burner, and a terrace for drinks over the Brett valley.',
                image: { art: 'rings', alt: 'Guests by the granary fire in the evening' },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Capacities',
            heading: 'How many fit where',
            items: [
              { title: '150', text: 'Seated dinner in the barn, on long or round tables' },
              { title: '200', text: 'Standing in the evening, barn and granary together' },
              { title: '150', text: 'Ceremony in the orchard; 120 in the Cart Lodge' },
              { title: '40', text: 'Smallest wedding we host, on weekdays' },
            ],
          },
        },
        {
          variant: 'gallery.feature',
          content: {
            eyebrow: 'Around the farm',
            heading: 'Corners couples love',
            items: [
              {
                image: { art: 'arches', alt: 'The barn doors framing the sunset' },
                title: 'The great doors at sunset',
              },
              {
                image: { art: 'leaf', alt: 'The orchard in autumn' },
                title: 'The orchard in October',
              },
              { image: { art: 'sun', alt: 'The granary terrace' }, title: 'Granary terrace' },
              {
                image: { art: 'peaks', alt: 'The Brett valley from the top field' },
                title: 'The top field',
              },
              {
                image: { art: 'stack', alt: 'The cobbled yard with lanterns' },
                title: 'The yard at night',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'See the spaces for yourself',
            body: 'Private viewings Tuesday to Saturday, about an hour with Jo.',
            buttons: [{ text: 'Book a Viewing', link: pageLink('visit') }],
          },
        },
      ],
    },
    {
      key: 'packages',
      title: 'Packages',
      route: '/packages',
      description:
        'Thornbury Barn wedding packages and prices for 2027 and 2028: venue hire by season and day from £3,200, the whole weekend with rooms, and small weekday weddings.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: '2027 and 2028 prices',
            heading: 'Every price, before you ask.',
            body: 'All our prices are for exclusive use of the whole farm, with furniture, your coordinator and our bar team included. Catering, drinks and flowers are with the suppliers you choose.',
            buttons: [
              { text: 'Check a Date', link: weddings },
              { text: 'Book a Viewing', link: pageLink('visit') },
            ],
            image: {
              art: 'rings',
              alt: 'Two wedding rings resting on a linen napkin at a barn table',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Packages',
            heading: 'Three ways to marry here',
            body: 'Most couples take the wedding day; the weekend is the one they tell us they are glad they chose.',
            items: [
              {
                title: 'The wedding day',
                meta: 'from £3,200',
                text: 'Exclusive use from 11am to midnight. Prices by season and day below.',
                points: ['All spaces and furniture', 'Your coordinator'],
                button: { text: 'Check a Date', link: weddings },
              },
              {
                title: 'The whole weekend',
                meta: '£13,500',
                text: 'Friday noon to Sunday noon in summer: the farm, the farmhouse and three shepherd’s huts for two nights.',
                points: [
                  'Rooms for sixteen, two nights',
                  'Friday welcome party in the granary',
                  'Saturday wedding, 11am to midnight',
                  'Sunday breakfast in the barn',
                ],
                button: { text: 'Hold a Weekend', link: weddings },
              },
              {
                title: 'Small weekday wedding',
                meta: '£2,400',
                text: 'Monday to Thursday, up to 40 guests, the Cart Lodge and the granary.',
                points: ['Ceremony and dinner', '11am to 6pm'],
                button: { text: 'Ask About Dates', link: weddings },
              },
            ],
            note: 'A 25% deposit holds your date; the rest is due twelve weeks before.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Venue hire',
            heading: 'The wedding day, by season and day',
            body: 'Exclusive use, 11am to midnight. Bank holiday Sundays are priced as Saturdays.',
            items: [
              { title: 'Summer Saturday', meta: '£9,800', text: 'May to September.' },
              { title: 'Summer Friday or Sunday', meta: '£7,900', text: 'May to September.' },
              { title: 'Spring or autumn Saturday', meta: '£7,800', text: 'April and October.' },
              {
                title: 'Spring or autumn Friday or Sunday',
                meta: '£6,200',
                text: 'April and October.',
              },
              {
                title: 'Summer weekday',
                meta: '£5,600',
                text: 'Monday to Thursday, May to September.',
              },
              {
                title: 'Spring or autumn weekday',
                meta: '£4,400',
                text: 'Monday to Thursday, April and October.',
              },
              { title: 'Winter Saturday', meta: '£5,400', text: 'November to March, fires lit.' },
              { title: 'Winter Friday or Sunday', meta: '£4,200', text: 'November to March.' },
              {
                title: 'Winter weekday',
                meta: '£3,200',
                text: 'Monday to Thursday, November to March.',
              },
              {
                title: 'Christmas Eve or New Year’s Eve',
                meta: '£7,500',
                text: 'Whatever the day of the week.',
              },
            ],
            note: 'Prices for 2029 are published each January. Dates are held for a week while you decide.',
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Included',
            heading: 'What every wedding has',
            body: 'No hidden hire charges.',
            items: [
              {
                icon: 'home',
                title: 'The whole farm',
                text: 'Barn, orchard, cart lodge, granary and yard, with no other events on the day.',
              },
              {
                icon: 'users',
                title: 'Jo, your coordinator',
                text: 'From the first visit to the last dance, plus a final run-through a month before.',
              },
              {
                icon: 'layers',
                title: 'Furniture and lights',
                text: 'Oak trestle tables, 200 cross-back chairs, festoon lights and candles.',
              },
              {
                icon: 'car',
                title: 'Parking and taxis',
                text: 'Parking for 80 cars overnight, and a list of local taxi firms we trust.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'About paying',
            items: [
              {
                title: 'Can we pay in stages?',
                text: 'Yes. After the deposit, pay any amount whenever you like until twelve weeks before.',
              },
              {
                title: 'Is VAT included?',
                text: 'Every price on this page includes VAT.',
              },
              {
                title: 'What if we need to move the date?',
                text: 'Move once at no charge, up to six months before, to any free date of the same price.',
              },
              {
                title: 'Do you charge corkage?',
                text: 'Our bar runs the drinks. For your own wine with dinner, corkage is £12 a bottle.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            eyebrow: 'Next step',
            heading: 'Hold a date for a week, free.',
            body: 'Tell Jo the date and roughly how many guests.',
            buttons: [
              { text: 'Check a Date', link: weddings },
              { text: 'Call Jo', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'visit',
      title: 'Visit',
      route: '/visit',
      description:
        'Visit Thornbury Barn near Lavenham: open days in 2027, private viewings, the farmhouse and shepherd’s huts to stay in, our approved suppliers and how to find us.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Come and see',
            heading: 'Viewings and open days',
            body: 'Private viewings take about an hour, Tuesday to Saturday, with Jo. Open days show the barn dressed for a wedding with our caterers and florists there to meet.',
            buttons: [
              { text: 'Book a Viewing', link: weddings },
              { text: 'Get Directions', link: map },
            ],
            image: {
              art: 'peaks',
              alt: 'The farm track to Thornbury Barn across the Suffolk fields',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Open days',
            heading: 'Open days in 2027',
            body: 'Free. Book a time so we can show you round properly.',
            items: [
              {
                title: 'Sunday 7 March',
                meta: '11am to 3pm',
                text: 'Winter dressing, fires lit, tasting with Hearth & Harvest.',
                button: { text: 'Book a Time', link: weddings },
              },
              {
                title: 'Sunday 25 April',
                meta: '11am to 3pm',
                text: 'Blossom in the orchard, ceremony set up.',
                button: { text: 'Book a Time', link: weddings },
              },
              {
                title: 'Wednesday 16 June',
                meta: '5pm to 8pm',
                text: 'A summer evening, with the terrace bar open.',
                button: { text: 'Book a Time', link: weddings },
              },
              {
                title: 'Sunday 26 September',
                meta: '11am to 3pm',
                text: 'Harvest, apples on the trees, every supplier here.',
                button: { text: 'Book a Time', link: weddings },
              },
            ],
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Staying over',
            heading: 'Rooms for sixteen on the farm',
            body: 'Included in the whole weekend, or from £650 a night with a wedding day.',
            buttons: [{ text: 'Ask About Rooms', link: weddings }],
            items: [
              {
                title: 'The Farmhouse',
                meta: 'Sleeps 10 · five bedrooms',
                text: 'The Georgian farmhouse, with a kitchen table for twelve and a bridal room upstairs.',
                image: { art: 'arches', alt: 'The pink-washed farmhouse behind its garden wall' },
              },
              {
                title: 'The Shepherd’s Huts',
                meta: 'Three huts · sleep 2 each',
                text: 'In the top field with a wood burner each and showers in the old dairy.',
                image: { art: 'sun', alt: 'Three shepherd’s huts on the hill at dawn' },
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Suppliers',
            heading: 'People who know the barn',
            items: [
              { title: 'Hearth & Harvest, catering' },
              { title: 'Wild Meadow, flowers' },
              { title: 'Brett Valley Bakehouse, cakes' },
              { title: 'Sam Ellery, photography' },
              { title: 'The Orwell Quartet, music' },
              { title: 'Lavenham Cars, taxis' },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book a viewing',
            heading: 'Tell us about your wedding',
            body: 'Jo replies within a day with free dates and a time to visit.',
            items: [
              { icon: 'map', title: 'Address', text: 'Brent Eleigh Road, Lavenham CO10 9PB' },
              { icon: 'phone', title: 'Phone', text: '01632 960 583' },
              { icon: 'mail', title: 'Email', text: 'weddings@thornburybarn.co.uk' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Hannah and Theo' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Date or season', meta: 'text', text: 'A Saturday in June 2028' },
              { title: 'Guests', meta: 'select', text: 'Up to 40, 40 to 100, 100 to 150' },
              {
                title: 'Anything else',
                meta: 'textarea',
                text: 'Ceremony here, the weekend, questions',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
  ],
};
