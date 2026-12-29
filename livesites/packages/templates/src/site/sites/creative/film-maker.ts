// A documentary film-maker in Newcastle (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@northlightfilms.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960581' };

export const FILM_MAKER_SITE: SiteTemplate = {
  id: 'film-maker',
  name: 'Northlight Films',
  label: 'Film-maker or video',
  blurb:
    'A documentary film-maker’s showreel site: films shown large, commissioned work with prices, the crew and a project enquiry form.',
  category: 'Creative',
  keywords: [
    'film-maker',
    'filmmaker',
    'videographer',
    'documentary',
    'video production',
    'showreel',
    'brand film',
  ],
  theme: templateTheme({
    type: themeType('bebas-neue', 'ibm-plex-sans', 400, 1.66, {
      headingUpper: true,
      headingTracking: 0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#101214',
      surface: '#1a1d21',
      text: '#eef1f3',
      muted: '#a3abb3',
      accent: '#6fe3c1',
      'accent-ink': '#0b0d0f',
    },
    dark: {
      background: '#08090b',
      surface: '#131519',
      text: '#eef1f3',
      muted: '#9da5ad',
      accent: '#7debc9',
      'accent-ink': '#08090b',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Aurora Dark',
  description:
    'Northlight Films is a documentary production company in Newcastle upon Tyne, making films for broadcast and festivals, and brand and charity films that tell the truth.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Northlight Films',
      buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Northlight Films',
      body: 'Documentaries, brand and charity films, from the Ouseburn.',
      note: '© 2026 Northlight Films Ltd · 41 Lime Street, Newcastle upon Tyne NE1 2PQ',
      items: [
        { title: 'Email', text: 'hello@northlightfilms.co.uk' },
        { title: 'Phone', text: '01632 960 581' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Northlight Films, documentary film-makers in Newcastle. Festival and broadcast documentaries, and honest brand and charity films for organisations in the North.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Documentary film-makers, Newcastle',
            heading: 'True stories from the North, told slowly.',
            body: 'We make documentaries for festivals and broadcast, and films for charities and companies who would rather be honest than shiny. Two directors, one edit suite and a lot of patience.',
            buttons: [
              { text: 'Watch the Films', link: pageLink('films') },
              { text: 'Start a Project', link: pageLink('contact') },
            ],
            image: {
              art: 'peaks',
              alt: 'A still from Low Water: a fisherman silhouetted on the North Shields quay at dawn',
            },
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Latest',
            heading: 'New and recent',
            body: 'Our most recent feature, and two shorter films.',
            buttons: [{ text: 'All Films', link: pageLink('films') }],
            items: [
              {
                title: 'Low Water',
                meta: 'Feature documentary · 2026 · 82 min',
                text: 'The last year of the North Shields fish quay’s oldest family firm. Premiered at the Tynedocs festival and coming to broadcast in 2027.',
                image: { art: 'waves', alt: 'A trawler coming into harbour in heavy rain' },
              },
              {
                title: 'Hold the Line',
                meta: 'Short · 2025 · 18 min',
                text: 'A night with a crisis helpline in Gateshead.',
                image: { art: 'grid', alt: 'A volunteer on the phone in a dim office' },
              },
              {
                title: 'Allotment Kings',
                meta: 'Short · 2024 · 12 min',
                text: 'Leek growers, rivalry and a very big trophy.',
                image: { art: 'leaf', alt: 'An old man measuring a giant leek' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Screened and commissioned by',
            items: [
              { title: 'Tynedocs Festival' },
              { title: 'North Screen Fund' },
              { title: 'Lindisfarne Trust' },
              { title: 'Wearside Youth Charity' },
              { title: 'Coalfield Arts' },
              { title: 'Harbour Channel' },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Since 2015',
            heading: 'Eleven years of films',
            items: [
              { title: '4', text: 'Feature documentaries' },
              { title: '120+', text: 'Films for charities and companies' },
              { title: '23', text: 'Festival selections' },
              { title: '2', text: 'Regional television awards' },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'Clients say',
            heading: 'Working with Northlight',
            items: [
              {
                text: 'They spent three weeks with our young people before a camera came out. The film made our funders cry and doubled our applications.',
                title: 'Yasmin Doherty',
                meta: 'Chief executive, Wearside Youth Charity',
                image: { art: 'portrait', alt: 'Yasmin Doherty' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Got a story that deserves a film?',
            body: 'We take on six commissions a year alongside our own documentaries. Tell us about yours.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See Services', link: pageLink('services') },
            ],
          },
        },
      ],
    },
    {
      key: 'films',
      title: 'Films',
      route: '/films',
      description:
        'Documentaries and short films by Northlight Films, Newcastle: Low Water, Hold the Line, Allotment Kings and more, with festival screenings and awards.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Films',
            heading: 'People, places and the work they do.',
            body: 'Our own documentaries, made over months and sometimes years, and the best of our commissioned films.',
            buttons: [
              { text: 'Ask for a Screener', link: email },
              { text: 'Start a Project', link: pageLink('contact') },
            ],
            image: {
              art: 'stripes',
              alt: 'A film crew on a wet street at night, lights reflecting in puddles',
            },
          },
        },
        {
          variant: 'work.showcase',
          content: {
            eyebrow: 'Features',
            heading: 'Feature documentaries',
            body: 'Festival screeners available to programmers and press on request.',
            items: [
              {
                title: 'Low Water',
                meta: '2026 · 82 min · Tynedocs, Leeds Doc Weekend',
                text: 'Over one year, the Rowell family decide whether to sell the boat their great-grandfather bought in 1931. Funny, sad and very cold.',
                image: { art: 'waves', alt: 'The Rowell family on the deck of their trawler' },
              },
              {
                title: 'The Pit Choir',
                meta: '2022 · 74 min · Best Documentary, Coalfield Film Awards',
                text: 'A miners’ choir in Easington, forty years after the pit closed, getting ready for one last competition.',
                image: { art: 'arches', alt: 'A choir singing in a Methodist chapel' },
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Shorts and commissions',
            heading: 'Shorter films',
            body: 'Most are online in full. Ask and we will send a link.',
            items: [
              {
                title: 'Hold the Line',
                meta: '2025 · 18 min · Short',
                text: 'A night with a Gateshead crisis helpline.',
                image: { art: 'grid' },
              },
              {
                title: 'Allotment Kings',
                meta: '2024 · 12 min · Short',
                text: 'Leek growers in Ashington, and the trophy.',
                image: { art: 'leaf' },
              },
              {
                title: 'Tide Times',
                meta: '2024 · 6 min · Lindisfarne Trust',
                text: 'The island between tides, for the visitor centre.',
                image: { art: 'waves' },
              },
              {
                title: 'Second Chances',
                meta: '2023 · 9 min · Wearside Youth Charity',
                text: 'Four young people, one apprenticeship scheme.',
                image: { art: 'sun' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'Review',
            heading: 'Northern Screen Review, on Low Water',
            body: 'The most tender film about work I have seen in years, and the funniest.',
            buttons: [{ text: 'Ask for a Screener', link: email }],
            image: { art: 'waves', alt: 'A still of a fisherman laughing on deck' },
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Programmer or broadcaster?',
            body: 'Screeners and press kits for every feature.',
            buttons: [{ text: 'Request a Screener', link: email }],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Commissioned films from Northlight Films: brand documentaries, charity films and event films, with prices from £2,400, how a shoot runs and the questions clients ask.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Commissions',
            heading: 'Films for organisations with something real to say.',
            body: 'We make films for charities, councils, universities and companies, with the same care as our documentaries: real people, no actors, and no stock footage.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See the Films', link: pageLink('films') },
            ],
            image: {
              art: 'sun',
              alt: 'A director and a camera operator filming in a sunlit workshop',
            },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'What it costs',
            heading: 'Three kinds of film',
            body: 'Every quote is fixed and in writing, after a first call.',
            items: [
              {
                title: 'Event Film',
                meta: 'from £2,400',
                text: 'One day of filming, a three-minute film and social cuts.',
                points: [
                  'A director and a camera',
                  'Interviews on the day',
                  'Delivered in ten days',
                ],
                button: { text: 'Ask About Events', link: email },
              },
              {
                title: 'Charity Film',
                meta: 'from £3,800',
                text: 'The one most clients choose: a story told by the people you help.',
                points: [
                  'A research week',
                  'Two shoot days',
                  'A five-minute film',
                  'Captions and three short cuts',
                ],
                button: { text: 'Start a Project', link: pageLink('contact') },
              },
              {
                title: 'Brand Documentary',
                meta: 'from £6,500',
                text: 'A short documentary about your company, made to be watched.',
                points: ['Research and casting', 'Up to five shoot days', 'A ten-minute film'],
                button: { text: 'Ask About Brand Films', link: email },
              },
            ],
            note: 'Prices exclude VAT. Registered charities get 15% off every film.',
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How it works',
            heading: 'From a call to a premiere',
            body: 'Most commissions take six to ten weeks.',
            items: [
              {
                icon: 'phone',
                title: 'First call',
                text: 'Thirty minutes on what the film is for and who will watch it.',
              },
              {
                icon: 'compass',
                title: 'Research',
                text: 'We meet the people in the story before we film them.',
              },
              {
                icon: 'image',
                title: 'Shoot',
                text: 'A small crew, natural light where we can, nobody in the way.',
              },
              {
                icon: 'layers',
                title: 'Edit',
                text: 'Two rounds of changes, then the finished film and the files.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'Clients ask',
            items: [
              {
                title: 'Do you travel?',
                text: 'Across the UK. Within the North East there is no travel charge.',
              },
              {
                title: 'Who owns the film?',
                text: 'You do, to use anywhere, for ever. We ask only to show it here.',
              },
              {
                title: 'Can you film drone shots?',
                text: 'Yes. Ali holds a CAA operator licence and we are insured for it.',
              },
              {
                title: 'Do you do subtitles?',
                text: 'Every film comes with captions and a transcript, included.',
              },
              {
                title: 'Can we see a rough cut?',
                text: 'Always. You see the story before we polish it.',
              },
              { title: 'How do we pay?', text: 'Half when you book, half on delivery.' },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Let’s make something true.',
            body: 'Booking commissions from March 2027.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'Call Us', link: phone },
            ],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Northlight Films: directors Kit Armstrong and Ali Hussain, the small crew they work with, and why they make documentaries in the North East.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'About',
            heading: 'Two directors, a studio in the Ouseburn and a lot of thermos flasks.',
            body: 'Kit Armstrong and Ali Hussain met on a BA in film at the university in Sunderland, worked in television for six years and started Northlight in 2015 to make the films they wanted to watch.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See the Films', link: pageLink('films') },
            ],
            image: {
              art: 'arches',
              alt: 'The Northlight studio inside a converted Ouseburn warehouse',
            },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'The crew',
            heading: 'Who makes the films',
            body: 'A core of four, with freelancers we have worked with for years.',
            items: [
              {
                title: 'Kit Armstrong',
                meta: 'Director and producer',
                text: 'Directed Low Water and The Pit Choir. Grew up in Wallsend, three streets from the river.',
                image: { art: 'portrait', alt: 'Kit Armstrong behind a camera on a quayside' },
              },
              {
                title: 'Ali Hussain',
                meta: 'Director and cinematographer',
                text: 'Shoots everything we make.',
                image: { art: 'portrait', alt: 'Ali Hussain' },
              },
              {
                title: 'Beth Rowntree',
                meta: 'Editor',
                text: 'Cuts our features and most commissions.',
                image: { art: 'portrait', alt: 'Beth Rowntree' },
              },
              {
                title: 'Sol Mensah',
                meta: 'Sound recordist',
                text: 'Has recorded rain on every coast in England.',
                image: { art: 'portrait', alt: 'Sol Mensah' },
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'By the numbers',
            heading: 'Northlight so far',
            items: [
              { title: '2015', text: 'Founded on Lime Street' },
              { title: '4', text: 'People full time' },
              { title: '23', text: 'Festival selections' },
              { title: '6', text: 'Commissions a year' },
            ],
          },
        },
        {
          variant: 'gallery.strip',
          content: {
            eyebrow: 'Behind the camera',
            heading: 'On set',
            items: [
              {
                image: { art: 'waves', alt: 'Filming from a trawler deck in a swell' },
                title: 'Low Water, off Tynemouth',
              },
              {
                image: { art: 'arches', alt: 'Microphones above a choir in a chapel' },
                title: 'The Pit Choir, Easington',
              },
              {
                image: { art: 'grid', alt: 'The edit suite with two screens and a timeline' },
                title: 'The edit suite',
              },
              {
                image: { art: 'leaf', alt: 'A camera on a tripod among allotment beds' },
                title: 'Allotment Kings, Ashington',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Come and see us',
            body: 'The kettle is always on at Lime Street. Email first so we are not out filming.',
            buttons: [
              { text: 'Email the Studio', link: email },
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Lime%20Street%20Newcastle%20upon%20Tyne',
                },
              },
            ],
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact',
      route: '/contact',
      description:
        'Start a film project with Northlight Films in Newcastle. Tell us about your story, budget and timings, and we reply within two working days.',
      sections: [
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Start a project',
            heading: 'Tell us about your film',
            body: 'A few lines about who it is for and when you need it. We reply within two working days, and we are honest if we are not the right people.',
            image: { art: 'peaks', alt: 'The Tyne bridges at dusk from the studio roof' },
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@northlightfilms.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 581' },
              { icon: 'map', title: 'Studio', text: '41 Lime Street, Newcastle upon Tyne NE1 2PQ' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Yasmin Doherty' },
              { title: 'Email', meta: 'email', text: 'you@organisation.org.uk' },
              { title: 'Organisation', meta: 'text', text: 'Who the film is for' },
              { title: 'Budget', meta: 'select', text: 'Under £3k, £3k to £7k, over £7k' },
              {
                title: 'The story',
                meta: 'textarea',
                text: 'What the film is about, who will watch it, and when you need it',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Before you write',
            heading: 'Quick answers',
            body: 'Or call the studio on weekdays, 9.30am to 5.30pm.',
            items: [
              {
                title: 'How far ahead should we book?',
                text: 'Six to eight weeks for most films. Sooner is sometimes possible.',
              },
              {
                title: 'Do you take on student or debut projects?',
                text: 'We mentor two new directors a year. Write to Kit with a short film.',
              },
              {
                title: 'Can we visit a shoot?',
                text: 'Of course, and you are welcome in the edit too.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Rather talk?',
            body: 'Ring the studio and ask for Kit or Ali.',
            buttons: [{ text: 'Call 01632 960 581', link: phone }],
          },
        },
      ],
    },
  ],
};
