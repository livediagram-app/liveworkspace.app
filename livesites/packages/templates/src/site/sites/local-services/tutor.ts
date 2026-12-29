// A maths and science tutor (docs/specs/030-site/site-templates.md "The templates").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'hannah@clearmathstutoring.co.uk' };
const call = { kind: 'url' as const, url: 'tel:07700900616' };

export const TUTOR_SITE: SiteTemplate = {
  id: 'tutor',
  name: 'Clear Maths Tutoring',
  label: 'Tutor',
  blurb:
    'A private tutor with subjects and exam boards, how lessons work, prices and blocks, and a form to book a trial lesson.',
  category: 'Local Services',
  keywords: [
    'tutor',
    'tutoring',
    'maths tutor',
    'gcse',
    'a-level',
    'physics',
    'further maths',
    'lessons',
    'online tutor',
  ],
  theme: templateTheme({
    type: themeType('ibm-plex-mono', 'ibm-plex-sans', 600, 1.25, {
      headingTracking: -0.01,
      baseSize: 17,
    }),
    palette: {
      background: '#fbf9f1',
      surface: '#f2efe4',
      text: '#17203d',
      muted: '#4d5470',
      accent: '#2a3c96',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#10142a',
      surface: '#181d38',
      text: '#ebeef9',
      muted: '#a8aed0',
      accent: '#9aa9ff',
      'accent-ink': '#0d1230',
    },
    shape: 'square',
    motion: 'calm',
  }),
  look: 'Ink & Graph',
  description:
    'Clear Maths Tutoring: one-to-one GCSE and A-level maths, further maths and physics tuition in Reading and online with Hannah Mistry, a qualified teacher with an enhanced DBS check.',
  header: {
    variant: 'header.stacked',
    content: {
      brand: 'Clear Maths',
      buttons: [{ text: 'Book a Trial Lesson', link: pageLink('book') }],
    },
  },
  footer: {
    variant: 'footer.simple',
    content: {
      brand: 'Clear Maths Tutoring',
      body: 'One-to-one maths and physics tuition in Reading and online, with Hannah Mistry.',
      note: '© 2026 Clear Maths Tutoring · Hannah Mistry BSc PGCE QTS · Enhanced DBS on the Update Service · Member of The Tutors’ Association',
      items: [
        { title: 'Lessons', text: 'Caversham, Reading RG4\nand online' },
        { title: 'Contact', text: 'hannah@clearmathstutoring.co.uk\n07700 900 616' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'One-to-one GCSE and A-level maths and physics tutoring in Reading and online, with a qualified, DBS-checked teacher. Book a free trial lesson.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Maths and physics tutoring, Reading and online',
            heading: 'Maths that makes sense, one step at a time.',
            body: 'I am Hannah, a qualified secondary maths teacher with eleven years in Berkshire classrooms. I tutor GCSE and A-level students one to one, at my home in Caversham or online, and I explain things until they click.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'grid',
              alt: 'A worked quadratic on squared paper beside a pencil and a calculator',
            },
          },
        },
        {
          variant: 'logos.badges',
          content: {
            eyebrow: 'What I teach',
            heading: 'From KS3 to Further Maths',
            items: [
              { title: 'GCSE Maths' },
              { title: 'A-level Maths' },
              { title: 'Further Maths' },
              { title: 'GCSE Physics' },
              { title: 'A-level Physics' },
              { title: 'KS3 Maths' },
            ],
          },
        },
        {
          variant: 'features.list',
          content: {
            eyebrow: 'Why one to one',
            heading: 'An hour that is all about your child.',
            body: 'In a class of thirty, a gap in understanding can sit unnoticed for years. In a lesson with me, we find it in the first ten minutes and fill it.',
            items: [
              {
                icon: 'graduation',
                title: 'A qualified teacher',
                text: 'BSc in Mathematics, PGCE, Qualified Teacher Status, and an examiner for a major exam board since 2021.',
              },
              {
                icon: 'shield',
                title: 'DBS-checked and safe',
                text: 'An enhanced DBS check on the Update Service, which I am happy to show you, and a member of The Tutors’ Association.',
              },
              {
                icon: 'book',
                title: 'Lessons for the right exam',
                text: 'Planned to your child’s exam board (AQA, Edexcel or OCR) and the topics their school is teaching next.',
              },
              {
                icon: 'message',
                title: 'You always know how it is going',
                text: 'A short written note after every lesson: what we covered, what went well, and what to practise.',
              },
            ],
          },
        },
        {
          variant: 'stats.split',
          content: {
            eyebrow: 'Results, summer 2026',
            heading: 'Last year’s students',
            body: 'Twenty-two GCSE and A-level students sat their exams with me last summer. These are their results, not my best ones picked out.',
            buttons: [{ text: 'How It Works', link: pageLink('how') }],
            items: [
              { title: '91%', text: 'Of GCSE students got a grade 6 or above' },
              { title: '+1.8', text: 'Grades above prediction, on average' },
              { title: '8 of 9', text: 'A-level students met their university offer' },
              { title: '11 yrs', text: 'Teaching maths in Berkshire schools' },
            ],
          },
        },
        {
          variant: 'testimonials.rows',
          content: {
            eyebrow: 'Parents and students',
            heading: 'What families say',
            items: [
              {
                text: 'Aarav went from a predicted 4 to an 8 in GCSE Maths. More than that, he stopped saying he was rubbish at it.',
                title: 'Meera Patel',
                meta: 'Parent, Emmer Green',
                image: { art: 'portrait' },
              },
              {
                text: 'Hannah explained mechanics in a way my teacher never did. I got the A I needed for engineering at Bath.',
                title: 'Josh Kemble',
                meta: 'A-level Maths and Physics, 2026',
                image: { art: 'portrait' },
              },
              {
                text: 'The notes after each lesson are brilliant. For once I know what my daughter is actually doing in maths.',
                title: 'Claire Dunmore',
                meta: 'Parent, Tilehurst',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'cta.split',
          content: {
            heading: 'Start with a free trial lesson.',
            body: 'Thirty minutes, online or in person, to find where the gaps are and see whether we work well together. No obligation.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'Email Hannah', link: email },
            ],
            image: {
              art: 'portrait',
              alt: 'Hannah working through a problem with a student at a kitchen table',
            },
          },
        },
      ],
    },
    {
      key: 'subjects',
      title: 'Subjects',
      route: '/subjects',
      description:
        'Subjects tutored by Clear Maths Tutoring in Reading: KS3 maths, GCSE maths and physics, A-level maths, further maths and physics, for AQA, Edexcel and OCR.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Subjects',
            heading: 'From Year 7 algebra to A-level mechanics.',
            body: 'I teach the subjects I taught in school, to every exam board used in Reading’s schools. If you need English, history or languages, I will happily recommend a tutor I trust.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'stack',
              alt: 'A pile of revision guides and past papers held together with bulldog clips',
            },
          },
        },
        {
          variant: 'features.bento',
          content: {
            eyebrow: 'What I teach',
            heading: 'Subjects and levels',
            body: 'Lessons follow your exam board’s specification and your school’s order of topics.',
            items: [
              {
                icon: 'graduation',
                title: 'GCSE Maths',
                text: 'Foundation and Higher, AQA, Edexcel and OCR. My most taught subject, and where confidence matters most.',
              },
              {
                icon: 'chart',
                title: 'A-level Maths',
                text: 'Pure, statistics and mechanics, with exam technique for every paper.',
              },
              {
                icon: 'layers',
                title: 'Further Maths',
                text: 'Complex numbers, matrices and proof for the students who love it.',
              },
              {
                icon: 'zap',
                title: 'GCSE and A-level Physics',
                text: 'Especially the maths-heavy bits: forces, electricity, waves and the required practicals.',
              },
              {
                icon: 'book',
                title: 'KS3 Maths',
                text: 'Years 7 to 9, building the foundations before GCSE starts.',
              },
            ],
          },
        },
        {
          variant: 'text.image',
          content: {
            eyebrow: 'Exams and entrance tests',
            heading: 'Also: university admissions tests and resits.',
            body: 'I prepare A-level students for the TMUA and for the maths in engineering interviews, and adults resitting GCSE Maths for a college place, a nursing course or simply for themselves.\n\nI do not tutor the 11-plus. For Reading’s grammar school entrance tests, I can recommend a colleague who specialises in them.',
            buttons: [{ text: 'Ask About Your Exam', link: email }],
            image: {
              art: 'rings',
              alt: 'An exam timetable pinned to a corkboard with the maths papers circled',
            },
          },
        },
        {
          variant: 'faq.tiles',
          content: {
            eyebrow: 'Questions',
            heading: 'About subjects',
            items: [
              {
                title: 'Can you help with Foundation tier?',
                text: 'Yes, and gladly. Getting from a 3 to a 4 or 5 opens doors for sixth form and apprenticeships.',
              },
              {
                title: 'Do you teach chemistry or biology?',
                text: 'Not any more. I focus on maths and physics, where I can be properly useful.',
              },
              {
                title: 'Does my child need to be struggling?',
                text: 'Not at all. About a third of my students are aiming for a grade 9 or an A*.',
              },
              {
                title: 'Do you tutor adults?',
                text: 'Yes, for GCSE resits and for confidence with numbers at work. Evening lessons online suit most.',
              },
              {
                title: 'Do you set homework?',
                text: 'Twenty to thirty minutes a week, marked before the next lesson, always on what we have just covered.',
              },
              {
                title: 'Will you talk to their school?',
                text: 'If you would like me to, I am happy to email their maths teacher about topics and sets.',
              },
            ],
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Not sure where to start?',
            body: 'The free trial lesson includes a short diagnostic, so we know exactly what to work on.',
            buttons: [{ text: 'Book a Trial Lesson', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'how',
      title: 'How It Works',
      route: '/how-it-works',
      description:
        'How tutoring with Clear Maths works: a free trial lesson, a plan for your exam, weekly one-to-one lessons in Caversham or online, and a written note after every lesson.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'How it works',
            heading: 'A plan, a weekly hour and steady progress.',
            body: 'Most students see me once a week in term time, for an hour. Lessons are in my study in Caversham, with parking outside, or online with a shared whiteboard.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'See Prices', link: pageLink('prices') },
            ],
            image: {
              art: 'sun',
              alt: 'A tidy study with a whiteboard covered in a simultaneous equations problem',
            },
          },
        },
        {
          variant: 'features.steps',
          content: {
            eyebrow: 'Getting started',
            heading: 'From first email to first lesson',
            body: 'Usually within a fortnight, though spaces in exam terms go quickly.',
            items: [
              {
                title: 'Get in touch',
                text: 'Tell me the year group, the subject and the exam board, and what is worrying you.',
              },
              {
                title: 'Free trial',
                text: 'Thirty minutes to meet, do a short diagnostic and see if we get on.',
              },
              {
                title: 'A plan',
                text: 'A one-page plan of the topics we will cover, in order, before the exams.',
              },
              {
                title: 'Weekly lessons',
                text: 'The same slot each week, a note after each one and a progress report every half term.',
              },
            ],
          },
        },
        {
          variant: 'gallery.story',
          content: {
            eyebrow: 'A typical lesson',
            heading: 'Inside an hour with me',
            items: [
              {
                image: { art: 'grid', alt: 'A short starter quiz on a whiteboard' },
                title: 'Ten minutes: a quick quiz',
                text: 'Three questions on last week’s topic, to see what stuck.',
              },
              {
                image: { art: 'stripes', alt: 'A worked example written out step by step' },
                title: 'Twenty minutes: the new idea',
                text: 'Explained from the ground up, with examples worked together.',
              },
              {
                image: { art: 'stack', alt: 'A student working on an exam question alone' },
                title: 'Twenty minutes: their turn',
                text: 'Exam-style questions, getting harder, while I watch and nudge.',
              },
              {
                image: { art: 'rings', alt: 'A written lesson note on a tablet' },
                title: 'Ten minutes: what next',
                text: 'Homework set, and the lesson note sent to parents that evening.',
              },
            ],
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Good to know',
            heading: 'Practical questions',
            items: [
              {
                title: 'Can I sit in on lessons?',
                text: 'Of course, at home or online. For students under sixteen at my home, a parent stays nearby or in the next room.',
              },
              {
                title: 'Are online lessons as good?',
                text: 'For most students over thirteen, yes. We share a digital whiteboard and I can see every step of their working.',
              },
              {
                title: 'What happens in the holidays?',
                text: 'Weekly lessons stop for the school holidays, but I run Easter revision blocks for Year 11 and Year 13.',
              },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Ready to see if it helps?',
            body: 'The trial lesson is free and there is no commitment after it.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'Email Hannah', link: email },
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
        'Tutoring prices at Clear Maths Tutoring, Reading: GCSE lessons from £45 an hour, A-level from £52, blocks of ten lessons at a saving, and Easter revision courses.',
      sections: [
        {
          variant: 'hero.statement',
          content: {
            eyebrow: 'Prices',
            heading: 'One price an hour, online or in person.',
            body: 'Pay as you go after each lesson, or book a block of ten for a saving. The trial lesson is always free.',
            buttons: [
              { text: 'Book a Trial Lesson', link: pageLink('book') },
              { text: 'How It Works', link: pageLink('how') },
            ],
            image: { art: 'grid', alt: 'A diary page with weekly lesson slots pencilled in' },
          },
        },
        {
          variant: 'pricing.columns',
          content: {
            eyebrow: 'Weekly lessons',
            heading: 'Lessons by the hour',
            body: 'Prices for one-to-one lessons of sixty minutes, including the lesson note and marked homework.',
            note: 'Paid by bank transfer after each lesson, or in advance for a block.',
            items: [
              {
                title: 'KS3 and GCSE',
                meta: '£45 an hour',
                text: 'Years 7 to 11.',
                points: ['Maths or physics', 'Weekly lesson note', 'Marked homework'],
                button: { text: 'Book a Trial', link: pageLink('book') },
              },
              {
                title: 'Block of ten',
                meta: '£420',
                text: 'Any level, used within a term. Saves up to £100.',
                points: [
                  'Ten one-hour lessons',
                  'A half-term progress report',
                  'Free rescheduling with 24 hours’ notice',
                  'A mock paper, marked',
                ],
                button: { text: 'Book a Trial', link: pageLink('book') },
              },
              {
                title: 'A-level and adults',
                meta: '£52 an hour',
                text: 'Years 12 and 13, resits and admissions tests.',
                points: [
                  'Maths, further maths or physics',
                  'Weekly lesson note',
                  'Marked past papers',
                ],
                button: { text: 'Book a Trial', link: pageLink('book') },
              },
            ],
          },
        },
        {
          variant: 'pricing.table',
          content: {
            eyebrow: 'Easter revision',
            heading: 'Small-group revision courses',
            body: 'Four mornings over the Easter holidays, at most five students, in the hall at St Andrew’s Centre, Caversham.',
            note: 'Dates for 2027 are released in January. Weekly students get first refusal.',
            items: [
              {
                title: 'GCSE Maths Higher',
                meta: '£190',
                text: 'Four mornings of three hours.',
                points: ['A full mock paper', 'Grade boundaries explained', 'Topic packs to keep'],
              },
              {
                title: 'A-level Pure',
                meta: '£220',
                text: 'Four mornings of three hours.',
                points: ['Every Paper 1 topic', 'Exam technique', 'Worked solutions to keep'],
              },
            ],
          },
        },
        {
          variant: 'faq.panel',
          content: {
            eyebrow: 'Paying and cancelling',
            heading: 'The small print, kept short',
            body: 'Ask me anything about prices before you book.',
            buttons: [{ text: 'Email Hannah', link: email }],
            items: [
              {
                title: 'What if we need to cancel?',
                text: 'With 24 hours’ notice, there is nothing to pay. Less than that, I charge half, unless your child is ill.',
              },
              {
                title: 'Do you offer any discounts?',
                text: 'Siblings get 10% off each, and I keep two places a year at half price for families who would otherwise struggle.',
              },
              {
                title: 'Do you charge for travel?',
                text: 'I do not travel to students, so there is nothing extra. Lessons are at my home or online.',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Two weekly places left for spring term.',
            body: 'Tuesday 5pm and Thursday 6pm.',
            buttons: [{ text: 'Book a Trial Lesson', link: pageLink('book') }],
          },
        },
      ],
    },
    {
      key: 'book',
      title: 'Book a Lesson',
      route: '/book',
      description:
        'Book a free thirty-minute trial lesson with Clear Maths Tutoring in Caversham, Reading, or online. Tell Hannah the subject, year group and exam board.',
      sections: [
        {
          variant: 'hero.panel',
          content: {
            eyebrow: 'Book a lesson',
            heading: 'Book a free trial lesson.',
            body: 'Fill in the form and I will reply within a day with times. I teach after school on weekdays from 4pm to 8pm, and Saturday mornings.',
            buttons: [
              { text: 'Email Hannah', link: email },
              { text: 'Text 07700 900 616', link: call },
            ],
            image: {
              art: 'portrait',
              alt: 'Hannah Mistry at her desk with a whiteboard behind her',
            },
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Your details',
            heading: 'Tell me about the student',
            body: 'The more you tell me, the more useful the trial will be.',
            note: 'I keep your details only for arranging lessons, and delete them if we do not go ahead.',
            items: [
              { icon: 'mail', title: 'Email', text: 'hannah@clearmathstutoring.co.uk' },
              { icon: 'phone', title: 'Text or call', text: '07700 900 616' },
            ],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Parent or student' },
              { title: 'Email', meta: 'email', text: 'you@example.co.uk' },
              { title: 'Student’s year group', meta: 'text', text: 'Year 10' },
              { title: 'Subject and exam board', meta: 'text', text: 'GCSE Maths, AQA Higher' },
              { title: 'Online or in person?', meta: 'text', text: 'In Caversham, or online' },
              { title: 'Days that suit', meta: 'text', text: 'Tuesdays after 5pm' },
              {
                title: 'What would help most?',
                meta: 'textarea',
                text: 'Topics they find hard, target grade, recent mock results',
              },
            ],
            buttons: [{ text: 'Ask for a Trial Lesson' }],
          },
        },
        {
          variant: 'testimonials.centred',
          content: {
            eyebrow: 'A student',
            heading: 'After the trial',
            items: [
              {
                text: 'In the trial Hannah found I had never really understood fractions. Two years later I got a 9. It started there.',
                title: 'Zara Hussain',
                meta: 'GCSE Maths, 2026',
                image: { art: 'portrait' },
              },
            ],
          },
        },
        {
          variant: 'faq.list',
          content: {
            eyebrow: 'Before the trial',
            heading: 'What to bring',
            items: [
              {
                title: 'What should we bring?',
                text: 'A recent test or mock paper if you have one, a calculator and a pencil. That is all.',
              },
              {
                title: 'Do parents come to the trial?',
                text: 'Please do, for the last ten minutes. I will tell you what I found and what I suggest.',
              },
              {
                title: 'What if it is not the right fit?',
                text: 'Then I will say so honestly, and suggest someone who might be.',
              },
            ],
          },
        },
      ],
    },
  ],
};
