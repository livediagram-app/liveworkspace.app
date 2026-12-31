// Ask from Search in an editor's search panel (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"), as the
// workbench's panel takes it (@liveworkspace/workbench/components/panels/SearchPanel): the AI may look through what the
// panel's search could show for each of the question's words, its palette adds left out.
import type { PanelAsk } from '@liveworkspace/workbench/components/panels/SearchPanel';
import { editorCandidates } from './editor-candidates';
import { indexFinder, type SearchAskDoor } from './find';
import { SearchAskBody, SearchAskLead, SearchAskRow, SearchAskToggle } from './SearchAskParts';
import { appAskSend, useFindDoor } from './use-find-door';
import { useSearchAsk, type SearchAsk } from './use-search-ask';

export const editorPanelAsk: PanelAsk<SearchAsk, SearchAskDoor> = {
  useAsk: ({ askAi, query, count, library, results, client, onSelect }) => {
    const door = useFindDoor(
      askAi && 'accountId' in askAi
        ? {
            signedIn: askAi.accountId !== null,
            loadSend: appAskSend(askAi.accountId ?? ''),
            sources: {
              local: (words) => editorCandidates(results(words), library, onSelect),
              index: client
                ? indexFinder(client, null, (item) =>
                    onSelect({
                      kind: 'workspace',
                      id: item.id,
                      name: item.title || 'Untitled',
                      app: item.app,
                      sharedVia: item.sharedVia,
                    } as never),
                  )
                : null,
            },
          }
        : null,
    );
    return useSearchAsk(askAi && 'door' in askAi ? askAi.door : door, query, count);
  },
  Lead: SearchAskLead,
  Row: SearchAskRow,
  Toggle: SearchAskToggle,
  Body: SearchAskBody,
};
