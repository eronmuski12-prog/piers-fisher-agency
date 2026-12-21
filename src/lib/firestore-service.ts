import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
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
} from "firebase/storage";
import type { User } from "firebase/auth";
import { DEFAULT_SITE_CONTENT } from "../data/site-defaults";
import { extraJobs, jobs as localSeedJobs } from "../data/jobs";
import { liveActivityItems, REVIEW_PHOTO_MAX_BYTES, REVIEW_TEXT_MAX } from "../data/reviews";
import type {
  ActivityTickerItem,
  AuditEntityType,
  AuditLogEntry,
  Job,
  JobApplicationRecord,
  JobStatus,
  MessageRecord,
  PlacementRecord,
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
  ADMIN_UID,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  DEFAULT_SITE_CONTENT_DOC_ID,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  storage,
} from "./firebase";

const JOBS_COL = "jobs";
const APPLICATIONS_COL = "applications";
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

const VALID_JOB_STATUSES = new Set<JobStatus>(["open", "filled", "on_hold", "closed"]);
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

export function normalizeJobDoc(id: string, raw: Partial<Job>): Job {
  const company = (raw.companyName || raw.company || "Confidential Client").trim();
  const salaryMin = typeof raw.salaryMin === "number" && Number.isFinite(raw.salaryMin) ? Math.max(0, raw.salaryMin) : 0;
  const salaryMax = typeof raw.salaryMax === "number" && Number.isFinite(raw.salaryMax) ? Math.max(0, raw.salaryMax) : salaryMin;
  const salaryUnit = raw.salaryUnit === "hour" ? "hour" : "year";
  const formatUsd = (n: number): string => `$${Math.round(n).toLocaleString("en-US")}`;
  const defaultSalaryLabel =
    salaryUnit === "hour"
      ? `${formatUsd(salaryMin)} – ${formatUsd(salaryMax)} / hr`
      : `${formatUsd(salaryMin)} – ${formatUsd(salaryMax)}`;

  const reqs = Array.isArray(raw.requiredQualifications)
    ? raw.requiredQualifications
    : Array.isArray(raw.requirements)
      ? raw.requirements
      : [];

  const rawStatus = raw.status as JobStatus | undefined;
  const status: JobStatus = rawStatus && VALID_JOB_STATUSES.has(rawStatus) ? rawStatus : "open";

  return {
    id,
    title: clampStr(raw.title || "Untitled Role", 200),
    company: clampStr(company, 200),
    companyName: clampStr(company, 200),
    companyOverview: clampStr(raw.companyOverview ?? "", 3000),
    companyLogoUrl: clampStr(raw.companyLogoUrl ?? "", 600),
    industry: raw.industry ?? "Financial Services",
    location: clampStr(raw.location || "Remote (US)", 200),
    region: raw.region === "International" ? "International" : "US",
    type: raw.type ?? "Executive Search",
    employmentType: clampStr(raw.employmentType ?? raw.type ?? "Full-time", 100),
    workMode: raw.workMode ?? "Remote",
    salaryMin,
    salaryMax,
    salaryCurrency: clampStr(raw.salaryCurrency || "USD", 12),
    salaryUnit,
    salaryNote: clampStr(raw.salaryNote ?? "", 300),
    salaryLabel: clampStr(raw.salaryLabel || defaultSalaryLabel, 160),
    postedDate: clampStr(raw.postedDate || new Date().toISOString().slice(0, 10), 40),
    applicationDeadline: clampStr(raw.applicationDeadline ?? "", 40),
    urgency: raw.urgency ?? "Standard",
    status,
    filledAt: raw.filledAt ? toEpochMs(raw.filledAt, 0) || null : null,
    filledNote: clampStr(raw.filledNote ?? "", 600),
    placementId: clampStr(raw.placementId ?? "", 128),
    archived: Boolean(raw.archived),
    archivedAt: raw.archivedAt ? toEpochMs(raw.archivedAt, 0) || null : null,
    featured: Boolean(raw.featured),
    imageKey: clampStr(raw.imageKey ?? "boardroom", 80),
    jobImageUrl: clampStr(raw.jobImageUrl ?? "", 600),
    summary: clampStr(raw.summary ?? raw.roleOverview ?? "", 5000),
    roleOverview: clampStr(raw.roleOverview ?? raw.summary ?? "", 5000),
    responsibilities: clampStrList(raw.responsibilities, 40),
    requirements: clampStrList(reqs, 40),
    requiredQualifications: clampStrList(reqs, 40),
    requiredExperience: clampStrList(raw.requiredExperience, 40),
    preferredQualifications: clampStrList(raw.preferredQualifications, 40),
    competenciesExpected: clampStrList(raw.competenciesExpected, 40),
    sample: Boolean(raw.sample),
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
    ...rest
  } = normalized;
  return {
    ...rest,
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
}

/**
 * Checks if the signed-in Firebase Auth user is authorized as admin:
 * verified bootstrapped admin email, configured VITE_FIREBASE_ADMIN_UID,
 * OR existing /admins/{uid} document. Never treats "any signed-in user" as admin.
 */
export async function verifyAdminAccess(user: User | null): Promise<boolean> {
  if (!user) {
    return false;
  }
  if (
    user.emailVerified === true &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  ) {
    return true;
  }
  if (ADMIN_UID && user.uid === ADMIN_UID) {
    return true;
  }
  if (!db) {
    return false;
  }
  try {
    const snap = await getDoc(doc(db, ADMINS_COL, user.uid));
    return snap.exists();
  } catch {
    return false;
  }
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

  const q = query(
    collection(db, JOBS_COL),
    orderBy("postedDate", "desc"),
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
        .filter((job) => !job.archived);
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
): Promise<{ url: string; path: string; contentType: string; size: number; fileName: string }> {
  if (!storage) {
    throw new Error("Resume storage is not active on this plan. Submit without a file and email your resume directly.");
  }
  const safeName = sanitizeStorageFileName(file.name);
  const uploadId = generateRandomUploadId();
  const storagePath = `resumes/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);

  const lower = file.name.toLowerCase();
  const resolvedType =
    file.type &&
    [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ].includes(file.type)
      ? file.type
      : lower.endsWith(".pdf")
        ? "application/pdf"
        : lower.endsWith(".doc")
          ? "application/msword"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  const task = uploadBytesResumable(storageRef, file, {
    contentType: resolvedType,
  });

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
    contentType: resolvedType,
    size: file.size,
    fileName: file.name,
  };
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
    const created = await addDoc(collection(db, APPLICATIONS_COL), basePayload);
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
    const created = await addDoc(collection(db, MESSAGES_COL), firestorePayload);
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
    contactPhone: partial.contactPhone || DEFAULT_SITE_CONTENT.contactPhone,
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
      contactPhone: clampStr(content.contactPhone, 60),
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

export async function uploadSiteImageFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; path: string }> {
  if (!storage) {
    throw new Error("Firebase Storage is not active in this environment. Paste a web image URL instead.");
  }
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const lower = file.name.toLowerCase();
  const resolvedType = allowedTypes.has(file.type)
    ? file.type
    : lower.endsWith(".png")
      ? "image/png"
      : lower.endsWith(".webp")
        ? "image/webp"
        : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
          ? "image/jpeg"
          : "";
  if (!resolvedType) {
    throw new Error("Only JPG, PNG, and WebP images are allowed.");
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be non-empty and 5 MB or smaller.");
  }

  const safeName = sanitizeStorageFileName(file.name);
  const uploadId = generateRandomUploadId();
  const storagePath = `siteImages/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: resolvedType,
  });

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

export async function addSiteImageDoc(
  payload: Omit<SiteImage, "id" | "createdAt" | "updatedAt">,
): Promise<string> {
  if (!db) {
    throw new Error("Firebase is not configured.");
  }
  const safeUrl = sanitizeExternalUrl(payload.url);
  if (!safeUrl) {
    throw new Error("Please enter a valid http(s) or local image URL.");
  }
  const altText = clampStr(payload.altText, 300);
  if (!altText) {
    throw new Error("Alt text is required before saving an image.");
  }
  const docPayload: Record<string, unknown> = {
    url: safeUrl,
    source: payload.source === "upload" ? "upload" : "link",
    category: VALID_SITE_IMAGE_CATS.has(payload.category) ? payload.category : "gallery",
    altText,
    placement: clampStr(payload.placement ?? "", 120),
    active: payload.active !== false,
    sortOrder: Math.max(0, Math.min(100000, Math.round(payload.sortOrder || 0))),
    createdAt: serverTimestamp(),
  };
  if (payload.storagePath) {
    docPayload.storagePath = clampStr(payload.storagePath, 400);
  }
  try {
    const created = await addDoc(collection(db, SITE_IMAGES_COL), docPayload);
    return created.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, SITE_IMAGES_COL);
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
  if (img.source === "upload" && img.storagePath && storage) {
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

export async function bulkAddSiteImagesDoc(
  items: ReadonlyArray<{ url: string; category: SiteImageCategory; altText: string; placement?: string; sortOrder: number }>,
): Promise<number> {
  if (!db || items.length === 0) return 0;
  const batch = writeBatch(db);
  let count = 0;
  for (const item of items.slice(0, 50)) {
    const safeUrl = sanitizeExternalUrl(item.url);
    const altText = clampStr(item.altText, 300);
    if (!safeUrl || !altText) continue;
    const newRef = doc(collection(db, SITE_IMAGES_COL));
    batch.set(newRef, {
      url: safeUrl,
      source: "link",
      category: VALID_SITE_IMAGE_CATS.has(item.category) ? item.category : "gallery",
      altText,
      placement: clampStr(item.placement ?? "", 120),
      active: true,
      sortOrder: Math.max(0, Math.min(100000, Math.round(item.sortOrder))),
      createdAt: serverTimestamp(),
    });
    count += 1;
  }
  if (count === 0) return 0;
  try {
    await batch.commit();
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, SITE_IMAGES_COL);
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
): Promise<{ url: string; path: string }> {
  if (!storage) {
    throw new Error("Photo upload is unavailable right now. You can submit your review without a photo.");
  }
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const resolvedType = allowedTypes.has(file.type) ? file.type : "image/jpeg";
  if (file.size <= 0 || file.size > REVIEW_PHOTO_MAX_BYTES) {
    throw new Error("Photo must be non-empty and 3 MB or smaller.");
  }
  const safeName = sanitizeStorageFileName(fileName || "reviewer-photo.jpg");
  const uploadId = generateRandomUploadId();
  const storagePath = `reviewPhotos/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: resolvedType,
  });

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
    text: clampStr(input.text, REVIEW_TEXT_MAX),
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
