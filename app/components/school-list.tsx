"use client";

/**
 * Pieces shared by every list that renders schools: the table at `/schools`,
 * its mobile card mirror, and the `/deadlines` roll-up. Keeping them here is
 * what makes a deadline chip or a progress meter look identical in all three.
 */

import type { CSSProperties } from "react";
import { Badge, Tooltip } from "@mantine/core";
import { BoolMark } from "./detail/DetailCard";
import {
  APPLY_OPTION_LABELS,
  deadlineColorHex,
  deadlineInfo,
  STATUS_LABELS,
  toDisplay,
  ui,
  type ApplyOption,
  type SchoolFull,
  type SchoolStatus,
} from "@/app/theme";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

/** What `/api/get-school` hands back: every scalar column. */
export type SchoolRow = Pick<
    SchoolFull,
    | "id"
    | "name"
    | "location"
    | "status"
    | "apply_option"
    | "apply_option_note"
    | "logo"
    | "removed"
    | "removal_reason"
    | "gre"
    | "recommendation_count"
    | "non_thesis_option"
    | "professional_masters"
    | "duration"
    | "sort_order"
    | "deadline"
    | "applied_date"
    | "decision_date"
    | "offer_deadline"
  >;

/* -------------------------------------------------------------------------- */
/* Presentational bits                                                        */
/* -------------------------------------------------------------------------- */

const chipStyle: CSSProperties = {
  flexShrink: 0,
  fontSize: 11,
  fontWeight: 600,
  borderRadius: 4,
  padding: "1px 6px",
  whiteSpace: "nowrap",
};

/**
 * Countdown next to a deadline ("3d overdue", "due in 5d").
 *
 * Renders nothing when there is no deadline, and nothing once the school has
 * reached a terminal status — `deadlineInfo` degrades to the plain date there,
 * which every caller already prints next to the chip.
 */
export function DeadlineChip({
  deadline,
  status,
}: {
  deadline?: string | null;
  status: string;
}) {
  const info = deadlineInfo(deadline, status);
  if (!info.countdown || !info.label) {
    return null;
  }
  const color = deadlineColorHex(info.color);
  return (
    <span style={{ ...chipStyle, color, border: `1px solid ${color}` }}>
      {info.label}
    </span>
  );
}

/** Thin flat meter — dark while there is work left, green once it is finished. */
export function ProgressMeter({
  ratio,
  complete,
  width = 60,
}: {
  ratio: number;
  complete?: boolean;
  width?: number | string;
}) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div
      style={{
        width,
        height: 4,
        borderRadius: 2,
        background: ui.border,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: `${pct}%`,
          height: "100%",
          background: complete ? ui.success : ui.ink,
        }}
      />
    </div>
  );
}

/**
 * Mantine ships badges as bold uppercase, which fights the flat/calm type scale
 * and would double-shout labels that `toDisplay` has already title-cased.
 * Every badge in the app goes through these two components, so overriding the
 * label here is what keeps a status looking the same on every page.
 */
const badgeLabelStyles = {
  label: { fontWeight: 500, textTransform: "none" as const },
};

/**
 * Status chip: soft tint + coloured dot. "Applying" (not submitted yet) is a
 * neutral chip with a hollow dot, so submitted schools stand apart at a glance.
 * Colours live in `.status-pill` in globals.css.
 */
export function StatusBadge({ status }: { status: string }) {
  const label = STATUS_LABELS[status as SchoolStatus] ?? toDisplay(status);
  return (
    <span className="status-pill" data-status={status}>
      {label}
    </span>
  );
}

/** Monochrome badge used for duration / track / misc labels. */
export function GrayBadge({ children }: { children: React.ReactNode }) {
  return (
    <Badge
      variant="light"
      color="gray"
      size="sm"
      radius={4}
      styles={badgeLabelStyles}
    >
      {children}
    </Badge>
  );
}

