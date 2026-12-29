// A basement cocktail bar (docs/specs/030-site/site-templates.md "The templates"), dark first.
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'booths@lowtidebar.co.uk' };
const hire = { kind: 'email' as const, email: 'events@lowtidebar.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Tib%20Street%20Manchester',
};

export const COCKTAIL_BAR_SITE: SiteTemplate = {
  id: 'cocktail-bar',
  name: 'Low Tide',
  label: 'Cocktail bar',
  blurb:
    'A late-night cocktail bar with its signature drinks list, booth bookings with minimum spends and private hire.',
  category: 'Food & Drink',
  keywords: [
    'cocktail bar',
    'bar',
    'cocktails',
    'speakeasy',
    'nightlife',
    'booth booking',
    'private hire',
  ],
  theme: templateTheme({
    type: themeType('syne', 'dm-sans', 800, 1.4, { headingTracking: -0.03 }),
    // Night: neon pink on deep blue-black ink, darker still in dark mode.
    palette: {
      background: '#0d0f1a',
      surface: '#171a2b',
      text: '#eef0ff',
      muted: '#a9aed0',
      accent: '#ff4fa3',
      'accent-ink': '#0d0f1a',
    },
    dark: {
      background: '#07080f',
      surface: '#11131f',
      text: '#eef0ff',
      muted: '#a3a8c8',
      accent: '#ff6bb3',
      'accent-ink': '#07080f',
    },
    shape: 'soft',
    motion: 'lively',
  }),
  look: 'Neon Ink',
  description:
    'Low Tide is a basement cocktail bar on Tib Street in Manchester’s Northern Quarter: twelve signature cocktails, eight booths to book and a bar open until 2am.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Low Tide',
      buttons: [{ text: 'Book a Booth', link: pageLink('booths') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Low Tide',
      body: 'Down the stairs under the record shop, Northern Quarter.',
      note: '© 2026 Low Tide Bar Ltd · Over-18s only, ID checked at the door · Please drink responsibly',
      items: [
        { title: 'Find Us', text: 'Basement, 31 Tib Street\nManchester M4 1LX' },
        { title: 'Open', text: 'Wednesday to Sunday\n5pm until late' },
        { title: 'Booths', text: 'booths@lowtidebar.co.uk\n01632 960 318' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Low Tide, a basement cocktail bar in Manchester’s Northern Quarter: twelve signature cocktails, the classics done right and eight booths to book. Open until 2am at weekends.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Basement bar, Northern Quarter, Manchester',
            heading: 'Down the stairs, the night slows right down.',
            body: 'Eight velvet booths, a long copper bar and a list of drinks we have spent two years getting right. Walk-ins at the bar, booths by booking.',
            buttons: [
              { text: 'Book a Booth', link: pageLink('booths') },
              { text: 'See the Drinks', link: pageLink('drinks') },
            ],
            image: {
              art: 'waves',
              alt: 'The copper bar glowing under pink neon, bottles lit from behind',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'House signatures',
            heading: 'Start with one of these',
            body: 'Four from a list of twelve. Every one is made with something we have made ourselves.',
            items: [
              {
                title: 'Low Tide',
                meta: '£12',
                text: 'Gin, samphire, fino sherry and a sea-salt tonic. Our first drink, and still the most ordered.',
              },
              {
                title: 'Night Bus',
                meta: '£13',
                text: 'Rye, cherry, cold brew and bitter orange, stirred down.',
              },
              {
                title: 'Pink Static',
                meta: '£12',
                text: 'Rhubarb, mezcal, lime and a little chilli. Sour, smoky, bright.',
              },
              {
                title: 'Undertow',
                meta: '£9',
                text: 'Alcohol-free: verjus, green tea, pear and soda.',
                points: ['Zero proof'],
              },
            ],
            note: 'All cocktails can be made without alcohol from £8.',
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Low Tide',
            heading: 'Why people stay for a second',
            body: 'A bar for long conversations, first dates and the last drink of a good night.',
            items: [
              {
                icon: 'sparkles',
                title: 'Everything made here',
                text: 'Cordials, bitters, syrups and clear ice, prepared every afternoon before the doors open.',
              },
              {
                icon: 'music',
                title: 'Records, not playlists',
                text: 'Soul, jazz and disco on vinyl, picked from the shop upstairs, never too loud to talk over.',
              },
              {
                icon: 'clock',
                title: 'Open late',
                text: 'Until 1am Wednesday and Thursday, 2am Friday and Saturday, and midnight on Sundays.',
              },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'After dark',
            heading: 'Inside Low Tide',
            items: [
              {
                image: { art: 'rings', alt: 'A coupe of Pink Static on the copper bar' },
                title: 'Pink Static',
              },
              {
                image: { art: 'arches', alt: 'A curved velvet booth lit by a single lamp' },
                title: 'Booth four',
              },
              {
                image: { art: 'stripes', alt: 'The back bar of bottles under neon' },
                title: 'The back bar',
              },
              {
                image: { art: 'waves', alt: 'A bartender pouring over a block of clear ice' },
                title: 'Clear ice',
              },
              {
                image: { art: 'blob', alt: 'The neon wave sign at the foot of the stairs' },
                title: 'The stairs',
              },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Overheard',
            heading: 'What people say on the way out',
            items: [
              {
                text: 'The best drinks in the Northern Quarter, and the staff remember how you like your Martini.',
                title: 'Jodie Kerr',
                meta: 'Ancoats',
                image: { art: 'portrait' },
              },
              {
                text: 'We booked a booth for my sister’s thirtieth and it felt like the whole bar was ours.',
                title: 'Marcus Adebayo',
                meta: 'Birthday booking',
                image: { art: 'portrait' },
              },
              {
                text: 'Finally, alcohol-free drinks that get as much thought as the rest of the menu.',
                title: 'Sinead Farrell',
                meta: 'Chorlton',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Friday booths go by Wednesday.',
            body: 'Book a booth for two to ten, or take a chance at the bar: we always keep it free for walk-ins.',
            buttons: [
              { text: 'Book a Booth', link: pageLink('booths') },
              { text: 'Find Us', link: map },
            ],
          },
        },
      ],
    },
    {
      key: 'drinks',
      title: 'Drinks',
      route: '/drinks',
      description:
        'The Low Tide drinks list: twelve house signatures, the classics, zero-proof cocktails, wine, beer and bar snacks, with prices.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Drinks',
            heading: 'Twelve signatures and every classic you can name.',
            body: 'The list changes with the seasons, twice a year. If you do not see what you fancy, tell the bartender what you like and they will make you something.',
            buttons: [
              { text: 'Book a Booth', link: pageLink('booths') },
              { text: 'Private Hire', link: pageLink('hire') },
            ],
            image: {
              art: 'rings',
              alt: 'Three cocktails in cut-glass tumblers on a dark marble table',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Signatures',
            heading: 'The house list',
            body: 'Winter 2026. Prices include VAT; a 10% service charge is added to booth tabs.',
            items: [
              {
                title: 'Low Tide',
                meta: '£12',
                text: 'Gin, samphire, fino sherry, sea-salt tonic.',
              },
              {
                title: 'Night Bus',
                meta: '£13',
                text: 'Rye whiskey, cherry, cold brew, bitter orange.',
              },
              {
                title: 'Pink Static',
                meta: '£12',
                text: 'Mezcal, rhubarb, lime, chilli.',
              },
              {
                title: 'Velvet Hour',
                meta: '£13',
                text: 'Cognac, brown butter, pear, champagne.',
              },
              {
                title: 'Canal Street',
                meta: '£12',
                text: 'Vodka, passion fruit, vanilla, prosecco on the side.',
              },
              {
                title: 'Soft Landing',
                meta: '£11',
                text: 'Aged rum, banana, coconut, nutmeg. Served long.',
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Classics',
            heading: 'Done the way they should be',
            body: 'Choose your spirit, or let us. Premium spirits from £3 more.',
            items: [
              {
                title: 'Martini',
                meta: '£12',
                text: 'Gin or vodka, as wet or dry as you like, olive or twist.',
              },
              {
                title: 'Negroni',
                meta: '£11',
                text: 'Equal parts, stirred over a block of clear ice.',
              },
              {
                title: 'Old Fashioned',
                meta: '£12',
                text: 'Bourbon or rye, demerara and our own bitters.',
              },
              {
                title: 'Margarita',
                meta: '£11',
                text: 'Tequila, lime and orange, salt on half the rim.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Zero proof',
            heading: 'No alcohol, no compromise',
            body: 'Made with the same care and the same homemade cordials as everything else.',
            items: [
              {
                title: 'Undertow',
                meta: '£9',
                text: 'Verjus, green tea, pear and soda.',
              },
              {
                title: 'Rose Tint',
                meta: '£8',
                text: 'Rhubarb shrub, pink grapefruit, tonic.',
              },
              {
                title: 'Alcohol-free beer',
                meta: '£5',
                text: 'A hazy pale from a Manchester brewery.',
              },
            ],
            note: 'Bar snacks until 11pm: smoked almonds £4, gildas £6, a cheese plate £12.',
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'At the bar',
            heading: 'Good to know',
            items: [
              {
                title: 'Do you have a dress code?',
                text: 'No. Come as you are. We do ask that you leave sports kit and fancy dress for another bar.',
              },
              {
                title: 'Can you cater for allergies?',
                text: 'Yes. Tell your bartender and they will check every ingredient, and our cordials are listed in a book behind the bar.',
              },
              {
                title: 'Do you serve food?',
                text: 'Small plates only, until 11pm. There are plenty of good places to eat on Tib Street first.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'booths',
      title: 'Book a Booth',
      route: '/book-a-booth',
      description:
        'Book a booth at Low Tide, Manchester: velvet booths for two to ten with minimum spends that go on drinks, held for two and a half hours.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Booths',
            heading: 'Your own corner of the bar.',
            body: 'Eight curved velvet booths, each with table service and a lamp you can dim. The minimum spend all goes on drinks and snacks; there is no booking fee.',
            buttons: [
              { text: 'Request a Booth', link: email },
              { text: 'See the Drinks', link: pageLink('drinks') },
            ],
            image: { art: 'arches', alt: 'A row of curved velvet booths under low lamps' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Booth sizes',
            heading: 'Minimum spends, per booth',
            body: 'Sunday to Thursday spends are half the Friday and Saturday price shown.',
            items: [
              {
                title: 'Snug for Two',
                meta: '£60',
                text: 'Friday and Saturday, after 7pm.',
                points: ['Two seats by the bar', 'Table service', 'Held for two hours'],
                button: { text: 'Book the Snug', link: email },
              },
              {
                title: 'Booth for Six',
                meta: '£180',
                text: 'Our most booked, for birthdays and leaving drinks.',
                points: [
                  'Up to six guests',
                  'Table service all night',
                  'A bottle of house fizz on arrival',
                  'Held for two and a half hours',
                ],
                button: { text: 'Book a Booth', link: email },
              },
              {
                title: 'The Vault',
                meta: '£400',
                text: 'The curtained back room, for eight to ten.',
                points: ['Your own bartender', 'Choose the records', 'Held for three hours'],
                button: { text: 'Book the Vault', link: email },
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Request a booth',
            heading: 'Tell us when you’re coming',
            body: 'We confirm by email within a few hours and take a £20 card deposit, which comes off your bill.',
            items: [
              { icon: 'mail', title: 'Email', text: 'booths@lowtidebar.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 318' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Date', meta: 'text', text: 'Saturday 20 February' },
              { title: 'Arrival time', meta: 'text', text: '8:30pm' },
              { title: 'Booth', meta: 'select', text: 'Booth for Six' },
              { title: 'Guests', meta: 'select', text: '6' },
              {
                title: 'Occasion or requests',
                meta: 'textarea',
                text: 'A birthday, could you bring a candle?',
              },
            ],
            buttons: [{ text: 'Request My Booth' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Booking',
            heading: 'Booth questions',
            items: [
              {
                title: 'What if we don’t reach the minimum spend?',
                text: 'The difference is added to the bill, but in two years it has happened four times.',
              },
              {
                title: 'How late can we arrive?',
                text: 'We hold a booth for twenty minutes, then give it to people waiting at the bar.',
              },
              {
                title: 'Can we cancel?',
                text: 'Up to 48 hours before for a full refund of the deposit. After that we keep it.',
              },
              {
                title: 'Is the bar accessible?',
                text: 'Low Tide is down a flight of twenty steps with a handrail and no lift. We are sorry, and we are saving for one.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'More than ten of you?',
            body: 'Hire the whole bar for up to ninety.',
            buttons: [{ text: 'Private Hire', link: pageLink('hire') }],
          },
        },
      ],
    },
    {
      key: 'hire',
      title: 'Private Hire',
      route: '/private-hire',
      description:
        'Hire Low Tide, Manchester, for parties, launches and work drinks: the Vault for ten, or the whole basement bar for up to ninety, with drinks packages.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Private hire',
            heading: 'The whole bar, just your guests.',
            body: 'Birthdays, engagements, product launches and the team’s Christmas. We will plan the drinks, the records and the timings with you.',
            buttons: [
              { text: 'Enquire About Hire', link: hire },
              { text: 'See the Drinks', link: pageLink('drinks') },
            ],
            image: {
              art: 'stripes',
              alt: 'The bar dressed for a party, neon lights and a crowd at the copper bar',
            },
          },
        },
        {
          variant: 'stats.spotlight',
          content: {
            eyebrow: 'The space',
            heading: 'What fits downstairs',
            items: [
              { title: '90', text: 'Guests standing, for the whole bar' },
              { title: '48', text: 'Seated across the eight booths' },
              { title: '10', text: 'In the Vault, behind its curtain' },
              { title: '2am', text: 'Latest finish on Friday and Saturday' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Included',
            heading: 'Everything comes with the room',
            body: 'Hire is free on a minimum spend: Sunday to Wednesday from £1,500, Thursday from £2,500, Friday and Saturday from £5,000.',
            items: [
              {
                icon: 'users',
                title: 'Your own team',
                text: 'Bartenders and a host for the night, plus a door person.',
              },
              {
                icon: 'sparkles',
                title: 'A drink of your own',
                text: 'We will create a cocktail for the night and name it after you.',
              },
              {
                icon: 'music',
                title: 'The music',
                text: 'Our records, your playlist, or room for a DJ by the bar.',
              },
              {
                icon: 'utensils',
                title: 'Food',
                text: 'Bar snacks or platters from the kitchen next door, from £14 a head.',
              },
              {
                icon: 'image',
                title: 'A screen',
                text: 'For speeches and slides, if the night needs them.',
              },
              {
                icon: 'ticket',
                title: 'Guest list',
                text: 'Names on the door, so nobody waits on the street.',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Recently hosted',
            heading: 'Parties we have thrown this year',
            items: [
              { title: 'A record label launch' },
              { title: 'Three engagement parties' },
              { title: 'A gin brand’s tasting' },
              { title: 'A hospital ward’s Christmas' },
              { title: 'Forty birthdays' },
              { title: 'A book launch' },
            ],
          },
        },
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Enquire',
            heading: 'Tell us about your night',
            body: 'Lou, who runs our events, will come back to you within two working days with dates and a quote.',
            items: [
              { icon: 'mail', title: 'Events', text: 'events@lowtidebar.co.uk' },
              { icon: 'map', title: 'Address', text: 'Basement, 31 Tib Street, Manchester M4 1LX' },
            ],
            image: { art: 'blob', alt: 'Glasses of fizz lined up on the bar before a party' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Date', meta: 'text', text: 'Friday 10 December 2027' },
              { title: 'Guests', meta: 'select', text: '60' },
              {
                title: 'The occasion',
                meta: 'textarea',
                text: 'Our agency’s Christmas party, 7pm until late',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
  ],
};
