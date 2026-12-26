import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  calculateCommissionAmountUsd,
  DEFAULT_AFFILIATE_DEALS,
  detectDuplicateReferral,
  generateAffiliateRef,
  isValidAffiliateStatusValue,
  isValidAffiliateTierValue,
  normalizeNewAffiliateInput,
} from "../data/affiliates";
import type {
  AffiliateAccount,
  AffiliateAnnouncement,
  AffiliateApplication,
  AffiliateApplicationStatus,
  AffiliateCommission,
  AffiliateCommissionStatus,
  AffiliateDealsConfig,
  AffiliateMessage,
  AffiliateNotificationPrefs,
  AffiliateReferral,
  AffiliateReferralNote,
  AffiliateReferralStatus,
  AffiliateResource,
  AffiliateStatus,
  AffiliateTier,
  Job,
} from "../types";
import { validateDocumentFileBytes } from "../utils/validation";
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
  withSecondaryAuthUser,
} from "./firebase";

const DEALS_DOC_ID = "main";
const AFFILIATE_INACTIVITY_MS = 30 * 60 * 1000;
const AFFILIATE_SESSION_KEY = "pf-affiliate-session-uid";

export const AFFILIATE_NOT_ACCOUNT_MSG =
  "This is the affiliate login. This account is not an affiliate account.";
export const AFFILIATE_INACTIVE_MSG =
  "Your account is not active. Please contact the agency through the application form.";

export function setAffiliateSessionMarker(uid: string | null): void {
  try {
    if (uid) {
      sessionStorage.setItem(AFFILIATE_SESSION_KEY, uid);
    } else {
      sessionStorage.removeItem(AFFILIATE_SESSION_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearAffiliateSessionMarker(): void {
  setAffiliateSessionMarker(null);
}

/**
 * Affiliate-only inactivity sign-out timer (completely separate from admin).
 */
export function startAffiliateInactivitySignOut(onTimeout: () => void): () => void {
  let timer = 0;

  const reset = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      clearAffiliateSessionMarker();
      onTimeout();
    }, AFFILIATE_INACTIVITY_MS);
  };

  const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
  events.forEach((evt) => window.addEventListener(evt, reset, { passive: true }));
  reset();

  return () => {
    window.clearTimeout(timer);
    events.forEach((evt) => window.removeEventListener(evt, reset));
  };
}

/**
 * Strictly verifies that the signed-in user owns an affiliates/{uid} document
 * with status === "active". Never inspects /admins or grants admin access.
 */
export async function verifyAffiliateSession(uid: string): Promise<{
  ok: boolean;
  reason: "ok" | "not-affiliate" | "inactive";
  account: AffiliateAccount | null;
}> {
  if (!uid) {
    return { ok: false, reason: "not-affiliate", account: null };
  }
  const account = await fetchAffiliateAccount(uid);
  if (!account) {
    return { ok: false, reason: "not-affiliate", account: null };
  }
  if (account.status !== "active") {
    return { ok: false, reason: "inactive", account: null };
  }
  return { ok: true, reason: "ok", account };
}

function toMillis(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis: unknown }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function toNullableMillis(value: unknown): number | null {
  if (value == null) return null;
  return toMillis(value);
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "document.pdf";
}

function randomUploadId(): string {
  const arr =
    typeof crypto !== "undefined" && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(3))
      : [Date.now(), Math.floor(Math.random() * 1e9), Math.floor(Math.random() * 1e9)];
  return Array.from(arr, (n) => n.toString(36)).join("").slice(0, 24);
}

// ---------------------------------------------------------------------------
// Deals & Terms
// ---------------------------------------------------------------------------

export async function fetchPublicAffiliateDeals(): Promise<AffiliateDealsConfig | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "affiliateDeals", DEALS_DOC_ID));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<AffiliateDealsConfig>;
    if (data.showPublicly !== true) return null;
    return normalizeDealsDoc(data);
  } catch {
    // Public read is denied by rules when showPublicly == false; gracefully hide deals section.
    return null;
  }
}

export async function fetchAffiliateDeals(): Promise<AffiliateDealsConfig> {
  if (!db) return DEFAULT_AFFILIATE_DEALS;
  try {
    const snap = await getDoc(doc(db, "affiliateDeals", DEALS_DOC_ID));
    if (!snap.exists()) return DEFAULT_AFFILIATE_DEALS;
    return normalizeDealsDoc(snap.data() as Partial<AffiliateDealsConfig>);
  } catch {
    return DEFAULT_AFFILIATE_DEALS;
  }
}

