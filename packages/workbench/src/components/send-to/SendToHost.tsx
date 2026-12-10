'use client';

// The editor's one Send To host (liveworkspace/docs/specs/004-index/send-to.md "Where it is"): mounted by SendToPlanHost
// while an item is open (never in an embed or Community), it opens the dialog when a menu or toolbar asks
// (send-to-entry.ts). Signed out or Offline too, so the dialog can say why each destination is out of reach. The
// dialog's code loads on its first open.
import { lazy, Suspense, useEffect, useState } from 'react';
import type { App } from '@liveworkspace/index-client';
import { onSendTo, type SendToAsk } from './send-to-entry';

const SendToDialog = lazy(() =>
  import('./SendToDialog').then((m) => ({ default: m.SendToDialog })),
);

export type SendToHostSession = { signedIn: boolean; offline: boolean };

export function SendToHost({
  app,
  itemId,
  title,
  session,
}: {
  app: App;
  itemId: string;
  title: string;
  session: SendToHostSession;
}) {
  const [ask, setAsk] = useState<SendToAsk | null>(null);
  useEffect(() => onSendTo(setAsk), []);
  if (!ask) return null;
  return (
    <Suspense fallback={null}>
      <SendToDialog
        ask={ask}
        session={{ app, signedIn: session.signedIn, offline: session.offline }}
        source={{ itemId, title }}
        onClose={() => setAsk(null)}
      />
    </Suspense>
  );
}
