import { prisma } from "@/prisma/client";

export const TAVILY_BASE = "https://api.tavily.com";

export function tavilyKey(): string | null {
  return process.env.TAVILY_API_KEY?.trim() || null;
}

const str = (description: string) => ({ type: "string", description });
const SHORT = " Keep it under 8 words. If unknown, return an empty string — never explain what was not found.";

/** JSON schema Tavily fills in; mirrors DiscoverSchool minus server-added fields. */
export const OUTPUT_SCHEMA = {
  properties: {
    schools: {
      type: "array",
      description: "Matching master's programs, best match first.",
      items: {
        type: "object",
        properties: {
          name: str("University name, e.g. 'University of Michigan - Ann Arbor'"),
          program_name: str("Exact master's program name, e.g. 'MS in Computer Science (coursework option)'"),
          location: str("City, State"),
          domain: str("University root web domain only, e.g. 'umich.edu'"),
          program_url: str("Official program page URL"),
          degree_type: str("One of: Non-thesis, Professional, Thesis, Both (thesis and non-thesis)" + SHORT),
          duration: str("Typical full-time length, e.g. '1.5 - 2 years'" + SHORT),
          deadline: str("Next Fall-intake final deadline as YYYY-MM-DD, or empty string if unknown or rolling"),
          deadline_note: str("Short note if rolling / multiple rounds / priority deadline, else empty string" + SHORT),
          gre: str("One of: Required, Optional, Not required" + SHORT),
          tuition: str("Approximate total or annual tuition with currency, else empty string" + SHORT),
          funding: str("Short note on TA/RA/scholarship availability for master's students, else empty string" + SHORT),
          ranking_note: str("Short ranking context, e.g. 'US News CS #12', else empty string" + SHORT),
          why_fit: str("One or two sentences on why this program matches the request"),
        },
        required: [
          "name", "program_name", "location", "domain", "program_url", "degree_type",
          "duration", "deadline", "deadline_note", "gre", "why_fit",
        ],
      },
    },
  },
  required: ["schools"],
};

let cachedLogoToken: string | null | undefined;

/** logo.dev publishable token: env first, else the one already embedded in stored logos. */
export async function logoToken(): Promise<string | null> {
  const env = process.env.LOGO_DEV_PUBLISHABLE_KEY?.trim();
  if (env) return env;
  if (cachedLogoToken !== undefined) return cachedLogoToken;
  const row = await prisma.schools.findFirst({
    where: { logo: { contains: "token=pk_" } },
    select: { logo: true },
  });
  cachedLogoToken = row?.logo.match(/token=(pk_[A-Za-z0-9_-]+)/)?.[1] ?? null;
  return cachedLogoToken;
}

/** Normalises a school name for "already in tracker" matching. */
export function normName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\b(the|university|of|at)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/** Model filler like "The research did not find…" means "unknown". */
export function shortField(value: string, max = 80): string {
  if (!value) return "";
  if (/did not (find|confirm|locate)|not (found|available|specified|stated)|no (data|information)|^unknown$|^n\/a$/i.test(value)) {
    return "";
  }
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}

/** Collapses free-text degree types onto the labels the UI expects. */
export function degreeLabel(value: string): string {
  if (!shortField(value, 1000)) return "";
  const v = value.toLowerCase();
  if (/both|thesis and non|thesis or non/.test(v)) return "Both";
  if (/profession|meng|m\.eng|mcs|mps/.test(v)) return "Professional";
  if (/non[- ]?thesis|coursework/.test(v)) return "Non-thesis";
  if (/thesis/.test(v)) return "Thesis";
  return shortField(value, 24);
}
