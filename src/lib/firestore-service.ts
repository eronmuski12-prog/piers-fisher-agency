import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from "firebase/storage";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
  type User,
} from "firebase/auth";
import { DEFAULT_SITE_CONTENT } from "../data/site-defaults";
import { extraJobs, generateJobSlug, getJobSlug, jobs as localSeedJobs } from "../data/jobs";
import { liveActivityItems, REVIEW_TEXT_MAX } from "../data/reviews";
import type {
  ActivityTickerItem,
  AdminMember,
  AdminRole,
  AuditEntityType,
  AuditLogEntry,
  Job,
  JobAdditionalSection,
  JobApplicationRecord,
  JobParseWarning,
  JobPrivate,
  JobStatus,
  MessageRecord,
  PlacementRecord,
  ResumeUploadRecord,
  Review,
  ReviewContact,
  ReviewOrigin,
  ReviewStatus,
  ReviewType,
  SiteContentDoc,
  SiteImage,
  SiteImageCategory,
  SiteImageSource,
} from "../types";
import {
  generateRandomUploadId,
  sanitizeExternalUrl,
  sanitizeStorageFileName,
} from "../utils/security";
import {
  MAX_UPLOAD_BYTES,
  validateDocumentFileBytes,
  validateImageFileBytes,
} from "../utils/validation";
import {
  auth,
  db,
  DEFAULT_SITE_CONTENT_DOC_ID,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  storage,
  withSecondaryAuthUser,
} from "./firebase";

const JOBS_COL = "jobs";
const JOBS_PRIVATE_COL = "jobsPrivate";
const APPLICATIONS_COL = "applications";
const RESUME_UPLOADS_COL = "resumeUploads";
const MESSAGES_COL = "messages";
const PLACEMENTS_COL = "placements";
const SITE_CONTENT_COL = "siteContent";
const SITE_IMAGES_COL = "siteImages";
const AUDIT_LOG_COL = "auditLog";
const ADMINS_COL = "admins";
const REVIEWS_COL = "reviews";
const REVIEW_CONTACTS_COL = "reviewContacts";

const PUBLIC_JOBS_LIMIT = 150;
const ADMIN_JOBS_LIMIT = 200;
const ADMIN_APPS_LIMIT = 200;
const PUBLIC_REVIEWS_LIMIT = 500;
const ADMIN_REVIEWS_LIMIT = 500;
const ADMIN_MESSAGES_LIMIT = 200;
const PLACEMENTS_LIMIT = 100;
const SITE_IMAGES_LIMIT = 300;
const AUDIT_LOG_LIMIT = 150;

export const SITE_IMAGE_CATEGORIES: readonly SiteImageCategory[] = [
  "hero",
  "interviews",
  "handshakes",
  "offices",
  "skylines",
  "networking",
  "onboarding",
  "team",
  "portraits",
  "gallery",
  "blog",
  "jobs",
];

export const SITE_IMAGE_PLACEMENTS: readonly string[] = [
  "",
  "Home Hero",
  "Home Mosaic",
  "Home Marquee",
  "Gallery Page",
  "Blog Cards",
  "Job Card Fallbacks",
  "About / Team",
  "Services Banner",
];

const VALID_JOB_STATUSES = new Set<JobStatus>(["draft", "open", "filled", "on_hold", "closed"]);
const VALID_JOB_INDUSTRIES = new Set<Job["industry"]>([
  "Financial Services",
  "Technology",
  "Healthcare & Life Sciences",
  "Legal & Compliance",
  "Architecture & Engineering",
  "Consumer & Retail",
  "Private Equity",
  "Life Sciences and Biotech",
  "Biotech and Biopharma",
]);
const VALID_JOB_TYPES = new Set<Job["type"]>([
  "Executive Search",
  "Permanent",
  "Contract",
  "Advisory",
]);
const VALID_WORK_MODES = new Set<Job["workMode"]>([
  "On-site",
  "Hybrid",
  "Remote",
  "Remote, with regular travel required",
]);
const VALID_JOB_URGENCIES = new Set<NonNullable<Job["urgency"]>>([
  "Standard",
  "Urgent",
  "Critical",
]);
const MAX_SALARY_VALUE = 50_000_000;
const ADMIN_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_SITE_IMAGE_CATS = new Set<SiteImageCategory>(SITE_IMAGE_CATEGORIES);

/**
 * Normalizes Firestore Timestamp, serialized { seconds }, or epoch ms into number.
 */
function toEpochMs(value: unknown, fallback = Date.now()): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (value && typeof value === "object") {
    const maybeTs = value as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybeTs.toMillis === "function") {
      return maybeTs.toMillis();
    }
    if (typeof maybeTs.seconds === "number") {
      return Math.round(maybeTs.seconds * 1000 + (maybeTs.nanoseconds ?? 0) / 1_000_000);
    }
  }
  return fallback;
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? "").trim().slice(0, maxLen);
}

function clampStrList(value: unknown, maxItems: number, maxItemLen = 600): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => clampStr(item, maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function clampAdditionalSections(value: unknown): JobAdditionalSection[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as { heading?: unknown; content?: unknown };
      const heading = clampStr(obj.heading, 160);
      const content = clampStr(obj.content, 5000);
      if (!heading || !content) return null;
      return { heading, content };
    })
    .filter((item): item is JobAdditionalSection => item !== null)
    .slice(0, 20);
}

function clampParseWarnings(value: unknown): JobParseWarning[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const code = clampStr(obj.code || "warning", 80);
      const message = clampStr(obj.message, 500);
      if (!message) return null;
      const warning: JobParseWarning = {
        code,
        message,
        ...(obj.field ? { field: clampStr(obj.field, 80) } : {}),
        ...(obj.removedText ? { removedText: clampStr(obj.removedText, 1000) } : {}),
      };
      return warning;
    })
    .filter((item): item is JobParseWarning => item !== null)
    .slice(0, 50);
}

export function normalizeJobDoc(id: string, raw: Partial<Job>): Job {
  const company = clampStr(raw.companyName || raw.company || "", 200) || "Confidential Client";
  const salaryMin =
    typeof raw.salaryMin === "number" && Number.isFinite(raw.salaryMin)
      ? Math.min(MAX_SALARY_VALUE, Math.max(0, raw.salaryMin))
      : 0;
  const salaryMax =
    typeof raw.salaryMax === "number" && Number.isFinite(raw.salaryMax)
      ? Math.min(MAX_SALARY_VALUE, Math.max(0, raw.salaryMax))
      : salaryMin;
  const salaryUnit = raw.salaryUnit === "hour" ? "hour" : "year";
  const currency = clampStr(raw.salaryCurrency || "USD", 12) || "USD";
  const sym = currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  const formatNum = (n: number): string => `${sym}${Math.round(n).toLocaleString("en-US")}`;
  const defaultSalaryLabel =
    salaryMin === 0 && salaryMax === 0
      ? "Competitive"
      : salaryUnit === "hour"
        ? `${formatNum(salaryMin)} – ${formatNum(salaryMax)} / hr`
        : `${formatNum(salaryMin)} – ${formatNum(salaryMax)}`;

  const reqs = Array.isArray(raw.requiredQualifications)
    ? raw.requiredQualifications
    : Array.isArray(raw.requirements)
      ? raw.requirements
      : [];

  const rawStatus = raw.status as JobStatus | undefined;
  const status: JobStatus = rawStatus && VALID_JOB_STATUSES.has(rawStatus) ? rawStatus : "open";
  const industry: Job["industry"] =
    raw.industry && VALID_JOB_INDUSTRIES.has(raw.industry) ? raw.industry : "Financial Services";
  const type: Job["type"] = raw.type && VALID_JOB_TYPES.has(raw.type) ? raw.type : "Executive Search";
  const workMode: Job["workMode"] =
    raw.workMode && VALID_WORK_MODES.has(raw.workMode) ? raw.workMode : "Remote";
  const urgency: NonNullable<Job["urgency"]> =
    raw.urgency && VALID_JOB_URGENCIES.has(raw.urgency) ? raw.urgency : "Standard";
  const title = clampStr(raw.title ?? "", 200) || "Untitled Role";
  const location = clampStr(raw.location ?? "", 200) || "Remote (US)";
  const salaryLabel = clampStr(raw.salaryDisplay || raw.salaryLabel || "", 160) || defaultSalaryLabel;
  const rawPosted = clampStr(raw.postedDate ?? "", 40);
  const postedDate = rawPosted.length >= 4 ? rawPosted : new Date().toISOString().slice(0, 10);
  const slug = clampStr(raw.slug ?? "", 200) || generateJobSlug(title, company);
  const hasAffRate =
    typeof raw.affiliateCommissionRate === "number" && Number.isFinite(raw.affiliateCommissionRate);
  const affiliateCommissionRate = hasAffRate
    ? Math.min(100, Math.max(0, raw.affiliateCommissionRate as number))
    : undefined;

  return {
    id,
    slug,
    title,
    company,
    companyName: company,
    companyOverview: clampStr(raw.companyOverview ?? "", 5000),
    companyLogoUrl: clampStr(raw.companyLogoUrl ?? "", 600),
    companyLogoStoragePath: clampStr(raw.companyLogoStoragePath ?? "", 400),
    industry,
    location,
    locationNote: clampStr(raw.locationNote ?? "", 300),
    region: raw.region === "International" ? "International" : "US",
    type,
    employmentType: clampStr(raw.employmentType ?? type ?? "Full-time", 100),
    employmentNote: clampStr(raw.employmentNote ?? "", 200),
    workMode,
    salaryMin,
    salaryMax,
    salaryCurrency: currency,
    salaryUnit,
    salaryNote: clampStr(raw.salaryNote ?? "", 300),
    salaryLabel,
    salaryDisplay: clampStr(raw.salaryDisplay || salaryLabel, 160),
    postedDate,
    applicationDeadline: clampStr(raw.applicationDeadline ?? "", 40),
    urgency,
    status,
    filledAt: raw.filledAt ? toEpochMs(raw.filledAt, 0) || null : null,
    filledNote: clampStr(raw.filledNote ?? "", 600),
    placementId: clampStr(raw.placementId ?? "", 128),
    archived: Boolean(raw.archived),
    archivedAt: raw.archivedAt ? toEpochMs(raw.archivedAt, 0) || null : null,
    featured: Boolean(raw.featured),
    imageKey: clampStr(raw.imageKey ?? "boardroom", 80),
    jobImageUrl: clampStr(raw.jobImageUrl ?? "", 600),
    jobImageStoragePath: clampStr(raw.jobImageStoragePath ?? "", 400),
    summary: clampStr(raw.summary ?? raw.roleOverview ?? "", 5000),
    roleOverview: clampStr(raw.roleOverview ?? raw.summary ?? "", 5000),
    responsibilities: clampStrList(raw.responsibilities, 60),
    requirements: clampStrList(reqs, 60),
    requiredQualifications: clampStrList(reqs, 60),
    requiredExperience: clampStrList(raw.requiredExperience, 60),
    preferredQualifications: clampStrList(raw.preferredQualifications, 60),
    competenciesExpected: clampStrList(raw.competenciesExpected, 60),
    additionalSections: clampAdditionalSections(raw.additionalSections),
    sample: Boolean(raw.sample),
    affiliateEligible: Boolean(raw.affiliateEligible),
    ...(affiliateCommissionRate !== undefined ? { affiliateCommissionRate } : {}),
    affiliateCommissionNote: clampStr(raw.affiliateCommissionNote ?? "", 300),
    createdAt: toEpochMs(raw.createdAt),
    updatedAt: toEpochMs(raw.updatedAt),
  };
}

