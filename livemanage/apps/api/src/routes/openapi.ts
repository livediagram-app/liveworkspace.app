// GET /api/openapi.json: the public API, written from the same list the tests hold the routes to.
import {
  RHYTHMS,
  REVIEW_STATUSES,
  SENTIMENTS,
  STYLE_BACKDROPS,
  STYLE_COLOURS,
  type RecordKind,
} from '@livemanage/people';
import { createOpenApiRoute } from '@liveworkspace/api-kit/openapi-route';
import type { JsonSchema, OpenApiDocument } from '@liveworkspace/api-kit/openapi-types';
import { json, methodNotAllowed, notFound } from '../responses';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Operation = readonly [method: Method, path: string, summary: string, body?: JsonSchema];

const text = { type: 'string' };
const maybe = (schema: JsonSchema) => ({ anyOf: [schema, { type: 'null' }] });
const day = { type: 'string', format: 'date' };
const version = { type: 'integer', description: 'The version the change was made from.' };
const object = (properties: Record<string, JsonSchema>, required: string[] = []): JsonSchema => ({
  type: 'object',
  properties,
  ...(required.length ? { required } : {}),
});
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

export const OPERATIONS: readonly Operation[] = [
  [
    'get',
    '/persons',
    'List the people you can open; shared=1 lists who others shared with you instead, each with your role and its ownerName',
  ],
  [
    'post',
    '/persons',
    'Add a person, private to you. A token can’t add one to a space other people are in',
    object({ name: text, details: ref('Details'), file: text, folderId: text, teamId: text }),
  ],
  ['get', '/persons/{id}', 'Read a person’s file'],
  [
    'patch',
    '/persons/{id}',
    'Change a person’s name or details',
    object({ name: text, details: ref('Details') }),
  ],
  ['delete', '/persons/{id}', 'Move a person to the Trash'],
  ['get', '/images', 'List your Image Gallery, or a team’s with `team`'],
  ['post', '/images', 'Upload a photo, sent as the body, to put in a person’s details'],
  ['get', '/images/{imageId}', 'Read a person’s photo, naming the person as `d`'],
  ['delete', '/images/{imageId}', 'Delete a picture from the gallery'],
  ['post', '/persons/{id}/copy', 'Copy a person', object({ name: text })],
  ['get', '/persons/{id}/move', 'What moving a person would do, before they move'],
  [
    'post',
    '/persons/{id}/move',
    'Move a person to another folder of their space. Only the person themselves moves one to another space',
    object({ folderId: maybe(text), teamId: maybe(text) }),
  ],
  ['post', '/persons/{id}/archive', 'Put a person in the Archive'],
  [
    'post',
    '/persons/{id}/unarchive',
    'Bring a person back from the Archive',
    object({ folderId: text, teamId: text }),
  ],
  [
    'post',
    '/persons/{id}/records',
    'Add a catchup, performance entry, meeting, comment, journey or action',
    object({ record: ref('Record') }, ['record']),
  ],
  [
    'put',
    '/persons/{id}/records/{recordId}',
    'Change a record',
    object({ version, record: ref('Record') }, ['version', 'record']),
  ],
  ['delete', '/persons/{id}/records/{recordId}', 'Delete a record'],
  [
    'put',
    '/persons/{id}/records/{recordId}/actions/{actionId}',
    'Finish or reopen an action',
    object({ doneOn: { anyOf: [day, { type: 'null' }] } }, ['doneOn']),
  ],
  ['get', '/persons/{id}/summary/{recordId}', 'Preview a catchup’s summary email'],
  [
    'post',
    '/persons/{id}/reviews',
    'Start a performance review',
    object({ content: ref('Review') }, ['content']),
  ],
  [
    'put',
    '/persons/{id}/reviews/{reviewId}',
    'Change or complete a review',
    object({ version, status: { enum: REVIEW_STATUSES }, content: ref('Review') }, [
      'version',
      'content',
    ]),
  ],
  ['delete', '/persons/{id}/reviews/{reviewId}', 'Delete a review'],
  [
    'post',
    '/persons/{id}/reminders',
    'Add a reminder for the next catchup',
    object({ text }, ['text']),
  ],
  [
    'put',
    '/persons/{id}/reminders/{reminderId}',
    'Change, finish or reopen a reminder',
    object({ text, doneOn: maybe(day), after: maybe(text) }, ['text']),
  ],
  ['delete', '/persons/{id}/reminders/{reminderId}', 'Delete a reminder'],
  [
    'post',
    '/persons/{id}/files',
    'Connect a file',
    object({ app: text, itemId: text }, ['app', 'itemId']),
  ],
  ['delete', '/persons/{id}/files/{fileId}', 'Disconnect a file'],
  ['get', '/actions', 'List every action agreed with the people you can open'],
  ['get', '/trash', 'List the people in your Trash'],
  ['post', '/trash/{id}/restore', 'Restore a person'],
  ['get', '/tokens/current', 'Read whose token this is'],
];

const list = (items: JsonSchema) => ({ type: 'array', items });
const yes = { type: 'boolean' };
const whole = { type: 'integer' };

