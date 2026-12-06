// Placeholder: replaced by the destinations module (extension.md "Capture").
import type { Place, PlaceKind, SendPayload, SendResult } from '../shared/places';
import { RpcError } from '../shared/rpc';
import type { Api } from './api';

export function createDestinations(_api: Api) {
  return {
    places: async (_arg: { kind: PlaceKind; q?: string }): Promise<Place[]> => [],
    send: async (_arg: { place: Place; payload: SendPayload }): Promise<SendResult> => {
      throw new RpcError('failed', 'Not built yet');
    },
    undoSend: async (_arg: { place: Place; undo: unknown }): Promise<void> => {},
    summarise: async (_arg: { title: string; url: string; text: string }): Promise<string> => '',
  };
}