function normalizeDealsDoc(data: Partial<AffiliateDealsConfig>): AffiliateDealsConfig {
  return {
    showPublicly: data.showPublicly === true,
    isExampleSeed: data.isExampleSeed === true,
    candidateReferralPct:
      typeof data.candidateReferralPct === "number"
        ? data.candidateReferralPct
        : DEFAULT_AFFILIATE_DEALS.candidateReferralPct,
    clientReferralPct:
      typeof data.clientReferralPct === "number"
        ? data.clientReferralPct
        : DEFAULT_AFFILIATE_DEALS.clientReferralPct,
    coRecruitingByTier: {
      Partner:
        typeof data.coRecruitingByTier?.Partner === "number"
          ? data.coRecruitingByTier.Partner
          : DEFAULT_AFFILIATE_DEALS.coRecruitingByTier.Partner,
      "Senior Partner":
        typeof data.coRecruitingByTier?.["Senior Partner"] === "number"
          ? data.coRecruitingByTier["Senior Partner"]
          : DEFAULT_AFFILIATE_DEALS.coRecruitingByTier["Senior Partner"],
      Preferred:
        typeof data.coRecruitingByTier?.Preferred === "number"
          ? data.coRecruitingByTier.Preferred
          : DEFAULT_AFFILIATE_DEALS.coRecruitingByTier.Preferred,
    },
    tierBonuses: Array.isArray(data.tierBonuses) && data.tierBonuses.length > 0
      ? data.tierBonuses
      : DEFAULT_AFFILIATE_DEALS.tierBonuses,
    deals: Array.isArray(data.deals) && data.deals.length > 0
      ? data.deals
      : DEFAULT_AFFILIATE_DEALS.deals,
    paymentConditions:
      typeof data.paymentConditions === "string"
        ? data.paymentConditions
        : DEFAULT_AFFILIATE_DEALS.paymentConditions,
    disclaimer:
      typeof data.disclaimer === "string"
        ? data.disclaimer
        : DEFAULT_AFFILIATE_DEALS.disclaimer,
    updatedAt: data.updatedAt ? toMillis(data.updatedAt) : undefined,
  };
}

