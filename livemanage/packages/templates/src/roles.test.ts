import { describe, expect, it } from 'vitest';
import { familiesOf } from './families';
import { suggestedJourneys } from './index';
import { COMMON_ROLES, JOB_ROLES, ROLES_BY_INDUSTRY } from './roles';

const NAMES = JOB_ROLES.map((role) => role.name);

describe('the job roles', () => {
  it('holds each once, however its letters are cased', () => {
    const seen = NAMES.map((name) => name.toLowerCase());
    expect(seen.filter((name, i) => seen.indexOf(name) !== i)).toEqual([]);
  });
  it.each(Object.entries(ROLES_BY_INDUSTRY))('sorts %s from A to Z', (_, lines) => {
    const names = lines.map((line) => line.split(' | ')[0]!);
    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, 'en')));
  });
  it('keeps the first 25, and has the ones asked for', () => {
    const asked = [
      'Software Engineer',
      'Senior Software Engineer',
      'Engineering Manager',
      'QA Engineer',
      'DevOps Engineer',
      'Product Designer',
      'UX Researcher',
      'Product Manager',
      'Project Manager',
      'Data Analyst',
      'Data Scientist',
      'Sales Representative',
      'Account Manager',
      'Marketing Manager',
      'Content Writer',
      'Customer Support Agent',
      'Customer Success Manager',
      'Operations Manager',
      'HR Manager',
      'Recruiter',
      'Finance Manager',
      'Accountant',
      'Office Manager',
      'Team Lead',
      'Head of Department',
      'Hotel Receptionist',
      'Registered Nurse',
      'Server',
      'Sales Manager',
      'Store Manager',
      'Teacher',
      'Electrician',
    ];
    expect(asked.filter((name) => !NAMES.includes(name))).toEqual([]);
  });
  it('covers the industries the spec names', () => {
    expect(Object.keys(ROLES_BY_INDUSTRY).toSorted()).toEqual([
      'Customer Service',
      'Education and Childcare',
      'Engineering and Science',
      'Finance and Legal',
      'Healthcare and Care',
      'Hospitality and Travel',
      'Leadership and Office',
      'Marketing and Media',
      'Operations and Logistics',
      'People and HR',
      'Product, Design and Data',
      'Retail and Personal Services',
      'Sales',
      'Technology',
      'Trades and Construction',
    ]);
  });
  it('says nothing of who does the job', () => {
    expect(
      NAMES.filter((name) =>
        /(sales|fore|fire|post|repair|handy)(man|men)\b|(wo)m[ae]n\b|\b(waitress|hostess|stewardess|actress|lady|maid)\b/i.test(
          name,
        ),
      ),
    ).toEqual([]);
  });
  it('has no blank name, and parts each from its other words once', () => {
    expect(NAMES.filter((name) => !name || name !== name.trim() || name.includes('|'))).toEqual([]);
  });
  it('shows common ones that are in the list', () => {
    expect(COMMON_ROLES.filter((name) => !NAMES.includes(name))).toEqual([]);
    expect(new Set(COMMON_ROLES).size).toBe(8);
  });
});

describe('what a role says someone does', () => {
  it.each([
    ['Software Engineer', ['engineering']],
    ['Engineering Manager', ['engineering', 'leadership']],
    ['IT Support Technician', ['support']],
    ['Sales Representative', ['sales']],
    ['Sales Assistant', ['retail']],
    ['Store Manager', ['retail', 'leadership']],
    ['Hotel Receptionist', ['hospitality']],
    ['Head Chef', ['hospitality', 'leadership']],
    ['Server', ['hospitality']],
    ['Server Engineer', ['engineering']],
    ['Registered Nurse', ['healthcare']],
    ['Medical Receptionist', ['healthcare']],
    ['Care Assistant', ['healthcare']],
    ['Teaching Assistant', ['education']],
    ['Delivery Driver', ['trades']],
    ['Maintenance Technician', ['trades']],
    ['Bookkeeper', ['operations']],
    ['Civil Engineer', []],
    ['Architect', []],
    ['Software Architect', ['engineering']],
    ['Interior Designer', []],
    ['Data Entry Clerk', []],
    ['Help Desk Analyst', ['support']],
    ['Cyber Security Analyst', ['engineering']],
    ['Beauty Therapist', ['retail']],
    ['Falconer', []],
    ['', []],
  ])('%s', (role, families) => {
    expect(familiesOf(role)).toEqual(families);
  });
  it.each([
    ['Hotel Receptionist', 'first-month-with-customers'],
    ['Sales Representative', 'sales-ramp-up'],
    ['Software Engineer', 'engineer-ramp-up'],
    ['Electrician', 'hands-on-ramp-up'],
    ['Falconer', 'new-starter'],
  ])('offers a %s the journey made for it first', (role, id) => {
    const offered = suggestedJourneys(role, 3);
    expect(offered).toHaveLength(3);
    expect(offered[0]!.id).toBe(id);
    expect(offered.some((t) => t.id === 'new-starter')).toBe(true);
  });
  it('sends no role outside technology to a journey about code', () => {
    const technical = [
      ...ROLES_BY_INDUSTRY.Technology,
      ...ROLES_BY_INDUSTRY['Product, Design and Data'],
    ].map((line) => line.split(' | ')[0]);
    expect(
      NAMES.filter((name) => familiesOf(name).includes('engineering') && !technical.includes(name)),
    ).toEqual([]);
  });
});
