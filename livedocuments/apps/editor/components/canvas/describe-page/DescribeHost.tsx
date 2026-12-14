'use client';

// The Describe dialog for a tab (docs/specs/007-editor/describe-a-document.md "Where it starts"): one page (Describe a
// Page) or the whole document (Describe a Document), switched under the title. It opens on the whole document when
// the tab holds only its one blank page, else on one page, unless the opener asked for one; a flashcard tab has no
// switch. Each dialog's code loads only once that side is shown.
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import type { PageKind } from '@livedocuments/document';
import type { DocumentDraftKind } from '@livedocuments/api-schema';
import { SegmentedToggle, type SegmentedOption } from '@livedocuments/ui';
import type { PagesModeView } from '@/hooks/editor/usePagesMode';
import type { PageContents } from '@/hooks/ui/usePageContents';
import { track } from '@/lib/telemetry';
import { DESCRIBE_DOCUMENT_WORDS } from './describe-document-words';
import type { DescribeScope } from './describe-request';
import { describesWhole, openingScope, tabIsBlank } from './describe-scope';

const DescribePageHost = dynamic(
  () => import('./DescribePageHost').then((m) => m.DescribePageHost),
  { ssr: false },
);
const DescribeDocumentHost = dynamic(
  () => import('./DescribeDocumentHost').then((m) => m.DescribeDocumentHost),
  { ssr: false },
);

export function DescribeScopeSwitch({
  kind,
  scope,
  onScope,
}: {
  kind: DocumentDraftKind;
  scope: DescribeScope;
  onScope: (scope: DescribeScope) => void;
}) {
  const words = DESCRIBE_DOCUMENT_WORDS[kind];
  const options: readonly SegmentedOption<DescribeScope>[] = [
    { value: 'page', label: words.one, description: `AI makes the next ${words.row}.` },
    { value: 'document', label: words.whole, description: `AI makes every ${words.row}.` },
  ];
  return (
    <div data-describe-scope="" className="px-6 pt-4 max-sm:px-4">
      <SegmentedToggle label="Describe" value={scope} onChange={onScope} options={options} fill />
    </div>
  );
}

export function DescribeHost({
  kind,
  view,
  contents,
  scope: asked,
  pageId,
  fromStart = false,
  prompt,
  auto = false,
  onClose,
  onMade,
}: {
  kind: PageKind;
  view: PagesModeView;
  // Contents, when the dialog opens from its foot: told a page is coming, and where it goes.
  contents?: PageContents;
  // The scope the opener asked for (a start tile, a sign-in's return); else openingScope.
  scope?: DescribeScope;
  // The page here when the opener left (a sign-in's return): the pages go after it.
  pageId?: string;
  // Opened by a start tile or another app's Send To, which counted the open itself.
  fromStart?: boolean;
  // Another app's Send To: the words the dialog opens with, and whether it runs without a press.
  prompt?: string;
  auto?: boolean;
  onClose: () => void;
  onMade?: () => void;
}) {
  const [scope, setScope] = useState<DescribeScope>(() =>
    describesWhole(kind) ? (asked ?? openingScope(view, kind)) : 'page',
  );
  // Opened on the whole document (the switch counts its own turns to it); a start tile counts its own open.
  useEffect(() => {
    if (scope === 'document' && !fromStart) track('UI', 'Opened', 'DescribeDocument');
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the open, once
  }, []);
  const switcher = describesWhole(kind) ? (
    <DescribeScopeSwitch
      kind={kind}
      scope={scope}
      onScope={(next) => {
        if (next === 'document') track('UI', 'Opened', 'DescribeDocument');
        setScope(next);
      }}
    />
  ) : null;
  if (scope === 'document' && describesWhole(kind)) {
    return (
      <DescribeDocumentHost
        kind={kind}
        view={view}
        switcher={switcher}
        blank={tabIsBlank(view, kind)}
        onClose={onClose}
        {...(prompt ? { prompt, auto } : {})}
        {...(pageId ? { after: pageId } : {})}
        {...(onMade ? { onMade } : {})}
      />
    );
  }
  return (
    <DescribePageHost
      kind={kind}
      view={view}
      switcher={switcher}
      onClose={onClose}
      {...(contents ? { contents } : {})}
      {...(pageId ? { after: pageId } : {})}
      {...(onMade ? { onMade } : {})}
    />
  );
}
