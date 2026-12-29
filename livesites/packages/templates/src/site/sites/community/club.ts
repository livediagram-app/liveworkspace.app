// A walking club in the Peak District: its walks programme, joining and the club (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const secretary = { kind: 'email' as const, email: 'secretary@peakramblers.co.uk' };
const walks = { kind: 'email' as const, email: 'walks@peakramblers.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Hope%20Valley%20Derbyshire',
};

export const CLUB_SITE: SiteTemplate = {
  id: 'club',
  name: 'Peak Ramblers',
  label: 'Club or society',
  blurb:
    'A members’ club with its programme of outings, how to try it and join, membership fees and the committee who run it.',
  category: 'Community',
  keywords: [
    'club',
    'society',
    'walking club',
    'hiking',
    'rambling',
    'membership',
    'group',
    'outdoors',
  ],
  theme: templateTheme({
    type: themeType('space-grotesk', 'dm-sans', 700, 1.36, {
      headingTracking: -0.025,
      baseSize: 17,
    }),
    palette: {
      background: '#eef1e6',
      surface: '#f8f9f3',
      text: '#1c2a1f',
      muted: '#4b5a4d',
      accent: '#2f6b3a',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#121a14',
      surface: '#1b251d',
      text: '#e9eee4',
      muted: '#aebcae',
      accent: '#7cc48a',
      'accent-ink': '#121a14',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Contour Green',
  description:
    'Peak Ramblers is a friendly walking club in the Hope Valley, Derbyshire: two walks every week across the Peak District, graded from gentle to tough, since 1971.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Peak Ramblers',
      buttons: [{ text: 'Try a Walk', link: pageLink('walks') }],
    },
  },
  footer: {
    variant: 'footer.statement',
    content: {
      brand: 'Peak Ramblers',
      body: 'Boots on, kettle on, since 1971.',
      note: '© 2027 Peak Ramblers Walking Club · Run by volunteers · Walk at your own risk and within your ability',
      items: [
        { title: 'Walks', text: 'Wednesdays and Sundays\nMeeting points vary' },
        { title: 'Secretary', text: 'secretary@peakramblers.co.uk\n07700 900 271' },
        { title: 'Club night', text: 'First Monday, 7:30pm\nHope Valley Community Hall' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Peak Ramblers: a friendly walking club in the Hope Valley with two led walks a week across the Peak District. Your first three walks are free.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'Walking club, Hope Valley, Derbyshire',
            heading: 'Two walks a week, and someone who knows the way.',
            body: 'We walk the Peak District every Wednesday and Sunday, from four gentle miles to fourteen hard ones, and always finish somewhere that sells tea. Come on three walks free before you join.',
            buttons: [
              { text: 'See the Walks', link: pageLink('walks') },
              { text: 'How to Join', link: pageLink('join') },
            ],
            image: {
              art: 'peaks',
              alt: 'A line of walkers along the ridge of Mam Tor towards Lose Hill',
            },
          },
        },
        {
          variant: 'work.carousel',
          content: {
            eyebrow: 'Coming up',
            heading: 'The next few walks',
            body: 'Turn up at the meeting point ten minutes early. No need to book.',
            items: [
              {
                title: 'Stanage Edge and Higger Tor',
                meta: 'Sun 10 Jan · B · 9 miles',
                text: 'Meet Hathersage station car park, 9:30am. Leader: Bev.',
                image: { art: 'peaks' },
              },
              {
                title: 'Ladybower round',
                meta: 'Wed 13 Jan · C · 5 miles',
                text: 'Meet Fairholmes visitor centre, 10am. Flat and lovely. Leader: Raj.',
                image: { art: 'waves' },
              },
              {
                title: 'Kinder Scout via Grindsbrook',
                meta: 'Sun 17 Jan · A · 13 miles',
                text: 'Meet Edale village hall, 8:45am. Steep and boggy. Leader: Fiona.',
                image: { art: 'stack' },
              },
              {
                title: 'Monsal Trail and Cressbrook',
                meta: 'Wed 20 Jan · C · 6 miles',
                text: 'Meet Hassop station, 10am. Café at both ends. Leader: Geoff.',
                image: { art: 'arches' },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Why walk with us',
            heading: 'The hills are free. Company makes them better.',
            body: 'Most people come on their own the first time.',
            items: [
              {
                icon: 'compass',
                title: 'Led by people who know',
                text: 'Twenty-two volunteer leaders, each walk recced the week before, first aid trained.',
              },
              {
                icon: 'chart',
                title: 'Graded honestly',
                text: 'A, B or C, with miles and climb on every walk, so you never end up out of your depth.',
              },
              {
                icon: 'car',
                title: 'Lifts and buses',
                text: 'Most walks start near a bus or train. Car sharing is arranged on our members’ list.',
              },
              {
                icon: 'coffee',
                title: 'A pub or café at the end',
                text: 'Not compulsory. Almost always attended.',
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: '2026, in boots',
            heading: 'A year of walking',
            items: [
              { title: '214', text: 'Members, aged 24 to 88' },
              { title: '98', text: 'Led walks' },
              { title: '1,050', text: 'Miles walked' },
              { title: '1971', text: 'Walking since' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Members',
            heading: 'What members say',
            items: [
              {
                text: 'I moved to Castleton knowing nobody. Within a month I had walked Kinder twice and had a standing invitation to Sunday lunch.',
                title: 'Imogen Hart',
                meta: 'Joined 2024',
                image: { art: 'portrait' },
              },
              {
                text: 'The C walks got me back on my feet after a new hip. I am on the Bs now and nobody is more surprised than my surgeon.',
                title: 'Dennis Ward',
                meta: 'Joined 2019',
                image: { art: 'portrait' },
              },
              {
                text: 'Good maps, good company, and Bev’s flapjack is famous for a reason.',
                title: 'Asha Patel',
                meta: 'Joined 2022',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Your first three walks are on us.',
            body: 'Pick one that suits you from the programme and just turn up. If you like it, join for £22 a year.',
            buttons: [
              { text: 'See the Walks', link: pageLink('walks') },
              { text: 'Ask the Secretary', link: secretary },
            ],
            image: { art: 'leaf', alt: 'Walkers resting by a dry-stone wall above Edale' },
          },
        },
      ],
    },
    {
      key: 'walks',
      title: 'Walks',
      route: '/walks',
      description:
        'The Peak Ramblers walks programme for January and February 2027: dates, meeting points, grades and leaders, plus what to bring and how grading works.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Walks programme · January to February 2027',
            heading: 'Every Wednesday and Sunday, whatever the weather (nearly).',
            body: 'Walks only stop for snow on the roads, lightning or a red warning. If one is called off, we email members and post it here by 7am.',
            buttons: [
              { text: 'Ask About a Walk', link: walks },
              { text: 'Open the Map', link: map },
            ],
            image: { art: 'peaks', alt: 'A frosty morning on Win Hill, the reservoir below' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'The programme',
            heading: 'January and February',
            body: 'Grade, distance and climb are a guide. The leader may change the route on the day for weather.',
            items: [
              {
                title: 'Stanage Edge and Higger Tor',
                meta: 'Sun 10 Jan · B · 9 mi · 400m',
                text: 'Hathersage station car park, 9:30am. Bev Lomas.',
                image: { art: 'peaks' },
              },
              {
                title: 'Ladybower round',
                meta: 'Wed 13 Jan · C · 5 mi · 80m',
                text: 'Fairholmes visitor centre, 10am. Raj Sandhu.',
                image: { art: 'waves' },
              },
              {
                title: 'Kinder Scout via Grindsbrook',
                meta: 'Sun 17 Jan · A · 13 mi · 650m',
                text: 'Edale village hall, 8:45am. Fiona Grieve.',
                image: { art: 'stack' },
              },
              {
                title: 'Monsal Trail and Cressbrook',
                meta: 'Wed 20 Jan · C · 6 mi · 120m',
                text: 'Hassop station, 10am. Geoff Bannister.',
                image: { art: 'arches' },
              },
              {
                title: 'Bleaklow and the B29 wreck',
                meta: 'Sun 24 Jan · A · 12 mi · 550m',
                text: 'Old Glossop, Shepley Street, 9am. Fiona Grieve.',
                image: { art: 'grid' },
              },
              {
                title: 'Dovedale and Thorpe Cloud',
                meta: 'Sun 7 Feb · B · 8 mi · 350m',
                text: 'Ilam Park, 9:30am. Bev Lomas.',
                image: { art: 'leaf' },
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Grades',
            heading: 'Pick the right walk',
            body: 'If you are not sure, start with a C. You can always go harder next week.',
            items: [
              {
                icon: 'leaf',
                title: 'C: Gentle',
                text: 'Four to seven miles on good paths with little climbing, at about two miles an hour.',
              },
              {
                icon: 'compass',
                title: 'B: Moderate',
                text: 'Seven to ten miles with a few climbs and some rough ground. Most walks are Bs.',
              },
              {
                icon: 'zap',
                title: 'A: Strenuous',
                text: 'Ten miles or more, big climbs, moorland bog and sometimes no path at all.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'On a walk',
            heading: 'Before your first walk',
            items: [
              {
                title: 'What should I bring?',
                text: 'Walking boots, a waterproof jacket and trousers, a warm layer, hat and gloves, lunch, water and any medication. Walking poles are welcome.',
              },
              {
                title: 'Can I bring my dog?',
                text: 'On C walks, on a lead, yes. Not on A or B walks, which cross a lot of sheep and some stiles a dog cannot climb.',
              },
              {
                title: 'Can I get there by bus?',
                text: 'Most meeting points are on the Hope Valley train line or the 272 bus from Sheffield. We say so on the programme.',
              },
              {
                title: 'What if I can’t keep up?',
                text: 'Every walk has a back marker who walks at the pace of the slowest person. Nobody is ever left behind.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Found a walk you like? Just turn up.',
            body: 'Your first three are free. After that, join for £22 a year.',
            buttons: [{ text: 'How to Join', link: pageLink('join') }],
          },
        },
      ],
    },
    {
      key: 'join',
      title: 'Join',
      route: '/join',
      description:
        'Join Peak Ramblers: try three walks free, then membership from £10 a year. What it includes, how to join, and the questions new members ask.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Join the club',
            heading: 'Three walks free, then less than £2 a month.',
            body: 'Membership pays for our insurance, leader first aid training and the room for club night. That is all it pays for: everyone who runs the club is a volunteer.',
            buttons: [
              { text: 'Join Now', link: secretary },
              { text: 'See the Walks', link: pageLink('walks') },
            ],
            image: {
              art: 'portrait',
              alt: 'A new member being handed a club badge at the end of a walk',
            },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Membership',
            heading: 'One year, January to December',
            body: 'Joining after 1 September? Your membership runs to the end of the next year.',
            items: [
              {
                title: 'Under 26',
                meta: '£10',
                text: 'For students and younger walkers.',
                points: ['Every walk and club night', 'Members’ email list', 'Car share list'],
                button: { text: 'Join as Under 26', link: secretary },
              },
              {
                title: 'Single',
                meta: '£22',
                text: 'Most members choose this.',
                points: [
                  'Every walk and club night',
                  'Members’ email list',
                  'Leader training if you want it',
                ],
                button: { text: 'Join', link: secretary },
              },
              {
                title: 'Joint',
                meta: '£36',
                text: 'Two people at one address.',
                points: ['Everything in Single, for two', 'One newsletter, less paper'],
                button: { text: 'Join Together', link: secretary },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How to join',
            heading: 'Simple as a stile',
            body: 'Well, simpler than some stiles.',
            items: [
              { title: 'Walk with us', text: 'Come on up to three walks free, no forms needed.' },
              { title: 'Fill in the form', text: 'Below, or on paper with any leader.' },
              {
                title: 'Pay',
                text: 'By bank transfer, or cash or card to the treasurer at club night.',
              },
              {
                title: 'Get your card',
                text: 'And your name on the members’ list for car shares and news.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Join',
            heading: 'Become a member',
            body: 'Our secretary, Alison, will email you the payment details and a welcome note.',
            items: [
              { icon: 'mail', title: 'Email', text: 'secretary@peakramblers.co.uk' },
              { icon: 'phone', title: 'Phone', text: '07700 900 271' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Membership', meta: 'select', text: 'Single, joint or under 26' },
              { title: 'Emergency contact', meta: 'text', text: 'A name and phone number' },
              {
                title: 'Anything we should know?',
                meta: 'textarea',
                text: 'Medical conditions a leader should be aware of, in confidence',
              },
            ],
            buttons: [{ text: 'Send My Application' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'New members ask',
            heading: 'Joining questions',
            items: [
              {
                title: 'Do I need to be fit?',
                text: 'Fit enough for a C walk, which is a few miles on good paths. Plenty of members started there.',
              },
              {
                title: 'Are we insured?',
                text: 'The club holds public liability insurance for its led walks. It does not cover your own kit or travel.',
              },
              {
                title: 'Can I lead walks?',
                text: 'After a year, yes, if you would like. We pay for a navigation and first aid course.',
              },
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
        'About Peak Ramblers: walking the Peak District since 1971, the volunteer committee who run the club, club nights and our pictures from the hills.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'About the club',
            heading: 'Six friends and a borrowed map, in 1971.',
            body: 'Peak Ramblers began with a walk from Hope to Castleton and an argument about the route. Fifty-six years on, we are still walking, and still arguing about the route.',
            buttons: [
              { text: 'Try a Walk', link: pageLink('walks') },
              { text: 'Email the Secretary', link: secretary },
            ],
            image: { art: 'stack', alt: 'A faded photograph of the first club walk in 1971' },
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'How we run',
            heading: 'Volunteers, a committee and a kettle',
            body: 'The club is run by a committee of eight, elected every March at our AGM. Every member can vote and every member can stand.\n\nOn the first Monday of the month we meet at Hope Valley Community Hall at 7:30pm for a talk, a slideshow of recent walks and planning the next programme. Visitors are always welcome.',
            buttons: [{ text: 'Come to Club Night', link: secretary }],
            image: { art: 'arches', alt: 'The memorial hall lit up on a winter evening' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'The committee',
            heading: 'Who runs the club',
            body: 'Elected at the 2026 AGM.',
            items: [
              {
                title: 'Bev Lomas',
                meta: 'Chair',
                text: 'Walk leader since 2008',
                image: { art: 'portrait' },
              },
              {
                title: 'Alison Penrose',
                meta: 'Secretary',
                text: 'Membership and enquiries',
                image: { art: 'portrait' },
              },
              {
                title: 'Geoff Bannister',
                meta: 'Treasurer',
                text: 'Subs, receipts and the tea fund',
                image: { art: 'portrait' },
              },
              {
                title: 'Fiona Grieve',
                meta: 'Walks secretary',
                text: 'The programme and the leaders',
                image: { art: 'portrait' },
              },
              {
                title: 'Raj Sandhu',
                meta: 'Welfare and safety',
                text: 'First aid, risk and new walkers',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'gallery.grid',
          content: {
            eyebrow: 'From the hills',
            heading: 'Recent walks',
            items: [
              {
                image: { art: 'peaks', alt: 'Walkers on the summit of Win Hill in low cloud' },
                title: 'Win Hill, December',
              },
              {
                image: { art: 'waves', alt: 'Ladybower reservoir with the Derwent dam spilling' },
                title: 'Derwent dam',
              },
              {
                image: { art: 'stack', alt: 'Gritstone boulders along Stanage Edge' },
                title: 'Stanage Edge',
              },
              {
                image: { art: 'sun', alt: 'Sunset over the Great Ridge from Lose Hill' },
                title: 'The Great Ridge',
              },
              {
                image: { art: 'leaf', alt: 'Bluebells in a wood above Hathersage' },
                title: 'Bluebell walk, May',
              },
              {
                image: { art: 'blob', alt: 'Members round a table in a pub in Castleton' },
                title: 'The important bit',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Come and walk with us.',
            body: 'Find a walk, pack a waterproof and say hello at the meeting point.',
            buttons: [
              { text: 'See the Walks', link: pageLink('walks') },
              { text: 'Join the Club', link: pageLink('join') },
            ],
          },
        },
      ],
    },
  ],
};
