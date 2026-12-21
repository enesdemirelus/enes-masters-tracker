"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Button,
  Collapse,
  SegmentedControl,
  Skeleton,
  Switch,
  TextInput,
  Textarea,
  UnstyledButton,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconArrowUpRight,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconRefresh,
  IconSparkles,
  IconWorld,
} from "@tabler/icons-react";
import SchoolLogo from "@/app/components/SchoolLogo";
import { batchOf } from "@/lib/batches";
import {
  DEADLINE_OPTIONS,
  DEFAULT_FILTERS,
  DEGREE_TYPE_OPTIONS,
  GRE_OPTIONS,
  LENGTH_OPTIONS,
  PROMPT_SUGGESTIONS,
  RANK_OPTIONS,
  REGION_OPTIONS,
  type DepthOption,
  type DiscoverFilters,
  type DiscoverRequest,
  type DiscoverResult,
  type DiscoverSchool,
  type DiscoverSource,
} from "@/lib/discover";
import {
  cardStyle,
  errorMessage,
  formatDate,
  inputStyles,
  notifyError,
  notifySuccess,
  pageTitleStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
  sectionLabelStyle,
  ui,
} from "@/app/theme";

/* -------------------------------------------------------------------------- */
/* Persistence                                                                */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY = "discover:v1";
const POLL_MS = 3000;
const GIVE_UP_MS = 6 * 60 * 1000;
const COUNT_OPTIONS = ["5", "8", "12"];

interface Pending {
  id: string;
  startedAt: number;
  depth: DepthOption;
  count: number;
}

interface Stored {
  filters: DiscoverFilters;
  prompt: string;
  count: number;
  depth: DepthOption;
  schools: DiscoverSchool[] | null;
  sources: DiscoverSource[];
  pending: Pending | null;
  lastRequest: DiscoverRequest | null;
}

function loadStored(): Partial<Stored> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Stored>) : {};
  } catch {
    return {};
  }
}

/* -------------------------------------------------------------------------- */
/* Mapping a result onto the tracker's add-school body                        */
/* -------------------------------------------------------------------------- */

function mapGre(text: string): "NOT_REQUIRED" | "OPTIONAL" | "REQUIRED" {
  const t = text.toLowerCase();
  if (/not required|no gre|not accepted|not considered|waived|^no\b/.test(t)) return "NOT_REQUIRED";
  if (/optional|recommended|not needed/.test(t)) return "OPTIONAL";
  if (/required|mandatory/.test(t)) return "REQUIRED";
  return "OPTIONAL";
}

