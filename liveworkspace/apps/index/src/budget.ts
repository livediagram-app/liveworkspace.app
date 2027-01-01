// How much one invocation may spend: wall time, and D1 calls (each a subrequest).
export type Budget = { deadline: number; calls: number };

export const budgetOf = (limits: { ms: number; calls: number }, now = Date.now()): Budget => ({
  deadline: now + limits.ms,
  calls: limits.calls,
});

export const budgetSpent = (budget: Budget) => budget.calls <= 0 || Date.now() >= budget.deadline;
