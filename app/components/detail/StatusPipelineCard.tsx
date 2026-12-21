"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Text, UnstyledButton } from "@mantine/core";
import { IconCheck, IconClock, IconX } from "@tabler/icons-react";
import {
  errorMessage,
  formatDate,
  notifyError,
  statusColor,
  STATUS_LABELS,
  ui,
  type SchoolFull,
  type SchoolStatus,
} from "@/app/theme";
import { DetailCard, type RefreshSchool } from "./DetailCard";

type Outcome = Extract<SchoolStatus, "ACCEPTED" | "WAITLISTED" | "REJECTED">;

const OUTCOMES: Outcome[] = ["ACCEPTED", "WAITLISTED", "REJECTED"];

const OUTCOME_ICONS: Record<Outcome, typeof IconCheck> = {
  ACCEPTED: IconCheck,
  WAITLISTED: IconClock,
  REJECTED: IconX,
};

/** 0 = applying, 1 = applied, 2 = decided; -1 when the school is removed. */
function stageOf(status: SchoolStatus): number {
  if (status === "APPLYING") return 0;
  if (status === "APPLIED") return 1;
  if (status === "REMOVED") return -1;
  return 2;
}

function isOutcome(status: SchoolStatus): status is Outcome {
  return (OUTCOMES as SchoolStatus[]).includes(status);
}

const NODE = 18;

/** Circle on the rail: filled when passed, ringed when current, hollow ahead. */
function Node({
  state,
  color = ui.ink,
  icon,
}: {
  state: "done" | "current" | "todo";
  color?: string;
  icon?: ReactNode;
}) {
  const base: CSSProperties = {
    width: NODE,
    height: NODE,
    borderRadius: "50%",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
  };

  if (state === "done") {
    return (
      <span style={{ ...base, background: color, color: ui.onInk }}>
        {icon ?? <IconCheck size={11} stroke={3} />}
      </span>
    );
  }
  if (state === "current") {
    return (
      <span style={{ ...base, border: `2px solid ${color}` }}>
        <span
          style={{ width: 6, height: 6, borderRadius: "50%", background: color }}
        />
      </span>
    );
  }
  return (
    <span
      style={{ ...base, border: `1.5px solid ${ui.inputBorder}`, background: ui.surface }}
    />
  );
}

/** One row of the vertical rail: node + connector on the left, content right. */
function Step({
  node,
  connector,
  children,
}: {
  node: ReactNode;
  /** Colour of the line down to the next step; omit on the last step. */
  connector?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 7,
        }}
      >
        {node}
        {connector ? (
          <span
            style={{
              flex: 1,
              width: 2,
              minHeight: 10,
              marginTop: 3,
              marginBottom: -7,
              background: connector,
              borderRadius: 1,
            }}
          />
        ) : null}
      </div>
      <div style={{ flex: 1, minWidth: 0, paddingBottom: connector ? 6 : 0 }}>
        {children}
      </div>
    </div>
  );
}

/** Full-width clickable row holding a step's label and optional date. */
function StepButton({
  label,
  date,
  active,
  disabled,
  onClick,
}: {
  label: string;
  date?: string;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);

  return (
    <UnstyledButton
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        minHeight: 32,
        padding: "0 8px",
        marginLeft: -8,
        borderRadius: 6,
        background: hover && !active ? ui.subtle : "transparent",
        cursor: active ? "default" : "pointer",
      }}
    >
      <Text size="sm" fw={active ? 600 : 400} c={active ? ui.ink : ui.body}>
        {label}
      </Text>
      {date ? (
        <Text size="xs" c={ui.muted} style={{ whiteSpace: "nowrap" }}>
          {date}
        </Text>
      ) : null}
    </UnstyledButton>
  );
}

function OutcomePill({
  outcome,
  selected,
  disabled,
  onClick,
}: {
  outcome: Outcome;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  const color = statusColor(outcome);
  const Icon = OUTCOME_ICONS[outcome];

  return (
    <UnstyledButton
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        height: 28,
        padding: "0 10px",
        borderRadius: 6,
        fontSize: 13,
        fontWeight: selected ? 600 : 500,
        border: `1px solid ${selected ? color : ui.inputBorder}`,
        color: selected ? color : ui.body,
        background: selected || hover ? ui.subtle : ui.surface,
        cursor: selected ? "default" : "pointer",
      }}
    >
      <Icon size={13} stroke={2} />
      {STATUS_LABELS[outcome]}
    </UnstyledButton>
  );
}

