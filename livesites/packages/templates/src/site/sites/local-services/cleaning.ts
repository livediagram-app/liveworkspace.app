// A domestic cleaning company (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@sprucehomecleaning.co.uk' };
const call = { kind: 'url' as const, url: 'tel:01632960377' };

export const CLEANING_SITE: SiteTemplate = {
  id: 'cleaning',
  name: 'Spruce Home Cleaning',
  label: 'Cleaning company',
  blurb:
    'A domestic cleaning company with its services, hourly and one-off prices, how it works and a quote form.',
  category: 'Local Services',
  keywords: [
    'cleaner',
    'cleaning',
    'domestic cleaning',
    'house cleaning',
    'end of tenancy',
    'deep clean',
    'oven cleaning',
    'airbnb',
  ],
  theme: templateTheme({
    type: themeType('outfit', 'dm-sans', 600, 1.28, { headingTracking: -0.025 }),
    palette: {
      background: '#ecf7f1',
      surface: '#ffffff',
      text: '#10291f',
      muted: '#466157',
      accent: '#17734b',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0c1c16',
      surface: '#132a21',
      text: '#e7f6ee',
      muted: '#9fc2b2',
      accent: '#63d29d',
      'accent-ink': '#062014',
    },
    shape: 'round',
    motion: 'calm',
  }),
  look: 'Fresh Mint',
  description:
    'Spruce Home Cleaning sends the same insured, DBS-checked cleaner to your home in Brighton and Hove every week or fortnight, from £18 an hour, with no contract.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Spruce',
      buttons: [{ text: 'Get a Quote', link: pageLink('quote') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Spruce Home Cleaning',
      body: 'The same friendly cleaner every visit, across Brighton, Hove and Shoreham.',
      note: '© 2026 Spruce Home Cleaning Ltd · Fully insured · Registered in England and Wales no. 11873042',
      items: [
        { title: 'Office', text: '31 Trafalgar Street\nBrighton BN1 4ED' },
        { title: 'Talk to Us', text: 'hello@sprucehomecleaning.co.uk\n01632 960 377' },
        { title: 'Office Hours', text: 'Monday to Friday\n8:30am to 5pm' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Regular and one-off house cleaning in Brighton and Hove by insured, DBS-checked cleaners. The same cleaner every visit, from £18 an hour, no contract.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'House cleaning in Brighton and Hove',
            heading: 'The same cleaner, every week, and a home that stays nice.',
            body: 'We match you with one cleaner who learns how you like things, brings eco-friendly products and comes on the same day each week or fortnight. From £18 an hour, and you can stop whenever you like.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stripes',
              alt: 'A bright, tidy living room in a Hove flat, cushions plumped and sunlight across a clean wooden floor',
            },
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Why people stay with us',
            heading: 'Small things, done every single time.',
            body: 'Most of our customers have been with us for over three years. These are the reasons they give.',
            items: [
              {
                icon: 'users',
                title: 'One cleaner, not a rota',
                image: {
                  art: 'portrait',
                  alt: 'Magda, one of our cleaners, in a green Spruce polo at a customer’s front door',
                },
                text: 'You meet your cleaner before the first clean. If they are ill or on holiday, we ask before sending anyone else.',
              },
              {
                icon: 'shield',
                title: 'Checked and insured',
                image: {
                  art: 'stack',
                  alt: 'A folder of DBS certificates and insurance papers on the office desk',
                },
                text: 'Every cleaner is employed by us, DBS-checked, trained for two weeks and covered by £2m public liability insurance.',
              },
              {
                icon: 'leaf',
                title: 'Kind products',
                image: {
                  art: 'leaf',
                  alt: 'Refillable glass bottles of plant-based cleaner on a kitchen worktop',
                },
                text: 'Plant-based, refillable products that are safe around children and pets. We bring everything, including the hoover.',
              },
              {
                icon: 'check',
                title: 'Missed a bit? We come back',
                image: { art: 'rings', alt: 'A freshly polished hob, its rings shining' },
                text: 'Tell us within 24 hours and we will put it right for free, usually the next day.',
              },
              {
                icon: 'calendar',
                title: 'No contract',
                image: {
                  art: 'grid',
                  alt: 'A kitchen calendar with Thursday cleans marked in green',
                },
                text: 'Pause for a holiday or stop altogether with a week’s notice. No fees, no awkward phone calls.',
              },
              {
                icon: 'heart',
                title: 'Fair pay',
                image: {
                  art: 'sun',
                  alt: 'Two Spruce cleaners laughing over a cup of tea at the office',
                },
                text: 'Our cleaners earn the Real Living Wage or above, with paid holidays and travel time. It is why they stay.',
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2019',
            heading: 'Spruce in numbers',
            body: 'Anna Rowe started Spruce in 2019 with one hoover and a borrowed Fiat Panda.',
            items: [
              { title: '640', text: 'Homes cleaned every fortnight' },
              { title: '38', text: 'Cleaners on our team' },
              { title: '4.9', text: 'Average rating from 380 reviews' },
              { title: '3 yrs', text: 'How long the average customer stays' },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting started',
            heading: 'Three steps to a clean home',
            body: 'Most people have their first clean within a week of asking for a quote.',
            items: [
              {
                title: 'Get a quote',
                text: 'Tell us about your home and how often. We reply with a price the same working day.',
              },
              {
                title: 'Meet your cleaner',
                text: 'A free fifteen-minute visit to walk round, swap keys and talk through what matters to you.',
              },
              {
                title: 'Relax',
                text: 'Your cleaner comes on the same day and time. Pay by direct debit after each clean.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'A customer since 2021',
            heading: 'Four years of Thursdays',
            items: [
              {
                text: 'Magda has cleaned for us every Thursday for four years. She knows which plants to water, that the cat hides under the bed, and she has never once missed a skirting board.',
                title: 'Rachel Okonjo',
                meta: 'Weekly clean, Hove',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Your price in two minutes.',
            body: 'Tell us how many bedrooms and how often, and we will reply the same working day.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'How It Works', link: pageLink('how') },
            ],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Regular weekly and fortnightly cleaning, deep cleans, end of tenancy cleans, oven cleaning and holiday let turnovers across Brighton, Hove and Shoreham.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Services',
            heading: 'Regular cleans, and the big jobs in between.',
            body: 'Most of our customers have a regular clean, and call us in for a deep clean in spring or when they move. We do both with the same care.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'blob',
              alt: 'A Spruce cleaner in a mint green tabard wiping down a kitchen worktop',
            },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Every regular clean',
            heading: 'What your cleaner does each visit',
            body: 'Your cleaner works through the same list every time, then spends any spare minutes on whatever you have asked for that week.',
            items: [
              {
                icon: 'home',
                title: 'Kitchen',
                text: 'Worktops, hob, sink, cupboard fronts, appliance outsides and the floor mopped.',
              },
              {
                icon: 'sparkles',
                title: 'Bathrooms',
                text: 'Toilet, basin, bath and shower descaled, mirrors polished, floor washed.',
              },
              {
                icon: 'layers',
                title: 'Living rooms and bedrooms',
                text: 'Dusting, surfaces, skirting boards, hoovering, and beds changed if you leave fresh sheets out.',
              },
              {
                icon: 'check',
                title: 'Your list',
                text: 'Ironing, inside the fridge, a window or two: leave a note and we will fit it in.',
              },
            ],
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'One-off cleans',
            heading: 'When it needs more than a regular clean',
            body: 'Done by a team of two or three, with all the equipment, so a whole house takes a day, not a week.',
            items: [
              {
                title: 'End of tenancy',
                meta: 'From £220',
                text: 'Cleaned to the standard letting agents check against, inside every cupboard, oven and window. If your agent raises anything within 72 hours, we come back free.',
                image: {
                  art: 'arches',
                  alt: 'An empty, freshly cleaned flat ready for the new tenants',
                },
              },
              {
                title: 'Spring deep clean',
                meta: 'From £180',
                text: 'Behind the sofa and on top of the wardrobes: the whole home, top to bottom, including inside the oven and the fridge.',
                image: {
                  art: 'leaf',
                  alt: 'Sunlight through a just-cleaned sash window onto a windowsill of plants',
                },
              },
              {
                title: 'Oven cleaning',
                meta: 'From £65',
                text: 'Racks soaked in a dip tank, glass taken apart and the inside back to the metal. Ready to use the same evening.',
                image: { art: 'grid', alt: 'Oven racks gleaming after a soak' },
              },
              {
                title: 'Holiday let turnovers',
                meta: 'From £45',
                text: 'Between guests on change-over day, with linen, restocking and photos sent to you before the next guests arrive.',
                image: {
                  art: 'waves',
                  alt: 'A made bed with folded towels in a seafront holiday flat',
                },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow:
              'We clean in Brighton, Hove, Portslade, Shoreham-by-Sea, Rottingdean and Saltdean',
            items: [
              { title: 'Kemptown' },
              { title: 'Hanover' },
              { title: 'Preston Park' },
              { title: 'Hove' },
              { title: 'Portslade' },
              { title: 'Shoreham' },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'What people ask about our services',
            items: [
              {
                title: 'Do I need to be home?',
                text: 'No. Most customers give us a key, which is coded, never labelled with your address, and kept locked in our office.',
              },
              {
                title: 'Do you clean windows?',
                text: 'Insides, yes, as part of a deep clean. For outsides we recommend a local window cleaner with the right ladders.',
              },
              {
                title: 'Can you clean with pets at home?',
                text: 'Of course. Tell us about them and we will make sure doors are closed and products are pet-safe.',
              },
              {
                title: 'Do you do offices?',
                text: 'Small ones, under ten desks, in the evenings. Anything bigger is a job for a commercial cleaner.',
              },
              {
                title: 'Can I ask for the same cleaner for a deep clean?',
                text: 'Yes, if they are free. They will lead the team, because they already know your home.',
              },
              {
                title: 'What if something gets broken?',
                text: 'Tell us. We will own up straight away if we notice, and our insurance covers the repair or replacement.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Not sure which clean you need?',
            body: 'Tell us about your home and we will suggest the right one, honestly, even if it is the cheaper one.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Call 01632 960 377', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Spruce Home Cleaning prices: regular cleans from £18 an hour, end of tenancy cleans by number of bedrooms, deep cleans and oven cleans. No contract, no hidden fees.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Prices',
            heading: 'Simple prices, and nothing added on the day.',
            body: 'Regular cleans are charged by the hour, with a minimum of two hours. One-off cleans have a fixed price by the size of your home. Everything includes products and equipment.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'How It Works', link: pageLink('how') },
            ],
            image: {
              art: 'stack',
              alt: 'A neat caddy of refillable eco cleaning bottles and cloths',
            },
          },
        },
        {
          variant: 'pricing.highlight',
          content: {
            eyebrow: 'Regular cleaning',
            heading: 'The more often we come, the less it costs',
            body: 'Your cleaner keeps the same day and time every visit. A two-bedroom flat usually takes two and a half hours.',
            note: 'Minimum two hours per visit. Paid by direct debit the day after each clean.',
            items: [
              {
                title: 'Monthly',
                meta: '£21 an hour',
                text: 'A good clean once a month, for tidy homes.',
                points: ['Same cleaner each time', 'Products and hoover included'],
                button: { text: 'Get a Quote', link: pageLink('quote') },
              },
              {
                title: 'Fortnightly',
                meta: '£19 an hour',
                text: 'Our most popular, and the one we recommend for most homes.',
                points: [
                  'Same cleaner, same day',
                  'Products and hoover included',
                  'A free re-clean if anything is missed',
                  'Pause for holidays any time',
                ],
                button: { text: 'Get a Quote', link: pageLink('quote') },
              },
              {
                title: 'Weekly',
                meta: '£18 an hour',
                text: 'For busy families and homes with pets.',
                points: ['Same cleaner, same day', 'Linen changed every visit'],
                button: { text: 'Get a Quote', link: pageLink('quote') },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'One-off cleans',
            heading: 'Fixed prices for the big jobs',
            body: 'For an unfurnished home of ordinary size. If there is a lot more to do than usual, we will tell you before we start.',
            note: 'Add a carpet clean for £35 a room, or an oven clean for £50 when booked with any one-off clean.',
            items: [
              {
                title: 'End of tenancy, studio or one bedroom',
                meta: '£220',
                text: 'Two cleaners, about five hours.',
                points: [
                  'Oven and fridge included',
                  'Inside every cupboard',
                  '72-hour re-clean guarantee',
                ],
              },
              {
                title: 'End of tenancy, two or three bedrooms',
                meta: '£320',
                text: 'Three cleaners, about six hours.',
                points: [
                  'Oven and fridge included',
                  'Inside windows',
                  '72-hour re-clean guarantee',
                ],
              },
              {
                title: 'Deep clean, any size home',
                meta: 'from £180',
                text: 'Priced after a free visit or a video call.',
                points: [
                  'Top to bottom',
                  'Inside the oven and fridge',
                  'Furniture moved and cleaned behind',
                ],
              },
              {
                title: 'Oven clean',
                meta: '£65',
                text: 'Single oven with racks and hob, about two hours.',
                points: ['Double oven £85', 'Range cooker £110'],
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'Our promise',
            heading: 'If it is not right, we come back.',
            body: 'We would rather fix something than argue about it. If anything we have cleaned is not up to standard, tell us within 24 hours (72 for end of tenancy) and we will come back and do it again, free, usually the next day.\n\nAnd if you ever decide we are not for you, a week’s notice is all it takes. No cancellation fee, no questions you do not want to answer.\n\nAnna Rowe, founder',
            buttons: [{ text: 'Get a Quote', link: pageLink('quote') }],
            image: { art: 'portrait', alt: 'Anna Rowe, who founded Spruce in 2019' },
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Moving out soon?',
            body: 'End of tenancy slots go fast at the end of each month. Book early.',
            buttons: [{ text: 'Book an End of Tenancy Clean', link: pageLink('quote') }],
          },
        },
      ],
    },
    {
      key: 'how',
      title: 'How It Works',
      route: '/how-it-works',
      description:
        'How Spruce Home Cleaning works: a quote the same day, a free visit to meet your cleaner, keys kept safe, and simple payment by direct debit after each clean.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'How it works',
            heading: 'From quote to clean home in about a week.',
            body: 'No sign-up form, no app to download. A short chat, a cleaner you have met, and the same slot every week or fortnight.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'rings',
              alt: 'A cleaner and a customer chatting at a kitchen table on a first visit',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Step by step',
            heading: 'What happens when',
            body: 'You will speak to the same person in our office the whole way through.',
            items: [
              {
                title: 'Your quote',
                text: 'Send the form or ring us. We reply the same working day with a price and the days we have free.',
              },
              {
                title: 'A free first visit',
                text: 'Your cleaner and someone from the office come round for fifteen minutes to meet you and see the home.',
              },
              {
                title: 'Keys or a code',
                text: 'Hand over a key, which we code and lock away, or tell us the code for your key safe.',
              },
              {
                title: 'Your first clean',
                text: 'A little longer than usual, so your cleaner can learn the house. We ring you afterwards to check.',
              },
              {
                title: 'Every visit after',
                text: 'Same cleaner, same day. Direct debit the next morning, and a text if anything needs your attention.',
              },
            ],
          },
        },
        {
          variant: 'team.grid',
          content: {
            eyebrow: 'Your cleaners',
            heading: 'Some of the team you might meet',
            body: 'All employed by us, never agency staff, and all paid the Real Living Wage or more.',
            items: [
              { title: 'Magda Nowak', meta: 'With Spruce since 2019', image: { art: 'portrait' } },
              { title: 'Kofi Asante', meta: 'Deep clean team lead', image: { art: 'portrait' } },
              { title: 'Lucy Fairweather', meta: 'Hove and Portslade', image: { art: 'portrait' } },
              { title: 'Rosa Medina', meta: 'Kemptown and Hanover', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Good to know',
            heading: 'Questions about getting started',
            items: [
              {
                title: 'How do you keep my key safe?',
                text: 'Keys are tagged with a code, never your address, and kept in a locked key cabinet in our office. Only your cleaner and the office manager can sign one out.',
              },
              {
                title: 'Do I need to provide anything?',
                text: 'Nothing at all. If you have products you would rather we used, leave them out and we will happily use them.',
              },
              {
                title: 'What if I do not get on with my cleaner?',
                text: 'Tell us and we will find someone else, with no awkwardness. It happens rarely, but it happens.',
              },
              {
                title: 'Can I change my day?',
                text: 'Yes, with a week’s notice. We will find the closest slot your cleaner has free.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Ready when you are',
            body: 'Tell us about your home and we will reply today with a price and a cleaner who lives nearby.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('quote') },
              { text: 'Email the Office', link: email },
            ],
            image: { art: 'sun', alt: 'Morning light in a freshly cleaned kitchen' },
          },
        },
      ],
    },
    {
      key: 'quote',
      title: 'Get a Quote',
      route: '/quote',
      description:
        'Get a quote for house cleaning in Brighton, Hove or Shoreham. Tell us the size of your home and how often, and we reply with a price the same working day.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Get a quote',
            heading: 'Tell us about your home.',
            body: 'Two minutes of questions, and a price back from us the same working day. No obligation, and we will never pass your details on.',
            buttons: [
              { text: 'Call 01632 960 377', link: call },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'blob',
              alt: 'A tidy hallway with a coat rack and a bowl of keys by the door',
            },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Your quote',
            heading: 'A price by the end of the day',
            body: 'Send it before 3pm on a weekday and we will reply the same day.',
            note: 'We use these details only to send your quote.',
            items: [
              { icon: 'phone', title: 'Phone', text: '01632 960 377' },
              { icon: 'mail', title: 'Email', text: 'hello@sprucehomecleaning.co.uk' },
              { icon: 'clock', title: 'Office', text: 'Monday to Friday, 8:30am to 5pm' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Sam Patel' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Phone', meta: 'text', text: '07700 900 451' },
              { title: 'Postcode', meta: 'text', text: 'BN3 1AB' },
              { title: 'Bedrooms and bathrooms', meta: 'text', text: 'Two bedrooms, one bathroom' },
              { title: 'How often', meta: 'text', text: 'Weekly, fortnightly, monthly or one-off' },
              {
                title: 'Anything else we should know?',
                meta: 'textarea',
                text: 'Pets, parking, the jobs that matter most to you',
              },
            ],
            buttons: [{ text: 'Send for a Quote' }],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'From a customer',
            heading: 'Worth the two minutes',
            items: [
              {
                text: 'I asked for a quote on a Monday morning, met Kofi on Wednesday and came home to a spotless flat on Friday. I wish I had done it years ago.',
                title: 'Daniel Fry',
                meta: 'Weekly clean, Preston Park',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'About quotes',
            heading: 'Before you send',
            items: [
              {
                title: 'Is the quote the final price?',
                text: 'For regular cleans, yes: the hourly rate is fixed and we agree the hours with you at the first visit. For one-off cleans it is fixed unless the home is very different from what you told us.',
              },
              {
                title: 'How soon can you start?',
                text: 'Usually within a week for regular cleans. End of tenancy cleans need a week’s notice at the end of the month.',
              },
              {
                title: 'Do you cover my area?',
                text: 'Anywhere in Brighton and Hove, plus Portslade, Shoreham-by-Sea, Rottingdean and Saltdean. Ask if you are just outside.',
              },
            ],
          },
        },
      ],
    },
  ],
};
