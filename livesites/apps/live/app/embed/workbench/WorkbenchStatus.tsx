'use client';

// The workbench page's status screens (docs/specs/013-workspace/blueprints/workbench-embeds.md "Presentation and UX", WB33,
// WB65), shared by every editor, in this one's words.
import type { WorkbenchScope } from '@livesites/api-schema';
import {
  createWorkbenchStatus,
  WORKSPACE_STATUS_COPY,
} from '@liveworkspace/workbench/components/embed/WorkbenchStatus';
import { LoadErrorCard } from '@/components/chrome/LoadErrorCard';

export const WorkbenchStatus = createWorkbenchStatus<WorkbenchScope>({
  copy: {
    site: {
      opening: 'Opening your site…',
      refusedHeading: 'Open this site from your workbench',
      refusedBody: 'This link works once, for a minute. Open the site again from your workbench.',
    },
    workspace: WORKSPACE_STATUS_COPY,
  },
  itemScope: 'site',
  LoadErrorCard,
});
