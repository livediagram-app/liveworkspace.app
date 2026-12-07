// Whether this browser has suggested ideas on a roadmap (docs/specs/026-plan/public-roadmap.md "Your Ideas"): a count
// kept in local storage when an idea is sent, so the page asks the api for Your Ideas only in a browser that has some,
// never on every visit. The api's list is the truth; this only says whether to ask.
const KEY = (code: string) => `liveplanner:roadmap-ideas:${code}`;

export function myIdeaCount(code: string): number {
  try {
    const n = Number(localStorage.getItem(KEY(code)));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function setMyIdeaCount(code: string, n: number): void {
  try {
    if (n > 0) localStorage.setItem(KEY(code), String(n));
    else localStorage.removeItem(KEY(code));
  } catch {
    // No storage: Your Ideas shows after a send in this visit only.
  }
}
