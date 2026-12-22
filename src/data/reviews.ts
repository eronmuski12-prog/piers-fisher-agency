import type {
  ActivityTickerItem,
  Review,
  ReviewDisplayPref,
  ReviewSummary,
  ReviewType,
} from "../types";

export const REVIEW_TEXT_MIN = 50;
export const REVIEW_TEXT_MAX = 1500;
export const REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const REVIEW_SUMMARY_MIN_COUNT = 5;

// Legacy sample placeholder reviews are intentionally excluded from public display and stats.
// Real reviews live in Firestore /reviews and appear on /reviews only once approved.
export const sampleReviews: readonly Review[] = [];

// Live activity ticker feed (non-review US placement & role updates only).
export const liveActivityItems: readonly ActivityTickerItem[] = [
  { label: "New Placement", detail: "CFO placed at Industrial Holdings · New York, NY", timeAgo: "2h ago", ageMinutes: 120 },
  { label: "Role Posted", detail: "VP of Platform Engineering · San Francisco, CA ($310K–$375K)", timeAgo: "5h ago", ageMinutes: 300 },
  { label: "Shortlist Delivered", detail: "5 finalists submitted for General Counsel · Boston, MA", timeAgo: "7h ago", ageMinutes: 420 },
  { label: "New Placement", detail: "Operating Partner appointed · Chicago, IL", timeAgo: "Yesterday", ageMinutes: 1440 },
  { label: "Role Posted", detail: "Chief People Officer · Denver, CO ($275K–$330K)", timeAgo: "2d ago", ageMinutes: 2880 },
  { label: "Offer Accepted", detail: "Director of Clinical Operations · Boston, MA", timeAgo: "3d ago", ageMinutes: 4320 },
  { label: "Interim Deployed", detail: "Fractional Corporate Controller · San Francisco, CA", timeAgo: "4d ago", ageMinutes: 5760 },
];

export const ACTIVITY_PRIORITY_MINUTES: readonly number[] = [120, 300, 420]; // 2h, 5h, 7h

const ACTIVITY_VARIED_MINUTES: readonly number[] = [
  25, 38, 50, 60, 90, 180, 240, 360, 480, 540, 600, 660, 720, 840, 960, 1080,
  1260, 1440, 2880, 4320, 5760, 7200, 8640, 10080,
];

interface ActivityRoleSpec {
  readonly title: string;
  readonly band: string;
}

const ACTIVITY_ROLES: readonly ActivityRoleSpec[] = [
  { title: "Chief Financial Officer", band: "$380K–$460K" },
  { title: "VP of Platform Engineering", band: "$310K–$375K" },
  { title: "General Counsel", band: "$340K–$420K" },
  { title: "Chief Operating Officer", band: "$360K–$445K" },
  { title: "Chief People Officer", band: "$275K–$330K" },
  { title: "Operating Partner", band: "$400K–$520K" },
  { title: "Director of Clinical Operations", band: "$225K–$270K" },
  { title: "Fractional Corporate Controller", band: "$210K–$255K" },
  { title: "Chief Revenue Officer", band: "$350K–$430K" },
  { title: "VP of Corporate Development", band: "$295K–$360K" },
  { title: "Chief Technology Officer", band: "$390K–$480K" },
  { title: "Head of Regulatory Affairs", band: "$265K–$320K" },
  { title: "SVP of Supply Chain", band: "$285K–$345K" },
  { title: "Chief Risk Officer", band: "$330K–$410K" },
  { title: "Managing Director, Private Credit", band: "$425K–$540K" },
  { title: "VP of FP&A", band: "$245K–$295K" },
  { title: "Chief Marketing Officer", band: "$315K–$385K" },
  { title: "Chief Information Security Officer", band: "$325K–$400K" },
  { title: "VP of Product Management", band: "$275K–$340K" },
  { title: "Head of Investor Relations", band: "$255K–$310K" },
  { title: "VP of Clinical Quality", band: "$260K–$315K" },
  { title: "Deputy General Counsel", band: "$270K–$325K" },
  { title: "Chief Accounting Officer", band: "$290K–$355K" },
  { title: "VP of Data & AI Architecture", band: "$305K–$370K" },
  { title: "SVP of Commercial Operations", band: "$295K–$365K" },
  { title: "Head of Total Rewards", band: "$235K–$285K" },
  { title: "Interim Chief Financial Officer", band: "$340K–$420K" },
  { title: "VP of Mergers & Acquisitions", band: "$310K–$380K" },
  { title: "Chief Compliance Officer", band: "$300K–$370K" },
  { title: "Director of Quality Systems", band: "$195K–$240K" },
  { title: "VP of Enterprise Sales", band: "$280K–$350K" },
  { title: "Principal, Growth Equity", band: "$320K–$410K" },
  { title: "Head of Treasury & Tax", band: "$260K–$315K" },
  { title: "VP of Manufacturing Operations", band: "$250K–$305K" },
  { title: "Chief Strategy Officer", band: "$345K–$425K" },
  { title: "SVP of Medical Affairs", band: "$360K–$440K" },
  { title: "VP of Engineering, Infrastructure", band: "$290K–$350K" },
  { title: "Head of Procurement", band: "$220K–$270K" },
  { title: "Director of Document Control", band: "$165K–$205K" },
  { title: "VP of Biometrics", band: "$285K–$345K" },
  { title: "Partner, Healthcare Buyouts", band: "$450K–$560K" },
  { title: "Chief Legal Officer", band: "$355K–$435K" },
];

