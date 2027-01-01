// The OpenAPI entries of the doors every product's api answers alike for moving an item (@liveworkspace/index-app
// move-doors.ts), and the `team` query of its folder list (folders-route.ts).

/** `GET /folders?team=`: whose folders. */
export const FOLDERS_TEAM_QUERY = {
  name: 'team',
  required: false,
  description:
    "Whose folders: `personal` (the default, the caller's own space), a team's id, or `all` for every space the caller is in.",
};

const people = {
  type: ['object', 'null'],
  properties: {
    count: { type: 'integer' },
    names: { type: 'array', items: { type: 'string' } },
  },
  required: ['count', 'names'],
};

/** What `GET /<collection>/{id}/move` answers (@liveworkspace/index-app `ItemMovePlan`). */
const PLAN = {
  type: 'object',
  properties: {
    move: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        name: { type: 'string' },
        from: {
          type: 'object',
          properties: {
            teamId: { type: ['string', 'null'] },
            folderId: { type: ['string', 'null'] },
          },
          required: ['teamId', 'folderId'],
        },
        to: {
          type: 'object',
          properties: { teamId: { type: ['string', 'null'] } },
          required: ['teamId'],
        },
        changesSpace: { type: 'boolean' },
        gains: people,
        loses: people,
        linked: { type: 'boolean' },
        posted: { type: 'boolean' },
        version: { type: 'string' },
      },
      required: ['id', 'name', 'from', 'to', 'changesSpace', 'gains', 'loses', 'linked', 'posted'],
    },
  },
  required: ['move'],
};

/** Both doors, for one product's manifest. */
export const moveRoutes = <Auth extends string>(product: {
  /** Its collection, `projects`, and the manifest's tag for it. */
  collection: string;
  tag: string;
  /** What it calls one: `plan`. */
  word: string;
  auth: Auth;
  /** The answer once moved: `{ project: ProjectSummary }`. */
  moved: Record<string, unknown>;
}) => {
  const { collection, tag, word, auth } = product;
  const shared = {
    path: `/${collection}/{id}/move`,
    segment: collection,
    tag,
    auth,
    tokenUsable: true,
  };
  return [
    {
      ...shared,
      method: 'GET' as const,
      summary: `What moving a ${word} to a space would do, before it moves: who gains and who loses access, and whether it has a share link (which keeps working) or a Community post.`,
      query: [
        {
          name: 'team',
          required: false,
          description:
            "The space it would go to: a team's id, or `personal`. Left out, the space it is in.",
        },
      ],
      responseSchema: PLAN,
      statuses: [200, 400, 401, 403, 404, 409],
    },
    {
      ...shared,
      method: 'POST' as const,
      summary: `Move a ${word} to a folder (folderId, null for the top) of the space it is in, or of another one (teamId: a team, or personal for the caller’s own space), which changes who can open it.`,
      requestSchema: {
        type: 'object',
        properties: {
          folderId: { type: ['string', 'null'] },
          teamId: { type: ['string', 'null'] },
        },
      },
      responseSchema: product.moved,
      statuses: [200, 400, 401, 403, 404, 409],
    },
  ];
};
