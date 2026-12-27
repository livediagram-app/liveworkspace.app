'use client';

// The editor's one Send to Plan host (liveworkspace/docs/specs/004-index/send-to-plan.md): mounted beside the editor,
// it names the open item to the chips' store (read once, then on the room's word only) and opens the picker when a
// menu asks (send-to-plan-entry.ts). Nothing at all for a session that cannot send (Offline, an embed, Community, a
// guest): no read, no chips, no picker. The picker's code loads on its first open.
import { lazy, Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { App, ShareAccess } from '@liveworkspace/index-client';
import { setSendSource } from './send-store';
import { onSendToPlan, setSendHere, type SendRequest } from './send-to-plan-entry';
import {
  onSendToDiagram,
  setDiagramDrafter,
  type DiagramDrafter,
  type DiagramSendRequest,
} from '../send-to-diagram/send-to-diagram-entry';
import {
  elementDiagramSends,
  onDiagramSendsChanged,
  setDiagramSendSource,
} from '../send-to-diagram/diagram-send-store';
import {
  onSendToKnowledge,
  onSendWordsToKnowledge,
  setKnowledgeSummariser,
  type KnowledgeCapture,
  type KnowledgeSummariser,
  type KnowledgeWords,
} from '../send-to-knowledge/send-to-knowledge-entry';
import { setKnowledgeSendSource } from '../send-to-knowledge/knowledge-send-store';
import { setKnowledgeReceivedSource } from '../send-to-knowledge/knowledge-received-store';
import { SelectionMenuHost } from '../selection-menu/SelectionMenu';
import { SendToHost, type SendToHostSession } from '../send-to/SendToHost';

const SendToKnowledgeDialog = lazy(() =>
  import('../send-to-knowledge/SendToKnowledgeDialog').then((m) => ({
    default: m.SendToKnowledgeDialog,
  })),
);

const SendToDiagramDialog = lazy(() =>
  import('../send-to-diagram/SendToDiagramDialog').then((m) => ({
    default: m.SendToDiagramDialog,
  })),
);

const SendToPlanDialog = lazy(() =>
  import('./SendToPlanDialog').then((m) => ({ default: m.SendToPlanDialog })),
);

type SendToPlanHostProps = {
  // The app this editor is, and the open item, the source of every send from here.
  app: App;
  itemId: string | null;
  // The tab shown, the one a menu's element sits on.
  tabId?: string | null;
  title: string;
  // The link it was opened through, so the chips read with the same access the editor holds.
  share?: ShareAccess | null;
  // canSendToPlan(...) for this session.
  enabled: boolean;
  // Send to Diagram's draft on the app's own AI (send-to-diagram.md); without it no entry offers Send to Diagram.
  diagram?: DiagramDrafter | null;
  // The shown tab's name (a page's title): what a diagram from it is named after and its caption says.
  tabTitle?: string;
  // Send to Knowledge Base's summary on the app's own AI (send-to-knowledge.md); without it no entry offers it.
  knowledge?: KnowledgeSummariser | null;
  // Send To (send-to.md): whether the person is signed in and the item Offline, so its tiles can say why one is out of
  // reach; null (an embed, a workbench frame, a Community copy) offers no Send To at all.
  sendTo?: SendToHostSession | null;
};

export function SendToPlanHost(props: SendToPlanHostProps) {
  // The selection menu, beside whichever picker is open: drawn whenever an item is open, since it opens only where
  // the session may send the words or note them (article-selection-menu's menuHere), and a guest who may comment
  // sends nothing but still gets Comment and Add Action (Work Tracker 1597).
  return (
    <>
      {props.itemId ? <SelectionMenuHost /> : null}
      {props.itemId && props.sendTo ? (
        <SendToHost
          app={props.app}
          itemId={props.itemId}
          title={props.title}
          session={props.sendTo}
        />
      ) : null}
      <SendPickers {...props} />
    </>
  );
}

function SendPickers({
  app,
  itemId,
  tabId = null,
  title,
  share = null,
  enabled,
  diagram = null,
  tabTitle = '',
  knowledge = null,
}: SendToPlanHostProps) {
  const [request, setRequest] = useState<SendRequest | null>(null);
  const [diagramRequest, setDiagramRequest] = useState<DiagramSendRequest | null>(null);
  const [knowledgeRequest, setKnowledgeRequest] = useState<KnowledgeCapture | null>(null);
  const [wordsRequest, setWordsRequest] = useState<KnowledgeWords | null>(null);
  const live = enabled && itemId ? itemId : null;
  const code = share?.code ?? null;
  // A password-protected link's password, sent with each read as the session's other reads send it.
  const password = share?.password ?? null;
  const access = useMemo(
    () => (code ? (password ? { code, password } : { code }) : null),
    [code, password],
  );

  useEffect(() => {
    setSendSource(live, access);
    return () => setSendSource(null);
  }, [live, access]);

  useEffect(() => {
    if (!live) return undefined;
    setSendHere({ app, tabId });
    return () => setSendHere(null);
  }, [live, app, tabId]);

  useEffect(() => (live ? onSendToPlan(setRequest) : undefined), [live]);

  // The diagram chips' read, only for an app that drafts diagrams.
  const diagramLive = live && diagram ? live : null;
  useEffect(() => {
    setDiagramSendSource(diagramLive, access);
    return () => setDiagramSendSource(null);
  }, [diagramLive, access]);

  useEffect(() => {
    if (!live || !diagram) return undefined;
    setDiagramDrafter(diagram);
    const off = onSendToDiagram(setDiagramRequest);
    return () => {
      off();
      setDiagramDrafter(null);
    };
  }, [live, diagram]);

  // Send to Knowledge Base's sends from here, for the chips, and the picker's entries, for an app that summarises.
  const knowledgeLive = live && knowledge ? live : null;
  useEffect(() => {
    setKnowledgeSendSource(knowledgeLive, access);
    return () => setKnowledgeSendSource(null);
  }, [knowledgeLive, access]);

  useEffect(() => {
    if (!live || !knowledge) return undefined;
    setKnowledgeSummariser(knowledge);
    const off = onSendToKnowledge(setKnowledgeRequest);
    return () => {
      off();
      setKnowledgeSummariser(null);
    };
  }, [live, knowledge]);

  // Words sent as written (an Ask AI answer): every app, no summariser needed.
  useEffect(() => (live ? onSendWordsToKnowledge(setWordsRequest) : undefined), [live]);

  // A knowledgebase's pages show the Sent From chips of what other apps sent to it.
  const receivedLive = live && app === 'liveknowledge' ? live : null;
  useEffect(() => {
    setKnowledgeReceivedSource(receivedLive, access);
    return () => setKnowledgeReceivedSource(null);
  }, [receivedLive, access]);

  // The newest send of this place, for the picker's Update: followed, so a send just made from here is offered when
  // the same place is sent again.
  const sentFrom = diagramRequest?.elementId;
  const newestSend = () => (sentFrom ? (elementDiagramSends(sentFrom)[0] ?? null) : null);
  const earlierDiagram = useSyncExternalStore(onDiagramSendsChanged, newestSend, newestSend);

  if (live && wordsRequest)
    return (
      <Suspense fallback={null}>
        <SendToKnowledgeDialog
          words={wordsRequest}
          source={{ app, itemId: live }}
          sourceTitle={title}
          onClose={() => setWordsRequest(null)}
        />
      </Suspense>
    );
  if (live && knowledge && knowledgeRequest)
    return (
      <Suspense fallback={null}>
        <SendToKnowledgeDialog
          capture={knowledgeRequest}
          source={{ app, itemId: live }}
          sourceTitle={title}
          summarise={knowledge}
          onClose={() => setKnowledgeRequest(null)}
        />
      </Suspense>
    );
  if (live && diagram && diagramRequest)
    return (
      <Suspense fallback={null}>
        <SendToDiagramDialog
          request={
            diagramRequest.label ? diagramRequest : { ...diagramRequest, label: tabTitle.trim() }
          }
          source={{ app, itemId: live }}
          sourceTitle={title}
          drafter={diagram}
          earlier={earlierDiagram}
          onClose={() => setDiagramRequest(null)}
        />
      </Suspense>
    );
  if (!live || !request) return null;
  return (
    <Suspense fallback={null}>
      <SendToPlanDialog
        request={request}
        sourceId={live}
        sourceTitle={title}
        onClose={() => setRequest(null)}
      />
    </Suspense>
  );
}
