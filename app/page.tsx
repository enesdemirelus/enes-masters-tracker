"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Button, Center, Loader, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useIsMobile } from "@/lib/use-mobile";
import AddSchoolDesktopModal from "./modals/AddSchoolDesktopModal";
import { DeadlineChip, StatusBadge } from "./components/school-list";
import { groupByBatch } from "@/lib/batches";
import {
  cardStyle,
  formatDate,
  notifyError,
  pageTitleStyle,
  primaryButtonStyle,
  SCHOOL_STATUSES,
  sectionLabelStyle,
  STATUS_LABELS,
  statusColor,
  ui,
  type SchoolFull,
} from "./theme";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

/** The scalar columns of `/api/get-school` the dashboard rollups need. */
type DashboardSchool = Pick<
  SchoolFull,
  | "id"
  | "name"
  | "status"
  | "removed"
  | "deadline"
  | "decision_date"
>;

const DECIDED = new Set(["ACCEPTED", "WAITLISTED", "REJECTED"]);

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

const cardPadStyle: CSSProperties = { ...cardStyle, padding: 20 };

const schoolLinkStyle: CSSProperties = {
  color: ui.ink,
  fontSize: 14,
  fontWeight: 500,
  textDecoration: "none",
};

const footerLinkStyle: CSSProperties = {
  color: ui.body,
  fontSize: 12,
  fontWeight: 500,
  textDecoration: "none",
};

const emptyTextStyle: CSSProperties = {
  color: ui.muted,
  fontSize: 13,
  padding: "12px 0",
};

const metaTextStyle: CSSProperties = {
  fontSize: 12,
  color: ui.body,
  whiteSpace: "nowrap",
};

function rowStyle(index: number): CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "9px 0",
    borderTop: index === 0 ? "none" : `1px solid ${ui.border}`,
  };
}

function SchoolLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/schools/${id}`} style={schoolLinkStyle}>
      {name}
    </Link>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 15, fontWeight: 600, color: ui.ink }}>
      {children}
    </div>
  );
}

function CardFooter({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        marginTop: 12,
        paddingTop: 10,
        borderTop: `1px solid ${ui.border}`,
      }}
    >
      <Link href={href} style={footerLinkStyle}>
        {children}
      </Link>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div style={{ ...cardStyle, padding: "14px 18px", minWidth: 0 }}>
      <div style={{ fontSize: 28, fontWeight: 700, color: color ?? ui.ink }}>
        {value}
      </div>
      <div style={{ ...sectionLabelStyle, marginTop: 2 }}>{label}</div>
    </div>
  );
}

function MissingTag({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        flexShrink: 0,
        fontSize: 11,
        fontWeight: 500,
        color: ui.muted,
        border: `1px solid ${ui.border}`,
        borderRadius: 4,
        padding: "1px 6px",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}


/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function DashboardPage() {
  const isMobile = useIsMobile();
  const [schools, setSchools] = useState<DashboardSchool[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpened, { open: openAdd, close: closeAdd }] = useDisclosure(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/get-school");
      if (!response.ok) {
        throw new Error(`Failed to fetch schools: ${response.status}`);
      }
      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error("Unexpected response shape from /api/get-school");
      }
      setSchools(data as DashboardSchool[]);
    } catch (error) {
      console.error("Error fetching schools:", error);
      setSchools([]);
      notifyError("Could not load schools", "The school list is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const active = schools.filter(
    (school) => !school.removed && school.status !== "REMOVED"
  );
  const countBy = (status: string) =>
    active.filter((school) => school.status === status).length;

  /* Batches — submission progress per deadline batch. */
  const batches = groupByBatch(active).groups.filter((g) => g.items.length > 0);
  const todayIso = new Date().toISOString().slice(0, 10);

  /* Pipeline — every active school, bucketed by status in pipeline order. */
  const pipeline = SCHOOL_STATUSES.map((status) => ({
    status,
    count: countBy(status),
  }));

  /* Up next — only schools still being worked on can have an urgent deadline. */
  const upcoming = active
    .filter((school) => school.deadline && school.status === "APPLYING")
    .sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? ""))
    .slice(0, 6);

  /* Decisions — newest first; undated decisions sink to the bottom. */
  const decisions = active
    .filter((school) => DECIDED.has(school.status))
    .sort((a, b) => (b.decision_date ?? "").localeCompare(a.decision_date ?? ""))
    .slice(0, 6);

  /* Missing details — open applications without a deadline. */
  const missing = active.filter(
    (school) =>
      (school.status === "APPLYING" || school.status === "APPLIED") &&
      !school.deadline
  );
  const missingRows = missing.slice(0, 5);
  const hiddenMissing = missing.length - missingRows.length;

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const twoColumnStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) minmax(0, 1fr)",
    gap: 16,
  };

  return (
    <>
      <AddSchoolDesktopModal
        opened={addOpened}
        onClose={closeAdd}
        onSchoolAdded={load}
        isMobile={isMobile}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {/* Header ------------------------------------------------------- */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <Title order={1} style={pageTitleStyle}>
              Dashboard
            </Title>
            <div style={{ color: ui.muted, fontSize: 13, marginTop: 4 }}>
              {today}
            </div>
          </div>
          <Button size="sm" radius={6} style={primaryButtonStyle} onClick={openAdd}>
            Add School
          </Button>
        </div>

        {loading ? (
          <Center style={{ minHeight: "40vh" }}>
            <Loader color={ui.emphasis} size="sm" />
          </Center>
        ) : (
          <>
            {/* Stats ---------------------------------------------------- */}
            <div className="dash-stats-wrap">
              <div className="dash-stats">
                <StatCard label="Schools" value={active.length} />
                <StatCard label="Applied" value={countBy("APPLIED")} />
                <StatCard
                  label="Accepted"
                  value={countBy("ACCEPTED")}
                  color={ui.success}
                />
                <StatCard
                  label="Waitlisted"
                  value={countBy("WAITLISTED")}
                  color={ui.warning}
                />
                <StatCard
                  label="Rejected"
                  value={countBy("REJECTED")}
                  color={ui.danger}
                />
              </div>
            </div>

            {/* Pipeline ------------------------------------------------- */}
            <div style={cardPadStyle}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <CardTitle>Pipeline</CardTitle>
                <div style={metaTextStyle}>
                  {active.length - countBy("APPLYING")} of {active.length}{" "}
                  submitted
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 2,
                  height: 8,
                  marginTop: 12,
                  borderRadius: 4,
                  overflow: "hidden",
                  background: ui.border,
                }}
              >
                {pipeline
                  .filter(({ count }) => count > 0)
                  .map(({ status, count }) => (
                    <div
                      key={status}
                      title={`${STATUS_LABELS[status]}: ${count}`}
                      style={{ flex: count, background: statusColor(status) }}
                    />
                  ))}
              </div>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "6px 18px",
                  marginTop: 10,
                }}
              >
                {pipeline.map(({ status, count }) => (
                  <div
                    key={status}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                      color: ui.body,
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        background: statusColor(status),
                      }}
                    />
                    {STATUS_LABELS[status]}
                    <span style={{ color: ui.ink, fontWeight: 600 }}>{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Batches -------------------------------------------------- */}
            {batches.length > 0 && (
              <div style={cardPadStyle}>
                <CardTitle>Batches</CardTitle>
                <div
                  className="dash-batches"
                  style={{ marginTop: 12 }}
                >
                  {batches.map(({ batch, items, submitted }) => {
                    const next = items
                      .filter(
                        (s) =>
                          s.status === "APPLYING" &&
                          s.deadline &&
                          s.deadline.slice(0, 10) >= todayIso
                      )
                      .sort((a, b) =>
                        (a.deadline ?? "").localeCompare(b.deadline ?? "")
                      )[0];
                    const done = submitted === items.length;
                    return (
                      <div
                        key={batch.id}
                        style={
                          {
                            "--batch": batch.color,
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                            minWidth: 0,
                          } as CSSProperties
                        }
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            minWidth: 0,
                          }}
                        >
                          <span className="batch-dot" />
                          <span
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color: batch.color,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {batch.label}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              color: ui.muted,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {batch.range}
                          </span>
                        </div>
                        <div
                          style={{
                            height: 6,
                            borderRadius: 999,
                            background: ui.subtle,
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${(submitted / items.length) * 100}%`,
                              height: "100%",
                              borderRadius: 999,
                              background: batch.color,
                            }}
                          />
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 8,
                            fontSize: 12,
                            color: ui.body,
                          }}
                        >
                          <span>
                            <span style={{ color: ui.ink, fontWeight: 600 }}>
                              {submitted}
                            </span>{" "}
                            of {items.length} submitted
                          </span>
                          <span
                            style={{
                              color: ui.muted,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {done
                              ? "All done"
                              : next
                                ? `Next: ${formatDate(next.deadline)}`
                                : ""}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Up next + decisions -------------------------------------- */}
            <div style={twoColumnStyle}>
              <div style={cardPadStyle}>
                <CardTitle>Up next</CardTitle>
                <div style={{ marginTop: 8 }}>
                  {upcoming.length === 0 ? (
                    <div style={emptyTextStyle}>No upcoming deadlines</div>
                  ) : (
                    upcoming.map((school, index) => (
                      <div key={school.id} style={rowStyle(index)}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <SchoolLink id={school.id} name={school.name} />
                        </div>
                        <div style={metaTextStyle}>
                          {formatDate(school.deadline)}
                        </div>
                        <DeadlineChip
                          deadline={school.deadline}
                          status={school.status}
                        />
                      </div>
                    ))
                  )}
                </div>
                <CardFooter href="/deadlines">All deadlines →</CardFooter>
              </div>

              <div style={cardPadStyle}>
                <CardTitle>Recent decisions</CardTitle>
                <div style={{ marginTop: 8 }}>
                  {decisions.length === 0 ? (
                    <div style={emptyTextStyle}>No decisions yet</div>
                  ) : (
                    decisions.map((school, index) => (
                      <div key={school.id} style={rowStyle(index)}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <SchoolLink id={school.id} name={school.name} />
                        </div>
                        {school.decision_date && (
                          <div style={metaTextStyle}>
                            {formatDate(school.decision_date)}
                          </div>
                        )}
                        <StatusBadge status={school.status} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Missing details ------------------------------------------ */}
            <div>
              <div style={cardPadStyle}>
                <CardTitle>Missing details</CardTitle>
                <div style={{ marginTop: 8 }}>
                  {missingRows.length === 0 ? (
                    <div style={emptyTextStyle}>
                      Every open application has a deadline
                    </div>
                  ) : (
                    missingRows.map((school, index) => (
                      <div key={school.id} style={rowStyle(index)}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <SchoolLink id={school.id} name={school.name} />
                        </div>
                        <MissingTag>no deadline</MissingTag>
                      </div>
                    ))
                  )}
                </div>
                {hiddenMissing > 0 && (
                  <CardFooter href="/schools">+{hiddenMissing} more →</CardFooter>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
