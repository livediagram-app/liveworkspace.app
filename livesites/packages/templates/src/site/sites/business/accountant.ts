// Chartered accountants for small businesses in Leicester (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hello@ledgerandco.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960715' };

export const ACCOUNTANT_SITE: SiteTemplate = {
  id: 'accountant',
  name: 'Ledger & Co',
  label: 'Accountants',
  blurb:
    'An accountancy practice for small firms with its services, monthly fixed-fee packages, the team and a free first call.',
  category: 'Business',
  keywords: [
    'accountant',
    'accountants',
    'bookkeeping',
    'tax return',
    'self assessment',
    'vat',
    'payroll',
  ],
  theme: templateTheme({
    type: themeType('manrope', 'ibm-plex-sans', 800, 1.25, {
      headingTracking: -0.03,
      baseSize: 17,
    }),
    palette: {
      background: '#f4f7f2',
      surface: '#e4ece2',
      text: '#11261c',
      muted: '#44574b',
      accent: '#1f6b45',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0e1a14',
      surface: '#16261e',
      text: '#e6efe8',
      muted: '#a6b8ac',
      accent: '#5cc48e',
      'accent-ink': '#0e1a14',
    },
    shape: 'soft',
    motion: 'calm',
  }),
  look: 'Green Ledger',
  description:
    'Ledger & Co are ICAEW chartered accountants in Leicester for sole traders, limited companies and growing small businesses: accounts, tax, VAT, payroll and bookkeeping for a fixed monthly fee.',
  header: {
    variant: 'header.classic',
    content: {
      brand: 'Ledger & Co',
      buttons: [{ text: 'Get a Quote', link: pageLink('contact') }],
    },
  },
  footer: {
    variant: 'footer.card',
    content: {
      brand: 'Ledger & Co',
      body: 'Chartered accountants for small businesses, on Granby Street since 2011.',
      note: '© 2026 Ledger & Co Accountants Ltd · Registered to carry on audit work in the UK and regulated for a range of investment business activities by the ICAEW · Company no. 07612348',
      items: [
        { title: 'Office', text: '58 Granby Street\nLeicester LE1 1DH' },
        { title: 'Open', text: 'Monday to Friday\n8:30am to 5:30pm' },
        { title: 'Contact', text: '01632 960 715\nhello@ledgerandco.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Ledger & Co are chartered accountants in Leicester for small businesses: year-end accounts, tax returns, VAT, payroll and bookkeeping, all for one fixed monthly fee.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Chartered accountants, Leicester',
            heading: 'Your accounts, tax and payroll for one fixed monthly fee.',
            body: 'We look after 420 sole traders, limited companies and small partnerships across Leicestershire. You get a named accountant, an answer within a working day, and no bill you were not expecting.',
            buttons: [
              { text: 'See Our Prices', link: pageLink('pricing') },
              { text: 'Book a Free Call', link: pageLink('contact') },
            ],
            image: {
              art: 'grid',
              alt: 'An accountant and a café owner going through a spreadsheet together',
            },
          },
        },
        {
          variant: 'logos.band',
          content: {
            eyebrow: 'Some of our clients',
            heading: 'Small businesses we keep the books for',
            items: [
              { title: 'Clarendon Park Dental' },
              { title: 'Soar Valley Joinery' },
              { title: 'Patel & Daughters Pharmacy' },
              { title: 'The Golden Mile Sweet Centre' },
              { title: 'Wigston Physio' },
              { title: 'Highcross Hair Studio' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What we do',
            heading: 'Everything a small business needs from an accountant',
            body: 'Most clients start with accounts and tax, then hand us the rest once they see how much time it saves.',
            items: [
              {
                icon: 'book',
                title: 'Accounts and tax',
                text: 'Year-end accounts, Corporation Tax and Self Assessment, filed weeks before the deadline.',
              },
              {
                icon: 'chart',
                title: 'VAT and Making Tax Digital',
                text: 'Quarterly returns from your bookkeeping software, checked by a person before they go.',
              },
              {
                icon: 'users',
                title: 'Payroll and pensions',
                text: 'Payslips, RTI to HMRC and workplace pension submissions, weekly or monthly.',
              },
              {
                icon: 'lightbulb',
                title: 'Advice that pays for itself',
                text: 'Salary and dividend planning, R&D claims and when to become a limited company.',
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'Last tax year',
            heading: 'The numbers we are judged on',
            items: [
              { title: '420', text: 'Businesses on our books' },
              { title: '100%', text: 'Returns filed on time' },
              { title: '4 hrs', text: 'Average time to answer an email' },
              { title: '£0', text: 'Surprise bills sent' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Clients',
            heading: 'Why people switch to us',
            items: [
              {
                text: 'Our last accountant took three weeks to reply. Tasneem answers the same morning and actually explains what she has done.',
                title: 'Ravi Patel',
                meta: 'Patel & Daughters Pharmacy',
                image: { art: 'portrait' },
              },
              {
                text: 'They moved us onto Xero, sorted two years of messy VAT and saved me more in tax than their fee in the first year.',
                title: 'Kerry Bostock',
                meta: 'Soar Valley Joinery',
                image: { art: 'portrait' },
              },
              {
                text: 'A fixed monthly fee means I phone them whenever I want. That alone is worth it.',
                title: 'Dr Leon Mbeki',
                meta: 'Clarendon Park Dental',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Switching is easier than you think',
            body: 'We contact your old accountant, collect your records and set everything up. Most clients are moved over in two weeks, at no charge.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'See Our Prices', link: pageLink('pricing') },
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
        'Accountancy services from Ledger & Co in Leicester: year-end accounts, Corporation Tax, Self Assessment, VAT under Making Tax Digital, payroll, bookkeeping and tax planning.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Services',
            heading: 'One practice for your books, your tax and your payroll.',
            body: 'Pick what you need, or let us do the lot. Everything is included in a fixed monthly fee, so you never think twice before picking up the phone.',
            buttons: [
              { text: 'See Our Prices', link: pageLink('pricing') },
              { text: 'Get a Quote', link: pageLink('contact') },
            ],
            image: {
              art: 'stack',
              alt: 'Neatly filed receipts and a laptop showing bookkeeping software',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'In detail',
            heading: 'What we take off your plate',
            body: 'We work in Xero, QuickBooks and FreeAgent, and we will train you on whichever suits.',
            items: [
              {
                icon: 'book',
                title: 'Year-end accounts',
                text: 'Statutory accounts filed at Companies House, with a meeting to explain them.',
              },
              {
                icon: 'pen',
                title: 'Self Assessment',
                text: 'Your personal tax return, with every allowance and expense you are entitled to.',
              },
              {
                icon: 'shield',
                title: 'Corporation Tax',
                text: 'Your CT600, capital allowances and a reminder of what to pay and when.',
              },
              {
                icon: 'chart',
                title: 'VAT returns',
                text: 'Registration, scheme advice and quarterly returns under Making Tax Digital.',
              },
              {
                icon: 'users',
                title: 'Payroll',
                text: 'Payslips, P60s, auto-enrolment and RTI, for one director or forty staff.',
              },
              {
                icon: 'layers',
                title: 'Bookkeeping',
                text: 'Bank feeds reconciled every month, so your figures are always up to date.',
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Changing accountant',
            heading: 'How we move you over',
            body: 'There is no charge for switching, and no gap in cover while it happens.',
            items: [
              {
                icon: 'message',
                title: 'A free call',
                text: 'Twenty minutes to understand your business and give you a fixed fee.',
              },
              {
                icon: 'check',
                title: 'You say yes',
                text: 'We send a short engagement letter and check your ID online.',
              },
              {
                icon: 'mail',
                title: 'We do the asking',
                text: 'We write to your old accountant and HMRC for everything we need.',
              },
              {
                icon: 'calendar',
                title: 'Deadlines diarised',
                text: 'Every filing date goes in our calendar, and yours, in week two.',
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'Asked at almost every first call',
            items: [
              {
                title: 'Should I be a sole trader or a limited company?',
                text: 'It depends on your profit, your plans and how much paperwork you are happy with. Above about £40,000 profit a company is often cheaper in tax; we will run your real figures on the call.',
              },
              {
                title: 'Do I need to register for VAT?',
                text: 'Yes once your taxable turnover passes £90,000 in any rolling twelve months. Sometimes registering earlier saves money, and we can tell you if it would.',
              },
              {
                title: 'Can you deal with HMRC for me?',
                text: 'Yes. As your agent we can talk to HMRC on your behalf, and our Gold package includes cover for the cost of an HMRC enquiry.',
              },
              {
                title: 'I am behind on my returns. Can you help?',
                text: 'Yes, without judgement. We will get you up to date, deal with any penalties and agree a plan with HMRC if needed.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Know exactly what it will cost before you start',
            body: 'Our monthly packages and one-off fees are all on the Pricing page.',
            buttons: [{ text: 'See Our Prices', link: pageLink('pricing') }],
          },
        },
      ],
    },
    {
      key: 'pricing',
      title: 'Pricing',
      route: '/pricing',
      description:
        'Ledger & Co’s fixed monthly packages for sole traders, limited companies and growing businesses, plus one-off fees for tax returns, VAT registration and company formation.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Pricing',
            heading: 'Fixed monthly fees, with unlimited advice by phone and email.',
            body: 'Spread the cost evenly across the year, so January’s tax return is not a shock. Prices exclude VAT at 20% and are fixed for twelve months.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('contact') },
              { text: 'What We Do', link: pageLink('services') },
            ],
            image: { art: 'rings', alt: 'A calculator and a mug on a tidy desk' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Monthly packages',
            heading: 'Pick the one that fits your business',
            body: 'Turnover up to the figures shown. Above that, we quote to your business.',
            items: [
              {
                title: 'Sole Trader',
                meta: '£65/mo',
                text: 'For the self-employed, turnover up to £90,000.',
                points: [
                  'Self Assessment return',
                  'Year-end accounts',
                  'Quarterly tax reminders',
                  'Unlimited phone and email',
                ],
                button: { text: 'Choose Sole Trader', link: pageLink('contact') },
              },
              {
                title: 'Limited Company',
                meta: '£165/mo',
                text: 'For one or two directors, turnover up to £250,000.',
                points: [
                  'Accounts and Corporation Tax',
                  'Directors’ Self Assessment',
                  'Quarterly VAT returns',
                  'Payroll for two directors',
                  'Confirmation statement',
                ],
                button: { text: 'Choose Limited Company', link: pageLink('contact') },
              },
              {
                title: 'Gold',
                meta: '£295/mo',
                text: 'For teams, turnover up to £750,000.',
                points: [
                  'Everything in Limited Company',
                  'Monthly bookkeeping',
                  'Payroll for up to ten staff',
                  'Quarterly management accounts',
                  'HMRC enquiry fee cover',
                ],
                button: { text: 'Choose Gold', link: pageLink('contact') },
              },
            ],
            note: 'Bookkeeping software is included free in Limited Company and Gold.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'One-off work',
            heading: 'If you only need one thing',
            body: 'Fixed fees, plus VAT, agreed before we start.',
            items: [
              {
                title: 'Self Assessment return',
                meta: '£295',
                text: 'Employed with rental income or a side business.',
              },
              {
                title: 'Limited company year-end',
                meta: 'from £1,150',
                text: 'Accounts and CT600, depending on transactions.',
              },
              { title: 'VAT registration', meta: '£150', text: 'Including scheme advice.' },
              {
                title: 'Company formation',
                meta: '£120',
                text: 'Formed, with a bank account introduction.',
              },
              { title: 'Catch-up bookkeeping', meta: '£45 an hour', text: 'Estimated and capped.' },
              {
                title: 'R&D tax credit claim',
                meta: 'from £1,500',
                text: 'Only where we think it will succeed.',
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'Our promise',
            heading: 'If we ever miss a deadline, we pay the penalty.',
            body: 'Send us your records on time and we will file on time. In fifteen years we have only had to pay one late filing penalty, a £100 fine in 2014, and we paid it straight away.',
            buttons: [{ text: 'Book a Free Call', link: pageLink('contact') }],
            image: { art: 'grid', alt: 'A filing calendar with every deadline ticked' },
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'About our fees',
            heading: 'Fee questions',
            items: [
              {
                title: 'Is there a minimum term?',
                text: 'No. Monthly packages run month to month with thirty days’ notice.',
              },
              {
                title: 'What if I need extra work?',
                text: 'We quote it in writing before we start. Advice by phone and email never costs extra.',
              },
              {
                title: 'How do I pay?',
                text: 'By Direct Debit on the first of each month, so you never get a big bill.',
              },
              {
                title: 'Do you charge to switch?',
                text: 'Never. Moving your records over is on us.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Get a fixed fee in twenty minutes',
            body: 'Book a free call and we will price your business while you are on the phone.',
            buttons: [
              { text: 'Book a Free Call', link: pageLink('contact') },
              { text: 'Call 01632 960 715', link: phone },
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
        'Meet Ledger & Co, a team of eleven ICAEW chartered accountants, tax advisers and bookkeepers on Granby Street in Leicester, looking after small businesses since 2011.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'About us',
            heading: 'Small business accountants, run as a small business.',
            body: 'Tasneem Ali and Mark Ellison left a big practice in 2011 to start the firm they wished their clients had. Fifteen years on there are eleven of us, still above the same shop on Granby Street.',
            buttons: [
              { text: 'Work With Us', link: pageLink('contact') },
              { text: 'Our Services', link: pageLink('services') },
            ],
            image: {
              art: 'arches',
              alt: 'The Victorian shopfront on Granby Street with the office above',
            },
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'How we work',
            heading: 'One named accountant who knows your business',
            body: 'You will not be passed around a team. Your accountant reads your figures every month, spots problems early and rings you before HMRC does.\n\nWe meet every client at least once a year, here, at your premises or on video, to talk about the year ahead rather than the one gone.',
            buttons: [],
            image: { art: 'portrait', alt: 'Tasneem Ali meeting a client at a café table' },
          },
        },
        {
          variant: 'team.cards',
          content: {
            eyebrow: 'The team',
            heading: 'Who looks after you',
            body: 'Chartered accountants, a chartered tax adviser and bookkeepers who love a tidy bank reconciliation.',
            items: [
              {
                title: 'Tasneem Ali FCA',
                meta: 'Director',
                text: 'Looks after healthcare and retail clients, and the firm.',
                image: { art: 'portrait', alt: 'Tasneem Ali' },
              },
              {
                title: 'Mark Ellison ACA CTA',
                meta: 'Director, tax',
                text: 'Our tax specialist, for incorporations, R&D and selling a business.',
                image: { art: 'portrait', alt: 'Mark Ellison' },
              },
              {
                title: 'Priyanka Mistry ACA',
                meta: 'Client manager',
                text: 'Trades, construction and the Construction Industry Scheme.',
                image: { art: 'portrait', alt: 'Priyanka Mistry' },
              },
              {
                title: 'Owen Hartshorn',
                meta: 'Payroll lead',
                text: 'Runs payroll for 140 businesses without missing a Friday.',
                image: { art: 'portrait', alt: 'Owen Hartshorn' },
              },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Since 2011',
            heading: 'Fifteen years in figures',
            items: [
              { title: '420', text: 'Clients, most of them within twenty miles' },
              { title: '11', text: 'People, four of them chartered' },
              { title: '93%', text: 'Of clients still with us after five years' },
              { title: '1', text: 'Late filing penalty, ever' },
            ],
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Memberships',
            heading: 'Qualified and regulated',
            items: [
              { title: 'ICAEW Chartered Accountants' },
              { title: 'Chartered Institute of Taxation' },
              { title: 'HMRC-registered agent' },
              { title: 'Xero Gold Partner' },
              { title: 'AML supervised by ICAEW' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Come and meet us',
            body: 'The kettle is always on at Granby Street, five minutes from the station.',
            buttons: [{ text: 'Book a Free Call', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'contact',
      title: 'Contact',
      route: '/contact',
      description:
        'Book a free twenty-minute call with Ledger & Co, chartered accountants at 58 Granby Street, Leicester. Opening hours, directions and a quote form.',
      sections: [
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Contact',
            heading: 'Book a free call or ask for a quote',
            body: 'Tell us roughly what your business does and what you need. We reply within one working day, and the first call is free and comes with a fixed fee.',
            items: [
              { icon: 'map', title: 'Office', text: '58 Granby Street, Leicester LE1 1DH' },
              {
                icon: 'clock',
                title: 'Open',
                text: 'Monday to Friday 8:30am to 5:30pm, Saturdays in January',
              },
              { icon: 'phone', title: 'Phone', text: '01632 960 715' },
              { icon: 'mail', title: 'Email', text: 'hello@ledgerandco.co.uk' },
            ],
            image: {
              art: 'arches',
              alt: 'The door to the office beside the shopfront on Granby Street',
            },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Jas Kaur' },
              { title: 'Email', meta: 'email', text: 'you@business.co.uk' },
              {
                title: 'Business type',
                meta: 'select',
                text: 'Sole trader, limited company, partnership',
              },
              { title: 'Rough turnover', meta: 'text', text: 'For example £60,000' },
              {
                title: 'What you need',
                meta: 'textarea',
                text: 'Accounts, tax, VAT, payroll, or all of it',
              },
            ],
            buttons: [
              { text: 'Email Us', link: email },
              { text: 'Call 01632 960 715', link: phone },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before the call',
            heading: 'Useful to have to hand',
            items: [
              {
                title: 'What should I bring to the first call?',
                text: 'Nothing, really. A rough idea of your turnover and whether you are VAT registered is enough to give you a price.',
              },
              {
                title: 'Do I need to come into the office?',
                text: 'No. Most clients never do, though you are always welcome. We work just as well by phone and video.',
              },
              {
                title: 'Do you take clients outside Leicester?',
                text: 'Yes, anywhere in the UK, though most of our clients are in Leicestershire and Rutland.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Self Assessment deadline: 31 January',
            body: 'Send us your records by 31 December and we guarantee your return is filed on time.',
            buttons: [{ text: 'Email Your Records', link: email }],
          },
        },
      ],
    },
  ],
};
