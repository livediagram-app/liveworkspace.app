// A one-person CV for a job search (docs/specs/030-site/site-templates.md "Personal").
import { pageLink, type SiteTemplate } from '../../site-template';
import { templateTheme, themeType } from '../theme-kit';

const email = { kind: 'email' as const, email: 'sam@samwhitfield.co.uk' };
const phone = { kind: 'url' as const, url: 'tel:07700900184' };

export const CV_SITE: SiteTemplate = {
  id: 'cv',
  name: 'Sam Whitfield',
  label: 'CV or résumé',
  blurb:
    'A precise, scannable online CV: experience, skills, education and projects, with a button to ask for the PDF by email.',
  category: 'Personal',
  keywords: [
    'cv',
    'resume',
    'curriculum vitae',
    'job search',
    'career',
    'experience',
    'skills',
    'hire me',
  ],
  theme: templateTheme({
    type: themeType('ibm-plex-mono', 'ibm-plex-sans', 500, 1.25, {
      headingTracking: -0.01,
      baseSize: 16,
    }),
    palette: {
      background: '#fafaf9',
      surface: '#f0f0ee',
      text: '#18181b',
      muted: '#52525b',
      accent: '#1f5fbf',
      'accent-ink': '#ffffff',
    },
    dark: {
      background: '#111214',
      surface: '#1b1d20',
      text: '#ececee',
      muted: '#a6a8ad',
      accent: '#7fb0ff',
      'accent-ink': '#111214',
    },
    shape: 'soft',
    motion: 'none',
  }),
  look: 'Plain Ledger',
  description:
    'Sam Whitfield, senior product analyst in Manchester. Nine years turning product data into decisions at fintech and retail companies. Open to new roles in 2027.',
  header: {
    variant: 'header.bar',
    content: {
      brand: 'Sam Whitfield',
      buttons: [{ text: 'Ask for My CV', link: email }],
    },
  },
  footer: {
    variant: 'footer.columns',
    content: {
      brand: 'Sam Whitfield',
      body: 'Senior product analyst, Manchester. Open to permanent roles, hybrid or remote.',
      note: '© 2026 Sam Whitfield · References on request',
      items: [
        { title: 'Email', text: 'sam@samwhitfield.co.uk' },
        { title: 'Phone', text: '07700 900 184' },
        { title: 'Based in', text: 'Chorlton, Manchester' },
      ],
    },
  },
  pages: [
    {
      key: 'home',
      title: 'Home',
      route: '/',
      description:
        'Sam Whitfield, senior product analyst in Manchester with nine years in fintech and retail. Experience, skills, projects and how to get in touch.',
      sections: [
        {
          variant: 'hero.editorial',
          content: {
            eyebrow: 'Senior product analyst · Manchester · Open to new roles',
            heading: 'I turn messy product data into decisions a team can act on.',
            body: 'Nine years in analytics at a challenger bank, a national retailer and a start-up. I write SQL every day, run experiments properly, and explain the results in plain English to people who do not want a chart.',
            buttons: [
              { text: 'Ask for My CV', link: email },
              { text: 'See Experience', link: pageLink('experience') },
            ],
            image: {
              art: 'portrait',
              alt: 'Sam Whitfield, head and shoulders, smiling, against a plain wall',
            },
          },
        },
        {
          variant: 'stats.row',
          content: {
            eyebrow: 'In short',
            heading: 'At a glance',
            items: [
              { title: '9', text: 'Years in analytics' },
              { title: '140+', text: 'A/B tests designed and read' },
              { title: '£3.2m', text: 'Yearly revenue from changes I found' },
              { title: '6', text: 'Analysts mentored' },
            ],
          },
        },
        {
          variant: 'features.grid',
          content: {
            eyebrow: 'What I do',
            heading: 'What I bring to a team',
            body: 'The things previous managers say they would hire me again for.',
            items: [
              {
                icon: 'chart',
                title: 'Experiments',
                text: 'Test design, power, guardrails and an honest read-out, even when the answer is no.',
              },
              {
                icon: 'code',
                title: 'SQL and Python',
                text: 'Clean, reviewed queries and notebooks other people can rerun.',
              },
              {
                icon: 'layers',
                title: 'Metrics that last',
                text: 'Definitions agreed once, documented and built into the warehouse.',
              },
              {
                icon: 'message',
                title: 'Plain English',
                text: 'One-page write-ups that lead with the decision, not the method.',
              },
              {
                icon: 'users',
                title: 'Working with product',
                text: 'Embedded in squads, in the planning, not handed tickets afterwards.',
              },
              {
                icon: 'graduation',
                title: 'Teaching',
                text: 'Run the SQL clinic at my current company, forty people so far.',
              },
            ],
          },
        },
        {
          variant: 'testimonials.columns',
          content: {
            eyebrow: 'References',
            heading: 'People I have worked with',
            items: [
              {
                text: 'Sam is the analyst product managers fight over. Rigorous, quick, and never makes you feel stupid for asking.',
                title: 'Helen Achebe',
                meta: 'Head of Product, Fernway Bank',
              },
              {
                text: 'Sam’s checkout analysis was the single most valuable piece of work our team shipped that year.',
                title: 'Marcus Lund',
                meta: 'Director of Ecommerce, Pennine Home',
              },
              {
                text: 'A patient mentor. Half my team learnt experiment design from Sam’s notes.',
                title: 'Priya Venkat',
                meta: 'Analytics Lead, Fernway Bank',
              },
            ],
          },
        },
        {
          variant: 'cta.bar',
          content: {
            heading: 'Hiring a product analyst?',
            body: 'I can start in March 2027, on one month’s notice.',
            buttons: [{ text: 'Get in Touch', link: pageLink('contact') }],
          },
        },
      ],
    },
    {
      key: 'experience',
      title: 'Experience',
      route: '/experience',
      description:
        'Sam Whitfield’s experience, skills and education: product analytics roles at Fernway Bank, Pennine Home and Loop, plus tools, certificates and a maths degree.',
      sections: [
        {
          variant: 'hero.centred',
          content: {
            eyebrow: 'Experience',
            heading: 'Nine years, three companies, one kind of problem.',
            body: 'Most recent first. The PDF has the same in two pages, if you prefer it.',
            buttons: [
              { text: 'Ask for the PDF', link: email },
              { text: 'See Projects', link: pageLink('projects') },
            ],
            image: {
              art: 'grid',
              alt: 'A tidy desk with a laptop showing a dashboard of conversion charts',
            },
          },
        },
        {
          variant: 'work.index',
          content: {
            eyebrow: 'Roles',
            heading: 'Where I have worked',
            body: 'Permanent roles only. Contract work is under Projects.',
            items: [
              {
                title: 'Senior Product Analyst, Fernway Bank',
                meta: '2022 to now · Manchester',
                text: 'Lead analyst for savings and onboarding. Built the experiment platform’s read-out tool and cut onboarding drop-off by 18%.',
                image: { art: 'rings' },
              },
              {
                title: 'Product Analyst, Pennine Home',
                meta: '2019 to 2022 · Leeds',
                text: 'Checkout and search for a £400m homeware retailer. Found the delivery-date change worth £2.1m a year.',
                image: { art: 'stack' },
              },
              {
                title: 'Data Analyst, Loop',
                meta: '2017 to 2019 · Manchester',
                text: 'First analyst at a bike-share start-up of twenty. Set up the warehouse, the dashboards and the weekly numbers.',
                image: { art: 'waves' },
              },
              {
                title: 'Graduate Analyst, Transit North Data',
                meta: '2016 to 2017 · Manchester',
                text: 'Graduate scheme in timetable and passenger-count analysis.',
                image: { art: 'grid' },
              },
            ],
          },
        },
        {
          variant: 'logos.list',
          content: {
            eyebrow: 'Skills',
            heading: 'Tools I use daily',
            items: [
              { title: 'SQL (BigQuery, Snowflake)' },
              { title: 'Python (pandas, statsmodels)' },
              { title: 'dbt' },
              { title: 'Looker and Tableau' },
              { title: 'Amplitude' },
              { title: 'Experiment design and causal inference' },
              { title: 'Git and code review' },
              { title: 'Stakeholder workshops' },
            ],
          },
        },
        {
          variant: 'stats.ledger',
          content: {
            eyebrow: 'Education',
            heading: 'Study and certificates',
            items: [
              { title: '2016', text: 'BSc Mathematics, University of Leeds, first class' },
              {
                title: '2021',
                text: 'Professional certificate in causal inference, online, distinction',
              },
              { title: '2023', text: 'dbt Analytics Engineering certification' },
            ],
          },
        },
        {
          variant: 'cta.centred',
          content: {
            heading: 'Want the two-page version?',
            body: 'Email me and I will send my CV as a PDF the same day.',
            buttons: [
              { text: 'Ask for My CV', link: email },
              { text: 'Get in Touch', link: pageLink('contact') },
            ],
          },
        },
      ],
    },
    {
      key: 'projects',
      title: 'Projects',
      route: '/projects',
      description:
        'Selected projects by Sam Whitfield: experiment programmes, metric design and analyses that changed product decisions, with the results each one delivered.',
      sections: [
        {
          variant: 'hero.split',
          content: {
            eyebrow: 'Projects',
            heading: 'Work I am proud of, with the numbers.',
            body: 'Three pieces of work told properly: the question, what I did and what changed. Details are shared with each employer’s permission.',
            buttons: [
              { text: 'Ask for My CV', link: email },
              { text: 'See Experience', link: pageLink('experience') },
            ],
            image: {
              art: 'stripes',
              alt: 'A whiteboard covered in a funnel diagram and sticky notes',
            },
          },
        },
        {
          variant: 'work.cases',
          content: {
            eyebrow: 'Case studies',
            heading: 'Three projects',
            body: 'Each one written up in under a minute’s read.',
            items: [
              {
                title: 'Onboarding drop-off, down 18%',
                meta: 'Fernway Bank · 2024',
                text: 'Mapped where new savers gave up, ran six tests on the identity step and shipped the two that worked. The team now runs every change through the same read-out.',
                image: { art: 'rings', alt: 'A funnel chart showing onboarding before and after' },
              },
              {
                title: 'Delivery dates worth £2.1m',
                meta: 'Pennine Home · 2021',
                text: 'Showed that a vague delivery date at checkout lost more orders than price. A two-week test of exact dates became the default.',
                image: {
                  art: 'stack',
                  alt: 'A checkout page with a delivery date picker highlighted',
                },
              },
              {
                title: 'One definition of an active user',
                meta: 'Loop · 2018',
                text: 'Three teams, three numbers. I ran the workshop, wrote the definition and built it into the warehouse so the board pack and the app agreed.',
                image: { art: 'grid', alt: 'A single metric definition written up on screen' },
              },
            ],
          },
        },
        {
          variant: 'text.quote',
          content: {
            eyebrow: 'How I work',
            heading: 'Sam Whitfield',
            body: 'A good analysis ends with a decision someone can make on Monday morning.',
            buttons: [{ text: 'Get in Touch', link: pageLink('contact') }],
            image: { art: 'portrait', alt: 'Sam Whitfield' },
          },
        },
        {
          variant: 'cta.band',
          content: {
            heading: 'Have a problem like these?',
            body: 'I am interviewing for senior and lead analyst roles now.',
            buttons: [
              { text: 'Email Sam', link: email },
              { text: 'Call Sam', link: phone },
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
        'Contact Sam Whitfield about senior product analyst roles in Manchester or remote. Email, phone, notice period and what Sam is looking for next.',
      sections: [
        {
          variant: 'contact.directory',
          content: {
            eyebrow: 'Contact',
            heading: 'The quickest ways to reach me',
            body: 'I reply to every message within a day.',
            items: [
              { icon: 'mail', title: 'Email', text: 'sam@samwhitfield.co.uk' },
              { icon: 'phone', title: 'Phone', text: '07700 900 184' },
              { icon: 'map', title: 'Based in', text: 'Chorlton, Manchester' },
            ],
            fields: [],
            buttons: [],
            note: 'Recruiters welcome; please include the salary range.',
          },
        },
        {
          variant: 'faq.stacked',
          content: {
            eyebrow: 'Before we talk',
            heading: 'What I am looking for',
            items: [
              {
                title: 'What roles?',
                text: 'Senior or lead product analyst, embedded with product teams, permanent.',
              },
              {
                title: 'Where?',
                text: 'Manchester hybrid, or fully remote in the UK. Happy in an office two days a week.',
              },
              { title: 'Notice period?', text: 'One month. I could start in early March 2027.' },
              { title: 'Right to work?', text: 'Yes, I am a UK citizen. No sponsorship needed.' },
            ],
          },
        },
        {
          variant: 'contact.form',
          content: {
            eyebrow: 'Send a message',
            heading: 'Tell me about the role',
            body: 'A link to the job description is perfect.',
            items: [{ icon: 'mail', title: 'Email', text: 'sam@samwhitfield.co.uk' }],
            fields: [
              { title: 'Your name', meta: 'text', text: 'Your name' },
              { title: 'Email', meta: 'email', text: 'you@company.co.uk' },
              { title: 'Company', meta: 'text', text: 'Where you work' },
              {
                title: 'About the role',
                meta: 'textarea',
                text: 'The role, the team, and a link to the job description',
              },
            ],
            buttons: [{ text: 'Send Message' }],
          },
        },
      ],
    },
  ],
};
