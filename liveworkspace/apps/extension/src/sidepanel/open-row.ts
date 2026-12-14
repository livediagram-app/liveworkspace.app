import { rpc } from '../ui/rpc';

/** An Inbox row opened from the side panel: a tab beside the page, the panel left open (it is not the popup). */
export function openInTab(url: string): void {
  void rpc.open({ url });
}
