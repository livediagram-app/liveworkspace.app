// A software product's site (docs/specs/030-site/section-library.md "Site templates").
import { pageLink, type SiteTemplate } from '../../site-template';

const jobs = { kind: 'email' as const, email: 'jobs@shiftwell.app' };

export const SAAS_SITE: SiteTemplate = {
  id: 'saas',
  name: 'Shiftwell',
  label: 'Software product',
  blurb:
    'A software product with its features, pricing plans, customer stories, team and a contact page.',
  category: 'Business',
  keywords: [
    'software',
    'saas',
    'app',
    'product',
    'start-up',
    'startup',
    'scheduling',
    'rota',
    'pricing',
  ],
  theme: 'clean-saas',
  description:
    'Shiftwell is rota and shift planning for small teams: build the week in minutes, let people swap shifts from their phones, and send hours straight to payroll.',
  header: {
    variant: 'header.classic',
    content: { brand: 'Shiftwell', buttons: [{ text: 'Start Free', link: pageLink('pricing') }] },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Shiftwell',
      body: 'Rotas and shift planning for cafes, shops, clinics and every small team that works in shifts.',
      note: '© 2026 Shiftwell Ltd · Registered in England and Wales · Made in Manchester',
      items: [
        { title: 'Product', text: 'Features\nPricing\nCustomer stories' },
        { title: 'Company', text: 'About us\nCareers\nContact' },
        { title: 'Help', text: 'hello@shiftwell.app\nSupport 9am to 6pm, Monday to Saturday' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Shiftwell makes rotas simple for small teams. Plan the week in minutes, swap shifts from a phone and export hours to payroll. Free for up to five people.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Rotas for small teams',
            heading: 'The rota, sorted before Sunday night.',
            body: 'Shiftwell builds next week’s rota in minutes, lets your team swap shifts from their phones, and sends the hours worked straight to payroll. No spreadsheet, no group chat at midnight.',
            buttons: [
              { text: 'Start Free', link: pageLink('pricing') },
              { text: 'See How It Works', link: pageLink('features') },
            ],
            image: { art: 'grid', alt: 'A week’s rota laid out by day and person' },
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Running the rota at 3,400 small businesses',
            items: [
              { title: 'Pell & Daughters' },
              { title: 'Northgate Dental' },
              { title: 'Little Fox Nursery' },
              { title: 'Corner House Books' },
              { title: 'Ropewalk Kitchen' },
              { title: 'Hartley Vets' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Everything the rota needs',
            heading: 'One place for shifts, swaps, leave and hours.',
            body: 'Built with managers who run a team and a till at the same time.',
            items: [
              {
                icon: 'calendar',
                title: 'A week in ten minutes',
                text: 'Copy last week, drag the gaps closed, and publish when it looks right.',
              },
              {
                icon: 'users',
                title: 'Swaps they sort themselves',
                text: 'People offer and pick up shifts in the app. You approve with one tap.',
              },
              {
                icon: 'phone',
                title: 'On every phone',
                text: 'Everyone sees their shifts, gets a reminder the night before and clocks in at the door.',
              },
              {
                icon: 'clock',
                title: 'Leave without the email chain',
                text: 'Holiday requests land on the rota, so you never double-book a week off.',
              },
              {
                icon: 'chart',
                title: 'Wages as you plan',
                text: 'See the week’s wage bill before you publish, against the sales you expect.',
              },
              {
                icon: 'shield',
                title: 'Rules kept for you',
                text: 'Breaks, rest between shifts and under-18 hours checked as you go.',
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'What changes',
            heading: 'What a calmer rota looks like',
            items: [
              { title: '4 hrs', text: 'Saved on the rota each week, on average' },
              { title: '72%', text: 'Of shift swaps settled without a manager' },
              { title: '3,400', text: 'Small teams running on Shiftwell' },
              { title: '4.8', text: 'Average rating from managers' },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'From a customer',
            heading: 'Sunday evenings are mine again',
            items: [
              {
                text: 'I used to spend Sunday night on the rota and Monday morning fixing it. Now I publish it on Thursday and the swaps sort themselves out. My team actually reads it.',
                title: 'Hannah Pell',
                meta: 'Owner, Pell & Daughters Bakery, Stockport',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Free for up to five people. No card needed.',
            body: 'Set up your team in an afternoon. Bring your spreadsheet and we will import it for you.',
            buttons: [
              { text: 'Start Free', link: pageLink('pricing') },
              { text: 'Book a Demo', link: pageLink('contact') },
            ],
          },
        },
      ],
    },
    {
      key: 'features',
      title: 'Features',
      route: '/features',
      description:
        'Shiftwell’s features: drag-and-drop rotas, shift swaps, leave, clocking in, wage forecasts, working-time rules and payroll export for small teams.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Features',
            heading: 'Everything a rota needs, nothing it does not.',
            body: 'We leave out the HR suite and the forty settings. What is left is the part of the week you actually spend time on.',
            buttons: [
              { text: 'Start Free', link: pageLink('pricing') },
              { text: 'Read Customer Stories', link: pageLink('customers') },
            ],
            image: { art: 'stack', alt: 'Shift cards stacked by day' },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'The three big ones',
            heading: 'Plan it, share it, pay it',
            body: 'Most teams start with the rota and find they never open the spreadsheet again.',
            items: [
              {
                icon: 'calendar',
                title: 'Build the week by dragging',
                text: 'Start from last week or a template, drag people into gaps, and watch the cost and cover update as you go. Publish once, and everyone is told.',
                image: { art: 'grid', alt: 'The weekly planner with shifts by person' },
              },
              {
                icon: 'message',
                title: 'Swaps without the group chat',
                text: 'Someone cannot make Friday? They offer the shift, a colleague picks it up, you approve it. The rota updates itself and nobody is left guessing.',
                image: { art: 'rings', alt: 'A shift swap request on a phone' },
              },
              {
                icon: 'chart',
                title: 'Hours that match payroll',
                text: 'Clock-ins at the door become timesheets you can check in five minutes, then export to your payroll in one file.',
                image: { art: 'stripes', alt: 'A timesheet with hours by person' },
              },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'And the small things',
            heading: 'The details managers asked for',
            body: 'Most of these started as an email from a customer.',
            items: [
              {
                icon: 'clock',
                title: 'Availability',
                text: 'People mark the days they can and cannot work, once.',
              },
              {
                icon: 'shield',
                title: 'Working-time checks',
                text: 'Breaks, rest gaps and under-18 limits flagged before you publish.',
              },
              {
                icon: 'map',
                title: 'More than one site',
                text: 'Share staff between shops and see every rota in one view.',
              },
              {
                icon: 'mail',
                title: 'Reminders',
                text: 'A text or a notification the night before each shift.',
              },
              {
                icon: 'layers',
                title: 'Templates',
                text: 'Save a quiet week and a busy week, and start from either.',
              },
              {
                icon: 'code',
                title: 'Payroll export',
                text: 'A clean file for any payroll software, or a link your bookkeeper can open.',
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Who it is for',
            heading: 'For teams with no HR department.',
            body: 'Shiftwell is made for the café with eight staff, the dental practice with three surgeries and the bookshop that opens late on Thursdays. If you run the rota and the till, it is for you.\n\nWe are not trying to be enterprise software. We answer support emails ourselves, usually within the hour.',
            buttons: [{ text: 'See Our Customers', link: pageLink('customers') }],
            image: { art: 'blob', alt: 'A manager checking the rota on a tablet' },
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Try it with next week’s rota',
            body: 'Free for up to five people, and fourteen days of everything for bigger teams.',
            buttons: [
              { text: 'Start Free', link: pageLink('pricing') },
              { text: 'Talk to Us', link: pageLink('contact') },
            ],
          },
        },
      ],
    },
    {
      key: 'pricing',
      title: 'Pricing',
      route: '/pricing',
      description:
        'Shiftwell pricing: free for up to five people, then £3 or £5 per person a month. No contract, no setup fee, cancel any time.',
      sections: [
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Pricing',
            heading: 'One price per person. No contract.',
            body: 'Pay monthly for the people on your rota, and stop whenever you like. Prices exclude VAT.',
            items: [
              {
                title: 'Starter',
                meta: '£0',
                text: 'For up to five people.',
                points: [
                  'Weekly rota and templates',
                  'The phone app for everyone',
                  'Shift swaps and reminders',
                ],
                button: { text: 'Start Free', link: pageLink('contact') },
              },
              {
                title: 'Team',
                meta: '£3',
                text: 'Per person a month, for most small businesses.',
                points: [
                  'Everything in Starter',
                  'Clocking in and timesheets',
                  'Leave and availability',
                  'Payroll export',
                ],
                button: { text: 'Try Team Free', link: pageLink('contact') },
              },
              {
                title: 'Multi-site',
                meta: '£5',
                text: 'Per person a month, for more than one location.',
                points: [
                  'Everything in Team',
                  'Share staff between sites',
                  'Wage forecasts by site',
                  'A named person for support',
                ],
                button: { text: 'Book a Demo', link: pageLink('contact') },
              },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'On every plan',
            heading: 'No extras hiding in the small print',
            body: 'The things we think every team deserves, whatever they pay.',
            items: [
              {
                icon: 'message',
                title: 'Real support',
                text: 'Email and chat with the people who build Shiftwell, six days a week.',
              },
              {
                icon: 'shield',
                title: 'Your data in the UK',
                text: 'Stored in London, backed up every night, and never sold to anyone.',
              },
              {
                icon: 'layers',
                title: 'Free import',
                text: 'Send us your spreadsheet and we will set up your team and shifts.',
              },
              {
                icon: 'check',
                title: 'Leave any time',
                text: 'Export everything in one file and close your account in two clicks.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'About paying',
            items: [
              {
                title: 'Who counts as a person?',
                text: 'Anyone with a shift on the rota in a month. Managers who never work a shift are free.',
              },
              {
                title: 'What if my team changes size?',
                text: 'Your bill follows the rota. A quiet January costs less than a busy August.',
              },
              {
                title: 'Is there a discount for charities?',
                text: 'Yes, half price on any plan for registered charities and community groups.',
              },
              { title: 'Can I pay yearly?', text: 'Yes, and two months are free when you do.' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Worth it?',
            heading: 'What teams say it pays for',
            items: [
              {
                text: 'It paid for itself in the first month in overtime we stopped paying by accident.',
                title: 'Dev Raman',
                meta: 'Manager, Ropewalk Kitchen',
                image: { art: 'portrait' },
              },
              {
                text: 'We have three surgeries and one rota now. That alone was worth the switch.',
                title: 'Dr Alice Mbeki',
                meta: 'Practice owner, Northgate Dental',
                image: { art: 'portrait' },
              },
              {
                text: 'The free plan has run our bookshop for two years. We will upgrade when we open the second one.',
                title: 'Gwen Corris',
                meta: 'Corner House Books',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Still deciding?',
            body: 'Book twenty minutes with us and bring your current rota. We will show you how it would look.',
            buttons: [{ text: 'Book a Demo', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'customers',
      title: 'Customers',
      route: '/customers',
      description:
        'How bakeries, dental practices, nurseries and restaurants run their rotas on Shiftwell, in their own words.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Customer stories',
            heading: 'Small teams, calmer weeks.',
            body: 'Bakeries, vets, nurseries and kitchens across the country plan their rotas on Shiftwell. Here are a few of them, in their own words.',
            buttons: [
              { text: 'Start Free', link: pageLink('pricing') },
              { text: 'Talk to Us', link: pageLink('contact') },
            ],
            image: { art: 'portrait', alt: 'A café owner behind the counter' },
          },
        },
        {
          variant: 'stats.cards',
          content: {
            eyebrow: 'Across every customer',
            heading: 'Last year on Shiftwell',
            items: [
              { title: '2.1m', text: 'Shifts planned' },
              { title: '186,000', text: 'Swaps agreed between colleagues' },
              { title: '11 mins', text: 'Average time to build a week' },
              { title: '98%', text: 'Of support emails answered same day' },
            ],
          },
        },
        {
          variant: 'work.feature',
          content: {
            eyebrow: 'Stories',
            heading: 'How they use it',
            body: 'Three teams, three very different weeks.',
            items: [
              {
                title: 'Pell & Daughters Bakery',
                meta: 'Bakery · 14 people',
                text: 'Early starts, weekend peaks and three generations on one rota. Hannah now plans a month at a time.',
                image: { art: 'plate' },
              },
              {
                title: 'Northgate Dental',
                meta: 'Healthcare · 3 surgeries',
                text: 'Nurses shared between three practices, with every rest gap checked before the rota goes out.',
                image: { art: 'grid' },
              },
              {
                title: 'Little Fox Nursery',
                meta: 'Childcare · 22 people',
                text: 'Staff-to-child ratios kept on every shift, and leave booked months ahead without a clash.',
                image: { art: 'sun' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'In their words',
            heading: 'What managers tell us',
            items: [
              {
                text: 'The ratio check alone saved us from two very awkward inspections.',
                title: 'Leah Fox',
                meta: 'Manager, Little Fox Nursery',
                image: { art: 'portrait' },
              },
              {
                text: 'My chefs swap shifts between themselves now. I just tap approve.',
                title: 'Dev Raman',
                meta: 'Ropewalk Kitchen',
                image: { art: 'portrait' },
              },
              {
                text: 'Setting up took an afternoon, and they imported our old spreadsheet for us.',
                title: 'Tom Hartley',
                meta: 'Hartley Vets',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.grid',
          content: {
            eyebrow: 'A few more teams on Shiftwell',
            items: [
              { title: 'Hartley Vets' },
              { title: 'Corner House Books' },
              { title: 'Ropewalk Kitchen' },
              { title: 'Saltash Swim School' },
              { title: 'Brindle & Co' },
              { title: 'The Long Room' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Your team could be next week’s story',
            body: 'Start free and bring your current rota. We will help you set it up.',
            buttons: [{ text: 'Start Free', link: pageLink('pricing') }],
          },
        },
      ],
    },
    {
      key: 'about',
      title: 'About',
      route: '/about',
      description:
        'Shiftwell is a team of eleven in Manchester, building rota software for small businesses since 2019. Independent and profitable.',
      sections: [
        {
          variant: 'text.image',
          content: {
            eyebrow: 'About us',
            heading: 'We built Shiftwell after a summer of rotas on a fridge.',
            body: 'Our founder Priya ran her family’s café in Levenshulme for six summers. Every week the rota lived on a whiteboard, a spreadsheet and a group chat, and none of them agreed.\n\nIn 2019 she and Joel built the first version for that café and two neighbours. Today eleven of us look after it for thousands of teams, from one office above a bike shop in Manchester.',
            buttons: [{ text: 'Join Us', link: jobs }],
            image: { art: 'arches', alt: 'The Shiftwell office above a bike shop' },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'What we believe',
            heading: 'How we run the company',
            body: 'Four promises we make to our customers and to each other.',
            items: [
              {
                icon: 'heart',
                title: 'Small on purpose',
                text: 'We build for teams under a hundred people and say no to the rest.',
              },
              {
                icon: 'shield',
                title: 'Independent',
                text: 'No investors to please. We are paid by customers and answer to them.',
              },
              {
                icon: 'message',
                title: 'People answer support',
                text: 'Every one of us, the founders included, takes a support shift each week.',
              },
              {
                icon: 'leaf',
                title: 'Sensible hours',
                text: 'We make rota software. Our own rota ends at half five.',
              },
            ],
          },
        },
        {
          variant: 'team.grid',
          content: {
            eyebrow: 'The team',
            heading: 'Eleven people, one office',
            body: 'Half of us have worked a shift job. The other half have been rota’d by one.',
            items: [
              { title: 'Priya Chandran', meta: 'Co-founder', image: { art: 'portrait' } },
              {
                title: 'Joel Ashworth',
                meta: 'Co-founder, engineering',
                image: { art: 'portrait' },
              },
              { title: 'Marta Kowal', meta: 'Design', image: { art: 'portrait' } },
              { title: 'Sam Oduya', meta: 'Customer support', image: { art: 'portrait' } },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Since 2019',
            heading: 'Seven years in numbers',
            items: [
              { title: '11', text: 'People in the team' },
              { title: '3,400', text: 'Businesses on Shiftwell' },
              { title: '£0', text: 'Raised from investors' },
              { title: '1', text: 'Office dog, Biscuit' },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'We are hiring a support lead',
            body: 'Four days a week, in Manchester or remote in the UK. If you have run a shift team, we would love to hear from you.',
            buttons: [
              { text: 'Email Us', link: jobs },
              { text: 'Get in Touch', link: pageLink('contact') },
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
        'Contact Shiftwell: book a demo, ask about pricing or get help with your rota. We reply to most emails within the hour.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Contact',
            heading: 'Talk to a person, not a ticket.',
            body: 'Ask a question, book a demo or send us your spreadsheet. Most emails get a reply within the hour, Monday to Saturday.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hello@shiftwell.app' },
              { icon: 'phone', title: 'Phone', text: '0161 496 0732' },
              {
                icon: 'map',
                title: 'Office',
                text: '2nd floor, 41 Stockport Road, Manchester M19 3AB',
              },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jo Bennett' },
              { title: 'Work email', meta: 'email', text: 'jo@yourbusiness.co.uk' },
              { title: 'Team size', meta: 'text', text: 'About 15 people' },
              {
                title: 'How can we help?',
                meta: 'textarea',
                text: 'Tell us a little about your team and your rota',
              },
            ],
            buttons: [{ text: 'Send Message' }],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Before you write',
            heading: 'Questions we get every day',
            items: [
              {
                title: 'How long does setup take?',
                text: 'Most teams publish their first rota the same afternoon. Send us your spreadsheet and we will do the import.',
              },
              {
                title: 'Do my staff need to download anything?',
                text: 'The app is free on any phone, or they can use Shiftwell in a browser without installing a thing.',
              },
              {
                title: 'Can I try it with my real team?',
                text: 'Yes. The Starter plan is free for up to five people forever, and bigger teams get fourteen days of everything.',
              },
              {
                title: 'Do you offer training?',
                text: 'A free thirty-minute call for every new team, and as many after that as you need.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Or just start',
            body: 'It is free for five people and takes about ten minutes.',
            buttons: [{ text: 'See Pricing', link: pageLink('pricing') }],
          },
        },
      ],
    },
  ],
};
