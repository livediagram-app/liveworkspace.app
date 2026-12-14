// "On a phone a template opens fitted" (docs/specs/008-canvas/canvas-and-palette.md, Work Tracker 1787): the tab a
// template has just landed on, so its next landing view is the template's (templateOpeningView) rather than the
// focus view a reopened tab gets. Marked by the two ways a template lands, a pick on the start (useTemplateFlow) and
// a template link's create on /new (which hands off to the editor in place, so the mark survives); taken by the
// landing (useEditorFollowing), which spends it.
const landed = new Set<string>();

export function markTemplateLanding(tabId: string): void {
  landed.add(tabId);
}

/** Whether `tabId` has a template's landing waiting; taking it spends the mark. */
export function takeTemplateLanding(tabId: string): boolean {
  return landed.delete(tabId);
}
