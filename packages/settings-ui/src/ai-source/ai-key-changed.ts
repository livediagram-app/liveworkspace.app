// The one event name Settings › AI raises after a change, on its own so the page's No AI flag
// (`ai-enabled`) can hear it without loading the AI source model.

/** The window event Settings › AI raises after each change it makes, so every mounted line reads again. No payload. */
export const AI_KEY_CHANGED_EVENT = 'liveworkspace:ai-key-changed';