/**
 * Which program option Enes will apply to here — distinct from the booleans
 * describing what the school *offers* (`getWhichLabel`).
 *
 * An undecided pick is a hole in the plan rather than a fact, so it recedes to
 * muted. A note is surfaced on hover; the dotted label is the only affordance
 * telling you there is one, so it is applied exactly when a note exists.
 */
export function ApplyOptionBadge({
  option,
  note,
}: {
  option: string;
  note?: string;
}) {
  const label = APPLY_OPTION_LABELS[option as ApplyOption] ?? toDisplay(option);
  const hasNote = Boolean(note && note.trim());
  const color = option === "UNDECIDED" ? ui.muted : ui.body;

  const badge = (
    <Badge
      variant="light"
      color="gray"
      size="sm"
      radius={4}
      styles={{
        label: {
          fontWeight: 500,
          textTransform: "none",
          borderBottom: hasNote ? `1px dotted ${color}` : undefined,
        },
        root: hasNote ? { cursor: "help" } : undefined,
      }}
      style={{ "--badge-color": color } as CSSProperties}
    >
      {label}
    </Badge>
  );

  if (!hasNote) {
    return badge;
  }

  return (
    <Tooltip
      label={note}
      withArrow
      multiline
      w={220}
      radius={6}
      // A tooltip has to contrast with the surface it floats over, so it takes
      // the inverted `emphasis` pair rather than a fixed dark fill. The arrow
      // inherits the background from the bubble.
      styles={{
        tooltip: {
          fontSize: 12,
          fontWeight: 400,
          lineHeight: 1.4,
          background: ui.emphasis,
          color: ui.onEmphasis,
        },
      }}
    >
      {/* Tooltip needs a DOM node it can attach a ref + listeners to. */}
      <span style={{ display: "inline-flex" }}>{badge}</span>
    </Tooltip>
  );
}

/**
 * The two program flags on one line — "NT ✓ · PRO ✗" — for the layouts that
 * have no room for a column each (cards, mobile).
 *
 * These describe what the *school* offers, which is a different question from
 * the one {@link ApplyOptionBadge} answers, so the marks stay quiet: the label
 * is muted and only the tick carries colour.
 */
export function ProgramMarks({
  school,
}: {
  school: Pick<SchoolRow, "non_thesis_option" | "professional_masters">;
}) {
  const markLabel: CSSProperties = {
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "0.4px",
    color: ui.muted,
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
        <span style={markLabel}>NT</span>
        <BoolMark value={school.non_thesis_option} />
      </span>
      <span style={{ color: ui.border }}>·</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
        <span style={markLabel}>PRO</span>
        <BoolMark value={school.professional_masters} />
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sorting                                                                    */
/* -------------------------------------------------------------------------- */

/** "custom" is Enes's own drag-set ranking (`sort_order`), and the default. */
export type SortKey = "custom" | "deadline" | "name";

/**
 * Comparator for the school lists. Deadlines are ISO strings, so a plain
 * string compare is already chronological; schools without one sink to the
 * bottom instead of pretending to be due at the epoch.
 */
export function compareSchools(
  a: SchoolRow,
  b: SchoolRow,
  sort: SortKey
): number {
  if (sort === "custom") {
    // Rows that predate the feature all sit at 0; they keep a stable
    // alphabetical order among themselves instead of shuffling per render.
    const byOrder = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    return byOrder !== 0 ? byOrder : a.name.localeCompare(b.name);
  }

  if (sort === "name") {
    return a.name.localeCompare(b.name);
  }

  if (sort === "deadline") {
    if (!a.deadline && !b.deadline) {
      return a.name.localeCompare(b.name);
    }
    if (!a.deadline) {
      return 1;
    }
    if (!b.deadline) {
      return -1;
    }
    const byDate = a.deadline.localeCompare(b.deadline);
    return byDate !== 0 ? byDate : a.name.localeCompare(b.name);
  }

  return a.name.localeCompare(b.name);
}
