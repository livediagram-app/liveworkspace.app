'use client';

import { createContext, useContext } from 'react';

// The tone of the Help and close pill a header's controls sit in (close-button.md "Help and the close, one well"):
// `light` on a dialog's white, slate or tinted band, `dark` over a picture or a video. HeaderCloseWell sets it, so an
// app's help link, handed in from outside, takes the pill's tone without being told.
export type HeaderWellTone = 'light' | 'dark';

export const HeaderWellToneContext = createContext<HeaderWellTone>('light');

export function useHeaderWellTone(): HeaderWellTone {
  return useContext(HeaderWellToneContext);
}
