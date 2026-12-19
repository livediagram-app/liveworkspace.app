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

// The pill's size: `default`, the 44 px pill of a modal's or a drawer's header, or `compact`, a compact panel header's
// Help (close-button.md, "In a compact panel header"): the 20 px ghost `?` of that header's reset and minimise, no well.
export type HeaderWellSize = 'default' | 'compact';

export const HeaderWellSizeContext = createContext<HeaderWellSize>('default');

export function useHeaderWellSize(): HeaderWellSize {
  return useContext(HeaderWellSizeContext);
}
