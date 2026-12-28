// A line that appears below what a scrolling dialog shows (why a send was refused, "Already sent") is brought into view
// as it appears: given as its `ref`, so it runs once, when the line does.
export const intoView = (el: HTMLElement | null) => {
  if (typeof el?.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
};