export async function saveAffiliateDeals(config: AffiliateDealsConfig): Promise<void> {
  if (!db) throw new Error("Database is unavailable.");
  const path = `affiliateDeals/${DEALS_DOC_ID}`;
  try {
    await setDoc(doc(db, "affiliateDeals", DEALS_DOC_ID), {
      showPublicly: config.showPublicly === true,
      isExampleSeed: config.isExampleSeed === true,
      candidateReferralPct: Number(config.candidateReferralPct) || 0,
      clientReferralPct: Number(config.clientReferralPct) || 0,
      coRecruitingByTier: {
        Partner: Number(config.coRecruitingByTier.Partner) || 0,
        "Senior Partner": Number(config.coRecruitingByTier["Senior Partner"]) || 0,
        Preferred: Number(config.coRecruitingByTier.Preferred) || 0,
      },
      tierBonuses: config.tierBonuses.slice(0, 10),
      deals: config.deals.slice(0, 15),
      paymentConditions: config.paymentConditions.slice(0, 4000),
      disclaimer: config.disclaimer.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Public Affiliate Applications
// ---------------------------------------------------------------------------

export async function uploadAffiliateApplicationDoc(file: File): Promise<{
  url: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storagePath: string;
}> {
  if (!storage) throw new Error("File storage is unavailable right now.");
  const check = await validateDocumentFileBytes(file, 5 * 1024 * 1024);
  if (!check.valid || !check.contentType) {
    throw new Error(check.error || "Upload a valid PDF, DOC, or DOCX file (max 5 MB).");
  }
  const safeName = sanitizeFileName(file.name);
  const uploadId = randomUploadId();
  const storagePath = `affiliateApplicationDocs/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: check.contentType });
  const url = await getDownloadURL(storageRef);
  return {
    url,
    fileName: file.name.slice(0, 260),
    contentType: check.contentType,
    sizeBytes: file.size,
    storagePath,
  };
}

export async function submitAffiliateApplication(input: {
  fullName: string;
  company: string;
  country: string;
  region: string;
  yearsRecruiting: string;
  industries: string[];
  industryOther?: string;
  recruitingRegions: string[];
  typicalRoles: string;
  candidateNetworkSize: string;
  clientRelationshipsSize: string;
  websiteUrl?: string;
  profileDoc?: {
    url: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storagePath: string;
  } | null;
  hearAboutUs: string;
  message: string;
  contactEmail: string;
  contactPhone?: string;
  consentConfirmed: boolean;
  signature: string;
  website?: string;
}): Promise<{ id: string; referenceNumber: string }> {
  if (!db) throw new Error("Application service is temporarily unavailable.");
  const referenceNumber = generateAffiliateRef("AFF");
  const payload: Record<string, unknown> = {
    referenceNumber,
    status: "new",
    read: false,
    fullName: input.fullName.trim().slice(0, 160),
    company: input.company.trim().slice(0, 200),
    country: input.country.trim().slice(0, 120),
    region: input.region.trim().slice(0, 160),
    yearsRecruiting: input.yearsRecruiting.trim().slice(0, 80),
    industries: input.industries.slice(0, 20),
    recruitingRegions: input.recruitingRegions.slice(0, 20),
    typicalRoles: input.typicalRoles.trim().slice(0, 600),
    candidateNetworkSize: input.candidateNetworkSize.trim().slice(0, 80),
    clientRelationshipsSize: input.clientRelationshipsSize.trim().slice(0, 80),
    hearAboutUs: input.hearAboutUs.trim().slice(0, 160),
    message: input.message.trim().slice(0, 3000),
    contactEmail: input.contactEmail.trim().toLowerCase().slice(0, 200),
    consentConfirmed: input.consentConfirmed === true,
    signature: input.signature.trim().slice(0, 160),
    website: input.website ?? "",
    createdAt: serverTimestamp(),
  };
  if (input.industryOther?.trim()) payload.industryOther = input.industryOther.trim().slice(0, 160);
  if (input.websiteUrl?.trim()) payload.websiteUrl = input.websiteUrl.trim().slice(0, 400);
  if (input.contactPhone?.trim()) payload.contactPhone = input.contactPhone.trim().slice(0, 40);
  if (input.profileDoc) {
    payload.profileDocUrl = input.profileDoc.url;
    payload.profileDocFileName = input.profileDoc.fileName;
    payload.profileDocContentType = input.profileDoc.contentType;
    payload.profileDocSizeBytes = input.profileDoc.sizeBytes;
    payload.profileDocStoragePath = input.profileDoc.storagePath;
  }

  try {
    const docRef = await addDoc(collection(db, "affiliateApplications"), payload);
    return { id: docRef.id, referenceNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateApplications");
  }
}

export async function listAffiliateApplications(): Promise<AffiliateApplication[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateApplications"), orderBy("createdAt", "desc"), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        ...(x as Omit<AffiliateApplication, "id" | "createdAt" | "updatedAt">),
        id: d.id,
        createdAt: toMillis(x.createdAt),
        updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateApplications");
  }
}

export async function updateAffiliateApplication(
  id: string,
  updates: {
    status?: AffiliateApplicationStatus;
    read?: boolean;
    adminNotes?: string;
    reminderSent?: boolean;
    createdAffiliateUid?: string;
  },
): Promise<void> {
  if (!db) return;
  const path = `affiliateApplications/${id}`;
  try {
    await updateDoc(doc(db, "affiliateApplications", id), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Affiliate Accounts
// ---------------------------------------------------------------------------

export async function fetchAffiliateAccount(uid: string): Promise<AffiliateAccount | null> {
  if (!db || !uid) return null;
  try {
    const snap = await getDoc(doc(db, "affiliates", uid));
    if (!snap.exists()) return null;
    const x = snap.data();
    return {
      ...(x as Omit<AffiliateAccount, "id" | "createdAt" | "lastLoginAt" | "updatedAt">),
      id: snap.id,
      uid: (x.uid as string) || snap.id,
      regions: Array.isArray(x.regions) ? x.regions : [],
      specialties: Array.isArray(x.specialties) ? x.specialties : [],
      createdAt: toMillis(x.createdAt),
      lastLoginAt: toNullableMillis(x.lastLoginAt),
      updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
    };
  } catch {
    return null;
  }
}

export async function listAffiliateAccounts(): Promise<AffiliateAccount[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliates"), orderBy("createdAt", "desc"), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        ...(x as Omit<AffiliateAccount, "id" | "createdAt" | "lastLoginAt" | "updatedAt">),
        id: d.id,
        uid: (x.uid as string) || d.id,
        regions: Array.isArray(x.regions) ? x.regions : [],
        specialties: Array.isArray(x.specialties) ? x.specialties : [],
        createdAt: toMillis(x.createdAt),
        lastLoginAt: toNullableMillis(x.lastLoginAt),
        updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliates");
  }
}

export async function updateOwnAffiliateProfile(
  uid: string,
  updates: {
    name?: string;
    company?: string;
    regions?: string[];
    specialties?: string[];
    notificationPrefs?: AffiliateNotificationPrefs;
    lastLoginAt?: unknown;
    mustChangePassword?: boolean;
  },
): Promise<void> {
  if (!db) return;
  const path = `affiliates/${uid}`;
  try {
    await updateDoc(doc(db, "affiliates", uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateAffiliateAccount(
  uid: string,
  updates: {
    status?: AffiliateStatus;
    tier?: AffiliateTier;
    commissionRates?: {
      candidateReferralPct?: number;
      clientReferralPct?: number;
      coRecruitingPct?: number;
    };
    adminNotes?: string;
  },
): Promise<void> {
  if (!db) return;
  const path = `affiliates/${uid}`;
  try {
    await updateDoc(doc(db, "affiliates", uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// Owner/admin affiliate account provisioning & management (direct Auth + Firestore,
// enforced by firestore.rules without requiring deployed Cloud Functions).
export async function callAdminCreateAffiliate(input: {
  name: string;
  email: string;
  company: string;
  country?: string;
  region?: string;
  regions: string[];
  specialties: string[];
  tier: AffiliateTier;
  temporaryPassword: string;
  applicationId?: string;
}): Promise<{ uid: string; email: string; tier: AffiliateTier }> {
  if (!db || !auth) throw new Error("Service is temporarily unavailable. Please try again shortly.");
  const firestore = db;
  const callerUid = auth.currentUser?.uid ?? "";
  if (!callerUid) throw new Error("Please sign in again to continue.");

  const validated = normalizeNewAffiliateInput(input);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const { data, temporaryPassword } = validated;

  const createdUid = await withSecondaryAuthUser(data.email, temporaryPassword, async (uid) => {
    try {
      await setDoc(doc(firestore, "affiliates", uid), {
        uid,
        ...data,
        createdAt: serverTimestamp(),
        createdBy: callerUid,
        lastLoginAt: null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `affiliates/${uid}`);
    }
    return uid;
  });

  if (data.applicationId) {
    await updateAffiliateApplication(data.applicationId, {
      status: "approved",
      read: true,
      createdAffiliateUid: createdUid,
    }).catch((err) => {
      console.warn("Affiliate account created, but failed to update application status:", err);
    });
  }

  return { uid: createdUid, email: data.email, tier: data.tier };
}

export async function callAdminSetAffiliateStatus(input: {
  uid: string;
  status: AffiliateStatus;
}): Promise<void> {
  const uid = (input.uid ?? "").trim();
  if (!uid) throw new Error("Affiliate UID is required.");
  if (!isValidAffiliateStatusValue(input.status)) {
    throw new Error("Invalid affiliate status.");
  }
  await adminUpdateAffiliateAccount(uid, { status: input.status });
}

export async function callAdminSetAffiliateTier(input: {
  uid: string;
  tier: AffiliateTier;
}): Promise<void> {
  const uid = (input.uid ?? "").trim();
  if (!uid) throw new Error("Affiliate UID is required.");
  if (!isValidAffiliateTierValue(input.tier)) {
    throw new Error("Invalid affiliate tier.");
  }
  await adminUpdateAffiliateAccount(uid, { tier: input.tier });
}

export async function callAdminRemoveAffiliate(input: { uid: string }): Promise<void> {
  if (!db) throw new Error("Service is temporarily unavailable. Please try again shortly.");
  const uid = (input.uid ?? "").trim();
  if (!uid) throw new Error("Affiliate UID is required.");
  try {
    await deleteDoc(doc(db, "affiliates", uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `affiliates/${uid}`);
  }
}

// ---------------------------------------------------------------------------
// Referrals
// ---------------------------------------------------------------------------

export async function uploadAffiliateReferralResume(
  affiliateUid: string,
  file: File,
): Promise<{
  url: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  storagePath: string;
}> {
  if (!storage) throw new Error("File storage is unavailable right now.");
  const check = await validateDocumentFileBytes(file, 5 * 1024 * 1024);
  if (!check.valid || !check.contentType) {
    throw new Error(check.error || "Upload a valid PDF, DOC, or DOCX resume (max 5 MB).");
  }
  const safeName = sanitizeFileName(file.name);
  const uploadId = randomUploadId();
  const storagePath = `affiliateReferrals/${affiliateUid}/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: check.contentType });
  const url = await getDownloadURL(storageRef);
  return {
    url,
    fileName: file.name.slice(0, 260),
    contentType: check.contentType,
    sizeBytes: file.size,
    storagePath,
  };
}

export async function listOwnAffiliateReferrals(affiliateUid: string): Promise<AffiliateReferral[]> {
  if (!db) return [];
  try {
    const q = query(
      collection(db, "affiliateReferrals"),
      where("affiliateUid", "==", affiliateUid),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReferralDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateReferrals");
  }
}

export async function listAllAffiliateReferrals(): Promise<AffiliateReferral[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateReferrals"), orderBy("createdAt", "desc"), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapReferralDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateReferrals");
  }
}

function mapReferralDoc(id: string, x: Record<string, unknown>): AffiliateReferral {
  return {
    ...(x as Omit<AffiliateReferral, "id" | "createdAt" | "claimedAt" | "reviewStartedAt" | "updatedAt" | "affiliateNotes">),
    id,
    affiliateNotes: Array.isArray(x.affiliateNotes) ? (x.affiliateNotes as AffiliateReferralNote[]) : [],
    claimedAt: toMillis(x.claimedAt),
    reviewStartedAt: toNullableMillis(x.reviewStartedAt),
    createdAt: toMillis(x.createdAt),
    updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
  };
}

export async function createAffiliateReferral(input: {
  affiliate: AffiliateAccount;
  existingReferrals: readonly AffiliateReferral[];
  type: "candidate" | "client";
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateLocation?: string;
  candidateLinkedIn?: string;
  jobId?: string;
  jobTitle?: string;
  resume?: {
    url: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    storagePath: string;
  } | null;
  clientCompany?: string;
  clientContactName?: string;
  clientContactEmail?: string;
  clientContactPhone?: string;
  clientRoleBrief?: string;
  clientEstimatedFeeUsd?: number;
  summary: string;
  consentConfirmed: boolean;
}): Promise<{ id: string; referenceNumber: string; duplicateWarning: string }> {
  if (!db) throw new Error("Database is unavailable.");
  const referenceNumber = generateAffiliateRef("REF");
  const dup = detectDuplicateReferral(input.existingReferrals, {
    type: input.type,
    candidateEmail: input.candidateEmail,
    clientCompany: input.clientCompany,
  });

  const payload: Record<string, unknown> = {
    referenceNumber,
    affiliateUid: input.affiliate.uid,
    affiliateName: input.affiliate.name,
    affiliateCompany: input.affiliate.company,
    type: input.type,
    status: "Submitted" as AffiliateReferralStatus,
    summary: input.summary.trim().slice(0, 4000),
    consentConfirmed: input.consentConfirmed === true,
    duplicateFlag: dup.duplicate,
    duplicateWarning: dup.warning,
    claimedAt: serverTimestamp(),
    reviewStartedAt: null,
    affiliateNotes: [],
    createdAt: serverTimestamp(),
  };
  if (input.type === "candidate") {
    payload.candidateName = (input.candidateName ?? "").trim().slice(0, 160);
    payload.candidateEmail = (input.candidateEmail ?? "").trim().toLowerCase().slice(0, 200);
    if (input.candidatePhone?.trim()) payload.candidatePhone = input.candidatePhone.trim().slice(0, 40);
    if (input.candidateLocation?.trim()) payload.candidateLocation = input.candidateLocation.trim().slice(0, 160);
    if (input.candidateLinkedIn?.trim()) payload.candidateLinkedIn = input.candidateLinkedIn.trim().slice(0, 400);
    if (input.jobId?.trim()) payload.jobId = input.jobId.trim().slice(0, 128);
    if (input.jobTitle?.trim()) payload.jobTitle = input.jobTitle.trim().slice(0, 200);
    if (input.resume) {
      payload.resumeUrl = input.resume.url;
      payload.resumeFileName = input.resume.fileName;
      payload.resumeContentType = input.resume.contentType;
      payload.resumeSizeBytes = input.resume.sizeBytes;
      payload.resumeStoragePath = input.resume.storagePath;
    }
  } else {
    payload.clientCompany = (input.clientCompany ?? "").trim().slice(0, 200);
    payload.clientContactName = (input.clientContactName ?? "").trim().slice(0, 160);
    if (input.clientContactEmail?.trim()) payload.clientContactEmail = input.clientContactEmail.trim().toLowerCase().slice(0, 200);
    if (input.clientContactPhone?.trim()) payload.clientContactPhone = input.clientContactPhone.trim().slice(0, 40);
    if (input.clientRoleBrief?.trim()) payload.clientRoleBrief = input.clientRoleBrief.trim().slice(0, 3000);
    if (typeof input.clientEstimatedFeeUsd === "number" && input.clientEstimatedFeeUsd >= 0) {
      payload.clientEstimatedFeeUsd = input.clientEstimatedFeeUsd;
    }
  }

  try {
    const refDoc = await addDoc(collection(db, "affiliateReferrals"), payload);
    return { id: refDoc.id, referenceNumber, duplicateWarning: dup.warning };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateReferrals");
  }
}

export async function addAffiliateReferralNote(
  referral: AffiliateReferral,
  note: { authorRole: "affiliate" | "admin"; authorName: string; text: string },
): Promise<AffiliateReferralNote[]> {
  if (!db) return [...referral.affiliateNotes];
  const entry: AffiliateReferralNote = {
    id: randomUploadId(),
    authorRole: note.authorRole,
    authorName: note.authorName.slice(0, 120),
    text: note.text.trim().slice(0, 1000),
    isPrivate: false,
    createdAt: Date.now(),
  };
  const next = [...referral.affiliateNotes, entry].slice(-100);
  try {
    await updateDoc(doc(db, "affiliateReferrals", referral.id), {
      affiliateNotes: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliateReferrals/${referral.id}`);
  }
}

export async function adminUpdateAffiliateReferral(
  referral: AffiliateReferral,
  updates: {
    status?: AffiliateReferralStatus;
    adminPrivateNotes?: string;
    linkedApplicationId?: string;
    linkedPlacementId?: string;
    placementFeeUsd?: number;
    placementStartDate?: string;
    commissionId?: string;
  },
): Promise<void> {
  if (!db) return;
  const payload: Record<string, unknown> = {
    ...updates,
    updatedAt: serverTimestamp(),
  };
  if (updates.status && updates.status !== "Submitted" && !referral.reviewStartedAt) {
    payload.reviewStartedAt = serverTimestamp();
  }
  try {
    await updateDoc(doc(db, "affiliateReferrals", referral.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliateReferrals/${referral.id}`);
  }
}

// ---------------------------------------------------------------------------
// Eligible Open Jobs for Affiliates
// ---------------------------------------------------------------------------

export async function listAffiliateEligibleJobs(): Promise<Job[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "jobs"), where("status", "==", "open"), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<Job, "id">), id: d.id }))
      .filter((j) => j.archived !== true && j.affiliateEligible === true)
      .sort((a, b) => (b.affiliateCommissionRate ?? 0) - (a.affiliateCommissionRate ?? 0));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Commissions
