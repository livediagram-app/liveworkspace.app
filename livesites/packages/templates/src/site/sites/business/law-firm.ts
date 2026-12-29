// A high-street law firm in Chester (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'enquiries@hartleyrowe.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960342' };

export const LAW_FIRM_SITE: SiteTemplate = {
  id: 'law-firm',
  name: 'Hartley Rowe Solicitors',
  label: 'Solicitors',
  blurb:
    'A high-street law firm with its legal services, fixed fees for conveyancing, wills and probate, its solicitors and contact.',
  category: 'Business',
  keywords: [
    'solicitor',
    'solicitors',
    'law firm',
    'conveyancing',
    'wills',
    'probate',
    'family law',
    'lawyer',
  ],
  theme: templateTheme({
    type: themeType('eb-garamond', 'source-serif-4', 600, 1.333, {
      headingTracking: -0.005,
      baseSize: 18,
    }),
    palette: {
      background: '#faf7f2',
      surface: '#f0e9df',
      text: '#1f1a17',
      muted: '#5a4f48',
      accent: '#7a1f2b',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#1a1214',
      surface: '#261b1e',
      text: '#f1e9e2',
      muted: '#c0b1a9',
      accent: '#e0939e',
      'accent-ink': '#1a1214',
    },
    shape: 'square',
    motion: 'none',
  }),
  look: 'Chancery Claret',
  description:
    'Hartley Rowe Solicitors in Chester: conveyancing, wills, lasting powers of attorney, probate, family and employment law, with fixed fees published in full.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Hartley Rowe Solicitors',
      buttons: [
        { text: 'Call 01632 960 342', link: phone },
        { text: 'Get a Quote', link: pageLink('contact') },
      ],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Hartley Rowe Solicitors',
      body: 'Solicitors on Watergate Street since 1974, for the moments in life that need getting right.',
      note: '© 2026 Hartley Rowe LLP, a limited liability partnership registered in England and Wales (OC318274). Authorised and regulated by the Solicitors Regulation Authority, SRA number 612984.',
      items: [
        { title: 'Office', text: '17 Watergate Street\nChester CH1 2LB' },
        { title: 'Open', text: 'Monday to Friday\n9am to 5:15pm' },
        { title: 'Contact', text: '01632 960 342\nenquiries@hartleyrowe.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Hartley Rowe Solicitors on Watergate Street, Chester: buying and selling homes, wills and powers of attorney, probate, family and employment law, with fixed fees you can read before you call.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Solicitors in Chester since 1974',
            heading: 'Clear legal advice, at a fixed fee, from people you can meet.',
            body: 'We help families and local businesses across Cheshire and North Wales buy homes, plan ahead, settle estates and resolve disputes. You will always know who is handling your matter and what it will cost.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('contact') },
              { text: 'See Our Fees', link: pageLink('fees') },
            ],
            image: {
              art: 'stack',
              alt: 'The firm’s Georgian door and brass plate on Watergate Street',
            },
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'How we can help',
            heading: 'For the moments that need a solicitor',
            body: 'Most of our clients come to us for one of these, and stay with us for the next.',
            items: [
              {
                icon: 'home',
                title: 'Buying and selling',
                text: 'Residential conveyancing, remortgages, transfers of equity and new builds.',
              },
              {
                icon: 'pen',
                title: 'Wills and powers of attorney',
                text: 'Wills, trusts and lasting powers of attorney, with home visits where needed.',
              },
              {
                icon: 'book',
                title: 'Probate and estates',
                text: 'Applying for the grant, dealing with the bank and the taxman, and sharing the estate.',
              },
              {
                icon: 'heart',
                title: 'Family',
                text: 'Divorce, finances and arrangements for children, by agreement wherever we can.',
              },
              {
                icon: 'briefcase',
                title: 'Employment',
                text: 'Settlement agreements and unfair dismissal, for employees and small employers.',
              },
              {
                icon: 'shield',
                title: 'Disputes',
                text: 'Boundary, inheritance and contract disputes, settled before court where possible.',
              },
            ],
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'In Chester since 1974',
            heading: 'A local firm, for the long run',
            items: [
              { title: '52', text: 'Years on Watergate Street' },
              { title: '640', text: 'Home moves completed last year' },
              { title: '4.9', text: 'Average review score from clients' },
              { title: '14', text: 'Solicitors and legal executives' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'From our clients',
            heading: 'What people say after their matter is closed',
            items: [
              {
                text: 'Harriet explained every step of Mum’s estate in plain English, and phoned before I had to chase. I could not have asked for more care.',
                title: 'Gwen Probert',
                meta: 'Probate, Hoole',
              },
              {
                text: 'The fee they quoted was the fee we paid, to the penny. Our purchase completed in nine weeks.',
                title: 'Daniel and Aisha Morley',
                meta: 'Purchase, Upton',
              },
              {
                text: 'A difficult settlement agreement handled quickly and calmly. I felt properly looked after.',
                title: 'Simon Leckie',
                meta: 'Employment, Ellesmere Port',
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Accreditations',
            heading: 'Held to the standards of our profession',
            items: [
              { title: 'Conveyancing Quality Scheme' },
              { title: 'Lexcel Accredited' },
              { title: 'Resolution Members' },
              { title: 'STEP Practitioners' },
              { title: 'Dementia Friendly' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Moving, planning ahead or dealing with a loss?',
            body: 'Call us or send a few details. We will give you a written fixed-fee quote, usually the same day.',
            buttons: [
              { text: 'Get a Quote', link: pageLink('contact') },
              { text: 'Call 01632 960 342', link: phone },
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
        'Legal services from Hartley Rowe in Chester: residential conveyancing, wills, lasting powers of attorney, probate, family, employment and dispute resolution.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Our services',
            heading: 'Practical help with the law, from the first call to the final letter.',
            body: 'We are a general practice, which means one firm for your home, your family and your affairs. Where a matter needs a specialist we do not have, we will say so and refer you to one we trust.',
            buttons: [
              { text: 'See Our Fees', link: pageLink('fees') },
              { text: 'Meet Our People', link: pageLink('people') },
            ],
            image: { art: 'stack', alt: 'Deeds tied with pink legal tape on a solicitor’s desk' },
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Property',
            heading: 'Buying, selling and remortgaging',
            body: 'Our conveyancing team handles around twelve moves a week in Chester, Wrexham and the villages between. You will have one named lawyer and a direct line.',
            items: [
              {
                icon: 'home',
                title: 'Purchases and sales',
                text: 'Freehold and leasehold, chains and first homes, with weekly updates by email.',
              },
              {
                icon: 'layers',
                title: 'New builds and shared ownership',
                text: 'We know the local developers’ contracts and their deadlines.',
              },
              {
                icon: 'check',
                title: 'Remortgages and transfers',
                text: 'Moving lender, or adding or removing someone from the title.',
              },
            ],
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Private client',
            heading: 'Planning ahead and settling estates',
            body: 'The work our clients thank us for most, often years later.',
            items: [
              {
                icon: 'pen',
                title: 'Wills and trusts',
                text: 'A will written around your family as it really is, including second marriages, children from earlier relationships and property abroad.',
                image: {
                  art: 'portrait',
                  alt: 'A solicitor going through a will with an older couple',
                },
              },
              {
                icon: 'shield',
                title: 'Lasting powers of attorney',
                text: 'For your health and your money, registered with the Office of the Public Guardian, so someone you trust can act if you cannot.',
                image: { art: 'rings', alt: 'Signed power of attorney forms on a table' },
              },
              {
                icon: 'book',
                title: 'Probate and estate administration',
                text: 'We apply for the grant, deal with banks, pensions and HMRC, sell or transfer the house and share the estate, keeping you told at every stage.',
                image: { art: 'arches', alt: 'A quiet meeting room overlooking the Rows' },
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Questions',
            heading: 'What people ask at a first appointment',
            items: [
              {
                title: 'Do you offer a free first meeting?',
                text: 'Yes, a free 30-minute appointment for wills, probate, family and employment, in person or by video.',
              },
              {
                title: 'Can you visit me at home or in hospital?',
                text: 'Yes, anywhere within 15 miles of Chester, for wills and powers of attorney, at no extra charge.',
              },
              {
                title: 'Do you offer legal aid?',
                text: 'No, we do not hold a legal aid contract. We can point you to local firms that do.',
              },
              {
                title: 'Can I instruct you if I live further away?',
                text: 'Yes. Much of our conveyancing is done for clients who have moved away, with identity checks done online.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Find out what your matter will cost',
            body: 'Our fees for conveyancing, wills and probate are published in full.',
            buttons: [{ text: 'See Our Fees', link: pageLink('fees') }],
          },
        },
      ],
    },
    {
      key: 'fees',
      title: 'Fees',
      route: '/fees',
      description:
        'Hartley Rowe’s published fees for residential conveyancing, wills, lasting powers of attorney and probate, with disbursements, VAT, key stages and how long each usually takes.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Our fees',
            heading: 'What our most common work costs, before you ask.',
            body: 'We publish these prices as the Solicitors Regulation Authority expects, and because you should be able to compare firms. Every client gets a written quote that matches them. All fees include VAT at 20% unless marked.',
            buttons: [
              { text: 'Get a Written Quote', link: pageLink('contact') },
              { text: 'Call 01632 960 342', link: phone },
            ],
            image: { art: 'grid', alt: 'A fee estimate letter on the firm’s headed paper' },
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Buying a freehold home',
            heading: 'Residential purchase: our legal fee',
            body: 'Our fee depends on the price. Leasehold adds £450 plus VAT, a new build £250 plus VAT. Purchases usually take 8 to 12 weeks from offer to completion.',
            items: [
              {
                title: 'Up to £250,000',
                text: 'Legal fee £950 plus VAT.',
                meta: '£1,140',
                points: ['Searches about £320', 'Land Registry fee £150'],
              },
              {
                title: '£250,001 to £500,000',
                text: 'Legal fee £1,150 plus VAT.',
                meta: '£1,380',
                points: ['Searches about £320', 'Land Registry fee £295'],
              },
              {
                title: '£500,001 to £1m',
                text: 'Legal fee £1,450 plus VAT.',
                meta: '£1,740',
                points: ['Searches about £320', 'Land Registry fee £540'],
              },
            ],
            note: 'Disbursements are paid to others through us and carry no VAT: searches, Land Registry, £8 per name for ID checks and £45 for the bank transfer. Stamp Duty Land Tax is extra and depends on you; ask us to work it out.',
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Wills and powers of attorney',
            heading: 'Fixed fees, including VAT',
            body: 'Prices cover a meeting, drafting, one round of changes and signing with us.',
            items: [
              {
                title: 'Single will',
                meta: '£240',
                text: 'Most wills are ready to sign in two weeks.',
              },
              {
                title: 'Mirror wills for a couple',
                meta: '£360',
                text: 'Two wills that reflect each other.',
              },
              {
                title: 'Will with a property trust',
                meta: '£540',
                text: 'For blended families or care-fee planning.',
              },
              {
                title: 'Lasting power of attorney',
                meta: '£420',
                text: 'Each, plus the £82 Office of the Public Guardian fee.',
              },
              {
                title: 'Both LPAs, health and finance',
                meta: '£720',
                text: 'Plus £164 in registration fees. Registration takes about 16 weeks.',
              },
            ],
          },
        },
        {
          variant: 'pricing.simple',
          content: {
            eyebrow: 'Probate',
            heading: 'Settling an estate',
            body: 'Fees for an estate with one property, up to four bank accounts and no inheritance tax to pay. Most take 6 to 12 months.',
            items: [
              {
                title: 'Grant only',
                meta: '£1,500',
                text: 'We apply for the grant of probate; you collect and share the estate yourself. Plus the £300 court fee.',
              },
              {
                title: 'Full administration',
                meta: '£3,600–£6,000',
                text: 'We do everything: valuations, the grant, banks, HMRC, the house and the final accounts. The range depends on the number of assets and beneficiaries.',
              },
              {
                title: 'Taxable estates',
                meta: '£240 an hour',
                text: 'Where inheritance tax is due or a business is involved, charged by the hour with a written estimate and a cap.',
              },
            ],
          },
        },
        {
          variant: 'text.prose',
          content: {
            eyebrow: 'Who does the work',
            heading: 'Your lawyer, and what is not included',
            body: 'Conveyancing is carried out by Claire Ashworth, a solicitor with 18 years’ experience, and her team of two licensed conveyancers, under the supervision of Robert Hartley. Probate is handled by Harriet Rowe, a STEP-qualified solicitor, and our private client team.\n\nOur fees do not include work if a matter becomes contested, such as a dispute about a will or a defect in a lease that needs separate advice. If anything changes, we tell you in writing before we do any more work.',
            buttons: [{ text: 'Meet Our People', link: pageLink('people') }],
            image: { art: 'portrait', alt: 'Claire Ashworth in the conveyancing office' },
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Fees questions',
            heading: 'What clients ask about cost',
            items: [
              {
                title: 'When do I pay?',
                text: 'For a purchase, £250 on account for searches, the rest before completion. Wills are paid when signed.',
              },
              {
                title: 'What if my sale falls through?',
                text: 'We charge only for work done, capped at half the quoted fee, and never for a matter that falls through in the first week.',
              },
              {
                title: 'Is the quote fixed?',
                text: 'Yes, unless the work turns out different from what we were told, and then we explain why in writing first.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'people',
      title: 'Our People',
      route: '/our-people',
      description:
        'Meet the solicitors, legal executives and conveyancers at Hartley Rowe in Chester, the work each one does and how to reach them directly.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Our people',
            heading: 'Fourteen lawyers, most of whom live within five miles.',
            body: 'You will be looked after by a named person from your first call, with a direct line and an email address that reaches them, not a call centre.',
            buttons: [
              { text: 'Contact the Office', link: pageLink('contact') },
              { text: 'Our Services', link: pageLink('services') },
            ],
            image: {
              art: 'arches',
              alt: 'The firm’s partners on the steps of the Watergate Street office',
            },
          },
        },
        {
          variant: 'team.feature',
          content: {
            eyebrow: 'The partners',
            heading: 'Who leads each team',
            body: 'Every matter is supervised by one of our four partners.',
            items: [
              {
                title: 'Robert Hartley',
                meta: 'Senior partner, property',
                text: 'Admitted in 1996, Robert joined the firm his father founded and has led its property team for twenty years. He sits on the Cheshire Law Society committee.',
                image: { art: 'portrait', alt: 'Robert Hartley, senior partner' },
              },
              {
                title: 'Harriet Rowe',
                meta: 'Partner, wills and probate',
                text: 'A full member of STEP and a Dementia Friend.',
                image: { art: 'portrait', alt: 'Harriet Rowe' },
              },
              {
                title: 'Imran Qureshi',
                meta: 'Partner, family',
                text: 'A Resolution-accredited specialist and trained mediator.',
                image: { art: 'portrait', alt: 'Imran Qureshi' },
              },
              {
                title: 'Bethan Lloyd',
                meta: 'Partner, employment and disputes',
                text: 'Acts for employees and for small employers across North Wales.',
                image: { art: 'portrait', alt: 'Bethan Lloyd' },
              },
            ],
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'The teams',
            heading: 'Solicitors, legal executives and conveyancers',
            body: 'Direct lines are on every letter we send you.',
            items: [
              {
                title: 'Claire Ashworth',
                meta: 'Solicitor, conveyancing',
                text: '18 years in residential property.',
                image: { art: 'portrait' },
              },
              {
                title: 'Gareth Pugh',
                meta: 'Licensed conveyancer',
                text: 'New builds and shared ownership.',
                image: { art: 'portrait' },
              },
              {
                title: 'Niamh Corrigan',
                meta: 'Chartered legal executive, private client',
                text: 'Wills, LPAs and home visits.',
                image: { art: 'portrait' },
              },
              {
                title: 'Joseph Adebayo',
                meta: 'Solicitor, family',
                text: 'Children arrangements and finances.',
                image: { art: 'portrait' },
              },
              {
                title: 'Laura Whitby',
                meta: 'Trainee solicitor',
                text: 'Currently in the probate seat.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'How we work',
            heading: 'Harriet Rowe, partner',
            body: 'Most people see a solicitor two or three times in their life, usually on a hard day. Our job is to make that day a little easier.',
            buttons: [],
            image: { art: 'portrait', alt: 'Harriet Rowe at her desk' },
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Speak to the right person first time',
            body: 'Tell us what you need and we will put you straight through to the lawyer who handles it.',
            buttons: [
              { text: 'Call 01632 960 342', link: phone },
              { text: 'Send an Enquiry', link: pageLink('contact') },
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
        'Contact Hartley Rowe Solicitors at 17 Watergate Street, Chester. Opening hours, parking, home visits, a quote form and how to make a complaint.',
      sections: [
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Contact us',
            heading: 'Ask for a quote or an appointment',
            body: 'Tell us briefly what you need. We reply the same working day with a quote or a time to talk, and we never pass your details to anyone else.',
            items: [
              { icon: 'map', title: 'Office', text: '17 Watergate Street, Chester CH1 2LB' },
              { icon: 'clock', title: 'Open', text: 'Monday to Friday, 9am to 5:15pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 342' },
              { icon: 'mail', title: 'Email', text: 'enquiries@hartleyrowe.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Mary Davies' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Phone', meta: 'text', text: 'A number we can reach you on' },
              {
                title: 'What it is about',
                meta: 'select',
                text: 'Buying, selling, a will, probate, family, employment',
              },
              {
                title: 'A few details',
                meta: 'textarea',
                text: 'For a move, the price and whether it is freehold or leasehold',
              },
            ],
            buttons: [{ text: 'Send My Enquiry' }],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Visiting us',
            heading: 'Getting to the office',
            body: 'We are inside the city walls, a few doors from the Watergate.',
            items: [
              {
                icon: 'car',
                title: 'Parking',
                text: 'Two client spaces behind the office off Weaver Street; ask when you book.',
              },
              {
                icon: 'compass',
                title: 'By train or bus',
                text: 'Fifteen minutes’ walk from Chester station, or the City Rail Link bus to the Town Hall.',
              },
              {
                icon: 'users',
                title: 'Step-free access',
                text: 'A ground-floor meeting room with level access and a hearing loop.',
              },
              {
                icon: 'home',
                title: 'Home visits',
                text: 'For wills and LPAs within 15 miles, if coming in is difficult.',
              },
            ],
          },
        },
        {
          variant: 'text.letter',
          content: {
            eyebrow: 'If something goes wrong',
            heading: 'Our complaints procedure',
            body: 'We want to hear if you are unhappy with our service or our bill. Please write to Robert Hartley, our complaints partner, at the office or by email. We will acknowledge your complaint within three working days and give you our full answer within eight weeks.\n\nIf you are still not satisfied, you can ask the Legal Ombudsman to look into it, normally within six months of our final answer. If you are concerned about our behaviour, you can raise it with the Solicitors Regulation Authority.',
            buttons: [{ text: 'Email the Complaints Partner', link: email }],
            image: { art: 'stack', alt: 'Headed letter paper on a desk' },
          },
        },
      ],
    },
  ],
};
