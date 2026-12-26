import "../styles/main.css";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import type { UploadTask } from "firebase/storage";
import { startInactivitySignOut } from "../components/admin-auth-modal";
import {
  bindAdminAffiliatesEvents,
  getAffiliateUnreadCounts,
  loadAffiliateAdminData,
  renderAdminAffiliatesSection,
} from "../components/admin-affiliates-panel";
import {
  bindAdminBlogSlotsEvents,
  renderAdminBlogSlotsSection,
} from "../components/admin-blog-slots-panel";
import { allJobIndustries, extraJobs, generateJobSlug, getJobSlug, jobTypes } from "../data/jobs";
import { parseJobDescription } from "../lib/job-parser";
import {
  getInitialsAvatarColor,
  getReviewInitials,
  parseReviewImportCsv,
  parseReviewImportJson,
  REVIEW_TEXT_MAX,
  type ParsedReviewImportRow,
} from "../data/reviews";
import { DEFAULT_SITE_CONTENT } from "../data/site-defaults";
import {
  auth,
  getReadableFirebaseError,
  isFirebaseConfigured,
} from "../lib/firebase";
import {
  addAdminReviewDoc,
  addPlacementDoc,
  addSiteImageDoc,
  archiveJobDoc,
  backfillJobSlugsInFirestore,
  bulkDeleteJobsDoc,
  bulkDeleteSiteImagesDoc,
  bulkImportReviewsDoc,
  bulkSetSiteImagesActiveDoc,
  bulkUpdateJobsDoc,
  changeOwnPassword,
  createTeamMemberFn,
  deleteAllSampleReviewsDoc,
  deleteApplicationDoc,
  deleteJobDoc,
  deleteMessageDoc,
  deletePlacementDoc,
  deleteResumeUploadDoc,
  deleteReviewAdminDoc,
  deleteSiteImageDoc,
  getAdminResumeDownloadUrl,
  getJobPrivateDoc,
  logAuditEvent,
  removeTeamMemberFn,
  reorderSiteImagesDoc,
  replaceSiteImageWithUploadDoc,
  saveJobDoc,
  saveJobPrivateDoc,
  saveSiteContentDoc,
  seedExtraJobsToFirestore,
  sendTeamPasswordReset,
  setJobStatusDoc,
  setTeamMemberActiveFn,
  setTeamMemberRoleFn,
  SITE_IMAGE_CATEGORIES,
  SITE_IMAGE_PLACEMENTS,
  subscribeAdmins,
  subscribeAllJobs,
  subscribeAllReviewsAdmin,
  subscribeApplications,
  subscribeAuditLogs,
  subscribeMessages,
  subscribePlacements,
  subscribeResumeUploads,
  subscribeReviewContactsAdmin,
  subscribeSiteContent,
  subscribeSiteImages,
  updateApplicationFields,
  updateMessageFields,
  updateResumeUploadFields,
  updateReviewAdminDoc,
  updateSiteImageDoc,
  uploadCompanyLogoFile,
  uploadJobImageFile,
  uploadSiteImageFile,
  verifyAdminAccess,
} from "../lib/firestore-service";
import type {
  AdminMember,
  AdminRole,
  ApplicationStatus,
  AuditEntityType,
  AuditLogEntry,
  FaqItem,
  Job,
  JobAdditionalSection,
  JobApplicationRecord,
  JobFieldStatus,
  JobIndustry,
  JobParseWarning,
  JobRegion,
  JobStatus,
  JobType,
  JobUrgency,
  MessageRecord,
  PlacementRecord,
  ResumeUploadRecord,
  Review,
  ReviewContact,
  ReviewStatus,
  ReviewType,
  SiteContentDoc,
  SiteImage,
  SiteImageCategory,
} from "../types";
import { COMPLIANCE_QUESTIONS } from "../utils/application-helpers";
import { escapeHtml, formatShortDate, onReady, qs } from "../utils/dom";
import {
  buildCsvContent,
  downloadCsvFile,
  sanitizeExternalUrl,
} from "../utils/security";
import {
  formatFileSize,
  prepareImageForUpload,
  validateImageFileBytes,
} from "../utils/validation";
import { toggleTheme } from "../components/theme-toggle";

type AdminTab =
  | "overview"
  | "jobs"
  | "applications"
  | "messages"
  | "reviews"
  | "placements"
  | "images"
  | "content"
  | "affiliates"
  | "team"
  | "activity"
  | "export";

type JobSubTab = "open" | "draft" | "filled" | "on_hold" | "closed" | "archived";

const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  draft: "Draft",
  open: "Open",
  filled: "Filled (taken)",
  on_hold: "On hold",
  closed: "Closed",
};

const APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  "New",
  "Reviewing",
  "Matched",
  "Forwarded",
  "Placed",
  "Rejected",
  "Archived",
];

const SEEKER_STATUSES: readonly ApplicationStatus[] = [
  "New",
  "Reviewing",
  "Matched",
  "Forwarded",
  "Archived",
];

const URGENCY_OPTIONS: readonly JobUrgency[] = ["Standard", "Urgent", "Critical"];
const IMAGE_KEY_OPTIONS: readonly string[] = [
  "boardroom",
  "office",
  "interview",
  "handshake",
  "conference",
  "skyline",
  "panel",
  "coworking",
  "mentoring",
  "training",
  "biotechLab",
];

interface UndoToastState {
  message: string;
  onUndo: () => Promise<void>;
}

interface QueuedImageUpload {
  id: string;
  fileName: string;
  sizeBytes: number;
  blob: Blob;
  previewUrl: string;
  altText: string;
  category: SiteImageCategory;
  placement: string;
  active: boolean;
  progress: number;
  status: "ready" | "uploading" | "done" | "error" | "cancelled";
  error: string;
  task: UploadTask | null;
}

const NOTIF_PREF_KEY = "pf_admin_notifications_enabled";

type AdminDialogState =
  | { kind: "markFilled"; job: Job }
  | { kind: "deleteJob"; job: Job }
  | { kind: "bulkDeleteJobs"; jobs: Job[] }
  | { kind: "editImage"; image: SiteImage }
  | { kind: "replaceImage"; image: SiteImage }
  | { kind: "deleteImage"; image: SiteImage }
  | { kind: "bulkDeleteImages"; images: SiteImage[] }
  | { kind: "jobImagePicker" }
  | { kind: "editReview"; review: Review }
  | { kind: "deleteReview"; review: Review }
  | { kind: "deleteSampleReviews"; sampleIds: string[] }
  | { kind: "addTeamMember" }
  | { kind: "tempPasswordOnce"; name: string; email: string; role: AdminRole; tempPassword: string }
  | { kind: "removeTeamMember"; member: AdminMember }
  | { kind: "myAccount" };

interface AdminState {
  tab: AdminTab;
  user: User | null;
  currentMember: AdminMember | null;
  admins: AdminMember[];
  jobs: Job[];
  applications: JobApplicationRecord[];
  resumeUploads: ResumeUploadRecord[];
  messages: MessageRecord[];
  reviews: Review[];
  reviewContacts: Record<string, ReviewContact>;
  placements: PlacementRecord[];
  siteImages: SiteImage[];
  auditLogs: AuditLogEntry[];
  content: SiteContentDoc;
  selectedAppId: string | null;
  selectedMsgId: string | null;
  appTypeTab: "jobApplication" | "generalSeeker";
  appSearch: string;
  appJobFilter: string;
  appStatusFilter: string;
  msgTypeFilter: "all" | "contact" | "employerHiring";
  reviewSubTab: ReviewStatus;
  reviewSearch: string;
  reviewImportRows: ParsedReviewImportRow[];
  reviewImportError: string;
  reviewImportPermission: boolean;
  jobSearch: string;
  jobSubTab: JobSubTab;
  selectedJobIds: string[];
  editingJobId: string | null;
  jobDraft: Job | null;
  jobEditorMode: "paste" | "form";
  jobPasteRaw: string;
  jobInternalNotes: string;
  jobParseWarnings: JobParseWarning[];
  jobFieldStatus: Record<string, JobFieldStatus>;
  jobDetectedCount: number | null;
  jobTotalTracked: number;
  jobImageProgress: number | null;
  jobImageError: string;
  companyLogoProgress: number | null;
  companyLogoError: string;
  imageFilterCategory: string;
  imageSearch: string;
  imageQueue: QueuedImageUpload[];
  selectedImageIds: string[];
  replaceImageProgress: number | null;
  replaceImageError: string;
  auditSearch: string;
  auditEntityFilter: string;
  notificationsEnabled: boolean;
  dialog: AdminDialogState | null;
  undoToast: UndoToastState | null;
  banner: { kind: "success" | "error"; text: string } | null;
}

function readNotificationPref(): boolean {
  try {
    return localStorage.getItem(NOTIF_PREF_KEY) === "1";
  } catch {
    return false;
  }
}

function saveNotificationPref(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIF_PREF_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

const state: AdminState = {
  tab: "overview",
  user: null,
  currentMember: null,
  admins: [],
  jobs: [],
  applications: [],
  resumeUploads: [],
  messages: [],
  reviews: [],
  reviewContacts: {},
  placements: [],
  siteImages: [],
  auditLogs: [],
  content: { ...DEFAULT_SITE_CONTENT },
  selectedAppId: null,
  selectedMsgId: null,
  appTypeTab: "jobApplication",
  appSearch: "",
  appJobFilter: "",
  appStatusFilter: "",
  msgTypeFilter: "all",
  reviewSubTab: "pending",
  reviewSearch: "",
  reviewImportRows: [],
  reviewImportError: "",
  reviewImportPermission: false,
  jobSearch: "",
  jobSubTab: "open",
  selectedJobIds: [],
  editingJobId: null,
  jobDraft: null,
  jobEditorMode: "paste",
  jobPasteRaw: "",
  jobInternalNotes: "",
  jobParseWarnings: [],
  jobFieldStatus: {},
  jobDetectedCount: null,
  jobTotalTracked: 11,
  jobImageProgress: null,
  jobImageError: "",
  companyLogoProgress: null,
  companyLogoError: "",
  imageFilterCategory: "",
  imageSearch: "",
  imageQueue: [],
  selectedImageIds: [],
  replaceImageProgress: null,
  replaceImageError: "",
  auditSearch: "",
  auditEntityFilter: "",
  notificationsEnabled: readNotificationPref(),
  dialog: null,
  undoToast: null,
  banner: null,
};

let unsubs: Array<() => void> = [];
let stopInactivity: (() => void) | null = null;
let bannerTimer = 0;
let undoTimer = 0;
let draggedImageId: string | null = null;
let jobImageTask: UploadTask | null = null;
let companyLogoTask: UploadTask | null = null;
let replaceImageTask: UploadTask | null = null;
let seenAppIds = new Set<string>();
let seenMsgIds = new Set<string>();
let seenResumeUploadIds = new Set<string>();
let appsBooted = false;
let msgsBooted = false;
let resumeUploadsBooted = false;

function isOwner(): boolean {
  return state.currentMember?.role === "owner";
}

function generateTempPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_=+";
  const all = `${upper}${lower}${digits}${symbols}`;
  const buf = new Uint32Array(length);
  crypto.getRandomValues(buf);
  const chars = [
    upper[buf[0] % upper.length],
    lower[buf[1] % lower.length],
    digits[buf[2] % digits.length],
    symbols[buf[3] % symbols.length],
  ];
  for (let i = 4; i < length; i += 1) {
    chars.push(all[buf[i] % all.length]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = buf[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join("");
}

function isExternalLinkUrl(url: string | undefined, storagePath: string | undefined): boolean {
  if (!url) return false;
  if (storagePath) return false;
  return !url.startsWith("https://firebasestorage.googleapis.com/");
}

function notifyBrowser(title: string, body: string): void {
  if (!state.notificationsEnabled) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    // ignore unsupported environments
  }
}

function copyTextFallback(value: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(value).then(
      () => true,
      () => legacyCopy(value),
    );
  }
  return Promise.resolve(legacyCopy(value));
}

function legacyCopy(value: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function getMatchedResumeUploads(app: JobApplicationRecord): ResumeUploadRecord[] {
  const refUpper = (app.referenceNumber || "").trim().toUpperCase();
  return state.resumeUploads.filter(
    (u) =>
      u.matchedApplicationId === app.id ||
      (refUpper && u.referenceNumber.trim().toUpperCase() === refUpper),
  );
}

function showBanner(kind: "success" | "error", text: string): void {
  state.banner = { kind, text };
  renderBannerOnly();
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    state.banner = null;
    renderBannerOnly();
  }, 5000);
}

function showUndoToast(message: string, onUndo: () => Promise<void>): void {
  state.undoToast = { message, onUndo };
  renderUndoToastOnly();
  window.clearTimeout(undoTimer);
  undoTimer = window.setTimeout(() => {
    state.undoToast = null;
    renderUndoToastOnly();
  }, 8000);
}

