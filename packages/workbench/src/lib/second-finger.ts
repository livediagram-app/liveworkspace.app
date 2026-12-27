// Whether a pointer event is a finger put down while another was already on the screen (a pinch, a resting palm): its
// press starts no gesture and its moves and lift are not the first one's. A mouse or a pen is never one.
export const isSecondFinger = (e: { pointerType: string; isPrimary: boolean }): boolean =>
  e.pointerType === 'touch' && e.isPrimary === false;