/**
 * The application pipeline: Applying → Applied → one decision outcome.
 * Clicking a step sets the school's status optimistically; a failed write
 * notifies and refetches so the server gets the last word.
 */
export default function StatusPipelineCard({
  school,
  onSchoolChange,
  onRefresh,
}: {
  school: SchoolFull;
  onSchoolChange: (school: SchoolFull) => void;
  onRefresh: RefreshSchool;
}) {
  // Only the latest click's response may land; earlier ones are stale.
  const requestId = useRef(0);
  const [saving, setSaving] = useState(false);

  const stage = stageOf(school.status);
  const outcome = isOutcome(school.status) ? school.status : null;
  const appliedDate = formatDate(school.applied_date);
  const decisionDate = formatDate(school.decision_date);

  const setStatus = async (status: SchoolStatus) => {
    if (status === school.status) return;

    const id = ++requestId.current;
    const nowIso = new Date().toISOString();

    // Mirror the server's first-time date stamping so the dates appear at once.
    onSchoolChange({
      ...school,
      status,
      removed: false,
      applied_date:
        status === "APPLIED" && !school.applied_date
          ? nowIso
          : school.applied_date,
      decision_date:
        isOutcome(status) && !school.decision_date
          ? nowIso
          : school.decision_date,
    });

    setSaving(true);
    try {
      const response = await fetch("/api/edit-school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: school.id,
          name: school.name,
          location: school.location,
          status,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          typeof data?.error === "string" ? data.error : "Failed to save"
        );
      }
      if (id === requestId.current) {
        onSchoolChange(data as SchoolFull);
      }
    } catch (error) {
      notifyError(
        "Could not update status",
        errorMessage(error, "Something went wrong while saving the status.")
      );
      if (id === requestId.current) {
        await onRefresh();
      }
    } finally {
      if (id === requestId.current) {
        setSaving(false);
      }
    }
  };

  const reached = (index: number) => stage >= index;
  const nodeState = (index: number) =>
    stage > index ? "done" : stage === index ? "current" : "todo";
  const line = (index: number) => (stage > index ? ui.ink : ui.border);

  return (
    <DetailCard
      title="Status"
      right={
        saving ? (
          <Text size="xs" c={ui.muted}>
            Saving…
          </Text>
        ) : undefined
      }
    >
      {school.status === "REMOVED" ? (
        <Text size="xs" c={ui.muted} mb={8}>
          Removed from the list — picking a stage restores it.
        </Text>
      ) : null}

      <Step node={<Node state={nodeState(0)} />} connector={line(0)}>
        <StepButton
          label="Applying"
          active={school.status === "APPLYING"}
          disabled={false}
          onClick={() => setStatus("APPLYING")}
        />
      </Step>

      <Step node={<Node state={nodeState(1)} />} connector={line(1)}>
        <StepButton
          label="Applied"
          date={reached(1) ? appliedDate : undefined}
          active={school.status === "APPLIED"}
          disabled={false}
          onClick={() => setStatus("APPLIED")}
        />
      </Step>

      <Step
        node={
          outcome ? (
            <Node
              state="done"
              color={statusColor(outcome)}
              icon={(() => {
                const Icon = OUTCOME_ICONS[outcome];
                return <Icon size={11} stroke={3} />;
              })()}
            />
          ) : (
            <Node state="todo" />
          )
        }
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            minHeight: 32,
          }}
        >
          <Text size="sm" fw={outcome ? 600 : 400} c={outcome ? ui.ink : ui.body}>
            Decision
          </Text>
          {outcome && decisionDate ? (
            <Text size="xs" c={ui.muted} style={{ whiteSpace: "nowrap" }}>
              {decisionDate}
            </Text>
          ) : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
          {OUTCOMES.map((option) => (
            <OutcomePill
              key={option}
              outcome={option}
              selected={outcome === option}
              disabled={false}
              onClick={() => setStatus(option)}
            />
          ))}
        </div>
      </Step>
    </DetailCard>
  );
}
