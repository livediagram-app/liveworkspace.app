import { describe, expect, it } from 'vitest';
import { previewOffers, previewView } from './preview-device';

describe('previewView', () => {
  it('draws a device at its width while the window holds it', () => {
    expect(previewView('desktop', 1440)).toEqual({ width: null, shown: 'desktop' });
    expect(previewView('tablet', 1440)).toEqual({ width: 834, shown: 'tablet' });
    expect(previewView('phone', 1440)).toEqual({ width: 402, shown: 'phone' });
  });

  it('shows the window’s own device when it is narrower than the one chosen', () => {
    expect(previewView('desktop', 390)).toEqual({ width: null, shown: 'phone' });
    expect(previewView('phone', 390)).toEqual({ width: null, shown: 'phone' });
    expect(previewView('desktop', 900)).toEqual({ width: null, shown: 'tablet' });
    expect(previewView('tablet', 700)).toEqual({ width: null, shown: 'tablet' });
  });

  it('keeps the choice before the window is measured', () => {
    expect(previewView('tablet', 0)).toEqual({ width: 834, shown: 'tablet' });
  });
});

describe('previewOffers', () => {
  it('offers only the devices whose layout the window can show', () => {
    expect((['desktop', 'tablet', 'phone'] as const).map((d) => previewOffers(d, 390))).toEqual([
      false,
      false,
      true,
    ]);
    expect(previewOffers('desktop', 1024)).toBe(true);
    expect(previewOffers('tablet', 1023)).toBe(true);
    expect(previewOffers('desktop', 1023)).toBe(false);
  });
});
