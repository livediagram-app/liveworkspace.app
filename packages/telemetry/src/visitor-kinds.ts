// Whether a new visitor is likely a person or a bot (liveworkspace/docs/specs/008-telemetry/telemetry.md "Likely real
// and likely bots"): `Participant·Judged·<kind>`, sent with every Participant·Created. An estimate, never a fact about
// anyone, and the kind is all that is kept.
export const VISITOR_KINDS = [
  { token: 'Real', title: 'Likely Real' },
  { token: 'Bot', title: 'Likely Bots' },
] as const;

export type VisitorKind = (typeof VISITOR_KINDS)[number]['token'];
