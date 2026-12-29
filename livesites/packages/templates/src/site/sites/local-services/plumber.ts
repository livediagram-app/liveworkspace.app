// A family plumbing and heating firm (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960214' };
const email = { kind: 'email' as const, email: 'office@kettleandsons.co.uk' };

export const PLUMBER_SITE: SiteTemplate = {
  id: 'plumber',
  name: 'Kettle & Sons',
  label: 'Plumber or heating engineer',
  blurb:
    'A plumbing and heating firm with its services, fixed prices, reviews, areas covered and a form to book a visit.',
  category: 'Local Services',
  keywords: [
    'plumber',
    'heating engineer',
    'boiler',
    'gas safe',
    'emergency plumber',
    'trades',
    'bathroom fitter',
    'tradesperson',
  ],
  theme: templateTheme({
    type: themeType('archivo', 'inter', 800, 1.333, { headingTracking: -0.03 }),
    palette: {
      background: '#f3f6fb',
      surface: '#ffffff',
      text: '#0b1a30',
      muted: '#45536a',
      accent: '#0b5bd3',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#09131f',
      surface: '#101e31',
      text: '#eef3fa',
      muted: '#a6b4c8',
      accent: '#5c9bff',
      'accent-ink': '#04101f',
    },
    shape: 'soft',
    motion: 'snappy',
  }),
  look: 'Van Blue',
  description:
    'Kettle & Sons are Gas Safe registered plumbing and heating engineers in Leeds: boiler repairs, servicing, new boilers, bathrooms and same-day emergency call-outs.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Kettle & Sons',
      buttons: [{ text: 'Call 01632 960 214', link: call }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'Kettle & Sons',
      body: 'Family plumbing and heating engineers, working across Leeds since 1988.',
      note: '© 2026 Kettle & Sons Plumbing and Heating Ltd · Gas Safe registered 571204 · Company no. 04419862',
      items: [
        { title: 'Yard', text: 'Unit 4, Kirkstall Road Works\nLeeds LS4 2AW' },
        { title: 'Office', text: 'Monday to Friday 8am to 5:30pm\nSaturday 9am to 12pm' },
        { title: 'Emergencies', text: '01632 960 214\n7am to 10pm, every day' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Gas Safe registered plumbers and heating engineers in Leeds. Boiler repairs, servicing and new boilers at fixed prices, with emergency call-outs from 7am to 10pm.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Plumbing and heating, Leeds, since 1988',
            heading: 'Hot water back on, usually the same day.',
            body: 'We are a father-and-sons firm of Gas Safe engineers. We fix boilers, fit new ones, sort leaks and build bathrooms, and we give you a fixed price before we pick up a spanner.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'waves',
              alt: 'Engineer Callum Kettle in a navy work jacket, fitting a new combi boiler in a kitchen cupboard',
            },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Registered, insured and checked',
            heading: 'The paperwork, done properly',
            items: [
              { title: 'Gas Safe registered 571204' },
              { title: 'WaterSafe approved plumbers' },
              { title: 'Worcester Bosch Accredited Installer' },
              { title: 'Vaillant Advance installer' },
              { title: 'Which? Trusted Trader' },
              { title: '£5m public liability cover' },
            ],
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'What we do',
            heading: 'Most of what goes wrong with water and heat.',
            body: 'Gas, water and heating in homes and small shops, from a dripping tap to a whole new system.',
            items: [
              {
                icon: 'zap',
                title: 'Boiler breakdowns',
                text: 'Most repairs finished on the first visit. Our vans carry the parts that fail most on Worcester, Vaillant, Ideal and Baxi.',
              },
              {
                icon: 'home',
                title: 'New boilers',
                text: 'Fitted in a day, registered with the maker, with up to twelve years’ warranty.',
              },
              {
                icon: 'wrench',
                title: 'Servicing',
                text: 'A proper annual service and a gas safety record, from £89.',
              },
              {
                icon: 'shield',
                title: 'Landlord certificates',
                text: 'CP12 gas safety checks, booked around your tenants.',
              },
              {
                icon: 'layers',
                title: 'Bathrooms',
                text: 'Designed, plumbed, tiled and finished by our own team, never subcontracted.',
              },
            ],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Kettle & Sons in numbers',
            heading: 'Three generations, one phone number',
            body: 'The number on the van has been the same since Grandad Ron painted it on in 1988.',
            items: [
              { title: '38', text: 'Years in Leeds' },
              { title: '2 hrs', text: 'Usual emergency response' },
              { title: '4.9', text: 'Average from 612 reviews' },
              { title: '12 yrs', text: 'Longest boiler warranty we offer' },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Reviews',
            heading: 'What Leeds says about us',
            items: [
              {
                text: 'Boiler died on Christmas Eve with two toddlers in the house. Callum was here within the hour, had it going in forty minutes and charged exactly what he said on the phone.',
                title: 'Hannah Pritchard',
                meta: 'Boiler repair, Horsforth',
                image: { art: 'portrait' },
              },
              {
                text: 'Three quotes for a new boiler and theirs was the only one that explained what we actually needed. Fitted in a day, the house left cleaner than they found it.',
                title: 'Graham Oduya',
                meta: 'New boiler, Roundhay',
                image: { art: 'portrait' },
              },
              {
                text: 'I manage eleven flats and they do every gas certificate. They text the tenants themselves and send me the paperwork the same evening.',
                title: 'Priya Lal',
                meta: 'Landlord, Hyde Park',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            eyebrow: 'No heating, no hot water, water where it should not be?',
            heading: 'Ring us first. We answer from 7am to 10pm.',
            body: 'Turn off the water at the stopcock (usually under the kitchen sink) and call. We will talk you through what to do while we are on our way.',
            buttons: [
              { text: 'Call 01632 960 214', link: call },
              { text: 'Book a Visit', link: pageLink('book') },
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
        'Boiler repairs and servicing, new boiler installations, landlord gas safety certificates, leaks, radiators and full bathrooms across Leeds and nearby towns.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Services',
            heading: 'Gas, water and heating, done by people who sign their work.',
            body: 'Every job is done by one of our own six engineers. We do not subcontract, and the person who quotes is the person who turns up.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('book') },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stack',
              alt: 'Shelves of copper fittings, valves and boiler parts in the back of a Kettle & Sons van',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Heating',
            heading: 'Boilers are most of what we do',
            body: 'We are accredited by Worcester Bosch and Vaillant, which means longer warranties for you and training every year for us.',
            items: [
              {
                icon: 'zap',
                title: 'Breakdowns and repairs',
                text: 'No heat, no hot water, a pressure that keeps dropping or a boiler showing a fault code. We diagnose it, tell you the price of the fix, and only start when you say so.',
                image: {
                  art: 'grid',
                  alt: 'An engineer reading a fault code on a boiler’s display panel',
                },
              },
              {
                icon: 'home',
                title: 'New boilers and systems',
                text: 'A free survey, then a fixed written quote. Most combi swaps take one day; a conversion from a tank in the loft takes two. We flush the system, fit a magnetic filter and register the warranty.',
                image: {
                  art: 'arches',
                  alt: 'A newly fitted white combi boiler with neat copper pipework beneath it',
                },
              },
              {
                icon: 'wrench',
                title: 'Servicing and gas safety',
                text: 'An annual service keeps your warranty valid and catches small faults before winter. Landlords get a CP12 certificate the same day, emailed to you and your agent.',
                image: {
                  art: 'rings',
                  alt: 'A flue gas analyser reading on the side of a boiler during a service',
                },
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Emergencies',
            heading: 'A leak at 9pm on a Sunday is still a job for us.',
            body: 'We keep an engineer on call from 7am to 10pm every day of the year, Christmas included. For burst pipes, leaks through ceilings, no heating where someone is vulnerable, or a smell of gas once the gas emergency line has made it safe.\n\nIf you smell gas, leave the house and call the National Gas Emergency Service on 0800 111 999 first. They are free and they come straight away.',
            buttons: [{ text: 'Call 01632 960 214', link: call }],
            image: {
              art: 'waves',
              alt: 'A burst copper pipe under a kitchen sink, wrapped while it waits for a repair',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Plumbing',
            heading: 'And the smaller jobs nobody else wants',
            body: 'Charged by the half hour after the first, so a quick job costs a quick price.',
            items: [
              {
                icon: 'wrench',
                title: 'Leaks and drips',
                text: 'Taps, valves, toilets that run all night and joints that weep.',
              },
              {
                icon: 'layers',
                title: 'Radiators',
                text: 'Moved, replaced, balanced or bled, and power flushing for sludgy systems.',
              },
              {
                icon: 'shield',
                title: 'Unvented cylinders',
                text: 'G3 qualified for pressurised hot water cylinders, fitted and serviced.',
              },
              {
                icon: 'home',
                title: 'Bathrooms',
                text: 'Full refits from £6,800, or just a new shower, basin or toilet.',
              },
              {
                icon: 'check',
                title: 'Stopcocks',
                text: 'Seized or hidden stopcocks replaced, so you can turn the water off in a hurry.',
              },
              {
                icon: 'leaf',
                title: 'Smart controls',
                text: 'Hive, Nest and Worcester controls, fitted and set up so they save you money.',
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Areas we cover',
            heading: 'Leeds and twelve miles around it',
            items: [
              { title: 'Headingley and Kirkstall' },
              { title: 'Horsforth and Rawdon' },
              { title: 'Roundhay and Oakwood' },
              { title: 'Chapel Allerton' },
              { title: 'Armley and Bramley' },
              { title: 'Pudsey and Farsley' },
              { title: 'Morley and Rothwell' },
              { title: 'Otley and Guiseley' },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not sure if we cover you?',
            body: 'Send us your postcode and we will tell you straight away.',
            buttons: [{ text: 'Book a Visit', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Kettle & Sons prices: call-out and hourly rates, boiler servicing, landlord gas safety certificates and fixed prices for new boilers, all including VAT.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Prices',
            heading: 'The price on the phone is the price on the invoice.',
            body: 'All prices include VAT and parts unless we say otherwise. If a job turns out bigger than we thought, we stop and agree the new price with you before we carry on.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('book') },
              { text: 'Call for a Price', link: call },
            ],
            image: {
              art: 'grid',
              alt: 'A written fixed-price quote on a clipboard beside a boiler',
            },
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Everyday rates',
            heading: 'Repairs, servicing and certificates',
            body: 'No call-out charge on weekdays. Parts are charged at the price on our list, shown to you before they go in.',
            note: 'Evenings after 6pm, weekends and bank holidays add £45 to the first hour. Our labour is guaranteed for twelve months.',
            items: [
              {
                title: 'First hour, weekdays',
                meta: '£78',
                text: 'Any plumbing or heating repair, then £36 for each half hour after.',
              },
              {
                title: 'Emergency call-out',
                meta: '£125',
                text: 'Evenings, weekends and bank holidays, including the first hour.',
              },
              {
                title: 'Boiler service',
                meta: '£89',
                text: 'Full service, flue gas analysis and a written report. £79 on our Care Plan.',
              },
              {
                title: 'Landlord gas safety certificate (CP12)',
                meta: '£75',
                text: 'Boiler and up to two gas appliances. £15 for each extra appliance.',
              },
              {
                title: 'Service and CP12 together',
                meta: '£129',
                text: 'Both on one visit, the certificate emailed the same day.',
              },
              {
                title: 'Power flush',
                meta: 'from £420',
                text: 'Up to ten radiators, with a magnetic filter and inhibitor.',
              },
            ],
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'New boilers',
            heading: 'Fixed prices, fitted in a day',
            body: 'Every price includes the boiler, a magnetic filter, a system flush, removal of the old one, building control notice and the maker’s warranty registered for you.',
            note: 'Prices for a like-for-like swap in an ordinary house. Moving the boiler or converting from a tank system is quoted after a free survey.',
            items: [
              {
                title: 'Ideal Logic+ combi',
                meta: '£2,395',
                text: 'Seven years’ warranty.',
                points: ['Up to two bathrooms', 'Wireless thermostat', 'Fitted in a day'],
                button: { text: 'Book a Survey', link: pageLink('book') },
              },
              {
                title: 'Worcester Bosch 4000 combi',
                meta: '£2,780',
                text: 'Ten years’ warranty, our most fitted.',
                points: [
                  'Up to two bathrooms',
                  'Worcester smart thermostat',
                  'Fitted in a day',
                  'Free first service',
                ],
                button: { text: 'Book a Survey', link: pageLink('book') },
              },
              {
                title: 'Vaillant ecoTEC exclusive',
                meta: '£3,450',
                text: 'Twelve years’ warranty.',
                points: [
                  'Big homes and strong showers',
                  'Vaillant sensoCOMFORT controls',
                  'Free first two services',
                ],
                button: { text: 'Book a Survey', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Paying',
            heading: 'Money questions',
            body: 'Ask us anything about a price. We would much rather explain it than surprise you.',
            buttons: [{ text: 'Email the Office', link: email }],
            items: [
              {
                title: 'Do you charge for a quote?',
                text: 'Never for a new boiler or bathroom. For a fault we charge the first hour, because finding it is most of the work.',
              },
              {
                title: 'When do I pay?',
                text: 'Repairs on the day, by card or bank transfer. New boilers: 20% to book, the rest when it is running.',
              },
              {
                title: 'Can I spread the cost of a boiler?',
                text: 'Yes, over one to five years through our finance partner, subject to status. Twelve months is interest free.',
              },
              {
                title: 'Do you do pensioner rates?',
                text: 'Over-75s get 10% off labour, every job, every time. Just mention it when you book.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Want a fixed price for your job?',
            body: 'Tell us what is wrong and we will send a price, usually the same day.',
            buttons: [{ text: 'Book a Visit', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'reviews',
      title: 'Reviews',
      route: '/reviews',
      description:
        'Reviews of Kettle & Sons from customers across Leeds: boiler repairs, new boilers, bathrooms and emergency call-outs, rated 4.9 from 612 reviews.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Reviews',
            heading: '4.9 out of 5, from 612 households.',
            body: 'We ask every customer for a review the day after the job, good or bad. These are some of the most recent, unedited apart from surnames.',
            buttons: [
              { text: 'Book a Visit', link: pageLink('book') },
              { text: 'Our Services', link: pageLink('services') },
            ],
            image: {
              art: 'sun',
              alt: 'A Kettle & Sons van parked outside a red-brick terrace in Headingley',
            },
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'Boilers',
            heading: 'Heating',
            items: [
              {
                text: 'Diagnosed a fault two other firms had missed, a sticking diverter valve. Fixed in an hour for less than the last call-out cost us.',
                title: 'Martin Shaw',
                meta: 'Repair, Pudsey',
                image: { art: 'portrait' },
              },
              {
                text: 'They talked us out of the biggest boiler and into the right one. Our gas bill is down about a fifth.',
                title: 'Aisha Rahman',
                meta: 'New boiler, Chapel Allerton',
                image: { art: 'portrait' },
              },
              {
                text: 'Service booked by text, engineer on time, dust sheets down, done in forty minutes. That is all I ask.',
                title: 'Joan Whitaker',
                meta: 'Annual service, Otley',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'The last twelve months',
            heading: 'How we did in 2026',
            items: [
              { title: '1,904', text: 'Jobs completed' },
              { title: '96%', text: 'Boiler repairs fixed on the first visit' },
              { title: '1 hr 48', text: 'Average wait for an emergency' },
              { title: '3', text: 'Complaints, all put right' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Plumbing and bathrooms',
            heading: 'Everything else',
            items: [
              {
                text: 'Water coming through the kitchen ceiling at half nine at night. Dean was here by ten and stayed until it was dry and safe.',
                title: 'Tom and Ellie Ward',
                meta: 'Emergency, Armley',
                image: { art: 'portrait' },
              },
              {
                text: 'Our bathroom was finished on the day they said, by the same three people who started it. The tiling is beautiful.',
                title: 'Sunita Mehra',
                meta: 'Bathroom, Roundhay',
                image: { art: 'portrait' },
              },
              {
                text: 'They moved two radiators and fitted a new towel rail without lifting a single floorboard they did not need to.',
                title: 'Patrick Doyle',
                meta: 'Radiators, Horsforth',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Had a job done by us?',
            body: 'We read every review and reply to every one. Tell us how we did, especially if we could have done better.',
            buttons: [
              { text: 'Leave a Review', link: email },
              { text: 'Book a Visit', link: pageLink('book') },
            ],
            image: {
              art: 'portrait',
              alt: 'Ron Kettle, who started the firm in 1988, outside the yard on Kirkstall Road',
            },
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book a Visit',
      route: '/book',
      description:
        'Book a Kettle & Sons engineer in Leeds for a repair, a boiler service, a gas safety certificate or a free survey for a new boiler or bathroom.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Book a visit',
            heading: 'Tell us what is wrong and when you are in.',
            body: 'We reply to every request within two working hours with a time slot and a price. For anything that cannot wait, ring us instead.',
            buttons: [
              { text: 'Call 01632 960 214', link: call },
              { text: 'See Our Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'rings',
              alt: 'An engineer’s diary on the dashboard of the van, the day’s jobs written in',
            },
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Request a visit',
            heading: 'Book an engineer',
            body: 'Morning slots are 8am to 12pm, afternoons 12pm to 5pm. We text you when the engineer is thirty minutes away.',
            note: 'We use your details only to arrange this job. We never pass them on.',
            items: [
              { icon: 'phone', title: 'Phone', text: '01632 960 214' },
              { icon: 'mail', title: 'Email', text: 'office@kettleandsons.co.uk' },
              {
                icon: 'clock',
                title: 'Office hours',
                text: 'Monday to Friday 8am to 5:30pm, Saturday 9am to 12pm. Emergencies 7am to 10pm daily.',
              },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jo Bradley' },
              { title: 'Phone', meta: 'text', text: '07700 900 123' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Postcode', meta: 'text', text: 'LS6 3AB' },
              {
                title: 'What needs doing?',
                meta: 'textarea',
                text: 'Boiler make and model if you know it, any fault code, and what it is doing',
              },
              { title: 'Best days and times', meta: 'text', text: 'Tuesday or Wednesday morning' },
            ],
            buttons: [{ text: 'Request a Visit' }],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'Before we come',
            heading: 'What to expect on the day',
            items: [
              {
                title: 'How long will I wait for a visit?',
                text: 'Repairs are usually the next working day, emergencies within two hours, services within a week. In January it can be longer, and we will tell you honestly when you book.',
              },
              {
                title: 'Do I need to be in?',
                text: 'Someone over eighteen needs to be home. Landlords can leave a key with a neighbour or in a key safe and we will text you when we are done.',
              },
              {
                title: 'What should I do before you arrive?',
                text: 'Clear the space around the boiler or the leak and, if you can, note the boiler’s make and model from the label on the front.',
              },
              {
                title: 'Will you show ID?',
                text: 'Always. Every engineer carries a Gas Safe card with their photo and number, which you can check on the Gas Safe Register.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Water leaking right now?',
            body: 'Turn the stopcock off and ring us. Do not wait for an email back.',
            buttons: [{ text: 'Call 01632 960 214', link: call }],
          },
        },
      ],
    },
  ],
};
