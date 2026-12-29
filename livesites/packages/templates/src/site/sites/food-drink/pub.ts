// A village pub with a kitchen (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'landlord@theploughashwell.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960246' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=High%20Street%20Ashwell%20Hertfordshire',
};

export const PUB_SITE: SiteTemplate = {
  id: 'pub',
  name: 'The Plough at Ashwell',
  label: 'Village pub',
  blurb:
    'A village pub with its food and drinks lists, Sunday roasts, quiz and music nights, a garden and how to find it.',
  category: 'Food & Drink',
  keywords: [
    'pub',
    'gastropub',
    'inn',
    'sunday roast',
    'real ale',
    'beer garden',
    'quiz night',
    'dog friendly',
  ],
  theme: templateTheme({
    type: themeType('playfair-display', 'lora', 700, 1.36, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    // Heritage: racing green on ivory by day, a brass accent on a green-black snug at night.
    palette: {
      background: '#f4f0e4',
      surface: '#fbf8ef',
      text: '#1d2a22',
      muted: '#4c5a50',
      accent: '#1f4d36',
      'accent-ink': '#f6efd9',
    },
    dark: {
      background: '#14201a',
      surface: '#1c2b23',
      text: '#efe8d4',
      muted: '#c0b89f',
      accent: '#c9a54a',
      'accent-ink': '#14201a',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Brass & Ivy',
  description:
    'The Plough at Ashwell is a seventeenth-century village pub in north Hertfordshire with real ales, a proper kitchen, Sunday roasts, a Tuesday quiz and a dog-friendly garden.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'The Plough',
      buttons: [{ text: 'Book a Table', link: pageLink('find') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'The Plough at Ashwell',
      body: 'A free house on the High Street since 1682, with fires lit from October to April.',
      note: '© 2026 The Plough at Ashwell · Please drink responsibly · Over-18s only at the bar after 9pm',
      items: [
        { title: 'Find Us', text: '57 High Street\nAshwell SG7 5NP' },
        { title: 'Open', text: 'Tuesday to Sunday from noon\nClosed Mondays' },
        { title: 'Book', text: 'landlord@theploughashwell.co.uk\n01632 960 246' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'The Plough at Ashwell: a village free house with five real ales, food from a proper kitchen, Sunday roasts, a Tuesday quiz and a big garden for dogs and children.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Free house, Ashwell, Hertfordshire',
            heading: 'Real ale, a roaring fire and a roast worth the drive.',
            body: 'We are a seventeenth-century pub at the top of the High Street with five ales on the pumps, a kitchen that makes everything from scratch, and a garden big enough for the dog, the children and the rest of the village.',
            buttons: [
              { text: 'See the Menu', link: pageLink('food') },
              { text: 'Book a Table', link: pageLink('find') },
            ],
            image: {
              art: 'arches',
              alt: 'The Plough’s whitewashed front with hanging baskets and benches outside',
            },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'At the Plough',
            heading: 'What brings people back',
            body: 'A pub for everybody in the village, and for the walkers coming off the Icknield Way.',
            items: [
              {
                icon: 'utensils',
                title: 'Sunday roast',
                text: 'Three roasts from noon, with Yorkshires the size of your head. Book ahead; we always sell out.',
                image: { art: 'plate', alt: 'Roast sirloin with Yorkshire pudding and gravy' },
              },
              {
                icon: 'star',
                title: 'Five real ales',
                text: 'Cask Marque accredited, with two always from Hertfordshire breweries.',
                image: { art: 'stripes', alt: 'Five hand pumps along the oak bar' },
              },
              {
                icon: 'lightbulb',
                title: 'Tuesday quiz',
                text: 'From 8pm, £2 a head, teams of up to six, and the jackpot rolls over.',
                image: { art: 'grid', alt: 'Answer sheets and pencils on a pub table' },
              },
              {
                icon: 'paw',
                title: 'Dogs welcome',
                text: 'In the bar and the garden, with water bowls, towels and sausages for good dogs.',
                image: { art: 'blob', alt: 'A muddy spaniel asleep by the bar' },
              },
              {
                icon: 'leaf',
                title: 'The garden',
                text: 'An acre of lawn under the walnut tree, with a play area and heaters for spring.',
                image: { art: 'leaf', alt: 'The walnut tree shading the beer garden' },
              },
              {
                icon: 'home',
                title: 'Two open fires',
                text: 'Lit from October to April. Arrive early for the settle by the inglenook.',
                image: { art: 'sun', alt: 'Logs burning in the inglenook fireplace' },
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'From the kitchen',
            heading: 'Pub classics, done properly',
            body: 'Everything is made here by Dan and his team, from the pastry to the ketchup.',
            items: [
              {
                title: 'Beer-battered haddock',
                meta: '£17',
                text: 'Hand-cut chips, crushed peas and tartare sauce.',
              },
              {
                title: 'Steak and ale pie',
                meta: '£18',
                text: 'Shortcrust, buttery mash, greens and a jug of gravy.',
              },
              {
                title: 'The Plough burger',
                meta: '£16',
                text: 'Aged beef, Suffolk brie, onion jam and chips.',
              },
            ],
            note: 'Food served Tuesday to Saturday 12–2:30pm and 6–9pm, Sunday 12–5pm.',
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Locals and visitors',
            heading: 'What people say at the bar',
            items: [
              {
                text: 'The best roast in north Herts, and the landlord still pulls a pint like it matters.',
                title: 'Geoff Partridge',
                meta: 'Ashwell, forty years a regular',
                image: { art: 'portrait' },
              },
              {
                text: 'We walked twelve miles with two spaniels and were welcomed like family. Muddy boots and all.',
                title: 'Asha and Ben Moreland',
                meta: 'Walkers from Royston',
                image: { art: 'portrait' },
              },
              {
                text: 'Quiz night is ruthless and brilliant. We have won twice in three years.',
                title: 'The Usual Suspects',
                meta: 'Tuesday quiz team',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Opening hours',
            heading: 'When we’re open',
            body: 'Bank holiday Mondays we open from noon to 6pm.',
            items: [
              { icon: 'clock', title: 'Tuesday to Thursday', text: '12pm to 11pm' },
              { icon: 'clock', title: 'Friday and Saturday', text: '12pm to midnight' },
              { icon: 'clock', title: 'Sunday', text: '12pm to 10:30pm' },
              { icon: 'phone', title: 'Bookings', text: '01632 960 246' },
            ],
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Booking for Sunday lunch?',
            body: 'Tables go by Thursday. Ring us or send a booking request and we will keep you a spot by the fire.',
            buttons: [
              { text: 'Book a Table', link: pageLink('find') },
              { text: 'Call the Bar', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'food',
      title: 'Food',
      route: '/food',
      description:
        'Food at the Plough at Ashwell: the main menu, sandwiches, Sunday roasts and puddings with prices, plus allergens, children’s portions and dogs’ dinners.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Food',
            heading: 'Proper pub food, made in the kitchen behind the bar.',
            body: 'Dan buys from the butcher in Baldock and the farm shop up the road, and he changes the specials board every Thursday. Children’s portions of most dishes at half price.',
            buttons: [
              { text: 'Book a Table', link: pageLink('find') },
              { text: 'See the Drinks', link: pageLink('drinks') },
            ],
            image: {
              art: 'plate',
              alt: 'A steak and ale pie with mash and a jug of gravy on a scrubbed table',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Main menu',
            heading: 'Lunch and dinner',
            body: 'Allergens are on the specials board and our staff can tell you exactly what is in every dish.',
            items: [
              {
                title: 'Soup of the day',
                meta: '£7.50',
                text: 'With bread and salted butter. Contains gluten, dairy.',
                points: ['Vegetarian'],
              },
              {
                title: 'Ham, egg and chips',
                meta: '£15',
                text: 'Honey-roast ham, two fried eggs, piccalilli. Contains egg, mustard.',
              },
              {
                title: 'Beer-battered haddock',
                meta: '£17',
                text: 'Chips, peas and tartare. Contains fish, gluten, egg. Gluten-free batter on request.',
              },
              {
                title: 'Steak and ale pie',
                meta: '£18',
                text: 'Mash, greens and gravy. Contains gluten, dairy, celery.',
              },
              {
                title: 'Wild mushroom and leek pudding',
                meta: '£16',
                text: 'Suet pastry, mash and red wine gravy. Contains gluten, sulphites.',
                points: ['Vegan'],
              },
              {
                title: 'Sticky toffee pudding',
                meta: '£7.50',
                text: 'Toffee sauce and clotted cream. Contains gluten, dairy, egg.',
                points: ['Vegetarian'],
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Sundays',
            heading: 'The roast the village plans its week around.',
            body: 'Every Sunday from noon to 5pm: beef rump cooked pink, a half chicken or a nut roast, all with goose-fat potatoes, honey parsnips, seasonal greens, cauliflower cheese and a Yorkshire pudding.\n\nWe cook a set number every week, so book by Thursday to be sure of yours.',
            buttons: [{ text: 'Book Sunday Lunch', link: pageLink('find') }],
            image: { art: 'sun', alt: 'Sunday lunch on a table by the window, the garden beyond' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Sunday roasts',
            heading: 'Choose your roast',
            body: 'Children’s roasts are £10. Add extra Yorkshires for £1.50 each.',
            items: [
              {
                title: 'Half Roast Chicken',
                meta: '£19',
                text: 'Free-range, from Church Farm.',
                points: ['Bread sauce', 'Pigs in blankets', 'All the trimmings'],
                button: { text: 'Book a Table', link: pageLink('find') },
              },
              {
                title: 'Rump of Beef',
                meta: '£22',
                text: 'Our most ordered, cooked pink.',
                points: [
                  'Horseradish cream',
                  'Proper gravy',
                  'A giant Yorkshire',
                  'All the trimmings',
                ],
                button: { text: 'Book a Table', link: pageLink('find') },
              },
              {
                title: 'Chestnut Nut Roast',
                meta: '£17',
                text: 'Vegan, and good enough to steal.',
                points: ['Onion gravy', 'Vegan Yorkshire', 'All the trimmings'],
                button: { text: 'Book a Table', link: pageLink('find') },
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Eating here',
            heading: 'Questions about food',
            items: [
              {
                title: 'Do we need to book?',
                text: 'For Sunday lunch and Friday or Saturday nights, yes. Other times we can nearly always find you a table.',
              },
              {
                title: 'Can you do gluten-free?',
                text: 'Yes. Our fryer is used for chips and gluten-free batter only, and we bake gluten-free Yorkshires on Sundays.',
              },
              {
                title: 'Is there a dog menu?',
                text: 'A sausage for £2 or a bowl of roast trimmings on a Sunday for £4. Water is free.',
              },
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
        'Drinks at the Plough at Ashwell: five real ales from Hertfordshire and nearby, ciders, a short wine list and alcohol-free choices, with prices.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Drinks',
            heading: 'Five pumps, all looked after properly.',
            body: 'Our cellar is a cool chalk room under the bar, and every cask is tasted before it goes on. Ask for a taster before you choose; it costs nothing.',
            buttons: [
              { text: 'See the Food', link: pageLink('food') },
              { text: 'What’s On', link: pageLink('whats-on') },
            ],
            image: { art: 'stripes', alt: 'Five brass-topped hand pumps along the oak bar' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'On the pumps this week',
            heading: 'Real ales',
            body: 'Prices are for a pint. Thirds are available for every ale so you can try them all.',
            items: [
              {
                title: 'Plough Bitter',
                meta: '£4.80',
                text: 'Our house ale, brewed for us in Hitchin. 3.8%, copper and biscuity.',
                points: ['Always on'],
              },
              {
                title: 'Chalkdown Golden',
                meta: '£5.10',
                text: 'Pale and citrusy from a brewery near Baldock. 4.2%.',
                points: ['Hertfordshire'],
              },
              {
                title: 'Ashwell Springs Porter',
                meta: '£5.30',
                text: 'Dark, smooth and chocolatey, made with water from the village springs. 4.6%.',
                points: ['Hertfordshire'],
              },
              {
                title: 'Guest ale',
                meta: '£5.20',
                text: 'Changes every week or so. Ask at the bar or check the chalkboard.',
              },
            ],
            note: 'Cask Marque accredited since 2014.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Behind the bar',
            heading: 'Ciders, wines and softs',
            body: 'Wine is by the 175ml glass or the bottle.',
            items: [
              {
                title: 'Orchard cider',
                meta: '£5.20',
                text: 'Still and cloudy, from apples grown in Cambridgeshire. 5.5%.',
              },
              {
                title: 'House red or white',
                meta: '£6.50 · £24',
                text: 'A Spanish Garnacha or a Picpoul de Pinet.',
              },
              {
                title: 'English sparkling',
                meta: '£9 · £42',
                text: 'From a vineyard in Essex, crisp and lovely.',
              },
              {
                title: 'Alcohol-free',
                meta: 'from £3.20',
                text: 'Two alcohol-free beers on draught, elderflower pressé and local apple juice.',
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Breweries we pour',
            heading: 'Friends of the cellar',
            items: [
              { title: 'Morden Green Ales' },
              { title: 'Chalkdown Brewing Co' },
              { title: 'Hinxworth Beerworks' },
              { title: 'Bygrave Brewery' },
              { title: 'Steeple Morden Cider' },
              { title: 'Two Shires Brewing' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Beer festival, 28 to 30 May 2027',
            body: 'Thirty casks in the garden, live music and a hog roast. Entry is free.',
            buttons: [{ text: 'See What’s On', link: pageLink('whats-on') }],
          },
        },
      ],
    },
    {
      key: 'whats-on',
      title: 'What’s On',
      route: '/whats-on',
      description:
        'What’s on at the Plough at Ashwell: the Tuesday quiz, steak night, folk sessions and the dates for the beer festival, bonfire night and Christmas.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'What’s on',
            heading: 'Something on most nights.',
            body: 'Quiz on Tuesdays, steak on Wednesdays and the fiddles out on the first Thursday of the month. All free to come along.',
            buttons: [
              { text: 'Book a Table', link: pageLink('find') },
              { text: 'Join the Email List', link: email },
            ],
            image: { art: 'rings', alt: 'Quiz sheets and pencils on a table by the fire' },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Every week',
            heading: 'The regulars',
            body: 'Nothing to book except a table for steak night.',
            items: [
              {
                icon: 'lightbulb',
                title: 'Tuesday: the quiz',
                text: 'From 8pm. Teams of up to six, £2 a head, a meat raffle at half time and a rolling jackpot.',
              },
              {
                icon: 'utensils',
                title: 'Wednesday: steak night',
                text: 'Two 8oz sirloins with chips and a bottle of house wine for £50.',
              },
              {
                icon: 'music',
                title: 'First Thursday: folk session',
                text: 'Bring an instrument or just listen. From 8:30pm in the snug.',
              },
              {
                icon: 'paw',
                title: 'Sunday: dog walkers’ breakfast',
                text: 'Bacon rolls and coffee from 10am, for anyone back from the morning walk.',
              },
            ],
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Coming up',
            heading: 'Dates for the diary',
            body: 'Bigger nights through the year. Tickets only where it says so.',
            items: [
              {
                title: 'Burns Night supper',
                meta: 'Saturday 23 January 2027 · £38',
                text: 'Haggis, neeps and tatties, a piper and a dram. Tickets at the bar.',
                image: { art: 'stripes' },
              },
              {
                title: 'Spring beer festival',
                meta: '28 to 30 May 2027 · Free',
                text: 'Thirty casks in the garden, bands each afternoon, and a hog roast.',
                image: { art: 'sun' },
              },
              {
                title: 'Village cricket tea',
                meta: 'Sunday 4 July 2027 · Free',
                text: 'The Plough’s eleven against the village side, with jugs of Pimm’s on the green.',
                image: { art: 'leaf' },
              },
              {
                title: 'Christmas Day lunch',
                meta: 'Friday 25 December 2026 · £85',
                text: 'Four courses, crackers and a glass of fizz. £20 deposit when you book.',
                image: { art: 'blob' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'Quiz night',
            heading: 'Maureen Clay, quizmaster for eleven years',
            body: 'Eight rounds, a picture round and no phones. Someone still argues about the capital of Australia every week.',
            buttons: [],
            image: { art: 'portrait', alt: 'Maureen reading out the picture round' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Hear about it first',
            body: 'One email a month with what is coming up, the new guest ales and the odd quiz answer we got wrong.',
            buttons: [
              { text: 'Join the Email List', link: email },
              { text: 'Book a Table', link: pageLink('find') },
            ],
          },
        },
      ],
    },
    {
      key: 'find',
      title: 'Find Us',
      route: '/find-us',
      description:
        'Find the Plough at Ashwell, 57 High Street, Ashwell SG7 5NP: opening and kitchen hours, parking, the garden, walks from the door, and booking a table.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Find us',
            heading: 'At the top of the High Street, opposite the church.',
            body: 'Ashwell is four miles north of Baldock. There is a car park behind the pub and ten bike racks by the garden gate.',
            buttons: [
              { text: 'Get Directions', link: map },
              { text: 'Call the Bar', link: phone },
            ],
            image: {
              art: 'peaks',
              alt: 'The lane into Ashwell with the church tower behind the pub roof',
            },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Book a table',
            heading: 'Send us a booking',
            body: 'We reply by email within the day. For tables today, please ring the bar.',
            items: [
              { icon: 'map', title: 'Address', text: '57 High Street, Ashwell SG7 5NP' },
              { icon: 'clock', title: 'Kitchen', text: 'Tue–Sat 12–2:30pm and 6–9pm, Sun 12–5pm' },
              { icon: 'phone', title: 'Bar', text: '01632 960 246' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Date and time', meta: 'text', text: 'Sunday 1pm' },
              { title: 'How many?', meta: 'select', text: '4 adults, 2 children' },
              {
                title: 'Anything we should know?',
                meta: 'textarea',
                text: 'Bringing the dog, one coeliac',
              },
            ],
            buttons: [{ text: 'Request a Table' }],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Good to know',
            heading: 'Dogs, walkers and wheelchairs welcome',
            body: 'The pub is old, but we have done what we can to make it easy.',
            items: [
              {
                icon: 'paw',
                title: 'The dog-friendly garden',
                text: 'Fenced all round, with a hose for muddy paws and a water trough by the gate.',
                image: { art: 'leaf', alt: 'A spaniel asleep under a picnic bench in the garden' },
              },
              {
                icon: 'compass',
                title: 'Walks from the door',
                text: 'The Icknield Way and the Ashwell Springs circuit start a few steps away. We keep maps behind the bar.',
                image: { art: 'peaks', alt: 'A footpath sign pointing across the chalk fields' },
              },
              {
                icon: 'users',
                title: 'Step-free bar and garden',
                text: 'A ramp at the side door and an accessible toilet. The snug is up two steps.',
                image: { art: 'arches', alt: 'The ramp and wide side door into the main bar' },
              },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'Inside and out',
            heading: 'Around the pub',
            items: [
              {
                image: { art: 'arches', alt: 'Low beams over the inglenook fireplace' },
                title: 'The inglenook',
              },
              {
                image: { art: 'leaf', alt: 'The walnut tree shading the garden' },
                title: 'The walnut tree',
              },
              { image: { art: 'stack', alt: 'Hand pumps along the bar' }, title: 'The bar' },
              {
                image: { art: 'sun', alt: 'Evening sun across the garden benches' },
                title: 'Summer evenings',
              },
              { image: { art: 'grid', alt: 'The flagstone floor of the snug' }, title: 'The snug' },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Visiting',
            heading: 'Before you come',
            body: 'Anything else, ask Rob or Jess behind the bar.',
            buttons: [{ text: 'Email Us', link: email }],
            items: [
              {
                title: 'Can I park at the pub?',
                text: 'Yes, there are twenty spaces behind the pub for customers, and an electric car charger.',
              },
              {
                title: 'Do you have rooms?',
                text: 'Not yet. There are two lovely B&Bs in the village; ask at the bar and we will give you their numbers.',
              },
              {
                title: 'Are children welcome?',
                text: 'Until 9pm, everywhere. There are crayons at the bar and a climbing frame in the garden.',
              },
            ],
          },
        },
      ],
    },
  ],
};
