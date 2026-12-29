// A writer's journal and newsletter (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const morag = { kind: 'email' as const, email: 'morag@weatherpermitting.co.uk' };

export const JOURNAL_SITE: SiteTemplate = {
  id: 'journal',
  name: 'Weather Permitting',
  label: 'Blog or newsletter',
  blurb:
    'A writer’s journal and newsletter, with essays, an about page and paid and free subscriptions.',
  category: 'Personal',
  keywords: ['blog', 'journal', 'newsletter', 'writer', 'essays', 'diary', 'substack'],
  theme: 'broadsheet',
  description:
    'Weather Permitting is a fortnightly letter by Morag Ellery about walking, weather and the people of the Northumberland coast.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Weather Permitting',
      buttons: [{ text: 'Subscribe', link: pageLink('subscribe') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Weather Permitting',
      body: 'A fortnightly letter from the Northumberland coast.',
      note: '© 2026 Morag Ellery · Written in Craster, posted every other Sunday',
      items: [
        { title: 'Read', text: 'Essays\nAbout' },
        { title: 'Write', text: 'morag@weatherpermitting.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Essays on walking, weather and coastal life from Northumberland, by Morag Ellery. A free letter every other Sunday, read by 8,200 people.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'A letter every other Sunday',
            heading: 'Notes from the edge of the North Sea.',
            body: 'I walk the Northumberland coast most mornings and write about what I find: weather, birds, fishing families, ruined castles and the odd lost glove. Free to read, and always will be.',
            buttons: [
              { text: 'Subscribe Free', link: pageLink('subscribe') },
              { text: 'Read the Essays', link: pageLink('essays') },
            ],
            image: { art: 'waves', alt: 'Grey waves breaking below a ruined castle' },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Lately',
            heading: 'Recent letters',
            body: 'The three most read this autumn.',
            items: [
              {
                title: 'The last coble in Craster',
                meta: '8 December 2026 · 9 min read',
                text: 'Alan Dixon has fished from the same wooden boat for fifty-one years. This winter he is selling it.',
                image: { art: 'arches', alt: 'Alan Dixon’s coble drawn up under the harbour wall' },
                link: pageLink('essays'),
              },
              {
                title: 'On being rained on properly',
                meta: '24 November 2026 · 6 min read',
                text: 'A case for walking out into the worst of the weather, at least once a season.',
                image: { art: 'stripes' },
                link: pageLink('essays'),
              },
              {
                title: 'Forty thousand geese',
                meta: '10 November 2026 · 7 min read',
                text: 'The pink-footed geese arrive at Lindisfarne, and the whole coast looks up.',
                image: { art: 'peaks' },
                link: pageLink('essays'),
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'From the latest letter',
            heading: 'From “The last coble in Craster”',
            body: 'A boat that old is less a thing you own than a promise you keep to everyone who rowed it before you.',
            buttons: [{ text: 'Read the Essay', link: pageLink('essays') }],
            image: { art: 'waves', alt: 'A wooden boat pulled up on the slipway' },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Since 2021',
            heading: 'Five years of letters',
            items: [
              { title: '8,200', text: 'Readers every fortnight' },
              { title: '132', text: 'Letters sent' },
              { title: '2,400', text: 'Miles walked for them' },
              { title: '0', text: 'Adverts, ever' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Get the next letter on Sunday',
            body: 'Free, every other week, straight to your inbox. One click to leave, no hard feelings.',
            buttons: [
              { text: 'Subscribe Free', link: pageLink('subscribe') },
              { text: 'About Morag', link: pageLink('about') },
            ],
          },
        },
      ],
    },
    {
      key: 'essays',
      title: 'Essays',
      route: '/essays',
      description:
        'Every Weather Permitting essay: walking, weather, birds, fishing and coastal history from Northumberland, by Morag Ellery.',
      sections: [
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Essays',
            heading: 'Every letter, newest first.',
            body: 'Most are about one walk, one person or one kind of weather. Some are about all three. Paid supporters also get the long winter series and the audio versions.',
            buttons: [{ text: 'Subscribe Free', link: pageLink('subscribe') }],
            image: { art: 'peaks', alt: 'The Cheviot hills under snow, seen from the coast' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'The archive',
            heading: 'Recent essays',
            body: 'Older letters go back to March 2021.',
            items: [
              {
                title: 'The last coble in Craster',
                meta: '8 December 2026',
                text: 'Fifty-one years in one boat, and a buyer from Whitby.',
              },
              {
                title: 'On being rained on properly',
                meta: '24 November 2026',
                text: 'In praise of the worst weather, and a good coat.',
              },
              {
                title: 'Forty thousand geese',
                meta: '10 November 2026',
                text: 'Autumn arrives on Lindisfarne in a single afternoon.',
              },
              {
                title: 'The tide clock at Boulmer',
                meta: '27 October 2026',
                text: 'A village that still runs on the sea’s timetable.',
              },
              {
                title: 'Kippers, and why',
                meta: '13 October 2026',
                text: 'A morning in the smokehouse, and the smell that never leaves.',
              },
              {
                title: 'Walking the whole coast in one go',
                meta: '29 September 2026',
                text: 'Berwick to Tynemouth, eight days, one blister.',
              },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'From the walks',
            heading: 'Pictures I took along the way',
            items: [
              {
                image: { art: 'waves', alt: 'Surf at Embleton Bay' },
                title: 'Embleton Bay, October',
              },
              {
                image: { art: 'arches', alt: 'Dunstanburgh Castle’s gatehouse' },
                title: 'Dunstanburgh, first light',
              },
              { image: { art: 'peaks', alt: 'Dunes at Beadnell' }, title: 'Beadnell dunes' },
              {
                image: { art: 'sun', alt: 'Sunrise over the Farne Islands' },
                title: 'The Farnes at dawn',
              },
              {
                image: { art: 'leaf', alt: 'Sea campion on a cliff edge' },
                title: 'Sea campion, June',
              },
            ],
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Series',
            heading: 'Longer journeys',
            body: 'Letters that run over a season. The winter series is for paid supporters.',
            items: [
              {
                title: 'The Fishing Families',
                meta: '8 letters · 2025',
                text: 'Portraits of the last families fishing out of Craster, Boulmer and Seahouses.',
                image: { art: 'waves' },
              },
              {
                title: 'One Mile a Week',
                meta: '52 letters · 2024',
                text: 'The same mile of coast, walked every week for a year.',
                image: { art: 'stripes' },
              },
              {
                title: 'Winter Lights',
                meta: '6 letters · supporters',
                text: 'Lighthouses, beacons and the people who kept them burning.',
                image: { art: 'rings' },
              },
              {
                title: 'Island Days',
                meta: '5 letters · 2023',
                text: 'Lindisfarne between the tides, from the first crossing to the last.',
                image: { art: 'sun' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Never miss a letter',
            body: 'The next one goes out on Sunday morning.',
            buttons: [{ text: 'Subscribe Free', link: pageLink('subscribe') }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Morag Ellery, a writer and former coastguard living in Craster, Northumberland, and the story of Weather Permitting.',
      sections: [
        {
          variant: 'text.image',
          content: {
            eyebrow: 'About',
            heading: 'I spent twenty years watching this coast for a living.',
            body: 'I was a coastguard at Seahouses until 2020, when I retired and found I could not stop looking at the sea. So I started writing down what I saw, and sending it to a few friends.\n\nFive years later the few friends are eight thousand readers, and I still write every letter at the kitchen table in Craster, with the window open whatever the weather.',
            buttons: [{ text: 'Write to Me', link: morag }],
            image: { art: 'portrait', alt: 'Morag on the cliff path in a waxed jacket' },
          },
        },
        {
          variant: 'text.prose',
          content: {
            eyebrow: 'Why I write',
            heading: 'Slow attention, mostly.',
            body: 'Most of what happens on a coast happens slowly, then all at once: a dune shifts, a family sells a boat, the geese come back. I write to notice the slow part.\n\nI do not chase the news and I do not post every day. A letter arrives every other Sunday, about two thousand words, and it asks nothing of you but a cup of tea’s worth of time.',
            buttons: [],
            image: { art: 'sun', alt: 'Morning light on the harbour wall' },
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Letters back',
            heading: 'What readers write',
            items: [
              {
                text: 'I read it on Sunday mornings with my coffee and for ten minutes I am on that cliff path.',
                title: 'Ruth Abernethy',
                meta: 'Reader in Edinburgh',
                image: { art: 'portrait' },
              },
              {
                text: 'My grandfather fished out of Boulmer. Your letter about the tide clock made my mother cry, in a good way.',
                title: 'Gareth Pound',
                meta: 'Reader in Cardiff',
                image: { art: 'portrait' },
              },
              {
                text: 'The best thing in my inbox, and the only newsletter I have ever paid for.',
                title: 'Anjali Moss',
                meta: 'Supporter since 2023',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Essays have also appeared in',
            items: [
              { title: 'The Coastal Review' },
              { title: 'Northern Quarterly' },
              { title: 'Saltwater Magazine' },
              { title: 'The Long Walk' },
              { title: 'Field & Tide' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Come for a walk',
            body: 'Join eight thousand readers and get the next letter on Sunday.',
            buttons: [{ text: 'Subscribe Free', link: pageLink('subscribe') }],
          },
        },
      ],
    },
    {
      key: 'subscribe',
      title: 'Subscribe',
      route: '/subscribe',
      description:
        'Subscribe to Weather Permitting: a free letter every other Sunday, or support the writing from £5 a month for the winter series and audio letters.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Subscribe',
            heading: 'One letter a fortnight. No algorithm.',
            body: 'Every letter is free to read. If you would like to keep me in walking boots, you can also support the writing and get a little more in return.',
            buttons: [
              { text: 'Subscribe Free', link: morag },
              { text: 'Read an Essay First', link: pageLink('essays') },
            ],
            image: { art: 'sun', alt: 'Sunrise over a calm sea' },
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Ways to read',
            heading: 'Free, or a little more',
            body: 'About one reader in ten supports the letter. That is what pays for it.',
            items: [
              {
                title: 'Reader',
                meta: 'Free',
                text: 'Every fortnightly letter, for as long as you like.',
                points: ['Every letter by email', 'The full archive'],
                button: { text: 'Subscribe Free', link: morag },
              },
              {
                title: 'Supporter',
                meta: '£5',
                text: 'A month, or £50 a year with two months free.',
                points: [
                  'Everything for readers',
                  'The winter series',
                  'Audio letters, read by me',
                ],
                button: { text: 'Become a Supporter', link: morag },
              },
              {
                title: 'Founding Reader',
                meta: '£120',
                text: 'A year, for those who want to do more.',
                points: [
                  'Everything for supporters',
                  'A printed annual each December',
                  'Your name in the annual',
                ],
                button: { text: 'Become a Founder', link: morag },
              },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you sign up',
            items: [
              {
                title: 'How often will I hear from you?',
                text: 'Every other Sunday at 7am, and never anything else. No offers, no surveys.',
              },
              {
                title: 'Can I stop at any time?',
                text: 'Yes. Every letter has a one-click link at the bottom, and paid plans stop at the end of the month.',
              },
              {
                title: 'Can I give it as a gift?',
                text: 'Yes. Email me with their name and address and I will send a card with the first letter.',
              },
              {
                title: 'Is there a student or low-income rate?',
                text: 'Just write and ask. Nobody who wants to read the winter series will be turned away.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Sign up',
            heading: 'Get the free letter',
            body: 'Your address is only ever used to send you the letter.',
            items: [{ icon: 'mail', title: 'Questions', text: 'morag@weatherpermitting.co.uk' }],
            fields: [
              { title: 'First name', meta: 'text', text: 'Elspeth' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
            ],
            buttons: [{ text: 'Subscribe' }],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'A reader writes',
            heading: 'Why people stay',
            items: [
              {
                text: 'I have never been to Northumberland, but I could walk that coast blindfold.',
                title: 'Tomasz Wiśniewski',
                meta: 'Supporter in Bristol',
                image: { art: 'portrait' },
              },
            ],
          },
        },
      ],
    },
  ],
};