const ACTIVITY_COMPANIES: readonly string[] = [
  "Industrial Holdings",
  "Harborview Capital",
  "Meridian Logistics",
  "Keystone Health Partners",
  "Northstar Cloud",
  "Summit Infrastructure",
  "Crestline Therapeutics",
  "Blue Ridge Energy",
  "Alderbrook Financial",
  "Clearwater Diagnostics",
  "Ironwood Manufacturing",
  "Redwood Growth Partners",
  "Beacon Life Sciences",
  "Granite Peak Holdings",
  "Vanguard Industrial Group",
  "Sterling Retail Corp",
  "Commonwealth Bancorp",
  "Oakridge Medical Systems",
  "Pacific Coast Logistics",
  "Heartland Food Group",
  "Bayside Cyber Defense",
  "Atlas Grid Technologies",
  "Cedar Point Capital",
  "Liberty Aerospace",
  "Silverline Software",
  "Piedmont Healthcare",
  "Veridian Materials",
  "Crossroads Equity",
  "Seaboard Maritime",
  "Lakefront Robotics",
  "Monarch Consumer Brands",
  "Bridgewater Energy Partners",
  "Broadstreet Insurance",
  "Cascade Precision",
  "Highline Architecture",
  "Evergreen Biopharma",
];

const ACTIVITY_US_CITIES: readonly string[] = [
  "New York, NY",
  "Chicago, IL",
  "Boston, MA",
  "San Francisco, CA",
  "Denver, CO",
  "Austin, TX",
  "Seattle, WA",
  "Atlanta, GA",
  "Dallas, TX",
  "Miami, FL",
  "Charlotte, NC",
  "Philadelphia, PA",
  "Minneapolis, MN",
  "Washington, DC",
  "Los Angeles, CA",
  "Houston, TX",
  "Nashville, TN",
  "Raleigh, NC",
  "San Diego, CA",
  "Phoenix, AZ",
];

const ACTIVITY_KINDS: readonly string[] = [
  "New Placement",
  "Role Posted",
  "Shortlist Delivered",
  "Offer Accepted",
  "Interim Deployed",
  "Search Launched",
  "Final Panel",
];

/**
 * Formats an elapsed duration in minutes into a concise executive ticker label.
 * Guarantees clean exact output for 2h ago (120), 5h ago (300), and 7h ago (420).
 */
export function formatActivityTimeframe(ageMinutes: number): string {
  const mins = Math.max(0, Math.round(ageMinutes));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins === 90) return "1h 30m ago";
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 2880) return "Yesterday";
  if (mins < 10080) return `${Math.floor(mins / 1440)}d ago`;
  if (mins < 40320) return `${Math.floor(mins / 10080)}w ago`;
  return `${Math.floor(mins / 43200)}mo ago`;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface ActivityGenerator {
  next(): ActivityTickerItem;
  setRealItems(items: readonly ActivityTickerItem[]): void;
}

