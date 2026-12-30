// A product of cli-kit's own, `livetest`, so the shared modules are tested where they live.

import type { CliProduct } from '../product';
import { fakeIo as kitFakeIo, type FakeIo, type FakeIoOptions } from './fake-io';

export type { FakeIo, Route } from './fake-io';

export const PRODUCT: CliProduct = {
  name: 'livetest',
  envPrefix: 'LIVETEST',
  npmPackage: '@livetest/cli',
  version: '1.2.3',
  clientId: 'livetest-cli',
  home: { name: 'liveworkspace', envPrefix: 'LIVEWORKSPACE' },
  reportUrl: 'https://livetest.example/issues',
};

export const fakeIo = (options?: FakeIoOptions): FakeIo => kitFakeIo(PRODUCT, options);
