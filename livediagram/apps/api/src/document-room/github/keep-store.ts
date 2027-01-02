// The room's hold on its Keep (docs/specs/027-repositories/blueprints/github-diagrams.md "Storage"): the one row whose
// presence locks the diagram, and the file's versions beside it. Read once per wake and kept in memory, so the guard
// asks nothing of storage on a write, and a diagram that is not kept costs one read after a wake.
import { withCoarsePictures } from '@liveworkspace/model-core/coarse-picture';
import { chunkText } from '@liveworkspace/snapshots/server';
import { hasDocumentSchema } from '../document-schema';
import type { DocumentRoom } from '../document-room';
import { githubKeepConfig } from '../../github/github-config';
import { shutsOut, type Keep } from './keep-state';

/** `main`: the file as last taken. `base`: what the edit started from. `review`: what the pull request holds. */
export type KeptTextKind = 'main' | 'base' | 'review';

export class KeepStore {
  private readonly room: DocumentRoom;
  // undefined: not read since the wake.
  private held: Keep | null | undefined = undefined;

  constructor(room: DocumentRoom) {
    this.room = room;
  }

  private get sql(): SqlStorage {
    return this.room.state.storage.sql;
  }

  /** The Keep, or null for a diagram that is not kept. */
  get(): Keep | null {
    if (this.held !== undefined) return this.held;
    // A test double of the state, or a document nothing has written, keeps nothing, and is made no schema to say so.
    if (!this.sql) return null;
    // With the App's settings gone nothing is locked: the row waits, unread, for them to come back.
    if (!this.room.roomEnv || !githubKeepConfig(this.room.roomEnv)) {
      this.leftOpen();
      return (this.held = null);
    }
    if (!this.room.schemaReady) {
      if (!hasDocumentSchema((q) => this.sql.exec(q))) return null;
      this.room.ensureSchema();
    }
    const row = this.sql.exec<{ data: string }>('SELECT data FROM github_keep').toArray()[0];
    this.held = row ? (JSON.parse(row.data) as Keep) : null;
    return this.held;
  }

  // Open to edits from here until the settings are back, so what it holds then has to be compared.
  private leftOpen(): void {
    if (!hasDocumentSchema((q) => this.sql.exec(q))) return;
    this.room.ensureSchema();
    this.sql.exec("UPDATE github_keep SET data = json_set(data, '$.unsure', json('true'))");
  }

  set(next: Keep): void {
    const before = this.get();
    const shutAt = shutsOut(before, next) ? Date.now() : (next.shutAt ?? before?.shutAt);
    const keep = shutAt === undefined ? next : { ...next, shutAt };
    this.room.ensureSchema();
    this.sql.exec(
      'INSERT INTO github_keep (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data',
      JSON.stringify(keep),
    );
    this.held = keep;
  }

  /** The diagram is no longer kept: the row and every version go. */
  clear(): void {
    if (!this.get()) return;
    this.sql.exec('DELETE FROM github_keep');
    this.sql.exec('DELETE FROM github_text');
    this.held = null;
  }

  /** Everything here was dropped by a purge. */
  forget(): void {
    this.held = undefined;
  }

  text(kind: KeptTextKind): string | null {
    const rows = this.sql
      .exec<{ data: string }>('SELECT data FROM github_text WHERE kind = ? ORDER BY seq', kind)
      .toArray();
    return rows.length > 0 ? withCoarsePictures(rows.map((r) => r.data).join('')) : null;
  }

  setText(kind: KeptTextKind, text: string | null): void {
    this.room.ensureSchema();
    this.room.state.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM github_text WHERE kind = ?', kind);
      if (text === null) return;
      for (const [seq, data] of chunkText(withCoarsePictures(text)).entries())
        this.sql.exec(
          'INSERT INTO github_text (kind, seq, data) VALUES (?, ?, ?)',
          kind,
          seq,
          data,
        );
    });
  }
}
