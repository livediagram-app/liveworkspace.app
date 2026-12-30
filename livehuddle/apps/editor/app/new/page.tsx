'use client';

import dynamic from 'next/dynamic';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { EditorHeader } from '@/components/chrome/EditorHeader';
import { ApiErrorPage } from '@liveworkspace/workbench/components/chrome/ApiErrorPage';
import type { NewDocumentSettings } from './new-document-settings';
import { DocumentLoading } from '@/components/chrome/DocumentLoading';
import { OpeningScreen } from '@/components/chrome/OpeningScreen';
import { useAccountBootstrap } from '@/hooks/persistence/useAccountBootstrap';
import { useCtaAttribution } from './useCtaAttribution';
import { apiCreateDocument, apiLoadSelf, apiSaveSelf } from '@/lib/api-client';
import {
  createFailureCopy,
  createIdsFor,
  type CreateFailure,
  type CreateIds,
} from './create-failure';
import { offlineCreateDocument } from '@/lib/offline/offline-store';
import { moveThisBrowserItem, readThisBrowserNew } from '@liveworkspace/explorer/this-browser';
import { isOfflineLocation } from '@/lib/save-locations';
import { useNewDocumentLocation } from './useNewDocumentLocation';
import { randomColor, randomName, type Participant } from '@/lib/identity';
import { firstVisitName } from '@/app/document/[id]/resolve-participant';
import { titleCaseType, track } from '@/lib/telemetry';
import { trackDailyReturn } from '@/lib/daily-return';
import { markNameConfirmed } from '@/lib/local-identity';
import { ensureGuestIdentity } from '@/lib/guest-identity';
import { ensureGuestToken } from '@/lib/guest-token';
import { useGuestId } from '@/hooks/persistence/useGuestId';
import { handTemplatePick } from '@liveworkspace/explorer';
import {
  templateFamilyOf,
  untitledNameForTemplate,
  type TemplateKind,
} from '@livehuddle/templates';
import { creationIntentOf } from '@livehuddle/api-schema';
import {
  choosePlacementAgainUrl,
  linkedTemplateKind,
  newSpaceStartFirst,
  newSpaceKind,
  placementParamsFromSearch,
  startPresetQuery,
  startsBlank,
  startsMeeting,
  MEETING_DOCUMENT_NAME,
} from '@/lib/new-document-params';
import { backOutTarget } from '@liveworkspace/workbench/lib/back-out';
import { themeTelemetryLabel } from '@/lib/theme-telemetry-label';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { useResolveSelf } from '@liveworkspace/workbench/hooks/persistence/useResolveSelf';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { handStartQuery } from '@liveworkspace/workbench/components/start/start-query';
import {
  handStartChoice,
  type StartChoice,
} from '@liveworkspace/workbench/components/start/start-first';
import { StartFirstScreen } from './StartFirstScreen';
import { closeStartForBlank } from '@/components/start/close-start-for-blank';
import { isBlankTemplate } from '@livehuddle/templates';
import { NEW_DOCUMENT_THEME_ID, newDocumentTabs } from '@/lib/new-document-content';
import { withTabOpensAs } from '@livehuddle/document';
import { startMeeting } from '@/lib/meeting/meeting-actions';
import { accountMeetingRoom } from '@/lib/meeting/meeting-room';

// In-place handoff (docs/specs/007-editor/new-document-route.md): once a document is created, this page
// renders the editor itself under the rewritten /document/<id> URL instead of paying for a second page
// load. `loadEditor` is also called on mount to fetch the chunk ahead; if it still isn't in at
// handoff, the opening screen holds at its "opening" stage.
const loadEditor = () => import('@/app/document/[id]/editor-page');
const EditorPage = dynamic(loadEditor, {
  ssr: false,
  loading: () => <OpeningScreen />,
});

// Create a new Space, see docs/specs/007-editor/new-document-route.md "No welcome screen": /new has no screen of its
// own. It owns the identity bootstrap and the create, made on mount from what the URL asks for (a linked template,
// else the Blank Space), then hands off to the editor in place, which opens an empty tab on Start a Space.
const PENDING_SELF: Participant = {
  id: 'pending',
  name: 'Guest',
  color: '#0ea5e9',
  status: 'online',
};

