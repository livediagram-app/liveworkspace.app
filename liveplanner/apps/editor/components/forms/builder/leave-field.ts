// Leaves the field being typed in, so what it saves on leaving is saved while its question is still there: a field
// that goes with its question never hears that it was left (docs/specs/030-forms/forms.md "The form card, top to
// bottom").
export function leaveField(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