function toFirestoreJobPayload(
  normalized: Job,
): Record<string, unknown> {
  const {
    id: _ignored,
    createdAt: _c,
    updatedAt: _u,
    filledAt,
    archivedAt,
    affiliateCommissionRate,
    ...rest
  } = normalized;
  const payload: Record<string, unknown> = {
    ...rest,
    slug: clampStr(normalized.slug || getJobSlug(normalized), 200),
    salaryDisplay: clampStr(normalized.salaryDisplay || normalized.salaryLabel, 160),
    locationNote: clampStr(normalized.locationNote ?? "", 300),
    employmentNote: clampStr(normalized.employmentNote ?? "", 200),
    additionalSections: clampAdditionalSections(normalized.additionalSections),
    affiliateEligible: Boolean(normalized.affiliateEligible),
    affiliateCommissionNote: clampStr(normalized.affiliateCommissionNote ?? "", 300),
    filledAt:
      normalized.status === "filled"
        ? filledAt
          ? Timestamp.fromMillis(filledAt)
          : serverTimestamp()
        : null,
    filledNote: clampStr(normalized.filledNote ?? "", 600),
    placementId: clampStr(normalized.placementId ?? "", 128),
    archived: Boolean(normalized.archived),
    archivedAt: normalized.archived
      ? archivedAt
        ? Timestamp.fromMillis(archivedAt)
        : serverTimestamp()
      : null,
  };
  if (typeof affiliateCommissionRate === "number" && Number.isFinite(affiliateCommissionRate)) {
    payload.affiliateCommissionRate = Math.min(100, Math.max(0, affiliateCommissionRate));
  }
  return payload;
}

