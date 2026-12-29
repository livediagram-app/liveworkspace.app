// A small-animal veterinary practice (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const call = { kind: 'url' as const, url: 'tel:01632960745' };
const emergency = { kind: 'url' as const, url: 'tel:01632960999' };
const email = { kind: 'email' as const, email: 'hello@hollybankvets.co.uk' };

export const VET_SITE: SiteTemplate = {
  id: 'vet',
  name: 'Hollybank Vets',
  label: 'Vet practice',
  blurb:
    'A small-animal vet with its services and fees, a monthly pet health plan, the vets and nurses, and what to do in an emergency.',
  category: 'Local Services',
  keywords: [
    'vet',
    'veterinary',
    'vets',
    'pet health plan',
    'dog',
    'cat',
    'emergency vet',
    'vaccinations',
  ],
  theme: templateTheme({
    type: themeType('fraunces', 'manrope', 600, 1.3, { headingTracking: -0.015, baseSize: 17 }),
    palette: {
      background: '#fbf5ea',
      surface: '#fffdf8',
      text: '#1f2a1c',
      muted: '#56604c',
      accent: '#2e6a39',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#151b13',
      surface: '#1e261b',
      text: '#f3efe3',
      muted: '#b5b9a6',
      accent: '#8fc781',
      'accent-ink': '#0e1a0c',
    },
    shape: 'round',
    motion: 'lively',
  }),
  look: 'Holly & Oat',
  description:
    'Hollybank Vets is an RCVS-accredited small-animal practice in Nether Edge, Sheffield, caring for dogs, cats, rabbits and small pets, with a pet health plan from £14.50 a month.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Hollybank Vets',
      buttons: [{ text: 'Book an Appointment', link: call }],
    },
  },
  footer: {
    variant: 'footer.centred',
    content: {
      brand: 'Hollybank Vets',
      body: 'Caring for the dogs, cats and rabbits of south-west Sheffield since 1997.',
      note: '© 2026 Hollybank Veterinary Practice Ltd · RCVS Accredited Practice · Our vets are members of the Royal College of Veterinary Surgeons',
      items: [
        { title: 'Practice', text: '62 Hollybank Road, Nether Edge\nSheffield S7 1LP' },
        { title: 'Open', text: 'Monday to Friday 8am to 7pm\nSaturday 9am to 1pm' },
        { title: 'Emergencies', text: '01632 960 999\nAnswered 24 hours a day' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Friendly, RCVS-accredited vets in Nether Edge, Sheffield, for dogs, cats, rabbits and small pets. Appointments six days a week and emergency care 24 hours a day.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Vets for dogs, cats and small pets, Nether Edge',
            heading: 'Unhurried vets who know your pet by name.',
            body: 'We are an independent practice of six vets and nine nurses. Appointments are twenty minutes, the waiting room has a cats-only side, and there is always a biscuit at reception.',
            buttons: [
              { text: 'Book an Appointment', link: call },
              { text: 'Pet Health Plan', link: pageLink('plan') },
            ],
            image: {
              art: 'blob',
              alt: 'A vet kneeling on the consulting room floor to greet a nervous spaniel',
            },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'Recognised for the care we give',
            heading: 'Inspected, accredited and cat friendly',
            items: [
              { title: 'RCVS Accredited Practice' },
              { title: 'ISFM Cat Friendly Clinic, Gold' },
              { title: 'Rabbit Welfare Association listed' },
              { title: 'Fear Free certified nurses' },
              { title: 'Independent since 1997' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What we do',
            heading: 'Everything from first jabs to old age',
            body: 'With our own operating theatre, X-ray, ultrasound and laboratory on site, most pets never need to be referred.',
            items: [
              {
                icon: 'heart',
                title: 'Check-ups and vaccinations',
                text: 'Annual health checks, boosters and a nose-to-tail look over, with time for your questions.',
              },
              {
                icon: 'paw',
                title: 'Puppies and kittens',
                text: 'First vaccines, microchips, worming and a free nurse clinic at four months.',
              },
              {
                icon: 'stethoscope',
                title: 'Surgery',
                text: 'Neutering, lump removals, dentals and orthopaedics in our own theatre.',
              },
              {
                icon: 'shield',
                title: 'Dentistry',
                text: 'Dental X-rays and scale and polish under anaesthetic, with a nurse on the monitor throughout.',
              },
              {
                icon: 'leaf',
                title: 'Rabbits and small pets',
                text: 'Two vets with a special interest in rabbits, guinea pigs and ferrets.',
              },
              {
                icon: 'clock',
                title: 'Senior pets',
                text: 'Free six-monthly senior clinics with a nurse for pets over eight.',
              },
            ],
          },
        },
        {
          variant: 'stats.spotlight',
          content: {
            eyebrow: 'Since 1997',
            heading: 'Hollybank in numbers',
            items: [
              { title: '20 min', text: 'Every consultation, never ten' },
              { title: '7,200', text: 'Pets registered with us' },
              { title: '24 hrs', text: 'Emergency phone line' },
              { title: '4.9', text: 'Google rating from 940 reviews' },
            ],
          },
        },
        {
          variant: 'testimonials.cards',
          content: {
            eyebrow: 'From our clients',
            heading: 'What pet owners say',
            items: [
              {
                text: 'Our old Labrador hated every vet until Hollybank. Dr Kaur sat on the floor with him for five minutes before she touched him. He now pulls me through the door.',
                title: 'Gemma and Biscuit',
                meta: 'Labrador, 13',
                image: { art: 'portrait' },
              },
              {
                text: 'The cats-only waiting room is a miracle. Luna used to howl the whole way through; now she just glares.',
                title: 'Imran Siddiqui',
                meta: 'Cat owner, Sharrow',
                image: { art: 'portrait' },
              },
              {
                text: 'When we had to say goodbye to Pepper, they gave us a quiet room, all the time we needed, and a card two days later. We will never forget it.',
                title: 'The Whitworth family',
                meta: 'Clients since 2008',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'contact.details',
          content: {
            eyebrow: 'Visit us',
            heading: 'On Hollybank Road, with parking at the door',
            body: 'Eight free parking spaces behind the practice. Bus 4 stops opposite.',
            items: [
              {
                icon: 'map',
                title: 'Address',
                text: '62 Hollybank Road, Nether Edge, Sheffield S7 1LP',
              },
              {
                icon: 'clock',
                title: 'Opening hours',
                text: 'Monday to Friday 8am to 7pm, Saturday 9am to 1pm',
              },
              {
                icon: 'phone',
                title: 'Phone',
                text: 'Appointments 01632 960 745\nEmergencies, any time 01632 960 999',
              },
            ],
            image: {
              art: 'arches',
              alt: 'The Hollybank Vets building, a converted Victorian villa with a green front door',
            },
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Message', meta: 'textarea', text: 'Prescriptions, records or a question' },
            ],
            buttons: [{ text: 'Email Reception', link: email }],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Is your pet unwell right now?',
            body: 'Ring us straight away, day or night. A vet will tell you whether to come in.',
            buttons: [{ text: 'Emergency Advice', link: pageLink('emergencies') }],
          },
        },
      ],
    },
    {
      key: 'services',
      title: 'Services',
      route: '/services',
      description:
        'Veterinary services and fees at Hollybank Vets, Sheffield: consultations, vaccinations, neutering, dentals, surgery, X-ray and ultrasound, and care for rabbits and small pets.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Services',
            heading: 'A full hospital, in a house on Hollybank Road.',
            body: 'Behind the front door are two consulting rooms, an operating theatre, digital X-ray, ultrasound, a laboratory and separate wards for dogs, cats and small pets.',
            buttons: [
              { text: 'Book an Appointment', link: call },
              { text: 'Pet Health Plan', link: pageLink('plan') },
            ],
            image: {
              art: 'grid',
              alt: 'A vet nurse preparing the operating theatre, instruments laid out on a green cloth',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Who we see',
            heading: 'Dogs, cats and the smaller ones too',
            body: 'We do not see horses, farm animals or reptiles, but we are happy to recommend vets who do.',
            items: [
              {
                icon: 'paw',
                title: 'Dogs',
                text: 'From puppy vaccinations to cruciate surgery. Our consulting rooms have non-slip floors and a treat jar, and we will weigh your dog any time you pass, free.',
                image: {
                  art: 'portrait',
                  alt: 'A vet listening to a Border Collie’s heart on the consulting table',
                },
              },
              {
                icon: 'heart',
                title: 'Cats',
                text: 'A Gold Cat Friendly Clinic: a cats-only waiting room, a cat ward away from dogs, and nurses who know to let them come out of the basket on their own.',
                image: {
                  art: 'blob',
                  alt: 'A tabby cat peering out of its carrier in the cats-only waiting room',
                },
              },
              {
                icon: 'leaf',
                title: 'Rabbits and small pets',
                text: 'Rabbits, guinea pigs, ferrets and rats, seen by vets who have trained in them. Rabbit-safe anaesthetics and a quiet ward with hay and hides.',
                image: { art: 'leaf', alt: 'A lop-eared rabbit being checked over by a vet nurse' },
              },
            ],
          },
        },
        {
          variant: 'pricing.menu',
          content: {
            eyebrow: 'Fees',
            heading: 'Our everyday fees',
            body: 'Prices include VAT. For surgery and longer treatment, we always give you a written estimate first.',
            note: 'Members of our Pet Health Plan get free consultations and 10% off most treatment.',
            items: [
              { title: 'Consultation with a vet', meta: '£52', text: 'Twenty minutes.' },
              {
                title: 'Nurse clinic',
                meta: '£22',
                text: 'Weight, nails, stitches out and advice.',
              },
              {
                title: 'Annual booster, dog or cat',
                meta: '£64',
                text: 'Including a full health check.',
              },
              {
                title: 'Puppy or kitten first course',
                meta: '£98',
                text: 'Two vaccinations and a microchip.',
              },
              { title: 'Cat spay', meta: '£165', text: 'Castrate £110.' },
              { title: 'Dog spay', meta: 'from £320', text: 'By weight. Castrate from £240.' },
              {
                title: 'Dental under anaesthetic',
                meta: 'from £395',
                text: 'With dental X-rays. Extractions extra.',
              },
              {
                title: 'Rabbit vaccination',
                meta: '£58',
                text: 'Myxomatosis and both strains of RHD.',
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'About appointments and treatment',
            body: 'Anything else, ring reception and they will ask a vet or nurse for you.',
            buttons: [{ text: 'Call Reception', link: call }],
            items: [
              {
                title: 'Can I order repeat prescriptions online?',
                text: 'Email us 48 hours ahead and collect from reception. Prescriptions to buy elsewhere cost £18.',
              },
              {
                title: 'Do you do home visits?',
                text: 'For pets who cannot travel and for euthanasia at home, within three miles. Ring to arrange.',
              },
              {
                title: 'Do you take insurance claims?',
                text: 'Yes. We can claim directly from most insurers so you only pay the excess.',
              },
              {
                title: 'Can I stay with my pet?',
                text: 'In consultations, always. For operations, you can stay until they are asleep if you would like to.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Registering a new pet?',
            body: 'It is free, and your first nurse check is on us.',
            buttons: [
              { text: 'Register by Email', link: email },
              { text: 'Call Reception', link: call },
            ],
          },
        },
      ],
    },
    {
      key: 'plan',
      title: 'Pet Health Plan',
      route: '/pet-health-plan',
      description:
        'The Hollybank Pet Health Plan: vaccinations, flea and worm treatment, free consultations and 10% off treatment for a monthly fee, for dogs, cats and rabbits.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Pet Health Plan',
            heading: 'Their everyday care, for one monthly payment.',
            body: 'The vaccinations, flea and worm treatment and check-ups your pet needs each year, spread over twelve months, with savings on everything else.',
            buttons: [
              { text: 'Join at Reception', link: call },
              { text: 'Ask a Question', link: email },
            ],
            image: { art: 'sun', alt: 'A cat and a dog curled up together on a sunny windowsill' },
          },
        },
        {
          variant: 'pricing.cards',
          content: {
            eyebrow: 'Plans',
            heading: 'Pick your pet',
            body: 'Paid by direct debit. Cancel any time after the first twelve months.',
            note: 'Savings worked out against our current fees, paying for each item separately.',
            items: [
              {
                title: 'Cat',
                meta: '£14.50 a month',
                text: 'Saves about £140 a year.',
                points: [
                  'Annual booster and health check',
                  'Flea and worm treatment, all year',
                  'Free vet consultations',
                  '10% off treatment and food',
                ],
                button: { text: 'Join for Your Cat', link: call },
              },
              {
                title: 'Dog',
                meta: 'from £17.50 a month',
                text: 'By weight. Saves about £190 a year.',
                points: [
                  'Annual booster and kennel cough',
                  'Flea, tick and worm treatment, all year',
                  'Free vet consultations',
                  'Free nail clips and weight checks',
                  '10% off treatment and food',
                ],
                button: { text: 'Join for Your Dog', link: call },
              },
              {
                title: 'Rabbit',
                meta: '£11 a month',
                text: 'Saves about £95 a year.',
                points: [
                  'Annual vaccination',
                  'Two health checks a year',
                  'Free nail and teeth checks',
                  '10% off treatment',
                ],
                button: { text: 'Join for Your Rabbit', link: call },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Why join',
            heading: 'What members tell us they value',
            body: 'The plan is not insurance. It covers routine care; we recommend insurance for accidents and illness too.',
            items: [
              {
                icon: 'calendar',
                title: 'Reminders',
                text: 'A text when boosters and treatments are due, so nothing is missed.',
              },
              {
                icon: 'heart',
                title: 'Free consultations',
                text: 'Never think twice about getting a lump checked.',
              },
              {
                icon: 'check',
                title: 'Delivered treatments',
                text: 'Flea and worm doses posted to your door every three months.',
              },
              {
                icon: 'shield',
                title: 'Six-monthly check',
                text: 'A second health check with a nurse, halfway through the year.',
              },
            ],
          },
        },
        {
          variant: 'faq.numbered',
          content: {
            eyebrow: 'About the plan',
            heading: 'Plan questions',
            items: [
              {
                title: 'Can I join if my pet is not registered?',
                text: 'Yes. We register them and start the plan at the same first visit.',
              },
              {
                title: 'Does it cover illness?',
                text: 'No. It covers preventive care and gives 10% off treatment. For illness and accidents you need pet insurance.',
              },
              {
                title: 'What if my pet dies during the plan?',
                text: 'Let us know and we will stop the payments straight away. You will never be asked for the rest.',
              },
            ],
          },
        },
        {
          variant: 'cta.type',
          content: {
            heading: 'Join in five minutes.',
            body: 'Ring reception or ask at your next visit. Bring your bank details.',
            buttons: [{ text: 'Call 01632 960 745', link: call }],
          },
        },
      ],
    },
    {
      key: 'team',
      title: 'Our Team',
      route: '/team',
      description:
        'Meet the vets and registered veterinary nurses at Hollybank Vets in Nether Edge, Sheffield, and the special interests each of them brings to the practice.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Our team',
            heading: 'Six vets, nine nurses and Moss, the practice cat.',
            body: 'All our vets are members of the Royal College of Veterinary Surgeons, and our nurses are registered veterinary nurses (RVN). Many of us have pets on the plan.',
            buttons: [
              { text: 'Book an Appointment', link: call },
              { text: 'Our Services', link: pageLink('services') },
            ],
            image: {
              art: 'portrait',
              alt: 'The Hollybank team in green scrubs on the front steps with two of their own dogs',
            },
          },
        },
        {
          variant: 'team.split',
          content: {
            eyebrow: 'The vets',
            heading: 'Our vets',
            body: 'Ask for any vet by name. If you like continuity, we will book you with the same one each time.',
            items: [
              {
                title: 'Dr Harpreet Kaur',
                meta: 'BVMSci MRCVS · Clinical director',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Owen Lindqvist',
                meta: 'BVSc CertAVP(SAS) MRCVS · Surgery',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Bea Adeyemi',
                meta: 'BVetMed MRCVS · Rabbits and exotics',
                image: { art: 'portrait' },
              },
              {
                title: 'Dr Will Hartley',
                meta: 'BVM&S MRCVS · Cats and medicine',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'team.grid',
          content: {
            eyebrow: 'The nurses',
            heading: 'Registered veterinary nurses',
            body: 'They run our free clinics and sit with every pet waking up from an anaesthetic.',
            items: [
              { title: 'Kirsty Moran RVN', meta: 'Head nurse', image: { art: 'portrait' } },
              {
                title: 'Sam Oduya RVN',
                meta: 'Theatre and anaesthesia',
                image: { art: 'portrait' },
              },
              { title: 'Ellie Brook RVN', meta: 'Senior pet clinics', image: { art: 'portrait' } },
              {
                title: 'Josh Pearson RVN',
                meta: 'Puppy and kitten clinics',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'text.statement',
          content: {
            eyebrow: 'How we work',
            heading: 'Independent, and staying that way.',
            body: 'Hollybank is owned by the vets who work here, not a group. That means we choose our own medicines, set our own prices, and nobody tells us how many appointments to fit into an hour.',
            buttons: [{ text: 'Register Your Pet', link: email }],
            image: { art: 'leaf', alt: 'The practice garden where dogs wait in the sun' },
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Thinking of a career with us?',
            body: 'We take student vets and nurses on placement every term.',
            buttons: [{ text: 'Email the Practice', link: email }],
          },
        },
      ],
    },
    {
      key: 'emergencies',
      title: 'Emergencies',
      route: '/emergencies',
      description:
        'Emergency vet care for Hollybank clients in Sheffield: our 24-hour phone line, out-of-hours care, and the signs that mean your pet needs a vet straight away.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Emergencies',
            heading: 'Worried? Ring 01632 960 999, at any hour.',
            body: 'In opening hours you will reach our own vets. At night, weekends and bank holidays, calls go to our out-of-hours partner, Sheffield Pet Emergency Hospital, who have your pet’s records.',
            buttons: [{ text: 'Call 01632 960 999', link: emergency }],
            image: {
              art: 'rings',
              alt: 'A vet nurse answering the emergency phone at the reception desk at night',
            },
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'When to call',
            heading: 'Ring straight away if your pet',
            items: [
              {
                title: 'Is struggling to breathe',
                text: 'Open-mouth breathing in a cat is always an emergency.',
              },
              {
                title: 'Has a swollen, tight belly',
                text: 'Especially in a large dog after eating. Bloat can kill within hours.',
              },
              {
                title: 'Has eaten something poisonous',
                text: 'Chocolate, grapes, raisins, lilies (for cats), ibuprofen, rat bait or antifreeze. Bring the packet.',
              },
              {
                title: 'Cannot pass urine',
                text: 'A male cat straining in the litter tray needs to be seen today.',
              },
              {
                title: 'Has collapsed, had a fit or been hit by a car',
                text: 'Even if they seem to recover, call us.',
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'What to do',
            heading: 'In an emergency',
            body: 'Staying calm helps your pet more than anything.',
            items: [
              {
                title: 'Call first',
                text: 'So we are ready, and so we can tell you if it is safe to move them.',
              },
              {
                title: 'Keep them warm and still',
                text: 'Wrap them in a towel or blanket. Muzzle a dog in pain gently with a scarf.',
              },
              { title: 'Bring what they ate', text: 'The packet, the plant or a photo of it.' },
              {
                title: 'Come to the door',
                text: 'Ring the bell on arrival. Day or night, someone will come straight out.',
              },
            ],
          },
        },
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Numbers',
            heading: 'Where to go, and when',
            body: 'Save these in your phone now, before you need them.',
            note: 'Out-of-hours consultations are charged at the partner hospital’s own rates, from £185.',
            items: [
              { icon: 'phone', title: 'Emergencies, 24 hours', text: '01632 960 999' },
              {
                icon: 'clock',
                title: 'Daytime, at Hollybank',
                text: 'Monday to Friday 8am to 7pm, Saturday 9am to 1pm',
              },
              {
                icon: 'map',
                title: 'Out of hours',
                text: 'Sheffield Pet Emergency Hospital, 214 Abbeydale Road, S7 1FL',
              },
              { icon: 'mail', title: 'Non-urgent questions', text: 'hello@hollybankvets.co.uk' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Alex Morgan' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Message', meta: 'textarea', text: 'Non-urgent questions only' },
            ],
            buttons: [{ text: 'Call 01632 960 999', link: emergency }],
          },
        },
        {
          variant: 'cta.card',
          content: {
            heading: 'Not sure if it can wait?',
            body: 'Ring anyway. We would always rather hear from you.',
            buttons: [{ text: 'Call 01632 960 999', link: emergency }],
          },
        },
      ],
    },
  ],
};
