// A walking tour company (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'walk@oldtownwalks.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:07700900684' };
const meetingPoint = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Mercat%20Cross%20Edinburgh',
};

export const TOUR_GUIDE_SITE: SiteTemplate = {
  id: 'tour-guide',
  name: 'Old Town Walks',
  label: 'Tour guide or walking tours',
  blurb:
    'A tour guide or walking tour company with its tours and times, private tours for groups, guest reviews and booking.',
  category: 'Property & Travel',
  keywords: [
    'walking tour',
    'tour guide',
    'city tour',
    'ghost tour',
    'history tour',
    'private tour',
    'sightseeing',
  ],
  theme: templateTheme({
    type: themeType('libre-caslon-text', 'source-serif-4', 700, 1.36, {
      headingTracking: -0.015,
      baseSize: 18,
    }),
    palette: {
      background: '#f2ead8',
      surface: '#f9f4e8',
      text: '#2a2118',
      muted: '#5b4d3c',
      accent: '#8c2f23',
      'accent-ink': '#fff6e8',
    },
    // The Old Town after dark: soot and lamplight, the oxblood warmed to a glowing ember.
    dark: {
      background: '#1c1712',
      surface: '#27201a',
      text: '#f2e9d8',
      muted: '#c6b79f',
      accent: '#e07a62',
      'accent-ink': '#1c1712',
    },
    shape: 'square',
    motion: 'lively',
  }),
  look: 'Old Map',
  description:
    'Old Town Walks runs small-group walking tours of Edinburgh’s Old Town, Royal Mile and closes, led by Blue Badge guides, plus private tours for families and groups.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Old Town Walks',
      buttons: [{ text: 'Book a Tour', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Old Town Walks',
      body: 'Small-group walking tours of Edinburgh, every day of the year except Christmas Day.',
      note: '© 2026 Old Town Walks Ltd · Scottish Tourist Guides Association members · VisitScotland Quality Assured',
      items: [
        { title: 'Meeting Point', text: 'The Mercat Cross\nHigh Street, Edinburgh EH1 1RF' },
        { title: 'Tours Daily', text: '10am, 2pm and 7pm\nYear round' },
        { title: 'Contact', text: 'walk@oldtownwalks.co.uk\n07700 900 684' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Old Town Walks: small-group walking tours of Edinburgh’s Old Town and Royal Mile with Blue Badge guides. History, hidden closes and ghost stories, daily.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Walking tours, Edinburgh Old Town',
            heading: 'Nine hundred years, one mile, two hours.',
            body: 'Walk the Royal Mile and the closes off it with a guide who grew up here: kings and body snatchers, plague streets and printing presses, and the views nobody else shows you.',
            buttons: [
              { text: 'Book a Tour', link: pageLink('book') },
              { text: 'See All Tours', link: pageLink('tours') },
            ],
            image: {
              art: 'waves',
              alt: 'A guide with a small group under a stone archway leading into a narrow Old Town close',
            },
          },
        },
        {
          variant: 'logos.wall',
          content: {
            eyebrow: 'Along the way',
            heading: 'Where we walk',
            items: [
              { title: 'Edinburgh Castle' },
              { title: 'The Royal Mile' },
              { title: 'Greyfriars Kirkyard' },
              { title: 'Victoria Street' },
              { title: 'The Grassmarket' },
              { title: 'St Giles’ Cathedral' },
              { title: 'Advocate’s Close' },
              { title: 'Holyrood' },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Our tours',
            heading: 'Three walks, every day',
            body: 'Groups of fourteen at most, so you can always hear and always ask.',
            items: [
              {
                title: 'The Old Town Story',
                meta: '10am daily · 2 hours · £22',
                text: 'Our signature walk, from the Castle Esplanade to Holyrood. The best first morning in Edinburgh.',
                image: { art: 'arches', alt: 'The Royal Mile looking down towards St Giles’' },
                link: pageLink('tours'),
              },
              {
                title: 'Closes and Courtyards',
                meta: '2pm daily · 90 minutes · £18',
                text: 'The hidden lanes either side of the Mile, where Edinburgh really lived.',
                image: { art: 'stripes', alt: 'A steep stepped close between tall tenements' },
                link: pageLink('tours'),
              },
              {
                title: 'Body Snatchers and Ghosts',
                meta: '7pm daily · 90 minutes · £20',
                text: 'Burke and Hare, Greyfriars and the darker side of the city, after dark. Spooky, not silly.',
                image: { art: 'peaks', alt: 'Greyfriars Kirkyard’s gravestones at dusk' },
                link: pageLink('tours'),
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Your guides',
            heading: 'Locals, historians and very good storytellers.',
            body: 'Every Old Town Walks guide is a Scottish Blue Badge or Green Badge guide, trained and examined on the city’s history. Most of us were born within a mile of the Mercat Cross.\n\nWe are not reading from a script. Ask us anything.',
            buttons: [{ text: 'Private Tours', link: pageLink('private') }],
            image: {
              art: 'portrait',
              alt: 'Guide Morven Laing pointing up at a carved stone lintel',
            },
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'Guests',
            heading: 'Rated 4.9 by over 3,000 walkers',
            items: [
              {
                text: 'The best two hours of our whole trip to Scotland. Morven made 900 years feel like gossip from last week.',
                title: 'Jenna and Marco',
                meta: 'Visiting from Toronto, August 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Meet us at the Mercat Cross.',
            body: 'Tours leave at 10am, 2pm and 7pm. Book ahead in summer and during the Festival.',
            buttons: [
              { text: 'Book a Tour', link: pageLink('book') },
              { text: 'Find the Meeting Point', link: meetingPoint },
            ],
          },
        },
      ],
    },
    {
      key: 'tours',
      title: 'Tours',
      route: '/tours',
      description:
        'Walking tours of Edinburgh with Old Town Walks: the Old Town Story, Closes and Courtyards, and the evening ghost tour, with times, prices and routes.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Tours',
            heading: 'Pick your walk.',
            body: 'All tours leave from the Mercat Cross on the High Street, beside St Giles’ Cathedral. Wear comfortable shoes: the Old Town is steep and cobbled.',
            buttons: [
              { text: 'Book a Tour', link: pageLink('book') },
              { text: 'Meeting Point', link: meetingPoint },
            ],
            image: {
              art: 'peaks',
              alt: 'Edinburgh’s Old Town skyline with the Castle on its rock',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Daily tours',
            heading: 'Times and prices',
            body: 'Children under 12 go free with a paying adult. Under-16s are not suited to the evening tour.',
            items: [
              {
                title: 'The Old Town Story',
                meta: '£22',
                text: '10am daily, 2 hours, about 1.5 miles.',
                points: [
                  'Castle Esplanade to Holyrood',
                  'St Giles’ and the Heart of Midlothian',
                  'Ends near the Scottish Parliament',
                ],
              },
              {
                title: 'Closes and Courtyards',
                meta: '£18',
                text: '2pm daily, 90 minutes, about 1 mile.',
                points: [
                  'Advocate’s, Fleshmarket and World’s End closes',
                  'Lady Stair’s and the Writers’ Museum',
                  'Lots of steps',
                ],
              },
              {
                title: 'Body Snatchers and Ghosts',
                meta: '£20',
                text: '7pm daily, 90 minutes, about 1 mile.',
                points: [
                  'Greyfriars Kirkyard',
                  'The West Port and the Grassmarket',
                  'Ages 12 and over',
                ],
              },
              {
                title: 'Student, senior or local',
                meta: '£16',
                text: 'Any tour, with ID or an EH postcode.',
                points: ['Book online or pay on the day'],
              },
            ],
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'The Old Town Story',
            heading: 'The route, stop by stop',
            items: [
              {
                image: { art: 'peaks', alt: 'The Castle Esplanade with the castle gatehouse' },
                title: '1. The Castle Esplanade',
                text: 'Where Edinburgh began, on a volcanic rock.',
              },
              {
                image: { art: 'arches', alt: 'St Giles’ Cathedral’s crown spire' },
                title: '2. St Giles’ and the Mercat Cross',
                text: 'Proclamations, riots and a heart in the cobbles.',
              },
              {
                image: { art: 'stripes', alt: 'A narrow close plunging downhill' },
                title: '3. Down the closes',
                text: 'Tenements twelve storeys high and the people who lived in them.',
              },
              {
                image: { art: 'grid', alt: 'The Canongate Tolbooth clock' },
                title: '4. The Canongate',
                text: 'A separate burgh until 1856, with its own jail.',
              },
              {
                image: { art: 'leaf', alt: 'The Palace of Holyroodhouse gates' },
                title: '5. Holyrood',
                text: 'Mary, Queen of Scots, and the abbey ruins.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'On the day',
            heading: 'Before you walk',
            items: [
              {
                title: 'What if it rains?',
                text: 'We walk in all weather. It is Edinburgh. Bring a jacket.',
              },
              {
                title: 'Is it accessible?',
                text: 'The Old Town Story is mostly step-free. Closes and Courtyards has many steps.',
              },
              { title: 'Can I bring my dog?', text: 'Yes, on a lead, on every tour.' },
              {
                title: 'How will I find you?',
                text: 'Look for the guide with the oxblood umbrella at the Mercat Cross.',
              },
              { title: 'Do I tip?', text: 'Never expected. Your review means just as much.' },
              { title: 'Can I cancel?', text: 'Free up to 24 hours before your tour.' },
            ],
          },
        },
      ],
    },
    {
      key: 'private',
      title: 'Private Tours',
      route: '/private-tours',
      description:
        'Private walking tours of Edinburgh for families, school groups, companies and special interests, with your own Blue Badge guide and a route of your choice.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Private tours',
            heading: 'Your own guide, your own pace.',
            body: 'For families, school trips, company days and anyone with a particular passion, from the Scottish Enlightenment to the cafes where today’s best-loved children’s books were written.',
            buttons: [
              { text: 'Ask for a Quote', link: pageLink('book') },
              { text: 'Email Us', link: email },
            ],
            image: {
              art: 'portrait',
              alt: 'A guide with a family looking out over the city from Calton Hill',
            },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Private tour prices',
            heading: 'One price for the whole group',
            body: 'Up to 15 people per guide. Larger groups are split with two or more guides.',
            items: [
              {
                title: 'Two-Hour Walk',
                meta: '£180',
                text: 'Any of our daily routes, at a time that suits you.',
                points: ['Up to 15 guests', 'Any day, any time', 'Free for under 12s'],
                button: { text: 'Book Two Hours', link: pageLink('book') },
              },
              {
                title: 'Half Day',
                meta: '£290',
                text: 'Four hours, a route designed with you.',
                points: ['Up to 15 guests', 'Your choice of themes', 'A coffee stop included'],
                button: { text: 'Plan a Half Day', link: pageLink('book') },
              },
              {
                title: 'School Groups',
                meta: '£140',
                text: 'Ninety minutes, built round the curriculum.',
                points: [
                  'Up to 30 pupils, two guides',
                  'Worksheets for teachers',
                  'Free for staff',
                ],
                button: { text: 'Book for a School', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Themes',
            heading: 'Popular private routes',
            body: 'Or tell us what you love and we will build a walk around it.',
            items: [
              {
                icon: 'book',
                title: 'Literary Edinburgh',
                text: 'Scott, Stevenson, Burns, Conan Doyle and today’s crime writers.',
              },
              {
                icon: 'lightbulb',
                title: 'The Enlightenment',
                text: 'Hume, Smith and the ideas that shaped the modern world.',
              },
              {
                icon: 'sparkles',
                title: 'Wizards and writers',
                text: 'The cafes, graves and streets that inspired the stories.',
              },
              {
                icon: 'shield',
                title: 'Jacobites and kings',
                text: 'Bonnie Prince Charlie, Mary, Queen of Scots, and the Union.',
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Recent private groups',
            heading: 'Who we have walked with',
            items: [
              { title: 'Hen and stag parties' },
              { title: 'University alumni reunions' },
              { title: 'Conference delegates' },
              { title: 'Primary 6 classes from Fife' },
              { title: 'Family reunions from Canada' },
              { title: 'Book clubs and history societies' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Tell us about your group.',
            body: 'We reply within a day with a suggested route and a fixed price.',
            buttons: [{ text: 'Ask for a Quote', link: pageLink('book') }],
            image: { art: 'arches', alt: 'A group gathered under the arches of a courtyard' },
          },
        },
      ],
    },
    {
      key: 'reviews',
      title: 'Reviews',
      route: '/reviews',
      description:
        'Reviews of Old Town Walks in Edinburgh from guests on our Old Town, closes and ghost tours, and from families, schools and private groups.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Reviews',
            heading: 'Three thousand walkers, one opinion.',
            body: 'We read every review and pass the kind ones to our guides. Here are a few of our favourites from 2026.',
            buttons: [
              { text: 'Book a Tour', link: pageLink('book') },
              { text: 'Private Tours', link: pageLink('private') },
            ],
            image: { art: 'arches', alt: 'Guests laughing on the steps of a close' },
          },
        },
        {
          variant: 'stats.cards',
          content: {
            eyebrow: 'By the numbers',
            heading: 'Since our first walk in 2014',
            items: [
              { title: '4.9', text: 'Average rating' },
              { title: '3,200+', text: 'Five-star reviews' },
              { title: '41,000', text: 'People walked' },
              { title: '7', text: 'Local guides' },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Daily tours',
            heading: 'From our guests',
            items: [
              {
                text: 'I have lived in Edinburgh for ten years and learned more in two hours than in all that time.',
                title: 'Fiona Campbell',
                meta: 'The Old Town Story',
                image: { art: 'portrait' },
              },
              {
                text: 'Genuinely chilling ghost tour without any jump scares or actors. Just a brilliant storyteller in a dark graveyard.',
                title: 'Sam Okafor',
                meta: 'Body Snatchers and Ghosts',
                image: { art: 'portrait' },
              },
              {
                text: 'Our guide Callum found a close our great-grandmother lived in. My dad was in tears.',
                title: 'The Reid family',
                meta: 'Private tour',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Groups',
            heading: 'Schools and private groups',
            items: [
              {
                text: 'The children were spellbound. They are still talking about the plague doctor.',
                title: 'Mrs Aileen Dow',
                meta: 'P6 teacher, Kirkcaldy',
                image: { art: 'portrait' },
              },
              {
                text: 'Perfect for our conference delegates: relaxed, fascinating and finished in time for dinner.',
                title: 'Raj Patel',
                meta: 'Events manager',
                image: { art: 'portrait' },
              },
              {
                text: 'Tailored to our book club’s love of Stevenson. A treat from start to finish.',
                title: 'Joan Murray',
                meta: 'Portobello Book Club',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Come and see for yourself.',
            body: 'Tours daily at 10am, 2pm and 7pm from the Mercat Cross.',
            buttons: [{ text: 'Book a Tour', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book an Old Town Walks tour in Edinburgh: choose your tour, date and group size, or ask for a private tour quote. Free cancellation up to 24 hours ahead.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Book',
            heading: 'Save your place.',
            body: 'Pick a tour and a date. We confirm by email within the hour in the day, and you pay on the day or by the link we send.',
            buttons: [
              { text: 'Text 07700 900 684', link: phone },
              { text: 'See Tours', link: pageLink('tours') },
            ],
            image: {
              art: 'grid',
              alt: 'A hand-drawn map of the Old Town with the route marked in red',
            },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Booking request',
            heading: 'Book a walk',
            body: 'For groups of more than eight, choose a private tour or email us first.',
            items: [
              {
                icon: 'map',
                title: 'Meeting point',
                text: 'The Mercat Cross, High Street, Edinburgh EH1 1RF',
              },
              {
                icon: 'clock',
                title: 'Tours',
                text: '10am, 2pm and 7pm, every day but Christmas Day',
              },
              { icon: 'phone', title: 'Text or call', text: '07700 900 684' },
              { icon: 'mail', title: 'Email', text: 'walk@oldtownwalks.co.uk' },
            ],
            fields: [
              { title: 'Name', meta: 'text', text: 'Jenna Rossi' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              {
                title: 'Tour',
                meta: 'select',
                text: 'Old Town Story, Closes and Courtyards, Ghosts, or a private tour',
              },
              { title: 'Date', meta: 'text', text: 'Saturday 14 August 2027' },
              { title: 'Adults and children', meta: 'text', text: '2 adults, 1 child (age 9)' },
              {
                title: 'Anything we should know',
                meta: 'textarea',
                text: 'Mobility, a special interest, or a family name to look out for',
              },
            ],
            buttons: [{ text: 'Request Booking' }],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Good to know',
            heading: 'Booking and cancelling',
            items: [
              {
                title: 'Can I change my date?',
                text: 'Of course, any time up to 24 hours before. Just reply to your confirmation email.',
              },
              {
                title: 'Do you run tours in the Festival?',
                text: 'Yes, with extra 4pm tours in August. They sell out, so book early.',
              },
              {
                title: 'Do you offer tours in other languages?',
                text: 'Private tours in French, German, Italian and Spanish, with notice.',
              },
              {
                title: 'Can I buy a gift voucher?',
                text: 'Yes, for any tour, by email. Valid for a year.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Running late to the Mercat Cross?',
            body: 'Text your guide and we will wait five minutes.',
            buttons: [{ text: 'Find the Meeting Point', link: meetingPoint }],
          },
        },
      ],
    },
  ],
};