/**
 * Infinite US-only executive activity generator with zero immediate repetition.
 * Every timeframe cycle guarantees 2h ago, 5h ago, and 7h ago mixed with varied other intervals.
 */
export function createActivityGenerator(options?: {
  seed?: number;
  realItems?: readonly ActivityTickerItem[];
}): ActivityGenerator {
  const seed = options?.seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff));
  const rng = mulberry32(seed);

  let realItems: readonly ActivityTickerItem[] = [...(options?.realItems ?? [])];
  let priorityQueue: ActivityTickerItem[] = [];
  let generatedCount = 0;

  let timeDeck: number[] = [];
  let lastTimeLabel = "";
  let lastLabel = "";
  const recentDetails: string[] = [];
  const recentRoles: string[] = [];

  const pushRecent = (arr: string[], value: string, max: number): void => {
    arr.push(value);
    if (arr.length > max) arr.shift();
  };

  const refillTimeDeck = (): void => {
    const others = shuffleWithRng(ACTIVITY_VARIED_MINUTES, rng).slice(0, 6);
    const deck = shuffleWithRng([...ACTIVITY_PRIORITY_MINUTES, ...others], rng);
    if (deck.length > 1 && formatActivityTimeframe(deck[0]) === lastTimeLabel) {
      const swapIdx = deck.findIndex((m) => formatActivityTimeframe(m) !== lastTimeLabel);
      if (swapIdx > 0) {
        [deck[0], deck[swapIdx]] = [deck[swapIdx], deck[0]];
      }
    }
    timeDeck = deck;
  };

  const nextAgeMinutes = (): number => {
    if (timeDeck.length === 0) refillTimeDeck();
    const mins = timeDeck.shift() ?? 120;
    lastTimeLabel = formatActivityTimeframe(mins);
    return mins;
  };

  const pickNextKind = (): string => {
    const candidates = ACTIVITY_KINDS.filter((k) => k !== lastLabel);
    const chosen = candidates[Math.floor(rng() * candidates.length)] ?? ACTIVITY_KINDS[0];
    lastLabel = chosen;
    return chosen;
  };

  const pickNextRole = (): ActivityRoleSpec => {
    const candidates = ACTIVITY_ROLES.filter((r) => !recentRoles.includes(r.title));
    const pool = candidates.length > 0 ? candidates : ACTIVITY_ROLES;
    const chosen = pool[Math.floor(rng() * pool.length)] ?? ACTIVITY_ROLES[0];
    pushRecent(recentRoles, chosen.title, 16);
    return chosen;
  };

  const pickFrom = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(rng() * arr.length)] ?? arr[0];

  const buildDetail = (kind: string, role: ActivityRoleSpec): string => {
    const company = pickFrom(ACTIVITY_COMPANIES);
    const city = pickFrom(ACTIVITY_US_CITIES);
    switch (kind) {
      case "New Placement":
        return rng() > 0.35
          ? `${role.title} placed at ${company} · ${city}`
          : `${role.title} appointed · ${city}`;
      case "Role Posted":
        return `${role.title} · ${city} (${role.band})`;
      case "Shortlist Delivered": {
        const count = 3 + Math.floor(rng() * 4);
        return `${count} finalists submitted for ${role.title} · ${city}`;
      }
      case "Offer Accepted":
        return `${role.title} · ${city}`;
      case "Interim Deployed": {
        const prefix = /^(Interim|Fractional)\b/.test(role.title) ? "" : "Fractional ";
        return `${prefix}${role.title} · ${city}`;
      }
      case "Search Launched":
        return `Retained ${role.title} mandate · ${city}`;
      case "Final Panel":
        return `Board interviews scheduled for ${role.title} · ${city}`;
      default:
        return `${role.title} · ${city}`;
    }
  };

  const setRealItems = (items: readonly ActivityTickerItem[]): void => {
    const prevDetails = new Set(realItems.map((i) => i.detail));
    realItems = [...items];
    const fresh = items.filter((i) => !prevDetails.has(i.detail));
    if (fresh.length > 0) {
      priorityQueue.unshift(...fresh);
    }
  };

  const next = (): ActivityTickerItem => {
    generatedCount += 1;

    // Newly arrived real Firestore placements surface first
    if (priorityQueue.length > 0) {
      const real = priorityQueue.shift()!;
      pushRecent(recentDetails, real.detail, 60);
      lastLabel = real.label.replace(/:$/, "");
      return real;
    }

    // Periodically highlight an existing real Firestore placement among the infinite stream
    if (realItems.length > 0 && generatedCount % 6 === 0) {
      const pick = realItems[Math.floor(generatedCount / 6 - 1) % realItems.length];
      if (pick) {
        lastLabel = pick.label.replace(/:$/, "");
        return pick;
      }
    }

    const label = pickNextKind();
    let detail = "";
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const role = pickNextRole();
      const candidate = buildDetail(label, role);
      if (!recentDetails.includes(candidate)) {
        detail = candidate;
        break;
      }
    }
    if (!detail) {
      detail = buildDetail(label, pickFrom(ACTIVITY_ROLES));
    }
    pushRecent(recentDetails, detail, 60);

    const ageMinutes = nextAgeMinutes();
    return {
      label,
      detail,
      timeAgo: formatActivityTimeframe(ageMinutes),
      ageMinutes,
      isDynamic: true,
    };
  };

  return { next, setRealItems };
}

