"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Tooltip } from "@mantine/core";
import { SchoolLogo } from "./SchoolLogo";
import type { SchoolRow } from "./school-list";
import { BATCHES } from "../../lib/batches";
import { cardStyle, deadlineInfo, formatDate, sectionLabelStyle, ui } from "../theme";

const MS_PER_DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Logo tile size and the horizontal room one needs before the next can share its lane. */
const LOGO = 30;
const LANE_GAP = 6;
const LANE_HEIGHT = LOGO + 10;
/** Headroom above the top logo lane for the batch band labels. */
const BAND_LABEL_ROOM = 18;
/** Narrowest the track is allowed to get; below it the card scrolls sideways. */
const MIN_TRACK_WIDTH = 520;

/** Statuses whose deadline is history: drawn faded, never flagged overdue. */
const DONE = new Set(["APPLIED", "ACCEPTED", "WAITLISTED", "REJECTED"]);

/** Deadlines are stored at UTC midnight — compare whole UTC days. */
function utcDay(value: string): number {
  const d = new Date(value);
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / MS_PER_DAY);
}

function todayDay(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY);
}

function monthStartDay(year: number, month: number): number {
  return Math.floor(Date.UTC(year, month, 1) / MS_PER_DAY);
}

interface Placed {
  school: SchoolRow;
  x: number;
  lane: number;
  done: boolean;
  overdue: boolean;
}

/**
 * Horizontal timeline: month ticks, a filled "elapsed" bar up to today, and a
 * logo pinned above each deadline. Logos that would collide are stacked into
 * higher lanes, each tied to its exact date on the axis by a thin stem.
 */
