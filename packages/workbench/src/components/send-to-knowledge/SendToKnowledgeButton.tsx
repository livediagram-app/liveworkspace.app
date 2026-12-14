'use client';

// Send to Knowledge Base's mark (liveworkspace/docs/specs/004-index/send-to-knowledge.md): liveknowledge's logo, worn by
// its entries (Send To's Knowledge Base tile, an Ask AI answer's Send). The selection toolbars carry no button of their
// own since Send To (send-to.md "Where it is").
import { BrandMark } from '@liveworkspace/brand';

export function KnowledgeLogo({ size = 14 }: { size?: number }) {
  return (
    <BrandMark app="liveknowledge" className="shrink-0" style={{ width: size, height: size }} />
  );
}