// The start-first category (`?category=`), read as an external store whose server snapshot is null: the static export
// prerenders the page without a query string, so the hydration render matches the server HTML (the opening screen).
// The URL does not change under the page, so nothing needs to subscribe.
const subscribeNever = () => () => {};
const startFirstFromUrl = () => newSpaceStartFirst(window.location.search);
const noStartFirst = () => null;

export default function NewDocumentPage() {
  // Stable placeholder so the first paint matches the SSG render; the
  // real participant lands once the identity has resolved.
  // Sign-in wiring (the token provider), the same
  // hook as the editor route; see hooks/useAccountBootstrap.ts.
  const { authLoaded, sessionAnswered, accountUserId, accountDisplayName } = useAccountBootstrap();

  // Who is creating (docs/specs/003-system-architecture/react-state-and-effects.md): derived during render.
  // The base is the account id once auth has settled, else the guest id read from its store, with a name and
  // colour seeded once per visit. `selfOverride` holds what replaces it: the stored profile, the name
  // chosen in the wizard, or the commit's fallback. Until auth settles it is the 'pending' placeholder.
  // A guest's id is their guest token's, resolved before any owner-scoped call
  // (docs/specs/014-identity/auth-and-guest-access.md): until then `self` stays
  // 'pending', which gates every owner-scoped read below.
  const guestId = useGuestId(authLoaded, accountUserId);
  const [guestSeed] = useState(() => ({ name: randomName(), color: randomColor() }));
  // A signed-in person is seeded with their account name, as the editor seeds them; a guest with the random one.
  const seedName = firstVisitName(accountUserId, accountDisplayName, guestSeed.name);
  const seed = useMemo(
    () => ({ name: seedName, color: guestSeed.color }),
    [seedName, guestSeed.color],
  );
  const [selfOverride, setSelf] = useState<Participant | null>(null);
  const baseId = authLoaded ? (accountUserId ?? guestId) : null;
  const self: Participant =
    selfOverride && (baseId === null || selfOverride.id === baseId)
      ? selfOverride
      : baseId
        ? { id: baseId, name: seed.name, color: seed.color, status: 'online' }
        : PENDING_SELF;
  const [submitting, setSubmitting] = useState(false);
  // A `/new?category=` link shows Start a Space before anything is made (new-document-route.md "Start first"); the
  // pick made there, once made, which the Space's own start then makes.
  const startCategory = useSyncExternalStore(subscribeNever, startFirstFromUrl, noStartFirst);
  const [startChoice, setStartChoice] = useState<StartChoice | null>(null);
  const startChoiceRef = useRef<StartChoice | null>(null);
  const waitingOnStart = !!startCategory && !startChoice;
  // Set once the created document has been handed to the in-place editor. The ref mirrors it for the
  // bfcache listener, which must stand down once this document IS the editor.
  const [openedId, setOpenedId] = useState<string | null>(null);
  const handedOff = useRef(false);
  // Set when the create fails: the card's copy and action (create-failure.ts). Shows instead of
  // navigating to the editor for a document that was never persisted (which would 404). The ref
  // keeps the last attempt's args so Retry can re-run the exact same create.
  const [createError, setCreateError] = useState<CreateFailure | null>(null);
  // Set by Start Blank links: the new tab opens with its start closed (closeStartForBlank).
  const explicitBlank = useRef(false);
  const lastCreateArgs = useRef<{
    kind: TemplateKind | null;
    // Where it goes (new-document-settings.ts): store and placement, decided at commit.
    settings: NewDocumentSettings;
    // The ids it wrote under, reused by its Retry (createIdsFor).
    ids: CreateIds;
  } | null>(null);

  // Landing funnel (docs/specs/019-marketing/landing-funnel.md): the public-page CTA that brought this visit
  // here, if any. Counts the arrival now and the document once it's committed.
  const cta = useCtaAttribution();

  // Where a new document is stored: Offline for a guest (docs/specs/006-document/save-locations.md), decided at
  // commit.
  const { resolveSaveLocation } = useNewDocumentLocation({
    authLoaded,
    sessionAnswered,
    accountUserId,
  });
  // Back out of /new to the page that opened it, or home (a bfcache restore before the handoff, below).
  const backOut = () => {
    const target = backOutTarget({
      referrer: document.referrer,
      origin: window.location.origin,
      historyLength: window.history.length,
    });
    debugLog(`[new] back out ${target}`);
    if (target === 'back') window.history.back();
    else window.location.assign('/');
  };

  useEffect(() => {
    document.title = 'New Space | livehuddle';
    // Fetch the editor's chunk while identity + the create run. Fire-and-forget: a failure here
    // just leaves `dynamic` to retry the import at handoff.
    loadEditor().catch(() => {});
  }, []);

  // Back/forward-cache restore before the handoff (the person left mid-create): creating again would trap Back
  // behind a page that always moves forward, so it backs out instead ("What a /new link can ask for").
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      // The start shown before anything is made has nothing to back out of: it shows again, as it was.
      const startFirstOpen =
        !!newSpaceStartFirst(window.location.search) && !startChoiceRef.current;
      if (e.persisted && !handedOff.current && !startFirstOpen) backOut();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useLayoutEffect(() => {
    // Wait for auth to settle so guest vs signed-in is known.
    if (!authLoaded) return;
    // Daily-active-returns signal (docs/specs/017-telemetry/telemetry.md): once-per-browser-per-UTC-day,
    // gated inside the helper.
    trackDailyReturn(!!accountUserId);
  }, [authLoaded, accountUserId]);
  // The stored profile, once the id is known: the account's, or a guest's signed one.
  const selfId = authLoaded ? (accountUserId ?? guestId) : null;
  useEffect(() => {
    if (!selfId) return;
    const local: Participant = { id: selfId, name: seed.name, color: seed.color, status: 'online' };
    let cancelled = false;
    void (async () => {
      const stored = await apiLoadSelf(selfId).catch(() => null);
      if (cancelled) return;
      if (stored) {
        setSelf({ ...stored, status: 'online' });
      } else {
        await apiSaveSelf(local).catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selfId, seed]);
  // Identity for the commit path. The session's chunk loads deferred, so a fast
  // click-through (or an e2e robot) can reach Create while `self` is still
  // the 'pending' placeholder — the identity bootstrap above hasn't run.
  // Creating then would file the document under the literal owner "pending":
  // a shared id every raced visitor collides on, and one the editor route
  // (fetching with the real id) 404s. So the commit resolves identity
  // itself: wait out the bootstrap (bounded — authLoaded flips by the
  // 5 s auth timeout at the latest), then fall back to the guest id.
  const { resolveSelf } = useResolveSelf(self, setSelf, ensureGuestIdentity);

  // Single commit point, for the create on mount and its Retry. Every new document starts on the
  // Default theme; either way we persist the document so the editor route lands on a real row.
  const themeId = NEW_DOCUMENT_THEME_ID;
  const commitNewDocument = async (
    templateKind: TemplateKind | null,
    settings: NewDocumentSettings,
    // Set by Retry: the failed attempt's ids, so a create that did land is not made twice.
    retrying: CreateIds | null = null,
  ) => {
    if (submitting) return;
    setSubmitting(true);
    // A `?q=` preset becomes the search in the new document's start panel (start-query.ts).
    handStartQuery(startPresetQuery(window.location.search));
    // A pick made on the start before it was made is made there (start-first.tsx); none clears a stale one.
    handStartChoice(startChoiceRef.current);
    // Save location (docs/specs/006-document/save-locations.md): only Offline takes the offline branch.
    const offline = isOfflineLocation(settings.saveLocation);
    const { documentId, tabId } = createIdsFor(retrying);
    // Start Blank (`?blank=1`, `?start=blank`) opens with its start closed (close-start-for-blank.ts).
    if (explicitBlank.current) closeStartForBlank(tabId, templateKind);
    // A mode's blank in the cloud: the template picked later on its start screen may move it to that template's
    // default folder (docs/specs/013-workspace/default-folders.md "A template picked after creation").
    handTemplatePick(
      !offline && templateKind && isBlankTemplate(templateKind)
        ? { itemId: documentId, tabId, placementChosen: settings.placementChosen === true }
        : null,
    );
    // A Retry re-runs the create, not the preference write below.
    lastCreateArgs.current = { kind: templateKind, settings, ids: { documentId, tabId } };
    // Named after its template ("Untitled Diagram"); renamed in the editor.
    // A Meeting (`?as=meeting`) is named for what it is (meetings.md "Starting a Meeting").
    const meeting = startsMeeting(window.location.search);
    const documentName = meeting ? MEETING_DOCUMENT_NAME : untitledNameForTemplate(templateKind);
    markNameConfirmed();
    // Never create as the 'pending' placeholder — see resolveSelf above.
    const settleIdentity = resolveSelf;
    // A document kept Offline has no owner on the server to wait for (docs/specs/006-document/offline-mode.md
    // "Instant open"): identity settles in the background while it opens. A cloud create needs the owner.
    const cloudOwner = offline ? null : await settleIdentity();
    if (offline) {
      void settleIdentity().catch((err: unknown) =>
        debugLog(`[new] background identity failed: ${String(err)}`),
      );
    }
    // The template's tab (a building's every floor, one tab each), or one blank tab (lib/new-document-content.ts): a
    // blank that opens on Start a Space is made empty; Start Blank's carries the Blank Space's Avatar Pad.
    const tabs = newDocumentTabs({
      templateKind,
      themeId,
      tabId,
      blankOpensOnStart: !explicitBlank.current,
    });
    // A Meeting's one tab opens as a Meeting, for everyone who opens it after (meetings.md "Opens As").
    if (meeting) tabs[0] = withTabOpensAs(tabs[0]!, 'meeting');
    const tab = tabs[0]!;
    try {
      if (offline) {
        // Offline Mode (docs/specs/006-document/offline-mode.md): create the document in IndexedDB only. This
        // also registers its id so every later load / save routes local.
        await offlineCreateDocument({ id: documentId, name: documentName, tabs }, Date.now());
        // New in Offline: filed in the local folder it was made from (a folder gone by then leaves it at the root).
        if (settings.localFolderId)
          moveThisBrowserItem('livehuddle', documentId, settings.localFolderId);
      } else {
        // Placement rides the create (docs/specs/007-editor/new-document-route.md): a /new?folder= / ?team=
        // context is filed by the same write, or the create is refused by name and nothing is written.
        const owner = cloudOwner ?? (await settleIdentity());
        await apiCreateDocument(owner.id, {
          id: documentId,
          name: documentName,
          tabs,
          // Passed through as given: absent is no choice (a default folder may answer), a null
          // folder the root chosen on purpose (docs/specs/013-workspace/default-folders.md).
          teamId: settings.teamId,
          folderId: settings.folderId,
          // What it opens as, captured now and never re-derived
          // (docs/specs/013-workspace/default-folders.md): with no place chosen, the server files it
          // in the person's default folder for it.
          // A Meeting's room is a setting, not a template picked, so it files as a Meeting always has.
          intent: creationIntentOf(tab, meeting ? null : templateFamilyOf(templateKind)),
        });
      }
    } catch (err) {
      // Create FAILED (network / 5xx / a refused placement for cloud, or no IndexedDB for
      // offline). Don't navigate to an editor for a document that was never persisted (that
      // lands on a 404). Surface the error card instead: Retry re-runs this exact create from
      // lastCreateArgs; a refused placement offers another place.
      const failure = createFailureCopy(err);
      // No Space to make the pick on: never on another one's empty tab. Retry hands it again.
      handStartChoice(null);
      debugLog(`[new] create failed action=${failure.action}`);
      setSubmitting(false);
      setCreateError(failure);
      return;
    }
    // Anonymous telemetry (docs/specs/017-telemetry/telemetry.md): a document was created. No id or name is
    // sent — the `type` records only whether it's an Offline or Cloud document
    // (docs/specs/006-document/offline-mode.md). The chosen theme is recorded separately below.
    track('Document', 'Created', offline ? 'Offline' : 'Cloud');
    track('Theme', 'Changed', themeTelemetryLabel(themeId));
    // A Meeting's room is not a template someone picked (MeetingStart counts it).
    if (templateKind && !meeting) track('Template', 'Used', titleCaseType(templateKind));
    cta.trackCreated();
    // Created straight into a team library: the same Team·Added·Document an Explorer move into a
    // team sends (docs/specs/017-telemetry/telemetry.md), only reached once the create, and so
    // its placement, succeeded.
    if (!offline && settings.teamId) track('Team', 'Added', 'Document');
    // Hand off in place: the editor URL takes /new's history entry, and the editor mounts here,
    // reading the id from the rewritten path exactly as a direct visit would.
    // A Meeting opens straight into its Meeting view, its room built behind it: no start, no template picker.
    if (meeting) startMeeting(tabId);
    handedOff.current = true;
    window.history.replaceState(null, '', `/document/${documentId}`);
    setOpenedId(documentId);
  };

  // Every create from /new goes where new documents go by default (docs/specs/007-editor/new-document-route.md
  // "No welcome screen"): Offline for a guest, livehuddle for a signed-in person or anyone with a /new?folder= /
  // ?team= context (docs/specs/006-document/save-locations.md), and that context when there is one; without one it
  // carries no placement, so a default folder may answer (docs/specs/013-workspace/default-folders.md "Precedence").
  // Start a Space's footer switch moves it while it is empty.
  const createFromUrl = async () => {
    const search = window.location.search;
    // The Explorer's New in Offline (`?offline=`): kept in this browser whoever is creating, in that local folder.
    const local = readThisBrowserNew(search);
    const placement = local ? {} : placementParamsFromSearch(search);
    const placed = !!(placement.folderId || placement.teamId);
    // The room behind a Meeting (meetings.md "The room behind it"), asked for beside where it is saved.
    const room = startsMeeting(search) ? accountMeetingRoom(accountUserId) : null;
    const saveLocation = local ? 'browser' : await resolveSaveLocation(placed, resolveSelf, null);
    // A guest's first visit leaves for the guest token's handoff and comes back to this /new: create only once that
    // round trip is done, or the Space made before it would be left behind and a second made on the return. A guest
    // who holds a token resolves at once; a cloud create settles identity in the commit itself.
    if (isOfflineLocation(saveLocation)) await ensureGuestToken();
    explicitBlank.current = startsBlank(search);
    await commitNewDocument(room ? await room : newSpaceKind(search), {
      saveLocation,
      ...placement,
      placementChosen: placed,
      ...(local ? { localFolderId: local.folderId } : {}),
    });
  };

  // Created once sign-in has answered (authLoaded, which gives up after 5 s, so a guest is never held): the save
  // location follows who is signed in, and firing before that made a signed-in person's Space kept Offline when
  // their browser carried no signed-in hint yet. The ref makes it once-only under Strict Mode's double-invoked effects.
  const fired = useRef(false);
  const createOnMount = useLatest(createFromUrl);
  useEffect(() => {
    // Start first: nothing is made until a pick on the start (chooseFirst).
    if (fired.current || !authLoaded || waitingOnStart) return;
    fired.current = true;
    // Link adoption (docs/specs/017-telemetry/telemetry.md): a fixed token per entry point, never user content. The
    // template itself is reported by the Document / Created event the commit fires.
    const search = window.location.search;
    // A Meeting link is counted as MeetingStart when it lands (startMeeting).
    if (startsBlank(search) && !startsMeeting(search)) track('UI', 'Used', 'JustDraw');
    else if (linkedTemplateKind(search)) track('UI', 'Used', 'TemplateLink');
    void createOnMount.current();
  }, [createOnMount, authLoaded, waitingOnStart]);
  const chooseFirst = (choice: StartChoice) => {
    startChoiceRef.current = choice;
    setStartChoice(choice);
  };

  // Keyed on the id so a second handoff (not reachable today) would remount a fresh editor.
  if (openedId) return <EditorPage key={openedId} />;

  if (createError) {
    return (
      <div className="flex h-dvh flex-col">
        <EditorHeader />
        <main className="relative flex-1 bg-slate-50 dark:bg-slate-950">
          <ApiErrorPage
            eyebrow={createError.eyebrow}
            title={createError.title}
            message={createError.message}
            retryLabel={createError.actionLabel}
            retryIcon={createError.action === 'retry'}
            onRetry={() => {
              if (createError.action === 'choose') {
                // The refused placement would be refused again: reopen the wizard without it.
                window.location.assign(choosePlacementAgainUrl(window.location.search));
                return;
              }
              setCreateError(null);
              const a = lastCreateArgs.current;
              if (a) void commitNewDocument(a.kind, a.settings, a.ids);
            }}
          />
        </main>
      </div>
    );
  }

  if (startCategory && waitingOnStart) {
    return <StartFirstScreen category={startCategory} onChoose={chooseFirst} />;
  }

  // The opening screen, at its "creating" stage, holds the screen from first paint to the handoff, in the prerendered
  // HTML too, so nothing else ever paints first. The editor's own load renders the same screen, so create then open
  // reads as one moment. A failed create shows the retryable error card above instead.
  return <DocumentLoading stage="creating" />;
}
