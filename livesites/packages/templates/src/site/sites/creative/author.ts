// A novelist (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const ruth = { kind: 'email' as const, email: 'ruth@ruthadeyemi.co.uk' };
const events = { kind: 'email' as const, email: 'events@ruthadeyemi.co.uk' };
const letter = { kind: 'email' as const, email: 'letters@ruthadeyemi.co.uk' };
const buy = (title: string) => ({
  kind: 'url' as const,
  url: `https://uk.bookshop.org/search?keywords=${encodeURIComponent(`${title} Ruth Adeyemi`)}`,
});

export const AUTHOR_SITE: SiteTemplate = {
  id: 'author',
  name: 'Ruth Adeyemi',
  label: 'Author or writer',
  blurb:
    'A novelist’s site with every book and where to buy it, praise, events and readings, and a monthly letter to sign up for.',
  category: 'Creative',
  keywords: [
    'author',
    'writer',
    'novelist',
    'books',
    'book launch',
    'events',
    'newsletter',
    'poet',
  ],
  theme: templateTheme({
    type: themeType('eb-garamond', 'newsreader', 500, 1.33, {
      headingTracking: -0.015,
      baseSize: 19,
    }),
    palette: {
      background: '#f3eee5',
      surface: '#faf7f1',
      text: '#221d1a',
      muted: '#5a514a',
      accent: '#8a2b3a',
      'accent-ink': '#fff8f0',
    },
    dark: {
      background: '#1a1517',
      surface: '#241d20',
      text: '#efe7dc',
      muted: '#c3b6ab',
      accent: '#e38a98',
      'accent-ink': '#1a1517',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Oxblood Page',
  description:
    'Ruth Adeyemi is the author of The Salt Year, Small Hours and The Orchard Keepers. Books, events, readings and her monthly letter to readers.',
  header: {
    variant: 'header.centred',
    content: {
      brand: 'Ruth Adeyemi',
      buttons: [{ text: 'Get the Letter', link: pageLink('newsletter') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Ruth Adeyemi',
      body: 'Novels about families, the sea and the things we do not say.',
      note: '© 2026 Ruth Adeyemi · Published by Calder & Finch',
      items: [
        { title: 'Agent', text: 'Hester Lowe, Lowe & Darby\nrights@lowedarby.co.uk' },
        { title: 'Events', text: 'events@ruthadeyemi.co.uk' },
        { title: 'Readers', text: 'ruth@ruthadeyemi.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Ruth Adeyemi, novelist. Her new novel The Salt Year is out now in hardback from Calder & Finch, with events across the UK this spring.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The new novel, out now',
            heading: 'The Salt Year',
            body: 'One winter on the Suffolk coast, a mother and the daughter she has not spoken to in nine years are snowed into the same house. Neither of them is leaving first.',
            buttons: [
              { text: 'Buy the Book', link: buy('The Salt Year') },
              { text: 'All Books', link: pageLink('books') },
            ],
            image: {
              art: 'waves',
              alt: 'The cover of The Salt Year: a grey sea under a pale pink sky',
            },
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'Praise',
            heading: 'On The Salt Year',
            items: [
              {
                text: 'Quietly devastating. I read it in one sitting and then rang my mother.',
                title: 'Morwenna Pryce',
                meta: 'Author of The Lighthouse Year',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'The books',
            heading: 'Three novels',
            body: 'Each one stands on its own.',
            buttons: [{ text: 'All Books', link: pageLink('books') }],
            items: [
              {
                title: 'The Salt Year',
                meta: '2026 · Novel',
                text: 'A mother, a daughter and a snowed-in winter.',
                image: { art: 'waves', alt: 'The Salt Year cover' },
              },
              {
                title: 'Small Hours',
                meta: '2023 · Novel',
                text: 'Three night-shift nurses and one long Lagos summer.',
                image: { art: 'sun', alt: 'Small Hours cover' },
              },
              {
                title: 'The Orchard Keepers',
                meta: '2020 · Novel',
                text: 'A Kent orchard, two brothers and a will.',
                image: { art: 'leaf', alt: 'The Orchard Keepers cover' },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Come and say hello',
            heading: 'Next events',
            body: 'Readings, conversations and signings.',
            items: [
              {
                title: 'Shingle Street Book Weekend',
                meta: '£9',
                text: 'Saturday 6 March 2027, 2pm · In conversation',
                button: { text: 'Book a Seat', link: events },
              },
              {
                title: 'Page & Pine Books, Norwich',
                meta: 'Free',
                text: 'Thursday 11 March 2027, 7pm · Reading and signing',
                button: { text: 'Reserve a Place', link: events },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'A letter from my desk, once a month.',
            body: 'What I am reading, writing and cooking, and the first news of new books.',
            buttons: [
              { text: 'Get the Letter', link: pageLink('newsletter') },
              { text: 'See Events', link: pageLink('events') },
            ],
          },
        },
      ],
    },
    {
      key: 'books',
      title: 'Books',
      route: '/books',
      description:
        'Novels by Ruth Adeyemi: The Salt Year, Small Hours and The Orchard Keepers. What each is about, the editions, and where to buy them.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Books',
            heading: 'Three novels about families and what they keep.',
            body: 'All published by Calder & Finch in hardback, paperback, ebook and audio. Please buy from an independent bookshop if you can.',
            buttons: [
              { text: 'Buy The Salt Year', link: buy('The Salt Year') },
              { text: 'Reading Groups', link: ruth },
            ],
            image: { art: 'stack', alt: 'Ruth’s three novels stacked on a windowsill' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'In print',
            heading: 'Buy the books',
            body: 'Prices are the publisher’s; your bookshop may be kinder.',
            items: [
              {
                title: 'The Salt Year',
                meta: '£18.99',
                text: 'Hardback, 2026. A mother and daughter, snowed in on the Suffolk coast. Longlisted for the Harrow Prize.',
                points: ['Hardback', 'Ebook', 'Audio, read by the author'],
                button: { text: 'Find in a Bookshop', link: buy('The Salt Year') },
              },
              {
                title: 'Small Hours',
                meta: '£9.99',
                text: 'Paperback, 2023. Three nurses on the night shift in Lagos, over one summer that changes all of them.',
                points: ['Paperback', 'Ebook', 'Audio'],
                button: { text: 'Find in a Bookshop', link: buy('Small Hours') },
              },
              {
                title: 'The Orchard Keepers',
                meta: '£9.99',
                text: 'Paperback, 2020. Two brothers, a Kent orchard and a will that leaves it to neither.',
                points: ['Paperback', 'Ebook'],
                button: { text: 'Find in a Bookshop', link: buy('The Orchard Keepers') },
              },
            ],
            note: 'Signed copies of every book are at Page & Pine Books, Norwich.',
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'For reading groups',
            heading: 'A note on The Salt Year',
            body: 'I wrote this book during the winter after my own mother died, in a borrowed house on the coast near Walberswick. I did not mean to write about her. The book had other ideas.\n\nIf your group is reading it, I would love to hear what you argued about. Write to me and I will send a set of questions, and if you are near Norwich I may even come along.',
            buttons: [{ text: 'Ask for the Guide', link: ruth }],
            image: { art: 'portrait', alt: 'Ruth Adeyemi' },
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Readers ask',
            body: 'Anything else, write to me. I answer every letter, slowly.',
            items: [
              {
                title: 'Can I get a signed copy?',
                text: 'Yes. Page & Pine in Norwich keeps signed stock and posts anywhere in the UK.',
              },
              {
                title: 'Are the books connected?',
                text: 'Not in plot. A minor character from Small Hours turns up in The Salt Year, if you look.',
              },
              {
                title: 'Is there a large-print edition?',
                text: 'Of all three, from your library or bookshop to order.',
              },
              {
                title: 'Will there be another book?',
                text: 'There will. It is set in a lido, and it is taking its time.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'First to hear about the next one',
            body: 'Letter subscribers get the cover, the first chapter and the launch date before anyone else.',
            buttons: [
              { text: 'Get the Letter', link: pageLink('newsletter') },
              { text: 'Write to Ruth', link: ruth },
            ],
            image: { art: 'leaf', alt: 'A notebook and a cup of tea on a garden table' },
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Ruth Adeyemi: born in Lagos, raised in Ipswich, now writing in Norwich. Her novels, prizes, teaching and the questions readers ask her most.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'About',
            heading: 'Born in Lagos, raised in Ipswich, writing in Norwich.',
            body: 'I was a hospital pharmacist for twelve years before my first novel was published, and I still think a good sentence should be as exact as a dose.',
            buttons: [
              { text: 'Book Ruth for an Event', link: pageLink('events') },
              { text: 'Write to Ruth', link: ruth },
            ],
            image: {
              art: 'portrait',
              alt: 'Ruth Adeyemi in a bookshop, smiling, holding a copy of The Salt Year',
            },
          },
        },
        {
          variant: 'text.prose',
          content: {
            eyebrow: 'A longer version',
            heading: 'How I came to write',
            body: 'I moved to Ipswich when I was seven and spent most of my childhood in the library on Northgate Street, reading anything with a family in it. I trained as a pharmacist, married, had two children, and wrote in the early mornings for ten years before anyone read a word.\n\nThe Orchard Keepers began as a short story for a competition I did not win. It became a novel, then a book, then, to my continuing surprise, a career. I now teach on the creative writing MA at the university in Norwich two days a week, and write on the other three.',
            buttons: [{ text: 'See the Books', link: pageLink('books') }],
            image: {
              art: 'stack',
              alt: 'Ruth’s desk by a window, piled with notebooks and drafts',
            },
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Prizes and lists',
            heading: 'Along the way',
            items: [
              { title: 'Harrow Prize, longlist 2026' },
              { title: 'East Anglian Book of the Year 2023' },
              { title: 'Fenwick Debut Award 2020' },
              { title: 'Radio book club pick 2023' },
              { title: 'Translated into eleven languages' },
              { title: 'Writer in residence, Sheringham Library 2024' },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Ask me anything',
            heading: 'What people ask at events',
            items: [
              {
                title: 'Do you plan your novels?',
                text: 'I plan the ending and nothing else. Getting there is the fun.',
              },
              {
                title: 'Will you read my manuscript?',
                text: 'I am sorry, I cannot, for time and for legal reasons. I do recommend the Norwich Writers’ Centre manuscript scheme.',
              },
              {
                title: 'How do I find an agent?',
                text: 'Finish the book first. Then look at who represents the authors you love, and write to them properly.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Rights, translation and film',
            body: 'Please write to my agent, Hester Lowe at Lowe & Darby.',
            buttons: [
              { text: 'Email Hester', link: { kind: 'email', email: 'rights@lowedarby.co.uk' } },
            ],
          },
        },
      ],
    },
    {
      key: 'events',
      title: 'Events',
      route: '/events',
      description:
        'Upcoming readings, festivals and signings with Ruth Adeyemi in 2027, how to book her for a festival, school or reading group, and her fees.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Events',
            heading: 'Readings, festivals and the occasional village hall.',
            body: 'I love meeting readers. Here is where I will be this spring, and how to ask me to your festival, library or reading group.',
            buttons: [
              { text: 'Invite Ruth', link: events },
              { text: 'Get the Letter', link: pageLink('newsletter') },
            ],
            image: {
              art: 'arches',
              alt: 'A full marquee at a book festival, Ruth reading at the front',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Spring 2027',
            heading: 'Where I will be',
            body: 'Book through each festival or shop. Free events still need a place reserved.',
            items: [
              {
                title: 'Shingle Street Book Weekend',
                meta: '£9',
                text: 'Saturday 6 March, 2pm · In conversation',
                button: { text: 'Book a Seat', link: events },
              },
              {
                title: 'Page & Pine Books, Norwich',
                meta: 'Free',
                text: 'Thursday 11 March, 7pm · Reading and signing',
                button: { text: 'Reserve a Place', link: events },
              },
              {
                title: 'Ipswich Central Library',
                meta: 'Free',
                text: 'Saturday 20 March, 11am · Talk for Ipswich Reads',
                button: { text: 'Reserve a Place', link: events },
              },
              {
                title: 'Cam Riverside Literary Festival, Cambridge',
                meta: '£12',
                text: 'Sunday 18 April, 4pm · On mothers and daughters',
                button: { text: 'Book a Seat', link: events },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Book Ruth',
            heading: 'I can come to',
            body: 'I follow the Society of Authors’ guidance on fees, and I am glad to talk to small organisers.',
            items: [
              {
                icon: 'ticket',
                title: 'Festivals',
                text: 'Readings, panels and in-conversation events. £300 plus travel.',
              },
              {
                icon: 'graduation',
                title: 'Schools and colleges',
                text: 'Writing workshops for sixth formers. £250 for a half day.',
              },
              {
                icon: 'book',
                title: 'Libraries',
                text: 'Talks and readings, often for less. Just ask.',
              },
              {
                icon: 'users',
                title: 'Reading groups',
                text: 'A video call for any group reading my books, free once a month.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Invite Ruth',
            heading: 'Tell me about your event',
            body: 'I reply within a week. I book about three months ahead.',
            items: [{ icon: 'mail', title: 'Events', text: 'events@ruthadeyemi.co.uk' }],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              {
                title: 'Kind of event',
                meta: 'select',
                text: 'Festival, school, library or reading group',
              },
              { title: 'Date and place', meta: 'text', text: 'When and where' },
              {
                title: 'About it',
                meta: 'textarea',
                text: 'The audience, the format and your budget',
              },
            ],
            buttons: [{ text: 'Send Invitation' }],
          },
        },
      ],
    },
    {
      key: 'newsletter',
      title: 'Newsletter',
      route: '/newsletter',
      description:
        'Sign up for Ruth Adeyemi’s free monthly letter: what she is reading and writing, recipes, first chapters and early news of books and events.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'The letter',
            heading: 'A letter from my desk, once a month.',
            body: 'Free, short, and never sold on. Four thousand readers so far, and I read every reply.',
            buttons: [
              { text: 'Sign Me Up', link: letter },
              { text: 'See the Books', link: pageLink('books') },
            ],
            image: {
              art: 'leaf',
              alt: 'A handwritten letter beside a pot of tea and a sprig of rosemary',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Inside',
            heading: 'What you get',
            body: 'Usually on the first Sunday of the month.',
            items: [
              {
                icon: 'book',
                title: 'What I am reading',
                text: 'Three books I loved that month, at least one of them old.',
              },
              {
                icon: 'pen',
                title: 'From the desk',
                text: 'How the new novel is going, honestly.',
              },
              {
                icon: 'utensils',
                title: 'A recipe',
                text: 'Something my characters would eat. Last month, jollof with smoked mackerel.',
              },
              {
                icon: 'star',
                title: 'First news',
                text: 'Covers, chapters and event tickets before anyone else.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From the December letter',
            heading: 'Dear reader,',
            body: 'It is dark by four here now, and I have taken to writing by the fire with a blanket and a cat who disapproves of both. The lido novel has a title, at last, and a swimmer who will not do as she is told.\n\nThis month I have been rereading the Russians, and making far too much soup.\n\nWith love from Norwich, Ruth',
            buttons: [{ text: 'Get the Next One', link: letter }],
            image: { art: 'portrait', alt: 'Ruth Adeyemi' },
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Readers say',
            heading: 'Why people stay',
            items: [
              {
                text: 'The only newsletter I open the moment it arrives.',
                title: 'Gwen Talbot',
                meta: 'Reader since 2021',
              },
              {
                text: 'I have bought eleven books on Ruth’s recommendation and loved ten.',
                title: 'Kemi Bello',
                meta: 'Reader since 2023',
              },
              {
                text: 'Like a letter from a friend who reads more than you.',
                title: 'Alastair Finn',
                meta: 'Reader since 2020',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Join four thousand readers.',
            body: 'Send a blank email and I will add you. Unsubscribe from any letter with one click.',
            buttons: [
              { text: 'Sign Me Up', link: letter },
              { text: 'Write to Ruth', link: ruth },
            ],
          },
        },
      ],
    },
  ],
};
