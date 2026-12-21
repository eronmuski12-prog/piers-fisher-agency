import type {
  ActivityTickerItem,
  Review,
  ReviewDisplayPref,
  ReviewSummary,
  ReviewType,
} from "../types";

export const REVIEW_TEXT_MIN = 50;
export const REVIEW_TEXT_MAX = 1500;
export const REVIEW_PHOTO_MAX_BYTES = 3 * 1024 * 1024;
export const REVIEW_SUMMARY_MIN_COUNT = 5;

// Legacy sample placeholder reviews are intentionally excluded from public display and stats.
// Real reviews live in Firestore /reviews and appear on /reviews only once approved.
export const sampleReviews: readonly Review[] = [];

// Live activity ticker feed (non-review placement & role updates only).
export const liveActivityItems: readonly ActivityTickerItem[] = [
  { label: "New Placement", detail: "CFO placed at Industrial Holdings · New York, NY", timeAgo: "2h ago" },
  { label: "Role Posted", detail: "VP of Platform Engineering · San Francisco, CA ($310K–$375K)", timeAgo: "4h ago" },
  { label: "Shortlist Delivered", detail: "5 finalists submitted for General Counsel · Boston, MA", timeAgo: "Yesterday" },
  { label: "New Placement", detail: "Operating Partner appointed · Chicago, IL", timeAgo: "2d ago" },
  { label: "Role Posted", detail: "Chief People Officer · Denver, CO ($275K–$330K)", timeAgo: "2d ago" },
  { label: "Offer Accepted", detail: "Director of Clinical Operations · Boston, MA", timeAgo: "3d ago" },
  { label: "Interim Deployed", detail: "Fractional Corporate Controller · San Francisco, CA", timeAgo: "4d ago" },
];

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
