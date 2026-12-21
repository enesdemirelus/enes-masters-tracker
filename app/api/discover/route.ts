import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import {
  DEADLINE_OPTIONS,
  DEGREE_TYPE_OPTIONS,
  LENGTH_OPTIONS,
  RANK_OPTIONS,
  REGION_OPTIONS,
  type DiscoverRequest,
} from "@/lib/discover";
import { OUTPUT_SCHEMA, TAVILY_BASE, tavilyKey } from "./tavily";

/** Keeps only values that exist in the option list (drops anything unexpected). */
function pick<T extends string>(values: unknown, options: { value: T; prompt: string }[]) {
  if (!Array.isArray(values)) return [];
  return options.filter((o) => values.includes(o.value));
}

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** POST /api/discover — starts a Tavily research task, returns its request_id. */
export async function POST(request: Request) {
  const key = tavilyKey();
  if (!key) {
    return NextResponse.json({ error: "TAVILY_API_KEY is not set" }, { status: 500 });
  }

  let body: Partial<DiscoverRequest>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const f = (body.filters ?? {}) as Partial<DiscoverRequest["filters"]>;
  const field = clean(f.field, 80) || "Computer Science";
  const prompt = clean(body.prompt, 1000);
  const count = Math.min(15, Math.max(3, Math.round(Number(body.count) || 8)));
  const depth = body.depth === "pro" ? "pro" : "mini";

  const degrees = pick(f.degreeTypes, DEGREE_TYPE_OPTIONS);
  const lengths = pick(f.lengths, LENGTH_OPTIONS);
  const deadlines = pick(f.deadlines, DEADLINE_OPTIONS);
  const regions = pick(f.regions, REGION_OPTIONS);
  const rank = RANK_OPTIONS.find((o) => o.value === f.rank && o.prompt);

  const criteria: string[] = [];
  if (degrees.length) criteria.push(`Offers ${degrees.map((d) => d.prompt).join(" or ")}.`);
  if (lengths.length) criteria.push(`Program length ${lengths.map((l) => l.prompt).join(" or ")}.`);
  if (deadlines.length)
    criteria.push(`Fall 2027 intake with ${deadlines.map((d) => d.prompt).join(" or ")}.`);
  if (regions.length) criteria.push(`Located in ${regions.map((r) => r.prompt).join(" or ")}.`);
  if (f.gre === "NOT_REQUIRED") criteria.push("GRE not required (optional or waived is fine).");
  if (rank) criteria.push(`University ${rank.prompt}.`);
  if (f.funding) criteria.push("Offers TA/RA positions or scholarships to master's students.");
  if (f.internship) criteria.push("Allows or supports internships / co-op during the program.");

  let exclude: string[] = [];
  if (f.excludeTracked !== false) {
    const rows = await prisma.schools.findMany({
      where: { removed: false },
      select: { name: true },
    });
    exclude = rows.map((r) => r.name);
  }

  const input = [
    `Find up to ${count} US master's programs in ${field} for an applicant targeting the Fall 2027 intake.`,
    criteria.length ? `Requirements:\n- ${criteria.join("\n- ")}` : "",
    prompt ? `Applicant's own request: ${prompt}` : "",
    exclude.length ? `Do NOT include these universities: ${exclude.join("; ")}.` : "",
    `Use official university/program pages for deadlines, GRE policy and length. Return up to ${count} distinct programs, best match first. Only include programs whose official page you actually found; fewer verified results beat padding the list.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const res = await fetch(`${TAVILY_BASE}/research`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ input, model: depth, output_schema: OUTPUT_SCHEMA }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.request_id) {
      const msg = data?.detail?.error ?? `Tavily error ${res.status}`;
      return NextResponse.json({ error: msg }, { status: res.status >= 400 ? res.status : 502 });
    }
    return NextResponse.json({ request_id: data.request_id });
  } catch (error) {
    console.error("Tavily research create failed:", error);
    return NextResponse.json({ error: "Could not reach Tavily" }, { status: 502 });
  }
}
