// A folk-rock band from Belfast (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const booking = { kind: 'email' as const, email: 'booking@thelanternsociety.co.uk' };
const hello = { kind: 'email' as const, email: 'hello@thelanternsociety.co.uk' };
const tickets = {
  kind: 'url' as const,
  url: 'https://www.ticketmaster.co.uk/search?q=The%20Lantern%20Society',
};
const listen = {
  kind: 'url' as const,
  url: 'https://open.spotify.com/search/The%20Lantern%20Society',
};
const records = {
  kind: 'url' as const,
  url: 'https://bandcamp.com/search?q=The%20Lantern%20Society',
};

export const BAND_SITE: SiteTemplate = {
  id: 'band',
  name: 'The Lantern Society',
  label: 'Band or musician',
  blurb:
    'A band’s site with the new record, every tour date with ticket links, the story, the members and who to call for bookings.',
  category: 'Creative',
  keywords: ['band', 'musician', 'tour dates', 'gigs', 'album', 'folk', 'music', 'epk'],
  theme: templateTheme({
    type: themeType('anton', 'archivo', 400, 1.41, {
      headingUpper: true,
      headingTracking: 0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#13110f',
      surface: '#1f1b17',
      text: '#f3ead8',
      muted: '#c3b59b',
      accent: '#f2a33a',
      'accent-ink': '#13110f',
    },
    dark: {
      background: '#0b0a08',
      surface: '#181512',
      text: '#f3ead8',
      muted: '#bfb197',
      accent: '#f5ad48',
      'accent-ink': '#0b0a08',
    },
    shape: 'square',
    motion: 'snappy',
  }),
  look: 'Lantern Night',
  description:
    'The Lantern Society are a five-piece folk-rock band from Belfast. New album Salt & Tallow out 5 March 2027, with a UK and Ireland tour this spring.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'The Lantern Society',
      buttons: [
        { text: 'Tour Dates', link: pageLink('tour') },
        { text: 'Listen', link: listen },
      ],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'The Lantern Society',
      body: 'Songs for the long road home.',
      note: '© 2027 The Lantern Society · Salt & Tallow on Harbour Lights Records',
      items: [
        {
          title: 'Booking and press',
          text: 'booking@thelanternsociety.co.uk\npress@thelanternsociety.co.uk',
        },
        {
          title: 'Everything else',
          text: 'hello@thelanternsociety.co.uk\nManagement: 07700 900 447',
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
        'The Lantern Society, folk-rock from Belfast. The new album Salt & Tallow is out 5 March 2027. Tour dates across the UK and Ireland with tickets.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'New album out 5 March 2027',
            heading: 'Salt & Tallow',
            body: 'Eleven songs about leaving and coming back, recorded live in a church hall on the Antrim coast over one long, wet week. Out on vinyl, CD and everywhere you listen.',
            buttons: [
              { text: 'Pre-order the Album', link: records },
              { text: 'Tour Dates', link: pageLink('tour') },
            ],
            image: {
              art: 'sun',
              alt: 'The five band members on a jetty at dusk, holding lanterns, the sea black behind them',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'On the road',
            heading: 'Next shows',
            body: 'The spring tour starts at home.',
            items: [
              {
                title: 'The Lamplight Rooms, Belfast',
                meta: '£24',
                text: 'Friday 12 March 2027 · Doors 7pm',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Liffey Ballroom, Dublin',
                meta: '£22',
                text: 'Saturday 13 March 2027 · Doors 7.30pm',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Merchant Hall, Glasgow',
                meta: '£20',
                text: 'Thursday 18 March 2027 · Doors 7pm',
                button: { text: 'Tickets', link: tickets },
              },
            ],
            note: 'All dates on the Tour page.',
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Records',
            heading: 'Three albums and a Christmas single',
            body: 'All on Harbour Lights Records, all on vinyl.',
            buttons: [{ text: 'All Music', link: pageLink('music') }],
            items: [
              {
                title: 'Salt & Tallow',
                meta: '2027 · Album',
                text: 'Recorded live in Ballycastle.',
                image: { art: 'waves', alt: 'Album cover: a lantern on a wet harbour wall' },
              },
              {
                title: 'The Long Field',
                meta: '2024 · Album',
                text: 'Shortlisted for the Lough Music Prize.',
                image: { art: 'peaks', alt: 'Album cover: a field under snow with one lit window' },
              },
              {
                title: 'Lough Road',
                meta: '2021 · Album',
                text: 'The first one, made in a garage in Lisburn.',
                image: { art: 'stripes', alt: 'Album cover: a road disappearing into fog' },
              },
              {
                title: 'Candle in the Yard',
                meta: '2025 · Single',
                text: 'For Christmas, for the shelter on Donegall Road.',
                image: { art: 'sun', alt: 'Single cover: a candle in a snowy yard' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Press',
            heading: 'What they wrote',
            items: [
              {
                text: 'A record that sounds like a pub at closing time: loud, tender and nobody wants to go home.',
                title: 'The Folk Quarterly',
                meta: 'Four stars, The Long Field',
              },
              {
                text: 'Belfast’s best live band, and it is not especially close.',
                title: 'Northern Sound',
                meta: 'Live review, The Lamplight Rooms',
              },
              {
                text: 'Aoife Quinn has a voice that could stop traffic on the Lisburn Road.',
                title: 'City Lines',
                meta: 'Album of the week',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Hear about shows before anyone else.',
            body: 'One email a month, with pre-sale codes for every tour.',
            buttons: [
              { text: 'Join the List', link: hello },
              { text: 'Listen Now', link: listen },
            ],
          },
        },
      ],
    },
    {
      key: 'music',
      title: 'Music',
      route: '/music',
      description:
        'Albums and singles by The Lantern Society: Salt & Tallow, The Long Field and Lough Road, with track listings and where to buy or stream them.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'The new album',
            heading: 'Salt & Tallow',
            body: 'Our third album, produced by Ciara Doyle and recorded live, no clicks and no overdubs, in the Ballycastle church hall where Aoife’s granny was married. Pre-order the vinyl and we will send you a download on the day.',
            buttons: [
              { text: 'Pre-order Vinyl', link: records },
              { text: 'Stream the Single', link: listen },
            ],
            image: { art: 'waves', alt: 'The Salt & Tallow vinyl in its gatefold sleeve' },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Tracklist',
            heading: 'Side A and side B',
            body: 'Eleven songs, forty-four minutes.',
            items: [
              {
                title: '1. Salt & Tallow',
                meta: '4:12',
                text: 'The single. About the boats our grandfathers worked.',
              },
              {
                title: '2. Ballycastle Rain',
                meta: '3:48',
                text: 'Recorded on the wettest day of the week.',
              },
              { title: '3. Lantern Light', meta: '5:06', text: 'Where the band name came from.' },
              {
                title: '4. The Ferry Back',
                meta: '3:31',
                text: 'Leaving Larne at four in the morning.',
              },
              { title: '5. Mother of Pearl', meta: '4:40', text: 'Aoife, one guitar, one take.' },
              { title: '6. Long Way Round', meta: '4:22', text: 'Closes side A, and every show.' },
            ],
            note: 'Side B: Glens of Home, Copper Kettle, Night Shift, Harbour Wall, and the hidden track.',
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Discography',
            heading: 'Everything so far',
            body: 'Vinyl and CDs come signed if you buy from us.',
            buttons: [{ text: 'Buy Records', link: records }],
            items: [
              {
                title: 'The Long Field',
                meta: '2024 · Album',
                text: 'Ten songs about home, with a string quartet from Holywood.',
                image: { art: 'peaks' },
              },
              {
                title: 'Candle in the Yard',
                meta: '2025 · Single',
                text: 'Every penny to the Donegall Road shelter.',
                image: { art: 'sun' },
              },
              {
                title: 'Lough Road',
                meta: '2021 · Album',
                text: 'Our first record, still the one people shout for.',
                image: { art: 'stripes' },
              },
              {
                title: 'Live at the Lamplight',
                meta: '2022 · Live EP',
                text: 'Five songs from a sold-out Belfast night.',
                image: { art: 'rings' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'On the record',
            heading: 'Rory Quinn, fiddle',
            body: 'We wanted it to sound like the room. If the rain got on the tape, it stayed on the tape.',
            buttons: [{ text: 'Listen Now', link: listen }],
            image: { art: 'portrait', alt: 'Rory Quinn playing fiddle in a church hall' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Vinyl, CD or a download',
            body: 'Buy direct and more of it reaches the band. Signed copies while they last.',
            buttons: [
              { text: 'Buy Direct', link: records },
              { text: 'Stream It', link: listen },
            ],
            image: { art: 'rings', alt: 'A stack of signed vinyl records with a lantern on top' },
          },
        },
      ],
    },
    {
      key: 'tour',
      title: 'Tour',
      route: '/tour',
      description:
        'The Lantern Society spring 2027 tour of the UK and Ireland: every date, venue and ticket link, plus ages, access and what time we go on.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Spring tour 2027',
            heading: 'Ten nights, two islands, one van.',
            body: 'The Salt & Tallow tour, with Maeve Gallagher opening every night. Doors at seven, Maeve at eight, us at nine.',
            buttons: [
              { text: 'Buy Tickets', link: tickets },
              { text: 'Join the List', link: hello },
            ],
            image: {
              art: 'stripes',
              alt: 'A crowd with arms raised in front of a stage strung with lanterns',
            },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Dates',
            heading: 'Every show',
            body: 'On sale now. List members got a code two days early, so join for the summer dates.',
            items: [
              {
                title: 'The Lamplight Rooms, Belfast',
                meta: '£24',
                text: 'Friday 12 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Liffey Ballroom, Dublin',
                meta: '£22',
                text: 'Saturday 13 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'Shannon Hall, Limerick',
                meta: '£20',
                text: 'Sunday 14 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Merchant Hall, Glasgow',
                meta: '£20',
                text: 'Thursday 18 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Forge, Sheffield',
                meta: 'Sold out',
                text: 'Friday 19 March',
                button: { text: 'Join Waiting List', link: hello },
              },
              {
                title: 'Ancoats Social, Manchester',
                meta: '£22',
                text: 'Saturday 20 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'The Old Granary, Bristol',
                meta: '£20',
                text: 'Thursday 25 March',
                button: { text: 'Tickets', link: tickets },
              },
              {
                title: 'St Brendan’s Chapel, London',
                meta: '£26',
                text: 'Saturday 27 March',
                button: { text: 'Tickets', link: tickets },
              },
            ],
            note: 'Prices are face value. Only buy from the links here; we cannot help with resold tickets.',
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Before the show',
            heading: 'Good to know',
            body: 'Venues differ a little, so check your ticket too.',
            items: [
              {
                icon: 'clock',
                title: 'Times',
                text: 'Doors 7pm, Maeve Gallagher 8pm, us 9pm until about 10.45pm.',
              },
              {
                icon: 'users',
                title: 'Ages',
                text: 'Fourteen and over at most shows, under-sixteens with an adult.',
              },
              {
                icon: 'shield',
                title: 'Access',
                text: 'Every venue has step-free access; email us and we will arrange the rest.',
              },
              {
                icon: 'bag',
                title: 'Merch',
                text: 'Vinyl, shirts and tea towels at the back, card only.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Ticket questions',
            body: 'Anything else, email hello@thelanternsociety.co.uk.',
            items: [
              {
                title: 'I cannot go any more. Can I get a refund?',
                text: 'Only if the show is cancelled. You can resell at face value through the ticket site you bought from.',
              },
              {
                title: 'Will you add more dates?',
                text: 'Summer festivals are coming. Join the list and you will hear first.',
              },
              {
                title: 'Do you do house concerts?',
                text: 'Rarely, but Aoife and Rory do play acoustic duo shows. Ask on the booking address.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not near any of these?',
            body: 'Tell us where you are and we will try.',
            buttons: [{ text: 'Ask for a Show', link: hello }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About The Lantern Society: five friends from Belfast and Antrim who have played folk-rock together since 2018. The members, the story and pictures from the road.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'About the band',
            heading: 'Five friends, three albums, a lot of motorway.',
            body: 'We met at a session in a Belfast bar in 2018 and never really left. Folk songs played too loud, with a fiddle, a banjo and a drummer who used to be in a punk band.',
            buttons: [
              { text: 'Tour Dates', link: pageLink('tour') },
              { text: 'Booking', link: pageLink('contact') },
            ],
            image: { art: 'arches', alt: 'The band laughing in the doorway of an old church hall' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'The band',
            heading: 'Who plays what',
            body: 'And who drives the van.',
            items: [
              {
                title: 'Aoife Quinn',
                meta: 'Vocals, guitar',
                image: { art: 'portrait', alt: 'Aoife Quinn' },
              },
              {
                title: 'Rory Quinn',
                meta: 'Fiddle, vocals',
                image: { art: 'portrait', alt: 'Rory Quinn' },
              },
              {
                title: 'Declan Moore',
                meta: 'Banjo, mandolin',
                image: { art: 'portrait', alt: 'Declan Moore' },
              },
              {
                title: 'Niamh Kerr',
                meta: 'Bass, accordion',
                image: { art: 'portrait', alt: 'Niamh Kerr' },
              },
              {
                title: 'Joe Patterson',
                meta: 'Drums, the van',
                image: { art: 'portrait', alt: 'Joe Patterson' },
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'The story',
            heading: 'Why lanterns?',
            body: 'Aoife and Rory’s grandfather fished out of Ballycastle and carried a storm lantern to the harbour every morning for forty years. It hangs above the stage at every show.\n\nWe have played over four hundred gigs, from a back room in Portrush to the main stage at Glens Fest, and we still load the van ourselves.',
            buttons: [{ text: 'Hear the Records', link: pageLink('music') }],
            image: { art: 'rings', alt: 'A storm lantern hanging on a hook above a stage' },
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'On the road',
            heading: 'From the last tour',
            items: [
              {
                image: { art: 'sun', alt: 'The band backlit on a festival stage' },
                title: 'Glens Fest, main stage',
              },
              {
                image: { art: 'stack', alt: 'Flight cases piled in the back of a van' },
                title: 'Load-in, Glasgow',
              },
              {
                image: { art: 'grid', alt: 'A crowd singing along with arms around each other' },
                title: 'Lamplight Rooms encore',
              },
              {
                image: { art: 'waves', alt: 'The ferry deck at dawn with instruments' },
                title: 'Larne to Cairnryan',
              },
              {
                image: { art: 'peaks', alt: 'The van parked under mountains in Donegal' },
                title: 'Somewhere in Donegal',
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'We have played',
            items: [
              { title: 'Glens Fest' },
              { title: 'The Lamplight Rooms' },
              { title: 'Harbour Lights Weekender' },
              { title: 'St Brendan’s Chapel' },
              { title: 'Causeway Folk Festival' },
              { title: 'The Liffey Ballroom' },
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
        'Booking, press and management contacts for The Lantern Society, with a press kit, photos and a form for festival and venue enquiries.',
      sections: [
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Contact',
            heading: 'Who to write to',
            body: 'The right inbox gets the quickest answer.',
            items: [
              { icon: 'calendar', title: 'Booking', text: 'booking@thelanternsociety.co.uk' },
              { icon: 'message', title: 'Press', text: 'press@thelanternsociety.co.uk' },
              { icon: 'briefcase', title: 'Management', text: 'Siobhán Reid, 07700 900 447' },
              { icon: 'mail', title: 'Fans and fun', text: 'hello@thelanternsociety.co.uk' },
            ],
            fields: [],
            buttons: [],
            note: 'Press kit, photos and the album stream are available to press on request.',
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Booking enquiries',
            heading: 'Festivals, venues and private shows',
            body: 'Tell us the date, the place and the kind of night, and Siobhán will be in touch within a week.',
            items: [{ icon: 'mail', title: 'Booking', text: 'booking@thelanternsociety.co.uk' }],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Email', meta: 'email', text: 'you@festival.co.uk' },
              {
                title: 'Kind of show',
                meta: 'select',
                text: 'Festival, venue, private or acoustic duo',
              },
              { title: 'Date and place', meta: 'text', text: 'Saturday 7 August 2027, Portrush' },
              {
                title: 'Details',
                meta: 'textarea',
                text: 'Capacity, set length, budget and anything else',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Press and radio',
            body: 'Ask for the Salt & Tallow press kit: photos, a biography and a private stream of the album.',
            buttons: [
              { text: 'Ask for the Kit', link: booking },
              { text: 'Listen Now', link: listen },
            ],
          },
        },
      ],
    },
  ],
};
