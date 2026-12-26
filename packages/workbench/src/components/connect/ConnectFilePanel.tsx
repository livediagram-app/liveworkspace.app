'use client';

// Connect File's Connect an Existing File (liveworkspace/docs/specs/004-index/connected-tabs.md "Connecting", "The
// Connect File wizard"): the shared ConnectPicker under the wizard's hero header, mounted only once the person takes
// that door (its one read of Recent starts then). Each press runs connectFile with the host's grant and the editor's own
// tab add; the editor then moves to the new tab. Times read "Opened 2 minutes ago" against one minute's clock, cleared
// when the list goes.
import { useEffect, useState } from 'react';
import {
  newAttempt,
  type App,
  type BesideOffer,
  type ConnectionMade,
  type IndexClient,
  type Item,
} from '@liveworkspace/index-client';
import { indexClient } from '../../lib/index-client';
import { workbench } from '../../bindings';
import { connectFile, makeBeside } from './connect-file';
import { besideOfferWords } from './connect-words';
import { ConnectPicker, type ConnectChoice } from './ConnectPicker';

// How often "Opened 2 minutes ago" is measured again while the list shows. Safe range: 15 s to 5 minutes.
export const CONNECT_CLOCK_MS = 60_000;

/** A clock that ticks every `everyMs` while mounted: one interval, cleared on unmount. */
export function useTickingNow(everyMs: number = CONNECT_CLOCK_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

export type ConnectFilePanelProps = {
  hostId: string;
  // The host's kind in words: "diagram", "plan".
  hostKind: string;
  // The person may manage the host's links (its owner, or a member of its team): both ways needs it.
  hostManaged: boolean;
  // The host's connected tabs: target item id to the tab holding it.
  connected: ReadonlyMap<string, string>;
  // The host's grant at `edit` (X-Index-Grant), null when the index refused or could not be reached.
  grant: () => Promise<string | null>;
  // A fresh tab id, minted by the editor as it mints any.
  newTabId: () => string;
  // The editor's whole-tab save of the new tab (`tabId`, named `made.name`, holding `made.connection`) at the end of
  // the bar. Throws when it fails, and the connection is taken back.
  addTab: (made: ConnectionMade, tabId: string) => Promise<void>;
  // Connected: the editor makes the new tab the open one, and says when the other file could not be reached.
  onConnected: (tabId: string, made: ConnectionMade) => void;
  onGoTo: (tabId: string) => void;
  onOpenExplorer?: () => void;
  // A template's offer (connected-tabs.md "A file made beside it"): Make a plan beside it, shown above Find a file.
  offer?: BesideOffer;
  client?: Pick<
    IndexClient,
    'listItems' | 'makeConnection' | 'makeBeside' | 'takeBackConnection' | 'deleteItem'
  >;
  // The wizard's hero header says the title and its line, so the panel draws neither (named by `labelledBy`).
  labelledBy?: string;
  // The host's app and name, for Connect File's wizard (ConnectFileDialog): the kind it suggests first, and the new
  // file's name ("<host> Deck"). The panel itself reads neither.
  hostApp?: App;
  hostTitle?: string;
  // Nothing recent yet: the wizard's way to Create Something New, beside Open Explorer.
  onCreateNew?: () => void;
};

/** The line under Connect an Existing File, in the wizard's hero header. */
export const CONNECT_FILE_LINE = 'Add a tab that opens a file from any liveworkspace app.';

export function ConnectFilePanel({
  hostId,
  hostKind,
  hostManaged,
  connected,
  grant,
  newTabId,
  addTab,
  onConnected,
  onGoTo,
  onOpenExplorer,
  offer,
  client = indexClient,
  labelledBy,
  onCreateNew,
}: ConnectFilePanelProps) {
  const now = useTickingNow();
  const heldGrant = async () => {
    const held = await grant();
    // connectErrorWords' network line: the grant is the index's, so a missing one is the index out of reach.
    if (!held) throw new Error('no grant');
    return held;
  };
  // The new tab's id names the attempt: tried again, the index finds the file an unheard try made (attempt.ts).
  const [attempt] = useState(() => newAttempt(newTabId));
  // Make a plan beside it: the index makes the plan and its connection, then the tab goes in as for any connect. It
  // counts as the connection it is.
  const makeOffer = async (offer: BesideOffer, choice: ConnectChoice) => {
    const held = await heldGrant();
    const again = attempt.begun();
    const tabId = attempt.id();
    const made = await makeBeside({
      client,
      hostId,
      grant: held,
      tabId,
      ask: { offer: offer.id },
      level: choice.level,
      both: choice.both,
      again,
      addTab: (answer) => {
        attempt.done();
        return addTab(answer, tabId);
      },
    });
    workbench.track('Tab', 'Added', choice.both ? 'ConnectedBoth' : 'Connected');
    onConnected(tabId, made);
  };
  const onConnect = async (item: Item, choice: ConnectChoice) => {
    const held = await heldGrant();
    const tabId = newTabId();
    const made = await connectFile({
      client,
      hostId,
      grant: held,
      tabId,
      targetId: item.id,
      level: choice.level,
      both: choice.both,
      addTab: (answer) => addTab(answer, tabId),
    });
    workbench.track('Tab', 'Added', choice.both ? 'ConnectedBoth' : 'Connected');
    onConnected(tabId, made);
  };
  return (
    <section aria-labelledby={labelledBy} data-connect-file="">
      <ConnectPicker
        client={client}
        hostId={hostId}
        hostKind={hostKind}
        hostManaged={hostManaged}
        connected={connected}
        now={now}
        onConnect={onConnect}
        onGoTo={onGoTo}
        {...(onOpenExplorer ? { onOpenExplorer } : {})}
        {...(onCreateNew ? { onCreateNew } : {})}
        {...(offer
          ? {
              offer: { app: offer.app, ...besideOfferWords(offer, hostKind) },
              onMakeOffer: (choice: ConnectChoice) => makeOffer(offer, choice),
            }
          : {})}
      />
    </section>
  );
}
