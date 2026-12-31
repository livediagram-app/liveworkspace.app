// Who is offered a form's Summary (docs/specs/030-forms/forms.md "The Summary"). Pure.

// Whether the Form tab offers its Summary (forms.md "The Summary", who sees it): it reads the tab the responses are
// on, so it is there for anyone who reaches that tab, whatever their role (it changes nothing), and not for a
// session through a share link to this one Form tab (`tabScope`), which does not.
export function summaryOffered(
  destTab: { id: string } | null | undefined,
  tabScope: string | null,
) {
  return !!destTab && tabScope === null;
}