/** Each kind of record, by the fields its reader takes (`@livemanage/people` records.ts). */
const ACTIONS = list(
  object({ id: text, text, due: maybe(day), doneOn: maybe(day), assignee: maybe(text) }),
);
export const RECORDS: Readonly<Record<RecordKind, JsonSchema>> = {
  catchup: object(
    {
      kind: { const: 'catchup' },
      date: day,
      time: maybe({ type: 'string', description: '24 hour, such as 09:30' }),
      minutes: maybe(whole),
      draft: yes,
      sentiment: maybe({ enum: SENTIMENTS }),
      headline: text,
      parts: list(
        object({
          id: text,
          heading: text,
          text,
          shared: {
            ...yes,
            description: 'Whether the summary email may hold it. Set in the app, never by a token.',
          },
        }),
      ),
      themes: list(text),
      actions: ACTIONS,
    },
    ['kind', 'date'],
  ),
  performance: object(
    {
      kind: { const: 'performance' },
      date: day,
      title: text,
      good: yes,
      text,
      themes: list(text),
      catchup: maybe(text),
    },
    ['kind', 'date', 'title', 'good'],
  ),
  meeting: object({ kind: { const: 'meeting' }, date: day, title: text, text, actions: ACTIONS }, [
    'kind',
    'date',
    'title',
  ]),
  comment: object({ kind: { const: 'comment' }, date: day, text }, ['kind', 'date', 'text']),
  action: object({ kind: { const: 'action' }, date: day, actions: ACTIONS }, [
    'kind',
    'date',
    'actions',
  ]),
  journey: object(
    {
      kind: { const: 'journey' },
      date: day,
      title: text,
      phases: list(
        object({
          id: text,
          title: text,
          steps: list(
            object({
              id: text,
              title: text,
              text,
              doneOn: maybe(day),
              action: {
                ...maybe(text),
                description:
                  'The id of the action in `actions` this step became. Null for a plain step.',
              },
              course: object({ itemId: text, courseId: text }),
            }),
          ),
        }),
      ),
      actions: ACTIONS,
    },
    ['kind', 'date', 'title'],
  ),
};
export const REVIEW = object(
  {
    title: text,
    start: day,
    end: day,
    rating: maybe({ ...whole, description: 'A step on the person’s scale, 1 the lowest' }),
    strengths: text,
    improve: text,
    goals: text,
    summary: text,
    pinned: list(text),
  },
  ['start', 'end'],
);

export const DETAILS = object({
  title: text,
  team: text,
  relation: text,
  since: maybe(day),
  email: maybe({
    ...text,
    description: 'Once there is one, only a person changes it, in the app.',
  }),
  photo: maybe({ ...text, description: 'The id `POST /images` answered' }),
  rhythm: { enum: RHYTHMS },
  nudge: {
    oneOf: [
      object({ mode: { enum: ['usual', 'off'] } }, ['mode']),
      object({ mode: { const: 'days' }, days: { type: 'integer', minimum: 1, maximum: 365 } }, [
        'mode',
        'days',
      ]),
    ],
  },
  planned: maybe(object({ date: day }, ['date'])),
  actionsTo: {
    anyOf: [
      { type: 'null' },
      { const: 'file' },
      object({ planId: text, board: text, column: text }, ['planId', 'board', 'column']),
    ],
    description:
      'Null: the Inbox of whoever each action is for. `file`: nowhere else. A plan board is chosen in the app, never by a token.',
  },
  scale: {
    ...list(text),
    minItems: 2,
    maxItems: 10,
    description: 'What each rating means, lowest first. Your own is part of Pro',
  },
  style: object({ colour: { enum: STYLE_COLOURS }, backdrop: { enum: STYLE_BACKDROPS } }, [
    'colour',
    'backdrop',
  ]),
});

export const build = (): OpenApiDocument => ({
  openapi: '3.1.0',
  info: {
    title: 'livemanage API',
    version: '1',
    description: 'Private files about the people you work with. Every request needs an API token.',
  },
  servers: [{ url: 'https://www.livemanage.app/api' }],
  tags: [],
  paths: OPERATIONS.reduce<OpenApiDocument['paths']>((paths, [method, path, summary, body]) => {
    paths[path] = {
      ...paths[path],
      [method]: {
        summary,
        parameters: [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
          name,
          in: 'path',
          required: true,
          schema: text,
        })),
        ...(body ? { requestBody: { content: { 'application/json': { schema: body } } } } : {}),
        responses: {
          '2XX': { description: 'Done' },
          '401': { description: 'No token, or one that has ended' },
          '403': { description: 'Your access does not allow it' },
          '404': { description: 'Not here, or not yours to open' },
          ...(method === 'put' ? { '409': { description: 'Changed since that version' } } : {}),
        },
        security: [{ token: [] }],
      },
    };
    return paths;
  }, {}),
  components: {
    securitySchemes: { token: { type: 'http', scheme: 'bearer' } },
    schemas: {
      Details: DETAILS,
      Record: { oneOf: Object.values(RECORDS) },
      Review: REVIEW,
    },
  },
});

export const handleOpenapi = createOpenApiRoute({ build, json, methodNotAllowed, notFound });
