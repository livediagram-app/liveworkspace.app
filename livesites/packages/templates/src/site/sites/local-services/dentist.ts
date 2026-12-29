// A family dental practice (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960630' };
const email = { kind: 'email' as const, email: 'reception@riversidedental.co.uk' };

export const DENTIST_SITE: SiteTemplate = {
  id: 'dentist',
  name: 'Riverside Dental',
  label: 'Dental practice',
  blurb:
    'A family dental practice with its treatments, fees and care plans, the dentists, and a page for new patients.',
  category: 'Local Services',
  keywords: [
    'dentist',
    'dental practice',
    'orthodontics',
    'hygienist',
    'teeth whitening',
    'invisalign',
    'emergency dentist',
    'clinic',
  ],
  theme: templateTheme({
    type: themeType('plus-jakarta-sans', 'plus-jakarta-sans', 600, 1.25, {
      headingTracking: -0.02,
      baseSize: 17,
    }),
    palette: {
      background: '#f6fbfb',
      surface: '#ffffff',
      text: '#0c2a2e',
      muted: '#4a6467',
      accent: '#087481',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#0a1c1f',
      surface: '#11282c',
      text: '#e5f3f3',
      muted: '#9cbcbe',
      accent: '#4ec3c8',
      'accent-ink': '#04191c',
    },
    shape: 'round',
    motion: 'calm',
  }),
  look: 'Clinic Teal',
  description:
    'Riverside Dental is a family dental practice on the Exeter quayside: check-ups, hygiene, white fillings, Invisalign, implants and same-day emergency appointments.',
  header: {
    variant: 'header.split',
    content: {
      brand: 'Riverside Dental',
      buttons: [{ text: 'Book an Appointment', link: pageLink('new-patients') }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Riverside Dental',
      body: 'A family dental practice on Exeter quay, looking after smiles from first teeth onwards since 2004.',
      note: '© 2026 Riverside Dental Exeter Ltd · Registered with the Care Quality Commission · All our dentists are registered with the General Dental Council',
      items: [
        { title: 'Practice', text: '8 Commercial Road, The Quay\nExeter EX2 4AD' },
        {
          title: 'Opening Hours',
          text: 'Monday to Thursday 8am to 7pm\nFriday 8am to 5pm\nAlternate Saturdays 9am to 1pm',
        },
        { title: 'Contact', text: '01632 960 630\nreception@riversidedental.co.uk' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'A friendly family dentist on Exeter quay. Check-ups, hygiene, white fillings, Invisalign and same-day emergency appointments. Open until 7pm four days a week.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Family dentistry on Exeter quay',
            heading: 'Gentle dental care, and a little more time for you.',
            body: 'Our check-ups are thirty minutes, not ten, so there is time to explain what we see and answer your questions. We welcome new patients of every age, including the nervous ones.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('new-patients') },
              { text: 'Our Fees', link: pageLink('fees') },
            ],
            image: {
              art: 'rings',
              alt: 'A bright treatment room with a window looking out over the River Exe',
            },
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Registered, inspected and trusted',
            items: [
              { title: 'General Dental Council registered' },
              { title: 'CQC rated Good' },
              { title: 'BDA Good Practice' },
              { title: 'Invisalign Gold Provider' },
              { title: 'NHS care for children' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Treatments',
            heading: 'Everything most families need, under one roof',
            body: 'From a child’s first visit to replacing a missing tooth, with prices on our website before you book.',
            items: [
              {
                icon: 'check',
                title: 'Check-ups and hygiene',
                text: 'Thirty-minute examinations and forty-minute hygienist visits.',
              },
              {
                icon: 'sparkles',
                title: 'White fillings',
                text: 'Tooth-coloured fillings as standard, no mercury, matched to your tooth.',
              },
              {
                icon: 'heart',
                title: 'Children',
                text: 'Free NHS care for under-18s, with stickers, patience and a ceiling to count fish on.',
              },
              {
                icon: 'layers',
                title: 'Invisalign',
                text: 'Clear aligners planned by Dr Shah, with a free first consultation.',
              },
              {
                icon: 'shield',
                title: 'Implants and crowns',
                text: 'Lasting replacements for missing and broken teeth.',
              },
              {
                icon: 'zap',
                title: 'Emergencies',
                text: 'Same-day appointments kept free every morning for pain and breakages.',
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Nervous of the dentist?',
            heading: 'You are not alone, and you are in good hands.',
            body: 'About one in three of our patients tells us they are anxious. We start with a chat in a room without a chair, agree a signal to stop, and never do anything you have not agreed to.\n\nFor longer treatments we offer conscious sedation with Dr Marsh, who has been trained in it for twelve years.',
            buttons: [{ text: 'Talk to Us First', link: call }],
            image: {
              art: 'blob',
              alt: 'A dentist talking calmly with a patient in the consultation room before treatment',
            },
          },
        },
        {
          variant: 'stats.cards',
          content: {
            eyebrow: 'Since 2004',
            heading: 'Riverside in numbers',
            items: [
              { title: '9,400', text: 'Patients registered' },
              { title: '30 min', text: 'Every check-up' },
              { title: '4.9', text: 'Google rating from 1,100 reviews' },
              { title: 'Same day', text: 'Emergency appointments' },
            ],
          },
        },
        {
          variant: 'testimonials.single',
          content: {
            eyebrow: 'From a patient',
            heading: 'Twenty years of avoiding the dentist',
            items: [
              {
                text: 'I had not been to a dentist since school. Dr Marsh took it one step at a time, let me stop whenever I wanted, and after six visits I can smile in photos again.',
                title: 'Steve Partridge',
                meta: 'Patient since 2024, Heavitree',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Reach us',
            heading: 'We are here until 7pm',
            body: 'Ring reception for anything at all. Out of hours, our answerphone gives the number for urgent care.',
            note: 'Out of hours dental pain: call NHS 111, who will arrange urgent care near you.',
            items: [
              { icon: 'phone', title: 'Reception', text: '01632 960 630' },
              { icon: 'mail', title: 'Email', text: 'reception@riversidedental.co.uk' },
              {
                icon: 'map',
                title: 'Practice',
                text: '8 Commercial Road, The Quay, Exeter EX2 4AD',
              },
              {
                icon: 'clock',
                title: 'Hours',
                text: 'Monday to Thursday 8am to 7pm, Friday 8am to 5pm, alternate Saturdays 9am to 1pm',
              },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Message', meta: 'textarea', text: 'How can we help?' },
            ],
            buttons: [{ text: 'Call Reception', link: call }],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'New patients welcome, of every age.',
            body: 'Book your first check-up online or by phone. Most new patients are seen within two weeks.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('new-patients') },
              { text: 'Meet the Team', link: pageLink('team') },
            ],
          },
        },
      ],
    },
    {
      key: 'treatments',
      title: 'Treatments',
      route: '/treatments',
      description:
        'Dental treatments at Riverside Dental, Exeter: check-ups, hygiene, fillings, root canals, crowns, implants, Invisalign, whitening, sedation and children’s dentistry.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Treatments',
            heading: 'Healthy teeth first, then the ones you want.',
            body: 'We always start with prevention. If you need treatment, you will get a written plan with every option, its cost and what happens if you leave it, so you can choose.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('new-patients') },
              { text: 'See Fees', link: pageLink('fees') },
            ],
            image: {
              art: 'rings',
              alt: 'A hygienist showing a patient their teeth on a screen with an intraoral camera',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'General dentistry',
            heading: 'Keeping your teeth for life',
            body: 'The everyday care most of our patients need, with the time to do it properly.',
            items: [
              {
                icon: 'check',
                title: 'Check-ups',
                text: 'A thorough look at your teeth, gums, mouth and jaw, X-rays when needed, and a screening for mouth cancer every time. Most people need one every six to twelve months.',
                image: {
                  art: 'sun',
                  alt: 'A dentist examining a patient under a soft overhead light',
                },
              },
              {
                icon: 'sparkles',
                title: 'Hygiene',
                text: 'Our two hygienists clean beneath the gum line with gentle ultrasonic tools and show you exactly where your brush is missing. Forty minutes, never rushed.',
                image: {
                  art: 'waves',
                  alt: 'A hygienist demonstrating interdental brushes on a model',
                },
              },
              {
                icon: 'shield',
                title: 'Fillings, root canals and crowns',
                text: 'White fillings bonded to your tooth, root canals done under a microscope, and crowns made by a lab in Exeter we have used for fifteen years.',
                image: {
                  art: 'grid',
                  alt: 'A porcelain crown on a shade guide beside a tooth model',
                },
              },
            ],
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Cosmetic and restorative',
            heading: 'Straighter, whiter, complete',
            body: 'Every one starts with a free twenty-minute consultation so you can see what is possible before you spend a penny.',
            items: [
              {
                title: 'Invisalign clear aligners',
                meta: 'From £2,900 · 6 to 18 months',
                text: 'Near-invisible aligners, changed every week, with a 3D scan that shows your finished smile before you start.',
                image: { art: 'blob', alt: 'A clear aligner held between finger and thumb' },
              },
              {
                title: 'Teeth whitening',
                meta: '£350 · 2 weeks',
                text: 'Custom-fitted trays and gentle gel you wear at home, supervised by your dentist.',
                image: { art: 'sun', alt: 'A whitening tray in its case beside a shade guide' },
              },
              {
                title: 'Dental implants',
                meta: 'From £2,400 · 3 to 6 months',
                text: 'A titanium root and a porcelain crown that looks, feels and works like your own tooth.',
                image: { art: 'stack', alt: 'A model showing an implant beneath a crown' },
              },
              {
                title: 'Composite bonding',
                meta: 'From £220 a tooth · 1 visit',
                text: 'Chips, gaps and uneven edges reshaped with tooth-coloured resin in a single appointment.',
                image: { art: 'rings', alt: 'Before and after of a chipped front tooth repaired' },
              },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Children',
            heading: 'A first visit by their first birthday.',
            body: 'Children under 18 are seen free on the NHS here, and we recommend coming when the first tooth appears. Early visits are mostly a ride in the chair and a look in the mirror, so the dentist becomes ordinary.\n\nWe apply fluoride varnish from age three and fissure sealants on new adult molars, both free for children.',
            buttons: [{ text: 'Register Your Child', link: pageLink('new-patients') }],
            image: {
              art: 'leaf',
              alt: 'A toddler sitting on a parent’s lap in the dental chair, laughing',
            },
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'About treatment',
            items: [
              {
                title: 'Does it hurt?',
                text: 'Very rarely. We use a numbing gel before every injection and wait until you are completely numb before starting.',
              },
              {
                title: 'Do you see NHS adults?',
                text: 'Our NHS list for adults is full, but we see children on the NHS and adults privately, or on one of our care plans.',
              },
              {
                title: 'I have broken a tooth. What now?',
                text: 'Ring us at 8am. We keep slots free every morning for emergencies, for registered and new patients.',
              },
              {
                title: 'Can I have sedation?',
                text: 'Yes, for longer or more worrying treatments. You will need someone to take you home afterwards.',
              },
              {
                title: 'Do you do implants yourselves?',
                text: 'Dr Okoro places implants here at the practice, so you never have to travel for treatment.',
              },
              {
                title: 'Is whitening safe?',
                text: 'When a dentist supervises it, yes. By law only dentists can provide it in the UK.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Wondering what is possible?',
            body: 'Book a free cosmetic consultation and leave with a plan and a price.',
            buttons: [{ text: 'Book an Appointment', link: pageLink('new-patients') }],
          },
        },
      ],
    },
    {
      key: 'fees',
      title: 'Fees',
      route: '/fees',
      description:
        'Riverside Dental fees: monthly care plans from £15.50, private check-ups, hygiene, fillings, crowns, root canals and implants, and 0% finance on larger treatments.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Fees',
            heading: 'Know what it costs before you sit down.',
            body: 'You get a written estimate before any treatment. Most of our adult patients join a care plan, which spreads routine care into a fixed monthly payment.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('new-patients') },
              { text: 'Ask a Question', link: email },
            ],
            image: {
              art: 'grid',
              alt: 'A written treatment plan with costs, handed across the reception desk',
            },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Riverside Care plans',
            heading: 'Routine care for a monthly fee',
            body: 'Every plan includes worldwide dental emergency cover and 10% off any treatment. Cancel with a month’s notice.',
            note: 'An initial examination (£65) is needed before joining. Prices per adult, paid by direct debit.',
            items: [
              {
                title: 'Essential',
                meta: '£15.50 a month',
                text: 'For healthy mouths.',
                points: ['Two check-ups a year', 'One hygiene visit', 'X-rays as needed'],
                button: { text: 'Join Essential', link: pageLink('new-patients') },
              },
              {
                title: 'Complete',
                meta: '£23.50 a month',
                text: 'Our most chosen plan.',
                points: [
                  'Two check-ups a year',
                  'Two hygiene visits',
                  'X-rays as needed',
                  'Emergency appointments included',
                ],
                button: { text: 'Join Complete', link: pageLink('new-patients') },
              },
              {
                title: 'Gum Health',
                meta: '£31 a month',
                text: 'For gum disease.',
                points: ['Two check-ups a year', 'Four hygiene visits', 'Gum charting every visit'],
                button: { text: 'Join Gum Health', link: pageLink('new-patients') },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Private fees',
            heading: 'Treatment prices',
            body: 'For patients not on a plan. Plan members save 10% on everything below.',
            note: 'Children under 18 are seen on the NHS free of charge.',
            items: [
              {
                title: 'New patient examination',
                meta: '£65',
                text: 'Forty minutes, with X-rays and a written plan.',
              },
              { title: 'Check-up', meta: '£52', text: 'Thirty minutes.' },
              { title: 'Hygienist visit', meta: '£72', text: 'Forty minutes.' },
              { title: 'Emergency appointment', meta: '£75', text: 'Assessment and pain relief.' },
              { title: 'White filling', meta: 'from £125', text: 'Depending on size.' },
              {
                title: 'Root canal, front or back tooth',
                meta: '£380 to £720',
                text: 'Under a microscope.',
              },
              { title: 'Porcelain crown', meta: '£650', text: 'Made in Exeter.' },
              {
                title: 'Implant with crown',
                meta: 'from £2,400',
                text: 'Including the consultation and scans.',
              },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Paying',
            heading: 'Questions about money',
            body: 'Our practice manager, Helen, is happy to talk through any estimate with you.',
            buttons: [{ text: 'Email Helen', link: email }],
            items: [
              {
                title: 'Can I spread the cost?',
                text: 'Treatments over £500 can be paid over 12 months at 0%, or up to five years with interest, subject to status.',
              },
              {
                title: 'Do you take dental insurance?',
                text: 'Yes. We give you an itemised receipt to claim back from your insurer.',
              },
              {
                title: 'What if I miss an appointment?',
                text: 'Please give us 24 hours’ notice. Otherwise we charge £30 for a check-up or £60 for longer treatment.',
              },
              {
                title: 'Do prices change?',
                text: 'Once a year in April. Your written estimate is held for six months.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Not sure which plan suits you?',
            body: 'Your dentist will recommend one at your first examination.',
            buttons: [{ text: 'Book an Appointment', link: pageLink('new-patients') }],
          },
        },
      ],
    },
    {
      key: 'team',
      title: 'Our Team',
      route: '/team',
      description:
        'Meet the dentists, hygienists and nurses at Riverside Dental in Exeter, with their qualifications and GDC registration numbers, and what each one specialises in.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Our team',
            heading: 'Fourteen people who like looking after teeth.',
            body: 'Our dentists and hygienists are all registered with the General Dental Council. Most of us have worked here for over a decade, so you will see the same faces year after year.',
            buttons: [
              { text: 'Book an Appointment', link: pageLink('new-patients') },
              { text: 'Our Treatments', link: pageLink('treatments') },
            ],
            image: {
              art: 'portrait',
              alt: 'The Riverside Dental team outside the practice on the quay',
            },
          },
        },
        {
          variant: 'team.circles',
          content: {
            eyebrow: 'Dentists',
            heading: 'The dentists',
            body: 'GDC numbers are listed so you can check any of us on the register.',
            items: [
              {
                title: 'Dr Clare Marsh',
                meta: 'Principal dentist · BDS (Bristol) · GDC 71842',
                text: 'Nervous patients and sedation.',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Ravi Shah',
                meta: 'Dentist · BDS (King’s) · GDC 103557',
                text: 'Invisalign and composite bonding.',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Ngozi Okoro',
                meta: 'Dentist · BDS, MJDF · GDC 158204',
                text: 'Implants and crowns.',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Tom Pengelly',
                meta: 'Dentist · BDS (Plymouth) · GDC 249016',
                text: 'Children and families.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'team.list',
          content: {
            eyebrow: 'Hygiene and nursing',
            heading: 'The rest of the team',
            body: 'The people you will see most, and the ones who remember your children’s names.',
            items: [
              {
                title: 'Becky Hammond',
                meta: 'Dental hygienist · GDC 5917',
                text: 'With us since 2009.',
                image: { art: 'portrait' },
              },
              {
                title: 'Ollie Trent',
                meta: 'Dental hygienist · GDC 289133',
                text: 'Gum health.',
                image: { art: 'portrait' },
              },
              {
                title: 'Helen Ashworth',
                meta: 'Practice manager',
                text: 'Fees, plans and finance.',
                image: { art: 'portrait' },
              },
              {
                title: 'Jade Kowalski',
                meta: 'Lead dental nurse · GDC 214470',
                text: 'Sedation trained.',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'Patients',
            heading: 'What patients say about the team',
            items: [
              {
                text: 'Dr Pengelly turned my son from screaming in the waiting room to asking when he can go back. Genuinely life-changing for us.',
                title: 'Megan Lowry',
                meta: 'Parent, St Thomas',
                image: { art: 'portrait' },
              },
              {
                text: 'Becky has cleaned my teeth for fifteen years. She is gentle, funny and honest about my flossing.',
                title: 'John Westcott',
                meta: 'Patient since 2011',
                image: { art: 'portrait' },
              },
              {
                text: 'My Invisalign with Dr Shah took nine months. He showed me the finished result on a screen on day one, and it came out exactly like that.',
                title: 'Priya Nair',
                meta: 'Invisalign, 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Want to see someone in particular?',
            body: 'Ask for them by name when you book, and we will keep you with them.',
            buttons: [{ text: 'Book an Appointment', link: pageLink('new-patients') }],
            image: {
              art: 'portrait',
              alt: 'Dr Clare Marsh at the reception desk, chatting with a patient',
            },
          },
        },
      ],
    },
    {
      key: 'new-patients',
      title: 'New Patients',
      route: '/new-patients',
      description:
        'Join Riverside Dental in Exeter. Register as a new patient online, see what happens at your first visit, and find parking and access details for the practice.',
      sections: [
        {
          variant: 'hero.cover',
          content: {
            eyebrow: 'New patients',
            heading: 'Joining us is easy, and the first visit is unhurried.',
            body: 'Fill in the form and reception will ring you within one working day to find a time. Most new patients are seen within two weeks.',
            buttons: [
              { text: 'Call Reception', link: call },
              { text: 'See Fees', link: pageLink('fees') },
            ],
            image: {
              art: 'arches',
              alt: 'The practice’s front door on the quay, with step-free access and a ramp',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Your first visit',
            heading: 'What happens, and how long it takes',
            body: 'Allow forty minutes. Bring a list of any medicines you take.',
            items: [
              {
                title: 'A chat',
                text: 'About your teeth, your health and anything that worries you.',
              },
              {
                title: 'A full examination',
                text: 'Teeth, gums, mouth cancer screening and X-rays if they are needed.',
              },
              {
                title: 'Your plan',
                text: 'A written plan with options and prices. Nothing is booked until you decide.',
              },
              {
                title: 'Your care plan',
                text: 'If you would like one, we set it up before you leave.',
              },
            ],
          },
        },
        {
          variant: 'contact.split',
          content: {
            eyebrow: 'Register',
            heading: 'Ask to join the practice',
            body: 'One form per person. For a family, list everyone in the notes and we will book you together.',
            note: 'Your details are kept securely and used only to arrange your care, in line with our privacy notice.',
            items: [
              { icon: 'phone', title: 'Reception', text: '01632 960 630' },
              { icon: 'mail', title: 'Email', text: 'reception@riversidedental.co.uk' },
              {
                icon: 'map',
                title: 'Parking',
                text: 'Two disabled bays at the door; Haven Road car park is three minutes away.',
              },
            ],
            fields: [
              { title: 'Full name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Date of birth', meta: 'text', text: 'DD/MM/YYYY' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Phone', meta: 'text', text: '07700 900 274' },
              {
                title: 'Private or NHS (under 18)?',
                meta: 'text',
                text: 'Private, care plan or NHS child',
              },
              { title: 'Preferred days', meta: 'text', text: 'Weekday evenings' },
              {
                title: 'Anything we should know?',
                meta: 'textarea',
                text: 'Nerves, pain, family members to book in, access needs',
              },
            ],
            buttons: [{ text: 'Send Registration' }],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'New patient questions',
            heading: 'Before your first visit',
            items: [
              {
                title: 'Are you taking NHS patients?',
                text: 'For children under 18, yes. Our adult NHS list is full, so adults join us privately or on a care plan.',
              },
              {
                title: 'Is the practice accessible?',
                text: 'Yes. Step-free entry, two ground-floor treatment rooms, an accessible toilet and a hearing loop at reception.',
              },
              {
                title: 'I am in pain now. Can I still register?',
                text: 'Yes. Ring at 8am and we will see you as an emergency the same day, then register you afterwards.',
              },
            ],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Toothache or a broken tooth?',
            body: 'Ring at 8am for a same-day emergency slot. New patients welcome.',
            buttons: [{ text: 'Call 01632 960 630', link: call }],
          },
        },
      ],
    },
  ],
};