export function filterPublicReviews(list: readonly Review[]): Review[] {
  return list.filter((r) => r.status === "approved" && r.sample !== true);
}

export function getReviewSummary(list: readonly Review[]): ReviewSummary {
  const approved = filterPublicReviews(list);
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (approved.length === 0) {
    return { average: 0, total: 0, distribution };
  }
  let sum = 0;
  for (const r of approved) {
    const rating = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    sum += rating;
    distribution[rating] += 1;
  }
  return {
    average: Number((sum / approved.length).toFixed(1)),
    total: approved.length,
    distribution,
  };
}

export function formatReviewerDisplayName(
  fullName: string,
  pref: ReviewDisplayPref,
): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (pref === "full") return parts.join(" ");
  if (pref === "first_initial") {
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
  }
  // initials only
  if (parts.length === 1) return `${parts[0][0].toUpperCase()}.`;
  return `${parts[0][0].toUpperCase()}.${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function getReviewInitials(name: string): string {
  const clean = name.replace(/\./g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_PALETTES: readonly string[] = [
  "#1E3A5F",
  "#2C5282",
  "#3B4D61",
  "#5B4636",
  "#6B4E3D",
  "#4A5568",
  "#7C5A2B",
  "#2D4739",
];

export function getInitialsAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export type ReviewSort = "newest" | "highest" | "lowest";

export interface ReviewFilterState {
  search: string;
  type: "all" | ReviewType;
  rating: "all" | "5" | "4" | "3" | "2" | "1";
  sort: ReviewSort;
}

export function filterAndSortReviews(
  list: readonly Review[],
  state: ReviewFilterState,
): Review[] {
  const q = state.search.trim().toLowerCase();
  const filtered = list.filter((r) => {
    if (state.type !== "all" && r.type !== state.type) return false;
    if (state.rating !== "all" && String(r.rating) !== state.rating) return false;
    if (q) {
      const hay = `${r.displayName} ${r.name} ${r.jobTitle ?? ""} ${r.role ?? ""} ${r.company ?? ""} ${r.title ?? ""} ${r.text}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (state.sort === "highest") {
      return b.rating - a.rating || b.createdAt - a.createdAt;
    }
    if (state.sort === "lowest") {
      return a.rating - b.rating || b.createdAt - a.createdAt;
    }
    return b.createdAt - a.createdAt;
  });
}

export interface ReviewValidationResult {
  readonly valid: boolean;
  readonly errors: Record<string, string>;
}

