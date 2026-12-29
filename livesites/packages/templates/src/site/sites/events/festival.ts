// A three-day music festival in Somerset: line-up, tickets, info and volunteering (docs/specs/030-site/site-templates.md).
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const hello = { kind: 'email' as const, email: 'hello@fieldsongfestival.co.uk' };
const crew = { kind: 'email' as const, email: 'crew@fieldsongfestival.co.uk' };
const access = { kind: 'email' as const, email: 'access@fieldsongfestival.co.uk' };
const map = {
  kind: 'url' as const,
  url: 'https://www.openstreetmap.org/search?query=Bruton%20Somerset',
};

export const FESTIVAL_SITE: SiteTemplate = {
  id: 'festival',
  name: 'Fieldsong Festival',
  label: 'Music festival',
  blurb:
    'A music festival with its line-up by day, ticket tiers, camping and access info, and ways to volunteer or trade.',
  category: 'Events',
  keywords: [
    'festival',
    'music festival',
    'line-up',
    'camping',
    'tickets',
    'gigs',
    'family festival',
  ],
  theme: templateTheme({
    type: themeType('unbounded', 'outfit', 800, 1.33, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#fff1e4',
      surface: '#fff8f1',
      text: '#2a1430',
      muted: '#5f4560',
      accent: '#c4360c',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#22102a',
      surface: '#2e1838',
      text: '#fff1e4',
      muted: '#dcc3d6',
      accent: '#ff8a4c',
      'accent-ink': '#22102a',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Sunset Field',
  description:
    'Fieldsong is a three-day music festival at Hollow Farm near Bruton, Somerset, from 6 to 8 August 2027: four stages, a kids’ field and camping by the river.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Fieldsong',
      buttons: [{ text: 'Buy Tickets', link: pageLink('tickets') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'Fieldsong',
      body: 'Three days of music in a Somerset valley, for 6,000 people and no more.',
      note: '© 2027 Fieldsong Festival Ltd · Licensed by Somerset Council · Over-18s need ID at the bar',
      items: [
        { title: 'When', text: 'Friday 6 to Sunday 8 August 2027\nGates from noon Friday' },
        { title: 'Where', text: 'Hollow Farm, near Bruton\nSomerset BA10 0NT' },
        { title: 'Ask', text: 'hello@fieldsongfestival.co.uk\n01632 960 744' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Fieldsong Festival, 6 to 8 August 2027, near Bruton in Somerset: sixty acts on four stages, a kids’ field, wild swimming and camping. Weekend tickets from £189.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: '6 to 8 August 2027 · Hollow Farm, Somerset',
            heading: 'Three days of songs in a field that hums.',
            body: 'Sixty acts on four stages, a river to swim in, a kids’ field with its own stage, and a cap of 6,000 so you can always find your friends.',
            buttons: [
              { text: 'Buy Tickets', link: pageLink('tickets') },
              { text: 'See the Line-up', link: pageLink('lineup') },
            ],
            image: {
              art: 'sun',
              alt: 'The crowd at the Hilltop stage silhouetted against a Somerset sunset',
            },
          },
        },
        {
          variant: 'logos.wall',
          content: {
            eyebrow: 'First names for 2027',
            heading: 'Headlining and playing',
            items: [
              { title: 'The Hollow Pines' },
              { title: 'Saoirse Vale' },
              { title: 'Kid Lantern' },
              { title: 'Amber Coast' },
              { title: 'Moth Choir' },
              { title: 'Delta Ruth' },
              { title: 'Brassica' },
              { title: 'Tilly & the Tides' },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Our ninth year',
            heading: 'Small on purpose',
            items: [
              { title: '3', text: 'Days and nights' },
              { title: '4', text: 'Stages' },
              { title: '60', text: 'Acts' },
              { title: '6,000', text: 'Tickets, and no more' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Not just music',
            heading: 'Something on at every hour',
            body: 'Every ticket includes all of it.',
            items: [
              {
                icon: 'music',
                title: 'Four stages',
                text: 'Hilltop for the big nights, the Barn for folk, the Orchard for new bands and the Hollow for late dancing.',
                image: { art: 'peaks', alt: 'The Hilltop stage lit orange above the valley' },
              },
              {
                icon: 'heart',
                title: 'The kids’ field',
                text: 'Puppets, circus skills and a stage of their own, ten till six.',
                image: { art: 'blob', alt: 'Children on stilts in the kids’ field' },
              },
              {
                icon: 'sparkles',
                title: 'River swimming',
                text: 'A lifeguarded stretch of the Brue every morning.',
                image: { art: 'waves', alt: 'Swimmers in the river Brue at nine in the morning' },
              },
              {
                icon: 'utensils',
                title: 'Thirty food traders',
                text: 'All independent, at least one vegan dish each, and nothing over £12.',
                image: { art: 'plate', alt: 'Wood-fired flatbreads at a food stall' },
              },
              {
                icon: 'book',
                title: 'The talks tent',
                text: 'Songwriters on songwriting, every afternoon.',
                image: { art: 'stack', alt: 'Hay bales stacked as seats in the talks tent' },
              },
              {
                icon: 'leaf',
                title: 'Quiet camping',
                text: 'A field in the orchard with no music after midnight, for families and light sleepers.',
                image: { art: 'leaf', alt: 'Tents under the apple trees in the quiet field' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Fieldsong 2026',
            heading: 'What people said after last year',
            items: [
              {
                text: 'Short queues, proper toilets, and our new favourite band at eleven in the morning in an orchard.',
                title: 'Naomi Clarke',
                meta: 'Came with three kids and a tent',
                image: { art: 'portrait' },
              },
              {
                text: 'You can walk from the front of the main stage to your tent in five minutes. That is the dream.',
                title: 'Jonah Price',
                meta: 'Sixth Fieldsong',
                image: { art: 'portrait' },
              },
              {
                text: 'A crowd that actually listens. We have played much bigger fields that felt much smaller.',
                title: 'Moth Choir',
                meta: 'Played the Barn',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Tier two weekend tickets are on sale now.',
            body: 'When they are gone, the price goes up £20. We do not sell more than 6,000.',
            buttons: [
              { text: 'Buy Tickets', link: pageLink('tickets') },
              { text: 'Read the Info', link: pageLink('info') },
            ],
          },
        },
      ],
    },
    {
      key: 'lineup',
      title: 'Line-up',
      route: '/line-up',
      description:
        'The Fieldsong 2027 line-up by day and stage: The Hollow Pines, Saoirse Vale, Kid Lantern and more, with set times released in July.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Line-up 2027',
            heading: 'Sixty acts. About forty you will love by Sunday.',
            body: 'More names every month until June. Full set times arrive in July, and in the free festival paper at the gate.',
            buttons: [
              { text: 'Buy Tickets', link: pageLink('tickets') },
              { text: 'Get Line-up News', link: hello },
            ],
            image: { art: 'stripes', alt: 'The line-up poster pasted on a barn wall' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'By day',
            heading: 'Who plays when',
            body: 'Headliners close the Hilltop stage each night. Times are a guide until July.',
            items: [
              {
                title: 'Friday 6 August',
                meta: 'Gates noon',
                text: 'Settle in, then the first big night.',
                points: [
                  'The Hollow Pines · Hilltop, 9:45pm',
                  'Delta Ruth · Hilltop, 8pm',
                  'Brassica · the Hollow, 11pm',
                  'Fen Lights · Orchard, 6pm',
                ],
              },
              {
                title: 'Saturday 7 August',
                meta: 'Music 11am to 1am',
                text: 'The longest day and the biggest crowd.',
                points: [
                  'Saoirse Vale · Hilltop, 9:30pm',
                  'Amber Coast · Hilltop, 7:45pm',
                  'Moth Choir · the Barn, 6pm',
                  'Kestrel Youth Band · kids’ stage, noon',
                ],
              },
              {
                title: 'Sunday 8 August',
                meta: 'Music 11am to 11pm',
                text: 'Gentler, then one last dance.',
                points: [
                  'Kid Lantern · Hilltop, 9pm',
                  'Tilly & the Tides · Hilltop, 7:30pm',
                  'The Quantock Singers · the Barn, 2pm',
                  'Sunday gospel brunch · Orchard, 11am',
                ],
              },
            ],
          },
        },
        {
          variant: 'work.grid',
          content: {
            eyebrow: 'Ones to watch',
            heading: 'Get there early for these',
            body: 'Our programmer’s picks from the Orchard stage, where most of our headliners first played.',
            items: [
              {
                title: 'Fen Lights',
                meta: 'Friday · Orchard',
                text: 'Norfolk shoegaze, very loud, very kind.',
                image: { art: 'waves' },
              },
              {
                title: 'Ama Boateng',
                meta: 'Saturday · Barn',
                text: 'Highlife guitar and songs about her nan’s kitchen.',
                image: { art: 'rings' },
              },
              {
                title: 'Little Gale',
                meta: 'Saturday · Orchard',
                text: 'Bristol sisters with three-part harmony.',
                image: { art: 'leaf' },
              },
              {
                title: 'Sundown Brass',
                meta: 'Sunday · the Hollow',
                text: 'A twelve-piece brass band that plays house music.',
                image: { art: 'sun' },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'The stages',
            heading: 'Four stages, five minutes apart',
            body: 'No clashes between headliners, ever.',
            items: [
              {
                icon: 'music',
                title: 'Hilltop',
                text: 'The main stage, facing west so the sun sets behind the crowd.',
              },
              {
                icon: 'home',
                title: 'The Barn',
                text: 'Folk, acoustic and the talks, under a 200-year-old roof.',
              },
              {
                icon: 'leaf',
                title: 'Orchard',
                text: 'New bands in the apple trees, all day from 11am.',
              },
              {
                icon: 'zap',
                title: 'The Hollow',
                text: 'Late-night dancing in a dip in the woods, until 1am.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Seen enough? Get your weekend ticket.',
            body: 'Children under twelve come free with an adult.',
            buttons: [{ text: 'Buy Tickets', link: pageLink('tickets') }],
          },
        },
      ],
    },
    {
      key: 'tickets',
      title: 'Tickets',
      route: '/tickets',
      description:
        'Fieldsong 2027 tickets: weekend camping from £189, Saturday day tickets, teen and under-12 prices, campervans, a payment plan and how resale works.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Tickets',
            heading: 'One price, camping included.',
            body: 'Weekend tickets are sold in tiers: when one sells out, the next is £20 more. Spread the cost over four payments at no extra charge.',
            buttons: [
              { text: 'Ask About Tickets', link: hello },
              { text: 'Read the Info', link: pageLink('info') },
            ],
            image: { art: 'stack', alt: 'Fabric wristbands in sunset colours' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Weekend tickets',
            heading: 'Friday noon to Monday 11am',
            body: 'Prices include the booking fee. Tier one sold out in November.',
            items: [
              {
                title: 'Teen (13 to 17)',
                meta: '£95',
                text: 'With an adult ticket holder.',
                points: [
                  'All stages and camping',
                  'Teen camp area with stewards',
                  'Photo ID at the gate',
                ],
                button: { text: 'Buy Teen', link: hello },
              },
              {
                title: 'Adult, tier two',
                meta: '£209',
                text: 'On sale now, about 900 left.',
                points: [
                  'All three days and nights',
                  'Camping in any general field',
                  'Free festival paper and map',
                ],
                button: { text: 'Buy Adult', link: hello },
              },
              {
                title: 'Saturday only',
                meta: '£95',
                text: 'Day ticket, no camping.',
                points: ['Gates 10am to 1am', 'All four stages', 'Park and ride from Castle Cary'],
                button: { text: 'Buy Saturday', link: hello },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Extras',
            heading: 'Add-ons and other tickets',
            body: 'Add them to your order, or later from your account until 1 July.',
            items: [
              {
                title: 'Under-12s',
                meta: 'Free',
                text: 'Still need a ticket, so we know how many are on site.',
                points: [],
              },
              {
                title: 'Campervan pass',
                meta: '£75',
                text: 'One vehicle up to 7.5m, in the quiet campervan field.',
                points: [],
              },
              {
                title: 'Car parking',
                meta: '£20',
                text: 'Per car for the weekend. Car sharers with three or more park free.',
                points: [],
              },
              {
                title: 'Early entry Thursday',
                meta: '£30',
                text: 'Arrive from 4pm Thursday and pick the best pitch.',
                points: [],
              },
              {
                title: 'Access carer',
                meta: 'Free',
                text: 'For anyone who needs one. See the Info page.',
                points: [],
              },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Ticket questions',
            heading: 'Buying, changing and selling on',
            items: [
              {
                title: 'Can I get a refund?',
                text: 'Not for a change of plans, but you can resell through our official resale page at face value until 31 July.',
              },
              {
                title: 'Can I change the name on my ticket?',
                text: 'Yes, free, up to two weeks before. Wristbands are posted in July to the ticket holder.',
              },
              {
                title: 'How does the payment plan work?',
                text: 'A quarter now and three monthly payments, finished by 1 June. Miss one and we will email before anything happens.',
              },
              {
                title: 'Is there a cancellation policy?',
                text: 'If we cancel, you get every penny back within fourteen days, automatically.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Need an access ticket?',
            body: 'Free carer tickets and accessible camping are on the Info page.',
            buttons: [{ text: 'Access Info', link: pageLink('info') }],
          },
        },
      ],
    },
    {
      key: 'info',
      title: 'Info',
      route: '/info',
      description:
        'Everything you need for Fieldsong: getting to Hollow Farm, camping, accessibility, what to bring and what to leave at home, and how to contact us.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Festival info',
            heading: 'Read this once, then forget about it till August.',
            body: 'How to get here, where to pitch, what to pack, and how we make the weekend work for everyone.',
            buttons: [
              { text: 'Open the Map', link: map },
              { text: 'Email Access', link: access },
            ],
            image: { art: 'peaks', alt: 'Tents spread across the valley below the Hilltop stage' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Getting here',
            heading: 'Leave the car if you can',
            body: 'The lanes round Bruton are narrow, and every shuttle seat is a car not queueing.',
            items: [
              {
                icon: 'compass',
                title: 'Train and shuttle',
                text: 'Castle Cary station is on the London Paddington line. Our shuttle runs every 20 minutes and costs £6 return.',
                image: { art: 'stripes', alt: 'The shuttle bus at Castle Cary station' },
              },
              {
                icon: 'car',
                title: 'Car',
                text: 'Follow the yellow FS signs from the A303 at Wincanton, not your satnav, which will send you down a farm track.',
                image: { art: 'peaks', alt: 'Yellow festival signs on a hedgerow' },
              },
              {
                icon: 'leaf',
                title: 'Bike',
                text: 'Ride in and get a free locked bike pen and a drink on us at the bike gate.',
                image: { art: 'leaf', alt: 'Bikes lined up at the bike gate' },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Camping',
            heading: 'Pitching up',
            items: [
              {
                title: 'Where can I camp?',
                text: 'Anywhere in the general fields. The family field is nearest the kids’ area, and the quiet field has no music after midnight.',
              },
              {
                title: 'Are there showers?',
                text: 'Hot showers in every field, free, open 7am to 1pm and 4pm to 8pm. Flushing toilets too, cleaned every three hours.',
              },
              {
                title: 'Can I bring a gazebo?',
                text: 'One small one per group, inside your pitch. No fires, but gas stoves are fine.',
              },
              {
                title: 'Can I bring my dog?',
                text: 'Only assistance dogs, please. It is loud and busy, and not much fun for a dog.',
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Accessibility',
            heading: 'Built in, not bolted on',
            body: 'Tell us what you need by email and our access team will plan it with you before you arrive.',
            items: [
              {
                icon: 'users',
                title: 'Free carer tickets',
                text: 'For anyone who needs one, no paperwork beyond a short form.',
              },
              {
                icon: 'home',
                title: 'Accessible camping',
                text: 'Level pitches next to the arena, with charging points and accessible showers.',
              },
              {
                icon: 'star',
                title: 'Viewing platforms',
                text: 'At Hilltop and the Barn, with seating and space for a friend.',
              },
              {
                icon: 'message',
                title: 'BSL on Hilltop',
                text: 'Interpreters for every headline set, and a quiet tent open all weekend.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Packing',
            heading: 'What to bring, and what not to',
            items: [
              {
                title: 'Bring',
                text: 'Wellies and suncream (usually both on the same day), a refillable bottle, a head torch, cash for a few smaller traders, and earplugs for the kids.',
              },
              {
                title: 'Do not bring',
                text: 'Glass, disposable barbecues, fireworks, drones, flags on poles taller than 2m, or single-use tents. We do check.',
              },
              {
                title: 'Can I bring my own drink?',
                text: 'To the campsites, yes, within reason and in cans or plastic. Not into the arena.',
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Ask us',
            heading: 'Who to contact',
            body: 'We answer within two working days, and a lot faster in August.',
            items: [
              { icon: 'mail', title: 'General', text: 'hello@fieldsongfestival.co.uk' },
              { icon: 'heart', title: 'Access team', text: 'access@fieldsongfestival.co.uk' },
              {
                icon: 'phone',
                title: 'Festival line',
                text: '01632 960 744, weekdays 10am to 4pm',
              },
            ],
            fields: [],
            buttons: [{ text: 'Email Us', link: hello }],
          },
        },
      ],
    },
    {
      key: 'involved',
      title: 'Get Involved',
      route: '/get-involved',
      description:
        'Volunteer at Fieldsong and come free for three shifts, or bring your food or craft stall to Hollow Farm. Roles, pitch fees and how to apply.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Get involved',
            heading: 'Three shifts, a free weekend and a crew T-shirt.',
            body: 'About 600 volunteers make Fieldsong happen. Give us three six-hour shifts and the rest of the weekend is yours, with crew camping and hot showers.',
            buttons: [
              { text: 'Apply to Volunteer', link: crew },
              {
                text: 'Trade With Us',
                link: { kind: 'email', email: 'traders@fieldsongfestival.co.uk' },
              },
            ],
            image: { art: 'portrait', alt: 'Volunteers in orange crew T-shirts at the main gate' },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Crew roles',
            heading: 'Pick what suits you',
            body: 'Over-18s, with a £50 deposit returned after your last shift.',
            items: [
              {
                icon: 'ticket',
                title: 'Gate and wristbands',
                text: 'The first smile everyone sees. Busy Friday, calm after.',
              },
              {
                icon: 'leaf',
                title: 'Green team',
                text: 'Recycling points and the Monday litter pick. Our best-loved crew.',
              },
              {
                icon: 'heart',
                title: 'Kids’ field',
                text: 'Helping the circus and craft tents. Needs a DBS check, which we arrange.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Traders',
            heading: 'Pitch fees for 2027',
            body: 'Independent traders only. Food traders must offer a vegan dish and price nothing above £12.',
            items: [
              {
                title: 'Hot food',
                meta: '£950',
                text: 'A 3m by 3m pitch, power and water, two trader passes.',
              },
              {
                title: 'Coffee and drinks',
                meta: '£650',
                text: 'No alcohol (the bars are ours). Power and water included.',
              },
              {
                title: 'Craft and makers',
                meta: '£320',
                text: 'In the market barn, with tables and two trader passes.',
              },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Apply',
            heading: 'Volunteer or trade at Fieldsong',
            body: 'Applications close on 31 May. We reply to everyone by mid-June.',
            items: [
              { icon: 'mail', title: 'Crew', text: 'crew@fieldsongfestival.co.uk' },
              { icon: 'mail', title: 'Traders', text: 'traders@fieldsongfestival.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'I would like to', meta: 'select', text: 'Volunteer, or trade' },
              {
                title: 'Tell us more',
                meta: 'textarea',
                text: 'Roles you like, or what you would sell',
              },
            ],
            buttons: [{ text: 'Send Application' }],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Would rather just come?',
            body: 'Fair enough. Weekend tickets are on sale now.',
            buttons: [{ text: 'Buy Tickets', link: pageLink('tickets') }],
          },
        },
      ],
    },
  ],
};
