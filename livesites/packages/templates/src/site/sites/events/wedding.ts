// A wedding in the Lake District, with the day, travel, replies and gifts (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'rosaanddaniel@fellsidewedding.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Great%20Langdale%20Cumbria',
};

export const WEDDING_SITE: SiteTemplate = {
  id: 'wedding',
  name: 'Rosa & Daniel',
  label: 'Wedding',
  blurb:
    'A wedding site with the day’s timings, travel and places to stay, a reply form for every guest and a note on gifts.',
  category: 'Events',
  keywords: [
    'wedding',
    'rsvp',
    'engagement',
    'marriage',
    'reception',
    'save the date',
    'gift list',
  ],
  theme: templateTheme({
    type: themeType('cormorant-garamond', 'lora', 500, 1.38, {
      headingTracking: -0.01,
      baseSize: 18,
    }),
    palette: {
      background: '#f5f2ea',
      surface: '#fbf9f4',
      text: '#2a2f28',
      muted: '#5a6257',
      accent: '#5b7757',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1b201b',
      surface: '#252b25',
      text: '#eef0e8',
      muted: '#b9c2b3',
      accent: '#a9c2a2',
      'accent-ink': '#1b201b',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Sage & Vellum',
  description:
    'Rosa Marchetti and Daniel Hughes are getting married at Fellside Barn, Great Langdale, on Saturday 12 June 2027. Timings, travel, places to stay and your reply.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Rosa & Daniel',
      buttons: [{ text: 'Reply Here', link: pageLink('rsvp') }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Rosa & Daniel',
      body: 'Saturday 12 June 2027 · Fellside Barn, Great Langdale',
      note: '© 2027 Rosa & Daniel · Made with love and a lot of spreadsheets',
      items: [
        { title: 'Replies by', text: 'Monday 1 March 2027' },
        { title: 'Questions', text: 'rosaanddaniel@fellsidewedding.co.uk\n07700 900 612 (Grace)' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Rosa and Daniel are getting married on Saturday 12 June 2027 at Fellside Barn in Great Langdale, Cumbria. Everything guests need, and the reply form.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Saturday 12 June 2027 · Great Langdale, Cumbria',
            heading: 'Rosa and Daniel are getting married.',
            body: 'Under the fells where we had our first proper date, in a barn with a very good dance floor. We would love you to be there.',
            buttons: [
              { text: 'Reply by 1 March', link: pageLink('rsvp') },
              { text: 'The Day', link: pageLink('day') },
            ],
            image: {
              art: 'peaks',
              alt: 'Rosa and Daniel on the path above Blea Tarn, the Langdale Pikes behind them',
            },
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'A note from us',
            heading: 'Dear everyone,',
            body: 'Six years ago Daniel got us lost on the way up Pike of Blisco and we ended up eating chips in the rain in a car park at the head of the valley. It was the best day either of us could remember, so we are going back to the valley to do it properly.\n\nThis site has everything we could think of: when to arrive, where to stay, what to wear and what not to buy us. If we have missed something, ask Grace (she is in charge, and far more organised than either of us).\n\nWith love, Rosa and Daniel',
            buttons: [{ text: 'Where to Stay', link: pageLink('travel') }],
            image: { art: 'leaf', alt: 'A sprig of sage and a handwritten card' },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'The essentials',
            heading: 'What to put in the diary',
            body: 'The full running order is on The Day page. These are the three things worth remembering.',
            items: [
              {
                icon: 'calendar',
                title: 'Saturday 12 June 2027',
                text: 'Please arrive by 1:30pm. The ceremony starts at 2pm sharp, because Rosa’s nonna will not wait.',
                image: { art: 'rings', alt: 'Two rings on the order of the day' },
              },
              {
                icon: 'map',
                title: 'Fellside Barn, Great Langdale',
                text: 'Ceremony in the orchard, dinner and dancing in the barn. There is a coach back to Ambleside at midnight.',
                image: { art: 'arches', alt: 'The barn doors open onto the orchard' },
              },
              {
                icon: 'sparkles',
                title: 'Summer garden smart',
                text: 'Bright colours welcome. The orchard is grass, so leave the stilettos at home and bring a layer for the evening.',
                image: { art: 'leaf', alt: 'Apple leaves over the orchard lawn' },
              },
            ],
          },
        },
        {
          variant: 'gallery.framed',
          content: {
            eyebrow: 'Six years in pictures',
            heading: 'How we got here',
            items: [
              {
                image: {
                  art: 'waves',
                  alt: 'Rosa and Daniel soaked on the shore of Coniston Water',
                },
                title: 'Coniston, 2021',
                text: 'The first holiday, and the first argument about tents.',
              },
              {
                image: { art: 'arches', alt: 'The two of them under the arches of the Colosseum' },
                title: 'Rome, 2023',
                text: 'Meeting Rosa’s family. Daniel ate four plates of pasta.',
              },
              {
                image: { art: 'sun', alt: 'Daniel kneeling on a rock at Blea Tarn at sunrise' },
                title: 'Blea Tarn, 2026',
                text: 'He asked at 5am. She said yes before he had finished.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Please reply by Monday 1 March',
            body: 'It takes two minutes, and tells us your dinner choice and the song that will get you dancing.',
            buttons: [
              { text: 'Reply Now', link: pageLink('rsvp') },
              { text: 'Ask Us Something', link: email },
            ],
          },
        },
      ],
    },
    {
      key: 'day',
      title: 'Our Day',
      route: '/our-day',
      description:
        'The running order for Rosa and Daniel’s wedding at Fellside Barn: ceremony at 2pm, dinner, speeches, dancing and the coach home, plus the dress code.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Our day',
            heading: 'From the orchard at two to the last dance at midnight.',
            body: 'Everything happens in one place, so once you have arrived you can stop looking at your phone. Here is how the day runs.',
            buttons: [
              { text: 'Reply Here', link: pageLink('rsvp') },
              { text: 'Getting There', link: pageLink('travel') },
            ],
            image: {
              art: 'arches',
              alt: 'The oak doors of Fellside Barn open onto the orchard',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Running order',
            heading: 'Saturday 12 June',
            body: 'Timings are a good guide, give or take a speech.',
            items: [
              {
                title: '1:30pm · Arrive',
                text: 'Park in the field by the barn and follow the bunting to the orchard. Elderflower fizz on arrival.',
              },
              {
                title: '2pm · Ceremony',
                text: 'Twenty-five minutes under the apple trees, in English and a little Italian.',
              },
              {
                title: '2:30pm · Drinks and photos',
                text: 'Lawn games, canapés and the only group photo we will make you stand still for.',
              },
              {
                title: '4:30pm · Dinner',
                text: 'Long tables in the barn. Three courses, then three short speeches.',
              },
              {
                title: '7:30pm · Dancing',
                text: 'The Kendal Ceilidh Collective, then a DJ playing your requests until midnight.',
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Dinner',
            heading: 'The wedding breakfast',
            body: 'Cooked in the barn by Herdwick Kitchen. Tell us about allergies and dietary needs on the reply form and they will look after you.',
            items: [
              {
                title: 'To start',
                meta: 'Sharing',
                text: 'Burrata, Cumbrian tomatoes and basil, with Rosa’s nonna’s focaccia.',
                points: [],
              },
              {
                title: 'Main',
                meta: 'Choose one',
                text: 'Slow-roast Herdwick lamb, or wild mushroom and ricotta lasagne (vegetarian, and can be vegan).',
                points: [],
              },
              {
                title: 'Pudding',
                meta: 'For everyone',
                text: 'Damson and almond tart with gingerbread ice cream.',
                points: [],
              },
              {
                title: 'Late',
                meta: '10pm',
                text: 'Bacon or halloumi rolls, for the dancers.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Who is who',
            heading: 'The people to find if you need anything',
            body: 'Look for the sage-green ribbon on their lapels.',
            items: [
              {
                title: 'Grace Hughes',
                meta: 'Maid of honour, Daniel’s sister',
                image: { art: 'portrait' },
              },
              {
                title: 'Luca Marchetti',
                meta: 'Best man, Rosa’s brother',
                image: { art: 'portrait' },
              },
              { title: 'Amara Bello', meta: 'Bridesmaid', image: { art: 'portrait' } },
              {
                title: 'Tom Ashworth',
                meta: 'Usher and car park king',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Good to know',
            heading: 'What people have asked so far',
            items: [
              {
                title: 'Can I bring my children?',
                text: 'Little ones are very welcome and named on your invitation. There is a quiet room with films and colouring from 7pm.',
              },
              {
                title: 'Can I bring a plus-one?',
                text: 'If your invitation says “and guest”, yes please. We are at the barn’s limit of 110, so we cannot stretch further.',
              },
              {
                title: 'Can I take photos?',
                text: 'Not during the ceremony, please. Mei, our photographer, will share everything. After that, snap away.',
              },
              {
                title: 'What if it rains?',
                text: 'It is the Lake District, so we have a plan: the ceremony moves into the barn and nobody has to stand in a puddle.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Coming? Tell us what you would like for dinner.',
            body: 'Replies by Monday 1 March 2027.',
            buttons: [{ text: 'Reply Here', link: pageLink('rsvp') }],
          },
        },
      ],
    },
    {
      key: 'travel',
      title: 'Travel & Stay',
      route: '/travel',
      description:
        'How to get to Fellside Barn in Great Langdale by train, car and our wedding coach, and where to stay nearby in Ambleside, Elterwater and Grasmere.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Travel and stay',
            heading: 'Make a weekend of it.',
            body: 'Langdale is beautiful and a little out of the way. Book somewhere early, because June is busy, and leave the car behind if you can.',
            buttons: [
              { text: 'Open the Map', link: map },
              { text: 'Reply Here', link: pageLink('rsvp') },
            ],
            image: { art: 'peaks', alt: 'The road into Great Langdale with the Pikes ahead' },
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'The venue',
            heading: 'Fellside Barn',
            body: 'The last farm on the left before the road climbs out of the valley. Phone signal is patchy, so screenshot this page.',
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: 'Fellside Barn, Great Langdale, Ambleside LA22 9JX',
              },
              {
                icon: 'car',
                title: 'Parking',
                text: 'Free in the field next to the barn. Cars may stay overnight and be collected by noon on Sunday.',
              },
              {
                icon: 'phone',
                title: 'On the day',
                text: 'Grace on 07700 900 612, or Tom on 07700 900 648',
              },
            ],
            image: { art: 'arches', alt: 'Fellside Barn’s stone front and orchard gate' },
            fields: [],
            buttons: [{ text: 'Get Directions', link: map }],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Getting there',
            heading: 'Three ways in',
            body: 'However you come, aim to arrive by 1:30pm.',
            items: [
              {
                icon: 'compass',
                title: 'By train',
                text: 'Change at Oxenholme for Windermere, then a 25-minute taxi. Lakes Taxis know the barn: 01632 960 233.',
                image: { art: 'stripes', alt: 'The little train pulling into Windermere station' },
              },
              {
                icon: 'car',
                title: 'By car',
                text: 'M6 junction 36, then the A591 to Ambleside and the B5343 into the valley. Allow an hour from the motorway on a summer Saturday.',
                image: { art: 'peaks', alt: 'The B5343 winding past Elterwater' },
              },
              {
                icon: 'users',
                title: 'Our wedding coach',
                text: 'Leaves Ambleside’s Kelsick Road at 12:45pm and comes back from the barn at midnight. Tick it on the reply form.',
                image: { art: 'sun', alt: 'A cream coach waiting in the evening sun' },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Where to stay',
            heading: 'Places our families have booked',
            body: 'Prices are for a double room on the Friday and Saturday, roughly, as of January. Mention the wedding and some will hold a room for you.',
            items: [
              {
                title: 'The Beckside Inn, Elterwater',
                meta: 'from £145 a night',
                text: 'Ten minutes from the barn, with a pub downstairs.',
                points: ['Holding six rooms until 1 March', 'Breakfast included', 'Dogs welcome'],
              },
              {
                title: 'Loughrigg View Guest House, Ambleside',
                meta: 'from £110 a night',
                text: 'On the wedding coach route.',
                points: ['Five-minute walk to the coach', 'Two-night minimum at weekends'],
              },
              {
                title: 'Stickle Beck Farm camping',
                meta: 'from £28 a night',
                text: 'Across the beck from the barn, for the brave.',
                points: [
                  'Pitches and two bell tents',
                  'Showers and a shop',
                  'Walk home after the party',
                ],
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Need a lift from Ambleside?',
            body: 'Tick the coach on your reply and we will save you a seat.',
            buttons: [{ text: 'Reply Here', link: pageLink('rsvp') }],
          },
        },
      ],
    },
    {
      key: 'rsvp',
      title: 'RSVP',
      route: '/rsvp',
      description:
        'Reply to Rosa and Daniel’s wedding invitation: who is coming, your dinner choice, any dietary needs, a seat on the coach and a song for the dance floor.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'RSVP',
            heading: 'Will you be there?',
            body: 'One form per invitation, please. Reply by Monday 1 March 2027 and we will email to say we have it.',
            buttons: [
              { text: 'The Day', link: pageLink('day') },
              { text: 'Email Us', link: email },
            ],
            image: { art: 'rings', alt: 'Two gold rings on a linen napkin' },
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Your reply',
            heading: 'Tell us who is coming',
            body: 'If you cannot make it, we would still love to hear from you, and we will save you some cake.',
            items: [
              { icon: 'mail', title: 'Email', text: 'rosaanddaniel@fellsidewedding.co.uk' },
              { icon: 'phone', title: 'Grace', text: '07700 900 612' },
            ],
            fields: [
              { title: 'Your names', meta: 'text', text: 'Everyone on your invitation' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Can you come?',
                meta: 'select',
                text: 'Yes, we will be there, or sadly not',
              },
              { title: 'Dinner choices', meta: 'text', text: 'Lamb or lasagne, for each of you' },
              {
                title: 'Dietary needs',
                meta: 'textarea',
                text: 'Allergies, vegan, anything the kitchen should know',
              },
              { title: 'Seats on the coach', meta: 'select', text: 'None, or how many' },
              {
                title: 'A song for the dance floor',
                meta: 'text',
                text: 'The one that gets you up',
              },
            ],
            buttons: [{ text: 'Send Our Reply' }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before you send',
            heading: 'Replying',
            items: [
              {
                title: 'Can I change my reply later?',
                text: 'Yes, until 1 May. Just send the form again or email us, and the latest one wins.',
              },
              {
                title: 'Do children need a dinner choice?',
                text: 'Children under twelve get their own menu (pasta or fish fingers, Luca’s idea), so just tell us their ages.',
              },
              {
                title: 'Will my song really get played?',
                text: 'Every request goes to the DJ. Within reason. Nobody is getting the Macarena.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Replied? Now find a bed for the night.',
            body: 'Rooms near the valley go quickly in June.',
            buttons: [{ text: 'Where to Stay', link: pageLink('travel') }],
          },
        },
      ],
    },
    {
      key: 'gifts',
      title: 'Gifts',
      route: '/gifts',
      description:
        'A note on gifts from Rosa and Daniel: no list, a small honeymoon fund for walking the Dolomites, and a charity close to their hearts.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Gifts',
            heading: 'You coming is the present. Honestly.',
            body: 'We have lived together for four years and own two of everything. If you would still like to give something, here are the ideas we love.',
            buttons: [
              { text: 'Ask Grace', link: email },
              { text: 'Reply Here', link: pageLink('rsvp') },
            ],
            image: { art: 'blob', alt: 'A wrapped parcel tied with sage ribbon' },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'If you would like to',
            heading: 'Three ideas, none of them required',
            body: 'There will be a card box on the table by the barn door.',
            items: [
              {
                icon: 'compass',
                title: 'A day in the Dolomites',
                text: 'We are walking hut to hut in September. Put towards a night in a mountain hut and we will send you a postcard from it.',
              },
              {
                icon: 'heart',
                title: 'Fell rescue',
                text: 'Langdale’s volunteer mountain rescue team once carried Daniel’s dad off Bowfell. A donation to them would mean a lot.',
              },
              {
                icon: 'book',
                title: 'A recipe',
                text: 'Write down something you love to cook. We are making a book of them for our kitchen.',
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'The honeymoon fund',
            heading: 'How to give, if you want to',
            body: 'Pop a cheque or a note in a card on the day, or ask Grace for our bank details by email. Please do not post anything to the barn.\n\nWhatever you choose, the card is the part we will keep.',
            buttons: [{ text: 'Email Grace', link: email }],
            image: { art: 'peaks', alt: 'A mountain hut under the Sella towers' },
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not replied yet?',
            body: 'We need numbers for the kitchen by 1 March.',
            buttons: [{ text: 'Reply Here', link: pageLink('rsvp') }],
          },
        },
      ],
    },
  ],
};