export function DeadlineTimeline({ schools }: { schools: SchoolRow[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dated = useMemo(
    () => schools.filter((s) => s.deadline && !Number.isNaN(new Date(s.deadline).getTime())),
    [schools]
  );

  const today = todayDay();

  // Range: whole months covering today and every deadline, at least ~3 months.
  const { start, end, ticks } = useMemo(() => {
    const days = dated.map((s) => utcDay(s.deadline as string));
    const lo = Math.min(today, ...days);
    const hi = Math.max(today + 75, ...days);
    const loDate = new Date(lo * MS_PER_DAY);
    const hiDate = new Date(hi * MS_PER_DAY);
    const startDay = monthStartDay(loDate.getUTCFullYear(), loDate.getUTCMonth());
    const endDay = monthStartDay(hiDate.getUTCFullYear(), hiDate.getUTCMonth() + 1);

    const out: { day: number; label: string }[] = [];
    let y = loDate.getUTCFullYear();
    let m = loDate.getUTCMonth();
    for (let d = startDay; d <= endDay; d = monthStartDay(y, m)) {
      const showYear = m === 0 || out.length === 0;
      out.push({ day: d, label: showYear ? `${MONTHS[m]} ${String(y).slice(2)}'` : MONTHS[m] });
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
    return { start: startDay, end: endDay, ticks: out };
  }, [dated, today]);

  const span = Math.max(1, end - start);
  const pct = (day: number) => ((day - start) / span) * 100;

  const placed: Placed[] = useMemo(() => {
    const items = dated
      .map((school) => {
        const day = utcDay(school.deadline as string);
        const done = DONE.has(school.status);
        return {
          school,
          x: ((day - start) / span) * width,
          done,
          overdue: !done && day < today,
        };
      })
      .sort((a, b) => a.x - b.x);

    const laneEnds: number[] = [];
    return items.map((item) => {
      let lane = laneEnds.findIndex((endX) => item.x - endX >= LOGO + LANE_GAP);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(item.x);
      } else {
        laneEnds[lane] = item.x;
      }
      return { ...item, lane };
    });
  }, [dated, start, span, width, today]);

  const lanes = Math.max(1, ...placed.map((p) => p.lane + 1));
  const logosHeight = lanes * LANE_HEIGHT + 8 + BAND_LABEL_ROOM;
  const todayPct = pct(today);

  // Batch bands: each runs from the previous cut-off to its own, clamped to the visible range.
  const bands = BATCHES.map((batch, i) => {
    const from = i === 0 ? start : utcDay(BATCHES[i - 1].before as string);
    const to = batch.before === null ? end : utcDay(batch.before);
    const a = Math.max(from, start);
    const b = Math.min(to, end);
    return { batch, left: pct(a), width: pct(b) - pct(a), visible: b > a };
  }).filter((band) => band.visible);

  const upcoming = dated.filter((s) => !DONE.has(s.status) && utcDay(s.deadline as string) >= today);
  const next = upcoming.sort((a, b) => utcDay(a.deadline as string) - utcDay(b.deadline as string))[0];

  return (
    <div style={{ ...cardStyle, padding: "16px 18px 14px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 6,
        }}
      >
        <span style={sectionLabelStyle}>Timeline</span>
        {next ? (
          <span style={{ fontSize: 12, color: ui.body }}>
            Next up: <strong style={{ color: ui.ink }}>{next.name}</strong> ·{" "}
            {deadlineInfo(next.deadline, next.status).label}
          </span>
        ) : null}
      </div>

      <div className="deadline-scroll">
        <div ref={trackRef} style={{ position: "relative", minWidth: MIN_TRACK_WIDTH }}>
          {/* Batch bands: first in DOM so logos and markers paint above them. */}
          {bands.map(({ batch, left, width: w }) => (
            <div
              key={batch.id}
              aria-hidden
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `${left}%`,
                width: `${w}%`,
                background: `color-mix(in srgb, ${batch.color} 6%, transparent)`,
                borderRadius: 4,
                overflow: "hidden",
                pointerEvents: "none",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 3,
                  left: 6,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 10,
                  whiteSpace: "nowrap",
                  color: ui.body,
                }}
              >
                <span className="batch-dot" style={{ ["--batch" as string]: batch.color }} />
                <strong style={{ fontWeight: 600, color: ui.ink }}>{batch.label}</strong>
                <span style={{ color: ui.muted }}>{batch.range}</span>
              </span>
            </div>
          ))}
          {/* Logo lanes */}
          <div style={{ position: "relative", height: logosHeight }}>
            {dated.length === 0 ? (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: ui.muted,
                  fontSize: 13,
                }}
              >
                No deadlines set yet — add dates and schools will appear here.
              </div>
            ) : null}
            {width > 0 &&
              placed.map(({ school, x, lane, done, overdue }) => {
                const bottom = 8 + lane * LANE_HEIGHT;
                const left = Math.min(Math.max(x - LOGO / 2, 0), width - LOGO);
                const info = deadlineInfo(school.deadline, school.status);
                return (
                  <div key={school.id}>
                    {/* Stem from the logo down to the exact date. */}
                    <div
                      style={{
                        position: "absolute",
                        left: x,
                        bottom: 0,
                        width: 1,
                        height: bottom,
                        background: overdue ? ui.danger : ui.inputBorder,
                        opacity: done ? 0.5 : 1,
                      }}
                    />
                    <Tooltip
                      label={`${school.name} · ${formatDate(school.deadline)}${
                        info.countdown && info.label ? ` · ${info.label}` : ""
                      }`}
                      withArrow
                      openDelay={80}
                    >
                      <Link
                        href={`/schools/${school.id}`}
                        className="deadline-logo"
                        data-done={done || undefined}
                        data-overdue={overdue || undefined}
                        style={{ position: "absolute", left, bottom }}
                        aria-label={`${school.name}, due ${formatDate(school.deadline)}`}
                      >
                        <SchoolLogo school={school} size={LOGO} />
                        {done ? <span className="deadline-logo-check">✓</span> : null}
                      </Link>
                    </Tooltip>
                  </div>
                );
              })}
          </div>

          {/* Axis: elapsed portion filled, today marker, month ticks. */}
          <div style={{ position: "relative", height: 6, borderRadius: 3, background: ui.track }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${todayPct}%`,
                borderRadius: 3,
                background: ui.inputBorder,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: `${todayPct}%`,
                top: -5,
                width: 2,
                height: 16,
                marginLeft: -1,
                borderRadius: 1,
                background: ui.ink,
              }}
            />
          </div>
          <div style={{ position: "relative", height: 36 }}>
            {ticks.map((tick) => (
              <div key={tick.day} style={tickStyle(pct(tick.day))}>
                <span style={{ width: 1, height: 5, background: ui.inputBorder }} />
                <span>{tick.label}</span>
              </div>
            ))}
            <div
              style={{
                ...tickStyle(todayPct),
                top: 21,
                color: ui.ink,
                fontWeight: 600,
              }}
            >
              today
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function tickStyle(leftPct: number): CSSProperties {
  return {
    position: "absolute",
    left: `${leftPct}%`,
    top: 0,
    transform: "translateX(-50%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 1,
    fontSize: 10,
    color: ui.muted,
    whiteSpace: "nowrap",
  };
}

export default DeadlineTimeline;
