/**
 * Application batches, derived from each school's deadline (no stored field):
 * change a deadline and the school moves batch on its own. Edit the cut-off
 * dates here for a new cycle.
 */

export type BatchId = 1 | 2 | 3;

export interface Batch {
  id: BatchId;
  label: string;
  /** Human range shown next to the label, e.g. "Nov – Dec 2026". */
  range: string;
  /** Accent colour (CSS var, light/dark aware) for dots, bars and tints. */
  color: string;
  /** Deadlines strictly before this UTC date belong to this batch (null = open-ended). */
  before: string | null;
}

export const BATCHES: readonly Batch[] = [
  { id: 1, label: "Batch 1", range: "Nov – Dec 2026", color: "var(--app-batch-1)", before: "2027-01-01" },
  { id: 2, label: "Batch 2", range: "Jan – Feb 2027", color: "var(--app-batch-2)", before: "2027-03-01" },
  { id: 3, label: "Batch 3", range: "Mar 2027 onward", color: "var(--app-batch-3)", before: null },
];

/** The batch a deadline falls in; null when no deadline is set. */
export function batchOf(deadline: string | Date | null | undefined): Batch | null {
  if (!deadline) return null;
  const iso = (typeof deadline === "string" ? deadline : deadline.toISOString()).slice(0, 10);
  return BATCHES.find((b) => b.before === null || iso < b.before) ?? null;
}

/** A school counts as submitted once it is past "Applying". */
export function isSubmitted(status: string): boolean {
  return status !== "APPLYING" && status !== "REMOVED";
}

/** Groups items by batch, in batch order, plus a trailing "no deadline" bucket. */
export function groupByBatch<T extends { deadline: string | null; status: string }>(items: T[]) {
  const groups = BATCHES.map((batch) => ({ batch, items: [] as T[] }));
  const unscheduled: T[] = [];
  for (const item of items) {
    const batch = batchOf(item.deadline);
    if (batch) groups[batch.id - 1].items.push(item);
    else unscheduled.push(item);
  }
  return {
    groups: groups.map((g) => ({
      ...g,
      submitted: g.items.filter((i) => isSubmitted(i.status)).length,
    })),
    unscheduled,
  };
}
