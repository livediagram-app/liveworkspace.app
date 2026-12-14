// "6m", "3h", "2d": when something happened, as the Explorer's rows say it (@liveworkspace/ui relative-time).
import { formatRelativeTimeCompact } from '@liveworkspace/ui/relative-time';

export const ago = (at: number, now = Date.now()) =>
  formatRelativeTimeCompact(Math.max(0, now - at));
