// A digital agency in Manchester (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@fieldwork.co.uk' };
const newBusiness = { kind: 'email' as const, email: 'newbusiness@fieldwork.co.uk' };

export const AGENCY_SITE: SiteTemplate = {
  id: 'agency',
  name: 'Fieldwork',
  label: 'Digital agency',
  blurb:
    'A digital agency with case studies, services and prices, the studio and its people, and a brief form.',
  category: 'Business',
  keywords: ['agency', 'digital agency', 'web design', 'branding', 'studio', 'case studies', 'ux'],
  theme: templateTheme({
    type: themeType('bricolage-grotesque', 'dm-sans', 800, 1.3, {
      headingTracking: -0.035,
      baseSize: 18,
    }),
    palette: {
      background: '#f6f5f0',
      surface: '#ffffff',
      text: '#141414',
      muted: '#55534d',
      accent: '#f24e1a',
      'accent-ink': '#111111',
    },
    dark: {
      background: '#131313',
      surface: '#1f1f1f',
      text: '#f6f5f0',
      muted: '#b6b3aa',
      accent: '#ff6a3d',
      'accent-ink': '#131313',
    },
    shape: 'round',
    motion: 'snappy',
  }),
  look: 'Studio Orange',
  description:
    'Fieldwork is a digital agency in Ancoats, Manchester: brand, websites and digital products for ambitious organisations across the North and beyond.',
  header: {
    variant: 'header.pill',
    content: {
      brand: 'Fieldwork',
      buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.big',
    content: {
      brand: 'Fieldwork',
      body: 'Brand, websites and digital products, made in a mill in Ancoats.',
      note: '© 2026 Fieldwork Studio Ltd · Company no. 11873042 · A Living Wage employer',
      items: [
        { title: 'Studio', text: 'Unit 4, Cotton Works\n18 Jersey Street\nManchester M4 6JB' },
        { title: 'New Projects', text: 'newbusiness@fieldwork.co.uk\n01632 960 584' },
        { title: 'Everything Else', text: 'hello@fieldwork.co.uk\nInstagram · LinkedIn' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Fieldwork is a 22-person digital agency in Ancoats, Manchester. We design brands, websites and digital products that people actually use, for clients who want the work to prove itself.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Digital agency, Ancoats',
            heading: 'We make websites and products that earn their keep.',
            body: 'Brand, web and product design for museums, retailers, universities and start-ups. Twenty-two people in one room, measuring everything we ship.',
            buttons: [
              { text: 'See Our Work', link: pageLink('work') },
              { text: 'Start a Project', link: pageLink('contact') },
            ],
            image: {
              art: 'stack',
              alt: 'A design review in the studio: screens from a new site laid out side by side',
            },
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Clients',
            heading: 'Who we have worked with lately',
            items: [
              { title: 'Mersey Maritime Museum' },
              { title: 'Kindred Coffee' },
              { title: 'Salford Arts Trust' },
              { title: 'Peak Outdoor' },
              { title: 'Rowan Health' },
              { title: 'Northern Lights Theatre' },
              { title: 'Brook & Bramble' },
              { title: 'University of the Pennines' },
            ],
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Selected work',
            heading: 'Recent projects',
            body: 'A few of the forty or so things we shipped in the last two years.',
            buttons: [{ text: 'All Work', link: pageLink('work') }],
            items: [
              {
                title: 'Mersey Maritime Museum',
                meta: 'Brand and website · 2026',
                text: 'A new identity and a ticketing site that doubled online bookings in its first summer.',
                image: {
                  art: 'waves',
                  alt: 'The museum’s new website on a phone, a ship’s hull behind',
                },
              },
              {
                title: 'Kindred Coffee',
                meta: 'E-commerce · 2025',
                text: 'Subscriptions rebuilt from scratch: 3,400 subscribers within a year.',
                image: { art: 'rings', alt: 'Coffee bags with the new packaging' },
              },
              {
                title: 'Rowan Health',
                meta: 'Product design · 2025',
                text: 'An appointment app for 40 GP surgeries, tested with patients from 19 to 91.',
                image: { art: 'grid', alt: 'Screens from the appointment app' },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'What we do',
            heading: 'One team, first workshop to last line of code',
            body: 'Strategists, designers and developers sit at the same tables, so nothing gets lost in a hand-off.',
            items: [
              {
                icon: 'sparkles',
                title: 'Brand',
                text: 'Names, identities and guidelines your team will actually open. From £9,500.',
              },
              {
                icon: 'code',
                title: 'Websites',
                text: 'Fast, accessible sites your team can edit themselves, built to WCAG 2.2 AA. From £24,000.',
              },
              {
                icon: 'layers',
                title: 'Product design',
                text: 'Apps and services, from research and prototypes to a design system your developers like.',
              },
              {
                icon: 'chart',
                title: 'Growth',
                text: 'Analytics, testing and a monthly report that says plainly what to change next.',
              },
            ],
            buttons: [{ text: 'Services and Prices', link: pageLink('services') }],
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Since 2015',
            heading: 'Work that shows up in the numbers',
            body: 'Averages across every project we measured after launch in 2025 and 2026.',
            items: [
              { title: '+62%', text: 'Online conversion after a rebuild' },
              { title: '1.4s', text: 'Median page load on our sites' },
              { title: '9 yrs', text: 'Our longest client relationship' },
              { title: '22', text: 'People in the studio' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'In their words',
            heading: 'What it is like to work with us',
            items: [
              {
                text: 'Bookings doubled, and our front-of-house team finally has a site they are proud of.',
                title: 'Siobhan Keegan',
                meta: 'Director of Audiences, Mersey Maritime Museum',
                image: { art: 'portrait' },
              },
              {
                text: 'Honest about what would and would not work, and quick to prove it.',
                title: 'Marcus Ilori',
                meta: 'Founder, Kindred Coffee',
                image: { art: 'portrait' },
              },
              {
                text: 'The first agency that asked to meet our patients before our board.',
                title: 'Dr Anika Shah',
                meta: 'Digital Lead, Rowan Health',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Got a brief, or half of one?',
            body: 'Send what you have. We reply within two working days with questions, a rough cost and a time to talk.',
            buttons: [{ text: 'Start a Project', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'work',
      title: 'Work',
      route: '/work',
      description:
        'Case studies from Fieldwork: brand, website and product projects for museums, retailers, health services and universities, with the results each one delivered.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Work',
            heading: 'Every project, the problem, what we made and what happened next.',
            body: 'We only write up work we can put numbers to. These are a few of our favourites.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'What We Do', link: pageLink('services') },
            ],
            image: {
              art: 'stripes',
              alt: 'Printed case study boards pinned along the studio wall',
            },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Case studies',
            heading: 'Problems we were brought in to solve',
            body: 'Each was led by one team, start to finish.',
            items: [
              {
                title: 'Mersey Maritime Museum: twice the bookings',
                meta: 'Brand, website, ticketing · 2026',
                text: 'Two-thirds of visitors bought tickets at the door because the old site would not take a booking on a phone. We rebuilt the identity around the ships, then the site around the visit. Online bookings rose 104% in the first summer.',
                image: {
                  art: 'waves',
                  alt: 'The new museum website on a phone in front of a ship',
                },
              },
              {
                title: 'Kindred Coffee: subscriptions that stick',
                meta: 'E-commerce · 2025',
                text: 'Subscribers cancelled after three months. We let them pause, skip and swap beans in one tap and wrote a monthly letter from the roaster. Churn halved and subscriptions reached 3,400.',
                image: { art: 'rings', alt: 'Subscription bags of coffee ready to post' },
              },
              {
                title: 'Rowan Health: booking without the 8am phone queue',
                meta: 'Product design · 2025',
                text: 'Forty surgeries, one app. We tested every screen with patients aged 19 to 91 and with receptionists, and launched with 31% of appointments booked online in month one.',
                image: { art: 'grid', alt: 'An appointment booking screen on a phone' },
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'More work',
            heading: 'From the last two years',
            body: 'Smaller projects and long-running ones, a line each. Ask and we will walk you through any of them.',
            buttons: [{ text: 'Ask Us', link: newBusiness }],
            items: [
              {
                title: 'Peak Outdoor',
                meta: 'E-commerce · 2026',
                text: 'A faster shop for walking kit: checkout down from six steps to two.',
                image: { art: 'peaks', alt: 'Peak Outdoor’s product pages on a laptop' },
              },
              {
                title: 'Salford Arts Trust',
                meta: 'Brand · 2025',
                text: 'A loud, local identity for twelve venues and a year-round programme.',
                image: { art: 'arches', alt: 'Salford Arts Trust posters with the new identity' },
              },
              {
                title: 'Northern Lights Theatre',
                meta: 'Website · 2025',
                text: 'A season site with seat maps that work on a phone in the bar queue.',
                image: { art: 'stripes', alt: 'A theatre’s season brochure and website' },
              },
              {
                title: 'Brook & Bramble',
                meta: 'Brand and shop · 2025',
                text: 'Seed packets, a shop and a newsletter 11,000 gardeners open.',
                image: { art: 'leaf', alt: 'Brook & Bramble’s seed packets and shop' },
              },
              {
                title: 'University of the Pennines',
                meta: 'Course finder · 2024',
                text: 'Four hundred courses, found in three questions, tested with sixth-formers.',
                image: { art: 'stack', alt: 'A university course finder on a tablet' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'In their words',
            heading: 'From the people we made it for',
            items: [
              {
                text: 'They sat with our admissions team for a week before drawing anything. It showed.',
                title: 'Gareth Lomax',
                meta: 'Head of Digital, University of the Pennines',
              },
              {
                text: 'Our identity finally looks like the work we do: bold, local and a bit loud.',
                title: 'Precious Mensah',
                meta: 'Director, Salford Arts Trust',
              },
              {
                text: 'On time, on budget and still answering our emails two years later.',
                title: 'Hannah Royle',
                meta: 'Ecommerce Manager, Peak Outdoor',
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Your project next?',
            body: 'Tell us what you are trying to change. We will tell you honestly whether we are the right people.',
            buttons: [
              { text: 'Start a Project', link: pageLink('contact') },
              { text: 'See Our Prices', link: pageLink('services') },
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
        'Brand, websites, product design and growth from Fieldwork in Manchester, with how a project runs and what typical projects cost, from a brand sprint to a retained team.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Services',
            heading: 'Four things we do, and the prices we usually charge.',
            body: 'We publish our typical fees because it saves everyone a week. Every project gets a fixed quote after a free scoping call.',
            buttons: [
              { text: 'Book a Scoping Call', link: pageLink('contact') },
              { text: 'See the Work', link: pageLink('work') },
            ],
            image: { art: 'blob', alt: 'Logo sketches and colour swatches laid out on a desk' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Typical projects',
            heading: 'Where most clients start',
            body: 'Prices exclude VAT. Most projects are paid in three stages: start, design sign-off and launch.',
            items: [
              {
                title: 'Brand Sprint',
                meta: '£9,500',
                text: 'Four weeks to a name check, an identity and the basics.',
                points: [
                  'Two workshops with your team',
                  'Logo, type, colour and tone',
                  'A 20-page guidelines site',
                ],
                button: { text: 'Ask About a Sprint', link: newBusiness },
              },
              {
                title: 'Website',
                meta: 'from £24,000',
                text: 'Eight to fourteen weeks, designed and built by one team.',
                points: [
                  'Research with your customers',
                  'Design, build and content help',
                  'Accessible to WCAG 2.2 AA',
                  'Three months of aftercare',
                ],
                button: { text: 'Plan a Website', link: newBusiness },
              },
              {
                title: 'Retained Team',
                meta: '£14,000 a month',
                text: 'A designer, a developer and a strategist, part-time and yours.',
                points: ['Six-month minimum', 'Fortnightly releases', 'A monthly growth report'],
                button: { text: 'Talk About a Retainer', link: newBusiness },
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'How a project runs',
            heading: 'Four stages, the same team throughout',
            body: 'You get one lead, one Slack channel and a demo every other Friday.',
            items: [
              {
                icon: 'users',
                title: 'Scope and Research',
                text: 'A fixed quote within a week, then time with your customers and front-line staff.',
              },
              {
                icon: 'pen',
                title: 'Design',
                text: 'Prototypes tested with real people, not just signed off.',
              },
              { icon: 'code', title: 'Build', text: 'Fortnightly demos on a live preview link.' },
              {
                icon: 'rocket',
                title: 'Launch',
                text: 'Then three months of fixes and a report on what changed.',
              },
            ],
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'What clients ask us first',
            items: [
              {
                title: 'What is your smallest project?',
                text: 'Around £9,000. Below that we would point you to a good freelancer, and we know several.',
              },
              {
                title: 'Which platforms do you build on?',
                text: 'Whatever your team can run: often a headless CMS, sometimes Shopify or WordPress. We will not lock you in.',
              },
              {
                title: 'Do you work outside Manchester?',
                text: 'About half our clients are elsewhere. We come to you for workshops and research.',
              },
              {
                title: 'Do you pitch for free?',
                text: 'No creative pitches, ever. We will happily do a paid discovery week instead.',
              },
              {
                title: 'Who owns the work?',
                text: 'You do, once the final invoice is paid: code, design files and font licences.',
              },
              {
                title: 'Can you take over an existing site?',
                text: 'Yes, after a two-week audit so we know what we are inheriting.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Get a fixed quote in a week',
            body: 'A thirty-minute call is enough for us to price most projects.',
            buttons: [{ text: 'Book a Scoping Call', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'Meet Fieldwork: 22 designers, developers and strategists in a converted cotton mill in Ancoats, Manchester. A B Corp and a Real Living Wage employer since 2021.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'About the studio',
            heading: 'Twenty-two people, one big room in an old cotton mill.',
            body: 'We started Fieldwork in 2015 in a spare bedroom in Levenshulme. We are still independent, still in Manchester and still the people who answer the phone.',
            buttons: [
              { text: 'Work With Us', link: pageLink('contact') },
              { text: 'Join the Team', link: email },
            ],
            image: { art: 'arches', alt: 'The mill’s arched windows and long shared desks' },
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'From the founders',
            heading: 'Why we called it Fieldwork',
            body: 'Because the best ideas we have ever had came from leaving the studio: standing in a museum queue, sitting with a GP receptionist at 8am, packing coffee at 5pm on a Friday.\n\nSo every project starts in the field, with the people who will use what we make. It costs a few days. It saves months.\n\nPriya Nandra and Josh Whitehead, founders',
            buttons: [],
            image: { art: 'portrait', alt: 'Priya and Josh outside the studio on Jersey Street' },
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'The team',
            heading: 'Some of the people you would work with',
            body: 'Every project has a named lead from this list.',
            items: [
              { title: 'Priya Nandra', meta: 'Founder, strategy', image: { art: 'portrait' } },
              { title: 'Josh Whitehead', meta: 'Founder, design', image: { art: 'portrait' } },
              { title: 'Lena Kowalski', meta: 'Technical director', image: { art: 'portrait' } },
              { title: 'Kofi Asante', meta: 'Head of product design', image: { art: 'portrait' } },
              { title: 'Beth Cartwright', meta: 'Lead researcher', image: { art: 'portrait' } },
              { title: 'Ollie Brennan', meta: 'Senior developer', image: { art: 'portrait' } },
              { title: 'Mei Chen', meta: 'Brand designer', image: { art: 'portrait' } },
              { title: 'Sam Doherty', meta: 'Producer', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'gallery.mosaic',
          content: {
            eyebrow: 'The studio',
            heading: 'Where the work happens',
            items: [
              {
                image: { art: 'waves', alt: 'The Rochdale Canal from the studio windows' },
                title: 'Canal side',
              },
              {
                image: { art: 'grid', alt: 'A wall of printed wireframes' },
                title: 'The crit wall',
              },
              {
                image: { art: 'plate', alt: 'Friday lunch around the big table' },
                title: 'Friday lunch',
              },
              {
                image: { art: 'stack', alt: 'Risograph prints drying on the rack' },
                title: 'The print corner',
              },
              {
                image: { art: 'sun', alt: 'Morning light across the long desks' },
                title: 'Eight in the morning',
              },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'How we run the business',
            heading: 'Commitments we are held to',
            items: [
              { title: 'Certified B Corp' },
              { title: 'Real Living Wage employer' },
              { title: 'Four-day week since 2023' },
              { title: 'Carbon-measured hosting' },
              { title: '1% of revenue to Manchester charities' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Want to work here?',
            body: 'We hire a few people a year and take two paid interns each summer. Send us your work and a line on what you would like to do.',
            buttons: [
              { text: 'Send Your Work', link: email },
              { text: 'Start a Project', link: pageLink('contact') },
            ],
            image: { art: 'portrait', alt: 'This summer’s two interns at the crit wall' },
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact',
      route: '/contact',
      description:
        'Start a project with Fieldwork, or visit us at Cotton Works, Ancoats, Manchester. Send a brief and a budget and we reply within two working days.',
      sections: [
        {
          variant: 'contact.picture',
          content: {
            eyebrow: 'Start a project',
            heading: 'Tell us what you are trying to change',
            body: 'A few lines is plenty. A budget range helps us suggest the right shape of project, and it stays between us.',
            items: [
              { icon: 'mail', title: 'New projects', text: 'newbusiness@fieldwork.co.uk' },
              { icon: 'phone', title: 'Phone', text: '01632 960 584' },
              {
                icon: 'map',
                title: 'Studio',
                text: 'Unit 4, Cotton Works, 18 Jersey Street, Manchester M4 6JB',
              },
            ],
            image: { art: 'arches', alt: 'The Cotton Works mill building on a sunny morning' },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Nadia Hussain' },
              { title: 'Email', meta: 'email', text: 'you@company.co.uk' },
              { title: 'Organisation', meta: 'text', text: 'Company or charity' },
              {
                title: 'Budget',
                meta: 'select',
                text: '£10k–£25k, £25k–£60k, £60k+, not sure yet',
              },
              {
                title: 'The project',
                meta: 'textarea',
                text: 'What you need, why now and any deadline',
              },
            ],
            buttons: [{ text: 'Send the Brief' }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before you send it',
            heading: 'Good to know',
            items: [
              {
                title: 'How soon could you start?',
                text: 'Usually four to six weeks after you say yes. Brand sprints can sometimes start sooner.',
              },
              {
                title: 'Will you sign an NDA?',
                text: 'Yes, ours or yours, before the first call if you like.',
              },
              {
                title: 'Can I visit the studio?',
                text: 'Please do. We are five minutes’ walk from Piccadilly station, with a lift and step-free access. Ring the buzzer for Unit 4.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Rather talk it through?',
            body: 'Call the studio, Monday to Thursday, 9am to 5:30pm.',
            buttons: [
              { text: 'Call 01632 960 584', link: { kind: 'url', url: 'tel:01632960584' } },
            ],
          },
        },
      ],
    },
  ],
};
