// A weekly interview podcast (docs/specs/030-site/site-templates.md "Creative").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const hello = { kind: 'email' as const, email: 'hello@smallhourspodcast.co.uk' };
const sponsor = { kind: 'email' as const, email: 'sponsor@smallhourspodcast.co.uk' };
const apple = {
  kind: 'url' as const,
  url: 'https://podcasts.apple.com/gb/search?term=Small%20Hours',
};
const spotify = { kind: 'url' as const, url: 'https://open.spotify.com/search/Small%20Hours' };
const pocketCasts = { kind: 'url' as const, url: 'https://pocketcasts.com/search?q=Small%20Hours' };
const youtube = {
  kind: 'url' as const,
  url: 'https://www.youtube.com/results?search_query=Small+Hours+podcast',
};
const amazon = { kind: 'url' as const, url: 'https://music.amazon.co.uk/search/Small%20Hours' };
const rss = { kind: 'url' as const, url: 'https://smallhourspodcast.co.uk/feed.xml' };

export const PODCAST_SITE: SiteTemplate = {
  id: 'podcast',
  name: 'Small Hours',
  label: 'Podcast',
  blurb:
    'A podcast’s site with every episode, guest and running time, buttons for each listening app, the hosts and sponsorship rates.',
  category: 'Creative',
  keywords: ['podcast', 'interview', 'episodes', 'radio', 'audio', 'show', 'sponsorship', 'host'],
  theme: templateTheme({
    type: themeType('space-grotesk', 'work-sans', 700, 1.36, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#0e1120',
      surface: '#181c31',
      text: '#f2ebdc',
      muted: '#aeb1c6',
      accent: '#ffb02e',
      'accent-ink': '#0e1120',
    },
    dark: {
      background: '#090b16',
      surface: '#13162a',
      text: '#f2ebdc',
      muted: '#a8abc0',
      accent: '#ffba47',
      'accent-ink': '#090b16',
    },
    shape: 'round',
    motion: 'calm',
  }),
  look: 'Signal Amber',
  description:
    'Small Hours is a weekly interview podcast with the people who work while the country sleeps. A new episode every Thursday at 5am, hosted by Nadia Rahman and Owen Pryce.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Small Hours',
      buttons: [{ text: 'Listen Now', link: pageLink('listen') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Small Hours',
      body: 'Conversations with the people who work while the country sleeps. Recorded in Sheffield, out every Thursday at 5am.',
      note: '© 2027 Small Hours Audio Ltd · Recorded at Kelham Sound, 4 Russell Street, Sheffield S3 8RW',
      items: [
        { title: 'Listen', text: 'Apple Podcasts\nSpotify\nPocket Casts\nYouTube' },
        { title: 'Write to us', text: 'hello@smallhourspodcast.co.uk\n0114 496 0372' },
        { title: 'Sponsors', text: 'sponsor@smallhourspodcast.co.uk\nMedia kit on request' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Small Hours, the weekly interview podcast with night-shift nurses, bakers, bus drivers and astronomers. New episodes every Thursday at 5am, free on every app.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Weekly podcast',
            heading: 'Long talks with the people who work while you sleep.',
            body: 'Every Thursday at 5am, Nadia Rahman and Owen Pryce sit down with one night worker for an hour: a midwife, a bin crew, a lighthouse engineer. No rush, no ad breaks mid-story.',
            buttons: [
              { text: 'Listen Now', link: pageLink('listen') },
              { text: 'All Episodes', link: pageLink('episodes') },
            ],
            image: {
              art: 'waves',
              alt: 'Two microphones lit amber in a dark studio, sound waves on a monitor behind',
            },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Latest',
            heading: 'This month’s episodes',
            body: 'Out at 5am every Thursday, an hour or so each.',
            buttons: [{ text: 'Every Episode', link: pageLink('episodes') }],
            items: [
              {
                title: 'The 3am bread run',
                meta: 'No. 164 · 71 min',
                text: 'Gemma Holt has baked for half of Hillsborough since 1998. She starts at ten to two.',
                image: { art: 'plate', alt: 'Loaves cooling on racks under a single bulb' },
              },
              {
                title: 'Driving the last N52',
                meta: 'No. 163 · 64 min',
                text: 'Kofi Asante on drunk students, lost pensioners and the quietest stop in the city.',
                image: { art: 'stripes', alt: 'A lit night bus on an empty road' },
              },
              {
                title: 'Counting stars for a living',
                meta: 'No. 162 · 82 min',
                text: 'Dr Iona MacRae runs the telescope at Kielder and has not seen a sunrise in weeks.',
                image: { art: 'rings', alt: 'Star trails circling above a dark observatory dome' },
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Since 2023',
            heading: 'Small show, loyal ears',
            body: 'Measured on our host, Podtrac certified.',
            buttons: [{ text: 'Sponsor an Episode', link: pageLink('sponsor') }],
            items: [
              { title: '52,000', text: 'Downloads a week' },
              { title: '164', text: 'Episodes so far' },
              { title: '74%', text: 'Listen to the very end' },
              { title: '4.9', text: 'Stars from 3,100 ratings' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Reviews',
            heading: 'Heard on the night shift',
            items: [
              {
                text: 'I listen on my break at the depot. It is the only thing that has ever made me feel seen at 4am.',
                title: 'Dan, forklift driver',
                meta: 'Apple Podcasts review',
              },
              {
                text: 'Nadia asks the second question, the one everyone else is too polite to ask. Then she waits.',
                title: 'The Audio Diaries',
                meta: 'Podcast of the week',
              },
              {
                text: 'The midwife episode had me in tears on the M1. Sent it to my sister straight away.',
                title: 'Priya, Leicester',
                meta: 'Spotify comment',
              },
            ],
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'Hosts',
            heading: 'Nadia and Owen',
            body: 'Two former night producers at BBC Radio Sheffield.',
            items: [
              {
                title: 'Nadia Rahman',
                meta: 'Host and interviewer',
                text: 'Nine years producing overnight radio. Asks the questions and keeps the kettle on.',
                image: { art: 'portrait', alt: 'Nadia Rahman at the studio microphone' },
              },
              {
                title: 'Owen Pryce',
                meta: 'Host and producer',
                text: 'Finds the guests, edits every episode and records the sounds of their workplaces.',
                image: { art: 'portrait', alt: 'Owen Pryce wearing headphones at the mixing desk' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            eyebrow: 'Every Thursday',
            heading: 'Follow and it arrives before you wake.',
            body: 'Free on every podcast app. Pick yours and press Follow.',
            buttons: [
              { text: 'Apple Podcasts', link: apple },
              { text: 'Spotify', link: spotify },
            ],
          },
        },
      ],
    },
    {
      key: 'episodes',
      title: 'Episodes',
      route: '/episodes',
      description:
        'Every Small Hours episode: numbers, guests and running times, from the latest in season six back to No. 1, with a few listener favourites to start with.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Out now · No. 164',
            heading: 'The 3am bread run',
            body: 'Gemma Holt has run Holt’s Bakery on Middlewood Road for twenty-eight years. We spent a night in the bakehouse with her, flour on the microphones, and asked what the city looks like before anyone else is up. 71 minutes.',
            buttons: [
              { text: 'Play on Apple', link: apple },
              { text: 'Play on Spotify', link: spotify },
            ],
            image: {
              art: 'plate',
              alt: 'Gemma Holt shaping dough on a floured bench at 3am',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Season six',
            heading: 'Every episode this season',
            body: 'Number, guest and running time. Newest first.',
            items: [
              {
                title: '164. The 3am bread run',
                meta: '71 min',
                text: 'Gemma Holt, baker, Hillsborough.',
              },
              {
                title: '163. Driving the last N52',
                meta: '64 min',
                text: 'Kofi Asante, night bus driver, First South Yorkshire.',
              },
              {
                title: '162. Counting stars for a living',
                meta: '82 min',
                text: 'Dr Iona MacRae, astronomer, Kielder Observatory.',
              },
              {
                title: '161. Born at 4.12am',
                meta: '77 min',
                text: 'Siân Lloyd, community midwife, Rotherham.',
              },
              {
                title: '160. The bin crew',
                meta: '58 min',
                text: 'Mick, Tasha and Lee, Veolia’s 5am round in Crookes.',
              },
              {
                title: '159. Keeping the lights on',
                meta: '69 min',
                text: 'Ravi Menon, control engineer, National Grid, Wokingham.',
              },
              {
                title: '158. Fares after midnight',
                meta: '73 min',
                text: 'Shirley Barnes, taxi driver for forty-one years, Barnsley.',
              },
              {
                title: '157. The shipping forecast',
                meta: '61 min',
                text: 'Peter Lomax, retired continuity announcer, Radio 4.',
              },
            ],
            note: 'Seasons one to five, 156 episodes, are in every podcast app’s back catalogue.',
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Start here',
            heading: 'Listener favourites',
            body: 'If you are new, these are the four episodes people ask for most.',
            buttons: [{ text: 'Listen Now', link: pageLink('listen') }],
            items: [
              {
                title: 'Born at 4.12am',
                meta: 'No. 161 · 77 min',
                text: 'A midwife on the hour most babies choose.',
                image: { art: 'sun', alt: 'Morning light through a hospital window' },
              },
              {
                title: 'The ward at night',
                meta: 'No. 88 · 66 min',
                text: 'Ade Okafor, staff nurse, on the long quiet.',
                image: { art: 'grid', alt: 'A corridor of hospital windows lit at night' },
              },
              {
                title: 'The lighthouse men',
                meta: 'No. 41 · 79 min',
                text: 'Father and son engineers on Flamborough Head.',
                image: { art: 'waves', alt: 'A lighthouse beam over a dark sea' },
              },
              {
                title: 'Dawn chorus',
                meta: 'No. 12 · 54 min',
                text: 'A sound recordist in a Peak District wood at 4am.',
                image: { art: 'leaf', alt: 'Silhouetted trees against a pale dawn' },
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Know someone who works nights?',
            body: 'Tell us about them. Half our guests came from a listener’s email.',
            buttons: [{ text: 'Suggest a Guest', link: hello }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'About Small Hours: why two former overnight radio producers started a podcast about night workers, who makes it, and what the press have said.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'About the show',
            heading: 'Made by two people who used to work nights.',
            body: 'We met producing the overnight phone-in on local radio, where the best callers were always the ones on shift. In 2023 we bought two microphones and started asking them about it properly.',
            buttons: [
              { text: 'Start Listening', link: pageLink('listen') },
              { text: 'Write to Us', link: hello },
            ],
            image: {
              art: 'arches',
              alt: 'The Kelham Sound studio, a converted Victorian chapel, lit amber at night',
            },
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'What we believe',
            heading: 'Why one guest an hour',
            body: 'Nobody who works at 3am has been asked a long question about it. We give them an hour, record where they work, and cut nothing for time.',
            buttons: [{ text: 'Hear an Episode', link: pageLink('episodes') }],
            image: { art: 'rings', alt: 'The Small Hours logo, an amber moon over a waveform' },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'Who makes it',
            heading: 'Four people, one studio',
            body: 'Recorded at Kelham Sound in Sheffield and on location.',
            items: [
              {
                title: 'Nadia Rahman',
                meta: 'Host',
                text: 'Former overnight producer, BBC Radio Sheffield. Grew up above her dad’s all-night garage in Burngreave.',
                image: { art: 'portrait', alt: 'Nadia Rahman' },
              },
              {
                title: 'Owen Pryce',
                meta: 'Host and producer',
                text: 'Edits every episode and records the room tone of every workplace.',
                image: { art: 'portrait', alt: 'Owen Pryce' },
              },
              {
                title: 'Lena Fischer',
                meta: 'Sound and music',
                text: 'Wrote the theme on a church organ in Walkley.',
                image: { art: 'portrait', alt: 'Lena Fischer' },
              },
              {
                title: 'Jamal Reid',
                meta: 'Guest booker',
                text: 'Reads every listener suggestion, all of them.',
                image: { art: 'portrait', alt: 'Jamal Reid' },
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
                text: 'The gentlest interviews in British podcasting, and somehow the most revealing.',
                title: 'The Listening Post',
                meta: 'Best new podcasts, 2024',
              },
              {
                text: 'An hour with a bin man has never been so moving.',
                title: 'Northern Review',
                meta: 'Pick of the week',
              },
              {
                text: 'Radio the way it used to be made, by people who still care how it sounds.',
                title: 'Audio Guild Awards',
                meta: 'Silver, Best Interview Series 2025',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            eyebrow: 'Say hello',
            heading: 'We read every email, usually at 2am.',
            body: 'Guest ideas, corrections and kind words all go to the same inbox.',
            buttons: [
              { text: 'Email the Show', link: hello },
              { text: 'Listen Now', link: pageLink('listen') },
            ],
          },
        },
      ],
    },
    {
      key: 'listen',
      title: 'Listen',
      route: '/listen',
      description:
        'Listen to Small Hours free on Apple Podcasts, Spotify, Pocket Casts, YouTube or by RSS, with how to follow so every Thursday’s episode arrives on its own.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Free, every Thursday',
            heading: 'Pick an app, press Follow.',
            body: 'Small Hours is free wherever you listen. Follow once and each new episode downloads at 5am on Thursday, ready for your commute or your break.',
            buttons: [
              { text: 'Apple Podcasts', link: apple },
              { text: 'Spotify', link: spotify },
            ],
            image: {
              art: 'sun',
              alt: 'Dawn over an empty motorway, Small Hours playing on a phone on the dashboard',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Where to listen',
            heading: 'Every app we are on',
            body: 'All free, same episodes, same 5am on Thursday.',
            items: [
              {
                title: 'Apple Podcasts',
                meta: 'iPhone & Mac',
                text: 'Built into every iPhone, iPad and Mac, and plays in CarPlay.',
                button: { text: 'Open in Apple', link: apple },
              },
              {
                title: 'Spotify',
                meta: 'Everywhere',
                text: 'On your phone, your laptop, a smart speaker or the car.',
                button: { text: 'Open in Spotify', link: spotify },
              },
              {
                title: 'Pocket Casts',
                meta: 'iOS & Android',
                text: 'Our favourite, for its speed controls and sleep timer.',
                button: { text: 'Open in Pocket Casts', link: pocketCasts },
              },
              {
                title: 'YouTube',
                meta: 'Video',
                text: 'The audio with a waveform, plus our filmed specials.',
                button: { text: 'Watch on YouTube', link: youtube },
              },
              {
                title: 'Amazon Music',
                meta: 'Alexa',
                text: 'On Echo speakers, Fire TV and the Amazon Music app.',
                button: { text: 'Open in Amazon', link: amazon },
              },
              {
                title: 'Any other app',
                meta: 'Any player',
                text: 'Paste our RSS feed into Overcast, Castro or any podcast player.',
                button: { text: 'Copy the Feed', link: rss },
              },
            ],
            note: 'On a smart speaker, say “play the Small Hours podcast”.',
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'New to podcasts?',
            heading: 'Three steps, two minutes',
            body: 'If your phone came with a podcast app, start there.',
            items: [
              {
                title: 'Open an app',
                text: 'Apple Podcasts on iPhone, Spotify or Pocket Casts on anything.',
              },
              { title: 'Search Small Hours', text: 'Look for the amber moon on navy.' },
              {
                title: 'Press Follow',
                text: 'New episodes download themselves every Thursday at 5am.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'Listening questions',
            items: [
              {
                title: 'Is it really free?',
                text: 'Yes. Two short sponsor reads an episode pay for it, never in the middle of a story.',
              },
              {
                title: 'Are there transcripts?',
                text: 'Every episode since No. 100 has one, linked in the show notes of each app.',
              },
              {
                title: 'Can I listen in order?',
                text: 'You can, but each episode stands alone. Start with any guest who sounds interesting.',
              },
              {
                title: 'Is it suitable for children?',
                text: 'Mostly. Episodes with strong language or hard subjects are marked in the notes.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            eyebrow: 'Thursday letter',
            heading: 'The story behind each episode',
            body: 'A short email every Thursday with photos from the workplace and what did not make the edit.',
            buttons: [
              { text: 'Get the Letter', link: hello },
              { text: 'All Episodes', link: pageLink('episodes') },
            ],
            image: { art: 'stack', alt: 'A notebook and a recorder on a bakery counter' },
          },
        },
      ],
    },
    {
      key: 'sponsor',
      title: 'Sponsor',
      route: '/sponsor',
      description:
        'Sponsor Small Hours: 52,000 weekly downloads, audience figures, host-read ad rates per episode and season, past sponsors and how to book a slot.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Sponsorship',
            heading: 'Reach people who listen right to the end.',
            body: 'Our listeners are nurses, drivers, carers and early risers who play a whole episode in one go. We read every ad ourselves and only take sponsors we would use.',
            buttons: [
              { text: 'Ask for the Media Kit', link: sponsor },
              { text: 'Hear the Show', link: pageLink('listen') },
            ],
            image: {
              art: 'grid',
              alt: 'A mixing desk lit amber with a sponsor script clipped to the stand',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Audience',
            heading: 'Who is listening',
            body: 'From our host’s figures and 2,400 listener survey replies, autumn 2026.',
            items: [
              { title: '52k', text: 'Downloads a week' },
              { title: '74%', text: 'Finish every episode' },
              { title: '62%', text: 'Aged 25 to 44' },
              { title: '88%', text: 'Listen in the UK' },
            ],
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Rates',
            heading: 'Host-read, every time',
            body: 'Read by Nadia or Owen in their own words, never a script read cold.',
            items: [
              {
                title: 'Opening read',
                meta: '£420',
                text: 'Per episode, 30 seconds before the interview.',
                points: ['Read in our own words', 'Link in the show notes', 'Stays in the archive'],
                button: { text: 'Book a Slot', link: sponsor },
              },
              {
                title: 'Mid-show read',
                meta: '£780',
                text: 'Per episode, 60 seconds at a natural pause.',
                points: ['Our most-heard slot', 'Offer code tracking', 'Mention in the letter'],
                button: { text: 'Book a Slot', link: sponsor },
              },
              {
                title: 'Season partner',
                meta: '£8,400',
                text: 'Twelve episodes, both slots, one sponsor.',
                points: ['Twelve episodes', '“Supported by” in every intro', 'A listener report'],
                button: { text: 'Talk to Us', link: sponsor },
              },
            ],
            note: 'Prices exclude VAT. Charities and Sheffield businesses get a third off.',
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Our rules',
            heading: 'How we take sponsors',
            body: 'So listeners keep trusting the reads.',
            items: [
              {
                icon: 'shield',
                title: 'We try it first',
                text: 'If we would not use it, we will not read it. We turn down about half of what we are offered.',
              },
              {
                icon: 'clock',
                title: 'Never mid-story',
                text: 'Reads go before the interview or at a pause we choose, never cutting a guest off.',
              },
              {
                icon: 'chart',
                title: 'Honest numbers',
                text: 'You get downloads, completion and code redemptions a month after each read.',
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Past sponsors',
            heading: 'Brands that have backed the show',
            items: [
              { title: 'Hallam Coffee' },
              { title: 'Nightjar Mattresses' },
              { title: 'Cutler Bikes' },
              { title: 'Peak Rail' },
            ],
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Book a slot',
            heading: 'Tell us about your brand',
            body: 'Owen replies within two working days with dates and the media kit.',
            items: [
              { icon: 'mail', title: 'Email', text: 'sponsor@smallhourspodcast.co.uk' },
              { icon: 'phone', title: 'Phone', text: '0114 496 0372' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Email', meta: 'email', text: 'you@company.co.uk' },
              { title: 'Slot', meta: 'select', text: 'Opening, mid-show or season partner' },
              { title: 'Brand', meta: 'text', text: 'What you make or sell' },
              {
                title: 'About it',
                meta: 'textarea',
                text: 'Dates, budget and who you want to reach',
              },
            ],
            buttons: [{ text: 'Send Enquiry' }],
          },
        },
      ],
    },
  ],
};
