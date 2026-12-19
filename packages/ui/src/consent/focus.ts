// Where focus goes back to when the notice opened from Cookie settings closes: the button that opened it, so a
// keyboard user lands where they were.
let opener: HTMLElement | null = null;

export function rememberConsentOpener(element: HTMLElement | null): void {
  opener = element;
}

export function returnFocusFromConsent(): void {
  const back = opener;
  opener = null;
  if (back?.isConnected) back.focus({ preventScroll: true });
}
