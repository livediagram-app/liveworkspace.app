'use client';

// The workbench session the page runs under (docs/specs/013-workspace/blueprints/workbench-embeds.md
// "The editor in a workbench", "The workspace frame"): provided by WorkbenchAuthBridge on /embed/workbench, null
// everywhere else. A design-scope session names its site; a workspace session names none at the frame's
// level, and the frame provides a session naming the open site around the editor it shows. The editor reads
// it to take the workbench branch of every gate; the Explorer reads its scope to take the workbench surface.
import { createContext, useContext } from 'react';
import type {
  WorkbenchEndReason,
  WorkbenchPerson,
  WorkbenchRole,
  WorkbenchScope,
} from '@livesites/api-schema';
import type { WorkbenchPort } from '@/lib/workbench/workbench-port';

// Where the editor in a workspace frame is, for `livesites:place`.
export type SitePlace = {
  siteId: string;
  siteName: string;
  tabId: string;
  tabName: string;
  role: WorkbenchRole;
};

// What a workspace frame lends the editor it shows.
export type WorkspaceFrameHooks = {
  // Back to where the site was opened from (WB59).
  back: () => void;
  // Where Back goes, for its accessible name.
  backTitle: string;
  // The editor says where it is; the frame tells the workbench.
  reportSitePlace: (place: SitePlace) => void;
};

export type WorkbenchSession = {
  scope: WorkbenchScope;
  // The live `lvw_` secret, in memory only; renewal swaps it.
  secret: string;
  // The site the editor shows; null at a workspace frame's own level.
  siteId: string | null;
  // The tab the workbench asked for, or null for the site's first.
  tabId: string | null;
  // A workspace frame opening a site shared with the person opens it by its link (WB53).
  shareCode: string | null;
  origin: string;
  level: WorkbenchRole;
  expiresAt: number;
  person: WorkbenchPerson;
  // The workbench's name from `hello-ack`, for copy ("Reconnect in Acme Editor").
  workbenchName: string;
  port: WorkbenchPort;
  // Why the page stopped editing, or null while it edits.
  ended: Exclude<WorkbenchEndReason, 'refused'> | null;
  // The editor reports an end it learnt of (a trashed site, a refused session, a closed room).
  end: (reason: Exclude<WorkbenchEndReason, 'refused'>) => void;
  // The workspace frame's hooks for the editor it shows; null in the site scope.
  frame: WorkspaceFrameHooks | null;
};

// A session naming the site the editor shows: every design-scope session, and a workspace frame's around
// its open site.
export type WorkbenchSiteSession = WorkbenchSession & { siteId: string };

export const WorkbenchSessionContext = createContext<WorkbenchSession | null>(null);

export function useWorkbenchSession(): WorkbenchSession | null {
  return useContext(WorkbenchSessionContext);
}

const namesSite = (s: WorkbenchSession | null): s is WorkbenchSiteSession =>
  s !== null && s.siteId !== null;

// The session as the editor reads it: null outside a workbench, and at a workspace frame's own level.
export function useWorkbenchSiteSession(): WorkbenchSiteSession | null {
  const session = useWorkbenchSession();
  return namesSite(session) ? session : null;
}
