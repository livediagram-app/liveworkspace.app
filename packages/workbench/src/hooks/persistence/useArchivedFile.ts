// Who may bring back the archived file an editor's address names, and doing it (liveworkspace/docs/specs/004-index/
// one-explorer.md "The editor's archived card"): the index says how the person reaches it and the one rule decides
// (@liveworkspace/api-schema/archive-rules), or this browser holds it archived, where it is theirs. Brought back, the
// address is loaded again, which opens the file.
import { useEffect, useState } from 'react';
import { canBringBackItem } from '@liveworkspace/api-schema/archive-rules';
import { bringBackThisBrowserItem } from '@liveworkspace/explorer/this-browser';
import { IndexError, type App, type IndexClient } from '@liveworkspace/index-client';
import { indexClient } from '../../lib/index-client';

export type ArchivedFile = {
  app: App;
  id: string | null;
  // Archived in this browser alone (lib/useArchivedAddress.ts).
  here: boolean;
  // Inside someone else's page (an embed, a workbench frame): nothing can be brought back there.
  framed: boolean;
};

/** Whether this person may bring it back: `unknown` while the index is asked. */
export type MayBringBack = 'unknown' | 'yes' | 'no';

export type ArchivedFileDeps = {
  client?: Pick<IndexClient, 'getItem' | 'updateItem'>;
  reload?: () => void;
};

const reloadPage = () => window.location.reload();

export function useArchivedFile(
  { app, id, here, framed }: ArchivedFile,
  { client = indexClient, reload = reloadPage }: ArchivedFileDeps = {},
) {
  // The index's answer, for the file it was asked about.
  const [answer, setAnswer] = useState<{ id: string; may: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ask = !here && !framed && id !== null ? id : null;
  useEffect(() => {
    if (ask === null) return;
    let live = true;
    const say = (may: boolean) => {
      if (live) setAnswer({ id: ask, may });
    };
    client.getItem(ask).then(
      ({ item }) => say(canBringBackItem(item)),
      // Not known is not offered: the card says who can.
      () => say(false),
    );
    return () => {
      live = false;
    };
  }, [ask, client]);

  let may: MayBringBack = 'no';
  if (!framed && id !== null) {
    if (here) may = 'yes';
    else if (answer?.id === id) may = answer.may ? 'yes' : 'no';
    else may = 'unknown';
  }

  const bringBack = async () => {
    if (id === null || busy) return;
    setBusy(true);
    setFailed(false);
    if (await putBack(app, id, here, client)) {
      // Busy until the page goes.
      reload();
      return;
    }
    setBusy(false);
    setFailed(true);
  };

  return { may, busy, failed, bringBack };
}

async function putBack(
  app: App,
  id: string,
  here: boolean,
  client: Pick<IndexClient, 'updateItem'>,
): Promise<boolean> {
  if (here) return bringBackThisBrowserItem(app, id);
  try {
    // `fromArchived`: one somebody else brought back meanwhile is refused, never moved out of where they put it.
    await client.updateItem(id, { folderId: null }, { fromArchived: true });
    return true;
  } catch (err) {
    return err instanceof IndexError && err.code === 'not_archived';
  }
}
