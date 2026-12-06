// The page overlay (extension.md "Command bar", "Capture"): injected on demand by the background's showOverlay,
// once per page, then told what to show by OverlayCommand messages.
import { isOverlayCommand, type OverlayCommand } from '../../shared/overlay';
import { mountOverlay, type Mounted } from './mount';
import { Overlay } from './Overlay';
import { deepActive, rememberTarget } from './insert-link';
import { selectedText } from './page';

(globalThis as { __liveworkspaceOverlay?: boolean }).__liveworkspaceOverlay = true;

let mounted: Mounted | null = null;
let turn = 0;

function show(command: OverlayCommand) {
  mounted ??= mountOverlay();
  const m = mounted;
  // Read before anything of ours takes focus: the field to insert into, where focus goes back, the selection.
  const target = command.overlay === 'command' ? rememberTarget(document) : null;
  const before = deepActive(document);
  const selection = selectedText(window);
  m.show();
  m.hidden(false);
  m.root.render(
    <Overlay
      key={++turn}
      command={command}
      target={target}
      before={before instanceof HTMLElement ? before : null}
      selection={selection}
      onHidden={m.hidden}
      onDone={() => {
        m.root.render(null);
        m.hide();
      }}
    />,
  );
}

chrome.runtime.onMessage.addListener((message: unknown) => {
  if (isOverlayCommand(message)) show(message);
  return false;
});
