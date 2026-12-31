import { describeOfflineStore } from '@liveworkspace/editor-suites/offline-store-suite';
import { describe, expect, it } from 'vitest';
import { nextLocalOpens } from './offline-opens';
import * as store from './offline-store';
import * as kit from './offline-test-utils';

describeOfflineStore({
  noun: 'project',
  store: {
    ...store,
    offlineCreateItem: store.offlineCreateProject,
    offlineDeleteItem: store.offlineDeleteProject,
    offlineListItems: store.offlineListProjects,
    offlineLoadItem: store.offlineLoadProject,
    offlineSaveItemMeta: store.offlineSaveProjectMeta,
    recordToItem: store.recordToProject,
  },
  kit,
  nextLocalOpens,
  importsInBulk: false,
  retiresSchemes: false,
  saysNoIntent: true,
  stampsKind: true,
});

const { __setOfflineBackend, offlineCreateProject, offlineSaveStarterRules, upsertTab } = store;
const { memBackend, testRecord } = kit;

describe('a plan’s own fields offline', () => {
  it('keeps a template’s starter rules with the plan, from its making or Start Planning (plan-templates.md)', async () => {
    const backend = memBackend();
    __setOfflineBackend(backend);
    const ask = { template: 'kanban', timeZone: 'Europe/London' };
    await offlineCreateProject({ id: 'd1', name: 'Doc', starterRules: ask }, 100);
    expect((await backend.get('d1'))?.starterRules).toEqual(ask);
    await offlineCreateProject({ id: 'd2', name: 'Doc' }, 100);
    expect(await backend.get('d2')).not.toHaveProperty('starterRules');
    await offlineSaveStarterRules('d2', ask);
    expect((await backend.get('d2'))?.starterRules).toEqual(ask);
  });

  it('keeps a Plan tab a Plan tab', () => {
    expect(
      upsertTab(testRecord({ tabs: [] }), { id: 't', name: 'T', elements: [], kind: 'sheet' }, 2)
        .tabs[0]!.kind,
    ).toBe('sheet');
  });
});
