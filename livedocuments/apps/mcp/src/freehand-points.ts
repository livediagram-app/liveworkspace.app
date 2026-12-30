// A hand-drawn stroke as a model writes it (docs/specs/015-api/mcp-server.md "Hand-drawn strokes"):
// @liveworkspace/mcp-kit's packer, through this product's stored-tab migration.
import { createFreehandPacker } from '@liveworkspace/mcp-kit/freehand-points';
import { migrateIncomingElements } from '@livedocuments/document';

export const packFreehandPoints = createFreehandPacker(migrateIncomingElements);