// ---------------------------------------------------------------------------

export async function listOwnAffiliateCommissions(affiliateUid: string): Promise<AffiliateCommission[]> {
  if (!db) return [];
  try {
    const q = query(
      collection(db, "affiliateCommissions"),
      where("affiliateUid", "==", affiliateUid),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommissionDoc(d.id, d.data()))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateCommissions");
  }
}

export async function listAllAffiliateCommissions(): Promise<AffiliateCommission[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateCommissions"), orderBy("createdAt", "desc"), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCommissionDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateCommissions");
  }
}

function mapCommissionDoc(id: string, x: Record<string, unknown>): AffiliateCommission {
  return {
    ...(x as Omit<AffiliateCommission, "id" | "createdAt" | "updatedAt">),
    id,
    createdAt: toMillis(x.createdAt),
    updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
  };
}

export async function createAffiliateCommission(input: {
  affiliateUid: string;
  affiliateName: string;
  referralId: string;
  referralRef: string;
  roleOrClient: string;
  dealType: "candidate" | "client" | "co_recruiting" | "bonus";
  feeBasisUsd: number;
  commissionPct: number;
  commissionAmountUsd?: number;
  placementStartDate?: string;
  notes?: string;
}): Promise<string> {
  if (!db) throw new Error("Database is unavailable.");
  const amount =
    typeof input.commissionAmountUsd === "number"
      ? input.commissionAmountUsd
      : calculateCommissionAmountUsd(input.feeBasisUsd, input.commissionPct);
  const payload: Record<string, unknown> = {
    affiliateUid: input.affiliateUid,
    affiliateName: input.affiliateName.slice(0, 160),
    referralId: input.referralId,
    referralRef: input.referralRef.slice(0, 40),
    roleOrClient: input.roleOrClient.slice(0, 240),
    dealType: input.dealType,
    feeBasisUsd: Math.max(0, Number(input.feeBasisUsd) || 0),
    commissionPct: Math.min(100, Math.max(0, Number(input.commissionPct) || 0)),
    commissionAmountUsd: Math.max(0, amount),
    status: "Pending" as AffiliateCommissionStatus,
    editHistory: [],
    createdAt: serverTimestamp(),
  };
  if (input.placementStartDate?.trim()) payload.placementStartDate = input.placementStartDate.trim().slice(0, 40);
  if (input.notes?.trim()) payload.notes = input.notes.trim().slice(0, 2000);
  try {
    const docRef = await addDoc(collection(db, "affiliateCommissions"), payload);
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateCommissions");
  }
}

