// Keeps the unit tests' DOM the one they were written against, as jsdom grows browser APIs.
//
// jsdom 31.2 added `window.matchMedia`, answered from a real 1024 x 768 screen, and
// `Element.setPointerCapture`, `releasePointerCapture` and `hasPointerCapture`, which throw `NotFoundError`
// for any pointer but the mouse (id 1). The suites assume neither: the app code reads a missing
// `matchMedia` as a test's DOM (reduced motion, so a removed row leaves at once, and no phone or touch
// layout), and the tests press with many pointer ids (multi-touch, a pen) that a browser would know
// but jsdom does not, so every `setPointerCapture?.(e.pointerId)` threw out of the press.
//
// So both go: a DOM test sees no `matchMedia` and no pointer capture, as before 31.2, and a test that
// needs either stubs it as it always has (`vi.stubGlobal('matchMedia', ...)`, `el.setPointerCapture = ...`).
// Every workspace that builds on `baseConfig` loads this first; a `node` test has no window and is untouched.
if (typeof window !== 'undefined') {
  delete window.matchMedia;
  const proto = window.Element?.prototype;
  if (proto) {
    delete proto.setPointerCapture;
    delete proto.releasePointerCapture;
    delete proto.hasPointerCapture;
  }
}
