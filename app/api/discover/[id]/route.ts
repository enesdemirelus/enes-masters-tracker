import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import type { DiscoverResult, DiscoverSchool, DiscoverSource } from "@/lib/discover";
import { degreeLabel, logoToken, normName, shortField, TAVILY_BASE, tavilyKey } from "../tavily";

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Accepts "umich.edu" or a URL; returns a bare lowercase host or "". */
function cleanDomain(v: unknown): string {
  const raw = s(v).toLowerCase();
  if (!raw) return "";
  try {
    const host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname;
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

function safeUrl(v: unknown): string {
  try {
    const u = new URL(s(v));
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

/** GET /api/discover/[id] — polls the Tavily task; on completion returns enriched schools. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) {
    return NextResponse.json({ status: "failed", error: "Bad request id" }, { status: 400 });
  }
  const key = tavilyKey();
  if (!key) {
    return NextResponse.json({ status: "failed", error: "TAVILY_API_KEY is not set" }, { status: 500 });
  }

  let data: Record<string, unknown>;
  try {
    const res = await fetch(`${TAVILY_BASE}/research/${id}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    data = await res.json().catch(() => ({}));
    if (res.status >= 400) {
      const detail = data?.detail as { error?: string } | undefined;
      return NextResponse.json<DiscoverResult>(
        { status: "failed", error: detail?.error ?? `Tavily error ${res.status}` },
        { status: res.status === 404 ? 404 : 502 }
      );
    }
  } catch (error) {
    console.error("Tavily research poll failed:", error);
    return NextResponse.json<DiscoverResult>({ status: "failed", error: "Could not reach Tavily" }, { status: 502 });
  }

  const status = data.status as DiscoverResult["status"];
  if (status === "pending" || status === "in_progress") {
    return NextResponse.json<DiscoverResult>({ status });
  }
  if (status !== "completed") {
    return NextResponse.json<DiscoverResult>({ status: "failed", error: "Research failed — try again" });
  }

  let content = data.content as unknown;
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      content = {};
    }
  }
  const rawSchools = Array.isArray((content as { schools?: unknown })?.schools)
    ? ((content as { schools: unknown[] }).schools as Record<string, unknown>[])
    : [];

  const [token, tracked] = await Promise.all([
    logoToken(),
    prisma.schools.findMany({ where: { removed: false }, select: { name: true } }),
  ]);
  const trackedNames = new Set(tracked.map((t) => normName(t.name)));

  const schools: DiscoverSchool[] = rawSchools
    .filter((r) => s(r.name))
    .map((r) => {
      const domain = cleanDomain(r.domain) || cleanDomain(r.program_url);
      const deadline = /^\d{4}-\d{2}-\d{2}$/.test(s(r.deadline)) ? s(r.deadline) : "";
      return {
        name: s(r.name),
        program_name: s(r.program_name),
        location: s(r.location),
        domain,
        program_url: safeUrl(r.program_url),
        degree_type: degreeLabel(s(r.degree_type)),
        duration: shortField(s(r.duration), 30),
        deadline,
        deadline_note: shortField(s(r.deadline_note), 90),
        gre: shortField(s(r.gre), 24),
        tuition: shortField(s(r.tuition), 60),
        funding: shortField(s(r.funding), 100),
        ranking_note: shortField(s(r.ranking_note), 60),
        why_fit: s(r.why_fit),
        logo:
          domain && token
            ? `https://img.logo.dev/${domain}?token=${token}&size=80&retina=true&format=png`
            : "",
        in_tracker: trackedNames.has(normName(s(r.name))),
      };
    });

  const sources: DiscoverSource[] = (Array.isArray(data.sources) ? data.sources : [])
    .map((src: Record<string, unknown>) => ({
      title: s(src.title) || s(src.url),
      url: safeUrl(src.url),
      favicon: safeUrl(src.favicon) || undefined,
    }))
    .filter((src: DiscoverSource) => src.url);

  return NextResponse.json<DiscoverResult>({ status: "completed", schools, sources });
}
