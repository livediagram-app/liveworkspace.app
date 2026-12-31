// @vitest-environment jsdom
import { describePinchZoom } from '@liveworkspace/editor-suites/pinch-zoom-suite';
import { vi } from 'vitest';
import { useCanvasPinchZoom } from './useCanvasPinchZoom';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

describePinchZoom({ useCanvasPinchZoom });