function mapApplyOption(text: string): "NON_THESIS" | "PROFESSIONAL" | "BOTH" | "UNDECIDED" {
  const t = text.toLowerCase();
  const nonThesis = /non[\s-]?thesis|coursework|course-based/.test(t);
  const professional = /professional|\bmeng\b|\bmcs\b|\bmps\b|\bm\.eng/.test(t);
  if (nonThesis && professional) return "BOTH";
  if (nonThesis) return "NON_THESIS";
  if (professional) return "PROFESSIONAL";
  return "UNDECIDED";
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/* -------------------------------------------------------------------------- */
/* Small pieces                                                               */
/* -------------------------------------------------------------------------- */

function ChipGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (next: T[]) => void;
}) {
  return (
    <div className="disc-chips">
      {options.map((option) => {
        const active = value.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            className="disc-chip"
            data-active={active || undefined}
            aria-pressed={active}
            onClick={() =>
              onChange(
                active
                  ? value.filter((v) => v !== option.value)
                  : [...value, option.value]
              )
            }
          >
            {active && <IconCheck size={12} stroke={2.5} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function FilterSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={sectionLabelStyle}>{label}</div>
      {children}
    </div>
  );
}

const switchStyle = {
  "--switch-color": ui.ink,
  "--switch-thumb-bg": ui.surface,
} as CSSProperties;

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Switch
      size="sm"
      label={label}
      checked={checked}
      onChange={(event) => onChange(event.currentTarget.checked)}
      style={switchStyle}
      styles={{ label: { color: ui.body, fontSize: 13 } }}
    />
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="disc-tag">{children}</span>;
}

/* -------------------------------------------------------------------------- */
/* Filter panel                                                               */
/* -------------------------------------------------------------------------- */

function FilterPanel({
  filters,
  setFilters,
  count,
  setCount,
  depth,
  setDepth,
}: {
  filters: DiscoverFilters;
  setFilters: (next: DiscoverFilters) => void;
  count: number;
  setCount: (n: number) => void;
  depth: DepthOption;
  setDepth: (d: DepthOption) => void;
}) {
  const patch = (partial: Partial<DiscoverFilters>) => setFilters({ ...filters, ...partial });

  return (
    <aside className="disc-filters" style={{ ...cardStyle, padding: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: ui.ink }}>Filters</div>
        <UnstyledButton
          className="disc-link"
          onClick={() => {
            setFilters(DEFAULT_FILTERS);
            setCount(8);
            setDepth("mini");
          }}
        >
          Reset
        </UnstyledButton>
      </div>

      <TextInput
        label="Field"
        size="sm"
        radius={6}
        placeholder="e.g. Computer Science"
        value={filters.field}
        onChange={(event) => patch({ field: event.currentTarget.value })}
        styles={{ ...inputStyles, label: { ...inputStyles.label, fontSize: 13 } }}
      />

      <FilterSection label="Degree type">
        <ChipGroup
          options={DEGREE_TYPE_OPTIONS}
          value={filters.degreeTypes}
          onChange={(degreeTypes) => patch({ degreeTypes })}
        />
      </FilterSection>

      <FilterSection label="Program length">
        <ChipGroup
          options={LENGTH_OPTIONS}
          value={filters.lengths}
          onChange={(lengths) => patch({ lengths })}
        />
      </FilterSection>

      <FilterSection label="Deadline window">
        <ChipGroup
          options={DEADLINE_OPTIONS}
          value={filters.deadlines}
          onChange={(deadlines) => patch({ deadlines })}
        />
      </FilterSection>

      <FilterSection label="Region">
        <ChipGroup
          options={REGION_OPTIONS}
          value={filters.regions}
          onChange={(regions) => patch({ regions })}
        />
      </FilterSection>

      <FilterSection label="GRE">
        <SegmentedControl
          fullWidth
          size="xs"
          radius={6}
          className="app-segmented"
          value={filters.gre}
          onChange={(gre) => patch({ gre: gre as DiscoverFilters["gre"] })}
          data={GRE_OPTIONS}
        />
      </FilterSection>

      <FilterSection label="Ranking">
        <SegmentedControl
          fullWidth
          size="xs"
          radius={6}
          className="app-segmented"
          value={filters.rank}
          onChange={(rank) => patch({ rank: rank as DiscoverFilters["rank"] })}
          data={RANK_OPTIONS.map(({ value, label }) => ({ value, label }))}
        />
      </FilterSection>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <ToggleRow label="Funding (TA / RA / scholarships)" checked={filters.funding} onChange={(funding) => patch({ funding })} />
        <ToggleRow label="Internship / co-op friendly" checked={filters.internship} onChange={(internship) => patch({ internship })} />
        <ToggleRow label="Hide schools already in my list" checked={filters.excludeTracked} onChange={(excludeTracked) => patch({ excludeTracked })} />
      </div>

      <div style={{ height: 1, background: ui.border }} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FilterSection label="Results">
          <SegmentedControl
            fullWidth
            size="xs"
            radius={6}
            className="app-segmented"
            value={String(count)}
            onChange={(value) => setCount(Number(value))}
            data={COUNT_OPTIONS}
          />
        </FilterSection>
        <FilterSection label="Depth">
          <SegmentedControl
            fullWidth
            size="xs"
            radius={6}
            className="app-segmented"
            value={depth}
            onChange={(value) => setDepth(value as DepthOption)}
            data={[
              { value: "mini", label: "Quick" },
              { value: "pro", label: "Deep" },
            ]}
          />
        </FilterSection>
      </div>
      <div style={{ fontSize: 12, color: ui.muted, marginTop: -8 }}>
        {depth === "pro"
          ? "Deep research reads more sources — usually 1–3 minutes."
          : "Quick research usually takes 1–2 minutes."}
      </div>
    </aside>
  );
}

/* -------------------------------------------------------------------------- */
/* Result card                                                                */
/* -------------------------------------------------------------------------- */

function ResultCard({
  school,
  adding,
  onAdd,
}: {
  school: DiscoverSchool;
  adding: boolean;
  onAdd: () => void;
}) {
  const hasDate = ISO_DATE.test(school.deadline);
  const batch = hasDate ? batchOf(school.deadline) : null;
  const meta = [
    school.tuition && { label: "Tuition", value: school.tuition },
    school.funding && { label: "Funding", value: school.funding },
    school.ranking_note && { label: "Ranking", value: school.ranking_note },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <article className="disc-card" style={{ ...cardStyle, padding: 18 }}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <SchoolLogo school={{ name: school.name, logo: school.logo }} size={44} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: ui.ink, lineHeight: 1.3 }}>
            {school.name}
          </div>
          {school.program_name && (
            <div style={{ fontSize: 13, color: ui.body, marginTop: 2 }}>{school.program_name}</div>
          )}
          {school.location && (
            <div style={{ fontSize: 12, color: ui.muted, marginTop: 2 }}>{school.location}</div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {school.degree_type && <Tag>{school.degree_type}</Tag>}
        {school.duration && <Tag>{school.duration}</Tag>}
        {school.gre && <Tag>GRE: {school.gre}</Tag>}
      </div>

      <div className="disc-deadline">
        <span style={{ ...sectionLabelStyle, fontSize: 10 }}>Deadline</span>
        {hasDate ? (
          <>
            {batch && (
              <span
                className="batch-dot"
                style={{ "--batch": batch.color } as CSSProperties}
                title={`${batch.label} · ${batch.range}`}
              />
            )}
            <span style={{ fontWeight: 600, color: ui.ink }}>{formatDate(school.deadline)}</span>
            {batch && <span style={{ color: ui.muted }}>{batch.label}</span>}
          </>
        ) : (
          <span style={{ color: ui.body }}>{school.deadline_note || "Not listed"}</span>
        )}
      </div>

      {school.why_fit && (
        <div>
          <div style={{ ...sectionLabelStyle, marginBottom: 4 }}>Why it fits</div>
          <div style={{ fontSize: 13, color: ui.body, lineHeight: 1.55 }}>{school.why_fit}</div>
        </div>
      )}

      {meta.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {meta.map((m) => (
            <div key={m.label} style={{ fontSize: 12, color: ui.muted, lineHeight: 1.45 }}>
              <span style={{ color: ui.body, fontWeight: 500 }}>{m.label}:</span> {m.value}
            </div>
          ))}
        </div>
      )}

      <div className="disc-card-footer">
        {school.program_url ? (
          <a
            href={school.program_url}
            target="_blank"
            rel="noreferrer"
            className="disc-link"
            style={{ display: "inline-flex", alignItems: "center", gap: 2 }}
          >
            Program site <IconArrowUpRight size={14} stroke={1.75} />
          </a>
        ) : (
          <span />
        )}
        {school.in_tracker ? (
          <Button
            size="xs"
            radius={6}
            disabled
            leftSection={<IconCheck size={14} stroke={2} />}
            style={{ ...secondaryButtonStyle, opacity: 1, color: ui.success, background: ui.subtle }}
          >
            In tracker
          </Button>
        ) : (
          <Button
            size="xs"
            radius={6}
            loading={adding}
            leftSection={<IconPlus size={14} stroke={2} />}
            style={primaryButtonStyle}
            onClick={onAdd}
          >
            Add to tracker
          </Button>
        )}
      </div>
    </article>
  );
}

function SkeletonCard() {
  return (
    <div className="disc-card" style={{ ...cardStyle, padding: 18 }}>
      <div style={{ display: "flex", gap: 12 }}>
        <Skeleton height={44} width={44} radius={8} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, paddingTop: 2 }}>
          <Skeleton height={12} width="70%" radius={4} />
          <Skeleton height={10} width="50%" radius={4} />
          <Skeleton height={10} width="35%" radius={4} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 6 }}>
        <Skeleton height={20} width={70} radius={6} />
        <Skeleton height={20} width={56} radius={6} />
        <Skeleton height={20} width={80} radius={6} />
      </div>
      <Skeleton height={10} width="40%" radius={4} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <Skeleton height={9} radius={4} />
        <Skeleton height={9} radius={4} />
        <Skeleton height={9} width="60%" radius={4} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* In-progress, empty and error states                                        */