export async function adminUpdateAffiliateCommission(
  commission: AffiliateCommission,
  updates: {
    status?: AffiliateCommissionStatus;
    feeBasisUsd?: number;
    commissionPct?: number;
    commissionAmountUsd?: number;
    payoutDate?: string;
    payoutReference?: string;
    notes?: string;
    editedBy: string;
    editSummary: string;
  },
): Promise<void> {
  if (!db) return;
  const history = [
    ...(commission.editHistory ?? []),
    { editedBy: updates.editedBy, summary: updates.editSummary.slice(0, 240), at: Date.now() },
  ].slice(-50);
  const payload: Record<string, unknown> = {
    editHistory: history,
    updatedAt: serverTimestamp(),
  };
  if (updates.status) payload.status = updates.status;
  if (typeof updates.feeBasisUsd === "number") payload.feeBasisUsd = updates.feeBasisUsd;
  if (typeof updates.commissionPct === "number") payload.commissionPct = updates.commissionPct;
  if (typeof updates.commissionAmountUsd === "number") payload.commissionAmountUsd = updates.commissionAmountUsd;
  if (typeof updates.payoutDate === "string") payload.payoutDate = updates.payoutDate.slice(0, 40);
  if (typeof updates.payoutReference === "string") payload.payoutReference = updates.payoutReference.slice(0, 200);
  if (typeof updates.notes === "string") payload.notes = updates.notes.slice(0, 2000);
  try {
    await updateDoc(doc(db, "affiliateCommissions", commission.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliateCommissions/${commission.id}`);
  }
}

// ---------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------

export async function listAffiliateResources(activeOnly = false): Promise<AffiliateResource[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateResources"), orderBy("createdAt", "desc"), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          ...(x as Omit<AffiliateResource, "id" | "createdAt" | "updatedAt">),
          id: d.id,
          createdAt: toMillis(x.createdAt),
          updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
        };
      })
      .filter((r) => !activeOnly || r.active);
  } catch {
    return [];
  }
}

export async function uploadAffiliateResource(input: {
  title: string;
  description: string;
  category: AffiliateResource["category"];
  file: File;
}): Promise<string> {
  if (!db || !storage) throw new Error("Storage or database is unavailable.");
  const allowed = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "image/jpeg",
    "image/png",
    "image/webp",
  ];
  const fileType = input.file.type || "application/pdf";
  if (!allowed.includes(fileType)) {
    throw new Error("Allowed file types: PDF, DOC, DOCX, PPT, PPTX, JPG, PNG, WebP.");
  }
  if (input.file.size <= 0 || input.file.size > 10 * 1024 * 1024) {
    throw new Error("File must be between 1 byte and 10 MB.");
  }
  const safeName = sanitizeFileName(input.file.name);
  const uploadId = randomUploadId();
  const storagePath = `affiliateResources/${uploadId}/${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, input.file, { contentType: fileType });
  const fileUrl = await getDownloadURL(storageRef);

  try {
    const docRef = await addDoc(collection(db, "affiliateResources"), {
      title: input.title.trim().slice(0, 200) || safeName,
      description: input.description.trim().slice(0, 1000),
      category: input.category,
      fileUrl,
      fileName: input.file.name.slice(0, 260),
      contentType: fileType,
      sizeBytes: input.file.size,
      storagePath,
      active: true,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateResources");
  }
}

export async function deleteAffiliateResource(id: string): Promise<void> {
  if (!db) return;
  try {
    await deleteDoc(doc(db, "affiliateResources", id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `affiliateResources/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Announcements
// ---------------------------------------------------------------------------

export async function listAffiliateAnnouncements(activeOnly = false): Promise<AffiliateAnnouncement[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateAnnouncements"), orderBy("createdAt", "desc"), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const x = d.data();
        return {
          ...(x as Omit<AffiliateAnnouncement, "id" | "createdAt" | "updatedAt">),
          id: d.id,
          createdAt: toMillis(x.createdAt),
          updatedAt: x.updatedAt ? toMillis(x.updatedAt) : undefined,
        };
      })
      .filter((a) => !activeOnly || a.active);
  } catch {
    return [];
  }
}

export async function createAffiliateAnnouncement(input: {
  title: string;
  body: string;
  priority: AffiliateAnnouncement["priority"];
}): Promise<string> {
  if (!db) throw new Error("Database is unavailable.");
  const title = input.title.trim().slice(0, 200);
  const body = input.body.trim().slice(0, 3000);
  if (!title || !body) {
    throw new Error("Title and message are required.");
  }
  const priority =
    input.priority === "important" || input.priority === "urgent" ? input.priority : "info";
  try {
    const refDoc = await addDoc(collection(db, "affiliateAnnouncements"), {
      title,
      body,
      priority,
      active: true,
      createdAt: serverTimestamp(),
    });
    return refDoc.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateAnnouncements");
  }
}

export async function toggleAffiliateAnnouncement(id: string, active: boolean): Promise<void> {
  if (!db) return;
  try {
    await updateDoc(doc(db, "affiliateAnnouncements", id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `affiliateAnnouncements/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export async function listOwnAffiliateMessages(affiliateUid: string): Promise<AffiliateMessage[]> {
  if (!db) return [];
  try {
    const q = query(
      collection(db, "affiliateMessages"),
      where("affiliateUid", "==", affiliateUid),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        ...(d.data() as Omit<AffiliateMessage, "id" | "createdAt">),
        id: d.id,
        createdAt: toMillis(d.data().createdAt),
      }))
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateMessages");
  }
}

export async function listAllAffiliateMessages(): Promise<AffiliateMessage[]> {
  if (!db) return [];
  try {
    const q = query(collection(db, "affiliateMessages"), orderBy("createdAt", "desc"), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as Omit<AffiliateMessage, "id" | "createdAt">),
      id: d.id,
      createdAt: toMillis(d.data().createdAt),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "affiliateMessages");
  }
}

export async function sendAffiliateMessage(input: {
  affiliateUid: string;
  affiliateName: string;
  senderRole: "affiliate" | "admin";
  senderName: string;
  subject?: string;
  body: string;
}): Promise<void> {
  if (!db) throw new Error("Database is unavailable.");
  const payload: Record<string, unknown> = {
    affiliateUid: input.affiliateUid,
    affiliateName: input.affiliateName.slice(0, 160),
    senderRole: input.senderRole,
    senderName: input.senderName.slice(0, 160),
    body: input.body.trim().slice(0, 4000),
    readByAffiliate: input.senderRole === "affiliate",
    readByAdmin: input.senderRole === "admin",
    createdAt: serverTimestamp(),
  };
  if (input.subject?.trim()) payload.subject = input.subject.trim().slice(0, 200);
  try {
    await addDoc(collection(db, "affiliateMessages"), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, "affiliateMessages");
  }
}

export async function markAffiliateMessageRead(
  id: string,
  role: "affiliate" | "admin",
): Promise<void> {
  if (!db) return;
  try {
    await updateDoc(doc(db, "affiliateMessages", id), {
      ...(role === "affiliate" ? { readByAffiliate: true } : { readByAdmin: true }),
    });
  } catch {
    // Non-critical read receipt update
  }
}
