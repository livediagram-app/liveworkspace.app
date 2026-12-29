// A physiotherapy clinic (docs/specs/030-site/site-templates.md "Templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'clinic@motionphysio.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:01632960531' };

export const PHYSIO_SITE: SiteTemplate = {
  id: 'physio',
  name: 'Motion Physio',
  label: 'Physio or sports clinic',
  blurb:
    'A physiotherapy or sports injury clinic with its treatments, the conditions it sees, a clear price list and online booking.',
  category: 'Health & Wellness',
  keywords: [
    'physiotherapy',
    'physio',
    'sports injury',
    'back pain',
    'rehab',
    'sports massage',
    'clinic',
  ],
  theme: templateTheme({
    type: themeType('plus-jakarta-sans', 'inter', 800, 1.33, { headingTracking: -0.035 }),
    palette: {
      background: '#f4f7fb',
      surface: '#ffffff',
      text: '#0f1d2e',
      muted: '#45566b',
      accent: '#1557d6',
      'accent-ink': '#ffffff',
    },
    // Night-shift clinic: deep ink blue, the accent brightened to stay energetic.
    dark: {
      background: '#0b1522',
      surface: '#13202f',
      text: '#eaf1f9',
      muted: '#a9b9cc',
      accent: '#5b95ff',
      'accent-ink': '#0b1522',
    },
    shape: 'soft',
    motion: 'snappy',
  }),
  look: 'Clinic Blue',
  description:
    'Motion Physio is a physiotherapy and sports injury clinic in Pontcanna, Cardiff. HCPC-registered physiotherapists, same-week appointments and no referral needed.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Motion Physio',
      buttons: [
        { text: 'Book Online', link: pageLink('book') },
        { text: '01632 960 531', link: phone },
      ],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Motion Physio',
      body: 'Physiotherapy, sports injury and rehab in Pontcanna, Cardiff. No GP referral needed.',
      note: '© 2026 Motion Physio Ltd · All physiotherapists HCPC registered and members of the CSP',
      items: [
        { title: 'Clinic', text: '41 Cathedral Road\nCardiff CF11 9HB' },
        { title: 'Open', text: 'Mon to Fri 7am to 8pm\nSaturday 8am to 1pm' },
        { title: 'Contact', text: 'clinic@motionphysio.co.uk\n01632 960 531' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Physiotherapy in Cardiff for back and neck pain, sports injuries and recovery after surgery. Same-week appointments, early mornings and evenings.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Physiotherapy clinic, Pontcanna, Cardiff',
            heading: 'Back to running, lifting and living. Faster.',
            body: 'Hands-on treatment and a clear plan from a chartered physiotherapist, usually within three days of booking. No GP referral needed.',
            buttons: [
              { text: 'Book an Assessment', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stripes',
              alt: 'A physiotherapist guiding a runner through a single-leg squat in the clinic gym',
            },
          },
        },
        {
          variant: 'stats.band',
          content: {
            eyebrow: 'Motion in numbers',
            heading: 'Busy, but never rushed',
            items: [
              { title: '3 days', text: 'Average wait for a first appointment' },
              { title: '45 min', text: 'Every first assessment, never less' },
              { title: '4.9', text: 'Average rating from 600+ patients' },
              { title: '7am', text: 'First appointment, every weekday' },
            ],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'What we treat',
            heading: 'From a stiff neck to an ACL rebuild',
            body: 'If it hurts when you move, we can almost certainly help, and if we cannot, we will tell you who can.',
            items: [
              {
                icon: 'dumbbell',
                title: 'Sports injuries',
                image: {
                  art: 'peaks',
                  alt: 'A runner stretching a calf on the hill at Pontcanna Fields',
                },
                text: 'Sprains, strains, tendon pain and getting back to your sport with confidence.',
              },
              {
                icon: 'shield',
                title: 'Back and neck pain',
                image: {
                  art: 'stack',
                  alt: 'A physio easing a patient’s lower back on the treatment couch',
                },
                text: 'The most common thing we see, and usually the quickest to improve with the right plan.',
              },
              {
                icon: 'stethoscope',
                title: 'After surgery',
                image: {
                  art: 'rings',
                  alt: 'A knee brace and resistance bands laid out in the gym',
                },
                text: 'Rehab after knee, hip, shoulder and spinal operations, working with your consultant.',
              },
              {
                icon: 'users',
                title: 'Desk and work pain',
                image: { art: 'grid', alt: 'A desk set up properly, the screen at eye height' },
                text: 'Shoulders, wrists and lower backs that sit too long or lift too much.',
              },
              {
                icon: 'heart',
                title: 'Pregnancy and postnatal',
                image: {
                  art: 'blob',
                  alt: 'A specialist physio talking a new mum through a pelvic floor exercise',
                },
                text: 'Pelvic girdle pain, return to exercise and pelvic health with a specialist physio.',
              },
              {
                icon: 'home',
                title: 'Hips and knees',
                image: {
                  art: 'arches',
                  alt: 'An older patient climbing the practice stairs with a physio beside her',
                },
                text: 'Arthritis, wear and tear, and the knee that complains on the stairs.',
              },
            ],
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Your first visit',
            heading: 'What happens at an assessment',
            body: 'Wear something you can move in. Shorts are handy for knees and hips.',
            items: [
              {
                title: 'We listen',
                text: 'How it started, what makes it better or worse, and what you want to get back to.',
              },
              {
                title: 'We test',
                text: 'Movement, strength and a hands-on examination to find what is really going on.',
              },
              {
                title: 'We explain',
                text: 'A plain-English diagnosis and how long recovery should take.',
              },
              {
                title: 'We start',
                text: 'Treatment in the same session, and a home programme on the Motion app.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.spotlight',
          content: {
            eyebrow: 'Patients',
            heading: 'Back doing what they love',
            items: [
              {
                text: 'Eight weeks after my knee surgery I was jogging round Bute Park. Owain’s plan was tough, clear and it worked.',
                title: 'Rhian Jenkins',
                meta: 'ACL rehab, 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'Two years of back pain sorted in five sessions. I wish I had come sooner.',
                title: 'Dev Mistry',
                meta: 'Lower back pain',
                image: { art: 'portrait' },
              },
              {
                text: 'They fitted me in the morning after I hurt my ankle and had me playing again for the cup final.',
                title: 'Callum Price',
                meta: 'Ankle sprain, Cardiff Corinthians',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'logos.row',
          content: {
            eyebrow: 'Recognised by every major insurer',
            items: [
              { title: 'HCPC registered' },
              { title: 'CSP chartered' },
              { title: 'Physio First' },
              { title: 'AACP acupuncture' },
              { title: 'POGP pelvic health' },
              { title: 'Insurance billed direct' },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Most people are seen within three days.',
            body: 'Book online in two minutes, or call and we will find you a time.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Call the Clinic', link: phone },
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
        'Treatments at Motion Physio, Cardiff: physiotherapy, sports massage, acupuncture, shockwave therapy, pelvic health and supervised rehab classes.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Treatments',
            heading: 'Everything you need to recover, under one roof.',
            body: 'Hands-on treatment gets you moving; exercise keeps you moving. Most plans use a bit of both.',
            buttons: [
              { text: 'Book an Assessment', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'grid',
              alt: 'The clinic’s rehab gym with racks, a treadmill and plyo boxes',
            },
          },
        },
        {
          variant: 'features.alternating',
          content: {
            eyebrow: 'Our treatments',
            heading: 'What a session might include',
            body: 'Your physio will recommend what suits your injury. You are always welcome to ask why.',
            items: [
              {
                icon: 'stethoscope',
                title: 'Physiotherapy',
                text: 'Assessment, manual therapy, joint mobilisation and a tailored exercise plan. The heart of what we do.',
                image: {
                  art: 'stripes',
                  alt: 'A physio mobilising a patient’s shoulder on the treatment couch',
                },
              },
              {
                icon: 'heart',
                title: 'Sports massage',
                text: 'Deep tissue work for tight, overworked muscles, before an event or after a heavy training block.',
                image: { art: 'waves', alt: 'A therapist working on a cyclist’s calf' },
              },
              {
                icon: 'zap',
                title: 'Shockwave therapy',
                text: 'For stubborn tendon pain (Achilles, plantar fascia, tennis elbow) that has not settled with exercise alone.',
                image: { art: 'rings', alt: 'The shockwave applicator held against a heel' },
              },
              {
                icon: 'dumbbell',
                title: 'Rehab classes',
                text: 'Small supervised classes in our gym, six people at most, for knees, backs and returning runners.',
                image: { art: 'grid', alt: 'A small group class doing step-ups in the rehab gym' },
              },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'Also at Motion',
            heading: 'Specialist clinics',
            body: 'Run by physios with extra postgraduate training in each area.',
            items: [
              {
                icon: 'heart',
                title: 'Pelvic health',
                text: 'Continence, prolapse, pregnancy and postnatal recovery, in a private room.',
              },
              {
                icon: 'compass',
                title: 'Running clinic',
                text: 'Video gait analysis on our treadmill and a plan to stop the same injury coming back.',
              },
              {
                icon: 'lightbulb',
                title: 'Acupuncture',
                text: 'Western medical acupuncture for pain, delivered by AACP-trained physios.',
              },
              {
                icon: 'briefcase',
                title: 'Workplace assessments',
                text: 'Desk set-up visits and physio packages for Cardiff employers.',
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Not sure which treatment you need?',
            body: 'Book an assessment and your physio will build the right plan with you. That is what it is for.',
            buttons: [
              { text: 'Book an Assessment', link: pageLink('book') },
              { text: 'Conditions We Treat', link: pageLink('conditions') },
            ],
          },
        },
      ],
    },
    {
      key: 'conditions',
      title: 'Conditions',
      route: '/conditions',
      description:
        'Conditions Motion Physio treats in Cardiff: back and neck pain, knee and shoulder injuries, tendon pain, running injuries and rehab after surgery.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Conditions',
            heading: 'Find your problem, see how we help.',
            body: 'These are the things we see every week. If yours is not here, call us: it probably still is something we treat.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Call the Clinic', link: phone },
            ],
            image: { art: 'stack', alt: 'An anatomical model of a spine on the clinic desk' },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'By body area',
            heading: 'What we treat most',
            body: 'Typical recovery times are a guide, not a promise. We will give you your own at your assessment.',
            items: [
              {
                title: 'Lower back pain',
                meta: 'Usually 3 to 6 sessions',
                text: 'Acute back spasm, disc-related pain, sciatica and long-standing stiffness.',
                image: { art: 'stack' },
              },
              {
                title: 'Neck and shoulder pain',
                meta: 'Usually 3 to 5 sessions',
                text: 'Desk-related neck pain, frozen shoulder, rotator cuff injuries and impingement.',
                image: { art: 'arches' },
              },
              {
                title: 'Knee injuries',
                meta: 'Usually 4 to 8 sessions',
                text: 'Runner’s knee, ligament sprains, meniscus tears and rehab after ACL reconstruction.',
                image: { art: 'peaks' },
              },
              {
                title: 'Tendon pain',
                meta: 'Usually 6 to 12 weeks',
                text: 'Achilles, patellar and hip tendinopathy, plantar fasciitis and tennis elbow.',
                image: { art: 'stripes' },
              },
              {
                title: 'Ankle and foot',
                meta: 'Usually 2 to 5 sessions',
                text: 'Sprained ankles, shin splints and a return to sport with balance and strength work.',
                image: { art: 'waves' },
              },
            ],
          },
        },
        {
          variant: 'faq.grid',
          content: {
            eyebrow: 'Questions',
            heading: 'Before you book',
            items: [
              {
                title: 'Do I need a GP referral?',
                text: 'No. You can book straight in. If you are claiming on insurance, your insurer may want one, so check with them first.',
              },
              {
                title: 'Should I rest or keep moving?',
                text: 'For most strains and back pain, gentle movement helps more than rest. If you are unsure, call and ask one of our physios.',
              },
              {
                title: 'Will you need a scan?',
                text: 'Rarely. Most problems are diagnosed by a proper assessment. If you do need an MRI, we can refer you privately the same week.',
              },
              {
                title: 'When should I go to A&E instead?',
                text: 'If you cannot bear weight after a fall, have numbness around the groin or loss of bladder control, or pain after a serious accident, go to A&E straight away.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Same-week appointments, early mornings and evenings.',
            body: 'Book online any time.',
            buttons: [{ text: 'Book Now', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'prices',
      title: 'Prices',
      route: '/prices',
      description:
        'Motion Physio prices: initial assessments, follow-up physiotherapy, sports massage, shockwave therapy and rehab classes, with insurance details.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Prices',
            heading: 'One clear price list. No surprises.',
            body: 'Pay at the end of each session by card. Insured? We bill most insurers directly.',
            buttons: [
              { text: 'Book Online', link: pageLink('book') },
              { text: 'Ask About Insurance', link: email },
            ],
            image: { art: 'grid', alt: 'The reception desk at Motion Physio' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Physiotherapy',
            heading: 'Assessment and treatment',
            body: 'All with an HCPC-registered chartered physiotherapist.',
            items: [
              {
                title: 'Initial Assessment',
                meta: '£65',
                text: '45 minutes, with treatment and a home plan.',
                points: [
                  'Full assessment and diagnosis',
                  'Treatment the same day',
                  'Exercises on the Motion app',
                ],
                button: { text: 'Book Assessment', link: pageLink('book') },
              },
              {
                title: 'Follow-up',
                meta: '£55',
                text: '30 minutes, the usual next step.',
                points: [
                  'Hands-on treatment',
                  'Progressed exercises',
                  'Progress check every visit',
                ],
                button: { text: 'Book Follow-up', link: pageLink('book') },
              },
              {
                title: 'Rehab Block',
                meta: '£240',
                text: 'Five follow-ups, bought together.',
                points: ['Saves £35', 'Use within four months', 'Share with a partner'],
                button: { text: 'Ask About Blocks', link: email },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Other treatments',
            heading: 'Massage, shockwave and classes',
            body: 'Shockwave needs a physio assessment first, so we know it is right for you.',
            items: [
              {
                title: 'Sports massage, 30 minutes',
                meta: '£40',
                text: 'A focused area, such as calves or back.',
              },
              {
                title: 'Sports massage, 60 minutes',
                meta: '£60',
                text: 'A full lower or upper body session.',
              },
              {
                title: 'Shockwave therapy',
                meta: '£50',
                text: 'Per session. Most need three to five.',
              },
              {
                title: 'Pelvic health assessment',
                meta: '£80',
                text: 'Sixty minutes with a specialist physio.',
              },
              { title: 'Rehab class', meta: '£12', text: 'Per class, or £60 for six.' },
              { title: 'Running gait analysis', meta: '£75', text: 'Video, a report and a plan.' },
            ],
          },
        },
        {
          variant: 'text.split',
          content: {
            eyebrow: 'Insurance',
            heading: 'Claiming on your health insurance',
            body: 'We are recognised by Bupa, AXA Health, Aviva, Vitality, WPA and Simplyhealth. Call your insurer for an authorisation number before your first visit, then give it to us when you book.\n\nWe bill the insurer directly. If your policy has an excess, you pay that to us at the end of your first session.',
            buttons: [{ text: 'Email Reception', link: email }],
            image: { art: 'stack', alt: 'A patient checking in at reception' },
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Payments',
            heading: 'Paying and cancelling',
            items: [
              {
                title: 'How do I pay?',
                text: 'By card or phone at the end of each session. We do not take cash.',
              },
              {
                title: 'What if I need to cancel?',
                text: 'Free with 24 hours’ notice. Later than that, or if you miss the appointment, we charge the full fee.',
              },
              {
                title: 'Do you offer discounts?',
                text: '10% off for NHS staff, students and members of Cardiff running and rugby clubs. Just mention it when you book.',
              },
            ],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book',
      route: '/book',
      description:
        'Book physiotherapy at Motion Physio, 41 Cathedral Road, Cardiff. Online booking, same-week appointments, and opening hours from 7am.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Book an appointment',
            heading: 'Pick a time. We will do the rest.',
            body: 'Tell us roughly what is wrong and when suits, and we will confirm a time with the right physio by text within two hours in clinic hours.',
            buttons: [
              { text: 'Call 01632 960 531', link: phone },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: { art: 'arches', alt: 'The front of the clinic on Cathedral Road' },
          },
        },
        {
          variant: 'contact.panel',
          content: {
            eyebrow: 'Booking request',
            heading: 'Request an appointment',
            body: 'New patients start with a 45-minute initial assessment.',
            items: [
              { icon: 'map', title: 'Clinic', text: '41 Cathedral Road, Cardiff CF11 9HB' },
              { icon: 'clock', title: 'Hours', text: 'Mon to Fri 7am to 8pm, Sat 8am to 1pm' },
              { icon: 'phone', title: 'Phone', text: '01632 960 531' },
              { icon: 'mail', title: 'Email', text: 'clinic@motionphysio.co.uk' },
            ],
            fields: [
              { title: 'Full name', meta: 'text', text: 'Rhian Jenkins' },
              { title: 'Mobile', meta: 'text', text: '07700 900 123' },
              { title: 'Email', meta: 'email', text: 'you@example.com' },
              { title: 'Appointment type', meta: 'select', text: 'Initial assessment' },
              { title: 'When suits you', meta: 'text', text: 'Weekday mornings before 9' },
              {
                title: 'What is the problem?',
                meta: 'textarea',
                text: 'Where it hurts, how long for, and whether you are claiming on insurance',
              },
            ],
            buttons: [{ text: 'Request Appointment' }],
          },
        },
        {
          variant: 'features.cards',
          content: {
            eyebrow: 'Getting here',
            heading: 'Finding the clinic',
            body: 'A Victorian townhouse on Cathedral Road, opposite the bowling green.',
            items: [
              {
                icon: 'car',
                title: 'Free parking',
                text: 'Two bays behind the clinic, and free on-street parking on Plasturton Gardens.',
              },
              {
                icon: 'compass',
                title: 'By bus',
                text: 'Routes 25 and 61 stop outside. Fifteen minutes’ walk from Cardiff Central.',
              },
              {
                icon: 'users',
                title: 'Step-free',
                text: 'A ramp to the front door and two ground-floor treatment rooms.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Prefer to talk it through first?',
            body: 'Call and one of our physios will ring you back for a free five-minute chat.',
            buttons: [
              { text: 'Call the Clinic', link: phone },
              {
                text: 'Get Directions',
                link: {
                  kind: 'url',
                  url: 'https://www.openstreetmap.org/search?query=Cathedral%20Road%20Cardiff',
                },
              },
            ],
          },
        },
      ],
    },
  ],
};
