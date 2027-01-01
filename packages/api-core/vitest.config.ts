import { defineProject } from '@liveworkspace/vitest-config';

const WHOLE = { statements: 100, branches: 100, functions: 100, lines: 100 };

// What decides who a caller is, or what they may do, is held at 100%, as each product's api holds its own GATE_KEEPERS.
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        // A gap here opens an item, or one tab of it, to somebody its grant does not.
        'src/routes/access.ts': WHOLE,
        // A gap here hands a request somebody else's identity.
        'src/person-identity.ts': WHOLE,
        // A gap here lets a save relabel or reword somebody else's comment, or shows a reader other people's ids.
        'src/comments.ts': WHOLE,
        // A gap here leaves an item's owner with no email for a comment, or with two.
        'src/comment-emails.ts': WHOLE,
        // A gap here lets a changeset past the checks its product binds: whose tab, what is held, which revision.
        'src/changesets/request.ts': WHOLE,
        'src/changesets/submit.ts': WHOLE,
        'src/changesets/write.ts': WHOLE,
        'src/changesets/revert.ts': WHOLE,
        'src/changesets/room-op.ts': WHOLE,
        // A gap here writes a changeset its author may not, or shows a history to somebody who cannot open its tab.
        'src/routes/changesets.ts': WHOLE,
        // A gap here lets somebody into a room they may not join, or lets them say who they are.
        'src/routes/room-routes.ts': WHOLE,
        // A gap here lets in a room's caller the internal way, or pins a fact no worker verified.
        'src/room-session.ts': WHOLE,
        'src/room-internal.ts': WHOLE,
        'src/room-rules.ts': WHOLE,
        // A gap here hands an item a request its grant does not cover, or starts one as somebody else's.
        'src/routes/item-doors.ts': WHOLE,
        // A gap here reads a team to somebody outside it, or deletes what its caller may not.
        'src/routes/teams.ts': WHOLE,
        'src/routes/trash.ts': WHOLE,
        'src/routes/index-routes.ts': WHOLE,
        'src/routes/account.ts': WHOLE,
        // A gap here sends an email in the name of somebody who may not, or renames a tab past a one-tab link.
        'src/routes/notify-action.ts': WHOLE,
        'src/routes/tab-name.ts': WHOLE,
        // A gap here saves over somebody's newer work, or lets a one-tab link past its tab.
        'src/routes/tab-put.ts': WHOLE,
        // A gap here lets a caller graft in a tab they cannot edit, or put one into an item they cannot.
        'src/routes/tab-link.ts': WHOLE,
        // A gap here lets somebody write, reword or remove a comment they may not, or lists threads they cannot read.
        'src/routes/comment-routes.ts': WHOLE,
        'src/routes/comment-list.ts': WHOLE,
        // A gap here answers a view with a tab its reader cannot open, or with what a Community visitor may not see.
        'src/routes/item-views.ts': WHOLE,
        // A gap here reads a link's level as more than it gives.
        'src/index-adapters.ts': WHOLE,
        // A gap here shows a stranger's agent to the room, or shows one at a level it does not hold.
        'src/routes/agent-presence.ts': WHOLE,
      },
    },
  },
});