export function validateReviewSubmission(input: {
  name: string;
  type: string;
  rating: number;
  title?: string;
  text: string;
  email?: string;
  consent: boolean;
  website?: string;
}): ReviewValidationResult {
  const errors: Record<string, string> = {};
  if (input.website && input.website.trim().length > 0) {
    errors.form = "Submission could not be processed.";
    return { valid: false, errors };
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = "Please enter your full name (2–120 characters).";
  }
  if (input.type !== "employer" && input.type !== "candidate") {
    errors.type = "Please select whether you are a candidate or an employer.";
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = "Please select a star rating from 1 to 5.";
  }
  const title = (input.title ?? "").trim();
  if (title.length > 120) {
    errors.title = "Review title must be 120 characters or fewer.";
  }
  const text = input.text.trim();
  if (text.length < REVIEW_TEXT_MIN) {
    errors.text = `Please share at least ${REVIEW_TEXT_MIN} characters about your experience.`;
  } else if (text.length > REVIEW_TEXT_MAX) {
    errors.text = `Please keep your review under ${REVIEW_TEXT_MAX.toLocaleString("en-US")} characters.`;
  }
  const email = (input.email ?? "").trim();
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Please enter a valid email address or leave this field blank.";
  }
  if (!input.consent) {
    errors.consent = "Please confirm permission to publish this review on our website.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface ParsedReviewImportRow {
  readonly rowNumber: number;
  readonly valid: boolean;
  readonly error: string;
  readonly data: {
    readonly name: string;
    readonly displayName: string;
    readonly type: ReviewType;
    readonly jobTitle: string;
    readonly company: string;
    readonly rating: 1 | 2 | 3 | 4 | 5;
    readonly title: string;
    readonly text: string;
    readonly date: string;
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeImportRow(
  raw: Record<string, unknown>,
  rowNumber: number,
): ParsedReviewImportRow {
  const name = String(raw.name ?? raw.fullName ?? "").trim();
  const displayName = String(raw.displayName ?? raw.display_name ?? name).trim() || name;
  const rawType = String(raw.type ?? "employer").trim().toLowerCase();
  const type: ReviewType = rawType === "candidate" ? "candidate" : "employer";
  const jobTitle = String(raw.jobTitle ?? raw.job_title ?? raw.role ?? "").trim();
  const company = String(raw.company ?? "").trim();
  const ratingNum = Number(raw.rating ?? 0);
  const title = String(raw.title ?? "").trim();
  const text = String(raw.text ?? raw.experience ?? "").trim();
  const date = String(raw.date ?? "").trim();

  const errs: string[] = [];
  if (name.length < 2 || name.length > 120) errs.push("name required (2–120 chars)");
  if (rawType !== "candidate" && rawType !== "employer") errs.push("type must be candidate or employer");
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) errs.push("rating must be 1–5");
  if (text.length < 10 || text.length > REVIEW_TEXT_MAX) errs.push(`text must be 10–${REVIEW_TEXT_MAX} chars`);
  if (title.length > 120) errs.push("title max 120 chars");

  const safeRating = Math.min(5, Math.max(1, Math.round(ratingNum || 5))) as 1 | 2 | 3 | 4 | 5;
  return {
    rowNumber,
    valid: errs.length === 0,
    error: errs.join("; "),
    data: {
      name,
      displayName,
      type,
      jobTitle: jobTitle.slice(0, 120),
      company: company.slice(0, 120),
      rating: safeRating,
      title: title.slice(0, 120),
      text: text.slice(0, REVIEW_TEXT_MAX),
      date: date.slice(0, 40),
    },
  };
}

export function parseReviewImportCsv(csvText: string): ParsedReviewImportRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, "").trim());
  return lines.slice(1).map((line, idx) => {
    const cells = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? "";
    });
    return normalizeImportRow(obj, idx + 2);
  });
}

export function parseReviewImportJson(jsonText: string): ParsedReviewImportRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return [];
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { reviews?: unknown[] }).reviews)
      ? (parsed as { reviews: unknown[] }).reviews
      : [];
  return arr
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, idx) => normalizeImportRow(item, idx + 1));
}
