// The worker's way into a person's Durable Object (person-store/person-store.ts): one typed stub per person id,
// its RPC methods with the person filled in.

import type { ShapeLibrary } from '@livediagram/api-schema';
import type {
  LibraryRecord,
  NewShapeLibrary,
  ShapeLibraryPatch,
} from './person-store/shape-library-store';
import type { Env } from './types';
import type { PersonTokens } from './github/github-oauth';
import type { GithubState, GithubTokenAnswer } from './person-store/github-identity';

export type PersonStoreClient = {
  shapeLibraries(): Promise<ShapeLibrary[]>;
  shapeLibrary(id: string): Promise<ShapeLibrary | null>;
  createShapeLibrary(lib: NewShapeLibrary, cap: number): Promise<ShapeLibrary | 'cap' | 'exists'>;
  updateShapeLibrary(
    id: string,
    patch: ShapeLibraryPatch,
  ): Promise<ShapeLibrary | 'not_found' | 'name_taken' | 'changed'>;
  deleteShapeLibrary(id: string): Promise<boolean>;
  exportShapeLibraries(): Promise<LibraryRecord[]>;
  adoptShapeLibraries(records: LibraryRecord[]): Promise<{ moved: number; renamed: number }>;
  // Their GitHub sign-in, for diagrams kept in GitHub (person-store/github-identity.ts).
  githubAccount(): Promise<{ login: string | null; installations: number[] }>;
  addGithubState(hash: string, state: GithubState): Promise<void>;
  spendGithubState(hash: string): Promise<GithubState | null>;
  saveGithubIdentity(login: string, tokens: PersonTokens): Promise<void>;
  githubToken(): Promise<GithubTokenAnswer>;
  dropGithubIdentity(): Promise<void>;
  addGithubInstallation(id: number): Promise<void>;
  removeGithubInstallation(id: number): Promise<void>;
  purge(): Promise<void>;
};

// The PersonStore RPC surface as the class declares it.
type PersonStoreRpc = {
  shapeLibraries(ownerId: string): Promise<ShapeLibrary[]>;
  shapeLibrary(ownerId: string, id: string): Promise<ShapeLibrary | null>;
  createShapeLibrary(
    ownerId: string,
    lib: NewShapeLibrary,
    cap: number,
  ): Promise<ShapeLibrary | 'cap' | 'exists'>;
  updateShapeLibrary(
    ownerId: string,
    id: string,
    patch: ShapeLibraryPatch,
  ): Promise<ShapeLibrary | 'not_found' | 'name_taken' | 'changed'>;
  deleteShapeLibrary(id: string): Promise<boolean>;
  exportShapeLibraries(): Promise<LibraryRecord[]>;
  adoptShapeLibraries(records: LibraryRecord[]): Promise<{ moved: number; renamed: number }>;
  githubAccount(): Promise<{ login: string | null; installations: number[] }>;
  addGithubState(hash: string, state: GithubState): Promise<void>;
  spendGithubState(hash: string): Promise<GithubState | null>;
  saveGithubIdentity(ownerId: string, login: string, tokens: PersonTokens): Promise<void>;
  githubToken(ownerId: string): Promise<GithubTokenAnswer>;
  dropGithubIdentity(): Promise<void>;
  addGithubInstallation(id: number): Promise<void>;
  removeGithubInstallation(ownerId: string, id: number): Promise<void>;
  purge(): Promise<void>;
};

export function personStore(env: Pick<Env, 'PERSON_STORE'>, personId: string): PersonStoreClient {
  // The stub is made on the first call, so a client nobody calls costs nothing. Its RPC types wrap every answer for
  // the wire; the shapes here are the class's own.
  let stub: PersonStoreRpc | null = null;
  const store = (): PersonStoreRpc => {
    if (!stub) {
      const ns = env.PERSON_STORE;
      stub = ns.get(ns.idFromName(personId)) as unknown as PersonStoreRpc;
    }
    return stub;
  };
  return {
    shapeLibraries: () => store().shapeLibraries(personId),
    shapeLibrary: (id) => store().shapeLibrary(personId, id),
    createShapeLibrary: (lib, cap) => store().createShapeLibrary(personId, lib, cap),
    updateShapeLibrary: (id, patch) => store().updateShapeLibrary(personId, id, patch),
    deleteShapeLibrary: (id) => store().deleteShapeLibrary(id),
    exportShapeLibraries: () => store().exportShapeLibraries(),
    adoptShapeLibraries: (records) => store().adoptShapeLibraries(records),
    githubAccount: () => store().githubAccount(),
    addGithubState: (hash, state) => store().addGithubState(hash, state),
    spendGithubState: (hash) => store().spendGithubState(hash),
    saveGithubIdentity: (login, tokens) => store().saveGithubIdentity(personId, login, tokens),
    githubToken: () => store().githubToken(personId),
    dropGithubIdentity: () => store().dropGithubIdentity(),
    addGithubInstallation: (id) => store().addGithubInstallation(id),
    removeGithubInstallation: (id) => store().removeGithubInstallation(personId, id),
    purge: () => store().purge(),
  };
}
