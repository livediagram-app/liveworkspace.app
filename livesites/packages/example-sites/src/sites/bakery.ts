// Harbour & Hearth, a bakery: the landing page's first example (docs/specs/019-marketing/marketing-site.md "Example
// sites"). Its home page says what its tile says, in the tile's theme.
import type { SiteTheme } from '@livesites/design/site';
import {
  article,
  band,
  cardRow,
  exampleNotice,
  exampleSite,
  facts,
  feature,
  homeHero,
  linksColumn,
  lists,
  notes,
  pageHead,
  to,
  type Button,
  type Card,
  type PictureRef,
} from '../kit';

const theme: SiteTheme = {
  preset: 'warm-craft',
  type: {
    heading: 'fraunces',
    body: 'inter',
    headingWeight: 500,
    headingTracking: -0.02,
    scale: 1.33,
    baseSize: 17,
  },
  palette: {
    background: '#f6efe4',
    surface: '#fbf7f0',
    text: '#2b1d14',
    muted: '#5a4636',
    accent: '#a84a24',
    'accent-ink': '#fff8ee',
  },
  shape: 'round',
  motion: 'calm',
  transition: 'fade',
};
const OLIVE = { hex: '#5b6236' };
const CREAM = { hex: '#f6efe4' };

const picture = (id: string, alt: string): PictureRef => ({ src: `/pictures/${id}`, alt });
const LOAVES = picture(
  'loaves',
  'A round sourdough, a long loaf and a cardamom knot on a wooden board',
);
const SOURDOUGH = picture('country-sourdough', 'A country sourdough, scored once across the top');
const RYE = picture(
  'seeded-rye',
  'A tin loaf of rye with sunflower and pumpkin seeds on its crust',
);
const KNOT = picture('cardamom-knot', 'Two cardamom knots with pearl sugar on a white plate');
const PAIN = picture('pain-au-chocolat', 'Four pains au chocolat on a baking tray');
const SHOP = picture(
  'shopfront',
  'The shop on Gloucester Road, its awning out and three people queueing',
);
const OVEN = picture('oven', 'Two loaves in the brick oven beside the fire');
const STARTER = picture('starter', 'The sourdough starter in its jar, labelled Maureen, fed 9pm');
const FIELD = picture('field', 'The mill above a field of ripe wheat');
const MAP = picture(
  'map',
  'A map of Gloucester Road with the bakery marked, six minutes from the station',
);

const ORDER: Button = { text: 'Order for Saturday', link: to('/order') };

const STORIES: Card[] = [
  {
    tag: '12 September',
    title: 'The starter is called Maureen',
    meta: 'She is eleven, she lives in a jar, and she has been to Portugal.',
    link: to('/journal/the-starter-is-called-maureen'),
    picture: STARTER,
  },
  {
    tag: '28 August',
    title: 'A night in the bakehouse',
    meta: 'What happens between the last coffee and the first loaf.',
    link: to('/journal/a-night-in-the-bakehouse'),
    picture: OVEN,
  },
  {
    tag: '3 August',
    title: 'Where the flour comes from',
    meta: 'Forty miles, one mill and a wet July.',
    link: to('/journal/where-the-flour-comes-from'),
    picture: FIELD,
  },
];

const back: Button = { text: 'All journal posts', link: to('/journal') };
const story = (i: number, route: string, lead: string, blocks: Parameters<typeof article>[0]) => {
  const s = STORIES[i]!;
  const next = STORIES[(i + 1) % STORIES.length]!;
  return {
    route,
    title: s.title,
    description: s.meta!,
    parts: [
      pageHead({
        eyebrow: `Journal · ${s.tag}`,
        heading: s.title,
        body: lead,
        picture: s.picture!,
        aspect: '2/1',
        back,
      }),
      article(blocks, [{ text: `Next: ${next.title}`, link: next.link! }, back]),
    ],
  };
};