async function withFirestoreRetry<T>(
  op: () => Promise<T>,
  retries = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await op();
    } catch (err) {
      lastError = err;
      const code = (err as { code?: string } | null)?.code ?? "";
      const message = err instanceof Error ? err.message : "";
      const retryable =
        code === "unavailable" ||
        code === "deadline-exceeded" ||
        code === "aborted" ||
        /offline|network|timeout/i.test(message);
      if (!retryable || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  throw lastError;
}

function normalizeAdminDoc(id: string, raw: Record<string, unknown>): AdminMember {
  const role: AdminRole = raw.role === "owner" ? "owner" : "member";
  return {
    id,
    name: clampStr(raw.name || raw.email || "Team member", 160),
    email: clampStr(raw.email ?? "", 200),
    role,
    active: raw.active === true,
    createdAt: toEpochMs(raw.createdAt, 0),
    createdBy: clampStr(raw.createdBy ?? "", 128),
    lastLoginAt: raw.lastLoginAt ? toEpochMs(raw.lastLoginAt, 0) : 0,
  };
}

/**
 * Checks if the signed-in Firebase Auth user has an active /admins/{uid} document.
 * Returns the AdminMember profile or null if denied/inactive.
 */
export async function verifyAdminAccess(user: User | null): Promise<AdminMember | null> {
  if (!user || !db) {
    return null;
  }
  try {
    const refDoc = doc(db, ADMINS_COL, user.uid);
    const snap = await getDoc(refDoc);
    if (!snap.exists()) {
      return null;
    }
    const member = normalizeAdminDoc(snap.id, snap.data() as Record<string, unknown>);
    if (!member.active) {
      return null;
    }
    // Best-effort update of lastLoginAt for team activity visibility.
    void updateDoc(refDoc, { lastLoginAt: serverTimestamp() }).catch(() => undefined);
    return member;
  } catch {
    return null;
  }
}

export function subscribeAdmins(
  onData: (members: AdminMember[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, ADMINS_COL), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => normalizeAdminDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, ADMINS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function createTeamMemberFn(params: {
  name: string;
  email: string;
  role: AdminRole;
  temporaryPassword: string;
}): Promise<{ uid: string; name: string; email: string; role: AdminRole; active: boolean }> {
  if (!db || !auth) {
    throw new Error("Service is temporarily unavailable. Please try again shortly.");
  }
  const firestore = db;
  const callerUid = auth.currentUser?.uid ?? "";
  if (!callerUid) {
    throw new Error("Please sign in again to continue.");
  }
  const name = clampStr(params.name, 160);
  const email = clampStr(params.email, 200).toLowerCase();
  const role: AdminRole = params.role === "owner" ? "owner" : "member";
  const temporaryPassword = typeof params.temporaryPassword === "string" ? params.temporaryPassword : "";

  if (!name) {
    throw new Error("Name is required.");
  }
  if (email.length < 5 || !ADMIN_EMAIL_RE.test(email)) {
    throw new Error("Please enter a valid email address.");
  }
  if (temporaryPassword.length < 10 || temporaryPassword.length > 128) {
    throw new Error("Temporary password must be between 10 and 128 characters.");
  }

  const uid = await withSecondaryAuthUser(email, temporaryPassword, async (createdUid) => {
    try {
      await setDoc(doc(firestore, ADMINS_COL, createdUid), {
        name,
        email,
        role,
        active: true,
        createdAt: serverTimestamp(),
        createdBy: callerUid,
        lastLoginAt: null,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${ADMINS_COL}/${createdUid}`);
    }
    return createdUid;
  });

  return { uid, name, email, role, active: true };
}

export async function setTeamMemberRoleFn(uid: string, role: AdminRole): Promise<void> {
  if (!db || !auth) {
    throw new Error("Service is temporarily unavailable. Please try again shortly.");
  }
  const targetUid = clampStr(uid, 128);
  if (!targetUid) throw new Error("Team member ID is required.");
  const nextRole: AdminRole = role === "owner" ? "owner" : "member";
  if (auth.currentUser?.uid === targetUid && nextRole !== "owner") {
    throw new Error("You cannot remove owner access from your own account.");
  }
  try {
    await updateDoc(doc(db, ADMINS_COL, targetUid), { role: nextRole });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${ADMINS_COL}/${targetUid}`);
  }
}

export async function setTeamMemberActiveFn(uid: string, active: boolean): Promise<void> {
  if (!db || !auth) {
    throw new Error("Service is temporarily unavailable. Please try again shortly.");
  }
  const targetUid = clampStr(uid, 128);
  if (!targetUid) throw new Error("Team member ID is required.");
  if (auth.currentUser?.uid === targetUid && !active) {
    throw new Error("You cannot deactivate your own account.");
  }
  try {
    await updateDoc(doc(db, ADMINS_COL, targetUid), { active: Boolean(active) });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${ADMINS_COL}/${targetUid}`);
  }
}

export async function removeTeamMemberFn(uid: string): Promise<void> {
  if (!db || !auth) {
    throw new Error("Service is temporarily unavailable. Please try again shortly.");
  }
  const targetUid = clampStr(uid, 128);
  if (!targetUid) throw new Error("Team member ID is required.");
  if (auth.currentUser?.uid === targetUid) {
    throw new Error("You cannot remove your own account.");
  }
  try {
    await deleteDoc(doc(db, ADMINS_COL, targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${ADMINS_COL}/${targetUid}`);
  }
}

export async function sendTeamPasswordReset(email: string): Promise<void> {
  if (!auth) {
    throw new Error("Authentication service is unavailable.");
  }
  await sendPasswordResetEmail(auth, email.trim());
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = auth?.currentUser;
  if (!user || !user.email) {
    throw new Error("You must be signed in to change your password.");
  }
  if (newPassword.length < 10) {
    throw new Error("Choose a stronger password (at least 10 characters).");
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export function subscribePublicJobs(
  onData: (items: Job[], fromCloud: boolean) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData(
      localSeedJobs
        .filter((j) => (j.status ?? "open") === "open")
        .map((j) => normalizeJobDoc(j.id, j)),
      false,
    );
    return () => {};
  }

  const getSeedJobs = (): Job[] =>
    localSeedJobs
      .filter((j) => (j.status ?? "open") === "open")
      .map((j) => normalizeJobDoc(j.id, j));

  let settled = false;
  const fallbackTimer =
    typeof window !== "undefined"
      ? window.setTimeout(() => {
          if (!settled) {
            settled = true;
            onData(getSeedJobs(), false);
          }
        }, 3000)
      : undefined;

  const clearFallback = (): void => {
    settled = true;
    if (fallbackTimer !== undefined && typeof window !== "undefined") {
      window.clearTimeout(fallbackTimer);
    }
  };

  // Filter by status in ["open", "filled"] to satisfy Firestore public read rules
  // without requiring a composite index; sort by postedDate descending on the client.
  const q = query(
    collection(db, JOBS_COL),
    where("status", "in", ["open", "filled"]),
    limit(PUBLIC_JOBS_LIMIT),
  );
  const unsub = onSnapshot(
    q,
    (snapshot) => {
      clearFallback();
      if (snapshot.empty) {
        onData(getSeedJobs(), true);
        return;
      }
      const list = snapshot.docs
        .map((d) => normalizeJobDoc(d.id, d.data() as Partial<Job>))
        .filter((job) => !job.archived)
        .sort((a, b) => (b.postedDate || "").localeCompare(a.postedDate || ""));
      onData(list, true);
    },
    (err) => {
      clearFallback();
      try {
        handleFirestoreError(err, OperationType.LIST, JOBS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
      onData(getSeedJobs(), false);
    },
  );

  return () => {
    clearFallback();
    unsub();
  };
}

/**
 * Fetches a single publicly readable job (status in open/filled, not archived) by slug or ID.
 * Falls back to bundled seed jobs if Firebase is unconfigured or the doc is missing in cloud.
 */
export async function fetchPublicJobBySlugOrId(slugOrId: string): Promise<Job | null> {
  const target = slugOrId.trim();
  if (!target) return null;

  const findInLocal = (): Job | null => {
    const match = localSeedJobs.find(
      (j) =>
        !j.archived &&
        ((j.status ?? "open") === "open" || j.status === "filled") &&
        ((j.slug && j.slug.toLowerCase() === target.toLowerCase()) ||
          j.id.toLowerCase() === target.toLowerCase() ||
          getJobSlug(j).toLowerCase() === target.toLowerCase()),
    );
    return match ? normalizeJobDoc(match.id, match) : null;
  };

  if (!isFirebaseConfigured || !db) {
    return findInLocal();
  }

  try {
    const slugQuery = query(
      collection(db, JOBS_COL),
      where("slug", "==", target.toLowerCase()),
      where("status", "in", ["open", "filled"]),
      limit(1),
    );
    const slugSnap = await getDocs(slugQuery);
    if (!slugSnap.empty) {
      const d = slugSnap.docs[0];
      const job = normalizeJobDoc(d.id, d.data() as Partial<Job>);
      return job.archived ? null : job;
    }
  } catch {
    // Continue to direct ID and derived-slug fallback if composite index is unavailable
  }

  try {
    // Fallback: direct ID lookup for older links or pre-slug docs
    const idSnap = await getDoc(doc(db, JOBS_COL, target));
    if (idSnap.exists()) {
      const job = normalizeJobDoc(idSnap.id, idSnap.data() as Partial<Job>);
      if (!job.archived && (job.status === "open" || job.status === "filled")) {
        return job;
      }
      return null;
    }
  } catch {
    // Continue to derived-slug scan
  }

  try {
    // Fallback: scan public jobs for derived slug match (handles pre-backfill docs)
    const publicSnap = await getDocs(
      query(
        collection(db, JOBS_COL),
        where("status", "in", ["open", "filled"]),
        limit(PUBLIC_JOBS_LIMIT),
      ),
    );
    if (!publicSnap.empty) {
      for (const d of publicSnap.docs) {
        const job = normalizeJobDoc(d.id, d.data() as Partial<Job>);
        if (!job.archived && getJobSlug(job).toLowerCase() === target.toLowerCase()) {
          return job;
        }
      }
      return null;
    }
  } catch {
    // Graceful fallback to local bundled roles if offline/permission edge case
  }

  return findInLocal();
}

export async function getJobPrivateDoc(jobId: string): Promise<JobPrivate | null> {
  if (!db || !jobId) return null;
  try {
    const snap = await getDoc(doc(db, JOBS_PRIVATE_COL, jobId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      jobId: snap.id,
      internalNotes: clampStr(raw.internalNotes ?? "", 15000),
      descriptionRaw: clampStr(raw.descriptionRaw ?? "", 40000),
      parseWarnings: clampParseWarnings(raw.parseWarnings),
      updatedAt: raw.updatedAt ? toEpochMs(raw.updatedAt, 0) : undefined,
    };
  } catch {
    return null;
  }
}

export async function saveJobPrivateDoc(
  jobId: string,
  data: Pick<JobPrivate, "internalNotes" | "descriptionRaw" | "parseWarnings">,
): Promise<void> {
  if (!db || !jobId) {
    throw new Error("Firebase is not configured.");
  }
  const path = `${JOBS_PRIVATE_COL}/${jobId}`;
  try {
    await setDoc(doc(db, JOBS_PRIVATE_COL, jobId), {
      jobId,
      internalNotes: clampStr(data.internalNotes ?? "", 15000),
      descriptionRaw: clampStr(data.descriptionRaw ?? "", 40000),
      parseWarnings: clampParseWarnings(data.parseWarnings),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteJobPrivateDoc(jobId: string): Promise<void> {
  if (!db || !jobId) return;
  try {
    await deleteDoc(doc(db, JOBS_PRIVATE_COL, jobId));
  } catch {
    // Ignore missing private metadata doc on cleanup
  }
}

export async function backfillJobSlugsInFirestore(): Promise<number> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const snap = await getDocs(collection(db, JOBS_COL));
  const taken = new Set<string>();
  for (const d of snap.docs) {
    const existingSlug = String(d.data().slug ?? "").trim();
    if (existingSlug) taken.add(existingSlug.toLowerCase());
  }
  let updated = 0;
  for (const d of snap.docs) {
    const data = d.data() as Partial<Job>;
    const existingSlug = String(data.slug ?? "").trim();
    if (existingSlug) continue;
    const slug = generateJobSlug(
      String(data.title ?? "Open Role"),
      String(data.companyName ?? data.company ?? "Company"),
      taken,
    );
    taken.add(slug);
    await updateDoc(doc(db, JOBS_COL, d.id), {
      slug,
      updatedAt: serverTimestamp(),
    });
    updated += 1;
  }
  return updated;
}

export function subscribeAllJobs(
  onData: (items: Job[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, JOBS_COL),
    orderBy("postedDate", "desc"),
    limit(ADMIN_JOBS_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => normalizeJobDoc(d.id, d.data() as Partial<Job>)));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, JOBS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function saveJobDoc(job: Omit<Job, "id">, existingId?: string): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const normalized = normalizeJobDoc(existingId ?? "temp", job);
  const fields = toFirestoreJobPayload(normalized);

  if (existingId) {
    const path = `${JOBS_COL}/${existingId}`;
    try {
      await updateDoc(doc(db, JOBS_COL, existingId), {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      return existingId;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  try {
    const created = await addDoc(collection(db, JOBS_COL), {
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, JOBS_COL);
  }
}

/**
 * Idempotently seeds the two non-sample European life-science/biotech job postings
 * (`solid-io-c-level-operator` and `forbion-vp-svp-rd`) using fixed document IDs.
 * Skips any document that already exists so admin edits are never overwritten.
 */
export async function seedExtraJobsToFirestore(): Promise<{
  created: string[];
  skipped: string[];
}> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const created: string[] = [];
  const skipped: string[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const job of extraJobs) {
    const refDoc = doc(db, JOBS_COL, job.id);
    const path = `${JOBS_COL}/${job.id}`;
    try {
      const existingSnap = await getDoc(refDoc);
      if (existingSnap.exists()) {
        skipped.push(job.id);
        continue;
      }
      const normalized = normalizeJobDoc(job.id, {
        ...job,
        postedDate: today,
        status: "open",
        urgency: "Standard",
        featured: false,
        archived: false,
        applicationDeadline: "",
        companyLogoUrl: "",
        sample: false,
      });
      const fields = toFirestoreJobPayload(normalized);
      await setDoc(refDoc, {
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push(job.id);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  return { created, skipped };
}

export async function updateJobFields(
  jobId: string,
  fields: Partial<Job>,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const { id: _id, createdAt: _c, updatedAt: _u, filledAt, archivedAt, ...rest } = fields;
  const payload: Record<string, unknown> = {
    ...rest,
    updatedAt: serverTimestamp(),
  };
  if (filledAt !== undefined) {
    payload.filledAt =
      filledAt === null ? null : Timestamp.fromMillis(filledAt);
  }
  if (archivedAt !== undefined) {
    payload.archivedAt =
      archivedAt === null ? null : Timestamp.fromMillis(archivedAt);
  }
  const path = `${JOBS_COL}/${jobId}`;
  try {
    await updateDoc(doc(db, JOBS_COL, jobId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setJobStatusDoc(
  jobId: string,
  status: JobStatus,
  options?: { filledNote?: string; placementId?: string; filledAt?: number | null },
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (status === "filled") {
    payload.filledAt =
      options?.filledAt ? Timestamp.fromMillis(options.filledAt) : serverTimestamp();
    if (options?.filledNote !== undefined) {
      payload.filledNote = clampStr(options.filledNote, 600);
    }
    if (options?.placementId !== undefined) {
      payload.placementId = clampStr(options.placementId, 128);
    }
  } else {
    payload.filledAt = null;
    if (options?.filledNote !== undefined) {
      payload.filledNote = clampStr(options.filledNote, 600);
    }
  }
  const path = `${JOBS_COL}/${jobId}`;
  try {
    await updateDoc(doc(db, JOBS_COL, jobId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function archiveJobDoc(jobId: string, archived: boolean): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const path = `${JOBS_COL}/${jobId}`;
  try {
    await updateDoc(doc(db, JOBS_COL, jobId), {
      archived,
      archivedAt: archived ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function bulkUpdateJobsDoc(
  jobIds: readonly string[],
  patch: { status?: JobStatus; archived?: boolean; filledNote?: string },
): Promise<void> {
  if (!db || jobIds.length === 0) return;
  const batch = writeBatch(db);
  for (const jobId of jobIds) {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) {
      payload.status = patch.status;
      payload.filledAt = patch.status === "filled" ? serverTimestamp() : null;
      if (patch.filledNote !== undefined) {
        payload.filledNote = clampStr(patch.filledNote, 600);
      }
    }
    if (patch.archived !== undefined) {
      payload.archived = patch.archived;
      payload.archivedAt = patch.archived ? serverTimestamp() : null;
    }
    batch.update(doc(db, JOBS_COL, jobId), payload);
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, JOBS_COL);
  }
}

export async function bulkDeleteJobsDoc(jobIds: readonly string[]): Promise<void> {
  if (!db || jobIds.length === 0) return;
  const batch = writeBatch(db);
  for (const jobId of jobIds) {
    batch.delete(doc(db, JOBS_COL, jobId));
    batch.delete(doc(db, JOBS_PRIVATE_COL, jobId));
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, JOBS_COL);
  }
}

export async function deleteJobDoc(jobId: string): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  await deleteJobPrivateDoc(jobId);
  const path = `${JOBS_COL}/${jobId}`;
  try {
    await deleteDoc(doc(db, JOBS_COL, jobId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function uploadResumeFile(
  file: File,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string; contentType: string; size: number; fileName: string }> {
  if (!storage) {
    throw new Error("Document storage is unavailable right now. Please try again later or upload later using your reference number.");
  }
  const check = await validateDocumentFileBytes(file);
  if (!check.valid || !check.contentType) {
    throw new Error(check.error || "Only PDF, DOC, and DOCX files up to 5 MB are allowed.");
  }

  const safeName = sanitizeStorageFileName(file.name);
  const uploadId = generateRandomUploadId();
  const storagePath = `resumes/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);

  const task = uploadBytesResumable(storageRef, file, {
    contentType: check.contentType,
  });
  onTask?.(task);

  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      reject,
      () => resolve(),
    );
  });

  let url = "";
  try {
    url = await getDownloadURL(task.snapshot.ref);
  } catch {
    url = "";
  }
  return {
    url,
    path: storagePath,
    contentType: check.contentType,
    size: file.size,
    fileName: file.name,
  };
}

export async function submitResumeUploadDoc(payload: {
  referenceNumber: string;
  resumeUrl: string;
  resumeStoragePath: string;
  resumeFileName: string;
  resumeContentType: string;
  resumeSizeBytes: number;
  website?: string;
}): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const firestorePayload = {
    referenceNumber: clampStr(payload.referenceNumber.toUpperCase(), 40),
    resumeUrl: clampStr(payload.resumeUrl, 1200),
    resumeStoragePath: clampStr(payload.resumeStoragePath, 400),
    resumeFileName: clampStr(payload.resumeFileName, 260),
    resumeContentType: clampStr(payload.resumeContentType, 160),
    resumeSizeBytes: Math.max(1, Math.min(MAX_UPLOAD_BYTES, Math.round(payload.resumeSizeBytes))),
    read: false,
    website: clampStr(payload.website ?? "", 0),
    createdAt: serverTimestamp(),
  };
  try {
    const created = await withFirestoreRetry(() =>
      addDoc(collection(db!, RESUME_UPLOADS_COL), firestorePayload),
    );
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, RESUME_UPLOADS_COL);
  }
}

export function subscribeResumeUploads(
  onData: (items: ResumeUploadRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, RESUME_UPLOADS_COL),
    orderBy("createdAt", "desc"),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          referenceNumber: clampStr(raw.referenceNumber ?? "", 40),
          resumeUrl: clampStr(raw.resumeUrl ?? "", 1200),
          resumeStoragePath: clampStr(raw.resumeStoragePath ?? "", 400),
          resumeFileName: clampStr(raw.resumeFileName ?? "", 260),
          resumeContentType: clampStr(raw.resumeContentType ?? "", 160),
          resumeSizeBytes: Number(raw.resumeSizeBytes ?? 0),
          matchedApplicationId: clampStr(raw.matchedApplicationId ?? "", 128),
          read: raw.read === true,
          createdAt: toEpochMs(raw.createdAt),
          updatedAt: raw.updatedAt ? toEpochMs(raw.updatedAt) : undefined,
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, RESUME_UPLOADS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function updateResumeUploadFields(
  id: string,
  fields: Partial<Pick<ResumeUploadRecord, "matchedApplicationId" | "read">>,
): Promise<void> {
  if (!db) throw new Error("Firebase is not configured.");
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.matchedApplicationId !== undefined) {
    payload.matchedApplicationId = clampStr(fields.matchedApplicationId, 128);
  }
  if (fields.read !== undefined) payload.read = Boolean(fields.read);
  try {
    await updateDoc(doc(db, RESUME_UPLOADS_COL, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${RESUME_UPLOADS_COL}/${id}`);
  }
}

export async function deleteResumeUploadDoc(
  rec: Pick<ResumeUploadRecord, "id" | "resumeStoragePath">,
): Promise<void> {
  if (!db) throw new Error("Firebase is not configured.");
  if (rec.resumeStoragePath && storage) {
    try {
      await deleteObject(ref(storage, rec.resumeStoragePath));
    } catch {
      // Ignore missing Storage object
    }
  }
  try {
    await deleteDoc(doc(db, RESUME_UPLOADS_COL, rec.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${RESUME_UPLOADS_COL}/${rec.id}`);
  }
}

export async function getAdminResumeDownloadUrl(storagePath: string): Promise<string> {
  if (!storage || !storagePath) {
    return "";
  }
  return getDownloadURL(ref(storage, storagePath));
}

export async function submitApplicationDoc(
  payload: Omit<JobApplicationRecord, "id">,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const sanitizeComp = (entry?: { answer: "Yes" | "No" }) => ({
    answer: entry?.answer === "Yes" ? "Yes" : "No",
  });

  const basePayload: Record<string, unknown> = {
    referenceNumber: clampStr(payload.referenceNumber, 40),
    type: payload.type,
    status: "New",
    read: false,
    jobId: clampStr(payload.jobId, 128),
    positionApplyingFor: clampStr(payload.positionApplyingFor, 200),
    companyName: clampStr(payload.companyName ?? "", 200),
    fullName: clampStr(payload.fullName, 160),
    employeeId: clampStr(payload.employeeId, 80),
    applicationDate: clampStr(payload.applicationDate, 40),
    email: clampStr(payload.email, 200),
    phone: clampStr(payload.phone, 40),
    location: clampStr(payload.location, 160),
    preferredLocation: clampStr(payload.preferredLocation, 200),
    employmentSituations: clampStrList(payload.employmentSituations, 20, 120),
    gender: clampStr(payload.gender, 80),
    veteranStatus: clampStr(payload.veteranStatus, 120),
    ethnicity: clampStr(payload.ethnicity, 120),
    targetRoles: clampStrList(payload.targetRoles, 40, 160),
    otherRoles: clampStr(payload.otherRoles, 1000),
    yearsExperience: clampStr(payload.yearsExperience, 80),
    currentEmployerTitle: clampStr(payload.currentEmployerTitle, 240),
    skills: clampStrList(payload.skills, 40, 80),
    expectedSalary: clampStr(payload.expectedSalary, 120),
    earliestStartDate: clampStr(payload.earliestStartDate, 40),
    linkedInUrl: clampStr(payload.linkedInUrl, 400),
    coverNote: clampStr(payload.coverNote, 5000),
    resumeUrl: clampStr(payload.resumeUrl, 1200),
    resumeFileName: clampStr(payload.resumeFileName, 260),
    resumeContentType: clampStr(payload.resumeContentType, 160),
    resumeSizeBytes: Number.isFinite(payload.resumeSizeBytes) ? Math.max(0, payload.resumeSizeBytes) : 0,
    resumeStoragePath: clampStr(payload.resumeStoragePath, 400),
    signature: clampStr(payload.signature, 160),
    consentConfirmed: true,
    website: clampStr(payload.website ?? "", 0),
    createdAt: serverTimestamp(),
  };

  if (payload.type === "jobApplication" && payload.compliance) {
    basePayload.compliance = {
      i9Ack: sanitizeComp(payload.compliance.i9Ack),
      unrestrictedWorkRight: sanitizeComp(payload.compliance.unrestrictedWorkRight),
      requiresSponsorship: sanitizeComp(payload.compliance.requiresSponsorship),
      govEmployeeLast5Years: sanitizeComp(payload.compliance.govEmployeeLast5Years),
      relativeGovEmployee: sanitizeComp(payload.compliance.relativeGovEmployee),
      immediateFamilyGovEmployee: sanitizeComp(payload.compliance.immediateFamilyGovEmployee),
      noPostGovRestrictions: sanitizeComp(payload.compliance.noPostGovRestrictions),
      federalDebarred: sanitizeComp(payload.compliance.federalDebarred),
    };
  }

  if (payload.type === "generalSeeker") {
    basePayload.currentStatus = clampStr(payload.currentStatus ?? "", 80);
    basePayload.primaryTargetRole = clampStr(payload.primaryTargetRole ?? "", 180);
    basePayload.altTargetRoles = clampStrList(payload.altTargetRoles, 3, 140);
    basePayload.industries = clampStrList(payload.industries, 20, 100);
    basePayload.industryOther = clampStr(payload.industryOther ?? "", 160);
    basePayload.seniorityLevel = clampStr(payload.seniorityLevel ?? "", 80);
    basePayload.department = clampStr(payload.department ?? "", 80);
    basePayload.employmentTypesWanted = clampStrList(payload.employmentTypesWanted, 10, 60);
    basePayload.workArrangement = clampStr(payload.workArrangement ?? "", 60);
    basePayload.preferredLocations = clampStrList(payload.preferredLocations, 25, 100);
    basePayload.openToRelocation =
      payload.openToRelocation === "Yes" || payload.openToRelocation === "No"
        ? payload.openToRelocation
        : "";
    basePayload.salaryMin = clampStr(payload.salaryMin ?? "", 40);
    basePayload.salaryMax = clampStr(payload.salaryMax ?? "", 40);
    basePayload.salaryCurrency = clampStr(payload.salaryCurrency ?? "USD", 12);
    basePayload.salaryFlexible = Boolean(payload.salaryFlexible);
    basePayload.availability = clampStr(payload.availability ?? "", 60);
    basePayload.avoidRoles = clampStr(payload.avoidRoles ?? "", 1000);
    basePayload.educationLevel = clampStr(payload.educationLevel ?? "", 120);
    basePayload.certifications = clampStr(payload.certifications ?? "", 600);
    basePayload.idealRoleSummary = clampStr(payload.idealRoleSummary ?? "", 2500);
    basePayload.workAuthorized =
      payload.workAuthorized === "Yes" ||
      payload.workAuthorized === "No" ||
      payload.workAuthorized === "Prefer to discuss"
        ? payload.workAuthorized
        : "";
    basePayload.needsVisaSponsorship =
      payload.needsVisaSponsorship === "Yes" ||
      payload.needsVisaSponsorship === "No" ||
      payload.needsVisaSponsorship === "Prefer to discuss"
        ? payload.needsVisaSponsorship
        : "";
    basePayload.hearAboutUs = clampStr(payload.hearAboutUs ?? "", 120);
  }

  try {
    const created = await withFirestoreRetry(() =>
      addDoc(collection(db!, APPLICATIONS_COL), basePayload),
    );
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, APPLICATIONS_COL);
  }
}

export function subscribeApplications(
  onData: (items: JobApplicationRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, APPLICATIONS_COL),
    orderBy("createdAt", "desc"),
    limit(ADMIN_APPS_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          ...(raw as unknown as Omit<JobApplicationRecord, "id">),
          id: d.id,
          createdAt: toEpochMs(raw.createdAt),
          updatedAt: raw.updatedAt ? toEpochMs(raw.updatedAt) : undefined,
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, APPLICATIONS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function updateApplicationFields(
  id: string,
  fields: Partial<
    Pick<
      JobApplicationRecord,
      "status" | "read" | "adminNotes" | "matchedJobId" | "matchedJobTitle"
    >
  >,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.status !== undefined) payload.status = fields.status;
  if (fields.read !== undefined) payload.read = Boolean(fields.read);
  if (fields.adminNotes !== undefined) payload.adminNotes = clampStr(fields.adminNotes, 4000);
  if (fields.matchedJobId !== undefined) payload.matchedJobId = clampStr(fields.matchedJobId, 128);
  if (fields.matchedJobTitle !== undefined) {
    payload.matchedJobTitle = clampStr(fields.matchedJobTitle, 200);
  }

  const path = `${APPLICATIONS_COL}/${id}`;
  try {
    await updateDoc(doc(db, APPLICATIONS_COL, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteApplicationDoc(
  record: Pick<JobApplicationRecord, "id" | "resumeStoragePath">,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  if (record.resumeStoragePath && storage) {
    try {
      await deleteObject(ref(storage, record.resumeStoragePath));
    } catch {
      // Ignore missing storage object during cleanup
    }
  }
  const path = `${APPLICATIONS_COL}/${record.id}`;
  try {
    await deleteDoc(doc(db, APPLICATIONS_COL, record.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function submitMessageDoc(
  payload: Omit<MessageRecord, "id">,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const firestorePayload = {
    type: payload.type,
    read: false,
    name: clampStr(payload.name, 160),
    email: clampStr(payload.email, 200),
    phone: clampStr(payload.phone, 40),
    company: clampStr(payload.company, 200),
    topic: clampStr(payload.topic, 120),
    roleTitle: clampStr(payload.roleTitle, 200),
    engagementModel: clampStr(payload.engagementModel, 120),
    body: clampStr(payload.body, 5000),
    website: clampStr(payload.website ?? "", 0),
    createdAt: serverTimestamp(),
  };
  try {
    const created = await withFirestoreRetry(() =>
      addDoc(collection(db!, MESSAGES_COL), firestorePayload),
    );
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, MESSAGES_COL);
  }
}

export function subscribeMessages(
  onData: (items: MessageRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, MESSAGES_COL),
    orderBy("createdAt", "desc"),
    limit(ADMIN_MESSAGES_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          ...(raw as unknown as Omit<MessageRecord, "id">),
          id: d.id,
          createdAt: toEpochMs(raw.createdAt),
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, MESSAGES_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function updateMessageFields(
  id: string,
  fields: Partial<Pick<MessageRecord, "read" | "adminNotes">>,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.read !== undefined) payload.read = Boolean(fields.read);
  if (fields.adminNotes !== undefined) payload.adminNotes = clampStr(fields.adminNotes, 4000);

  const path = `${MESSAGES_COL}/${id}`;
  try {
    await updateDoc(doc(db, MESSAGES_COL, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMessageDoc(id: string): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const path = `${MESSAGES_COL}/${id}`;
  try {
    await deleteDoc(doc(db, MESSAGES_COL, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribePlacements(
  onData: (items: PlacementRecord[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, PLACEMENTS_COL),
    orderBy("createdAt", "desc"),
    limit(PLACEMENTS_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          ...(raw as unknown as Omit<PlacementRecord, "id">),
          id: d.id,
          createdAt: toEpochMs(raw.createdAt),
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, PLACEMENTS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function addPlacementDoc(
  payload: Omit<PlacementRecord, "id">,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const firestorePayload: Record<string, unknown> = {
    role: clampStr(payload.role, 200),
    company: clampStr(payload.company, 200),
    location: clampStr(payload.location, 160),
    placedDate: clampStr(payload.placedDate, 40),
    testimonial: clampStr(payload.testimonial ?? "", 1200),
    createdAt: serverTimestamp(),
  };
  if (payload.jobId) {
    firestorePayload.jobId = clampStr(payload.jobId, 128);
  }
  try {
    const created = await addDoc(collection(db, PLACEMENTS_COL), firestorePayload);
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, PLACEMENTS_COL);
  }
}

export async function deletePlacementDoc(id: string): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const path = `${PLACEMENTS_COL}/${id}`;
  try {
    await deleteDoc(doc(db, PLACEMENTS_COL, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function mergeSiteContent(partial: Partial<SiteContentDoc> | null | undefined): SiteContentDoc {
  if (!partial) {
    return DEFAULT_SITE_CONTENT;
  }
  return {
    heroEyebrow: partial.heroEyebrow || DEFAULT_SITE_CONTENT.heroEyebrow,
    heroHeadlineTop: partial.heroHeadlineTop || DEFAULT_SITE_CONTENT.heroHeadlineTop,
    heroHeadlineMid: partial.heroHeadlineMid || DEFAULT_SITE_CONTENT.heroHeadlineMid,
    heroHeadlineBottom: partial.heroHeadlineBottom || DEFAULT_SITE_CONTENT.heroHeadlineBottom,
    heroTagline: partial.heroTagline || DEFAULT_SITE_CONTENT.heroTagline,
    contactAddressLine1:
      partial.contactAddressLine1 || DEFAULT_SITE_CONTENT.contactAddressLine1,
    contactAddressLine2:
      partial.contactAddressLine2 || DEFAULT_SITE_CONTENT.contactAddressLine2,
    internationalCountries:
      partial.internationalCountries || DEFAULT_SITE_CONTENT.internationalCountries,
    foundedYear:
      typeof partial.foundedYear === "string" && partial.foundedYear.trim()
        ? partial.foundedYear.trim()
        : DEFAULT_SITE_CONTENT.foundedYear,
    totalPlacementsCount:
      typeof partial.totalPlacementsCount === "number" && Number.isFinite(partial.totalPlacementsCount) && partial.totalPlacementsCount >= 0
        ? Math.round(partial.totalPlacementsCount)
        : DEFAULT_SITE_CONTENT.totalPlacementsCount,
    reviewsOpen:
      typeof partial.reviewsOpen === "boolean"
        ? partial.reviewsOpen
        : DEFAULT_SITE_CONTENT.reviewsOpen,
    stats:
      Array.isArray(partial.stats) && partial.stats.length > 0
        ? partial.stats
        : DEFAULT_SITE_CONTENT.stats,
    targetRoles:
      Array.isArray(partial.targetRoles) && partial.targetRoles.length > 0
        ? partial.targetRoles
        : DEFAULT_SITE_CONTENT.targetRoles,
    faqs:
      Array.isArray(partial.faqs) && partial.faqs.length > 0
        ? partial.faqs
        : DEFAULT_SITE_CONTENT.faqs,
    updatedAt: partial.updatedAt ? toEpochMs(partial.updatedAt) : undefined,
  };
}

let sharedSiteContentUnsub: Unsubscribe | null = null;
let sharedSiteContentValue: SiteContentDoc = DEFAULT_SITE_CONTENT;
let sharedSiteContentHasData = false;
const siteContentSubscribers = new Set<(content: SiteContentDoc) => void>();

export function subscribeSiteContent(
  onData: (content: SiteContentDoc) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData(DEFAULT_SITE_CONTENT);
    return () => {};
  }

  siteContentSubscribers.add(onData);
  if (sharedSiteContentHasData) {
    onData(sharedSiteContentValue);
  }

  if (!sharedSiteContentUnsub) {
    const path = `${SITE_CONTENT_COL}/${DEFAULT_SITE_CONTENT_DOC_ID}`;
    sharedSiteContentUnsub = onSnapshot(
      doc(db, SITE_CONTENT_COL, DEFAULT_SITE_CONTENT_DOC_ID),
      (snap) => {
        sharedSiteContentHasData = true;
        sharedSiteContentValue = snap.exists()
          ? mergeSiteContent(snap.data() as Partial<SiteContentDoc>)
          : DEFAULT_SITE_CONTENT;
        siteContentSubscribers.forEach((cb) => cb(sharedSiteContentValue));
      },
      (err) => {
        const code = (err as { code?: string } | null)?.code ?? "";
        if (code === "permission-denied") {
          try {
            handleFirestoreError(err, OperationType.GET, path);
          } catch {
            // Public site degrades cleanly to default marketing content
          }
        }
        sharedSiteContentHasData = true;
        sharedSiteContentValue = DEFAULT_SITE_CONTENT;
        siteContentSubscribers.forEach((cb) => cb(sharedSiteContentValue));
      },
    );
  }

  return () => {
    siteContentSubscribers.delete(onData);
    if (siteContentSubscribers.size === 0 && sharedSiteContentUnsub) {
      sharedSiteContentUnsub();
      sharedSiteContentUnsub = null;
    }
  };
}

export async function saveSiteContentDoc(content: SiteContentDoc): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const path = `${SITE_CONTENT_COL}/${DEFAULT_SITE_CONTENT_DOC_ID}`;
  try {
    await setDoc(doc(db, SITE_CONTENT_COL, DEFAULT_SITE_CONTENT_DOC_ID), {
      heroEyebrow: clampStr(content.heroEyebrow, 200),
      heroHeadlineTop: clampStr(content.heroHeadlineTop, 160),
      heroHeadlineMid: clampStr(content.heroHeadlineMid, 160),
      heroHeadlineBottom: clampStr(content.heroHeadlineBottom, 160),
      heroTagline: clampStr(content.heroTagline, 600),
      contactAddressLine1: clampStr(content.contactAddressLine1, 200),
      contactAddressLine2: clampStr(content.contactAddressLine2, 200),
      internationalCountries: clampStr(content.internationalCountries, 400),
      foundedYear: clampStr(content.foundedYear || DEFAULT_SITE_CONTENT.foundedYear, 12),
      totalPlacementsCount: Math.max(
        0,
        Math.min(10000000, Math.round(Number(content.totalPlacementsCount) || 0)),
      ),
      reviewsOpen: content.reviewsOpen !== false,
      stats: Array.isArray(content.stats) ? content.stats.slice(0, 10) : [],
      targetRoles: clampStrList(content.targetRoles, 50, 160),
      faqs: Array.isArray(content.faqs) ? content.faqs.slice(0, 50) : [],
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function getMergedTickerItems(placements: readonly PlacementRecord[]): ActivityTickerItem[] {
  const dynamicItems: ActivityTickerItem[] = placements.slice(0, 6).map((p) => ({
    label: "New Placement:",
    detail: `${p.role} at ${p.company}${p.location ? ` · ${p.location}` : ""}`,
    timeAgo: p.placedDate || "Recent",
  }));
  return [...dynamicItems, ...liveActivityItems];
}

// ---------------------------------------------------------------------------
// Site Images Collection & Firebase Storage Uploads
// ---------------------------------------------------------------------------
function normalizeSiteImageDoc(id: string, raw: Partial<SiteImage>): SiteImage {
  const rawCat = raw.category as SiteImageCategory | undefined;
  const category: SiteImageCategory =
    rawCat && VALID_SITE_IMAGE_CATS.has(rawCat) ? rawCat : "gallery";
  const source: SiteImageSource = raw.source === "upload" ? "upload" : "link";
  return {
    id,
    url: sanitizeExternalUrl(raw.url) || "",
    source,
    category,
    altText: clampStr(raw.altText || "Piers Fisher Agency", 300),
    placement: clampStr(raw.placement ?? "", 120),
    active: raw.active !== false,
    sortOrder:
      typeof raw.sortOrder === "number" && Number.isFinite(raw.sortOrder)
        ? Math.max(0, Math.min(100000, Math.round(raw.sortOrder)))
        : 0,
    storagePath: clampStr(raw.storagePath ?? "", 400),
    createdAt: toEpochMs(raw.createdAt),
    updatedAt: raw.updatedAt ? toEpochMs(raw.updatedAt) : undefined,
  };
}

let sharedSiteImagesUnsub: Unsubscribe | null = null;
let sharedSiteImagesValue: SiteImage[] = [];
let sharedSiteImagesHasData = false;
const siteImagesSubscribers = new Set<(images: SiteImage[]) => void>();

export function getCachedActiveSiteImages(): SiteImage[] {
  return sharedSiteImagesValue.filter((img) => img.active && Boolean(img.url));
}

export function subscribeSiteImages(
  onData: (images: SiteImage[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }

  siteImagesSubscribers.add(onData);
  if (sharedSiteImagesHasData) {
    onData(sharedSiteImagesValue);
  }

  if (!sharedSiteImagesUnsub) {
    const q = query(
      collection(db, SITE_IMAGES_COL),
      orderBy("sortOrder", "asc"),
      limit(SITE_IMAGES_LIMIT),
    );
    sharedSiteImagesUnsub = onSnapshot(
      q,
      (snapshot) => {
        sharedSiteImagesHasData = true;
        sharedSiteImagesValue = snapshot.docs
          .map((d) => normalizeSiteImageDoc(d.id, d.data() as Partial<SiteImage>))
          .filter((img) => Boolean(img.url))
          .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt - a.createdAt);
        siteImagesSubscribers.forEach((cb) => cb(sharedSiteImagesValue));
      },
      (err) => {
        const code = (err as { code?: string } | null)?.code ?? "";
        if (code === "permission-denied") {
          try {
            handleFirestoreError(err, OperationType.LIST, SITE_IMAGES_COL);
          } catch (wrapped) {
            onError?.(wrapped);
          }
        } else {
          onError?.(err);
        }
        sharedSiteImagesHasData = true;
        sharedSiteImagesValue = [];
        siteImagesSubscribers.forEach((cb) => cb(sharedSiteImagesValue));
      },
    );
  }

  return () => {
    siteImagesSubscribers.delete(onData);
    if (siteImagesSubscribers.size === 0 && sharedSiteImagesUnsub) {
      sharedSiteImagesUnsub();
      sharedSiteImagesUnsub = null;
      sharedSiteImagesHasData = false;
    }
  };
}

async function uploadImageToFolder(
  folder: "siteImages" | "jobImages" | "logos" | "reviewPhotos",
  file: Blob,
  fileName: string,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string }> {
  if (!storage) {
    throw new Error("Image storage is unavailable right now. Please try again later.");
  }
  const check = await validateImageFileBytes(file, MAX_UPLOAD_BYTES);
  if (!check.valid || !check.contentType) {
    throw new Error(check.error || "Only JPG, PNG, and WebP images up to 5 MB are allowed.");
  }

  const safeName = sanitizeStorageFileName(fileName || "image.jpg");
  const uploadId = generateRandomUploadId();
  const storagePath = `${folder}/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: check.contentType,
  });
  onTask?.(task);

  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      reject,
      () => resolve(),
    );
  });

  const url = await getDownloadURL(task.snapshot.ref);
  return { url, path: storagePath };
}

export async function uploadSiteImageFile(
  file: Blob,
  fileName: string,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string }> {
  return uploadImageToFolder("siteImages", file, fileName, onProgress, onTask);
}

export async function uploadJobImageFile(
  file: Blob,
  fileName: string,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string }> {
  return uploadImageToFolder("jobImages", file, fileName, onProgress, onTask);
}

export async function uploadCompanyLogoFile(
  file: Blob,
  fileName: string,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string }> {
  return uploadImageToFolder("logos", file, fileName, onProgress, onTask);
}

export async function addSiteImageDoc(
  payload: Omit<SiteImage, "id" | "createdAt" | "updatedAt" | "source">,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const safeUrl = sanitizeExternalUrl(payload.url);
  if (!safeUrl || !payload.storagePath) {
    throw new Error("Images must be uploaded from your device.");
  }
  const altText = clampStr(payload.altText, 300);
  if (!altText) {
    throw new Error("Alt text is required before saving an image.");
  }
  const docPayload: Record<string, unknown> = {
    url: safeUrl,
    source: "upload",
    category: VALID_SITE_IMAGE_CATS.has(payload.category) ? payload.category : "gallery",
    altText,
    placement: clampStr(payload.placement ?? "", 120),
    active: payload.active !== false,
    sortOrder: Math.max(0, Math.min(100000, Math.round(payload.sortOrder || 0))),
    storagePath: clampStr(payload.storagePath, 400),
    createdAt: serverTimestamp(),
  };
  try {
    const created = await addDoc(collection(db, SITE_IMAGES_COL), docPayload);
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, SITE_IMAGES_COL);
  }
}

export async function replaceSiteImageWithUploadDoc(
  existing: Pick<SiteImage, "id" | "storagePath">,
  replacement: { url: string; storagePath: string },
): Promise<void> {
  if (!db) throw new Error("Firebase is not configured.");
  const path = `${SITE_IMAGES_COL}/${existing.id}`;
  try {
    await updateDoc(doc(db, SITE_IMAGES_COL, existing.id), {
      url: replacement.url,
      source: "upload",
      storagePath: clampStr(replacement.storagePath, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
  if (existing.storagePath && existing.storagePath !== replacement.storagePath && storage) {
    try {
      await deleteObject(ref(storage, existing.storagePath));
    } catch {
      // Non-owner or missing old object
    }
  }
}

export async function updateSiteImageDoc(
  id: string,
  fields: Partial<Pick<SiteImage, "altText" | "category" | "placement" | "active" | "sortOrder">>,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.altText !== undefined) payload.altText = clampStr(fields.altText, 300);
  if (fields.category !== undefined && VALID_SITE_IMAGE_CATS.has(fields.category)) {
    payload.category = fields.category;
  }
  if (fields.placement !== undefined) payload.placement = clampStr(fields.placement, 120);
  if (fields.active !== undefined) payload.active = Boolean(fields.active);
  if (fields.sortOrder !== undefined) {
    payload.sortOrder = Math.max(0, Math.min(100000, Math.round(fields.sortOrder)));
  }
  const path = `${SITE_IMAGES_COL}/${id}`;
  try {
    await updateDoc(doc(db, SITE_IMAGES_COL, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSiteImageDoc(
  img: Pick<SiteImage, "id" | "source" | "storagePath">,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  if (img.storagePath && storage) {
    try {
      await deleteObject(ref(storage, img.storagePath));
    } catch {
      // Ignore missing Storage object during cleanup
    }
  }
  const path = `${SITE_IMAGES_COL}/${img.id}`;
  try {
    await deleteDoc(doc(db, SITE_IMAGES_COL, img.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function bulkSetSiteImagesActiveDoc(
  ids: readonly string[],
  active: boolean,
): Promise<void> {
  if (!db || ids.length === 0) return;
  const batch = writeBatch(db);
  for (const id of ids) {
    batch.update(doc(db, SITE_IMAGES_COL, id), {
      active,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, SITE_IMAGES_COL);
  }
}

export async function bulkDeleteSiteImagesDoc(
  images: ReadonlyArray<Pick<SiteImage, "id" | "source" | "storagePath">>,
): Promise<void> {
  if (!db || images.length === 0) return;
  if (storage) {
    await Promise.allSettled(
      images
        .filter((img) => img.source === "upload" && img.storagePath)
        .map((img) => deleteObject(ref(storage!, img.storagePath!))),
    );
  }
  const batch = writeBatch(db);
  for (const img of images) {
    batch.delete(doc(db, SITE_IMAGES_COL, img.id));
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, SITE_IMAGES_COL);
  }
}

export async function reorderSiteImagesDoc(
  orderedIds: readonly string[],
): Promise<void> {
  if (!db || orderedIds.length === 0) return;
  const database = db;
  const batch = writeBatch(database);
  orderedIds.forEach((id, idx) => {
    batch.update(doc(database, SITE_IMAGES_COL, id), {
      sortOrder: idx,
      updatedAt: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, SITE_IMAGES_COL);
  }
}

// ---------------------------------------------------------------------------
// Immutable Admin Audit Log
// ---------------------------------------------------------------------------
export async function logAuditEvent(params: {
  actor: User | null;
  actorName?: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  entityLabel: string;
  details?: string;
}): Promise<void> {
  if (!db || !params.actor || !params.actor.email) return;
  try {
    await addDoc(collection(db, AUDIT_LOG_COL), {
      actorUid: clampStr(params.actor.uid, 128),
      actorName: clampStr(params.actorName || params.actor.displayName || params.actor.email, 160),
      actorEmail: clampStr(params.actor.email, 200),
      action: clampStr(params.action, 120),
      entityType: params.entityType,
      entityId: clampStr(params.entityId, 128),
      entityLabel: clampStr(params.entityLabel, 240),
      details: clampStr(params.details ?? "", 600),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit logging must not block primary admin workflow if transiently offline
  }
}

export function subscribeAuditLogs(
  onData: (items: AuditLogEntry[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, AUDIT_LOG_COL),
    orderBy("createdAt", "desc"),
    limit(AUDIT_LOG_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          actorUid: String(raw.actorUid ?? ""),
          actorName: String(raw.actorName ?? ""),
          actorEmail: String(raw.actorEmail ?? ""),
          action: String(raw.action ?? ""),
          entityType: (raw.entityType as AuditEntityType) ?? "job",
          entityId: String(raw.entityId ?? ""),
          entityLabel: String(raw.entityLabel ?? ""),
          details: String(raw.details ?? ""),
          createdAt: toEpochMs(raw.createdAt),
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, AUDIT_LOG_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

// ---------------------------------------------------------------------------
// Reviews Collection (moderated) & Admin-Only Review Contacts (PII isolated)
// ---------------------------------------------------------------------------
function normalizeReviewDoc(id: string, raw: Record<string, unknown>): Review {
  const rawRating = Number(raw.rating ?? 5);
  const rating = (
    Number.isFinite(rawRating)
      ? Math.min(5, Math.max(1, Math.round(rawRating)))
      : 5
  ) as 1 | 2 | 3 | 4 | 5;
  const rawType = raw.type === "candidate" ? "candidate" : "employer";
  const rawStatus: ReviewStatus =
    raw.status === "approved" || raw.status === "rejected" ? raw.status : "pending";
  const rawOrigin: ReviewOrigin = raw.origin === "collected" ? "collected" : "website";
  const name = clampStr(raw.name ?? "", 120);
  const displayName = clampStr(raw.displayName ?? name, 120) || name;
  const createdAt = toEpochMs(raw.createdAt);
  const updatedAt = raw.updatedAt ? toEpochMs(raw.updatedAt) : createdAt;
  return {
    id,
    name,
    displayName,
    type: rawType as ReviewType,
    jobTitle: clampStr(raw.jobTitle ?? raw.role ?? "", 120),
    role: clampStr(raw.role ?? raw.jobTitle ?? "", 120),
    company: clampStr(raw.company ?? "", 120),
    location: clampStr(raw.location ?? "", 160),
    rating,
    title: clampStr(raw.title ?? "", 120),
    text: clampStr(raw.text ?? "", REVIEW_TEXT_MAX),
    photoUrl: sanitizeExternalUrl(typeof raw.photoUrl === "string" ? raw.photoUrl : "") || "",
    photoStoragePath: clampStr(raw.photoStoragePath ?? "", 400),
    status: rawStatus,
    origin: rawOrigin,
    verified: raw.verified === true,
    featured: raw.featured === true,
    edited: raw.edited === true,
    sample: raw.sample === true,
    date: clampStr(raw.date ?? "", 40),
    createdAt,
    updatedAt,
  };
}

export function subscribeApprovedReviews(
  onData: (reviews: Review[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, REVIEWS_COL),
    where("status", "==", "approved"),
    where("sample", "==", false),
    limit(PUBLIC_REVIEWS_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => normalizeReviewDoc(d.id, d.data() as Record<string, unknown>))
        .filter((r) => r.status === "approved" && r.sample !== true)
        .sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt - a.createdAt);
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, REVIEWS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
      onData([]);
    },
  );
}

export function subscribeAllReviewsAdmin(
  onData: (reviews: Review[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, REVIEWS_COL),
    orderBy("createdAt", "desc"),
    limit(ADMIN_REVIEWS_LIMIT),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) =>
        normalizeReviewDoc(d.id, d.data() as Record<string, unknown>),
      );
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, REVIEWS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export function subscribeReviewContactsAdmin(
  onData: (contactsByReviewId: Record<string, ReviewContact>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    onData({});
    return () => {};
  }
  const q = query(collection(db, REVIEW_CONTACTS_COL), limit(ADMIN_REVIEWS_LIMIT));
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, ReviewContact> = {};
      snapshot.docs.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const reviewId = clampStr(raw.reviewId ?? d.id, 128);
        const email = clampStr(raw.email ?? "", 200);
        if (email) {
          map[reviewId] = {
            id: d.id,
            reviewId,
            email,
            createdAt: toEpochMs(raw.createdAt),
          };
        }
      });
      onData(map);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, REVIEW_CONTACTS_COL);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    },
  );
}

export async function uploadReviewPhotoFile(
  file: Blob,
  fileName: string,
  onProgress?: (percent: number) => void,
  onTask?: (task: UploadTask) => void,
): Promise<{ url: string; path: string }> {
  return uploadImageToFolder("reviewPhotos", file, fileName || "reviewer-photo.jpg", onProgress, onTask);
}

export interface SubmitPublicReviewInput {
  readonly name: string;
  readonly displayName: string;
  readonly type: ReviewType;
  readonly jobTitle?: string;
  readonly company?: string;
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly title?: string;
  readonly text: string;
  readonly photoUrl?: string;
  readonly photoStoragePath?: string;
  readonly privateEmail?: string;
  readonly website?: string;
}

export async function submitPublicReviewDoc(
  input: SubmitPublicReviewInput,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  if (input.website && input.website.trim().length > 0) {
    throw new Error("Submission could not be processed.");
  }
  const safePhotoUrl = input.photoUrl ? sanitizeExternalUrl(input.photoUrl) : "";
  const docPayload: Record<string, unknown> = {
    name: clampStr(input.name, 120),
    displayName: clampStr(input.displayName || input.name, 120),
    type: input.type === "candidate" ? "candidate" : "employer",
    jobTitle: clampStr(input.jobTitle ?? "", 120),
    company: clampStr(input.company ?? "", 120),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    title: clampStr(input.title ?? "", 120),
    text: clampStr(input.text, REVIEW_TEXT_MAX),
    photoUrl: safePhotoUrl,
    photoStoragePath: clampStr(input.photoStoragePath ?? "", 400),
    status: "pending",
    origin: "website",
    verified: true,
    featured: false,
    edited: false,
    sample: false,
    date: new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
    website: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let reviewId = "";
  try {
    const created = await addDoc(collection(db, REVIEWS_COL), docPayload);
    reviewId = created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, REVIEWS_COL);
  }

  const email = (input.privateEmail ?? "").trim();
  if (email && reviewId) {
    try {
      await setDoc(doc(db, REVIEW_CONTACTS_COL, reviewId), {
        reviewId,
        email: clampStr(email, 200),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Do not fail the already-saved review if optional contact save fails
    }
  }
  return reviewId;
}

export async function addAdminReviewDoc(input: {
  name: string;
  displayName?: string;
  type: ReviewType;
  jobTitle?: string;
  company?: string;
  location?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  title?: string;
  text: string;
  date?: string;
  featured?: boolean;
  privateEmail?: string;
}): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const name = clampStr(input.name, 120);
  const displayName = clampStr(input.displayName || name, 120);
  const cleanText = clampStr(input.text, REVIEW_TEXT_MAX);
  if (cleanText.length < 10) {
    throw new Error("Review text must be at least 10 characters.");
  }
  const dateLabel =
    clampStr(input.date ?? "", 40) ||
    new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const docPayload: Record<string, unknown> = {
    name,
    displayName,
    type: input.type === "candidate" ? "candidate" : "employer",
    jobTitle: clampStr(input.jobTitle ?? "", 120),
    company: clampStr(input.company ?? "", 120),
    location: clampStr(input.location ?? "", 160),
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    title: clampStr(input.title ?? "", 120),
    text: cleanText,
    photoUrl: "",
    photoStoragePath: "",
    status: "approved",
    origin: "collected",
    verified: false,
    featured: Boolean(input.featured),
    edited: false,
    sample: false,
    date: dateLabel,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  let reviewId = "";
  try {
    const created = await addDoc(collection(db, REVIEWS_COL), docPayload);
    reviewId = created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, REVIEWS_COL);
  }

  const email = (input.privateEmail ?? "").trim();
  if (email && reviewId) {
    try {
      await setDoc(doc(db, REVIEW_CONTACTS_COL, reviewId), {
        reviewId,
        email: clampStr(email, 200),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Ignore optional email write issue
    }
  }
  return reviewId;
}

export async function bulkImportReviewsDoc(
  rows: ReadonlyArray<{
    name: string;
    displayName: string;
    type: ReviewType;
    jobTitle: string;
    company: string;
    rating: 1 | 2 | 3 | 4 | 5;
    title: string;
    text: string;
    date: string;
  }>,
): Promise<number> {
  if (!db || rows.length === 0) return 0;
  let total = 0;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const r of chunk) {
      const refDoc = doc(collection(db, REVIEWS_COL));
      batch.set(refDoc, {
        name: clampStr(r.name, 120),
        displayName: clampStr(r.displayName || r.name, 120),
        type: r.type === "candidate" ? "candidate" : "employer",
        jobTitle: clampStr(r.jobTitle, 120),
        company: clampStr(r.company, 120),
        rating: Math.min(5, Math.max(1, Math.round(r.rating))),
        title: clampStr(r.title, 120),
        text: clampStr(r.text, REVIEW_TEXT_MAX),
        photoUrl: "",
        photoStoragePath: "",
        status: "approved",
        origin: "collected",
        verified: false,
        featured: false,
        edited: false,
        sample: false,
        date:
          clampStr(r.date, 40) ||
          new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      total += 1;
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, REVIEWS_COL);
    }
  }
  return total;
}

export async function updateReviewAdminDoc(
  id: string,
  fields: Partial<
    Pick<
      Review,
      "status" | "featured" | "edited" | "displayName" | "title" | "text" | "jobTitle" | "company" | "rating" | "type"
    >
  >,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (fields.status !== undefined) payload.status = fields.status;
  if (fields.featured !== undefined) payload.featured = Boolean(fields.featured);
  if (fields.edited !== undefined) payload.edited = Boolean(fields.edited);
  if (fields.displayName !== undefined) payload.displayName = clampStr(fields.displayName, 120);
  if (fields.title !== undefined) payload.title = clampStr(fields.title, 120);
  if (fields.text !== undefined) payload.text = clampStr(fields.text, REVIEW_TEXT_MAX);
  if (fields.jobTitle !== undefined) payload.jobTitle = clampStr(fields.jobTitle, 120);
  if (fields.company !== undefined) payload.company = clampStr(fields.company, 120);
  if (fields.type !== undefined) payload.type = fields.type === "candidate" ? "candidate" : "employer";
  if (fields.rating !== undefined) payload.rating = Math.min(5, Math.max(1, Math.round(fields.rating)));

  const path = `${REVIEWS_COL}/${id}`;
  try {
    await updateDoc(doc(db, REVIEWS_COL, id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReviewAdminDoc(
  review: Pick<Review, "id" | "photoStoragePath">,
): Promise<void> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  if (review.photoStoragePath && storage) {
    try {
      await deleteObject(ref(storage, review.photoStoragePath));
    } catch {
      // Ignore missing Storage object during cleanup
    }
  }
  try {
    await deleteDoc(doc(db, REVIEW_CONTACTS_COL, review.id));
  } catch {
    // Contact doc may not exist if reviewer left email blank
  }
  const path = `${REVIEWS_COL}/${review.id}`;
  try {
    await deleteDoc(doc(db, REVIEWS_COL, review.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteAllSampleReviewsDoc(sampleIds: readonly string[]): Promise<number> {
  if (!db || sampleIds.length === 0) return 0;
  let count = 0;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < sampleIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const chunk = sampleIds.slice(i, i + CHUNK_SIZE);
    for (const id of chunk) {
      batch.delete(doc(db, REVIEWS_COL, id));
      count += 1;
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, REVIEWS_COL);
    }
  }
  return count;
}