/* -------------------------------------------------------------------------- */

const STATUS_LINES = [
  "Searching programs…",
  "Reading admissions pages…",
  "Checking deadlines…",
  "Looking up GRE policies…",
  "Comparing tuition and funding…",
  "Ranking the best fits…",
];

function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Progress({ pending, now }: { pending: Pending; now: number }) {
  const elapsed = now - pending.startedAt;
  const line = STATUS_LINES[Math.floor(elapsed / 5000) % STATUS_LINES.length];
  const expected = pending.depth === "pro" ? "usually 1–3 min" : "usually 1–2 minutes";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div
        style={{
          ...cardStyle,
          padding: "14px 18px",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <span className="disc-pulse" />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div key={line} className="disc-fade" style={{ fontSize: 14, fontWeight: 600, color: ui.ink }}>
            {line}
          </div>
          <div style={{ fontSize: 12, color: ui.muted }}>
            {pending.depth === "pro" ? "Deep" : "Quick"} research · {expected}
          </div>
        </div>
        <div style={{ fontVariantNumeric: "tabular-nums", fontSize: 14, fontWeight: 600, color: ui.body }}>
          {formatElapsed(elapsed)}
        </div>
      </div>
      <div className="disc-grid">
        {Array.from({ length: Math.min(pending.count, 6) }, (_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        ...cardStyle,
        padding: "48px 24px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 10,
        borderStyle: "dashed",
        boxShadow: "none",
        background: "transparent",
      }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          background: ui.subtle,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: ui.ink,
        }}
      >
        <IconSparkles size={22} stroke={1.5} />
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: ui.ink }}>Find your next shortlist</div>
      <div style={{ fontSize: 13, color: ui.muted, maxWidth: 420, lineHeight: 1.55 }}>
        Set a few filters, describe what matters to you, and the research agent will read program
        pages to pull together matching schools — with deadlines, GRE policy and why each one fits.
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: (() => void) | null }) {
  return (
    <div
      style={{
        ...cardStyle,
        padding: 18,
        display: "flex",
        alignItems: "center",
        gap: 12,
        borderColor: `color-mix(in srgb, ${ui.danger} 40%, ${ui.border})`,
      }}
    >
      <IconAlertTriangle size={20} stroke={1.75} style={{ color: ui.danger, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: ui.ink }}>Research didn&apos;t finish</div>
        <div style={{ fontSize: 13, color: ui.body }}>{message}</div>
      </div>
      {onRetry && (
        <Button
          size="xs"
          radius={6}
          leftSection={<IconRefresh size={14} stroke={1.75} />}
          style={secondaryButtonStyle}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function SourcesList({ sources }: { sources: DiscoverSource[] }) {
  const [open, setOpen] = useState(false);
  if (sources.length === 0) return null;
  return (
    <div style={{ ...cardStyle, padding: 0 }}>
      <UnstyledButton
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "12px 18px",
          fontSize: 13,
          fontWeight: 600,
          color: ui.ink,
        }}
      >
        Sources ({sources.length})
        <IconChevronDown
          size={16}
          stroke={1.75}
          style={{ transition: "transform 150ms ease", transform: open ? "rotate(180deg)" : "none", color: ui.muted }}
        />
      </UnstyledButton>
      <Collapse in={open}>
        <ul className="disc-sources">
          {sources.map((source) => (
            <li key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.favicon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={source.favicon} alt="" width={16} height={16} />
                ) : (
                  <IconWorld size={16} stroke={1.5} style={{ color: ui.muted }} />
                )}
                <span className="disc-source-title">{source.title || hostOf(source.url)}</span>
                <span className="disc-source-host">{hostOf(source.url)}</span>
              </a>
            </li>
          ))}
        </ul>
      </Collapse>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function DiscoverPage() {
  const [hydrated, setHydrated] = useState(false);
  const [filters, setFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [prompt, setPrompt] = useState("");
  const [count, setCount] = useState(8);
  const [depth, setDepth] = useState<DepthOption>("mini");
  const [schools, setSchools] = useState<DiscoverSchool[] | null>(null);
  const [sources, setSources] = useState<DiscoverSource[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [lastRequest, setLastRequest] = useState<DiscoverRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Restore the last session (filters, results, and any in-flight request).
  useEffect(() => {
    const stored = loadStored();
    if (stored.filters) setFilters({ ...DEFAULT_FILTERS, ...stored.filters });
    if (typeof stored.prompt === "string") setPrompt(stored.prompt);
    if (typeof stored.count === "number") setCount(stored.count);
    if (stored.depth) setDepth(stored.depth);
    if (stored.schools) setSchools(stored.schools);
    if (stored.sources) setSources(stored.sources);
    if (stored.pending) setPending(stored.pending);
    if (stored.lastRequest) setLastRequest(stored.lastRequest);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const data: Stored = { filters, prompt, count, depth, schools, sources, pending, lastRequest };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }, [hydrated, filters, prompt, count, depth, schools, sources, pending, lastRequest]);

  // Poll the in-flight request.
  const pendingId = pending?.id;
  const pendingStart = pending?.startedAt;
  useEffect(() => {
    if (!pendingId || pendingStart === undefined) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const fail = (message: string) => {
      setPending(null);
      setError(message);
    };

    const poll = async () => {
      if (Date.now() - pendingStart > GIVE_UP_MS) {
        fail("Research took longer than 6 minutes, so we stopped waiting. Try again or use Quick depth.");
        return;
      }
      try {
        const response = await fetch(`/api/discover/${encodeURIComponent(pendingId)}`);
        const data = (await response.json()) as DiscoverResult;
        if (cancelled) return;
        if (!response.ok && !data.status) throw new Error(data.error || `Request failed (${response.status})`);
        if (data.status === "completed") {
          setSchools(data.schools ?? []);
          setSources(data.sources ?? []);
          setPending(null);
          setError(null);
          return;
        }
        if (data.status === "failed") {
          fail(data.error || "The research request failed.");
          return;
        }
      } catch (err) {
        if (cancelled) return;
        // Transient network blips shouldn't kill a multi-minute job; keep polling.
        console.error("Discover poll failed:", err);
      }
      if (!cancelled) timer = setTimeout(poll, POLL_MS);
    };

    timer = setTimeout(poll, 0);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [pendingId, pendingStart]);

  const start = useCallback(async (request: DiscoverRequest) => {
    setSubmitting(true);
    setError(null);
    setLastRequest(request);
    try {
      const response = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const data = (await response.json().catch(() => ({}))) as { request_id?: string; error?: string };
      if (!response.ok || !data.request_id) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      const startedAt = Date.now();
      setNow(startedAt);
      setPending({ id: data.request_id, startedAt, depth: request.depth, count: request.count });
    } catch (err) {
      setError(errorMessage(err, "Could not start research."));
    } finally {
      setSubmitting(false);
    }
  }, []);

  const busy = submitting || pending !== null;

  const submit = () => {
    if (busy) return;
    void start({ prompt: prompt.trim().slice(0, 1000), filters, count, depth });
  };

  const addToTracker = async (school: DiscoverSchool, index: number) => {
    const key = `${index}:${school.name}`;
    setAdding(key);
    try {
      const applyOption = mapApplyOption(school.degree_type);
      const response = await fetch("/api/add-school", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: school.name,
          location: school.location || "—",
          status: "APPLYING",
          gre: mapGre(school.gre || ""),
          duration: school.duration || "",
          non_thesis_option: applyOption === "NON_THESIS" || applyOption === "BOTH",
          professional_masters: applyOption === "PROFESSIONAL" || applyOption === "BOTH",
          apply_option: applyOption,
          recommendation_count: 3,
          logo: school.logo || undefined,
        }),
      });
      const created = (await response.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!response.ok || !created.id) throw new Error(created.error || `Request failed (${response.status})`);

      const extra: Record<string, string> = {};
      if (ISO_DATE.test(school.deadline)) extra.deadline = `${school.deadline}T00:00:00.000Z`;
      if (school.program_url) extra.program_url = school.program_url;
      if (Object.keys(extra).length > 0) {
        const patchResponse = await fetch(`/api/schools/${created.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(extra),
        });
        if (!patchResponse.ok) {
          notifyError("Added, but…", "The deadline / program link couldn't be saved — set them on the school page.");
        }
      }

      setSchools((prev) =>
        prev ? prev.map((s, i) => (i === index ? { ...s, in_tracker: true } : s)) : prev
      );
      notifySuccess("Added to tracker", `${school.name} is now on your list.`);
    } catch (err) {
      notifyError("Couldn't add school", errorMessage(err, "Failed to add school"));
    } finally {
      setAdding(null);
    }
  };

  const showResults = !pending && schools !== null;
  const trackedCount = schools?.filter((s) => s.in_tracker).length ?? 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ ...pageTitleStyle, margin: 0 }}>Discover</h1>
        <div style={{ fontSize: 14, color: ui.muted, marginTop: 4 }}>
          Research master&apos;s programs that match what you&apos;re looking for.
        </div>
      </div>

      <div className="disc-layout">
        <FilterPanel
          filters={filters}
          setFilters={setFilters}
          count={count}
          setCount={setCount}
          depth={depth}
          setDepth={setDepth}
        />

        <section style={{ display: "flex", flexDirection: "column", gap: 20, minWidth: 0 }}>
          <div style={{ ...cardStyle, padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
            <Textarea
              autosize
              minRows={3}
              maxRows={8}
              radius={6}
              maxLength={1000}
              placeholder="Describe what you're looking for…"
              value={prompt}
              onChange={(event) => setPrompt(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  submit();
                }
              }}
              styles={inputStyles}
            />
            <div className="disc-suggestions">
              {PROMPT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="disc-chip disc-suggestion"
                  onClick={() => setPrompt(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <span style={{ fontSize: 12, color: ui.muted }}>
                <kbd className="disc-kbd">⌘</kbd> <kbd className="disc-kbd">Enter</kbd> to search
              </span>
              <Button
                radius={6}
                loading={submitting}
                disabled={pending !== null}
                leftSection={<IconSparkles size={16} stroke={1.75} />}
                style={primaryButtonStyle}
                onClick={submit}
              >
                {pending ? "Researching…" : "Find schools"}
              </Button>
            </div>
          </div>

          {error && (
            <ErrorState message={error} onRetry={lastRequest ? () => void start(lastRequest) : null} />
          )}

          {pending && <Progress pending={pending} now={now} />}

          {!pending && schools === null && !error && <EmptyState />}

          {showResults && (
            <>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 600, color: ui.ink }}>
                  {schools.length} {schools.length === 1 ? "program" : "programs"} found
                </div>
                {trackedCount > 0 && (
                  <div style={{ fontSize: 12, color: ui.muted }}>{trackedCount} already in your tracker</div>
                )}
              </div>
              {schools.length === 0 ? (
                <div style={{ ...cardStyle, padding: 24, fontSize: 13, color: ui.muted, textAlign: "center" }}>
                  Nothing matched. Try loosening a filter or rewording the prompt.
                </div>
              ) : (
                <div className="disc-grid">
                  {schools.map((school, index) => (
                    <ResultCard
                      key={`${index}:${school.name}`}
                      school={school}
                      adding={adding === `${index}:${school.name}`}
                      onAdd={() => void addToTracker(school, index)}
                    />
                  ))}
                </div>
              )}
              <SourcesList sources={sources} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