export const BAKERY_SITE = exampleSite({
  name: 'Harbour & Hearth',
  description:
    'An example bakery site made with livesites: naturally leavened loaves, laminated pastry and good coffee on Gloucester Road, Bristol.',
  theme,
  cta: ORDER,
  footer: {
    line: 'Slow bread, baked through the night on Gloucester Road, Bristol. Open 7am to 3pm, closed Mondays.',
    columns: [
      linksColumn('The bakery', [
        ['Menu', '/menu'],
        ['Visit', '/visit'],
        ['Order for Saturday', '/order'],
      ]),
      linksColumn('Journal', [
        ['Maureen', '/journal/the-starter-is-called-maureen'],
        ['A night shift', '/journal/a-night-in-the-bakehouse'],
        ['Our flour', '/journal/where-the-flour-comes-from'],
      ]),
    ],
  },
  pages: [
    {
      route: '/',
      title: 'Home',
      description:
        'Naturally leavened loaves, laminated pastry and good coffee on Gloucester Road, Bristol. Open 7am to 3pm.',
      parts: [
        homeHero({
          eyebrow: 'Gloucester Road, Bristol · Open 7am to 3pm',
          heading: 'Slow bread for quick mornings.',
          body: 'Naturally leavened loaves, laminated pastry and good coffee, baked through the night by four people who would rather be up early.',
          primary: { text: 'See today’s bake', link: to('/menu') },
          secondary: { text: 'How we bake', link: to('/journal/a-night-in-the-bakehouse') },
          picture: LOAVES,
        }),
        cardRow({
          heading: 'Today’s bake',
          aside: 'Updated 6:40am',
          cards: [
            {
              tag: 'Ready 7am',
              title: 'Country sourdough',
              meta: '36-hour ferment',
              aside: '£5.20',
              link: to('/menu'),
              picture: SOURDOUGH,
            },
            {
              tag: 'Ready 7am',
              title: 'Seeded rye',
              meta: 'Sunflower and treacle',
              aside: '£5.80',
              link: to('/menu'),
              picture: RYE,
            },
            {
              tag: 'Sells out by 11',
              title: 'Cardamom knot',
              meta: 'Swedish-style',
              aside: '£3.40',
              link: to('/menu'),
              picture: KNOT,
            },
            {
              tag: 'Ready 8am',
              title: 'Pain au chocolat',
              meta: 'Three-day dough',
              aside: '£3.10',
              link: to('/menu'),
              picture: PAIN,
            },
          ],
        }),
        feature({
          eyebrow: 'The bakehouse',
          heading: 'Four people, one oven, no hurry',
          body: [
            'The dough for tomorrow’s bread was mixed this morning. It spends the day rising slowly and the night in the cold, which is where the flavour comes from.',
            'At two the oven is lit. By seven there is bread on the shelf, and the person who baked it is usually the person who hands it to you.',
          ],
          picture: OVEN,
          link: {
            text: 'Read about a night in the bakehouse',
            link: to('/journal/a-night-in-the-bakehouse'),
          },
        }),
        cardRow({
          heading: 'From the journal',
          aside: { text: 'All posts', link: to('/journal') },
          cards: STORIES,
          columns: 3,
        }),
        band({
          title: 'Order for Saturday',
          body: 'Reserve loaves by Thursday 6pm and skip the queue.',
          button: { text: 'Reserve', link: to('/order') },
          ground: OLIVE,
          ink: CREAM,
        }),
      ],
    },
    {
      route: '/menu',
      title: 'Menu',
      description:
        'Bread, pastry, lunch and coffee at Harbour & Hearth, with prices and when each is ready.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Menu · Updated 6:40am',
          heading: 'What is on the shelf today',
          body: 'Bread is ready from seven and pastry from eight. When a tray is empty it is empty until tomorrow, so come early for knots.',
        }),
        lists([
          {
            heading: 'Bread',
            note: 'Whole or half. We slice it if you ask.',
            rows: [
              {
                title: 'Country sourdough',
                text: '36-hour ferment, wheat with a little rye',
                aside: '£5.20',
              },
              { title: 'Seeded rye', text: 'Sunflower, pumpkin and treacle', aside: '£5.80' },
              { title: 'Long white', text: 'A soft crumb for sandwiches', aside: '£4.60' },
              { title: 'Potato and rosemary', text: 'Fridays and Saturdays only', aside: '£5.60' },
              { title: 'Yesterday’s loaf', text: 'Better for toast than today’s', aside: '£2.50' },
            ],
          },
          {
            heading: 'Pastry',
            note: 'Laminated by hand over three days.',
            rows: [
              { title: 'Cardamom knot', text: 'Swedish-style, pearl sugar on top', aside: '£3.40' },
              { title: 'Pain au chocolat', text: 'Two sticks of 64% chocolate', aside: '£3.10' },
              { title: 'Butter croissant', text: 'Plain, as it should be', aside: '£2.80' },
              {
                title: 'Almond croissant',
                text: 'Yesterday’s croissant, baked again',
                aside: '£3.60',
              },
              { title: 'Morning bun', text: 'Orange zest and brown sugar', aside: '£3.20' },
            ],
          },
          {
            heading: 'Lunch',
            note: 'From 11:30 until the bread runs out.',
            rows: [
              {
                title: 'Cheese toastie',
                text: 'Cheddar, leek and mustard on country sourdough',
                aside: '£7.50',
              },
              { title: 'Soup and a half loaf', text: 'Tomato today', aside: '£6.80' },
              { title: 'Egg and watercress', text: 'On long white, crusts on', aside: '£6.20' },
            ],
          },
          {
            heading: 'Drinks',
            note: 'Oat milk costs the same as milk.',
            rows: [
              { title: 'Filter coffee', text: 'With one free refill', aside: '£2.60' },
              { title: 'Flat white', aside: '£3.40' },
              { title: 'Pot of tea', text: 'For one or two', aside: '£3.00' },
              {
                title: 'Hot chocolate',
                text: 'Made from the pain au chocolat sticks',
                aside: '£3.60',
              },
            ],
          },
        ]),
        notes({
          heading: 'Good to know',
          items: [
            {
              title: 'Allergies',
              text: 'Everything is made in one room with wheat, milk, eggs, nuts and sesame. Ask us and we will tell you exactly what is in a loaf.',
            },
            {
              title: 'Vegan',
              text: 'All our plain breads are made with flour, water and salt alone. The morning bun has a vegan twin on Sundays.',
            },
            {
              title: 'Nothing wasted',
              text: 'What is left at three becomes tomorrow’s toast, crumbs for the toasties, or supper for the night shift.',
            },
          ],
        }),
        band({
          title: 'Order for Saturday',
          body: 'Reserve loaves by Thursday 6pm and skip the queue.',
          button: { text: 'Reserve', link: to('/order') },
          ground: OLIVE,
          ink: CREAM,
        }),
      ],
    },
    {
      route: '/visit',
      title: 'Visit',
      description:
        'Where Harbour & Hearth is on Gloucester Road, when it is open and how to get there.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Visit',
          heading: 'Green door, striped awning, follow the smell',
          body: 'We are halfway up Gloucester Road, between the bike shop and the place that mends clocks.',
          picture: SHOP,
        }),
        facts([
          ['Tuesday to Friday', '7am to 3pm'],
          ['Saturday', '7am to 2pm'],
          ['Sunday', '8am to 1pm'],
          ['Monday', 'Closed, we are asleep'],
        ]),
        feature({
          eyebrow: 'Getting here',
          heading: 'Six minutes from the station',
          body: [
            'Walk up the hill from the station and turn left at the top. Most buses along Gloucester Road stop outside the library, which is two doors down.',
            'There are bike stands by the bench. There is one parking space, and it belongs to the flour delivery.',
          ],
          picture: MAP,
          aspect: '4/3',
          flip: true,
        }),
        notes({
          heading: 'When you get here',
          items: [
            {
              title: 'The queue',
              text: 'Longest at nine on a Saturday. It moves quickly, and someone will bring out the ends of a loaf to try.',
            },
            {
              title: 'Sitting in',
              text: 'Twelve seats inside and a bench outside. We do not take bookings, and nobody will hurry you.',
            },
            {
              title: 'Dogs and prams',
              text: 'Both are welcome. The step is low and there is a ramp behind the door, so just knock on the glass.',
            },
          ],
        }),
      ],
    },
    {
      route: '/journal',
      title: 'Journal',
      description: 'Notes from the bakehouse: the starter, the night shift and the flour.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Journal',
          heading: 'Notes from the bakehouse',
          body: 'Written while something is in the oven, so none of them are long.',
        }),
        cardRow({ heading: 'Latest posts', cards: STORIES, columns: 3 }),
      ],
    },
    story(
      0,
      '/journal/the-starter-is-called-maureen',
      'Every loaf we sell begins with a spoonful from the same jar. The jar has a name, and a better travel history than most of us.',
      [
        {
          p: 'Maureen is flour and water that went sour on purpose. She was started eleven years ago in a shared kitchen in Totterdown, on the third attempt. The first two were called Keith.',
        },
        {
          p: 'A starter is a small crowd of wild yeast and bacteria. Feed it flour and water at the same time every day and it stays lively. Forget it for a weekend and it sulks, splits, and smells of nail varnish.',
        },
        { h: 'What she eats' },
        {
          p: 'Equal weights of flour and water, twice a day, at nine in the morning and nine at night. In winter the water is warm. In the heatwave of two summers ago she was fed ice, and nobody who was there will admit whose idea it was.',
        },
        {
          p: 'Half of her goes into the dough every evening. The other half is fed and put back on the shelf, which means that a small part of every loaf is as old as the shop.',
        },
        { h: 'The Portugal trip' },
        {
          p: 'When the oven was rebuilt we closed for two weeks, and there was nobody left in Bristol to feed her. So she went on holiday in hand luggage, in a jam jar, and was explained at length to a very patient customs officer.',
        },
        { p: 'She came back stronger. We put it down to the flour.' },
      ],
    ),
    story(
      1,
      '/journal/a-night-in-the-bakehouse',
      'The shop shuts at three in the afternoon. This is what happens before it opens again.',
      [
        { h: '9pm: feeding time' },
        {
          p: 'Ines feeds the starter, checks the dough that was mixed in the morning and turns the radio on. The dough has been rising all day in the coolest corner of the room. It should wobble when you nudge the tub.',
        },
        { h: '11pm: shaping' },
        {
          p: 'Two of us stand on either side of the long table and shape ninety loaves. Each takes about forty seconds: fold, turn, tighten, into the basket. Nobody talks much. It is the nicest hour of the night.',
        },
        { h: '2am: the oven' },
        {
          p: 'The fire is lit, and it takes two hours for the bricks to soak up enough heat to bake with. The pastry comes out of the fridge, where it has spent three days becoming eighty-one layers.',
        },
        { h: '4am: the first loaves' },
        {
          p: 'One cut across the top, so the bread opens where we want it to and not where it likes. Then steam, and forty minutes with the door shut. You can hear a good loaf when it comes out: the crust crackles as it cools.',
        },
        { h: '7am: the door' },
        {
          p: 'The awning goes out, the lights go on, and somebody is always already waiting. We used to think it was for the bread. We now think it is for the coffee.',
        },
      ],
    ),
    story(
      2,
      '/journal/where-the-flour-comes-from',
      'Three quarters of a loaf is flour, so we went to see where ours grows.',
      [
        {
          p: 'Our wheat is grown on two farms forty miles from the shop and ground at a small mill between them. It arrives every other Wednesday in paper sacks, and if you have ever met a blocked pavement outside the bakery, that was it. Sorry.',
        },
        { h: 'Stones, not rollers' },
        {
          p: 'The mill grinds slowly between two stones. It keeps more of the grain in the flour, which makes the bread taste of something and the dough behave differently every single week.',
        },
        { h: 'What a wet July does' },
        {
          p: 'This summer it rained for most of July, and the new wheat is softer than last year’s. Softer wheat drinks less water. For a fortnight our loaves came out flatter than we would like, and several of you were kind enough not to mention it.',
        },
        {
          p: 'We have since taken thirty grams of water out of every kilo and given the dough another hour. The loaves are standing up again.',
        },
        { p: 'That is the thing about flour that comes from a place. It has weather in it.' },
      ],
    ),
    {
      route: '/order',
      title: 'Order for Saturday',
      description: 'Harbour & Hearth is an example site, so there is nothing to order here.',
      parts: [
        exampleNotice({
          eyebrow: 'This is an example site',
          heading: 'There is no bread to order, sorry',
          body: [
            'Harbour & Hearth is made up. We built it with livesites to show what a bakery’s site can look like, so this page takes no orders and asks you for nothing.',
            'On your own site, this is where an order form would go. Its answers come straight to you, and you choose what it asks.',
          ],
          back: { text: 'Back to the Menu', link: to('/menu') },
        }),
      ],
    },
  ],
});
