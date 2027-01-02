'use client';

import type { PersonStyle } from '@livemanage/people';
import { useEffect } from 'react';

/** Puts one solid colour, tinted by this person's, behind every dialog, panel and phone drawer while their page is open
 *  (app/person-page.css "Behind a dialog"). They are drawn on the body, outside the page that has the colour. */
export function useModalGround(colour: PersonStyle['colour'] | null) {
  useEffect(() => {
    if (!colour) return;
    const { dataset } = document.body;
    dataset.modalGround = colour;
    return () => {
      delete dataset.modalGround;
    };
  }, [colour]);
}
