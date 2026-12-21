/**
 * School discovery (Tavily Research) — shared, client-safe types and filter
 * options. The server route turns a DiscoverRequest into a research prompt.
 */

export type DegreeType = "NON_THESIS" | "PROFESSIONAL" | "THESIS";
export type LengthOption = "LE_1" | "1_TO_1_5" | "1_5_TO_2" | "GE_2";
export type DeadlineOption = "BEFORE_JAN" | "JAN_FEB" | "MAR_LATER" | "ROLLING";
export type RegionOption =
  | "NORTHEAST"
  | "MID_ATLANTIC"
  | "MIDWEST"
  | "SOUTH"
  | "TEXAS"
  | "WEST_COAST"
  | "MOUNTAIN";
export type GreOption = "ANY" | "NOT_REQUIRED";
export type RankOption = "ANY" | "TOP_20" | "TOP_50" | "TOP_100";
export type DepthOption = "mini" | "pro";

export interface DiscoverFilters {
  /** Field of study, e.g. "Computer Science". */
  field: string;
  degreeTypes: DegreeType[];
  lengths: LengthOption[];
  deadlines: DeadlineOption[];
  regions: RegionOption[];
  gre: GreOption;
  rank: RankOption;
  /** Prefer programs with TA/RA or scholarship funding for master's students. */
  funding: boolean;
  /** Programs that allow/offer internships or co-op. */
  internship: boolean;
  /** Leave out schools already in the tracker. */
  excludeTracked: boolean;
}

export interface DiscoverRequest {
  /** Free-text prompt; may be empty when filters say enough. Max 1000 chars. */
  prompt: string;
  filters: DiscoverFilters;
  /** How many schools to return (3–15). */
  count: number;
  /** Tavily research model: mini = faster/cheaper, pro = deeper. */
  depth: DepthOption;
}

/** One school as returned by GET /api/discover/[id] (after server enrichment). */
export interface DiscoverSchool {
  name: string;
  program_name: string;
  location: string;
  /** Root web domain, e.g. "umich.edu" (used for the logo). */
  domain: string;
  program_url: string;
  degree_type: string;
  duration: string;
  /** ISO YYYY-MM-DD for the next Fall intake deadline, or "" when unknown/rolling. */
  deadline: string;
  /** Free text when the deadline is rolling / multiple rounds, else "". */
  deadline_note: string;
  gre: string;
  tuition: string;
  funding: string;
  ranking_note: string;
  /** One or two sentences: why it matches the request. */
  why_fit: string;
  /** Added by the server. */
  logo: string;
  /** Added by the server: already in the tracker (name match). */
  in_tracker: boolean;
}

export interface DiscoverSource {
  title: string;
  url: string;
  favicon?: string;
}

export type DiscoverStatus = "pending" | "in_progress" | "completed" | "failed";

/** GET /api/discover/[id] response. */
export interface DiscoverResult {
  status: DiscoverStatus;
  schools?: DiscoverSchool[];
  sources?: DiscoverSource[];
  error?: string;
}

/* Option lists for the UI (value + label + prompt phrasing) ---------------- */

export const DEGREE_TYPE_OPTIONS: { value: DegreeType; label: string; prompt: string }[] = [
  { value: "NON_THESIS", label: "Non-thesis", prompt: "a non-thesis / coursework-only option" },
  { value: "PROFESSIONAL", label: "Professional", prompt: "a professional master's (e.g. MEng, MCS, MPS)" },
  { value: "THESIS", label: "Thesis", prompt: "a research thesis option" },
];

export const LENGTH_OPTIONS: { value: LengthOption; label: string; prompt: string }[] = [
  { value: "LE_1", label: "≤ 1 year", prompt: "1 year or less" },
  { value: "1_TO_1_5", label: "1 – 1.5 yrs", prompt: "about 1 to 1.5 years" },
  { value: "1_5_TO_2", label: "1.5 – 2 yrs", prompt: "about 1.5 to 2 years" },
  { value: "GE_2", label: "2+ years", prompt: "2 years or more" },
];

export const DEADLINE_OPTIONS: { value: DeadlineOption; label: string; prompt: string }[] = [
  { value: "BEFORE_JAN", label: "Nov – Dec", prompt: "a deadline in November or December" },
  { value: "JAN_FEB", label: "Jan – Feb", prompt: "a deadline in January or February" },
  { value: "MAR_LATER", label: "Mar or later", prompt: "a deadline in March or later" },
  { value: "ROLLING", label: "Rolling", prompt: "rolling admissions" },
];

export const REGION_OPTIONS: { value: RegionOption; label: string; prompt: string }[] = [
  { value: "NORTHEAST", label: "Northeast", prompt: "New England / New York" },
  { value: "MID_ATLANTIC", label: "Mid-Atlantic", prompt: "PA, NJ, MD, DC, VA" },
  { value: "MIDWEST", label: "Midwest", prompt: "the Midwest" },
  { value: "SOUTH", label: "South", prompt: "the Southeast" },
  { value: "TEXAS", label: "Texas", prompt: "Texas" },
  { value: "WEST_COAST", label: "West Coast", prompt: "California, Oregon or Washington" },
  { value: "MOUNTAIN", label: "Mountain", prompt: "Colorado, Utah, Arizona" },
];

export const GRE_OPTIONS: { value: GreOption; label: string }[] = [
  { value: "ANY", label: "Any" },
  { value: "NOT_REQUIRED", label: "Not required" },
];

export const RANK_OPTIONS: { value: RankOption; label: string; prompt: string }[] = [
  { value: "ANY", label: "Any", prompt: "" },
  { value: "TOP_20", label: "Top 20", prompt: "ranked roughly top 20 in the US for this field" },
  { value: "TOP_50", label: "Top 50", prompt: "ranked roughly top 50 in the US for this field" },
  { value: "TOP_100", label: "Top 100", prompt: "ranked roughly top 100 in the US for this field" },
];

export const DEFAULT_FILTERS: DiscoverFilters = {
  field: "Computer Science",
  degreeTypes: ["NON_THESIS", "PROFESSIONAL"],
  lengths: [],
  deadlines: [],
  regions: [],
  gre: "ANY",
  rank: "ANY",
  funding: false,
  internship: false,
  excludeTracked: true,
};

/** Prompt suggestions for the free-text box. */
export const PROMPT_SUGGESTIONS = [
  "Strong systems / distributed computing coursework",
  "Good industry placement in big tech, near a tech hub",
  "Affordable public universities with solid CS",
  "ML / AI focused coursework, no thesis",
];
