// When something on an account changed, as its reader's own clock said it, naming the zone: in an email about a change
// (an AI key, a new API token) the time is how they know whether it was them.
export const whenIn = (at: number, timeZone: string): string =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(at);

/** The day something happens, as its reader's own clock has it: "February 10, 2027". */
export const dayIn = (at: number, timeZone: string): string =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(at);