function renderUndoToastOnly(): void {
  const host = qs("[data-admin-toast-host]");
  if (!host) return;
  if (!state.undoToast) {
    host.innerHTML = "";
    return;
  }
  host.innerHTML = `
    <div class="admin-undo-toast" role="status" aria-live="polite">
      <span>${escapeHtml(state.undoToast.message)}</span>
      <div class="admin-undo-toast-actions">
        <button type="button" class="btn btn-gold btn-xs" data-undo-action>Undo</button>
        <button type="button" class="admin-banner-close" data-dismiss-toast aria-label="Dismiss">&times;</button>
      </div>
    </div>
  `;
  host.querySelector<HTMLButtonElement>("[data-undo-action]")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    const action = state.undoToast?.onUndo;
    window.clearTimeout(undoTimer);
    state.undoToast = null;
    renderUndoToastOnly();
    if (action) {
      try {
        await action();
        showBanner("success", "Change undone.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    }
  });
  host.querySelector("[data-dismiss-toast]")?.addEventListener("click", () => {
    window.clearTimeout(undoTimer);
    state.undoToast = null;
    renderUndoToastOnly();
  });
}

function renderBannerOnly(): void {
  const host = qs("[data-admin-banner-host]");
  if (!host) return;
  if (!state.banner) {
    host.innerHTML = "";
    return;
  }
  host.innerHTML = `
    <div class="admin-banner is-${state.banner.kind}" role="${state.banner.kind === "error" ? "alert" : "status"}">
      <span>${escapeHtml(state.banner.text)}</span>
      <button type="button" class="admin-banner-close" data-dismiss-banner aria-label="Dismiss message">&times;</button>
    </div>
  `;
  host.querySelector("[data-dismiss-banner]")?.addEventListener("click", () => {
    state.banner = null;
    renderBannerOnly();
  });
}

function getJobStatusValue(job: Job): JobStatus {
  const s = job.status;
  if (s === "draft" || s === "filled" || s === "on_hold" || s === "closed") return s;
  return "open";
}

function formatStatusLabel(status: JobStatus): string {
  return JOB_STATUS_LABELS[status] ?? "Open";
}

function renderJobStatusPill(job: Job): string {
  if (job.archived) {
    return `<span class="admin-status-pill is-archived">Archived</span>`;
  }
  const st = getJobStatusValue(job);
  const cls = st === "on_hold" ? "is-on-hold" : `is-${st}`;
  const label = st === "filled" ? "Filled" : formatStatusLabel(st);
  return `<span class="admin-status-pill ${cls}">${escapeHtml(label)}</span>`;
}

function audit(
  action: string,
  entityType: AuditEntityType,
  entityId: string,
  entityLabel: string,
  details?: string,
): void {
  void logAuditEvent({
    actor: state.user,
    actorName: state.currentMember?.name || state.user?.displayName || state.user?.email || "",
    action,
    entityType,
    entityId,
    entityLabel,
    details,
  });
}

function createBlankJob(): Job {
  return {
    id: "",
    slug: "",
    title: "",
    company: "",
    companyName: "",
    companyOverview: "",
    companyLogoUrl: "",
    companyLogoStoragePath: "",
    industry: "Financial Services",
    location: "",
    locationNote: "",
    region: "US",
    type: "Executive Search",
    employmentType: "Full-time",
    employmentNote: "",
    workMode: "Remote",
    salaryMin: 0,
    salaryMax: 0,
    salaryCurrency: "USD",
    salaryUnit: "year",
    salaryNote: "",
    salaryLabel: "",
    salaryDisplay: "",
    postedDate: new Date().toISOString().slice(0, 10),
    applicationDeadline: "",
    urgency: "Standard",
    status: "open",
    featured: false,
    imageKey: "boardroom",
    jobImageUrl: "",
    jobImageStoragePath: "",
    summary: "",
    roleOverview: "",
    responsibilities: [],
    requirements: [],
    requiredQualifications: [],
    requiredExperience: [],
    preferredQualifications: [],
    competenciesExpected: [],
    additionalSections: [],
    sample: false,
  };
}

function serializeAdditionalSections(sections: readonly JobAdditionalSection[] | undefined): string {
  if (!sections || sections.length === 0) return "";
  return sections
    .filter((s) => s.heading.trim() && s.content.trim())
    .map((s) => `## ${s.heading.trim()}\n${s.content.trim()}`)
    .join("\n\n");
}

function parseAdditionalSectionsText(raw: string): JobAdditionalSection[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const blocks = trimmed.split(/\n(?=##\s+)/);
  const out: JobAdditionalSection[] = [];
  for (const block of blocks) {
    const match = block.match(/^##\s+([^\n]+)\n([\s\S]+)$/);
    if (match) {
      out.push({ heading: match[1].trim(), content: match[2].trim() });
    }
  }
  return out;
}

function splitLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function computeSalaryLabel(
  min: number,
  max: number,
  unit: "year" | "hour",
  custom: string,
): string {
  if (custom.trim()) return custom.trim();
  const fmt = (n: number): string => `$${Math.round(n).toLocaleString("en-US")}`;
  return unit === "hour"
    ? `${fmt(min)} – ${fmt(max)} / hr`
    : `${fmt(min)} – ${fmt(max)}`;
}

function formatDateTime(ts: number | undefined): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function renderUrgencyBadge(urgency: Job["urgency"]): string {
  const val = urgency ?? "Standard";
  const cls =
    val === "Critical"
      ? "urgency-badge is-critical"
      : val === "Urgent"
        ? "urgency-badge is-urgent"
        : "urgency-badge is-standard";
  return `<span class="${cls}">${escapeHtml(val)}</span>`;
}

function renderUnconfiguredState(root: HTMLElement): void {
  root.innerHTML = `
    <main class="admin-guard-screen">
      <div class="admin-guard-card">
        <span class="brand-monogram" aria-hidden="true">PF</span>
        <h1>Partner Console Setup Required</h1>
        <p>
          Firebase environment variables are not configured in this workspace yet. Add your
          <code>VITE_FIREBASE_*</code> keys to a local <code>.env</code> file, deploy
          <code>firestore.rules</code>, <code>storage.rules</code>, and <code>/functions</code>,
          bootstrap the first owner in <code>/admins</code>, then sign in via the footer trigger.
        </p>
        <p class="meta-line">See the <strong>SETUP</strong> section in <code>README.md</code> for step-by-step instructions.</p>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;justify-content:center;margin-top:0.5rem;">
          <a href="/" class="btn btn-primary btn-sm">Return to website</a>
          <button type="button" class="btn btn-outline btn-sm" id="guard-theme-toggle">Toggle theme</button>
        </div>
      </div>
    </main>
  `;
  qs("#guard-theme-toggle")?.addEventListener("click", () => toggleTheme());
}

function renderAccessDeniedState(root: HTMLElement, email: string, uid: string): void {
  root.innerHTML = `
    <main class="admin-guard-screen">
      <div class="admin-guard-card">
        <span class="brand-monogram" aria-hidden="true">PF</span>
        <h1>Access denied</h1>
        <p>You are signed in, but this account is not active on the team yet. Share the details below with a team owner to request access. You have been signed out.</p>
        <div style="width:100%;text-align:left;padding:0.85rem 1rem;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-alt);font-size:0.88rem;display:grid;gap:0.55rem;">
          <div>
            <div style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;">Email</div>
            <div style="word-break:break-all;font-weight:600;">${escapeHtml(email || "Not provided")}</div>
          </div>
          <div>
            <div style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;">UID</div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <code id="guard-denied-uid" style="word-break:break-all;font-size:0.82rem;">${escapeHtml(uid)}</code>
              <button type="button" class="btn btn-outline btn-sm" id="guard-copy-uid-btn" aria-label="Copy UID">Copy</button>
            </div>
          </div>
        </div>
        <span id="guard-copy-live" class="sr-only" aria-live="polite"></span>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap;justify-content:center;margin-top:0.65rem;">
          <a href="/" class="btn btn-primary btn-sm">Return to website</a>
        </div>
      </div>
    </main>
  `;
  const copyBtn = qs<HTMLButtonElement>("#guard-copy-uid-btn");
  const live = qs<HTMLElement>("#guard-copy-live");
  copyBtn?.addEventListener("click", async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(uid);
      } else {
        const ta = document.createElement("textarea");
        ta.value = uid;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      copyBtn.textContent = "Copied";
      if (live) live.textContent = "UID copied";
      window.setTimeout(() => {
        copyBtn.textContent = "Copy";
      }, 2000);
    } catch {
      copyBtn.textContent = "Copy failed";
    }
  });
}

function renderLoadingState(root: HTMLElement): void {
  root.innerHTML = `
    <main class="admin-guard-screen">
      <div class="admin-guard-card">
        <span class="brand-monogram" aria-hidden="true">PF</span>
        <h1>Verifying access&hellip;</h1>
        <p>Checking authorized team credentials.</p>
      </div>
    </main>
  `;
}

function renderOverviewTab(): string {
  const activeJobs = state.jobs.filter((j) => !j.archived);
  const openJobs = activeJobs.filter((j) => getJobStatusValue(j) === "open").length;
  const filledJobs = activeJobs.filter((j) => getJobStatusValue(j) === "filled").length;
  const holdJobs = activeJobs.filter((j) => getJobStatusValue(j) === "on_hold").length;
  const closedJobs = activeJobs.filter((j) => getJobStatusValue(j) === "closed").length;
  const archivedJobs = state.jobs.filter((j) => Boolean(j.archived)).length;
  const newApps = state.applications.filter((a) => a.status === "New").length;
  const unreadApps = state.applications.filter((a) => !a.read).length;
  const unreadMsgs = state.messages.filter((m) => !m.read).length;
  const activeImages = state.siteImages.filter((i) => i.active).length;
  const recentApps = state.applications.slice(0, 5);
  const recentMsgs = state.messages.slice(0, 4);

  return `
    <div class="admin-section-head">
      <div>
        <h2>Dashboard Overview</h2>
        <p class="meta-line">Live operational summary across mandates, applications, inquiries, images, and placements.</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-primary btn-sm" data-goto-tab="jobs" data-new-job-shortcut>+ New Job</button>
        <button type="button" class="btn btn-outline btn-sm" data-goto-tab="images">Manage Images</button>
        ${isOwner() ? `<button type="button" class="btn btn-outline btn-sm" data-goto-tab="export">Export CSV</button>` : ""}
      </div>
    </div>

    <div class="admin-kpi-grid">
      <button type="button" class="admin-kpi-card" data-goto-tab="jobs">
        <span class="admin-kpi-label">Open Jobs</span>
        <strong class="admin-kpi-value">${openJobs}</strong>
        <span class="meta-line">${filledJobs} filled &middot; ${holdJobs} on hold &middot; ${closedJobs} closed &middot; ${archivedJobs} archived</span>
      </button>
      <button type="button" class="admin-kpi-card" data-goto-tab="applications">
        <span class="admin-kpi-label">New Applications</span>
        <strong class="admin-kpi-value">${newApps}</strong>
        <span class="meta-line">${unreadApps} unread &middot; ${state.applications.length} total</span>
      </button>
      <button type="button" class="admin-kpi-card" data-goto-tab="messages">
        <span class="admin-kpi-label">Unread Messages</span>
        <strong class="admin-kpi-value">${unreadMsgs}</strong>
        <span class="meta-line">${state.messages.length} total inquiries</span>
      </button>
      <button type="button" class="admin-kpi-card" data-goto-tab="placements">
        <span class="admin-kpi-label">Placements Logged</span>
        <strong class="admin-kpi-value">${state.placements.length}</strong>
        <span class="meta-line">${activeImages} active site images</span>
      </button>
    </div>

    <div class="admin-two-col">
      <section class="admin-card">
        <div class="admin-card-head">
          <h3>Recent Applications</h3>
          <button type="button" class="link-btn" data-goto-tab="applications">Open inbox &rarr;</button>
        </div>
        ${
          recentApps.length === 0
            ? `<p class="admin-empty-copy">No applications submitted yet.</p>`
            : `<ul class="admin-activity-list">
                ${recentApps
                  .map(
                    (app) => `
                  <li>
                    <button type="button" class="admin-activity-row" data-open-app-id="${escapeHtml(app.id)}">
                      <span>
                        <strong>${escapeHtml(app.fullName)}</strong>${!app.read ? ' <span class="admin-unread-dot" aria-label="Unread"></span>' : ""}
                        <span class="meta-line">${escapeHtml(app.positionApplyingFor || "General Candidate Profile")}</span>
                      </span>
                      <span class="admin-status-pill is-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span>
                    </button>
                  </li>`,
                  )
                  .join("")}
              </ul>`
        }
      </section>

      <section class="admin-card">
        <div class="admin-card-head">
          <h3>Recent Messages</h3>
          <button type="button" class="link-btn" data-goto-tab="messages">Open inbox &rarr;</button>
        </div>
        ${
          recentMsgs.length === 0
            ? `<p class="admin-empty-copy">No messages received yet.</p>`
            : `<ul class="admin-activity-list">
                ${recentMsgs
                  .map(
                    (msg) => `
                  <li>
                    <button type="button" class="admin-activity-row" data-open-msg-id="${escapeHtml(msg.id)}">
                      <span>
                        <strong>${escapeHtml(msg.name)}</strong>${!msg.read ? ' <span class="admin-unread-dot" aria-label="Unread"></span>' : ""}
                        <span class="meta-line">${escapeHtml(msg.company || msg.topic || msg.type)}</span>
                      </span>
                      <span class="admin-tag">${msg.type === "employerHiring" ? "Hiring Brief" : "Contact"}</span>
                    </button>
                  </li>`,
                  )
                  .join("")}
              </ul>`
        }
      </section>
    </div>
  `;
}

function renderJobLivePreview(job: Job): string {
  const company = (job.companyName || job.company || "Company Name").trim();
  const salaryText = (
    job.salaryDisplay ||
    job.salaryLabel ||
    computeSalaryLabel(job.salaryMin, job.salaryMax, job.salaryUnit, job.salaryLabel) ||
    "Competitive"
  ).trim();
  const renderParas = (text: string): string =>
    text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
      .join("");

  const combinedReqs: string[] = [];
  const seenReq = new Set<string>();
  for (const item of [
    ...(job.requiredExperience ?? []),
    ...(job.requiredQualifications ?? []),
    ...(job.requirements ?? []),
  ]) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seenReq.has(key)) {
      seenReq.add(key);
      combinedReqs.push(clean);
    }
  }

  return `
    <div class="admin-preview-wrap">
      <p class="admin-preview-label">Live Job Page Preview</p>
      <div class="admin-review-preview">
        <div class="admin-review-preview-hero">
          <div style="display:flex;gap:0.45rem;align-items:center;flex-wrap:wrap;font-size:0.8rem;opacity:0.88;">
            <strong>${escapeHtml(company)}</strong>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(job.industry)}</span>
          </div>
          <h3>${escapeHtml(job.title || "Role Title")}</h3>
          <div class="job-detail-chips">
            <span class="job-meta-chip">${escapeHtml(job.location || "Location")}</span>
            <span class="job-meta-chip">${escapeHtml(job.workMode)}</span>
            <span class="job-meta-chip">${escapeHtml(job.employmentType || job.type)}</span>
            <span class="job-meta-chip is-accent">${escapeHtml(salaryText)}</span>
          </div>
          ${job.locationNote ? `<p style="margin:0.65rem 0 0;font-size:0.78rem;opacity:0.8;">${escapeHtml(job.locationNote)}</p>` : ""}
        </div>
        <div class="admin-review-preview-body">
          ${job.companyOverview ? `<section><h4>About the company</h4>${renderParas(job.companyOverview)}</section>` : ""}
          ${(job.roleOverview || job.summary) ? `<section><h4>About the role</h4>${renderParas(job.roleOverview || job.summary)}</section>` : ""}
          ${job.responsibilities.length > 0 ? `<section><h4>Key responsibilities (${job.responsibilities.length})</h4><ul>${job.responsibilities.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul></section>` : ""}
          ${combinedReqs.length > 0 ? `<section><h4>Required experience and qualifications (${combinedReqs.length})</h4><ul>${combinedReqs.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul></section>` : ""}
          ${(job.preferredQualifications ?? []).length > 0 ? `<section><h4>Preferred qualifications</h4><ul>${(job.preferredQualifications ?? []).map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul></section>` : ""}
          ${(job.competenciesExpected ?? []).length > 0 ? `<section><h4>Competencies expected</h4><ul>${(job.competenciesExpected ?? []).map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul></section>` : ""}
          ${(job.additionalSections ?? []).map((sec) => `<section><h4>${escapeHtml(sec.heading)}</h4>${renderParas(sec.content)}</section>`).join("")}
        </div>
      </div>
    </div>
  `;
}

function getFieldWrapClass(key: string): string {
  const st = state.jobFieldStatus[key];
  if (st === "inferred") return "form-field admin-field-inferred";
  if (st === "missing") return "form-field admin-field-missing";
  return "form-field";
}

function getFieldFlagHtml(key: string): string {
  const st = state.jobFieldStatus[key];
  if (st === "inferred") return `<span class="admin-field-flag is-inferred">Inferred</span>`;
  if (st === "missing") return `<span class="admin-field-flag is-missing">Missing</span>`;
  return "";
}

function renderJobsTab(): string {
  if (state.jobDraft) {
    const j = state.jobDraft;
    const isEditing = Boolean(state.editingJobId);
    const currentStatus = getJobStatusValue(j);
    const existingJob = isEditing ? state.jobs.find((item) => item.id === state.editingJobId) : null;
    const slugDisplay = j.slug || (j.title ? generateJobSlug(j.title, j.companyName || j.company) : "");

    const editorModeTabs = `
      <div class="admin-subtabs" role="tablist" aria-label="Job creation method" style="margin-bottom:1.15rem;">
        <button type="button" role="tab" aria-selected="${state.jobEditorMode === "paste" ? "true" : "false"}" class="admin-subtab${state.jobEditorMode === "paste" ? " is-active" : ""}" data-job-editor-mode="paste">
          <span>${isEditing ? "Paste and update" : "Paste job description"}</span>
        </button>
        <button type="button" role="tab" aria-selected="${state.jobEditorMode === "form" ? "true" : "false"}" class="admin-subtab${state.jobEditorMode === "form" ? " is-active" : ""}" data-job-editor-mode="form">
          <span>${isEditing ? "Review & edit fields" : "Fill in manually"}</span>
        </button>
      </div>
    `;

    if (state.jobEditorMode === "paste") {
      return `
        <div class="admin-section-head">
          <div>
            <h2>${isEditing ? `Paste & Update: ${escapeHtml(j.title || "Job")}` : "Add a New Job"}</h2>
            <p class="meta-line">Paste the full job description exactly as you received it. Fields will auto-fill for review before anything goes live.</p>
          </div>
          <div class="admin-head-actions">
            <button type="button" class="btn btn-outline btn-sm" data-cancel-job-edit>&larr; Back to Jobs</button>
          </div>
        </div>

        ${editorModeTabs}

        <div class="admin-card admin-paste-panel">
          <label class="form-label" for="job-paste-textarea">Full job description</label>
          <textarea
            id="job-paste-textarea"
            class="form-textarea admin-paste-textarea"
            placeholder="Paste the full description exactly as you received it (title — company, location, salary, overview, responsibilities, qualifications)..."
          >${escapeHtml(state.jobPasteRaw)}</textarea>
          <div class="admin-head-actions" style="justify-content:space-between;align-items:center;">
            <span class="meta-line" style="margin:0;">Runs entirely in your browser — nothing is sent to external AI services.</span>
            <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-paste-clear>Clear</button>
              <button type="button" class="btn btn-primary btn-sm" data-paste-autofill>${isEditing ? "Update fields from text" : "Auto-fill"}</button>
            </div>
          </div>
        </div>
      `;
    }

    const inferredCount = Object.values(state.jobFieldStatus).filter((v) => v === "inferred").length;
    const missingCount = Object.values(state.jobFieldStatus).filter((v) => v === "missing").length;
    const candidateWarnings = state.jobParseWarnings.filter((w) => w.code === "candidate_sentence_removed" && w.removedText);
    const otherWarnings = state.jobParseWarnings.filter((w) => w.code !== "candidate_sentence_removed");

    return `
      <div class="admin-section-head">
        <div>
          <h2>${isEditing ? "Edit Job Posting" : "Review & Publish Job"}</h2>
          <p class="meta-line">Verify extracted fields against the live preview on the right before publishing. Internal notes stay private.</p>
        </div>
        <div class="admin-head-actions">
          ${
            existingJob && !existingJob.archived && (currentStatus === "open" || currentStatus === "filled")
              ? `<a href="/jobs/${encodeURIComponent(getJobSlug(existingJob))}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">View public page &nearr;</a>`
              : ""
          }
          ${
            isEditing && state.jobPasteRaw.trim()
              ? `<button type="button" class="btn btn-outline btn-sm" data-rerun-autofill>Re-run auto-fill</button>`
              : ""
          }
          ${
            existingJob && !existingJob.archived
              ? `
                ${currentStatus !== "filled" ? `<button type="button" class="btn btn-gold btn-sm" data-mark-filled-job="${escapeHtml(existingJob.id)}">Mark as filled</button>` : ""}
                ${currentStatus !== "on_hold" ? `<button type="button" class="btn btn-outline btn-sm" data-set-job-status="${escapeHtml(existingJob.id)}" data-target-status="on_hold">Put on hold</button>` : ""}
                ${currentStatus !== "open" ? `<button type="button" class="btn btn-outline btn-sm" data-set-job-status="${escapeHtml(existingJob.id)}" data-target-status="open">Reopen</button>` : ""}
              `
              : ""
          }
          <button type="button" class="btn btn-outline btn-sm" data-cancel-job-edit>&larr; Back to Jobs</button>
        </div>
      </div>

      ${editorModeTabs}

      ${
        state.jobDetectedCount !== null
          ? `<div class="admin-parse-summary-bar">
              <div class="admin-parse-badges">
                <span class="admin-parse-pill is-good">${state.jobDetectedCount} of ${state.jobTotalTracked} fields detected</span>
                ${inferredCount > 0 ? `<span class="admin-parse-pill is-warn">${inferredCount} inferred</span>` : ""}
                ${missingCount > 0 ? `<span class="admin-parse-pill is-miss">${missingCount} missing</span>` : ""}
              </div>
              ${slugDisplay ? `<span class="admin-slug-preview">/jobs/${escapeHtml(slugDisplay)}</span>` : ""}
            </div>`
          : slugDisplay
            ? `<div class="admin-parse-summary-bar">
                <span class="meta-line" style="margin:0;">Public URL (locked after publish)</span>
                <span class="admin-slug-preview">/jobs/${escapeHtml(slugDisplay)}</span>
              </div>`
            : ""
      }

      ${candidateWarnings
        .map(
          (w, idx) => `
          <div class="admin-warning-card" role="alert">
            <strong>${escapeHtml(w.message)}</strong>
            <blockquote class="admin-warning-quote">${escapeHtml(w.removedText || "")}</blockquote>
            <div class="admin-warning-actions">
              <button type="button" class="btn btn-outline btn-xs" data-restore-removed="${idx}">Restore to Role Overview</button>
              <button type="button" class="btn btn-outline btn-xs" data-dismiss-warning="${idx}">Discard warning</button>
            </div>
          </div>`,
        )
        .join("")}

      ${
        otherWarnings.length > 0
          ? `<div class="admin-warning-card" role="status">
              <strong>Please review before publishing:</strong>
              <ul style="margin:0;padding-left:1.2rem;font-size:0.86rem;">
                ${otherWarnings.map((w) => `<li>${escapeHtml(w.message)}</li>`).join("")}
              </ul>
            </div>`
          : ""
      }

      <div class="admin-job-editor-grid">
        <form id="admin-job-form" class="admin-card admin-form">
          <div class="form-grid form-grid-2">
            <div class="${getFieldWrapClass("title")}">
              <label class="form-label" for="job-f-title">Job Title *${getFieldFlagHtml("title")}</label>
              <input id="job-f-title" name="title" class="form-input" required value="${escapeHtml(j.title)}" />
            </div>
            <div class="${getFieldWrapClass("companyName")}">
              <label class="form-label" for="job-f-company">Company Name *${getFieldFlagHtml("companyName")}</label>
              <input id="job-f-company" name="companyName" class="form-input" required value="${escapeHtml(j.companyName ?? j.company)}" />
            </div>
          </div>

          <div class="form-grid form-grid-3">
            <div class="${getFieldWrapClass("industry")}">
              <label class="form-label" for="job-f-industry">Industry${getFieldFlagHtml("industry")}</label>
              <select id="job-f-industry" name="industry" class="form-select">
                ${allJobIndustries
                  .map(
                    (ind) =>
                      `<option value="${escapeHtml(ind)}"${j.industry === ind ? " selected" : ""}>${escapeHtml(ind)}</option>`,
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-type">Search Type</label>
              <select id="job-f-type" name="type" class="form-select">
                ${jobTypes
                  .map(
                    (t) =>
                      `<option value="${escapeHtml(t)}"${j.type === t ? " selected" : ""}>${escapeHtml(t)}</option>`,
                  )
                  .join("")}
              </select>
            </div>
            <div class="${getFieldWrapClass("employmentType")}">
              <label class="form-label" for="job-f-emptype">Employment Type *${getFieldFlagHtml("employmentType")}</label>
              <input id="job-f-emptype" name="employmentType" class="form-input" placeholder="Full-time" value="${escapeHtml(j.employmentType ?? "")}" />
            </div>
          </div>

          <div class="form-grid form-grid-2">
            <div class="form-field">
              <label class="form-label" for="job-f-empnote">Employment Note (optional)</label>
              <input id="job-f-empnote" name="employmentNote" class="form-input" placeholder="co-founder level" value="${escapeHtml(j.employmentNote ?? "")}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-locnote">Location Note (optional)</label>
              <input id="job-f-locnote" name="locationNote" class="form-input" placeholder="suitable to explore from Lehi, Utah" value="${escapeHtml(j.locationNote ?? "")}" />
            </div>
          </div>

          <div class="form-grid form-grid-3">
            <div class="${getFieldWrapClass("location")}">
              <label class="form-label" for="job-f-location">Location *${getFieldFlagHtml("location")}</label>
              <input id="job-f-location" name="location" class="form-input" required value="${escapeHtml(j.location)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-region">Region</label>
              <select id="job-f-region" name="region" class="form-select">
                <option value="US"${j.region === "US" ? " selected" : ""}>US</option>
                <option value="International"${j.region === "International" ? " selected" : ""}>International</option>
              </select>
            </div>
            <div class="${getFieldWrapClass("workMode")}">
              <label class="form-label" for="job-f-workmode">Work Mode${getFieldFlagHtml("workMode")}</label>
              <select id="job-f-workmode" name="workMode" class="form-select">
                <option value="Remote"${j.workMode === "Remote" ? " selected" : ""}>Remote</option>
                <option value="Hybrid"${j.workMode === "Hybrid" ? " selected" : ""}>Hybrid</option>
                <option value="On-site"${j.workMode === "On-site" ? " selected" : ""}>On-site</option>
                <option value="Remote, with regular travel required"${j.workMode === "Remote, with regular travel required" ? " selected" : ""}>Remote, with regular travel required</option>
              </select>
            </div>
          </div>

          <div class="form-grid form-grid-4">
            <div class="${getFieldWrapClass("salary")}">
              <label class="form-label" for="job-f-smin">Salary Min${getFieldFlagHtml("salary")}</label>
              <input id="job-f-smin" name="salaryMin" type="number" min="0" class="form-input" value="${String(j.salaryMin)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-smax">Salary Max</label>
              <input id="job-f-smax" name="salaryMax" type="number" min="0" class="form-input" value="${String(j.salaryMax)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-scurr">Currency</label>
              <select id="job-f-scurr" name="salaryCurrency" class="form-select">
                ${["USD", "EUR", "GBP", "CAD", "AUD", "CHF"]
                  .map((c) => `<option value="${c}"${(j.salaryCurrency || "USD") === c ? " selected" : ""}>${c}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-sunit">Unit</label>
              <select id="job-f-sunit" name="salaryUnit" class="form-select">
                <option value="year"${j.salaryUnit === "year" ? " selected" : ""}>Per year</option>
                <option value="hour"${j.salaryUnit === "hour" ? " selected" : ""}>Per hour</option>
              </select>
            </div>
          </div>

          <div class="form-grid form-grid-2">
            <div class="form-field">
              <label class="form-label" for="job-f-slabel">Display Salary Label (optional override)</label>
              <input id="job-f-slabel" name="salaryLabel" class="form-input" placeholder="$235,200 – $279,000" value="${escapeHtml(j.salaryDisplay || j.salaryLabel)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-snote">Salary Note</label>
              <input id="job-f-snote" name="salaryNote" class="form-input" placeholder="base + eligible incentive compensation" value="${escapeHtml(j.salaryNote ?? "")}" />
            </div>
          </div>

          <div class="form-grid form-grid-4">
            <div class="form-field">
              <label class="form-label" for="job-f-posted">Posted Date</label>
              <input id="job-f-posted" name="postedDate" type="date" class="form-input" value="${escapeHtml(j.postedDate)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-deadline">Deadline</label>
              <input id="job-f-deadline" name="applicationDeadline" type="date" class="form-input" value="${escapeHtml(j.applicationDeadline ?? "")}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-urgency">Urgency</label>
              <select id="job-f-urgency" name="urgency" class="form-select">
                ${URGENCY_OPTIONS.map(
                  (u) =>
                    `<option value="${u}"${(j.urgency ?? "Standard") === u ? " selected" : ""}>${u}</option>`,
                ).join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-status">Status</label>
              <select id="job-f-status" name="status" class="form-select">
                <option value="draft"${currentStatus === "draft" ? " selected" : ""}>Draft (hidden)</option>
                <option value="open"${currentStatus === "open" ? " selected" : ""}>Open</option>
                <option value="filled"${currentStatus === "filled" ? " selected" : ""}>Filled (taken)</option>
                <option value="on_hold"${currentStatus === "on_hold" ? " selected" : ""}>On hold</option>
                <option value="closed"${currentStatus === "closed" ? " selected" : ""}>Closed</option>
              </select>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="job-f-fillednote">Filled Note (optional, shown when Filled)</label>
            <input id="job-f-fillednote" name="filledNote" class="form-input" maxlength="600" placeholder="Placed with a candidate" value="${escapeHtml(j.filledNote ?? "")}" />
          </div>

          <div class="form-grid form-grid-3">
            <div class="form-field">
              <label class="form-label" for="job-f-imgkey">Fallback Image Category</label>
              <select id="job-f-imgkey" name="imageKey" class="form-select">
                ${(
                  IMAGE_KEY_OPTIONS.includes(j.imageKey)
                    ? IMAGE_KEY_OPTIONS
                    : [j.imageKey, ...IMAGE_KEY_OPTIONS]
                )
                  .map(
                    (k) => `<option value="${escapeHtml(k)}"${j.imageKey === k ? " selected" : ""}>${escapeHtml(k)}</option>`,
                  )
                  .join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-imgfile">Job image (JPG, PNG, WebP, max 5 MB)</label>
              <div data-job-img-dropzone style="display:flex;flex-direction:column;gap:0.45rem;padding:0.65rem;border:1px dashed var(--border-strong, var(--border));border-radius:var(--radius-sm);">
                ${
                  j.jobImageUrl
                    ? `<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                        <img src="${escapeHtml(sanitizeExternalUrl(j.jobImageUrl))}" alt="" style="width:56px;height:40px;object-fit:cover;border-radius:6px;border:1px solid var(--border);" />
                        ${isExternalLinkUrl(j.jobImageUrl, j.jobImageStoragePath) ? `<span class="admin-tag is-warn">External link</span>` : `<span class="admin-tag">Uploaded</span>`}
                        <button type="button" class="btn btn-outline btn-xs" data-remove-job-image>Remove</button>
                      </div>`
                    : `<span class="meta-line" style="margin:0;">Upload from device or choose from library.</span>`
                }
                <div style="display:flex;gap:0.45rem;align-items:center;flex-wrap:wrap;">
                  <input id="job-f-imgfile" type="file" accept="image/jpeg,image/png,image/webp" class="form-input" style="padding:0.3rem;font-size:0.78rem;flex:1;min-width:140px;" />
                  <button type="button" class="btn btn-outline btn-xs" style="white-space:nowrap;" data-open-job-image-picker>Pick from library</button>
                </div>
                ${
                  state.jobImageProgress !== null
                    ? `<div class="admin-upload-bar-wrap">
                        <div class="admin-upload-bar" style="width:${state.jobImageProgress}%;"></div>
                        <span>Uploading&hellip; ${state.jobImageProgress}%</span>
                        <button type="button" class="btn btn-outline btn-xs" data-cancel-job-img-upload>Cancel</button>
                      </div>`
                    : ""
                }
                ${state.jobImageError ? `<span class="meta-line" style="color:var(--danger);font-weight:600;">${escapeHtml(state.jobImageError)}</span>` : ""}
              </div>
            </div>
            <div class="form-field">
              <label class="form-label" for="job-f-logofile">Company logo (JPG, PNG, WebP, max 5 MB)</label>
              <div data-company-logo-dropzone style="display:flex;flex-direction:column;gap:0.45rem;padding:0.65rem;border:1px dashed var(--border-strong, var(--border));border-radius:var(--radius-sm);">
                ${
                  j.companyLogoUrl
                    ? `<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                        <img src="${escapeHtml(sanitizeExternalUrl(j.companyLogoUrl))}" alt="" style="width:40px;height:40px;object-fit:contain;border-radius:6px;border:1px solid var(--border);background:var(--surface);" />
                        ${isExternalLinkUrl(j.companyLogoUrl, j.companyLogoStoragePath) ? `<span class="admin-tag is-warn">External link</span>` : `<span class="admin-tag">Uploaded</span>`}
                        <button type="button" class="btn btn-outline btn-xs" data-remove-company-logo>Remove</button>
                      </div>`
                    : `<span class="meta-line" style="margin:0;">Optional device upload.</span>`
                }
                <input id="job-f-logofile" type="file" accept="image/jpeg,image/png,image/webp" class="form-input" style="padding:0.3rem;font-size:0.78rem;" />
                ${
                  state.companyLogoProgress !== null
                    ? `<div class="admin-upload-bar-wrap">
                        <div class="admin-upload-bar" style="width:${state.companyLogoProgress}%;"></div>
                        <span>Uploading&hellip; ${state.companyLogoProgress}%</span>
                        <button type="button" class="btn btn-outline btn-xs" data-cancel-logo-upload>Cancel</button>
                      </div>`
                    : ""
                }
                ${state.companyLogoError ? `<span class="meta-line" style="color:var(--danger);font-weight:600;">${escapeHtml(state.companyLogoError)}</span>` : ""}
              </div>
            </div>
          </div>

          <div style="display:grid;gap:0.75rem;">
            <label class="app-check-card" style="max-width:260px;">
              <input type="checkbox" name="featured"${j.featured ? " checked" : ""} />
              <span>Mark as Featured Role</span>
            </label>
            <div style="display:grid;gap:0.65rem;padding:0.85rem;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-alt);">
              <label class="app-check-card" style="max-width:360px;">
                <input type="checkbox" name="affiliateEligible"${j.affiliateEligible ? " checked" : ""} />
                <span>Eligible for Affiliate Recruiter Referrals</span>
              </label>
              <div class="form-grid form-grid-2">
                <div class="form-field">
                  <label class="form-label" for="job-f-affrate">Affiliate Commission Rate (%)</label>
                  <input id="job-f-affrate" name="affiliateCommissionRate" type="number" min="0" max="100" step="0.5" class="form-input" placeholder="e.g. 10" value="${typeof j.affiliateCommissionRate === "number" ? String(j.affiliateCommissionRate) : ""}" />
                </div>
                <div class="form-field">
                  <label class="form-label" for="job-f-affnote">Affiliate Commission Note (optional)</label>
                  <input id="job-f-affnote" name="affiliateCommissionNote" class="form-input" maxlength="300" placeholder="Shown in Affiliate Portal only" value="${escapeHtml(j.affiliateCommissionNote ?? "")}" />
                </div>
              </div>
            </div>
          </div>

          <div class="${getFieldWrapClass("companyOverview")}">
            <label class="form-label" for="job-f-compoverview">Company Overview${getFieldFlagHtml("companyOverview")}</label>
            <textarea id="job-f-compoverview" name="companyOverview" rows="4" class="form-textarea">${escapeHtml(j.companyOverview ?? "")}</textarea>
          </div>
          <div class="${getFieldWrapClass("roleOverview")}">
            <label class="form-label" for="job-f-roleoverview">Role Overview / Summary *${getFieldFlagHtml("roleOverview")}</label>
            <textarea id="job-f-roleoverview" name="roleOverview" rows="4" class="form-textarea">${escapeHtml(j.roleOverview ?? j.summary)}</textarea>
          </div>
          <div class="${getFieldWrapClass("responsibilities")}">
            <label class="form-label" for="job-f-resp">Responsibilities (one per line) *${getFieldFlagHtml("responsibilities")}</label>
            <textarea id="job-f-resp" name="responsibilities" rows="6" class="form-textarea">${escapeHtml((j.responsibilities ?? []).join("\n"))}</textarea>
          </div>
          <div class="${getFieldWrapClass("requirements")}">
            <label class="form-label" for="job-f-reqexp">Required Experience (one per line) *${getFieldFlagHtml("requirements")}</label>
            <textarea id="job-f-reqexp" name="requiredExperience" rows="5" class="form-textarea">${escapeHtml((j.requiredExperience ?? []).join("\n"))}</textarea>
          </div>
          <div class="form-field">
            <label class="form-label" for="job-f-reqqual">Required Qualifications (one per line)</label>
            <textarea id="job-f-reqqual" name="requiredQualifications" rows="4" class="form-textarea">${escapeHtml((j.requiredQualifications ?? j.requirements ?? []).join("\n"))}</textarea>
          </div>
          <div class="${getFieldWrapClass("preferredQualifications")}">
            <label class="form-label" for="job-f-prefqual">Preferred Qualifications (one per line)${getFieldFlagHtml("preferredQualifications")}</label>
            <textarea id="job-f-prefqual" name="preferredQualifications" rows="3" class="form-textarea">${escapeHtml((j.preferredQualifications ?? []).join("\n"))}</textarea>
          </div>
          <div class="form-field">
            <label class="form-label" for="job-f-comp">Competencies Expected (one per line)</label>
            <textarea id="job-f-comp" name="competenciesExpected" rows="3" class="form-textarea">${escapeHtml((j.competenciesExpected ?? []).join("\n"))}</textarea>
          </div>
          <div class="form-field">
            <label class="form-label" for="job-f-extra">Additional Sections (format: <code>## Heading</code> followed by text)</label>
            <textarea id="job-f-extra" name="additionalSectionsText" rows="4" class="form-textarea" placeholder="## Benefits&#10;• Health, dental, and vision coverage">${escapeHtml(serializeAdditionalSections(j.additionalSections))}</textarea>
          </div>
          <div class="form-field">
            <label class="form-label" for="job-f-internal">Internal Notes (Admin only — never shown publicly)</label>
            <textarea id="job-f-internal" name="internalNotes" rows="3" class="form-textarea" placeholder="Private recruiter notes or flagged sentences...">${escapeHtml(state.jobInternalNotes)}</textarea>
          </div>

          <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" data-cancel-job-edit>Cancel</button>
            <button type="button" class="btn btn-outline btn-sm" data-save-job-draft>Save as draft</button>
            <button type="submit" class="btn btn-primary btn-sm" id="admin-job-save-btn">${isEditing ? "Save & Publish" : "Publish"}</button>
          </div>
        </form>

        <div data-job-preview-host>${renderJobLivePreview(j)}</div>
      </div>
    `;
  }

  const counts = {
    open: state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "open").length,
    draft: state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "draft").length,
    filled: state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "filled").length,
    on_hold: state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "on_hold").length,
    closed: state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "closed").length,
    archived: state.jobs.filter((j) => Boolean(j.archived)).length,
  };

  const tabPool = state.jobs.filter((job) => {
    if (state.jobSubTab === "archived") return Boolean(job.archived);
    if (job.archived) return false;
    return getJobStatusValue(job) === state.jobSubTab;
  });

  const term = state.jobSearch.trim().toLowerCase();
  const filtered = tabPool.filter((job) => {
    if (!term) return true;
    const hay = `${job.title} ${job.companyName ?? job.company} ${job.location} ${job.industry}`.toLowerCase();
    return hay.includes(term);
  });

  const selectedSet = new Set(state.selectedJobIds.filter((id) => filtered.some((j) => j.id === id)));
  const allChecked = filtered.length > 0 && selectedSet.size === filtered.length;
  const missingSlugCount = state.jobs.filter((j) => !j.slug || !j.slug.trim()).length;

  const jobSubTabs: Array<{ key: JobSubTab; label: string; count: number }> = [
    { key: "open", label: "Open", count: counts.open },
    { key: "draft", label: "Drafts", count: counts.draft },
    { key: "filled", label: "Filled", count: counts.filled },
    { key: "on_hold", label: "On hold", count: counts.on_hold },
    { key: "closed", label: "Closed", count: counts.closed },
    { key: "archived", label: "Archived", count: counts.archived },
  ];

  return `
    <div class="admin-section-head">
      <div>
        <h2>Jobs Manager</h2>
        <p class="meta-line">Paste a full job description to auto-fill, review drafts privately, mark positions filled, or archive listings.</p>
      </div>
      <div class="admin-head-actions">
        <input id="admin-job-search" type="search" class="form-input admin-search-input" placeholder="Search jobs..." value="${escapeHtml(state.jobSearch)}" />
        ${
          missingSlugCount > 0
            ? `<button type="button" class="btn btn-outline btn-sm" data-backfill-slugs>Backfill slugs (${missingSlugCount})</button>`
            : ""
        }
        ${
          extraJobs.some((ej) => !state.jobs.some((j) => j.id === ej.id))
            ? `<button type="button" class="btn btn-outline btn-sm" data-seed-extra-jobs>Seed Europe roles</button>`
            : ""
        }
        <button type="button" class="btn btn-primary btn-sm" data-create-job>+ Add job</button>
      </div>
    </div>

    <div class="admin-subtabs" role="tablist" aria-label="Job status categories">
      ${jobSubTabs
        .map(
          (t) => `
        <button type="button" role="tab" aria-selected="${state.jobSubTab === t.key ? "true" : "false"}" class="admin-subtab${state.jobSubTab === t.key ? " is-active" : ""}" data-job-subtab="${t.key}">
          <span>${t.label}</span>
          <span class="admin-subtab-count">${t.count}</span>
        </button>`,
        )
        .join("")}
    </div>

    ${
      selectedSet.size > 0
        ? `<div class="admin-bulk-bar">
            <span><strong>${selectedSet.size}</strong> selected</span>
            <div class="admin-row-actions">
              ${
                state.jobSubTab !== "archived"
                  ? `<button type="button" class="btn btn-gold btn-xs" data-bulk-job-action="fill">Mark filled</button>
                     <button type="button" class="btn btn-outline btn-xs" data-bulk-job-action="archive">Archive</button>`
                  : `<button type="button" class="btn btn-outline btn-xs" data-bulk-job-action="restore">Restore</button>`
              }
              ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-bulk-job-action="delete">Delete permanently</button>` : ""}
              <button type="button" class="link-btn" data-bulk-job-clear>Clear</button>
            </div>
          </div>`
        : ""
    }

    <div class="admin-card admin-table-wrap">
      ${
        filtered.length === 0
          ? `<p class="admin-empty-copy" style="padding:1.25rem;">No ${state.jobSubTab.replace("_", " ")} jobs match your filter.</p>`
          : `<table class="admin-table">
              <thead>
                <tr>
                  <th style="width:36px;"><input type="checkbox" id="jobs-select-all" aria-label="Select all visible jobs"${allChecked ? " checked" : ""} /></th>
                  <th>Role</th>
                  <th>Company</th>
                  <th>Location</th>
                  <th>Compensation</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map((job) => {
                    const st = getJobStatusValue(job);
                    const checked = selectedSet.has(job.id);
                    const appCount = state.applications.filter((a) => a.jobId === job.id).length;
                    const canViewPublic = !job.archived && (st === "open" || st === "filled");
                    return `
                  <tr>
                    <td><input type="checkbox" data-job-select="${escapeHtml(job.id)}" aria-label="Select ${escapeHtml(job.title)}"${checked ? " checked" : ""} /></td>
                    <td>
                      <strong>${escapeHtml(job.title)}</strong>
                      ${job.featured ? ' <span class="urgency-badge is-featured">Featured</span>' : ""}
                      ${renderUrgencyBadge(job.urgency)}
                      ${job.sample ? ' <span class="admin-tag">Sample</span>' : ""}
                      <div class="meta-line">${escapeHtml(job.industry)} &middot; Posted ${escapeHtml(formatShortDate(job.postedDate))}${appCount > 0 ? ` &middot; ${appCount} app${appCount === 1 ? "" : "s"}` : ""}</div>
                      ${st === "filled" && job.filledNote ? `<div class="meta-line"><strong>Note:</strong> ${escapeHtml(job.filledNote)}</div>` : ""}
                    </td>
                    <td>${escapeHtml(job.companyName ?? job.company)}</td>
                    <td>${escapeHtml(job.location)}</td>
                    <td>${escapeHtml(job.salaryDisplay || job.salaryLabel)}</td>
                    <td>${renderJobStatusPill(job)}</td>
                    <td>
                      <div class="admin-row-actions">
                        ${canViewPublic ? `<a href="/jobs/${encodeURIComponent(getJobSlug(job))}" target="_blank" rel="noopener" class="btn btn-outline btn-xs">View</a>` : ""}
                        <button type="button" class="btn btn-outline btn-xs" data-edit-job="${escapeHtml(job.id)}">Edit</button>
                        <button type="button" class="btn btn-outline btn-xs" data-dup-job="${escapeHtml(job.id)}">Duplicate</button>
                        ${
                          !job.archived
                            ? `
                              ${st !== "filled" ? `<button type="button" class="btn btn-gold btn-xs" data-mark-filled-job="${escapeHtml(job.id)}">Mark as filled</button>` : ""}
                              ${st !== "on_hold" ? `<button type="button" class="btn btn-outline btn-xs" data-set-job-status="${escapeHtml(job.id)}" data-target-status="on_hold">Put on hold</button>` : ""}
                              ${st !== "open" ? `<button type="button" class="btn btn-outline btn-xs" data-set-job-status="${escapeHtml(job.id)}" data-target-status="open">Reopen</button>` : ""}
                              <button type="button" class="btn btn-outline btn-xs" data-archive-job="${escapeHtml(job.id)}">Archive</button>
                            `
                            : `<button type="button" class="btn btn-outline btn-xs" data-restore-job="${escapeHtml(job.id)}">Restore</button>`
                        }
                        ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-del-job="${escapeHtml(job.id)}">Delete</button>` : ""}
                      </div>
                    </td>
                  </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderJobSeekerDetail(app: JobApplicationRecord): string {
  const safeResumeUrl = sanitizeExternalUrl(app.resumeUrl);
  const hasResume = Boolean(safeResumeUrl || app.resumeStoragePath);
  const safeLinkedIn = sanitizeExternalUrl(app.linkedInUrl);
  const targetRole = app.primaryTargetRole || app.positionApplyingFor || "General Candidate Profile";
  const openJobs = state.jobs.filter((j) => !j.archived && getJobStatusValue(j) === "open");

  const reqResumeMailto = `mailto:${encodeURIComponent(app.email)}?subject=${encodeURIComponent(`Resume Request — ${targetRole} (${app.referenceNumber})`)}&body=${encodeURIComponent(`Hello ${app.fullName},\n\nThank you for sharing your profile for "${targetRole}" (${app.referenceNumber}) with Piers Fisher Agency. Whenever convenient, please reply to this message with your most recent resume attached (PDF, DOC, or DOCX).\n\nBest regards,\nPiers Fisher Agency`)}`;
  const matchedUploads = getMatchedResumeUploads(app);

  const salaryDisplay = app.salaryFlexible
    ? `${app.salaryMin || app.salaryMax ? `${app.salaryCurrency || "USD"} ${app.salaryMin || "—"} – ${app.salaryMax || "—"} (Flexible)` : "Flexible"}`
    : app.salaryMin || app.salaryMax
      ? `${app.salaryCurrency || "USD"} ${app.salaryMin || "—"} – ${app.salaryMax || "—"}`
      : app.expectedSalary || "Not specified";

  const forwardSummary = [
    `Candidate Profile: ${app.fullName}`,
    `Reference: ${app.referenceNumber}`,
    `Target Role: ${targetRole}`,
    `Alt Titles: ${(app.altTargetRoles ?? []).join(", ") || "None"}`,
    `Seniority / Department: ${app.seniorityLevel || "—"} / ${app.department || "—"}`,
    `Industries: ${[...(app.industries ?? []), app.industryOther].filter(Boolean).join(", ") || "—"}`,
    `Employment Type: ${(app.employmentTypesWanted ?? []).join(", ") || "—"}`,
    `Work Arrangement: ${app.workArrangement || "—"}`,
    `Current Location: ${app.location}`,
    `Preferred Locations: ${(app.preferredLocations ?? []).join(", ") || app.preferredLocation || "Flexible"} (Relocation: ${app.openToRelocation || "—"})`,
    `Target Salary: ${salaryDisplay}`,
    `Availability: ${app.availability || app.earliestStartDate || "—"}`,
    `Experience: ${app.yearsExperience || "—"}`,
    `Current/Recent Role: ${app.currentEmployerTitle || "—"}`,
    `Education: ${app.educationLevel || "—"}${app.certifications ? ` | Certs: ${app.certifications}` : ""}`,
    `Skills: ${(app.skills ?? []).join(", ") || "—"}`,
    `Work Authorization: ${app.workAuthorized || "—"} | Visa Sponsorship: ${app.needsVisaSponsorship || "—"}`,
    `LinkedIn: ${safeLinkedIn || "Not provided"}`,
    `Resume: ${hasResume ? app.resumeFileName || "Attached (admin link)" : "No resume attached"}`,
    `Email: ${app.email} | Phone: ${app.phone}`,
    "",
    `Ideal Role & Strengths:`,
    app.idealRoleSummary || app.coverNote || "None provided",
  ].join("\n");

  const forwardMailto = `mailto:?subject=${encodeURIComponent(`Candidate Profile: ${app.fullName} — ${targetRole}`)}&body=${encodeURIComponent(forwardSummary)}`;
  const statusChoices = SEEKER_STATUSES.includes(app.status)
    ? SEEKER_STATUSES
    : APPLICATION_STATUSES;

  return `
    <div class="admin-detail-head">
      <div>
        <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
          <h3>${escapeHtml(app.fullName)}</h3>
          <span class="admin-status-pill is-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span>
          ${hasResume ? `<span class="admin-tag">Resume attached</span>` : `<span class="admin-no-resume-badge">No resume attached</span>`}
        </div>
        <p class="admin-seeker-headline">${escapeHtml(targetRole)}</p>
        <p class="meta-line" style="margin-top:0.25rem;">
          ${escapeHtml(app.referenceNumber)} &middot;
          Job Seeker Profile &middot;
          Submitted ${escapeHtml(formatDateTime(app.createdAt))}
          ${app.matchedJobTitle ? ` &middot; Matched to <strong>${escapeHtml(app.matchedJobTitle)}</strong>` : ""}
        </p>
      </div>
      <div class="admin-row-actions">
        <select id="admin-app-status" class="form-select admin-inline-select" aria-label="Profile status">
          ${statusChoices
            .map(
              (s) => `<option value="${s}"${app.status === s ? " selected" : ""}>${s}</option>`,
            )
            .join("")}
        </select>
        <button type="button" class="btn btn-outline btn-xs" data-app-toggle-read="${escapeHtml(app.id)}">${app.read ? "Mark Unread" : "Mark Read"}</button>
        ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-app-delete="${escapeHtml(app.id)}">Delete</button>` : ""}
      </div>
    </div>

    <div class="admin-detail-actions">
      ${
        safeResumeUrl
          ? `<a href="${escapeHtml(safeResumeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Resume download (${escapeHtml(app.resumeFileName || "file")}${app.resumeSizeBytes ? ` &middot; ${formatFileSize(app.resumeSizeBytes)}` : ""})</a>`
          : app.resumeStoragePath
            ? `<button type="button" class="btn btn-primary btn-sm" data-download-resume-path="${escapeHtml(app.resumeStoragePath)}">Resume download (${escapeHtml(app.resumeFileName || "file")}${app.resumeSizeBytes ? ` &middot; ${formatFileSize(app.resumeSizeBytes)}` : ""})</button>`
            : `<a href="${reqResumeMailto}" class="btn btn-outline btn-sm">Request resume</a>`
      }
      <a href="${forwardMailto}" class="btn btn-gold btn-sm">Forward to employer</a>
      <a href="mailto:${encodeURIComponent(app.email)}" class="btn btn-outline btn-sm">Email candidate</a>
    </div>

    <div class="admin-match-bar">
      <label class="form-label" for="admin-match-job-select" style="margin:0;white-space:nowrap;">Match to a job:</label>
      <select id="admin-match-job-select" class="form-select admin-inline-select">
        <option value="">Select an open job...</option>
        ${openJobs
          .map((j) => {
            const label = `${j.title} (${j.companyName ?? j.company}) — ${j.location}`;
            return `<option value="${escapeHtml(j.id)}"${app.matchedJobId === j.id ? " selected" : ""}>${escapeHtml(label)}</option>`;
          })
          .join("")}
      </select>
      <button type="button" class="btn btn-primary btn-sm" data-match-job-btn="${escapeHtml(app.id)}">Match</button>
    </div>

    <div class="admin-detail-grid">
      <div class="admin-detail-box">
        <h4>About &amp; Contact</h4>
        <dl class="admin-dl">
          <dt>Email</dt><dd><a href="mailto:${escapeHtml(app.email)}">${escapeHtml(app.email)}</a></dd>
          <dt>Phone</dt><dd>${escapeHtml(app.phone)}</dd>
          <dt>Current location</dt><dd>${escapeHtml(app.location)}</dd>
          <dt>Current status</dt><dd>${escapeHtml(app.currentStatus || "—")}</dd>
          <dt>LinkedIn / portfolio</dt><dd>${safeLinkedIn ? `<a href="${escapeHtml(safeLinkedIn)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeLinkedIn)}</a>` : "—"}</dd>
          <dt>How they heard about us</dt><dd>${escapeHtml(app.hearAboutUs || "—")}</dd>
          <dt>Consent &amp; signature</dt><dd>${app.consentConfirmed ? "Confirmed" : "No"} &middot; Signed: <strong>${escapeHtml(app.signature || "—")}</strong></dd>
        </dl>
      </div>

      <div class="admin-detail-box">
        <h4>Target Role Preferences</h4>
        <dl class="admin-dl">
          <dt>Primary target role</dt><dd><strong>${escapeHtml(targetRole)}</strong></dd>
          <dt>Alternative titles</dt><dd>${(app.altTargetRoles ?? []).length ? `<div class="admin-chip-row">${(app.altTargetRoles ?? []).map((t) => `<span class="admin-chip">${escapeHtml(t)}</span>`).join("")}</div>` : "—"}</dd>
          <dt>Industries</dt><dd>${escapeHtml([...(app.industries ?? []), app.industryOther].filter(Boolean).join(", ") || "—")}</dd>
          <dt>Seniority &amp; department</dt><dd>${escapeHtml(app.seniorityLevel || "—")} &middot; ${escapeHtml(app.department || "—")}</dd>
          <dt>Employment type</dt><dd>${escapeHtml((app.employmentTypesWanted ?? []).join(", ") || "—")}</dd>
          <dt>Work arrangement</dt><dd>${escapeHtml(app.workArrangement || "—")}</dd>
          <dt>Preferred locations</dt><dd>${escapeHtml((app.preferredLocations ?? []).join(", ") || app.preferredLocation || "Flexible")} &middot; Relocation: ${escapeHtml(app.openToRelocation || "—")}</dd>
          <dt>Target salary range</dt><dd>${escapeHtml(salaryDisplay)}</dd>
          <dt>Availability</dt><dd>${escapeHtml(app.availability || app.earliestStartDate || "—")}</dd>
          ${app.avoidRoles ? `<dt>Roles / industries to avoid</dt><dd>${escapeHtml(app.avoidRoles)}</dd>` : ""}
        </dl>
      </div>
    </div>

    <div class="admin-detail-box" style="margin-top:1rem;">
      <h4>Background &amp; Work Authorization</h4>
      <div class="admin-detail-grid">
        <dl class="admin-dl">
          <dt>Total years of experience</dt><dd>${escapeHtml(app.yearsExperience || "—")}</dd>
          <dt>Current / most recent title &amp; employer</dt><dd>${escapeHtml(app.currentEmployerTitle || "—")}</dd>
          <dt>Highest education</dt><dd>${escapeHtml(app.educationLevel || "—")}</dd>
          <dt>Certifications</dt><dd>${escapeHtml(app.certifications || "—")}</dd>
        </dl>
        <dl class="admin-dl">
          <dt>Legally authorized to work</dt><dd><strong>${escapeHtml(app.workAuthorized || "—")}</strong></dd>
          <dt>Will need visa sponsorship</dt><dd><strong>${escapeHtml(app.needsVisaSponsorship || "—")}</strong></dd>
          <dt>Top skills</dt><dd>${(app.skills ?? []).length ? `<div class="admin-chip-row">${(app.skills ?? []).map((s) => `<span class="admin-chip">${escapeHtml(s)}</span>`).join("")}</div>` : "—"}</dd>
        </dl>
      </div>
      <div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--border);">
        <dt style="font-weight:700;color:var(--text-muted);font-size:0.76rem;margin-bottom:0.25rem;">Ideal role &amp; strengths</dt>
        <p class="admin-msg-body" style="margin:0;font-size:0.88rem;">${escapeHtml(app.idealRoleSummary || app.coverNote || "—")}</p>
      </div>
    </div>

    ${
      matchedUploads.length > 0
        ? `<div class="admin-detail-box" style="margin-top:1rem;">
            <h4>Follow-up Resumes Received (${matchedUploads.length})</h4>
            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:0.5rem;">
              ${matchedUploads
                .map(
                  (u) => `<li style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:var(--radius-sm);">
                    <div>
                      <strong>${escapeHtml(u.resumeFileName)}</strong>
                      <div class="meta-line">${escapeHtml(formatFileSize(u.resumeSizeBytes))} &middot; Ref ${escapeHtml(u.referenceNumber)} &middot; ${escapeHtml(formatDateTime(u.createdAt))}</div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        u.resumeStoragePath
                          ? `<button type="button" class="btn btn-primary btn-xs" data-download-resume-path="${escapeHtml(u.resumeStoragePath)}">Download</button>`
                          : sanitizeExternalUrl(u.resumeUrl)
                            ? `<a href="${escapeHtml(sanitizeExternalUrl(u.resumeUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Download</a>`
                            : ""
                      }
                      ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-del-resume-upload="${escapeHtml(u.id)}">Delete</button>` : ""}
                    </div>
                  </li>`,
                )
                .join("")}
            </ul>
          </div>`
        : ""
    }

    <div class="admin-detail-box" style="margin-top:1rem;">
      <label class="form-label" for="admin-app-notes">Private Partner Notes (Admin only)</label>
      <textarea id="admin-app-notes" rows="3" class="form-textarea" placeholder="Add internal notes, matched roles, or follow-up dates...">${escapeHtml(app.adminNotes ?? "")}</textarea>
      <div style="margin-top:0.65rem;display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn-primary btn-sm" data-app-save-notes="${escapeHtml(app.id)}">Save Notes</button>
      </div>
    </div>
  `;
}

function renderApplicationDetail(app: JobApplicationRecord): string {
  if (app.type === "generalSeeker") {
    return renderJobSeekerDetail(app);
  }

  const safeResumeUrl = sanitizeExternalUrl(app.resumeUrl);
  const hasResume = Boolean(safeResumeUrl || app.resumeStoragePath);
  const safeLinkedIn = sanitizeExternalUrl(app.linkedInUrl);
  const positionLine = app.companyName
    ? `${app.positionApplyingFor} (${app.companyName})`
    : app.positionApplyingFor || "Listed Position";
  const reqResumeMailto = `mailto:${encodeURIComponent(app.email)}?subject=${encodeURIComponent(`Resume Request — ${positionLine} (${app.referenceNumber})`)}&body=${encodeURIComponent(`Hello ${app.fullName},\n\nThank you for submitting your application for ${positionLine} (${app.referenceNumber}) with Piers Fisher Agency. Please reply to this message with your most recent resume attached (PDF, DOC, or DOCX).\n\nBest regards,\nPiers Fisher Agency`)}`;
  const matchedUploads = getMatchedResumeUploads(app);

  const forwardSummary = [
    `Candidate: ${app.fullName}`,
    `Reference: ${app.referenceNumber}`,
    `Position: ${positionLine}`,
    `Email: ${app.email}`,
    `Phone: ${app.phone}`,
    `Location: ${app.location} (Preferred: ${app.preferredLocation || "Flexible"})`,
    `Experience: ${app.yearsExperience || "Not specified"}`,
    `Current/Recent Role: ${app.currentEmployerTitle || "Not specified"}`,
    `Skills: ${(app.skills ?? []).join(", ") || "Not listed"}`,
    `Expected Salary: ${app.expectedSalary || "Not specified"}`,
    `Earliest Start: ${app.earliestStartDate || "Not specified"}`,
    `LinkedIn: ${safeLinkedIn || "Not provided"}`,
    `Resume: ${hasResume ? app.resumeFileName || "Attached (admin link)" : "No resume attached"}`,
    `Cover Note: ${app.coverNote || "None"}`,
  ].join("\n");

  const forwardMailto = `mailto:?subject=${encodeURIComponent(`Candidate Profile: ${app.fullName} — ${positionLine}`)}&body=${encodeURIComponent(forwardSummary)}`;

  return `
    <div class="admin-detail-head">
      <div>
        <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
          <h3>${escapeHtml(app.fullName)}</h3>
          <span class="admin-status-pill is-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span>
          ${hasResume ? `<span class="admin-tag">Resume attached</span>` : `<span class="admin-no-resume-badge">No resume attached</span>`}
        </div>
        <p class="meta-line">
          ${escapeHtml(app.referenceNumber)} &middot;
          Job Application &middot;
          Submitted ${escapeHtml(formatDateTime(app.createdAt))}
        </p>
      </div>
      <div class="admin-row-actions">
        <select id="admin-app-status" class="form-select admin-inline-select" aria-label="Application status">
          ${APPLICATION_STATUSES.map(
            (s) => `<option value="${s}"${app.status === s ? " selected" : ""}>${s}</option>`,
          ).join("")}
        </select>
        <button type="button" class="btn btn-outline btn-xs" data-app-toggle-read="${escapeHtml(app.id)}">${app.read ? "Mark Unread" : "Mark Read"}</button>
        ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-app-delete="${escapeHtml(app.id)}">Delete</button>` : ""}
      </div>
    </div>

    <div class="admin-detail-actions">
      ${
        safeResumeUrl
          ? `<a href="${escapeHtml(safeResumeUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Download Resume (${escapeHtml(app.resumeFileName || "file")}${app.resumeSizeBytes ? ` &middot; ${formatFileSize(app.resumeSizeBytes)}` : ""})</a>`
          : app.resumeStoragePath
            ? `<button type="button" class="btn btn-primary btn-sm" data-download-resume-path="${escapeHtml(app.resumeStoragePath)}">Download Resume (${escapeHtml(app.resumeFileName || "file")}${app.resumeSizeBytes ? ` &middot; ${formatFileSize(app.resumeSizeBytes)}` : ""})</button>`
            : `<a href="${reqResumeMailto}" class="btn btn-outline btn-sm">Request resume</a>`
      }
      <a href="${forwardMailto}" class="btn btn-gold btn-sm">Forward to employer</a>
      <a href="mailto:${encodeURIComponent(app.email)}" class="btn btn-outline btn-sm">Email candidate</a>
    </div>

    <div class="admin-detail-grid">
      <div class="admin-detail-box">
        <h4>Applicant Information (1–10)</h4>
        <dl class="admin-dl">
          <dt>1. Position applying for</dt><dd>${escapeHtml(positionLine)}</dd>
          <dt>2. Full name</dt><dd>${escapeHtml(app.fullName)}</dd>
          <dt>3. Employee ID</dt><dd>${escapeHtml(app.employeeId || "—")}</dd>
          <dt>4. Application date</dt><dd>${escapeHtml(app.applicationDate || "—")}</dd>
          <dt>5. Email</dt><dd><a href="mailto:${escapeHtml(app.email)}">${escapeHtml(app.email)}</a></dd>
          <dt>6. Phone</dt><dd>${escapeHtml(app.phone)}</dd>
          <dt>7. Current location</dt><dd>${escapeHtml(app.location)}</dd>
          <dt>8. Preferred location</dt><dd>${escapeHtml(app.preferredLocation || "—")}</dd>
          <dt>9. Employment situation</dt><dd>${escapeHtml((app.employmentSituations ?? []).join(", ") || "—")}</dd>
          <dt>10. Voluntary EEO</dt>
          <dd>Gender: ${escapeHtml(app.gender || "Prefer not to say")} &middot; Veteran: ${escapeHtml(app.veteranStatus || "Prefer not to say")} &middot; Ethnicity: ${escapeHtml(app.ethnicity || "Prefer not to say")}</dd>
        </dl>
      </div>

      <div class="admin-detail-box">
        <h4>Professional Background &amp; Signature</h4>
        <dl class="admin-dl">
          <dt>Years of experience</dt><dd>${escapeHtml(app.yearsExperience || "—")}</dd>
          <dt>Current / recent employer &amp; title</dt><dd>${escapeHtml(app.currentEmployerTitle || "—")}</dd>
          <dt>Expected salary</dt><dd>${escapeHtml(app.expectedSalary || "—")}</dd>
          <dt>Earliest start date</dt><dd>${escapeHtml(app.earliestStartDate || "—")}</dd>
          <dt>LinkedIn / portfolio</dt><dd>${safeLinkedIn ? `<a href="${escapeHtml(safeLinkedIn)}" target="_blank" rel="noopener noreferrer">${escapeHtml(safeLinkedIn)}</a>` : "—"}</dd>
          <dt>Skills</dt><dd>${escapeHtml((app.skills ?? []).join(", ") || "—")}</dd>
          <dt>Cover note</dt><dd>${escapeHtml(app.coverNote || "—")}</dd>
          <dt>Consent &amp; signature</dt><dd>${app.consentConfirmed ? "Confirmed" : "No"} &middot; Signed: <strong>${escapeHtml(app.signature || "—")}</strong></dd>
        </dl>
      </div>
    </div>

    ${
      app.compliance
        ? `<div class="admin-detail-box" style="margin-top:1rem;">
            <h4>Eligibility &amp; Disclosures (11–18)</h4>
            <dl class="admin-dl admin-dl-wide">
              ${COMPLIANCE_QUESTIONS.map((q) => {
                const entry = app.compliance?.[q.key];
                const answer = entry?.answer ?? "—";
                return `
                  <dt>${q.number}. ${escapeHtml(q.prompt)}</dt>
                  <dd><strong>${escapeHtml(answer)}</strong></dd>
                `;
              }).join("")}
            </dl>
          </div>`
        : ""
    }

    ${
      matchedUploads.length > 0
        ? `<div class="admin-detail-box" style="margin-top:1rem;">
            <h4>Follow-up Resumes Received (${matchedUploads.length})</h4>
            <ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:0.5rem;">
              ${matchedUploads
                .map(
                  (u) => `<li style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:var(--radius-sm);">
                    <div>
                      <strong>${escapeHtml(u.resumeFileName)}</strong>
                      <div class="meta-line">${escapeHtml(formatFileSize(u.resumeSizeBytes))} &middot; Ref ${escapeHtml(u.referenceNumber)} &middot; ${escapeHtml(formatDateTime(u.createdAt))}</div>
                    </div>
                    <div class="admin-row-actions">
                      ${
                        u.resumeStoragePath
                          ? `<button type="button" class="btn btn-primary btn-xs" data-download-resume-path="${escapeHtml(u.resumeStoragePath)}">Download</button>`
                          : sanitizeExternalUrl(u.resumeUrl)
                            ? `<a href="${escapeHtml(sanitizeExternalUrl(u.resumeUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-xs">Download</a>`
                            : ""
                      }
                      ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-del-resume-upload="${escapeHtml(u.id)}">Delete</button>` : ""}
                    </div>
                  </li>`,
                )
                .join("")}
            </ul>
          </div>`
        : ""
    }

    <div class="admin-detail-box" style="margin-top:1rem;">
      <label class="form-label" for="admin-app-notes">Private Partner Notes (Admin only)</label>
      <textarea id="admin-app-notes" rows="3" class="form-textarea" placeholder="Add internal interview impressions, follow-up dates, or client feedback...">${escapeHtml(app.adminNotes ?? "")}</textarea>
      <div style="margin-top:0.65rem;display:flex;justify-content:flex-end;">
        <button type="button" class="btn btn-primary btn-sm" data-app-save-notes="${escapeHtml(app.id)}">Save Notes</button>
      </div>
    </div>
  `;
}

function renderApplicationsTab(): string {
  const jobApps = state.applications.filter((a) => a.type !== "generalSeeker");
  const seekers = state.applications.filter((a) => a.type === "generalSeeker");
  const activePool = state.appTypeTab === "generalSeeker" ? seekers : jobApps;

  const uniqueJobs = Array.from(
    new Set(
      activePool
        .map((a) => a.primaryTargetRole || a.positionApplyingFor)
        .filter(Boolean),
    ),
  ).sort();

  const q = state.appSearch.trim().toLowerCase();
  const filtered = activePool.filter((app) => {
    const label = app.primaryTargetRole || app.positionApplyingFor || "";
    if (state.appJobFilter && label !== state.appJobFilter) return false;
    if (state.appStatusFilter && app.status !== state.appStatusFilter) return false;
    if (q) {
      const hay = `${app.fullName} ${app.email} ${app.referenceNumber} ${label} ${(app.skills ?? []).join(" ")} ${(app.altTargetRoles ?? []).join(" ")} ${(app.industries ?? []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const selected =
    filtered.find((a) => a.id === state.selectedAppId) ?? filtered[0] ?? null;
  if (selected && state.selectedAppId !== selected.id) {
    state.selectedAppId = selected.id;
  }

  return `
    <div class="admin-section-head">
      <div>
        <h2>Applications Inbox</h2>
        <p class="meta-line">Manage listed-job applications and confidential job seeker profiles separately.</p>
      </div>
      <div class="admin-head-actions">
        <input id="admin-app-search" type="search" class="form-input admin-search-input" placeholder="Search name, ref, skill..." value="${escapeHtml(state.appSearch)}" />
        <select id="admin-app-job-filter" class="form-select admin-inline-select" aria-label="Filter by role">
          <option value="">All roles</option>
          ${uniqueJobs
            .map(
              (pos) =>
                `<option value="${escapeHtml(pos)}"${state.appJobFilter === pos ? " selected" : ""}>${escapeHtml(pos)}</option>`,
            )
            .join("")}
        </select>
        <select id="admin-app-status-filter" class="form-select admin-inline-select" aria-label="Filter by status">
          <option value="">All statuses</option>
          ${APPLICATION_STATUSES.map(
            (s) =>
              `<option value="${s}"${state.appStatusFilter === s ? " selected" : ""}>${s}</option>`,
          ).join("")}
        </select>
      </div>
    </div>

    <div class="admin-subtabs" role="tablist" aria-label="Application categories">
      <button type="button" role="tab" aria-selected="${state.appTypeTab === "jobApplication" ? "true" : "false"}" class="admin-subtab${state.appTypeTab === "jobApplication" ? " is-active" : ""}" data-app-type-tab="jobApplication">
        <span>Job applications</span>
        <span class="admin-subtab-count">${jobApps.length}</span>
      </button>
      <button type="button" role="tab" aria-selected="${state.appTypeTab === "generalSeeker" ? "true" : "false"}" class="admin-subtab${state.appTypeTab === "generalSeeker" ? " is-active" : ""}" data-app-type-tab="generalSeeker">
        <span>Job seekers</span>
        <span class="admin-subtab-count">${seekers.length}</span>
      </button>
    </div>

    <div class="admin-split-inbox">
      <aside class="admin-inbox-list">
        ${
          filtered.length === 0
            ? `<p class="admin-empty-copy">No ${state.appTypeTab === "generalSeeker" ? "job seeker profiles" : "job applications"} match your current filter.</p>`
            : filtered
                .map((app) => {
                  const headline =
                    app.type === "generalSeeker"
                      ? app.primaryTargetRole || app.positionApplyingFor || "General Profile"
                      : app.positionApplyingFor || "Listed Position";
                  return `
                <button type="button" class="admin-inbox-item${selected?.id === app.id ? " is-active" : ""}${!app.read ? " is-unread" : ""}" data-select-app="${escapeHtml(app.id)}">
                  <div class="admin-inbox-item-top">
                    <strong>${escapeHtml(app.fullName)}</strong>
                    <span class="admin-status-pill is-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span>
                  </div>
                  <p class="admin-inbox-role">${escapeHtml(headline)}</p>
                  <div class="admin-inbox-meta">
                    <span>${escapeHtml(formatShortDate(new Date(app.createdAt).toISOString().slice(0, 10)))}</span>
                    ${!app.resumeUrl && !app.resumeStoragePath ? `<span class="admin-no-resume-badge">No resume</span>` : ""}
                  </div>
                </button>`;
                })
                .join("")
        }
      </aside>
      <section class="admin-inbox-detail admin-card">
        ${selected ? renderApplicationDetail(selected) : `<p class="admin-empty-copy">Select a submission from the list to inspect full details.</p>`}
      </section>
    </div>
  `;
}

function renderMessagesTab(): string {
  const filtered = state.messages.filter((m) =>
    state.msgTypeFilter === "all" ? true : m.type === state.msgTypeFilter,
  );
  const selected =
    filtered.find((m) => m.id === state.selectedMsgId) ?? filtered[0] ?? null;
  if (selected && state.selectedMsgId !== selected.id) {
    state.selectedMsgId = selected.id;
  }

  return `
    <div class="admin-section-head">
      <div>
        <h2>Messages Inbox</h2>
        <p class="meta-line">Contact form inquiries and employer hiring briefs submitted on the website.</p>
      </div>
      <div class="admin-head-actions">
        <select id="admin-msg-filter" class="form-select admin-inline-select" aria-label="Filter message type">
          <option value="all"${state.msgTypeFilter === "all" ? " selected" : ""}>All messages</option>
          <option value="employerHiring"${state.msgTypeFilter === "employerHiring" ? " selected" : ""}>Employer hiring briefs</option>
          <option value="contact"${state.msgTypeFilter === "contact" ? " selected" : ""}>General contact</option>
        </select>
      </div>
    </div>

    <div class="admin-split-inbox">
      <aside class="admin-inbox-list">
        ${
          filtered.length === 0
            ? `<p class="admin-empty-copy">No messages received yet.</p>`
            : filtered
                .map(
                  (msg) => `
                <button type="button" class="admin-inbox-item${selected?.id === msg.id ? " is-active" : ""}${!msg.read ? " is-unread" : ""}" data-select-msg="${escapeHtml(msg.id)}">
                  <div class="admin-inbox-item-top">
                    <strong>${escapeHtml(msg.name)}</strong>
                    <span class="admin-tag">${msg.type === "employerHiring" ? "Hiring Brief" : "Contact"}</span>
                  </div>
                  <p class="admin-inbox-role">${escapeHtml(msg.company || msg.topic || "General inquiry")}</p>
                  <div class="admin-inbox-meta">
                    <span>${escapeHtml(formatDateTime(msg.createdAt))}</span>
                  </div>
                </button>`,
                )
                .join("")
        }
      </aside>
      <section class="admin-inbox-detail admin-card">
        ${
          !selected
            ? `<p class="admin-empty-copy">Select a message to view full details.</p>`
            : `
              <div class="admin-detail-head">
                <div>
                  <h3>${escapeHtml(selected.name)}</h3>
                  <p class="meta-line">
                    ${selected.type === "employerHiring" ? "Employer Hiring Brief" : "Contact Inquiry"} &middot;
                    ${escapeHtml(formatDateTime(selected.createdAt))}
                  </p>
                </div>
                <div class="admin-row-actions">
                  <button type="button" class="btn btn-outline btn-xs" data-msg-toggle-read="${escapeHtml(selected.id)}">${selected.read ? "Mark Unread" : "Mark Read"}</button>
                  ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-msg-delete="${escapeHtml(selected.id)}">Delete</button>` : ""}
                </div>
              </div>
              <div class="admin-detail-actions">
                <a href="mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.roleTitle || selected.topic || "Your Piers Fisher Agency inquiry"}`)}" class="btn btn-primary btn-sm">Reply by email</a>
              </div>
              <div class="admin-detail-box">
                <dl class="admin-dl">
                  <dt>Email</dt><dd><a href="mailto:${escapeHtml(selected.email)}">${escapeHtml(selected.email)}</a></dd>
                  <dt>Phone</dt><dd>${escapeHtml(selected.phone || "—")}</dd>
                  <dt>Company</dt><dd>${escapeHtml(selected.company || "—")}</dd>
                  <dt>Topic</dt><dd>${escapeHtml(selected.topic || "—")}</dd>
                  <dt>Role Title</dt><dd>${escapeHtml(selected.roleTitle || "—")}</dd>
                  <dt>Engagement Model</dt><dd>${escapeHtml(selected.engagementModel || "—")}</dd>
                  <dt>Message</dt><dd class="admin-msg-body">${escapeHtml(selected.body)}</dd>
                </dl>
              </div>
              <div class="admin-detail-box" style="margin-top:1rem;">
                <label class="form-label" for="admin-msg-notes">Private Partner Notes</label>
                <textarea id="admin-msg-notes" rows="3" class="form-textarea">${escapeHtml(selected.adminNotes ?? "")}</textarea>
                <div style="margin-top:0.65rem;display:flex;justify-content:flex-end;">
                  <button type="button" class="btn btn-primary btn-sm" data-msg-save-notes="${escapeHtml(selected.id)}">Save Notes</button>
                </div>
              </div>
            `
        }
      </section>
    </div>
  `;
}

function renderPlacementsTab(): string {
  return `
    <div class="admin-section-head">
      <div>
        <h2>Placements Manager</h2>
        <p class="meta-line">Add confirmed placements to automatically update the homepage and Jobs board ticker.</p>
      </div>
    </div>

    <div class="admin-two-col">
      <form id="admin-placement-form" class="admin-card admin-form">
        <h3>Record New Placement</h3>
        <div class="form-field">
          <label class="form-label" for="pl-role">Role Placed *</label>
          <input id="pl-role" name="role" class="form-input" required placeholder="Managing Director, Specialty Finance" />
        </div>
        <div class="form-field">
          <label class="form-label" for="pl-company">Company *</label>
          <input id="pl-company" name="company" class="form-input" required placeholder="Regional Commercial Bank" />
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label" for="pl-location">Location *</label>
            <input id="pl-location" name="location" class="form-input" required placeholder="Cleveland, OH / Remote" />
          </div>
          <div class="form-field">
            <label class="form-label" for="pl-date">Placed Date *</label>
            <input id="pl-date" name="placedDate" type="date" class="form-input" required value="${new Date().toISOString().slice(0, 10)}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label" for="pl-test">Client Testimonial (optional)</label>
          <textarea id="pl-test" name="testimonial" rows="3" class="form-textarea" placeholder="Short quote about the placement outcome..."></textarea>
        </div>
        <button type="submit" class="btn btn-primary btn-sm" id="pl-submit-btn">Add Placement</button>
      </form>

      <section class="admin-card">
        <h3>Recorded Placements (${state.placements.length})</h3>
        ${
          state.placements.length === 0
            ? `<p class="admin-empty-copy">No custom placements logged yet. The public ticker falls back to baseline agency highlights.</p>`
            : `<ul class="admin-placement-list">
                ${state.placements
                  .map(
                    (p) => `
                  <li class="admin-placement-item">
                    <div>
                      <strong>${escapeHtml(p.role)}</strong>
                      <p class="meta-line">${escapeHtml(p.company)} &middot; ${escapeHtml(p.location)} &middot; ${escapeHtml(p.placedDate)}</p>
                      ${p.testimonial ? `<p class="admin-placement-quote">&ldquo;${escapeHtml(p.testimonial)}&rdquo;</p>` : ""}
                    </div>
                    ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-del-placement="${escapeHtml(p.id)}">Delete</button>` : ""}
                  </li>`,
                  )
                  .join("")}
              </ul>`
        }
      </section>
    </div>
  `;
}

function renderReviewsTab(): string {
  const pendingCount = state.reviews.filter((r) => r.status === "pending").length;
  const approvedCount = state.reviews.filter((r) => r.status === "approved").length;
  const rejectedCount = state.reviews.filter((r) => r.status === "rejected").length;
  const sampleCount = state.reviews.filter((r) => r.sample === true).length;

  const q = state.reviewSearch.trim().toLowerCase();
  const visible = state.reviews.filter((r) => {
    if (r.status !== state.reviewSubTab) return false;
    if (q) {
      const hay = `${r.displayName} ${r.name} ${r.jobTitle ?? ""} ${r.company ?? ""} ${r.title ?? ""} ${r.text}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const validImportCount = state.reviewImportRows.filter((r) => r.valid).length;

  const reviewCardsHtml =
    visible.length === 0
      ? `<p class="admin-empty-copy">No ${escapeHtml(state.reviewSubTab)} reviews match your current view.</p>`
      : `<div class="admin-reviews-grid">
          ${visible
            .map((r) => {
              const contact = state.reviewContacts[r.id];
              const display = r.displayName || r.name;
              const safePhoto = r.photoUrl ? sanitizeExternalUrl(r.photoUrl) : "";
              const avatarHtml = safePhoto
                ? `<img src="${escapeHtml(safePhoto)}" alt="${escapeHtml(display)}" class="admin-review-avatar" />`
                : `<span class="admin-review-avatar admin-review-initials" style="background:${getInitialsAvatarColor(display)}" aria-hidden="true">${escapeHtml(getReviewInitials(display))}</span>`;
              const stars = `${"&#9733;".repeat(r.rating)}${"&#9734;".repeat(Math.max(0, 5 - r.rating))}`;
              const mailHref = contact?.email
                ? `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent("Thank you for your review of Piers Fisher Agency")}`
                : "";
              const metaLine = [r.jobTitle || r.role, r.company, r.date].filter(Boolean).join(" · ");
              return `
                <article class="admin-review-card${r.featured ? " is-featured" : ""}">
                  <div class="admin-review-card-head">
                    <div class="admin-review-identity">
                      ${avatarHtml}
                      <div>
                        <strong>${escapeHtml(display)}</strong>
                        ${r.name && r.name !== display ? `<span class="meta-line" style="display:block;">Internal: ${escapeHtml(r.name)}</span>` : ""}
                        ${metaLine ? `<span class="meta-line" style="display:block;">${escapeHtml(metaLine)}</span>` : ""}
                      </div>
                    </div>
                    <div class="admin-review-badges">
                      <span class="admin-tag">${r.type === "candidate" ? "Candidate" : "Employer"}</span>
                      <span class="admin-tag">${r.origin === "website" ? "Website" : "Collected"}</span>
                      ${r.verified ? `<span class="admin-tag is-verified">Verified</span>` : ""}
                      ${r.featured ? `<span class="admin-tag is-featured">Featured</span>` : ""}
                      ${r.edited ? `<span class="admin-tag">Edited</span>` : ""}
                      ${r.sample ? `<span class="admin-tag is-warn">Sample</span>` : ""}
                    </div>
                  </div>
                  <div class="admin-review-stars" aria-label="${r.rating} out of 5 stars">${stars}</div>
                  ${r.title ? `<h4 class="admin-review-title">${escapeHtml(r.title)}</h4>` : ""}
                  <p class="admin-review-body">${escapeHtml(r.text)}</p>
                  ${
                    contact?.email
                      ? `<p class="meta-line admin-review-contact">Private email: <strong>${escapeHtml(contact.email)}</strong></p>`
                      : ""
                  }
                  <div class="admin-review-actions">
                    ${r.status !== "approved" ? `<button type="button" class="btn btn-primary btn-xs" data-rev-status="approved" data-rev-id="${escapeHtml(r.id)}">Approve</button>` : ""}
                    ${r.status !== "rejected" ? `<button type="button" class="btn btn-outline btn-xs" data-rev-status="rejected" data-rev-id="${escapeHtml(r.id)}">Reject</button>` : ""}
                    <button type="button" class="btn btn-outline btn-xs" data-rev-edit="${escapeHtml(r.id)}">Edit</button>
                    <button type="button" class="btn btn-outline btn-xs" data-rev-feature="${escapeHtml(r.id)}">${r.featured ? "Unfeature" : "Feature"}</button>
                    ${mailHref ? `<a href="${mailHref}" class="btn btn-outline btn-xs">Reply by email</a>` : ""}
                    ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-rev-delete="${escapeHtml(r.id)}">Delete</button>` : ""}
                  </div>
                </article>`;
            })
            .join("")}
        </div>`;

  const importPreviewHtml =
    state.reviewImportRows.length === 0
      ? ""
      : `
        <div class="admin-import-preview">
          <p class="meta-line" style="margin:0 0 0.65rem;">
            Previewing <strong>${state.reviewImportRows.length}</strong> row(s): <strong>${validImportCount}</strong> valid,
            <strong>${state.reviewImportRows.length - validImportCount}</strong> with errors.
          </p>
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Status</th>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Rating</th>
                  <th>Summary / Error</th>
                </tr>
              </thead>
              <tbody>
                ${state.reviewImportRows
                  .slice(0, 50)
                  .map(
                    (row) => `
                  <tr>
                    <td class="tabular">${row.rowNumber}</td>
                    <td>${row.valid ? '<span class="admin-tag is-verified">Valid</span>' : '<span class="admin-tag is-warn">Error</span>'}</td>
                    <td>${escapeHtml(row.data.name || "—")}</td>
                    <td>${escapeHtml(row.data.type)}</td>
                    <td class="tabular">${row.data.rating}&#9733;</td>
                    <td>${escapeHtml(row.valid ? (row.data.title || row.data.text.slice(0, 64)) : row.error)}</td>
                  </tr>`,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          ${state.reviewImportRows.length > 50 ? `<p class="meta-line" style="margin:0.5rem 0 0;">Showing first 50 of ${state.reviewImportRows.length} rows.</p>` : ""}
          <label class="app-check-card" style="margin-top:0.75rem;">
            <input type="checkbox" id="rev-import-permission"${state.reviewImportPermission ? " checked" : ""} />
            <span>I confirm we have written permission from every reviewer in this batch to publish their review on Piers Fisher Agency.</span>
          </label>
          <div class="admin-head-actions" style="margin-top:0.75rem;">
            <button type="button" class="btn btn-primary btn-sm" id="rev-import-commit-btn"${validImportCount === 0 || !state.reviewImportPermission ? " disabled" : ""}>Import ${validImportCount} valid review${validImportCount === 1 ? "" : "s"}</button>
            <button type="button" class="btn btn-outline btn-sm" id="rev-import-clear-btn">Clear preview</button>
          </div>
        </div>
      `;

  return `
    <div class="admin-section-head">
      <div>
        <h2>Reviews Manager</h2>
        <p class="meta-line">Moderate website submissions, add collected client feedback, and manage what appears on /reviews.</p>
      </div>
      <div class="admin-head-actions">
        ${isOwner() ? `<button type="button" class="btn btn-outline btn-sm" id="export-reviews-csv">Export CSV</button>` : ""}
        ${isOwner() && sampleCount > 0 ? `<button type="button" class="btn btn-danger btn-sm" id="delete-sample-reviews-btn">Delete all sample reviews (${sampleCount})</button>` : ""}
      </div>
    </div>

    <div class="admin-subtabs" role="tablist" aria-label="Review status filter">
      <button type="button" role="tab" aria-selected="${state.reviewSubTab === "pending"}" class="admin-subtab${state.reviewSubTab === "pending" ? " is-active" : ""}" data-rev-tab="pending">Pending (${pendingCount})</button>
      <button type="button" role="tab" aria-selected="${state.reviewSubTab === "approved"}" class="admin-subtab${state.reviewSubTab === "approved" ? " is-active" : ""}" data-rev-tab="approved">Approved (${approvedCount})</button>
      <button type="button" role="tab" aria-selected="${state.reviewSubTab === "rejected"}" class="admin-subtab${state.reviewSubTab === "rejected" ? " is-active" : ""}" data-rev-tab="rejected">Rejected (${rejectedCount})</button>
    </div>

    <div class="admin-toolbar" style="margin:0.85rem 0 1rem;">
      <input id="admin-review-search" class="form-input" type="search" placeholder="Search reviewer, company, title, or text..." value="${escapeHtml(state.reviewSearch)}" />
    </div>

    ${reviewCardsHtml}

    <div class="admin-two-col" style="margin-top:1.75rem;">
      <form id="admin-add-review-form" class="admin-card admin-form">
        <h3>Add Review Manually</h3>
        <p class="meta-line" style="margin:0 0 0.5rem;">Saves as approved, marked <strong>Collected</strong> (not website-verified). Private email is stored only in the admin-only contacts collection.</p>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label" for="rv-name">Full Name *</label>
            <input id="rv-name" name="name" class="form-input" required maxlength="120" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rv-display">Display Name (optional)</label>
            <input id="rv-display" name="displayName" class="form-input" maxlength="120" placeholder="Defaults to full name" />
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label" for="rv-role">Job Title</label>
            <input id="rv-role" name="jobTitle" class="form-input" maxlength="120" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rv-company">Company</label>
            <input id="rv-company" name="company" class="form-input" maxlength="120" />
          </div>
        </div>
        <div class="form-grid form-grid-3">
          <div class="form-field">
            <label class="form-label" for="rv-type">Type</label>
            <select id="rv-type" name="type" class="form-select">
              <option value="employer">Employer</option>
              <option value="candidate">Candidate</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rv-rating">Rating</label>
            <select id="rv-rating" name="rating" class="form-select">
              <option value="5">5 stars</option>
              <option value="4">4 stars</option>
              <option value="3">3 stars</option>
              <option value="2">2 stars</option>
              <option value="1">1 star</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rv-date">Date Label</label>
            <input id="rv-date" name="date" class="form-input" maxlength="40" placeholder="Dec 2026" />
          </div>
        </div>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label class="form-label" for="rv-title">Review Title (optional)</label>
            <input id="rv-title" name="title" class="form-input" maxlength="120" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rv-email">Private Email (optional)</label>
            <input id="rv-email" name="privateEmail" type="email" class="form-input" maxlength="200" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label" for="rv-text">Review Text *</label>
          <textarea id="rv-text" name="text" rows="4" class="form-textarea" required minlength="10" maxlength="${REVIEW_TEXT_MAX}"></textarea>
        </div>
        <label class="app-check-card">
          <input type="checkbox" name="featured" />
          <span>Feature this review near the top of /reviews</span>
        </label>
        <label class="app-check-card">
          <input type="checkbox" name="permissionConfirmed" required />
          <span>I have the reviewer&rsquo;s permission to publish this *</span>
        </label>
        <button type="submit" class="btn btn-primary btn-sm" id="rv-add-btn">Publish Collected Review</button>
      </form>

      <section class="admin-card admin-form">
        <h3>Bulk Import Reviews (CSV or JSON)</h3>
        <p class="meta-line" style="margin:0 0 0.5rem;">
          Upload a <code>.csv</code> or <code>.json</code> file containing reviews you collected with permission. Every imported row is saved as <strong>approved</strong> and <strong>Collected</strong>.
        </p>
        <div class="admin-head-actions" style="margin-bottom:0.75rem;">
          <button type="button" class="btn btn-outline btn-xs" id="rev-download-template">Download CSV Template</button>
        </div>
        <div class="form-field">
          <label class="form-label" for="rev-import-file">Choose CSV or JSON file</label>
          <input id="rev-import-file" type="file" accept=".csv,.json,text/csv,application/json" class="form-input" />
        </div>
        ${state.reviewImportError ? `<p class="admin-banner is-error" role="alert" style="margin:0;">${escapeHtml(state.reviewImportError)}</p>` : ""}
        ${importPreviewHtml}
      </section>
    </div>
  `;
}

function renderContentTab(): string {
  const c = state.content;
  const faqRows = (c.faqs ?? [])
    .map(
      (f, idx) => `
      <div class="admin-faq-row" data-faq-row>
        <input type="hidden" name="faqId_${idx}" value="${escapeHtml(f.id)}" />
        <input name="faqQ_${idx}" class="form-input" placeholder="Question" value="${escapeHtml(f.question)}" />
        <textarea name="faqA_${idx}" rows="2" class="form-textarea" placeholder="Answer">${escapeHtml(f.answer)}</textarea>
        <button type="button" class="btn btn-danger btn-xs" data-remove-faq="${idx}">Remove</button>
      </div>`,
    )
    .join("");

  return `
    <div class="admin-section-head">
      <div>
        <h2>Site Content Editor</h2>
        <p class="meta-line">Edit homepage copy, trust figures, contact details, stats, target roles checklist, FAQs, and review submission availability in real time.</p>
      </div>
    </div>

    <form id="admin-content-form" class="admin-card admin-form">
      <h3>Hero &amp; Contact Information</h3>
      <div class="form-field">
        <label class="form-label" for="sc-eyebrow">Hero Eyebrow</label>
        <input id="sc-eyebrow" name="heroEyebrow" class="form-input" value="${escapeHtml(c.heroEyebrow)}" />
      </div>
      <div class="form-grid form-grid-3">
        <div class="form-field">
          <label class="form-label" for="sc-htop">Headline Line 1 (Bold)</label>
          <input id="sc-htop" name="heroHeadlineTop" class="form-input" value="${escapeHtml(c.heroHeadlineTop)}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="sc-hmid">Headline Line 2 (Light)</label>
          <input id="sc-hmid" name="heroHeadlineMid" class="form-input" value="${escapeHtml(c.heroHeadlineMid)}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="sc-hbot">Headline Line 3 (Bold)</label>
          <input id="sc-hbot" name="heroHeadlineBottom" class="form-input" value="${escapeHtml(c.heroHeadlineBottom)}" />
        </div>
      </div>
      <div class="form-field">
        <label class="form-label" for="sc-tag">Hero Tagline</label>
        <textarea id="sc-tag" name="heroTagline" rows="2" class="form-textarea">${escapeHtml(c.heroTagline)}</textarea>
      </div>
      <div class="form-grid form-grid-2">
        <div class="form-field">
          <label class="form-label" for="sc-addr1">Address Line 1</label>
          <input id="sc-addr1" name="contactAddressLine1" class="form-input" value="${escapeHtml(c.contactAddressLine1)}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="sc-addr2">Address Line 2</label>
          <input id="sc-addr2" name="contactAddressLine2" class="form-input" value="${escapeHtml(c.contactAddressLine2)}" />
        </div>
      </div>
      <div class="form-field">
        <label class="form-label" for="sc-intl">Footer International Countries</label>
        <input id="sc-intl" name="internationalCountries" class="form-input" value="${escapeHtml(c.internationalCountries)}" />
      </div>

      <h3 style="margin-top:0.75rem;">Trust Figures &amp; Review Submissions</h3>
      <div class="form-grid form-grid-3">
        <div class="form-field">
          <label class="form-label" for="sc-founded-year">Founded Year (e.g. 2009)</label>
          <input id="sc-founded-year" name="foundedYear" class="form-input" maxlength="10" value="${escapeHtml(c.foundedYear)}" />
        </div>
        <div class="form-field">
          <label class="form-label" for="sc-total-placements">Total Placements Count</label>
          <input id="sc-total-placements" name="totalPlacementsCount" type="number" min="0" step="1" class="form-input" value="${String(c.totalPlacementsCount)}" />
        </div>
        <div class="form-field" style="display:flex;align-items:flex-end;">
          <label class="app-check-card" style="width:100%;">
            <input type="checkbox" name="reviewsOpen"${c.reviewsOpen ? " checked" : ""} />
            <span>Reviews open for new submissions</span>
          </label>
        </div>
      </div>

      <h3 style="margin-top:0.75rem;">Homepage Stats Strip</h3>
      <div class="admin-stats-editor">
        ${c.stats
          .slice(0, 4)
          .map(
            (st, idx) => `
          <div class="form-grid form-grid-4">
            <div class="form-field">
              <label class="form-label">Stat ${idx + 1} Value</label>
              <input name="statVal_${idx}" type="number" class="form-input" value="${String(st.value)}" />
            </div>
            <div class="form-field">
              <label class="form-label">Suffix</label>
              <input name="statSuf_${idx}" class="form-input" value="${escapeHtml(st.suffix)}" />
            </div>
            <div class="form-field">
              <label class="form-label">Label</label>
              <input name="statLbl_${idx}" class="form-input" value="${escapeHtml(st.label)}" />
            </div>
            <div class="form-field">
              <label class="form-label">Detail</label>
              <input name="statDet_${idx}" class="form-input" value="${escapeHtml(st.detail)}" />
            </div>
          </div>`,
          )
          .join("")}
      </div>

      <h3 style="margin-top:0.75rem;">Candidate Target Roles Checklist (one per line)</h3>
      <div class="form-field">
        <textarea name="targetRoles" rows="8" class="form-textarea">${escapeHtml(c.targetRoles.join("\n"))}</textarea>
      </div>

      <div class="admin-card-head" style="margin-top:0.75rem;">
        <h3>FAQs (${c.faqs.length})</h3>
        <button type="button" class="btn btn-outline btn-xs" id="add-faq-btn">+ Add FAQ</button>
      </div>
      <div id="admin-faq-list" class="admin-faq-list">${faqRows}</div>

      <div style="display:flex;justify-content:flex-end;margin-top:1rem;">
        <button type="submit" class="btn btn-primary btn-sm" id="sc-save-btn">Save Site Content</button>
      </div>
    </form>
  `;
}

function renderExportTab(): string {
  return `
    <div class="admin-section-head">
      <div>
        <h2>CSV Export</h2>
        <p class="meta-line">Download formula-injection-safe CSV spreadsheets of your applications and messages.</p>
      </div>
    </div>

    <div class="admin-two-col">
      <section class="admin-card">
        <h3>Applications &amp; Job Seekers Export</h3>
        <p class="meta-line" style="margin:0.5rem 0 1.25rem;">
          Includes ${state.applications.length} record(s) across listed-job applications and job seeker profiles:
          contact details, role preferences, work authorization, eligibility answers (11–18), skills, resume filenames,
          matched jobs, statuses, and private notes.
        </p>
        <button type="button" class="btn btn-primary btn-sm" id="export-apps-csv">Download Applications CSV</button>
      </section>

      <section class="admin-card">
        <h3>Messages Export</h3>
        <p class="meta-line" style="margin:0.5rem 0 1.25rem;">
          Includes ${state.messages.length} inquiry and employer hiring brief record(s) with contact details,
          engagement model, message bodies, read status, and notes.
        </p>
        <button type="button" class="btn btn-primary btn-sm" id="export-msgs-csv">Download Messages CSV</button>
      </section>
    </div>
  `;
}

function exportApplicationsCsv(): void {
  const headers = [
    "Reference",
    "Date",
    "Type",
    "Status",
    "Read",
    "Position",
    "Company",
    "Full Name",
    "Employee ID",
    "Email",
    "Phone",
    "Location",
    "Preferred Location",
    "Employment Situations",
    "Gender",
    "Veteran Status",
    "Ethnicity",
    ...COMPLIANCE_QUESTIONS.map((q) => `Q${q.number} Answer`),
    "Target Roles",
    "Other Roles",
    "Years Experience",
    "Current Employer/Title",
    "Skills",
    "Expected Salary",
    "Earliest Start",
    "LinkedIn",
    "Cover Note",
    // Job Seeker fields
    "Current Status",
    "Primary Target Role",
    "Alt Target Roles",
    "Industries",
    "Industry Other",
    "Seniority Level",
    "Department",
    "Employment Types Wanted",
    "Work Arrangement",
    "Preferred Locations",
    "Open To Relocation",
    "Salary Min",
    "Salary Max",
    "Salary Currency",
    "Salary Flexible",
    "Availability",
    "Avoid Roles",
    "Education Level",
    "Certifications",
    "Ideal Role Summary",
    "Work Authorized",
    "Needs Visa Sponsorship",
    "Hear About Us",
    "Matched Job ID",
    "Matched Job Title",
    "Resume File",
    "Signature",
    "Admin Notes",
  ];
  const rows = state.applications.map((a) => [
    a.referenceNumber,
    new Date(a.createdAt).toISOString(),
    a.type,
    a.status,
    a.read ? "Yes" : "No",
    a.positionApplyingFor,
    a.companyName ?? "",
    a.fullName,
    a.employeeId,
    a.email,
    a.phone,
    a.location,
    a.preferredLocation,
    (a.employmentSituations ?? []).join("; "),
    a.gender,
    a.veteranStatus,
    a.ethnicity,
    ...COMPLIANCE_QUESTIONS.map((q) => a.compliance?.[q.key]?.answer ?? ""),
    (a.targetRoles ?? []).join("; "),
    a.otherRoles,
    a.yearsExperience,
    a.currentEmployerTitle,
    (a.skills ?? []).join("; "),
    a.expectedSalary,
    a.earliestStartDate,
    a.linkedInUrl,
    a.coverNote,
    a.currentStatus ?? "",
    a.primaryTargetRole ?? "",
    (a.altTargetRoles ?? []).join("; "),
    (a.industries ?? []).join("; "),
    a.industryOther ?? "",
    a.seniorityLevel ?? "",
    a.department ?? "",
    (a.employmentTypesWanted ?? []).join("; "),
    a.workArrangement ?? "",
    (a.preferredLocations ?? []).join("; "),
    a.openToRelocation ?? "",
    a.salaryMin ?? "",
    a.salaryMax ?? "",
    a.salaryCurrency ?? "",
    a.salaryFlexible ? "Yes" : "No",
    a.availability ?? "",
    a.avoidRoles ?? "",
    a.educationLevel ?? "",
    a.certifications ?? "",
    a.idealRoleSummary ?? "",
    a.workAuthorized ?? "",
    a.needsVisaSponsorship ?? "",
    a.hearAboutUs ?? "",
    a.matchedJobId ?? "",
    a.matchedJobTitle ?? "",
    a.resumeFileName || "None",
    a.signature,
    a.adminNotes ?? "",
  ]);
  downloadCsvFile(
    `piers-fisher-applications-${new Date().toISOString().slice(0, 10)}.csv`,
    buildCsvContent(headers, rows),
  );
  showBanner("success", `Exported ${rows.length} applications & job seeker profiles to CSV.`);
}

function exportMessagesCsv(): void {
  const headers = [
    "Date",
    "Type",
    "Read",
    "Name",
    "Email",
    "Phone",
    "Company",
    "Topic",
    "Role Title",
    "Engagement Model",
    "Message",
    "Admin Notes",
  ];
  const rows = state.messages.map((m) => [
    new Date(m.createdAt).toISOString(),
    m.type,
    m.read ? "Yes" : "No",
    m.name,
    m.email,
    m.phone,
    m.company,
    m.topic,
    m.roleTitle,
    m.engagementModel,
    m.body,
    m.adminNotes ?? "",
  ]);
  downloadCsvFile(
    `piers-fisher-messages-${new Date().toISOString().slice(0, 10)}.csv`,
    buildCsvContent(headers, rows),
  );
  showBanner("success", `Exported ${rows.length} messages to CSV.`);
}

function renderImagesTab(): string {
  const catOptions = (selected: string): string =>
    SITE_IMAGE_CATEGORIES.map(
      (c) => `<option value="${c}"${selected === c ? " selected" : ""}>${c}</option>`,
    ).join("");
  const placementOptions = (selected: string): string =>
    SITE_IMAGE_PLACEMENTS.map(
      (p) => `<option value="${escapeHtml(p)}"${selected === p ? " selected" : ""}>${p ? escapeHtml(p) : "No specific placement"}</option>`,
    ).join("");

  const term = state.imageSearch.trim().toLowerCase();
  const filtered = state.siteImages.filter((img) => {
    if (state.imageFilterCategory && img.category !== state.imageFilterCategory) return false;
    if (term) {
      const hay = `${img.altText} ${img.category} ${img.placement ?? ""}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  const selectedSet = new Set(state.selectedImageIds.filter((id) => filtered.some((i) => i.id === id)));
  const readyCount = state.imageQueue.filter((q) => q.status === "ready" || q.status === "error").length;

  return `
    <div class="admin-section-head">
      <div>
        <h2>Website Images</h2>
        <p class="meta-line">Upload images directly from your device (JPG, PNG, or WebP, max 5 MB each). Images are automatically resized to max 2000 px, compressed, and stripped of EXIF metadata before upload.</p>
      </div>
      <div class="admin-head-actions">
        <input id="admin-img-search" type="search" class="form-input admin-search-input" placeholder="Search alt text or category..." value="${escapeHtml(state.imageSearch)}" />
        <select id="admin-img-cat-filter" class="form-select admin-inline-select" aria-label="Filter images by category">
          <option value="">All categories</option>
          ${SITE_IMAGE_CATEGORIES.map(
            (c) => `<option value="${c}"${state.imageFilterCategory === c ? " selected" : ""}>${c}</option>`,
          ).join("")}
        </select>
      </div>
    </div>

    <div class="admin-card admin-form">
      <div class="admin-card-head">
        <h3>Upload images</h3>
        ${
          readyCount > 0
            ? `<button type="button" class="btn btn-primary btn-sm" id="img-queue-upload-all">Upload ${readyCount} image${readyCount === 1 ? "" : "s"}</button>`
            : ""
        }
      </div>
      <div id="admin-img-dropzone" style="border:1.5px dashed var(--border-strong, var(--border));border-radius:var(--radius-md);padding:1.25rem;text-align:center;display:flex;flex-direction:column;gap:0.65rem;align-items:center;">
        <p style="margin:0;font-weight:600;">Drop JPG, PNG, or WebP images here</p>
        <p class="meta-line" style="margin:0;">Select one or multiple files (max 5 MB each). Alt text is required before saving.</p>
        <input id="img-multi-file-input" type="file" multiple accept="image/jpeg,image/png,image/webp" class="form-input" style="max-width:360px;" />
      </div>

      ${
        state.imageQueue.length > 0
          ? `<div style="display:flex;flex-direction:column;gap:0.75rem;margin-top:0.85rem;">
              ${state.imageQueue
                .map(
                  (item) => `
                <div class="admin-card" style="padding:0.85rem;display:grid;grid-template-columns:84px 1fr;gap:0.85rem;align-items:start;" data-queue-id="${escapeHtml(item.id)}">
                  <img src="${escapeHtml(item.previewUrl)}" alt="" style="width:84px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--border);" />
                  <div style="display:flex;flex-direction:column;gap:0.55rem;">
                    <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:center;flex-wrap:wrap;">
                      <div>
                        <strong>${escapeHtml(item.fileName)}</strong>
                        <span class="meta-line" style="margin-left:0.4rem;">${escapeHtml(formatFileSize(item.sizeBytes))}</span>
                      </div>
                      <div class="admin-row-actions">
                        ${item.status === "uploading" ? `<button type="button" class="btn btn-outline btn-xs" data-queue-cancel="${escapeHtml(item.id)}">Cancel</button>` : ""}
                        ${item.status !== "uploading" ? `<button type="button" class="btn btn-outline btn-xs" data-queue-remove="${escapeHtml(item.id)}">Remove</button>` : ""}
                      </div>
                    </div>
                    <div class="form-grid form-grid-3">
                      <div class="form-field">
                        <label class="form-label">Alt Text *</label>
                        <input class="form-input" data-queue-alt="${escapeHtml(item.id)}" maxlength="300" required placeholder="Describe this image" value="${escapeHtml(item.altText)}"${item.status === "uploading" ? " disabled" : ""} />
                      </div>
                      <div class="form-field">
                        <label class="form-label">Category *</label>
                        <select class="form-select" data-queue-cat="${escapeHtml(item.id)}"${item.status === "uploading" ? " disabled" : ""}>${catOptions(item.category)}</select>
                      </div>
                      <div class="form-field">
                        <label class="form-label">Placement</label>
                        <select class="form-select" data-queue-place="${escapeHtml(item.id)}"${item.status === "uploading" ? " disabled" : ""}>${placementOptions(item.placement)}</select>
                      </div>
                    </div>
                    <label class="app-check-card" style="max-width:220px;padding:0.45rem 0.65rem;">
                      <input type="checkbox" data-queue-active="${escapeHtml(item.id)}"${item.active ? " checked" : ""}${item.status === "uploading" ? " disabled" : ""} />
                      <span>Active immediately</span>
                    </label>
                    ${
                      item.status === "uploading"
                        ? `<div class="admin-upload-bar-wrap">
                            <div class="admin-upload-bar" style="width:${item.progress}%;"></div>
                            <span>Uploading&hellip; ${item.progress}%</span>
                          </div>`
                        : item.status === "done"
                          ? `<span class="meta-line" style="color:var(--success);font-weight:600;">Uploaded &amp; saved.</span>`
                          : item.status === "cancelled"
                            ? `<span class="meta-line">Upload cancelled.</span>`
                            : item.error
                              ? `<span class="meta-line" style="color:var(--danger);font-weight:600;">${escapeHtml(item.error)}</span>`
                              : ""
                    }
                  </div>
                </div>`,
                )
                .join("")}
            </div>`
          : ""
      }
    </div>

    ${renderAdminBlogSlotsSection(state.siteImages)}

    <div class="admin-card" style="margin-top:1.25rem;">
      <div class="admin-card-head">
        <h3>Library (${filtered.length} shown &middot; ${state.siteImages.length} total)</h3>
        <span class="meta-line">Drag cards to reorder priority</span>
      </div>

      ${
        selectedSet.size > 0
          ? `<div class="admin-bulk-bar" style="margin-bottom:1rem;">
              <span><strong>${selectedSet.size}</strong> selected</span>
              <div class="admin-row-actions">
                <button type="button" class="btn btn-outline btn-xs" data-bulk-img-action="activate">Activate</button>
                <button type="button" class="btn btn-outline btn-xs" data-bulk-img-action="deactivate">Deactivate</button>
                ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-bulk-img-action="delete">Delete</button>` : ""}
                <button type="button" class="link-btn" data-bulk-img-clear>Clear</button>
              </div>
            </div>`
          : ""
      }

      ${
        filtered.length === 0
          ? `<p class="admin-empty-copy">No images uploaded to <code>siteImages</code> yet. The live site safely falls back to the built-in defaults in <code>src/data/images.ts</code> until you upload images above.</p>`
          : `<div class="admin-images-grid" data-images-grid>
              ${filtered
                .map((img) => {
                  const checked = selectedSet.has(img.id);
                  const isLegacyLink = img.source !== "upload" || isExternalLinkUrl(img.url, img.storagePath);
                  return `
                <article class="admin-image-card${img.active ? "" : " is-inactive"}" draggable="true" data-img-card="${escapeHtml(img.id)}">
                  <div class="admin-image-thumb">
                    <img src="${escapeHtml(sanitizeExternalUrl(img.url))}" alt="${escapeHtml(img.altText)}" loading="lazy" />
                    <label class="admin-img-select">
                      <input type="checkbox" data-img-select="${escapeHtml(img.id)}" aria-label="Select image"${checked ? " checked" : ""} />
                    </label>
                    <span class="admin-img-source-tag${isLegacyLink ? " is-warn" : ""}">${isLegacyLink ? "External link" : "Upload"}</span>
                  </div>
                  <div class="admin-image-body">
                    <div class="admin-image-meta">
                      <span class="admin-tag">${escapeHtml(img.category)}</span>
                      <span class="admin-status-pill ${img.active ? "is-open" : "is-archived"}">${img.active ? "Active" : "Hidden"}</span>
                    </div>
                    <p class="admin-image-alt" title="${escapeHtml(img.altText)}">${escapeHtml(img.altText)}</p>
                    ${img.placement ? `<p class="meta-line" style="margin:0;">${escapeHtml(img.placement)}</p>` : ""}
                    <div class="admin-row-actions" style="margin-top:auto;padding-top:0.45rem;">
                      <button type="button" class="btn btn-outline btn-xs" data-toggle-img="${escapeHtml(img.id)}">${img.active ? "Deactivate" : "Activate"}</button>
                      <button type="button" class="btn btn-outline btn-xs" data-edit-img="${escapeHtml(img.id)}">Edit</button>
                      ${isLegacyLink ? `<button type="button" class="btn btn-gold btn-xs" data-replace-img="${escapeHtml(img.id)}">Replace with upload</button>` : ""}
                      ${isOwner() ? `<button type="button" class="btn btn-danger btn-xs" data-del-img="${escapeHtml(img.id)}">Delete</button>` : ""}
                    </div>
                  </div>
                </article>`;
                })
                .join("")}
            </div>`
      }
    </div>
  `;
}

function renderTeamTab(): string {
  if (!isOwner()) {
    return `<div class="admin-card"><p class="admin-empty-copy">Team management is restricted to workspace owners.</p></div>`;
  }
  const activeOwners = state.admins.filter((m) => m.active && m.role === "owner").length;
  return `
    <div class="admin-section-head">
      <div>
        <h2>Team</h2>
        <p class="meta-line">Manage Partner Console accounts with email and password login. Creating, deactivating, or removing team members uses Firebase Cloud Functions (requires the Blaze plan).</p>
      </div>
      <div class="admin-head-actions">
        <button type="button" class="btn btn-primary btn-sm" id="team-add-member-btn">+ Add team member</button>
      </div>
    </div>

    <div class="admin-card admin-table-wrap">
      ${
        state.admins.length === 0
          ? `<p class="admin-empty-copy" style="padding:1.25rem;">No team members loaded yet.</p>`
          : `<table class="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${state.admins
                  .map((m) => {
                    const isSelf = m.id === state.user?.uid;
                    const isLastOwner = m.active && m.role === "owner" && activeOwners <= 1;
                    return `
                  <tr>
                    <td><strong>${escapeHtml(m.name)}</strong>${isSelf ? ` <span class="admin-tag">You</span>` : ""}</td>
                    <td>${escapeHtml(m.email)}</td>
                    <td><span class="admin-tag${m.role === "owner" ? " is-featured" : ""}">${m.role === "owner" ? "Owner" : "Member"}</span></td>
                    <td><span class="admin-status-pill ${m.active ? "is-open" : "is-archived"}">${m.active ? "Active" : "Deactivated"}</span></td>
                    <td style="white-space:nowrap;">${escapeHtml(formatDateTime(m.lastLoginAt))}</td>
                    <td>
                      <div class="admin-row-actions">
                        <button type="button" class="btn btn-outline btn-xs" data-team-role="${escapeHtml(m.id)}" data-target-role="${m.role === "owner" ? "member" : "owner"}"${isSelf && isLastOwner ? " disabled title=\"Cannot demote the last active owner\"" : ""}>Make ${m.role === "owner" ? "Member" : "Owner"}</button>
                        <button type="button" class="btn btn-outline btn-xs" data-team-active="${escapeHtml(m.id)}" data-target-active="${m.active ? "0" : "1"}"${isSelf ? " disabled title=\"You cannot deactivate your own account\"" : ""}>${m.active ? "Deactivate" : "Reactivate"}</button>
                        <button type="button" class="btn btn-outline btn-xs" data-team-reset="${escapeHtml(m.email)}">Send password reset email</button>
                        <button type="button" class="btn btn-danger btn-xs" data-team-remove="${escapeHtml(m.id)}"${isSelf ? " disabled title=\"You cannot remove your own account\"" : ""}>Remove</button>
                      </div>
                    </td>
                  </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderActivityTab(): string {
  const term = state.auditSearch.trim().toLowerCase();
  const filtered = state.auditLogs.filter((entry) => {
    if (state.auditEntityFilter && entry.entityType !== state.auditEntityFilter) return false;
    if (term) {
      const hay = `${entry.actorName ?? ""} ${entry.actorEmail} ${entry.action} ${entry.entityType} ${entry.entityLabel} ${entry.details ?? ""}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  return `
    <div class="admin-section-head">
      <div>
        <h2>Activity &amp; Audit Log</h2>
        <p class="meta-line">Immutable record of team changes across jobs, placements, images, applications, messages, reviews, team accounts, and site content.</p>
      </div>
      <div class="admin-head-actions">
        <input id="admin-audit-search" type="search" class="form-input admin-search-input" placeholder="Search activity..." value="${escapeHtml(state.auditSearch)}" />
        <select id="admin-audit-filter" class="form-select admin-inline-select" aria-label="Filter by entity type">
          <option value="">All items</option>
          <option value="job"${state.auditEntityFilter === "job" ? " selected" : ""}>Jobs</option>
          <option value="placement"${state.auditEntityFilter === "placement" ? " selected" : ""}>Placements</option>
          <option value="siteImage"${state.auditEntityFilter === "siteImage" ? " selected" : ""}>Images</option>
          <option value="application"${state.auditEntityFilter === "application" ? " selected" : ""}>Applications</option>
          <option value="message"${state.auditEntityFilter === "message" ? " selected" : ""}>Messages</option>
          <option value="review"${state.auditEntityFilter === "review" ? " selected" : ""}>Reviews</option>
          <option value="team"${state.auditEntityFilter === "team" ? " selected" : ""}>Team</option>
          <option value="siteContent"${state.auditEntityFilter === "siteContent" ? " selected" : ""}>Site Content</option>
        </select>
      </div>
    </div>

    <div class="admin-card admin-table-wrap">
      ${
        filtered.length === 0
          ? `<p class="admin-empty-copy" style="padding:1.25rem;">No activity logged yet.</p>`
          : `<table class="admin-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Item</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                ${filtered
                  .map(
                    (entry) => `
                  <tr>
                    <td style="white-space:nowrap;">${escapeHtml(formatDateTime(entry.createdAt))}</td>
                    <td>
                      ${entry.actorName ? `<strong>${escapeHtml(entry.actorName)}</strong><div class="meta-line">${escapeHtml(entry.actorEmail)}</div>` : escapeHtml(entry.actorEmail)}
                    </td>
                    <td><span class="admin-tag">${escapeHtml(entry.action)}</span></td>
                    <td>
                      <strong>${escapeHtml(entry.entityLabel || entry.entityId)}</strong>
                      <div class="meta-line">${escapeHtml(entry.entityType)}</div>
                    </td>
                    <td>${escapeHtml(entry.details || "—")}</td>
                  </tr>`,
                  )
                  .join("")}
              </tbody>
            </table>`
      }
    </div>
  `;
}

function renderAdminDialog(): string {
  const d = state.dialog;
  if (!d) return "";

  if (d.kind === "markFilled") {
    const job = d.job;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Mark Position as Filled</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p class="meta-line" style="margin:0 0 1rem;">
            <strong>${escapeHtml(job.title)}</strong> &middot; ${escapeHtml(job.companyName ?? job.company)}
          </p>
          <form id="dialog-mark-filled-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="mf-note">Filled Note (optional)</label>
              <input id="mf-note" name="filledNote" class="form-input" maxlength="600" placeholder="Placed with a candidate" value="${escapeHtml(job.filledNote || "Placed with a candidate")}" />
            </div>
            <label class="app-check-card">
              <input type="checkbox" name="addPlacement" checked />
              <span>Add to Placements automatically (updates homepage stats &amp; live ticker)</span>
            </label>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-gold btn-sm">Confirm Filled</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "deleteJob") {
    const job = d.job;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete Job Permanently</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.75rem;line-height:1.55;">
            You are about to permanently delete <strong>${escapeHtml(job.title)}</strong> (${escapeHtml(job.companyName ?? job.company)}).
            Existing applications will <strong>not</strong> be deleted and will remain in the inbox labeled with this job title.
          </p>
          <form id="dialog-delete-job-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="del-confirm-input">Type <code>DELETE</code> to confirm *</label>
              <input id="del-confirm-input" name="confirm" class="form-input" autocomplete="off" placeholder="DELETE" required />
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-danger btn-sm" id="dialog-del-submit" disabled>Delete Permanently</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "bulkDeleteJobs") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete ${d.jobs.length} Jobs Permanently</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.75rem;line-height:1.55;">
            This will permanently delete <strong>${d.jobs.length}</strong> job posting(s):
            ${escapeHtml(d.jobs.slice(0, 5).map((j) => j.title).join(", "))}${d.jobs.length > 5 ? ` and ${d.jobs.length - 5} more` : ""}.
            Linked applications will remain intact in the inbox.
          </p>
          <form id="dialog-bulk-delete-jobs-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="del-confirm-input">Type <code>DELETE</code> to confirm *</label>
              <input id="del-confirm-input" name="confirm" class="form-input" autocomplete="off" placeholder="DELETE" required />
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-danger btn-sm" id="dialog-del-submit" disabled>Delete All Selected</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "editImage") {
    const img = d.image;
    const isLegacyLink = img.source !== "upload" || isExternalLinkUrl(img.url, img.storagePath);
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Edit Image Details</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <form id="dialog-edit-image-form" class="admin-form">
            <div class="admin-img-live-preview" style="max-height:160px;">
              <img src="${escapeHtml(sanitizeExternalUrl(img.url))}" alt="${escapeHtml(img.altText)}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="ed-img-alt">Alt Text *</label>
              <input id="ed-img-alt" name="altText" class="form-input" required maxlength="300" value="${escapeHtml(img.altText)}" />
            </div>
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label class="form-label" for="ed-img-cat">Category</label>
                <select id="ed-img-cat" name="category" class="form-select">
                  ${SITE_IMAGE_CATEGORIES.map((c) => `<option value="${c}"${img.category === c ? " selected" : ""}>${c}</option>`).join("")}
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="ed-img-placement">Placement</label>
                <select id="ed-img-placement" name="placement" class="form-select">
                  ${SITE_IMAGE_PLACEMENTS.map((p) => `<option value="${escapeHtml(p)}"${(img.placement ?? "") === p ? " selected" : ""}>${p ? escapeHtml(p) : "No specific placement"}</option>`).join("")}
                </select>
              </div>
            </div>
            <label class="app-check-card">
              <input type="checkbox" name="active"${img.active ? " checked" : ""} />
              <span>Active (visible on the website)</span>
            </label>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
              <span class="admin-tag${isLegacyLink ? " is-warn" : ""}">${isLegacyLink ? "External link" : "Device upload"}</span>
              ${isLegacyLink ? `<button type="button" class="btn btn-gold btn-xs" data-replace-img="${escapeHtml(img.id)}">Replace with upload</button>` : ""}
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "replaceImage") {
    const img = d.image;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Replace with Upload</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p class="meta-line" style="margin:0 0 0.75rem;">Upload a JPG, PNG, or WebP file (max 5 MB) from your device to replace the external link for <strong>${escapeHtml(img.altText)}</strong>.</p>
          <form id="dialog-replace-image-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="replace-img-file">Select replacement image *</label>
              <input id="replace-img-file" type="file" accept="image/jpeg,image/png,image/webp" class="form-input" required />
            </div>
            ${
              state.replaceImageProgress !== null
                ? `<div class="admin-upload-bar-wrap">
                    <div class="admin-upload-bar" style="width:${state.replaceImageProgress}%;"></div>
                    <span>Uploading&hellip; ${state.replaceImageProgress}%</span>
                    <button type="button" class="btn btn-outline btn-xs" id="dialog-replace-cancel">Cancel</button>
                  </div>`
                : ""
            }
            ${state.replaceImageError ? `<p class="meta-line" style="color:var(--danger);font-weight:600;margin:0;">${escapeHtml(state.replaceImageError)}</p>` : ""}
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="dialog-replace-submit">Upload &amp; Replace</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "deleteImage") {
    const img = d.image;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete Image</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.85rem;line-height:1.55;">
            Remove <strong>${escapeHtml(img.altText)}</strong> from the website${img.source === "upload" ? " and delete the uploaded file from Firebase Storage" : ""}?
          </p>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="dialog-del-img-confirm">Delete Image</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "bulkDeleteImages") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete ${d.images.length} Images</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.85rem;line-height:1.55;">
            Remove <strong>${d.images.length}</strong> selected image(s) from Firestore and delete any uploaded files from Storage?
          </p>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="dialog-bulk-del-img-confirm">Delete Selected</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "jobImagePicker") {
    const ordered = [
      ...state.siteImages.filter((i) => i.active && i.category === "jobs"),
      ...state.siteImages.filter((i) => i.active && i.category !== "jobs"),
    ];
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card admin-modal-wide">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Pick Cover Image from Library</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          ${
            ordered.length === 0
              ? `<p class="admin-empty-copy">No active images in the library yet. Upload images in the Images tab or upload directly in the job editor.</p>`
              : `<div class="admin-picker-grid">
                  ${ordered
                    .map(
                      (img) => `
                    <button type="button" class="admin-picker-item" data-pick-job-image="${escapeHtml(img.url)}" data-pick-job-image-path="${escapeHtml(img.storagePath ?? "")}">
                      <img src="${escapeHtml(sanitizeExternalUrl(img.url))}" alt="${escapeHtml(img.altText)}" loading="lazy" />
                      <span>${escapeHtml(img.altText)}</span>
                    </button>`,
                    )
                    .join("")}
                </div>`
          }
          <div class="admin-head-actions" style="justify-content:flex-end;margin-top:1rem;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Close</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "editReview") {
    const r = d.review;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card admin-modal-wide">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Edit Review</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p class="meta-line" style="margin:0 0 0.75rem;">Editing marks this review as <strong>Edited</strong> on /reviews so visitors always see transparent moderation.</p>
          <form id="dialog-edit-review-form" class="admin-form">
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label class="form-label" for="ed-rev-display">Display Name *</label>
                <input id="ed-rev-display" name="displayName" class="form-input" required maxlength="120" value="${escapeHtml(r.displayName || r.name)}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="ed-rev-title">Title (optional)</label>
                <input id="ed-rev-title" name="title" class="form-input" maxlength="120" value="${escapeHtml(r.title ?? "")}" />
              </div>
            </div>
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label class="form-label" for="ed-rev-role">Job Title</label>
                <input id="ed-rev-role" name="jobTitle" class="form-input" maxlength="120" value="${escapeHtml(r.jobTitle ?? r.role ?? "")}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="ed-rev-company">Company</label>
                <input id="ed-rev-company" name="company" class="form-input" maxlength="120" value="${escapeHtml(r.company ?? "")}" />
              </div>
            </div>
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label class="form-label" for="ed-rev-type">Type</label>
                <select id="ed-rev-type" name="type" class="form-select">
                  <option value="employer"${r.type === "employer" ? " selected" : ""}>Employer</option>
                  <option value="candidate"${r.type === "candidate" ? " selected" : ""}>Candidate</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label" for="ed-rev-rating">Rating</label>
                <select id="ed-rev-rating" name="rating" class="form-select">
                  ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}"${r.rating === n ? " selected" : ""}>${n} star${n === 1 ? "" : "s"}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="form-field">
              <label class="form-label" for="ed-rev-text">Review Text *</label>
              <textarea id="ed-rev-text" name="text" rows="5" class="form-textarea" required maxlength="${REVIEW_TEXT_MAX}">${escapeHtml(r.text)}</textarea>
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "deleteReview") {
    const r = d.review;
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete Review</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.85rem;line-height:1.55;">
            Permanently delete the review by <strong>${escapeHtml(r.displayName || r.name)}</strong>${r.photoStoragePath ? ", its uploaded photo," : ""} and any linked private contact record?
          </p>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="dialog-del-review-confirm">Delete Review</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "deleteSampleReviews") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Delete All Sample Reviews</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.85rem;line-height:1.55;">
            Permanently delete all <strong>${d.sampleIds.length}</strong> sample-flagged review record(s)? Real submitted and collected reviews will not be affected.
          </p>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="dialog-del-samples-confirm">Delete Sample Reviews</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "addTeamMember") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Add team member</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p class="meta-line" style="margin:0 0 0.85rem;">A unique temporary password will be generated and shown once after creation.</p>
          <form id="dialog-add-team-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="tm-name">Full name *</label>
              <input id="tm-name" name="name" class="form-input" required maxlength="160" />
            </div>
            <div class="form-field">
              <label class="form-label" for="tm-email">Email address *</label>
              <input id="tm-email" name="email" type="email" class="form-input" required maxlength="200" />
            </div>
            <div class="form-field">
              <label class="form-label" for="tm-role">Role *</label>
              <select id="tm-role" name="role" class="form-select">
                <option value="member">Member (manage content, no deletes/team/CSV)</option>
                <option value="owner">Owner (full access)</option>
              </select>
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="dialog-add-team-submit">Create account</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  if (d.kind === "tempPasswordOnce") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Temporary Password Created</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.75rem;line-height:1.55;">
            <strong>${escapeHtml(d.name)}</strong> (${escapeHtml(d.email)}) was added as <strong>${d.role === "owner" ? "Owner" : "Member"}</strong>.
            Copy this temporary password now — it will <strong>not</strong> be shown again. Ask them to change it in <strong>My account</strong> after signing in.
          </p>
          <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:1rem;">
            <code id="temp-password-value" style="flex:1;padding:0.65rem 0.85rem;border:1px solid var(--border);border-radius:var(--radius-sm);font-size:0.95rem;user-select:all;">${escapeHtml(d.tempPassword)}</code>
            <button type="button" class="btn btn-gold btn-sm" id="copy-temp-password-btn">Copy</button>
          </div>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-primary btn-sm" data-close-dialog>Done</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "removeTeamMember") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">Remove team member</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p style="margin:0 0 0.85rem;line-height:1.55;">
            Permanently remove <strong>${escapeHtml(d.member.name)}</strong> (${escapeHtml(d.member.email)}) and revoke their Partner Console access?
          </p>
          <div class="admin-head-actions" style="justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
            <button type="button" class="btn btn-danger btn-sm" id="dialog-remove-team-confirm">Remove member</button>
          </div>
        </div>
      </div>
    `;
  }

  if (d.kind === "myAccount") {
    return `
      <div class="admin-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-dialog-title">
        <div class="admin-modal-card">
          <div class="admin-modal-head">
            <h3 id="admin-dialog-title">My account</h3>
            <button type="button" class="admin-banner-close" data-close-dialog aria-label="Close">&times;</button>
          </div>
          <p class="meta-line" style="margin:0 0 0.9rem;">
            <strong>${escapeHtml(state.currentMember?.name ?? "")}</strong> &middot; ${escapeHtml(state.user?.email ?? "")} &middot;
            ${isOwner() ? "Owner" : "Member"}
          </p>
          <form id="dialog-change-password-form" class="admin-form">
            <div class="form-field">
              <label class="form-label" for="pw-current">Current password *</label>
              <input id="pw-current" name="currentPassword" type="password" class="form-input" autocomplete="current-password" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="pw-new">New password (min 10 characters) *</label>
              <input id="pw-new" name="newPassword" type="password" class="form-input" autocomplete="new-password" minlength="10" required />
            </div>
            <div class="form-field">
              <label class="form-label" for="pw-confirm">Confirm new password *</label>
              <input id="pw-confirm" name="confirmPassword" type="password" class="form-input" autocomplete="new-password" minlength="10" required />
            </div>
            <div class="admin-head-actions" style="justify-content:flex-end;margin-top:0.5rem;">
              <button type="button" class="btn btn-outline btn-sm" data-close-dialog>Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm" id="dialog-change-pw-submit">Update password</button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  return "";
}

function renderShell(root: HTMLElement): void {
  const unreadApps = state.applications.filter((a) => !a.read).length;
  const unreadMsgs = state.messages.filter((m) => !m.read).length;
  const pendingReviews = state.reviews.filter((r) => r.status === "pending").length;
  const tabs: Array<{ key: AdminTab; label: string; badge?: number }> = [
    { key: "overview", label: "Overview" },
    { key: "jobs", label: "Jobs Manager" },
    { key: "applications", label: "Applications", badge: unreadApps },
    { key: "messages", label: "Messages", badge: unreadMsgs },
    { key: "reviews", label: "Reviews", badge: pendingReviews },
    { key: "placements", label: "Placements" },
    { key: "images", label: "Images" },
    { key: "content", label: "Site Content" },
    { key: "affiliates", label: "Affiliates", badge: getAffiliateUnreadCounts().total },
    ...(isOwner() ? [{ key: "team" as AdminTab, label: "Team" }] : []),
    { key: "activity", label: "Activity" },
    ...(isOwner() ? [{ key: "export" as AdminTab, label: "CSV Export" }] : []),
  ];

  if (!isOwner() && (state.tab === "team" || state.tab === "export")) {
    state.tab = "overview";
  }

  let mainContent = "";
  if (state.tab === "overview") mainContent = renderOverviewTab();
  if (state.tab === "jobs") mainContent = renderJobsTab();
  if (state.tab === "applications") mainContent = renderApplicationsTab();
  if (state.tab === "messages") mainContent = renderMessagesTab();
  if (state.tab === "reviews") mainContent = renderReviewsTab();
  if (state.tab === "placements") mainContent = renderPlacementsTab();
  if (state.tab === "images") mainContent = renderImagesTab();
  if (state.tab === "content") mainContent = renderContentTab();
  if (state.tab === "affiliates") mainContent = renderAdminAffiliatesSection();
  if (state.tab === "team" && isOwner()) mainContent = renderTeamTab();
  if (state.tab === "activity") mainContent = renderActivityTab();
  if (state.tab === "export" && isOwner()) mainContent = renderExportTab();

  root.innerHTML = `
    <div class="admin-layout">
      <aside class="admin-sidebar" aria-label="Admin navigation">
        <div class="admin-brand">
          <span class="brand-monogram" aria-hidden="true">PF</span>
          <div>
            <strong>Piers Fisher</strong>
            <span>Partner Console</span>
          </div>
        </div>
        <nav class="admin-nav">
          ${tabs
            .map(
              (t) => `
            <button type="button" class="admin-nav-btn${state.tab === t.key ? " is-active" : ""}" data-tab="${t.key}">
              <span>${t.label}</span>
              ${t.badge && t.badge > 0 ? `<span class="admin-nav-badge" aria-label="${t.badge} unread">${t.badge}</span>` : ""}
            </button>`,
            )
            .join("")}
        </nav>
        <div class="admin-sidebar-footer">
          <p class="meta-line admin-user-email" style="margin-bottom:0.2rem;"><strong>${escapeHtml(state.currentMember?.name ?? "")}</strong> (${isOwner() ? "Owner" : "Member"})</p>
          <p class="meta-line admin-user-email">${escapeHtml(state.user?.email ?? "")}</p>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-xs" id="admin-my-account-btn">My account</button>
            <button type="button" class="btn btn-outline btn-xs" id="admin-notif-toggle-btn">${state.notificationsEnabled ? "Alerts: On" : "Alerts: Off"}</button>
            <a href="/" class="btn btn-outline btn-xs">View Site</a>
            <button type="button" class="btn btn-outline btn-xs" id="admin-theme-toggle">Theme</button>
            <button type="button" class="btn btn-danger btn-xs" id="admin-signout-btn">Sign Out</button>
          </div>
        </div>
      </aside>

      <main class="admin-main">
        <div data-admin-banner-host></div>
        ${mainContent}
      </main>
    </div>
    <div data-admin-toast-host></div>
    ${renderAdminDialog()}
  `;

  renderBannerOnly();
  renderUndoToastOnly();
  bindEvents(root);
}

function bindEvents(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = (btn.dataset.tab as AdminTab) ?? "overview";
      state.jobDraft = null;
      state.editingJobId = null;
      if (state.tab === "affiliates") {
        renderShell(root);
        void loadAffiliateAdminData(false).then(() => renderShell(root));
        return;
      }
      renderShell(root);
    });
  });

  if (state.tab === "affiliates" && state.user) {
    bindAdminAffiliatesEvents(
      root,
      {
        user: state.user,
        actorName: state.currentMember?.name ?? state.user.email ?? "Admin",
        isOwner: isOwner(),
        onNotify: (kind, text) => showBanner(kind, text),
      },
      () => renderShell(root),
    );
  }

  root.querySelectorAll<HTMLButtonElement>("[data-goto-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = (btn.dataset.gotoTab as AdminTab) ?? "overview";
      if (btn.hasAttribute("data-new-job-shortcut")) {
        state.jobDraft = createBlankJob();
        state.editingJobId = null;
      }
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-open-app-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.openAppId ?? null;
      const target = state.applications.find((a) => a.id === id);
      if (target) {
        state.appTypeTab = target.type === "generalSeeker" ? "generalSeeker" : "jobApplication";
      }
      state.selectedAppId = id;
      state.tab = "applications";
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-open-msg-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedMsgId = btn.dataset.openMsgId ?? null;
      state.tab = "messages";
      renderShell(root);
    });
  });

  qs("#admin-theme-toggle")?.addEventListener("click", () => toggleTheme());
  qs("#admin-my-account-btn")?.addEventListener("click", () => {
    state.dialog = { kind: "myAccount" };
    renderShell(root);
  });
  qs("#admin-notif-toggle-btn")?.addEventListener("click", async () => {
    if (state.notificationsEnabled) {
      state.notificationsEnabled = false;
      saveNotificationPref(false);
      showBanner("success", "Browser alerts turned off.");
      renderShell(root);
      return;
    }
    if (typeof Notification === "undefined") {
      showBanner("error", "This browser does not support notifications.");
      return;
    }
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm === "granted") {
      state.notificationsEnabled = true;
      saveNotificationPref(true);
      showBanner("success", "Browser alerts enabled for new applications and messages.");
    } else {
      state.notificationsEnabled = false;
      saveNotificationPref(false);
      showBanner("error", "Notification permission was denied in your browser.");
    }
    renderShell(root);
  });
  qs("#admin-signout-btn")?.addEventListener("click", async () => {
    if (auth) await signOut(auth);
    window.location.replace("/");
  });

  // Jobs events
  const jobSearch = qs<HTMLInputElement>("#admin-job-search");
  jobSearch?.addEventListener("input", () => {
    state.jobSearch = jobSearch.value;
    renderShell(root);
    const next = qs<HTMLInputElement>("#admin-job-search");
    next?.focus();
    next?.setSelectionRange(state.jobSearch.length, state.jobSearch.length);
  });

  const applyParsedJobToDraft = (rawText: string, preserveIdentity: boolean): void => {
    const existingPool = state.editingJobId
      ? state.jobs.filter((j) => j.id !== state.editingJobId)
      : state.jobs;
    const parsed = parseJobDescription(rawText, existingPool);
    const prev = state.jobDraft ?? createBlankJob();
    const lockedSlug = preserveIdentity && prev.slug ? prev.slug : parsed.slug;

    state.jobPasteRaw = rawText;
    state.jobFieldStatus = parsed.fieldStatus;
    state.jobParseWarnings = [...parsed.warnings];
    state.jobDetectedCount = parsed.detectedCount;
    state.jobTotalTracked = parsed.totalTrackedFields;
    state.jobInternalNotes = [state.jobInternalNotes.trim(), parsed.internalNotes]
      .filter(Boolean)
      .join("\n\n");

    state.jobDraft = {
      ...prev,
      slug: lockedSlug,
      title: parsed.title || prev.title,
      company: parsed.companyName || prev.company,
      companyName: parsed.companyName || prev.companyName,
      companyOverview: parsed.companyOverview || prev.companyOverview,
      industry: parsed.industry || prev.industry,
      location: parsed.location || prev.location,
      locationNote: parsed.locationNote,
      region: parsed.region,
      type: parsed.type,
      employmentType: parsed.employmentType || prev.employmentType,
      employmentNote: parsed.employmentNote,
      workMode: parsed.workMode,
      salaryMin: parsed.salaryMin || prev.salaryMin,
      salaryMax: parsed.salaryMax || prev.salaryMax,
      salaryCurrency: parsed.salaryCurrency || "USD",
      salaryUnit: parsed.salaryUnit,
      salaryNote: parsed.salaryNote,
      salaryLabel: parsed.salaryDisplay || prev.salaryLabel,
      salaryDisplay: parsed.salaryDisplay || prev.salaryDisplay,
      applicationDeadline: parsed.applicationDeadline || prev.applicationDeadline,
      imageKey: parsed.imageKey || prev.imageKey,
      summary: parsed.roleOverview || prev.summary,
      roleOverview: parsed.roleOverview || prev.roleOverview,
      responsibilities: parsed.responsibilities.length > 0 ? parsed.responsibilities : prev.responsibilities,
      requirements: parsed.requiredCombined.length > 0 ? parsed.requiredCombined : prev.requirements,
      requiredQualifications:
        parsed.requiredQualifications.length > 0
          ? parsed.requiredQualifications
          : parsed.requiredCombined.length > 0
            ? parsed.requiredCombined
            : prev.requiredQualifications,
      requiredExperience:
        parsed.requiredExperience.length > 0 ? parsed.requiredExperience : prev.requiredExperience,
      preferredQualifications:
        parsed.preferredQualifications.length > 0
          ? parsed.preferredQualifications
          : prev.preferredQualifications,
      competenciesExpected:
        parsed.competenciesExpected.length > 0
          ? parsed.competenciesExpected
          : prev.competenciesExpected,
      additionalSections: parsed.additionalSections,
    };
    state.jobEditorMode = "form";
    renderShell(root);
  };

  root.querySelector("[data-create-job]")?.addEventListener("click", () => {
    state.editingJobId = null;
    state.jobDraft = createBlankJob();
    state.jobEditorMode = "paste";
    state.jobPasteRaw = "";
    state.jobInternalNotes = "";
    state.jobParseWarnings = [];
    state.jobFieldStatus = {};
    state.jobDetectedCount = null;
    renderShell(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-job-editor-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.jobEditorMode === "paste" ? "paste" : "form";
      state.jobEditorMode = mode;
      renderShell(root);
    });
  });

  const pasteTa = qs<HTMLTextAreaElement>("#job-paste-textarea");
  pasteTa?.addEventListener("input", () => {
    state.jobPasteRaw = pasteTa.value;
  });

  root.querySelector("[data-paste-clear]")?.addEventListener("click", () => {
    state.jobPasteRaw = "";
    renderShell(root);
  });

  root.querySelector("[data-paste-autofill]")?.addEventListener("click", () => {
    const text = (qs<HTMLTextAreaElement>("#job-paste-textarea")?.value ?? state.jobPasteRaw).trim();
    if (!text) {
      showBanner("error", "Paste a job description first.");
      return;
    }
    applyParsedJobToDraft(text, Boolean(state.editingJobId));
  });

  root.querySelector("[data-rerun-autofill]")?.addEventListener("click", () => {
    if (!state.jobPasteRaw.trim()) return;
    applyParsedJobToDraft(state.jobPasteRaw, Boolean(state.editingJobId));
  });

  root.querySelectorAll<HTMLButtonElement>("[data-restore-removed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.restoreRemoved ?? -1);
      const removedList = state.jobParseWarnings.filter(
        (w) => w.code === "candidate_sentence_removed" && w.removedText,
      );
      const target = removedList[idx];
      if (!target || !target.removedText || !state.jobDraft) return;
      const mergedOverview = [state.jobDraft.roleOverview || state.jobDraft.summary, target.removedText]
        .filter(Boolean)
        .join("\n\n");
      state.jobDraft = { ...state.jobDraft, roleOverview: mergedOverview, summary: mergedOverview };
      state.jobParseWarnings = state.jobParseWarnings.filter((w) => w !== target);
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-dismiss-warning]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.dismissWarning ?? -1);
      const removedList = state.jobParseWarnings.filter(
        (w) => w.code === "candidate_sentence_removed" && w.removedText,
      );
      const target = removedList[idx];
      if (!target) return;
      state.jobParseWarnings = state.jobParseWarnings.filter((w) => w !== target);
      renderShell(root);
    });
  });

  root.querySelector<HTMLButtonElement>("[data-backfill-slugs]")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const count = await backfillJobSlugsInFirestore();
      showBanner("success", `Backfilled slugs for ${count} job${count === 1 ? "" : "s"}.`);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      btn.disabled = false;
    }
  });

  root.querySelector<HTMLButtonElement>("[data-seed-extra-jobs]")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const { created, skipped } = await seedExtraJobsToFirestore();
      if (created.length > 0) {
        audit(
          "Seeded Europe roles",
          "job",
          created.join(","),
          created.length === 1 ? created[0] : `${created.length} European biotech roles`,
          `Created: ${created.join(", ")}${skipped.length ? ` | Skipped: ${skipped.join(", ")}` : ""}`,
        );
        showBanner("success", `Added ${created.length} Europe role${created.length === 1 ? "" : "s"} to Firestore.`);
      } else {
        showBanner("success", "Both Europe roles are already in Firestore.");
      }
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      btn.disabled = false;
    }
  });

  root.querySelectorAll("[data-cancel-job-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.editingJobId = null;
      state.jobDraft = null;
      state.jobPasteRaw = "";
      state.jobInternalNotes = "";
      state.jobParseWarnings = [];
      state.jobFieldStatus = {};
      state.jobDetectedCount = null;
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-edit-job]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.editJob);
      if (!target) return;
      state.editingJobId = target.id;
      state.jobDraft = { ...target };
      state.jobEditorMode = "form";
      state.jobPasteRaw = "";
      state.jobInternalNotes = "";
      state.jobParseWarnings = [];
      state.jobFieldStatus = {};
      state.jobDetectedCount = null;
      renderShell(root);
      void getJobPrivateDoc(target.id).then((priv) => {
        if (priv && state.editingJobId === target.id) {
          state.jobInternalNotes = priv.internalNotes;
          state.jobPasteRaw = priv.descriptionRaw;
          state.jobParseWarnings = [...priv.parseWarnings];
          renderShell(root);
        }
      });
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-dup-job]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.dupJob);
      if (!target) return;
      state.editingJobId = null;
      state.jobEditorMode = "form";
      state.jobPasteRaw = "";
      state.jobInternalNotes = "";
      state.jobParseWarnings = [];
      state.jobFieldStatus = {};
      state.jobDetectedCount = null;
      state.jobDraft = {
        ...target,
        id: "",
        slug: "",
        title: `${target.title} (Copy)`,
        postedDate: new Date().toISOString().slice(0, 10),
        status: "draft",
      };
      renderShell(root);
    });
  });

  // Jobs sub-tabs, selection, and actions
  root.querySelectorAll<HTMLButtonElement>("[data-job-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.jobSubTab = (btn.dataset.jobSubtab as JobSubTab) ?? "open";
      state.selectedJobIds = [];
      renderShell(root);
    });
  });

  qs<HTMLInputElement>("#jobs-select-all")?.addEventListener("change", (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    if (checked) {
      const ids = Array.from(root.querySelectorAll<HTMLInputElement>("[data-job-select]"))
        .map((el) => el.dataset.jobSelect ?? "")
        .filter(Boolean);
      state.selectedJobIds = ids;
    } else {
      state.selectedJobIds = [];
    }
    renderShell(root);
  });

  root.querySelectorAll<HTMLInputElement>("[data-job-select]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.dataset.jobSelect;
      if (!id) return;
      const set = new Set(state.selectedJobIds);
      if (cb.checked) set.add(id);
      else set.delete(id);
      state.selectedJobIds = Array.from(set);
      renderShell(root);
    });
  });

  root.querySelector("[data-bulk-job-clear]")?.addEventListener("click", () => {
    state.selectedJobIds = [];
    renderShell(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-bulk-job-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const action = btn.dataset.bulkJobAction;
      const selectedJobs = state.jobs.filter((j) => state.selectedJobIds.includes(j.id));
      if (selectedJobs.length === 0) return;

      if (action === "delete") {
        if (!isOwner()) return;
        state.dialog = { kind: "bulkDeleteJobs", jobs: selectedJobs };
        renderShell(root);
        return;
      }

      const prevSnapshots = selectedJobs.map((j) => ({
        id: j.id,
        status: getJobStatusValue(j),
        archived: Boolean(j.archived),
        filledAt: j.filledAt ?? null,
        filledNote: j.filledNote ?? "",
      }));

      try {
        if (action === "fill") {
          await bulkUpdateJobsDoc(
            selectedJobs.map((j) => j.id),
            { status: "filled", filledNote: "Placed with a candidate" },
          );
          audit("Bulk marked filled", "job", "bulk", `${selectedJobs.length} jobs`);
          showUndoToast(`Marked ${selectedJobs.length} job(s) as filled.`, async () => {
            await Promise.all(
              prevSnapshots.map((p) =>
                setJobStatusDoc(p.id, p.status, {
                  filledAt: p.filledAt,
                  filledNote: p.filledNote,
                }),
              ),
            );
          });
        } else if (action === "archive") {
          await bulkUpdateJobsDoc(
            selectedJobs.map((j) => j.id),
            { archived: true },
          );
          audit("Bulk archived", "job", "bulk", `${selectedJobs.length} jobs`);
          showUndoToast(`Archived ${selectedJobs.length} job(s).`, async () => {
            await bulkUpdateJobsDoc(
              prevSnapshots.map((p) => p.id),
              { archived: false },
            );
          });
        } else if (action === "restore") {
          await bulkUpdateJobsDoc(
            selectedJobs.map((j) => j.id),
            { archived: false },
          );
          audit("Bulk restored", "job", "bulk", `${selectedJobs.length} jobs`);
          showUndoToast(`Restored ${selectedJobs.length} job(s).`, async () => {
            await bulkUpdateJobsDoc(
              prevSnapshots.map((p) => p.id),
              { archived: true },
            );
          });
        }
        state.selectedJobIds = [];
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-mark-filled-job]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.markFilledJob);
      if (!target) return;
      state.dialog = { kind: "markFilled", job: target };
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-set-job-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.setJobStatus);
      const nextStatus = btn.dataset.targetStatus as JobStatus | undefined;
      if (!target || !nextStatus) return;
      const prevStatus = getJobStatusValue(target);
      const prevFilledAt = target.filledAt ?? null;
      const prevFilledNote = target.filledNote ?? "";
      try {
        await setJobStatusDoc(target.id, nextStatus);
        audit(
          `Status → ${formatStatusLabel(nextStatus)}`,
          "job",
          target.id,
          target.title,
          `From ${formatStatusLabel(prevStatus)}`,
        );
        if (state.jobDraft && state.editingJobId === target.id) {
          state.jobDraft = { ...state.jobDraft, status: nextStatus };
          renderShell(root);
        }
        showUndoToast(
          `Updated "${target.title}" to ${formatStatusLabel(nextStatus)}.`,
          async () => {
            await setJobStatusDoc(target.id, prevStatus, {
              filledAt: prevFilledAt,
              filledNote: prevFilledNote,
            });
          },
        );
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-archive-job]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.archiveJob);
      if (!target) return;
      try {
        await archiveJobDoc(target.id, true);
        audit("Archived job", "job", target.id, target.title);
        showUndoToast(`Archived "${target.title}".`, async () => {
          await archiveJobDoc(target.id, false);
          audit("Restored job (undo)", "job", target.id, target.title);
        });
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-restore-job]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = state.jobs.find((j) => j.id === btn.dataset.restoreJob);
      if (!target) return;
      try {
        await archiveJobDoc(target.id, false);
        audit("Restored job", "job", target.id, target.title);
        showUndoToast(`Restored "${target.title}".`, async () => {
          await archiveJobDoc(target.id, true);
        });
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-del-job]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!isOwner()) return;
      const target = state.jobs.find((j) => j.id === btn.dataset.delJob);
      if (!target) return;
      state.dialog = { kind: "deleteJob", job: target };
      renderShell(root);
    });
  });

  root.querySelector("[data-open-job-image-picker]")?.addEventListener("click", () => {
    state.dialog = { kind: "jobImagePicker" };
    renderShell(root);
  });

  // Job editor device-only cover image & company logo uploads
  const handleJobAssetUpload = async (
    file: File | undefined,
    kind: "jobImage" | "companyLogo",
  ): Promise<void> => {
    if (!file || !state.jobDraft) return;
    if (kind === "jobImage") {
      state.jobImageError = "";
      state.jobImageProgress = 0;
    } else {
      state.companyLogoError = "";
      state.companyLogoProgress = 0;
    }
    const check = await validateImageFileBytes(file);
    if (!check.valid) {
      if (kind === "jobImage") {
        state.jobImageProgress = null;
        state.jobImageError = check.error || "Upload a JPG, PNG, or WebP image up to 5 MB.";
      } else {
        state.companyLogoProgress = null;
        state.companyLogoError = check.error || "Upload a JPG, PNG, or WebP image up to 5 MB.";
      }
      renderShell(root);
      return;
    }
    renderShell(root);
    try {
      const prepared = await prepareImageForUpload(file, { maxLongSide: 2000, quality: 0.8 });
      const uploadFn = kind === "jobImage" ? uploadJobImageFile : uploadCompanyLogoFile;
      const uploaded = await uploadFn(
        prepared.blob,
        prepared.fileName,
        (pct) => {
          if (kind === "jobImage") state.jobImageProgress = pct;
          else state.companyLogoProgress = pct;
          const wrap = root.querySelector<HTMLElement>(
            kind === "jobImage"
              ? "[data-job-img-dropzone] .admin-upload-bar-wrap"
              : "[data-company-logo-dropzone] .admin-upload-bar-wrap",
          );
          const bar = wrap?.querySelector<HTMLElement>(".admin-upload-bar");
          const label = wrap?.querySelector<HTMLElement>("span");
          if (bar) bar.style.width = `${pct}%`;
          if (label) label.textContent = `Uploading… ${pct}%`;
        },
        (task) => {
          if (kind === "jobImage") jobImageTask = task;
          else companyLogoTask = task;
        },
      );
      URL.revokeObjectURL(prepared.previewUrl);
      if (state.jobDraft) {
        state.jobDraft =
          kind === "jobImage"
            ? { ...state.jobDraft, jobImageUrl: uploaded.url, jobImageStoragePath: uploaded.path }
            : { ...state.jobDraft, companyLogoUrl: uploaded.url, companyLogoStoragePath: uploaded.path };
      }
      if (kind === "jobImage") {
        jobImageTask = null;
        state.jobImageProgress = null;
      } else {
        companyLogoTask = null;
        state.companyLogoProgress = null;
      }
      renderShell(root);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code ?? "";
      const cancelled = code === "storage/canceled";
      if (kind === "jobImage") {
        jobImageTask = null;
        state.jobImageProgress = null;
        state.jobImageError = cancelled ? "Upload cancelled." : getReadableFirebaseError(err);
      } else {
        companyLogoTask = null;
        state.companyLogoProgress = null;
        state.companyLogoError = cancelled ? "Upload cancelled." : getReadableFirebaseError(err);
      }
      renderShell(root);
    }
  };

  qs<HTMLInputElement>("#job-f-imgfile")?.addEventListener("change", (e) => {
    void handleJobAssetUpload((e.currentTarget as HTMLInputElement).files?.[0], "jobImage");
  });
  qs<HTMLInputElement>("#job-f-logofile")?.addEventListener("change", (e) => {
    void handleJobAssetUpload((e.currentTarget as HTMLInputElement).files?.[0], "companyLogo");
  });
  root.querySelector("[data-cancel-job-img-upload]")?.addEventListener("click", () => {
    jobImageTask?.cancel();
    jobImageTask = null;
    state.jobImageProgress = null;
    renderShell(root);
  });
  root.querySelector("[data-cancel-logo-upload]")?.addEventListener("click", () => {
    companyLogoTask?.cancel();
    companyLogoTask = null;
    state.companyLogoProgress = null;
    renderShell(root);
  });
  root.querySelector("[data-remove-job-image]")?.addEventListener("click", () => {
    if (state.jobDraft) {
      state.jobDraft = { ...state.jobDraft, jobImageUrl: "", jobImageStoragePath: "" };
      state.jobImageError = "";
      renderShell(root);
    }
  });
  root.querySelector("[data-remove-company-logo]")?.addEventListener("click", () => {
    if (state.jobDraft) {
      state.jobDraft = { ...state.jobDraft, companyLogoUrl: "", companyLogoStoragePath: "" };
      state.companyLogoError = "";
      renderShell(root);
    }
  });
  const bindDropzone = (selector: string, kind: "jobImage" | "companyLogo"): void => {
    const dz = root.querySelector<HTMLElement>(selector);
    if (!dz) return;
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.style.borderColor = "var(--accent)";
    });
    dz.addEventListener("dragleave", () => {
      dz.style.borderColor = "var(--border-strong, var(--border))";
    });
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.style.borderColor = "var(--border-strong, var(--border))";
      void handleJobAssetUpload(e.dataTransfer?.files?.[0], kind);
    });
  };
  bindDropzone("[data-job-img-dropzone]", "jobImage");
  bindDropzone("[data-company-logo-dropzone]", "companyLogo");

  const jobForm = qs<HTMLFormElement>("#admin-job-form");
  if (jobForm && state.jobDraft) {
    const readJobForm = (): Job => {
      const fd = new FormData(jobForm);
      const salaryMin = Number(fd.get("salaryMin") ?? 0) || 0;
      const salaryMax = Number(fd.get("salaryMax") ?? salaryMin) || salaryMin;
      const salaryUnit: "year" | "hour" = fd.get("salaryUnit") === "hour" ? "hour" : "year";
      const salaryCurrency = String(fd.get("salaryCurrency") ?? state.jobDraft?.salaryCurrency ?? "USD").trim() || "USD";
      const companyName = String(fd.get("companyName") ?? "").trim();
      const title = String(fd.get("title") ?? "").trim();
      const roleOverview = String(fd.get("roleOverview") ?? "").trim();
      const rawLabel = String(fd.get("salaryLabel") ?? "").trim();
      const reqQual = splitLines(String(fd.get("requiredQualifications") ?? ""));
      const reqExp = splitLines(String(fd.get("requiredExperience") ?? ""));
      const rawStatus = String(fd.get("status") ?? "open") as JobStatus;
      const status: JobStatus =
        rawStatus === "draft" || rawStatus === "filled" || rawStatus === "on_hold" || rawStatus === "closed"
          ? rawStatus
          : "open";
      const salaryLabel = computeSalaryLabel(salaryMin, salaryMax, salaryUnit, rawLabel);
      const existingSlug = state.editingJobId
        ? state.jobDraft?.slug || ""
        : state.jobDraft?.slug || "";
      const slug =
        existingSlug ||
        (title
          ? generateJobSlug(
              title,
              companyName,
              state.jobs
                .filter((x) => x.id !== state.editingJobId)
                .map((x) => getJobSlug(x)),
            )
          : "");
      state.jobInternalNotes = String(fd.get("internalNotes") ?? state.jobInternalNotes);
      return {
        id: state.editingJobId ?? "",
        slug,
        title,
        company: companyName,
        companyName,
        companyOverview: String(fd.get("companyOverview") ?? "").trim(),
        companyLogoUrl: state.jobDraft?.companyLogoUrl ?? "",
        companyLogoStoragePath: state.jobDraft?.companyLogoStoragePath ?? "",
        industry: (String(fd.get("industry") ?? "Financial Services") as JobIndustry),
        location: String(fd.get("location") ?? "").trim(),
        locationNote: String(fd.get("locationNote") ?? "").trim(),
        region: fd.get("region") === "International" ? "International" : ("US" as JobRegion),
        type: (String(fd.get("type") ?? "Executive Search") as JobType),
        employmentType: String(fd.get("employmentType") ?? "Full-time").trim(),
        employmentNote: String(fd.get("employmentNote") ?? "").trim(),
        workMode: (String(fd.get("workMode") ?? "Remote") as Job["workMode"]),
        salaryMin,
        salaryMax,
        salaryCurrency,
        salaryUnit,
        salaryNote: String(fd.get("salaryNote") ?? "").trim(),
        salaryLabel,
        salaryDisplay: salaryLabel,
        postedDate: String(fd.get("postedDate") ?? new Date().toISOString().slice(0, 10)),
        applicationDeadline: String(fd.get("applicationDeadline") ?? "").trim(),
        urgency: (String(fd.get("urgency") ?? "Standard") as JobUrgency),
        status,
        filledAt: status === "filled" ? state.jobDraft?.filledAt ?? Date.now() : null,
        filledNote: String(fd.get("filledNote") ?? "").trim(),
        placementId: state.jobDraft?.placementId ?? "",
        archived: state.jobDraft?.archived ?? false,
        archivedAt: state.jobDraft?.archivedAt ?? null,
        featured: jobForm.querySelector<HTMLInputElement>('input[name="featured"]')?.checked ?? false,
        imageKey: String(fd.get("imageKey") ?? "boardroom"),
        jobImageUrl: state.jobDraft?.jobImageUrl ?? "",
        jobImageStoragePath: state.jobDraft?.jobImageStoragePath ?? "",
        summary: roleOverview,
        roleOverview,
        responsibilities: splitLines(String(fd.get("responsibilities") ?? "")),
        requirements: reqQual.length > 0 ? reqQual : reqExp,
        requiredQualifications: reqQual,
        requiredExperience: reqExp,
        preferredQualifications: splitLines(String(fd.get("preferredQualifications") ?? "")),
        competenciesExpected: splitLines(String(fd.get("competenciesExpected") ?? "")),
        additionalSections: parseAdditionalSectionsText(String(fd.get("additionalSectionsText") ?? "")),
        sample: state.jobDraft?.sample ?? false,
        affiliateEligible: jobForm.querySelector<HTMLInputElement>('input[name="affiliateEligible"]')?.checked ?? false,
        ...(() => {
          const rawRate = String(fd.get("affiliateCommissionRate") ?? "").trim();
          const parsed = rawRate === "" ? NaN : Number(rawRate);
          return Number.isFinite(parsed)
            ? { affiliateCommissionRate: Math.min(100, Math.max(0, parsed)) }
            : {};
        })(),
        affiliateCommissionNote: String(fd.get("affiliateCommissionNote") ?? "").trim(),
        createdAt: state.jobDraft?.createdAt,
      };
    };

    const previewHost = qs<HTMLElement>("[data-job-preview-host]");
    jobForm.addEventListener("input", () => {
      state.jobDraft = readJobForm();
      if (previewHost && state.jobDraft) {
        previewHost.innerHTML = renderJobLivePreview(state.jobDraft);
      }
    });

    const persistJob = async (forcedStatus?: JobStatus): Promise<void> => {
      const saveBtn = qs<HTMLButtonElement>("#admin-job-save-btn");
      const draftBtn = qs<HTMLButtonElement>("[data-save-job-draft]");
      const baseJob = readJobForm();
      const targetStatus: JobStatus = forcedStatus ?? getJobStatusValue(baseJob);
      const job: Job = { ...baseJob, status: targetStatus };

      if (targetStatus === "open") {
        const missing: string[] = [];
        if (!job.title) missing.push("title");
        if (!job.companyName) missing.push("company name");
        if (!job.location) missing.push("location");
        if (!job.employmentType) missing.push("employment type");
        if (!job.roleOverview) missing.push("role overview");
        if (job.responsibilities.length < 1) missing.push("at least 1 responsibility");
        if (
          (job.requiredQualifications?.length ?? 0) < 1 &&
          (job.requiredExperience?.length ?? 0) < 1 &&
          job.requirements.length < 1
        ) {
          missing.push("at least 1 requirement or qualification");
        }
        if (missing.length > 0) {
          showBanner("error", `Before publishing, please add: ${missing.join(", ")}.`);
          return;
        }
      } else if (!job.title || !job.companyName) {
        showBanner("error", "Title and company name are required even for a draft.");
        return;
      }

      if (saveBtn) saveBtn.disabled = true;
      if (draftBtn) draftBtn.disabled = true;
      try {
        const { id: _id, ...payload } = job;
        const savedId = await saveJobDoc(payload, state.editingJobId ?? undefined);
        // Store admin-only notes, raw pasted text, and warnings separately in /jobsPrivate/{jobId}
        if (state.jobInternalNotes.trim() || state.jobPasteRaw.trim() || state.jobParseWarnings.length > 0) {
          await saveJobPrivateDoc(savedId, {
            internalNotes: state.jobInternalNotes,
            descriptionRaw: state.jobPasteRaw,
            parseWarnings: state.jobParseWarnings,
          });
        }
        audit(
          state.editingJobId ? "Updated job" : targetStatus === "draft" ? "Saved job draft" : "Published job",
          "job",
          savedId,
          job.title,
          `Status: ${formatStatusLabel(targetStatus)}`,
        );
        showBanner(
          "success",
          targetStatus === "draft"
            ? "Job saved as draft (hidden from public site)."
            : state.editingJobId
              ? "Job updated."
              : `Job published at /jobs/${getJobSlug(job)}.`,
        );
        state.jobDraft = null;
        state.editingJobId = null;
        state.jobPasteRaw = "";
        state.jobInternalNotes = "";
        state.jobParseWarnings = [];
        state.jobFieldStatus = {};
        state.jobDetectedCount = null;
        renderShell(root);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
        if (saveBtn) saveBtn.disabled = false;
        if (draftBtn) draftBtn.disabled = false;
      }
    };

    root.querySelector("[data-save-job-draft]")?.addEventListener("click", () => {
      void persistJob("draft");
    });

    jobForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const rawStatus = (new FormData(jobForm).get("status") as JobStatus) || "open";
      const target: JobStatus =
        state.editingJobId && (rawStatus === "filled" || rawStatus === "on_hold" || rawStatus === "closed" || rawStatus === "draft")
          ? rawStatus
          : "open";
      void persistJob(target);
    });
  }

  // Dialog events
  root.querySelectorAll("[data-close-dialog]").forEach((el) => {
    el.addEventListener("click", () => {
      state.dialog = null;
      renderShell(root);
    });
  });

  const delConfirmInput = qs<HTMLInputElement>("#del-confirm-input");
  const delSubmitBtn = qs<HTMLButtonElement>("#dialog-del-submit");
  delConfirmInput?.addEventListener("input", () => {
    if (delSubmitBtn) {
      delSubmitBtn.disabled = delConfirmInput.value.trim() !== "DELETE";
    }
  });

  qs<HTMLFormElement>("#dialog-mark-filled-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "markFilled") return;
    const job = state.dialog.job;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const filledNote = String(fd.get("filledNote") ?? "").trim();
    const addPlacement = (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>('input[name="addPlacement"]')?.checked ?? false;
    const prevStatus = getJobStatusValue(job);
    const prevFilledAt = job.filledAt ?? null;
    const prevFilledNote = job.filledNote ?? "";
    state.dialog = null;
    try {
      let placementId = job.placementId ?? "";
      if (addPlacement) {
        placementId = await addPlacementDoc({
          role: job.title,
          company: job.companyName ?? job.company,
          location: job.location,
          placedDate: new Date().toISOString().slice(0, 10),
          testimonial: filledNote,
          jobId: job.id,
          createdAt: Date.now(),
        });
        audit("Added placement (auto)", "placement", placementId, job.title);
      }
      await setJobStatusDoc(job.id, "filled", { filledNote, placementId });
      audit("Marked job filled", "job", job.id, job.title, filledNote || "Placed");
      if (state.jobDraft && state.editingJobId === job.id) {
        state.jobDraft = { ...state.jobDraft, status: "filled", filledNote, placementId };
      }
      renderShell(root);
      showUndoToast(
        `Marked "${job.title}" as filled${addPlacement ? " & logged placement" : ""}.`,
        async () => {
          await setJobStatusDoc(job.id, prevStatus, {
            filledAt: prevFilledAt,
            filledNote: prevFilledNote,
          });
        },
      );
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs<HTMLFormElement>("#dialog-delete-job-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "deleteJob") return;
    if (delConfirmInput?.value.trim() !== "DELETE") return;
    const job = state.dialog.job;
    state.dialog = null;
    try {
      await deleteJobDoc(job.id);
      audit("Deleted job permanently", "job", job.id, job.title);
      state.selectedJobIds = state.selectedJobIds.filter((id) => id !== job.id);
      showBanner("success", `Permanently deleted "${job.title}". Linked applications were preserved.`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs<HTMLFormElement>("#dialog-bulk-delete-jobs-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "bulkDeleteJobs") return;
    if (delConfirmInput?.value.trim() !== "DELETE") return;
    const jobs = state.dialog.jobs;
    state.dialog = null;
    try {
      await bulkDeleteJobsDoc(jobs.map((j) => j.id));
      audit("Bulk deleted jobs", "job", "bulk", `${jobs.length} jobs`);
      state.selectedJobIds = [];
      showBanner("success", `Permanently deleted ${jobs.length} job(s). Linked applications were preserved.`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs<HTMLFormElement>("#dialog-edit-image-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "editImage") return;
    const img = state.dialog.image;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const altText = String(fd.get("altText") ?? "").trim();
    const category = String(fd.get("category") ?? img.category) as SiteImageCategory;
    const placement = String(fd.get("placement") ?? "").trim();
    const active = (e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>('input[name="active"]')?.checked ?? false;
    state.dialog = null;
    try {
      await updateSiteImageDoc(img.id, { altText, category, placement, active });
      audit("Updated image", "siteImage", img.id, altText, `Category: ${category}`);
      showBanner("success", "Image updated.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs("#dialog-del-img-confirm")?.addEventListener("click", async () => {
    if (!isOwner() || state.dialog?.kind !== "deleteImage") return;
    const img = state.dialog.image;
    state.dialog = null;
    try {
      await deleteSiteImageDoc(img);
      audit("Deleted image", "siteImage", img.id, img.altText);
      state.selectedImageIds = state.selectedImageIds.filter((id) => id !== img.id);
      showBanner("success", "Image deleted.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs("#dialog-bulk-del-img-confirm")?.addEventListener("click", async () => {
    if (!isOwner() || state.dialog?.kind !== "bulkDeleteImages") return;
    const imgs = state.dialog.images;
    state.dialog = null;
    try {
      await bulkDeleteSiteImagesDoc(imgs);
      audit("Bulk deleted images", "siteImage", "bulk", `${imgs.length} images`);
      state.selectedImageIds = [];
      showBanner("success", `Deleted ${imgs.length} image(s).`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs("#dialog-replace-cancel")?.addEventListener("click", () => {
    replaceImageTask?.cancel();
    replaceImageTask = null;
    state.replaceImageProgress = null;
    renderShell(root);
  });

  qs<HTMLFormElement>("#dialog-replace-image-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "replaceImage") return;
    const img = state.dialog.image;
    const file = qs<HTMLInputElement>("#replace-img-file")?.files?.[0];
    if (!file) {
      state.replaceImageError = "Choose an image file first.";
      renderShell(root);
      return;
    }
    const check = await validateImageFileBytes(file);
    if (!check.valid) {
      state.replaceImageError = check.error || "Upload a JPG, PNG, or WebP image up to 5 MB.";
      renderShell(root);
      return;
    }
    state.replaceImageError = "";
    state.replaceImageProgress = 0;
    const submitBtn = qs<HTMLButtonElement>("#dialog-replace-submit");
    if (submitBtn) submitBtn.disabled = true;
    try {
      const prepared = await prepareImageForUpload(file, { maxLongSide: 2000, quality: 0.8 });
      const uploaded = await uploadSiteImageFile(
        prepared.blob,
        prepared.fileName,
        (pct) => {
          state.replaceImageProgress = pct;
          const bar = qs<HTMLElement>("#dialog-replace-image-form .admin-upload-bar");
          const lbl = qs<HTMLElement>("#dialog-replace-image-form .admin-upload-bar-wrap span");
          if (bar) bar.style.width = `${pct}%`;
          if (lbl) lbl.textContent = `Uploading… ${pct}%`;
        },
        (task) => {
          replaceImageTask = task;
        },
      );
      URL.revokeObjectURL(prepared.previewUrl);
      await replaceSiteImageWithUploadDoc(img, { url: uploaded.url, storagePath: uploaded.path });
      audit("Replaced image with upload", "siteImage", img.id, img.altText);
      replaceImageTask = null;
      state.replaceImageProgress = null;
      state.dialog = null;
      showBanner("success", "Image replaced with device upload.");
      renderShell(root);
    } catch (err) {
      replaceImageTask = null;
      state.replaceImageProgress = null;
      state.replaceImageError = getReadableFirebaseError(err);
      renderShell(root);
    }
  });

  qs<HTMLFormElement>("#dialog-add-team-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isOwner()) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const role: AdminRole = fd.get("role") === "owner" ? "owner" : "member";
    if (!name || !email) {
      showBanner("error", "Name and email are required.");
      return;
    }
    const submitBtn = qs<HTMLButtonElement>("#dialog-add-team-submit");
    if (submitBtn) submitBtn.disabled = true;
    const tempPassword = generateTempPassword(16);
    try {
      const created = await createTeamMemberFn({ name, email, role, temporaryPassword: tempPassword });
      audit("Added team member", "team", created.uid, name, `${email} (${role})`);
      state.dialog = { kind: "tempPasswordOnce", name, email, role, tempPassword };
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  qs("#copy-temp-password-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const val = qs("#temp-password-value")?.textContent ?? "";
    if (!val) return;
    const ok = await copyTextFallback(val);
    btn.textContent = ok ? "Copied" : "Copy failed";
    window.setTimeout(() => {
      btn.textContent = "Copy";
    }, 2000);
  });

  qs("#dialog-remove-team-confirm")?.addEventListener("click", async () => {
    if (!isOwner() || state.dialog?.kind !== "removeTeamMember") return;
    const member = state.dialog.member;
    state.dialog = null;
    try {
      await removeTeamMemberFn(member.id);
      audit("Removed team member", "team", member.id, member.name, member.email);
      showBanner("success", `Removed ${member.name}.`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs<HTMLFormElement>("#dialog-change-password-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const currentPassword = String(fd.get("currentPassword") ?? "");
    const newPassword = String(fd.get("newPassword") ?? "");
    const confirmPassword = String(fd.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      showBanner("error", "New passwords do not match.");
      return;
    }
    const btn = qs<HTMLButtonElement>("#dialog-change-pw-submit");
    if (btn) btn.disabled = true;
    try {
      await changeOwnPassword(currentPassword, newPassword);
      audit("Changed own password", "team", state.user?.uid ?? "", state.currentMember?.name ?? "");
      state.dialog = null;
      showBanner("success", "Password updated successfully.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      if (btn) btn.disabled = false;
    }
  });

  root.querySelectorAll<HTMLButtonElement>("[data-pick-job-image]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const url = btn.dataset.pickJobImage ?? "";
      const storagePath = btn.dataset.pickJobImagePath ?? "";
      if (state.jobDraft && url) {
        state.jobDraft = { ...state.jobDraft, jobImageUrl: url, jobImageStoragePath: storagePath };
      }
      state.dialog = null;
      renderShell(root);
    });
  });

  qs<HTMLFormElement>("#dialog-edit-review-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.dialog?.kind !== "editReview") return;
    const rev = state.dialog.review;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const displayName = String(fd.get("displayName") ?? "").trim();
    const title = String(fd.get("title") ?? "").trim();
    const jobTitle = String(fd.get("jobTitle") ?? "").trim();
    const company = String(fd.get("company") ?? "").trim();
    const type: ReviewType = fd.get("type") === "candidate" ? "candidate" : "employer";
    const rating = Math.min(5, Math.max(1, Number(fd.get("rating") ?? rev.rating))) as 1 | 2 | 3 | 4 | 5;
    const text = String(fd.get("text") ?? "").trim();
    if (!displayName || !text) {
      showBanner("error", "Display name and review text are required.");
      return;
    }
    state.dialog = null;
    try {
      await updateReviewAdminDoc(rev.id, {
        displayName,
        title,
        jobTitle,
        company,
        type,
        rating,
        text,
        edited: true,
      });
      audit("Edited review", "review", rev.id, displayName, `Rating: ${rating}/5`);
      showBanner("success", "Review updated and marked as Edited.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs("#dialog-del-review-confirm")?.addEventListener("click", async () => {
    if (state.dialog?.kind !== "deleteReview") return;
    const rev = state.dialog.review;
    state.dialog = null;
    try {
      await deleteReviewAdminDoc(rev);
      audit("Deleted review", "review", rev.id, rev.displayName || rev.name);
      showBanner("success", "Review permanently deleted.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  qs("#dialog-del-samples-confirm")?.addEventListener("click", async () => {
    if (state.dialog?.kind !== "deleteSampleReviews") return;
    const ids = state.dialog.sampleIds;
    state.dialog = null;
    try {
      const removed = await deleteAllSampleReviewsDoc(ids);
      audit("Deleted sample reviews", "review", "samples", `${removed} sample reviews`);
      showBanner("success", `Deleted ${removed} sample review(s).`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      renderShell(root);
    }
  });

  // Website Images Manager (device-only multi-file upload queue)
  const queueImageFiles = async (fileList: FileList | null | undefined): Promise<void> => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    for (const file of files) {
      const check = await validateImageFileBytes(file);
      if (!check.valid) {
        showBanner("error", `${file.name}: ${check.error || "Invalid image file."}`);
        continue;
      }
      try {
        const prepared = await prepareImageForUpload(file, { maxLongSide: 2000, quality: 0.8 });
        const defaultAlt = file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 120);
        state.imageQueue.push({
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: prepared.fileName,
          sizeBytes: prepared.blob.size,
          blob: prepared.blob,
          previewUrl: prepared.previewUrl,
          altText: defaultAlt,
          category: (state.imageFilterCategory as SiteImageCategory) || "gallery",
          placement: "",
          active: true,
          progress: 0,
          status: "ready",
          error: "",
          task: null,
        });
      } catch (err) {
        showBanner("error", `${file.name}: ${getReadableFirebaseError(err)}`);
      }
    }
    renderShell(root);
  };

  const imgSearch = qs<HTMLInputElement>("#admin-img-search");
  imgSearch?.addEventListener("input", () => {
    state.imageSearch = imgSearch.value;
    renderShell(root);
    const next = qs<HTMLInputElement>("#admin-img-search");
    next?.focus();
    next?.setSelectionRange(state.imageSearch.length, state.imageSearch.length);
  });

  qs<HTMLSelectElement>("#admin-img-cat-filter")?.addEventListener("change", (e) => {
    state.imageFilterCategory = (e.target as HTMLSelectElement).value;
    state.selectedImageIds = [];
    renderShell(root);
  });

  qs<HTMLInputElement>("#img-multi-file-input")?.addEventListener("change", (e) => {
    const input = e.currentTarget as HTMLInputElement;
    void queueImageFiles(input.files);
    input.value = "";
  });

  const imgDropzone = qs<HTMLElement>("#admin-img-dropzone");
  if (imgDropzone) {
    imgDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      imgDropzone.style.borderColor = "var(--accent)";
    });
    imgDropzone.addEventListener("dragleave", () => {
      imgDropzone.style.borderColor = "var(--border-strong, var(--border))";
    });
    imgDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      imgDropzone.style.borderColor = "var(--border-strong, var(--border))";
      void queueImageFiles(e.dataTransfer?.files);
    });
  }

  root.querySelectorAll<HTMLInputElement>("[data-queue-alt]").forEach((input) => {
    input.addEventListener("input", () => {
      const q = state.imageQueue.find((i) => i.id === input.dataset.queueAlt);
      if (q) q.altText = input.value;
    });
  });
  root.querySelectorAll<HTMLSelectElement>("[data-queue-cat]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const q = state.imageQueue.find((i) => i.id === sel.dataset.queueCat);
      if (q) q.category = sel.value as SiteImageCategory;
    });
  });
  root.querySelectorAll<HTMLSelectElement>("[data-queue-place]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const q = state.imageQueue.find((i) => i.id === sel.dataset.queuePlace);
      if (q) q.placement = sel.value;
    });
  });
  root.querySelectorAll<HTMLInputElement>("[data-queue-active]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const q = state.imageQueue.find((i) => i.id === cb.dataset.queueActive);
      if (q) q.active = cb.checked;
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-queue-cancel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = state.imageQueue.find((i) => i.id === btn.dataset.queueCancel);
      if (!q) return;
      q.task?.cancel();
      q.task = null;
      q.status = "cancelled";
      renderShell(root);
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-queue-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.queueRemove;
      const q = state.imageQueue.find((i) => i.id === id);
      if (q) URL.revokeObjectURL(q.previewUrl);
      state.imageQueue = state.imageQueue.filter((i) => i.id !== id);
      renderShell(root);
    });
  });

  qs("#img-queue-upload-all")?.addEventListener("click", async () => {
    const pending = state.imageQueue.filter((q) => q.status === "ready" || q.status === "error");
    if (pending.length === 0) return;
    for (const item of pending) {
      if (!item.altText.trim()) {
        item.status = "error";
        item.error = "Alt text is required before uploading.";
        renderShell(root);
        continue;
      }
      item.status = "uploading";
      item.progress = 0;
      item.error = "";
      renderShell(root);
      try {
        const uploaded = await uploadSiteImageFile(
          item.blob,
          item.fileName,
          (pct) => {
            item.progress = pct;
            const card = root.querySelector<HTMLElement>(`[data-queue-id="${item.id}"]`);
            const bar = card?.querySelector<HTMLElement>(".admin-upload-bar");
            const label = card?.querySelector<HTMLElement>(".admin-upload-bar-wrap span");
            if (bar) bar.style.width = `${pct}%`;
            if (label) label.textContent = `Uploading… ${pct}%`;
          },
          (task) => {
            item.task = task;
          },
        );
        const docId = await addSiteImageDoc({
          url: uploaded.url,
          category: item.category,
          altText: item.altText.trim(),
          placement: item.placement,
          active: item.active,
          sortOrder: state.siteImages.length,
          storagePath: uploaded.path,
        });
        audit("Uploaded image", "siteImage", docId, item.altText.trim(), `Category: ${item.category}`);
        item.task = null;
        item.status = "done";
        item.progress = 100;
        URL.revokeObjectURL(item.previewUrl);
      } catch (err) {
        item.task = null;
        const code = (err as { code?: string } | null)?.code ?? "";
        item.status = code === "storage/canceled" ? "cancelled" : "error";
        item.error = code === "storage/canceled" ? "Upload cancelled." : getReadableFirebaseError(err);
      }
      renderShell(root);
    }
    state.imageQueue = state.imageQueue.filter((q) => q.status !== "done");
    if (state.imageQueue.length === 0) {
      showBanner("success", "All images uploaded and saved.");
    }
    renderShell(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-replace-img]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const img = state.siteImages.find((i) => i.id === btn.dataset.replaceImg);
      if (!img) return;
      state.replaceImageError = "";
      state.replaceImageProgress = null;
      state.dialog = { kind: "replaceImage", image: img };
      renderShell(root);
    });
  });

  // Team management events (owner only)
  qs("#team-add-member-btn")?.addEventListener("click", () => {
    if (!isOwner()) return;
    state.dialog = { kind: "addTeamMember" };
    renderShell(root);
  });
  root.querySelectorAll<HTMLButtonElement>("[data-team-role]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const uid = btn.dataset.teamRole;
      const role: AdminRole = btn.dataset.targetRole === "owner" ? "owner" : "member";
      if (!uid) return;
      btn.disabled = true;
      try {
        await setTeamMemberRoleFn(uid, role);
        const m = state.admins.find((a) => a.id === uid);
        audit("Changed team role", "team", uid, m?.name ?? uid, `Role: ${role}`);
        showBanner("success", `Updated role to ${role === "owner" ? "Owner" : "Member"}.`);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
        btn.disabled = false;
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-team-active]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const uid = btn.dataset.teamActive;
      const active = btn.dataset.targetActive === "1";
      if (!uid) return;
      btn.disabled = true;
      try {
        await setTeamMemberActiveFn(uid, active);
        const m = state.admins.find((a) => a.id === uid);
        audit(active ? "Reactivated team member" : "Deactivated team member", "team", uid, m?.name ?? uid);
        showBanner("success", active ? "Team member reactivated." : "Team member deactivated.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
        btn.disabled = false;
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-team-reset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const email = btn.dataset.teamReset;
      if (!email) return;
      btn.disabled = true;
      try {
        await sendTeamPasswordReset(email);
        audit("Sent password reset email", "team", email, email);
        showBanner("success", `Password reset email sent to ${email}.`);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      } finally {
        btn.disabled = false;
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-team-remove]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!isOwner()) return;
      const member = state.admins.find((a) => a.id === btn.dataset.teamRemove);
      if (!member) return;
      state.dialog = { kind: "removeTeamMember", member };
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLInputElement>("[data-img-select]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.dataset.imgSelect;
      if (!id) return;
      const set = new Set(state.selectedImageIds);
      if (cb.checked) set.add(id);
      else set.delete(id);
      state.selectedImageIds = Array.from(set);
      renderShell(root);
    });
  });

  root.querySelector("[data-bulk-img-clear]")?.addEventListener("click", () => {
    state.selectedImageIds = [];
    renderShell(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-bulk-img-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const action = btn.dataset.bulkImgAction;
      const imgs = state.siteImages.filter((i) => state.selectedImageIds.includes(i.id));
      if (imgs.length === 0) return;
      if (action === "delete") {
        if (!isOwner()) return;
        state.dialog = { kind: "bulkDeleteImages", images: imgs };
        renderShell(root);
        return;
      }
      try {
        const nextActive = action === "activate";
        await bulkSetSiteImagesActiveDoc(
          imgs.map((i) => i.id),
          nextActive,
        );
        audit(
          nextActive ? "Bulk activated images" : "Bulk deactivated images",
          "siteImage",
          "bulk",
          `${imgs.length} images`,
        );
        state.selectedImageIds = [];
        showBanner("success", `${nextActive ? "Activated" : "Deactivated"} ${imgs.length} image(s).`);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-toggle-img]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const img = state.siteImages.find((i) => i.id === btn.dataset.toggleImg);
      if (!img) return;
      try {
        await updateSiteImageDoc(img.id, { active: !img.active });
        audit(img.active ? "Deactivated image" : "Activated image", "siteImage", img.id, img.altText);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-edit-img]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const img = state.siteImages.find((i) => i.id === btn.dataset.editImg);
      if (!img) return;
      state.dialog = { kind: "editImage", image: img };
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-del-img]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const img = state.siteImages.find((i) => i.id === btn.dataset.delImg);
      if (!img) return;
      state.dialog = { kind: "deleteImage", image: img };
      renderShell(root);
    });
  });

  // Drag-and-drop reorder for Images library
  root.querySelectorAll<HTMLElement>("[data-img-card]").forEach((card) => {
    card.addEventListener("dragstart", () => {
      draggedImageId = card.dataset.imgCard ?? null;
      card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", () => {
      draggedImageId = null;
      card.classList.remove("is-dragging");
      root.querySelectorAll(".is-drag-over").forEach((el) => el.classList.remove("is-drag-over"));
    });
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (draggedImageId && draggedImageId !== card.dataset.imgCard) {
        card.classList.add("is-drag-over");
      }
    });
    card.addEventListener("dragleave", () => {
      card.classList.remove("is-drag-over");
    });
    card.addEventListener("drop", async (e) => {
      e.preventDefault();
      card.classList.remove("is-drag-over");
      const targetId = card.dataset.imgCard;
      if (!draggedImageId || !targetId || draggedImageId === targetId) return;
      const list = [...state.siteImages];
      const fromIdx = list.findIndex((i) => i.id === draggedImageId);
      const toIdx = list.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      state.siteImages = list.map((img, idx) => ({ ...img, sortOrder: idx }));
      draggedImageId = null;
      renderShell(root);
      try {
        await reorderSiteImagesDoc(state.siteImages.map((i) => i.id));
        audit("Reordered images", "siteImage", moved.id, moved.altText);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  bindAdminBlogSlotsEvents(root, {
    siteImages: state.siteImages,
    showBanner,
    audit: (action, entityType, entityId, summary, details) =>
      audit(action, entityType as AuditEntityType, entityId, summary, details),
  });

  // Activity Log filter events
  const auditSearch = qs<HTMLInputElement>("#admin-audit-search");
  auditSearch?.addEventListener("input", () => {
    state.auditSearch = auditSearch.value;
    renderShell(root);
    const next = qs<HTMLInputElement>("#admin-audit-search");
    next?.focus();
    next?.setSelectionRange(state.auditSearch.length, state.auditSearch.length);
  });
  qs<HTMLSelectElement>("#admin-audit-filter")?.addEventListener("change", (e) => {
    state.auditEntityFilter = (e.target as HTMLSelectElement).value;
    renderShell(root);
  });

  // Applications events
  root.querySelectorAll<HTMLButtonElement>("[data-app-type-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.appTypeTab;
      if (next === "jobApplication" || next === "generalSeeker") {
        state.appTypeTab = next;
        state.appJobFilter = "";
        state.selectedAppId = null;
        renderShell(root);
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-match-job-btn]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.matchJobBtn;
      const select = qs<HTMLSelectElement>("#admin-match-job-select");
      const jobId = select?.value ?? "";
      if (!id || !jobId) {
        showBanner("error", "Please select an open job to match.");
        return;
      }
      const job = state.jobs.find((j) => j.id === jobId);
      const jobLabel = job ? `${job.title} (${job.companyName ?? job.company})` : jobId;
      try {
        await updateApplicationFields(id, {
          status: "Matched",
          matchedJobId: jobId,
          matchedJobTitle: jobLabel,
        });
        audit("Matched candidate to job", "application", id, jobLabel);
        showBanner("success", `Matched candidate to "${jobLabel}".`);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  const appSearch = qs<HTMLInputElement>("#admin-app-search");
  appSearch?.addEventListener("input", () => {
    state.appSearch = appSearch.value;
    renderShell(root);
    const next = qs<HTMLInputElement>("#admin-app-search");
    next?.focus();
    next?.setSelectionRange(state.appSearch.length, state.appSearch.length);
  });
  qs<HTMLSelectElement>("#admin-app-job-filter")?.addEventListener("change", (e) => {
    state.appJobFilter = (e.target as HTMLSelectElement).value;
    renderShell(root);
  });
  qs<HTMLSelectElement>("#admin-app-status-filter")?.addEventListener("change", (e) => {
    state.appStatusFilter = (e.target as HTMLSelectElement).value;
    renderShell(root);
  });
  root.querySelectorAll<HTMLButtonElement>("[data-select-app]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.selectApp ?? null;
      state.selectedAppId = id;
      const app = state.applications.find((a) => a.id === id);
      if (app && !app.read) {
        try {
          await updateApplicationFields(app.id, { read: true });
        } catch {
          // non-blocking
        }
      }
      renderShell(root);
    });
  });

  qs<HTMLSelectElement>("#admin-app-status")?.addEventListener("change", async (e) => {
    if (!state.selectedAppId) return;
    const status = (e.target as HTMLSelectElement).value as ApplicationStatus;
    try {
      const app = state.applications.find((a) => a.id === state.selectedAppId);
      await updateApplicationFields(state.selectedAppId, { status });
      audit("Updated application status", "application", state.selectedAppId, app?.fullName ?? state.selectedAppId, `Status: ${status}`);
      showBanner("success", `Updated application status to ${status}.`);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
    }
  });

  root.querySelectorAll<HTMLButtonElement>("[data-app-toggle-read]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const app = state.applications.find((a) => a.id === btn.dataset.appToggleRead);
      if (!app) return;
      try {
        await updateApplicationFields(app.id, { read: !app.read });
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-app-save-notes]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.appSaveNotes;
      const notes = qs<HTMLTextAreaElement>("#admin-app-notes")?.value ?? "";
      if (!id) return;
      try {
        const app = state.applications.find((a) => a.id === id);
        await updateApplicationFields(id, { adminNotes: notes });
        audit("Updated application notes", "application", id, app?.fullName ?? id);
        showBanner("success", "Saved internal notes.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-download-resume-path]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const path = btn.dataset.downloadResumePath;
      if (!path) return;
      btn.disabled = true;
      try {
        const url = await getAdminResumeDownloadUrl(path);
        const safe = sanitizeExternalUrl(url);
        if (!safe) {
          showBanner("error", "Could not retrieve resume download link.");
          return;
        }
        const a = document.createElement("a");
        a.href = safe;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      } finally {
        btn.disabled = false;
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-del-resume-upload]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const rec = state.resumeUploads.find((u) => u.id === btn.dataset.delResumeUpload);
      if (!rec) return;
      if (!window.confirm(`Delete follow-up resume "${rec.resumeFileName}"?`)) return;
      try {
        await deleteResumeUploadDoc(rec);
        audit("Deleted follow-up resume", "application", rec.id, rec.resumeFileName, `Ref: ${rec.referenceNumber}`);
        showBanner("success", "Follow-up resume deleted.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-app-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const app = state.applications.find((a) => a.id === btn.dataset.appDelete);
      if (!app) return;
      if (!window.confirm(`Delete application from ${app.fullName}?`)) return;
      try {
        await deleteApplicationDoc(app);
        audit("Deleted application", "application", app.id, app.fullName, app.positionApplyingFor || app.type);
        state.selectedAppId = null;
        showBanner("success", "Application deleted.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  // Messages events
  qs<HTMLSelectElement>("#admin-msg-filter")?.addEventListener("change", (e) => {
    state.msgTypeFilter = (e.target as HTMLSelectElement).value as AdminState["msgTypeFilter"];
    renderShell(root);
  });
  root.querySelectorAll<HTMLButtonElement>("[data-select-msg]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.selectMsg ?? null;
      state.selectedMsgId = id;
      const msg = state.messages.find((m) => m.id === id);
      if (msg && !msg.read) {
        try {
          await updateMessageFields(msg.id, { read: true });
        } catch {
          // non-blocking
        }
      }
      renderShell(root);
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-msg-toggle-read]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const msg = state.messages.find((m) => m.id === btn.dataset.msgToggleRead);
      if (!msg) return;
      try {
        await updateMessageFields(msg.id, { read: !msg.read });
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-msg-save-notes]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.msgSaveNotes;
      const notes = qs<HTMLTextAreaElement>("#admin-msg-notes")?.value ?? "";
      if (!id) return;
      try {
        const msg = state.messages.find((m) => m.id === id);
        await updateMessageFields(id, { adminNotes: notes });
        audit("Updated message notes", "message", id, msg?.name ?? id);
        showBanner("success", "Saved message notes.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-msg-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const msg = state.messages.find((m) => m.id === btn.dataset.msgDelete);
      if (!msg) return;
      if (!window.confirm(`Delete message from ${msg.name}?`)) return;
      try {
        await deleteMessageDoc(msg.id);
        audit("Deleted message", "message", msg.id, msg.name, msg.type);
        state.selectedMsgId = null;
        showBanner("success", "Message deleted.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  // Placements events
  qs<HTMLFormElement>("#admin-placement-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const btn = qs<HTMLButtonElement>("#pl-submit-btn");
    if (btn) btn.disabled = true;
    try {
      const role = String(fd.get("role") ?? "").trim();
      const company = String(fd.get("company") ?? "").trim();
      const placementId = await addPlacementDoc({
        role,
        company,
        location: String(fd.get("location") ?? "").trim(),
        placedDate: String(fd.get("placedDate") ?? ""),
        testimonial: String(fd.get("testimonial") ?? "").trim(),
        createdAt: Date.now(),
      });
      audit("Added placement", "placement", placementId, role, company);
      form.reset();
      showBanner("success", "Placement added to live ticker.");
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
    } finally {
      if (btn) btn.disabled = false;
    }
  });
  root.querySelectorAll<HTMLButtonElement>("[data-del-placement]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!isOwner()) return;
      const id = btn.dataset.delPlacement;
      if (!id) return;
      if (!window.confirm("Remove this placement?")) return;
      try {
        const placement = state.placements.find((p) => p.id === id);
        await deletePlacementDoc(id);
        audit("Deleted placement", "placement", id, placement?.role ?? id);
        showBanner("success", "Placement removed.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  // Site Content events
  qs("#add-faq-btn")?.addEventListener("click", () => {
    state.content = {
      ...state.content,
      faqs: [
        ...state.content.faqs,
        { id: `faq-${Date.now()}`, question: "", answer: "" },
      ],
    };
    renderShell(root);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-remove-faq]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.removeFaq);
      state.content = {
        ...state.content,
        faqs: state.content.faqs.filter((_, i) => i !== idx),
      };
      renderShell(root);
    });
  });

  qs<HTMLFormElement>("#admin-content-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const saveBtn = qs<HTMLButtonElement>("#sc-save-btn");
    if (saveBtn) saveBtn.disabled = true;

    const stats = state.content.stats.slice(0, 4).map((st, idx) => ({
      value: Number(fd.get(`statVal_${idx}`) ?? st.value) || 0,
      suffix: String(fd.get(`statSuf_${idx}`) ?? ""),
      label: String(fd.get(`statLbl_${idx}`) ?? st.label).trim(),
      detail: String(fd.get(`statDet_${idx}`) ?? st.detail).trim(),
    }));

    const faqs: FaqItem[] = state.content.faqs
      .map((f, idx) => ({
        id: String(fd.get(`faqId_${idx}`) ?? f.id),
        question: String(fd.get(`faqQ_${idx}`) ?? "").trim(),
        answer: String(fd.get(`faqA_${idx}`) ?? "").trim(),
      }))
      .filter((f) => f.question && f.answer);

    const rawFounded = String(fd.get("foundedYear") ?? "").trim();
    const rawTotal = Number(fd.get("totalPlacementsCount") ?? state.content.totalPlacementsCount);
    const reviewsOpen =
      form.querySelector<HTMLInputElement>('input[name="reviewsOpen"]')?.checked ?? true;

    const nextContent: SiteContentDoc = {
      ...state.content,
      heroEyebrow: String(fd.get("heroEyebrow") ?? "").trim(),
      heroHeadlineTop: String(fd.get("heroHeadlineTop") ?? "").trim(),
      heroHeadlineMid: String(fd.get("heroHeadlineMid") ?? "").trim(),
      heroHeadlineBottom: String(fd.get("heroHeadlineBottom") ?? "").trim(),
      heroTagline: String(fd.get("heroTagline") ?? "").trim(),
      contactAddressLine1: String(fd.get("contactAddressLine1") ?? "").trim(),
      contactAddressLine2: String(fd.get("contactAddressLine2") ?? "").trim(),
      internationalCountries: String(fd.get("internationalCountries") ?? "").trim(),
      foundedYear: rawFounded || DEFAULT_SITE_CONTENT.foundedYear,
      totalPlacementsCount:
        Number.isFinite(rawTotal) && rawTotal >= 0
          ? Math.round(rawTotal)
          : DEFAULT_SITE_CONTENT.totalPlacementsCount,
      reviewsOpen,
      stats,
      targetRoles: splitLines(String(fd.get("targetRoles") ?? "")),
      faqs,
    };

    try {
      await saveSiteContentDoc(nextContent);
      state.content = nextContent;
      audit("Updated site content", "siteContent", "main", "Site Content");
      showBanner("success", "Site content saved.");
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  });

  // Reviews Manager events
  root.querySelectorAll<HTMLButtonElement>("[data-rev-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.revTab;
      if (next === "pending" || next === "approved" || next === "rejected") {
        state.reviewSubTab = next;
        renderShell(root);
      }
    });
  });

  const revSearch = qs<HTMLInputElement>("#admin-review-search");
  revSearch?.addEventListener("input", () => {
    state.reviewSearch = revSearch.value;
    renderShell(root);
    const next = qs<HTMLInputElement>("#admin-review-search");
    next?.focus();
    next?.setSelectionRange(state.reviewSearch.length, state.reviewSearch.length);
  });

  root.querySelectorAll<HTMLButtonElement>("[data-rev-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.revId;
      const nextStatus = btn.dataset.revStatus as ReviewStatus;
      if (!id || (nextStatus !== "approved" && nextStatus !== "rejected" && nextStatus !== "pending")) return;
      const rev = state.reviews.find((r) => r.id === id);
      try {
        await updateReviewAdminDoc(id, { status: nextStatus });
        audit(
          nextStatus === "approved" ? "Approved review" : "Rejected review",
          "review",
          id,
          rev?.displayName || rev?.name || id,
        );
        showBanner("success", `Review marked ${nextStatus}.`);
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-rev-feature]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.revFeature;
      if (!id) return;
      const rev = state.reviews.find((r) => r.id === id);
      if (!rev) return;
      const nextFeatured = !rev.featured;
      try {
        await updateReviewAdminDoc(id, { featured: nextFeatured });
        audit(
          nextFeatured ? "Featured review" : "Unfeatured review",
          "review",
          id,
          rev.displayName || rev.name,
        );
        showBanner("success", nextFeatured ? "Review featured." : "Review unfeatured.");
      } catch (err) {
        showBanner("error", getReadableFirebaseError(err));
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-rev-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rev = state.reviews.find((r) => r.id === btn.dataset.revEdit);
      if (!rev) return;
      state.dialog = { kind: "editReview", review: rev };
      renderShell(root);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-rev-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!isOwner()) return;
      const rev = state.reviews.find((r) => r.id === btn.dataset.revDelete);
      if (!rev) return;
      state.dialog = { kind: "deleteReview", review: rev };
      renderShell(root);
    });
  });

  qs("#delete-sample-reviews-btn")?.addEventListener("click", () => {
    if (!isOwner()) return;
    const sampleIds = state.reviews.filter((r) => r.sample === true).map((r) => r.id);
    if (sampleIds.length === 0) return;
    state.dialog = { kind: "deleteSampleReviews", sampleIds };
    renderShell(root);
  });

  qs("#export-reviews-csv")?.addEventListener("click", () => {
    if (!isOwner()) return;
    const headers = [
      "ID",
      "Status",
      "Origin",
      "Verified",
      "Featured",
      "Edited",
      "Sample",
      "Type",
      "Rating",
      "Full Name",
      "Display Name",
      "Job Title",
      "Company",
      "Title",
      "Review Text",
      "Date",
      "Private Email",
    ];
    const rows = state.reviews.map((r) => [
      r.id,
      r.status,
      r.origin,
      r.verified ? "Yes" : "No",
      r.featured ? "Yes" : "No",
      r.edited ? "Yes" : "No",
      r.sample ? "Yes" : "No",
      r.type,
      String(r.rating),
      r.name,
      r.displayName || r.name,
      r.jobTitle ?? r.role ?? "",
      r.company ?? "",
      r.title ?? "",
      r.text,
      r.date,
      state.reviewContacts[r.id]?.email ?? "",
    ]);
    downloadCsvFile(
      `piers-fisher-reviews-${new Date().toISOString().slice(0, 10)}.csv`,
      buildCsvContent(headers, rows),
    );
    showBanner("success", "Reviews CSV exported.");
  });

  qs<HTMLFormElement>("#admin-add-review-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const permission =
      form.querySelector<HTMLInputElement>('input[name="permissionConfirmed"]')?.checked ?? false;
    if (!permission) {
      showBanner("error", "Please confirm you have the reviewer's permission to publish this.");
      return;
    }
    const name = String(fd.get("name") ?? "").trim();
    const displayName = String(fd.get("displayName") ?? "").trim() || name;
    const text = String(fd.get("text") ?? "").trim();
    if (name.length < 2 || text.length < 10) {
      showBanner("error", "Name and review text are required.");
      return;
    }
    const submitBtn = qs<HTMLButtonElement>("#rv-add-btn");
    if (submitBtn) submitBtn.disabled = true;
    try {
      const rating = Math.min(5, Math.max(1, Number(fd.get("rating") ?? 5))) as 1 | 2 | 3 | 4 | 5;
      const featured = form.querySelector<HTMLInputElement>('input[name="featured"]')?.checked ?? false;
      const id = await addAdminReviewDoc({
        name,
        displayName,
        type: fd.get("type") === "candidate" ? "candidate" : "employer",
        jobTitle: String(fd.get("jobTitle") ?? "").trim(),
        company: String(fd.get("company") ?? "").trim(),
        rating,
        title: String(fd.get("title") ?? "").trim(),
        text,
        date: String(fd.get("date") ?? "").trim(),
        featured,
        privateEmail: String(fd.get("privateEmail") ?? "").trim(),
      });
      audit("Added collected review", "review", id, displayName, `Rating: ${rating}/5`);
      form.reset();
      state.reviewSubTab = "approved";
      showBanner("success", "Collected review published.");
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  qs("#rev-download-template")?.addEventListener("click", () => {
    const template = buildCsvContent(
      ["name", "displayName", "type", "jobTitle", "company", "rating", "title", "text", "date"],
      [
        [
          "Jane Example",
          "Jane E.",
          "employer",
          "VP of Finance",
          "Example Corp",
          "5",
          "Thoughtful recruiting partner",
          "Clear communication and carefully vetted candidates throughout our entire executive search.",
          "Dec 2026",
        ],
      ],
    );
    downloadCsvFile("piers-fisher-reviews-template.csv", template);
  });

  qs<HTMLInputElement>("#rev-import-file")?.addEventListener("change", async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    state.reviewImportError = "";
    state.reviewImportPermission = false;
    if (!file) {
      state.reviewImportRows = [];
      renderShell(root);
      return;
    }
    try {
      const content = await file.text();
      const lower = file.name.toLowerCase();
      const parsed = lower.endsWith(".json")
        ? parseReviewImportJson(content)
        : parseReviewImportCsv(content);
      if (parsed.length === 0) {
        state.reviewImportRows = [];
        state.reviewImportError = "No valid rows found in that file. Check column headers or JSON format.";
      } else {
        state.reviewImportRows = parsed;
      }
    } catch {
      state.reviewImportRows = [];
      state.reviewImportError = "Could not read the selected file.";
    }
    renderShell(root);
  });

  qs<HTMLInputElement>("#rev-import-permission")?.addEventListener("change", (e) => {
    state.reviewImportPermission = (e.currentTarget as HTMLInputElement).checked;
    const commitBtn = qs<HTMLButtonElement>("#rev-import-commit-btn");
    const validCount = state.reviewImportRows.filter((r) => r.valid).length;
    if (commitBtn) {
      commitBtn.disabled = !state.reviewImportPermission || validCount === 0;
    }
  });

  qs("#rev-import-clear-btn")?.addEventListener("click", () => {
    state.reviewImportRows = [];
    state.reviewImportError = "";
    state.reviewImportPermission = false;
    renderShell(root);
  });

  qs<HTMLButtonElement>("#rev-import-commit-btn")?.addEventListener("click", async (e) => {
    if (!state.reviewImportPermission) return;
    const validRows = state.reviewImportRows.filter((r) => r.valid).map((r) => r.data);
    if (validRows.length === 0) return;
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    try {
      const count = await bulkImportReviewsDoc(validRows);
      audit("Bulk imported reviews", "review", "import", `${count} reviews`);
      state.reviewImportRows = [];
      state.reviewImportError = "";
      state.reviewImportPermission = false;
      state.reviewSubTab = "approved";
      showBanner("success", `Imported ${count} collected review(s).`);
      renderShell(root);
    } catch (err) {
      showBanner("error", getReadableFirebaseError(err));
      btn.disabled = false;
    }
  });

  // Export events (owner only)
  qs("#export-apps-csv")?.addEventListener("click", () => {
    if (!isOwner()) return;
    exportApplicationsCsv();
  });
  qs("#export-msgs-csv")?.addEventListener("click", () => {
    if (!isOwner()) return;
    exportMessagesCsv();
  });
}

function attachSubscriptions(root: HTMLElement): void {
  unsubs.forEach((fn) => fn());
  appsBooted = false;
  msgsBooted = false;
  resumeUploadsBooted = false;
  unsubs = [
    subscribeAllJobs(
      (items) => {
        state.jobs = items;
        if (!state.jobDraft && !state.dialog) renderShell(root);
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeApplications(
      (items) => {
        if (appsBooted) {
          for (const a of items) {
            if (!seenAppIds.has(a.id) && !a.read) {
              notifyBrowser("New application received", `${a.fullName} — ${a.positionApplyingFor || "Job seeker profile"}`);
            }
          }
        }
        seenAppIds = new Set(items.map((a) => a.id));
        appsBooted = true;
        state.applications = items;
        if (!state.dialog) renderShell(root);
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeResumeUploads(
      (items) => {
        if (resumeUploadsBooted) {
          for (const u of items) {
            if (!seenResumeUploadIds.has(u.id) && !u.read) {
              notifyBrowser("Follow-up resume uploaded", `${u.resumeFileName} (Ref ${u.referenceNumber})`);
            }
          }
        }
        seenResumeUploadIds = new Set(items.map((u) => u.id));
        resumeUploadsBooted = true;
        state.resumeUploads = items;
        // Auto-match by reference number when not yet linked
        for (const u of items) {
          if (!u.matchedApplicationId && u.referenceNumber) {
            const match = state.applications.find(
              (a) => a.referenceNumber.trim().toUpperCase() === u.referenceNumber.trim().toUpperCase(),
            );
            if (match) {
              void updateResumeUploadFields(u.id, { matchedApplicationId: match.id }).catch(() => undefined);
            }
          }
        }
        if (state.tab === "applications" && !state.dialog) renderShell(root);
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeMessages(
      (items) => {
        if (msgsBooted) {
          for (const m of items) {
            if (!seenMsgIds.has(m.id) && !m.read) {
              notifyBrowser("New message received", `${m.name} — ${m.topic || m.company || m.type}`);
            }
          }
        }
        seenMsgIds = new Set(items.map((m) => m.id));
        msgsBooted = true;
        state.messages = items;
        if (!state.dialog) renderShell(root);
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeAllReviewsAdmin(
      (items) => {
        state.reviews = items;
        if ((state.tab === "reviews" || state.tab === "overview") && !state.dialog) {
          renderShell(root);
        }
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeReviewContactsAdmin(
      (map) => {
        state.reviewContacts = map;
        if (state.tab === "reviews" && !state.dialog) {
          renderShell(root);
        }
      },
    ),
    subscribePlacements(
      (items) => {
        state.placements = items;
        if (!state.dialog) renderShell(root);
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeSiteImages(
      (items) => {
        state.siteImages = items;
        if (state.tab === "images" && !state.dialog && !draggedImageId) {
          renderShell(root);
        }
      },
      (err) => showBanner("error", getReadableFirebaseError(err)),
    ),
    subscribeAuditLogs(
      (items) => {
        state.auditLogs = items;
        if (state.tab === "activity" && !state.dialog) {
          renderShell(root);
        }
      },
    ),
    subscribeSiteContent((content) => {
      state.content = content;
      if (state.tab !== "content" && !state.dialog) {
        renderShell(root);
      }
    }),
  ];
  if (isOwner()) {
    unsubs.push(
      subscribeAdmins(
        (members) => {
          state.admins = members;
          if (state.tab === "team" && !state.dialog) {
            renderShell(root);
          }
        },
        (err) => showBanner("error", getReadableFirebaseError(err)),
      ),
    );
  }
}

onReady(() => {
  const root = qs<HTMLElement>("#admin-root");
  if (!root) return;

  if (!isFirebaseConfigured || !auth) {
    renderUnconfiguredState(root);
    return;
  }

  renderLoadingState(root);

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.replace("/");
      return;
    }
    const member = await verifyAdminAccess(user);
    if (!member) {
      const deniedEmail = user.email ?? "";
      const deniedUid = user.uid;
      await signOut(auth!);
      renderAccessDeniedState(root, deniedEmail, deniedUid);
      return;
    }

    state.user = user;
    state.currentMember = member;
    renderShell(root);
    attachSubscriptions(root);

    stopInactivity?.();
    stopInactivity = startInactivitySignOut(async () => {
      if (auth) await signOut(auth);
      window.location.replace("/");
    });
  });
});
