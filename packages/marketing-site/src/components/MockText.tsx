// A word an illustration's mock screen shows (a work's name, someone's initials, a button's label), drawn by CSS from
// an attribute rather than as text in the page (Work Tracker 1689): it looks the same, but a tool that reads the
// page's text (an AI assistant, a crawler, a reader view) never runs it into the copy round it ("Beta launchShared ·
// 3 hereALSKLPShare"). Only for words inside an illustration that is already hidden from assistive tech and carries
// its own text alternative (BrowserWindow's `label`); never for anything a visitor needs to read.
export function MockText({ text, className = '' }: { text: string; className?: string }) {
  return <span data-mock={text} className={`before:content-[attr(data-mock)] ${className}`} />;
}
