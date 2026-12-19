// The course tools' input and output shapes (docs/specs/030-knowledgebase/courses.md "Agents build, people answer";
// Work Tracker 1872): list_courses and assign_course. A course is named by its id or its title; Chosen People by
// name or account id, at most 200.
import { z } from 'zod';
import { COURSE_PEOPLE_MAX } from '@liveknowledge/api-schema';

const documentId = z.string().describe('The knowledgebase id (from find_documents).');
const next = z.string().describe('The tool to call next for more, and with what.');
const audience = z
  .enum(['everyone', 'people', 'organisation'])
  .describe(
    'Who it is for: everyone (Everyone in the Team), people (Chosen People) or organisation (The Whole Organisation).',
  );
const person = z
  .string()
  .min(1)
  .max(120)
  .describe('A person by their name as the team knows them (ignoring case), or their account id.');
const people = (what: string) =>
  z.array(person).min(1).max(COURSE_PEOPLE_MAX).optional().describe(what);

const courseRow = z.object({
  id: z.string().describe('The course id.'),
  title: z.string().describe('The course title.'),
  state: z
    .enum(['draft', 'open'])
    .describe('draft (only Editors see it) or open (its audience is asked).'),
  audience,
  steps: z.number().describe('How many pages it reads.'),
  dueAt: z.number().optional().describe('When it is due (ms since 1970), if it has a due date.'),
  assigned: z.number().describe('How many people it is for.'),
  started: z.number().describe('How many have started it.'),
  passed: z.number().describe('How many have passed it.'),
});

export const listCoursesShape = { documentId };
export const listCoursesOutput = {
  count: z.number().describe('How many courses the connection sees.'),
  courses: z.array(courseRow).describe('Each course, the connection’s own first.'),
  next,
};

export const assignCourseShape = {
  documentId,
  course: z
    .string()
    .min(1)
    .describe(
      'The course: its id, or its title when one course alone has that title (list_courses).',
    ),
  audience: audience
    .optional()
    .describe(
      'Who it is for. everyone and organisation need an admin in person, so a connection is refused them unless the ' +
        'course is already so; people is always open. Left out with people, add or remove, it is people.',
    ),
  people: people('Chosen People, the whole list: who it is for from now on.'),
  add: people('Chosen People to add to the list as it stands.'),
  remove: people(
    'Chosen People to take off the list as it stands. Their answers are kept, shown apart from the audience.',
  ),
};
export const assignCourseOutput = {
  course: courseRow.describe('The course as it is now.'),
  people: z
    .array(z.object({ id: z.string(), name: z.string() }))
    .describe('Chosen People by name, when that is who it is for; else empty.'),
  next,
};
