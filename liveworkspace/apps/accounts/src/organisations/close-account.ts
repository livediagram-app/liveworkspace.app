// An account's admin rows when it closes (liveworkspace/docs/specs/003-accounts/organisations.md). Read through ./writes.ts.

/**
 * Before an account closes: in every organisation where it is the only admin, the role passes to the longest-standing
 * admin of one of its teams, else its longest-standing member; then its admin rows go. For leaveAllTeams' batch.
 */
export function closeAccountOrganisationStatements(
  db: D1Database,
  userId: string,
  now: number,
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `INSERT OR IGNORE INTO organisation_admin (organisationId, userId, createdAt)
         SELECT a.organisationId, (
           SELECT m.userId FROM team_member m JOIN team t ON t.id = m.teamId
           WHERE t.organisationId = a.organisationId AND t.deletedAt IS NULL AND m.status = 'joined'
             AND m.userId IS NOT NULL AND m.userId != ?1
           ORDER BY CASE m.role WHEN 'admin' THEN 0 ELSE 1 END, m.createdAt, m.id LIMIT 1), ?2
         FROM organisation_admin a
         WHERE a.userId = ?1
           AND (SELECT COUNT(*) FROM organisation_admin c WHERE c.organisationId = a.organisationId) = 1
           AND EXISTS (SELECT 1 FROM team_member m JOIN team t ON t.id = m.teamId
             WHERE t.organisationId = a.organisationId AND t.deletedAt IS NULL AND m.status = 'joined'
               AND m.userId IS NOT NULL AND m.userId != ?1)`,
      )
      .bind(userId, now),
    db.prepare('DELETE FROM organisation_admin WHERE userId = ?').bind(userId),
  ];
}
