import "../styles/main.css";
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signOut,
  updatePassword,
  type User,
} from "firebase/auth";
import { initThemeToggle, renderThemeToggleButton } from "../components/theme-toggle";
import {
  AFFILIATE_INDUSTRIES,
  AFFILIATE_REFERRAL_STATUSES,
  AFFILIATE_REGIONS,
  calculateCommissionAmountUsd,
  DEFAULT_AFFILIATE_DEALS,
  detectDuplicateReferral,
  formatUsd,
  resolveAffiliateRates,
} from "../data/affiliates";
import { getJobSlug } from "../data/jobs";
import {
  addAffiliateReferralNote,
  clearAffiliateSessionMarker,
  createAffiliateReferral,
  fetchAffiliateDeals,
  listAffiliateAnnouncements,
  listAffiliateEligibleJobs,
  listAffiliateResources,
  listOwnAffiliateCommissions,
  listOwnAffiliateMessages,
  listOwnAffiliateReferrals,
  markAffiliateMessageRead,
  sendAffiliateMessage,
  setAffiliateSessionMarker,
  startAffiliateInactivitySignOut,
  updateOwnAffiliateProfile,
  uploadAffiliateReferralResume,
  verifyAffiliateSession,
} from "../lib/affiliate-service";
import { auth, getReadableFirebaseError } from "../lib/firebase";
import type {
  AffiliateAccount,
  AffiliateAnnouncement,
  AffiliateCommission,
  AffiliateDealsConfig,
  AffiliateMessage,
  AffiliateReferral,
  AffiliateResource,
  Job,
} from "../types";
import { escapeHtml, formatShortDate, onReady, qs } from "../utils/dom";
import { formatFileSize, validateDocumentFileBytes } from "../utils/validation";

type DashTab =
  | "overview"
  | "referrals"
  | "roles"
  | "earnings"
  | "deals"
  | "resources"
  | "messages"
  | "profile";

interface DashState {
  tab: DashTab;
  user: User | null;
  account: AffiliateAccount | null;
  loading: boolean;
  referrals: AffiliateReferral[];
  commissions: AffiliateCommission[];
  roles: Job[];
  deals: AffiliateDealsConfig;
  resources: AffiliateResource[];
  announcements: AffiliateAnnouncement[];
  messages: AffiliateMessage[];
  referralSearch: string;
  referralStatusFilter: string;
  referralSort: "newest" | "oldest" | "status";
  selectedReferralId: string | null;
  showNewReferralForm: boolean;
  newReferralType: "candidate" | "client";
  prefillJobId: string;
  prefillJobTitle: string;
  banner: { kind: "success" | "error"; text: string } | null;
  monthlyFilter: string;
}

const state: DashState = {
  tab: "overview",
  user: null,
  account: null,
  loading: true,
  referrals: [],
  commissions: [],
  roles: [],
  deals: DEFAULT_AFFILIATE_DEALS,
  resources: [],
  announcements: [],
  messages: [],
  referralSearch: "",
  referralStatusFilter: "all",
  referralSort: "newest",
  selectedReferralId: null,
  showNewReferralForm: false,
  newReferralType: "candidate",
  prefillJobId: "",
  prefillJobTitle: "",
  banner: null,
  monthlyFilter: "all",
};

let stopInactivity: (() => void) | null = null;

function fmtDate(ms: number): string {
  return formatShortDate(new Date(ms).toISOString());
}

function setBanner(kind: "success" | "error", text: string): void {
  state.banner = { kind, text };
  render();
}

function unreadMessageCount(): number {
  return state.messages.filter((m) => m.senderRole === "admin" && !m.readByAffiliate).length;
}

function statusPillClass(status: string): string {
  if (status === "Placed" || status === "Paid" || status === "Approved" || status === "Accepted") {
    return "is-success";
  }
  if (status === "Pending" || status === "Under review" || status === "Interviewing" || status === "Offer") {
    return "is-warning";
  }
  if (status === "Rejected" || status === "Not progressed") {
    return "is-danger";
  }
  return "";
}

async function loadAllData(): Promise<void> {
  if (!state.account) return;
  state.loading = true;
  render();
  const uid = state.account.uid;
  const [referrals, commissions, roles, deals, resources, announcements, messages] =
    await Promise.all([
      listOwnAffiliateReferrals(uid).catch(() => []),
      listOwnAffiliateCommissions(uid).catch(() => []),
      listAffiliateEligibleJobs().catch(() => []),
      fetchAffiliateDeals().catch(() => DEFAULT_AFFILIATE_DEALS),
      listAffiliateResources(true).catch(() => []),
      listAffiliateAnnouncements(true).catch(() => []),
      listOwnAffiliateMessages(uid).catch(() => []),
    ]);
  state.referrals = referrals;
  state.commissions = commissions;
  state.roles = roles;
  state.deals = deals;
  state.resources = resources;
  state.announcements = announcements;
  state.messages = messages;
  state.loading = false;
  render();
}

function buildMonthlyEarningsSeries(commissions: readonly AffiliateCommission[]): Array<{ label: string; total: number }> {
  const buckets = new Map<string, number>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    buckets.set(key, 0);
  }
  for (const c of commissions) {
    if (c.status === "Rejected") continue;
    const d = new Date(c.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + c.commissionAmountUsd);
    }
  }
  return Array.from(buckets.entries()).map(([k, total]) => {
    const [yr, mo] = k.split("-");
    const label = new Date(Number(yr), Number(mo) - 1, 1).toLocaleString("en-US", { month: "short" });
    return { label, total };
  });
}

function renderMonthlyChartSvg(series: Array<{ label: string; total: number }>): string {
  const max = Math.max(1000, ...series.map((s) => s.total));
  const w = 520;
  const h = 190;
  const padX = 36;
  const padTop = 18;
  const padBot = 30;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBot;
  const barW = Math.floor(innerW / series.length) - 16;

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="190" role="img" aria-label="Monthly earnings over the past six months" style="display:block;">
      ${series
        .map((pt, i) => {
          const barH = Math.max(4, Math.round((pt.total / max) * innerH));
          const x = padX + i * (innerW / series.length) + 8;
          const y = padTop + innerH - barH;
          return `
            <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="4" fill="var(--accent)" opacity="${pt.total > 0 ? "1" : "0.28"}"></rect>
            <text x="${x + barW / 2}" y="${h - 10}" text-anchor="middle" font-size="11" fill="var(--text-muted)">${escapeHtml(pt.label)}</text>
            <text x="${x + barW / 2}" y="${Math.max(12, y - 5)}" text-anchor="middle" font-size="10" fill="var(--text)">${pt.total > 0 ? escapeHtml(formatUsd(pt.total)) : "$0"}</text>
          `;
        })
        .join("")}
    </svg>
  `;
}

function renderSkeletons(): string {
  return `
    <div class="aff-kpi-grid">
      <div class="aff-kpi-card"><div class="aff-skeleton" style="width:55%;"></div><div class="aff-skeleton" style="height:2rem;width:70%;"></div></div>
      <div class="aff-kpi-card"><div class="aff-skeleton" style="width:55%;"></div><div class="aff-skeleton" style="height:2rem;width:70%;"></div></div>
      <div class="aff-kpi-card"><div class="aff-skeleton" style="width:55%;"></div><div class="aff-skeleton" style="height:2rem;width:70%;"></div></div>
      <div class="aff-kpi-card"><div class="aff-skeleton" style="width:55%;"></div><div class="aff-skeleton" style="height:2rem;width:70%;"></div></div>
    </div>
    <div class="aff-panel">
      <div class="aff-skeleton" style="width:40%;"></div>
      <div class="aff-skeleton"></div>
      <div class="aff-skeleton"></div>
      <div class="aff-skeleton" style="width:75%;"></div>
    </div>
  `;
}

function renderOverview(): string {
  const acc = state.account!;
  const totalReferrals = state.referrals.length;
  const activePipeline = state.referrals.filter(
    (r) => !["Placed", "Not progressed"].includes(r.status),
  ).length;
  const placedCount = state.referrals.filter((r) => r.status === "Placed").length;
  const paidTotal = state.commissions
    .filter((c) => c.status === "Paid")
    .reduce((sum, c) => sum + c.commissionAmountUsd, 0);
  const pendingTotal = state.commissions
    .filter((c) => c.status === "Pending" || c.status === "Approved")
    .reduce((sum, c) => sum + c.commissionAmountUsd, 0);

  const funnelCounts = AFFILIATE_REFERRAL_STATUSES.map((st) => ({
    status: st,
    count: state.referrals.filter((r) => r.status === st).length,
  }));
  const maxFunnel = Math.max(1, ...funnelCounts.map((f) => f.count));
  const topRoles = state.roles.slice(0, 4);
  const recentRefs = state.referrals.slice(0, 5);
  const series = buildMonthlyEarningsSeries(state.commissions);

  return `
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:1rem;flex-wrap:wrap;">
      <div>
        <p class="section-kicker" style="margin:0 0 0.25rem;">Affiliate Dashboard</p>
        <h1 style="font-family:var(--font-serif);font-size:clamp(1.6rem,3vw,2.2rem);margin:0;">Welcome back, ${escapeHtml(acc.name.split(" ")[0] || acc.name)}</h1>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-quick-new-referral>+ New referral</button>
    </div>

    <div class="aff-kpi-grid">
      <div class="aff-kpi-card">
        <span class="aff-kpi-label">Total referrals</span>
        <strong class="aff-kpi-value">${totalReferrals}</strong>
        <span class="meta-line">${activePipeline} active in pipeline</span>
      </div>
      <div class="aff-kpi-card">
        <span class="aff-kpi-label">Placements</span>
        <strong class="aff-kpi-value">${placedCount}</strong>
        <span class="meta-line">${acc.tier} tier</span>
      </div>
      <div class="aff-kpi-card">
        <span class="aff-kpi-label">Pending &amp; approved</span>
        <strong class="aff-kpi-value">${formatUsd(pendingTotal)}</strong>
        <span class="meta-line">Awaiting payout window</span>
      </div>
      <div class="aff-kpi-card">
        <span class="aff-kpi-label">Paid to date</span>
        <strong class="aff-kpi-value">${formatUsd(paidTotal)}</strong>
        <span class="meta-line">Processed externally</span>
      </div>
    </div>

    <div class="aff-two-col">
      <section class="aff-panel">
        <div class="aff-panel-head">
          <h2>Referral pipeline funnel</h2>
          <button type="button" class="btn btn-outline btn-xs" data-goto-dash-tab="referrals">View all</button>
        </div>
        <div style="display:grid;gap:0.55rem;">
          ${funnelCounts
            .map(
              (f) => `
                <div class="aff-funnel-row">
                  <span>${escapeHtml(f.status)}</span>
                  <div class="aff-funnel-bar">
                    <div class="aff-funnel-fill" style="width:${Math.round((f.count / maxFunnel) * 100)}%;"></div>
                  </div>
                  <strong style="text-align:right;">${f.count}</strong>
                </div>
              `,
            )
            .join("")}
        </div>
      </section>

      <section class="aff-panel">
        <div class="aff-panel-head">
          <h2>Monthly earnings (6 months)</h2>
          <button type="button" class="btn btn-outline btn-xs" data-goto-dash-tab="earnings">Ledger</button>
        </div>
        ${renderMonthlyChartSvg(series)}
      </section>
    </div>

    ${
      state.announcements.length > 0
        ? `
          <section class="aff-panel">
            <div class="aff-panel-head"><h2>Announcements</h2></div>
            <div style="display:grid;gap:0.65rem;">
              ${state.announcements
                .slice(0, 4)
                .map(
                  (a) => `
                    <article class="aff-announcement${a.priority === "urgent" ? " is-urgent" : ""}">
                      <div style="display:flex;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
                        <strong>${escapeHtml(a.title)}</strong>
                        <span class="meta-line">${fmtDate(a.createdAt)}</span>
                      </div>
                      <p style="margin:0;color:var(--text-muted);font-size:0.9rem;line-height:1.55;">${escapeHtml(a.body)}</p>
                    </article>
                  `,
                )
                .join("")}
            </div>
          </section>
        `
        : ""
    }

    <div class="aff-two-col">
      <section class="aff-panel">
        <div class="aff-panel-head">
          <h2>Roles to work on</h2>
          <button type="button" class="btn btn-outline btn-xs" data-goto-dash-tab="roles">All eligible roles</button>
        </div>
        ${
          topRoles.length === 0
            ? `<div class="aff-empty"><p style="margin:0;">No roles are currently flagged for affiliate referrals.</p></div>`
            : `<div style="display:grid;gap:0.7rem;">
                ${topRoles
                  .map(
                    (job) => `
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;padding:0.75rem;border:1px solid var(--border);border-radius:var(--radius-sm);">
                        <div>
                          <strong>${escapeHtml(job.title)}</strong>
                          <div class="meta-line">${escapeHtml(job.companyName || job.company)} · ${escapeHtml(job.location)}</div>
                        </div>
                        <div style="display:flex;align-items:center;gap:0.5rem;">
                          <span class="aff-tier-badge">${typeof job.affiliateCommissionRate === "number" ? `${job.affiliateCommissionRate}%` : "Eligible"}</span>
                          <button type="button" class="btn btn-primary btn-xs" data-refer-job-id="${escapeHtml(job.id)}" data-refer-job-title="${escapeHtml(job.title)}">Refer</button>
                        </div>
                      </div>
                    `,
                  )
                  .join("")}
              </div>`
        }
      </section>

      <section class="aff-panel">
        <div class="aff-panel-head">
          <h2>Recent activity</h2>
        </div>
        ${
          recentRefs.length === 0
            ? `<div class="aff-empty"><p style="margin:0;">Submit your first candidate or client referral to see activity here.</p></div>`
            : `<div class="aff-timeline">
                ${recentRefs
                  .map(
                    (r) => `
                      <div class="aff-timeline-item">
                        <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                          <strong>${escapeHtml(r.type === "candidate" ? r.candidateName || "Candidate referral" : r.clientCompany || "Client lead")}</strong>
                          <span class="aff-status-pill ${statusPillClass(r.status)}">${escapeHtml(r.status)}</span>
                        </div>
                        <span class="meta-line">${escapeHtml(r.referenceNumber)} · Claimed ${fmtDate(r.claimedAt)}</span>
                      </div>
                    `,
                  )
                  .join("")}
              </div>`
        }
      </section>
    </div>
  `;
}

function getFilteredReferrals(): AffiliateReferral[] {
  const q = state.referralSearch.trim().toLowerCase();
  const list = state.referrals.filter((r) => {
    if (state.referralStatusFilter !== "all" && r.status !== state.referralStatusFilter) {
      return false;
    }
    if (!q) return true;
    return [r.referenceNumber, r.candidateName, r.candidateEmail, r.clientCompany, r.jobTitle]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });
  if (state.referralSort === "oldest") return list.sort((a, b) => a.createdAt - b.createdAt);
  if (state.referralSort === "status") return list.sort((a, b) => a.status.localeCompare(b.status));
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

function renderReferrals(): string {
  const filtered = getFilteredReferrals();
  const selected = state.selectedReferralId
    ? state.referrals.find((r) => r.id === state.selectedReferralId) ?? null
    : null;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
      <div>
        <p class="section-kicker" style="margin:0 0 0.25rem;">Submissions</p>
        <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Referrals</h1>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="aff-toggle-new-ref">
        ${state.showNewReferralForm ? "Close form" : "+ New referral"}
      </button>
    </div>

    ${
      state.showNewReferralForm
        ? `
          <section class="aff-panel">
            <div class="aff-panel-head">
              <h2>New referral submission</h2>
              <div style="display:flex;gap:0.45rem;">
                <button type="button" class="btn btn-sm ${state.newReferralType === "candidate" ? "btn-primary" : "btn-outline"}" data-ref-type="candidate">Candidate referral</button>
                <button type="button" class="btn btn-sm ${state.newReferralType === "client" ? "btn-primary" : "btn-outline"}" data-ref-type="client">Client lead</button>
              </div>
            </div>

            <form id="aff-new-ref-form" novalidate style="display:grid;gap:1rem;">
              <div class="aff-form-grid">
                ${
                  state.newReferralType === "candidate"
                    ? `
                      <div class="form-field">
                        <label class="form-label" for="ref-cand-name">Candidate full name *</label>
                        <input class="form-input" id="ref-cand-name" name="candidateName" required />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-cand-email">Candidate email *</label>
                        <input class="form-input" id="ref-cand-email" name="candidateEmail" type="email" required />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-cand-phone">Candidate phone (optional)</label>
                        <input class="form-input" id="ref-cand-phone" name="candidatePhone" type="tel" />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-cand-location">Location</label>
                        <input class="form-input" id="ref-cand-location" name="candidateLocation" />
                      </div>
                      <div class="form-field is-full">
                        <label class="form-label" for="ref-cand-role">Target role (optional)</label>
                        <select class="form-select" id="ref-cand-role" name="jobId">
                          <option value="">General executive pipeline</option>
                          ${state.roles
                            .map(
                              (job) => `<option value="${escapeHtml(job.id)}"${state.prefillJobId === job.id ? " selected" : ""}>${escapeHtml(job.title)} — ${escapeHtml(job.companyName || job.company)}</option>`,
                            )
                            .join("")}
                        </select>
                      </div>
                      <div class="form-field is-full">
                        <label class="form-label" for="ref-cand-resume">Optional resume upload from device (PDF, DOC, DOCX, max 5 MB)</label>
                        <input class="form-input" id="ref-cand-resume" name="resumeFile" type="file" accept=".pdf,.doc,.docx" />
                        <span class="meta-line" id="ref-resume-status"></span>
                      </div>
                    `
                    : `
                      <div class="form-field">
                        <label class="form-label" for="ref-client-company">Client company *</label>
                        <input class="form-input" id="ref-client-company" name="clientCompany" required />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-client-contact">Hiring contact name *</label>
                        <input class="form-input" id="ref-client-contact" name="clientContactName" required />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-client-email">Contact email (optional)</label>
                        <input class="form-input" id="ref-client-email" name="clientContactEmail" type="email" />
                      </div>
                      <div class="form-field">
                        <label class="form-label" for="ref-client-phone">Contact phone (optional)</label>
                        <input class="form-input" id="ref-client-phone" name="clientContactPhone" type="tel" />
                      </div>
                      <div class="form-field is-full">
                        <label class="form-label" for="ref-client-fee">Estimated search fee (USD, optional)</label>
                        <input class="form-input" id="ref-client-fee" name="clientEstimatedFeeUsd" type="number" min="0" step="500" />
                      </div>
                    `
                }

                <div class="form-field is-full">
                  <label class="form-label" for="ref-summary">Introduction summary &amp; key context *</label>
                  <textarea class="form-textarea" id="ref-summary" name="summary" rows="3" required placeholder="Outline fit, compensation expectations, or mandate urgency."></textarea>
                </div>

                <div class="form-field is-full" id="ref-dup-warning" hidden>
                  <div class="form-status is-error" role="status"></div>
                </div>

                <div class="form-field is-full">
                  <label class="aff-check-label">
                    <input type="checkbox" id="ref-consent" name="consentConfirmed" required />
                    <span>
                      I confirm I have explicit consent from the ${state.newReferralType === "candidate" ? "candidate" : "hiring client"}
                      to share their details with Piers Fisher Agency for this referral. *
                    </span>
                  </label>
                </div>
              </div>

              <div id="ref-form-error" class="form-status is-error" role="alert" hidden></div>

              <div style="display:flex;justify-content:flex-end;gap:0.65rem;">
                <button type="button" class="btn btn-outline btn-sm" id="ref-cancel-btn">Cancel</button>
                <button type="submit" class="btn btn-primary btn-sm" id="ref-submit-btn">Submit referral</button>
              </div>
            </form>
          </section>
        `
        : ""
    }

    <section class="aff-panel">
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;">
        <input class="form-input" id="aff-ref-search" type="search" placeholder="Search name, email, company, ref..." value="${escapeHtml(state.referralSearch)}" style="flex:1;min-width:200px;" />
        <select class="form-select" id="aff-ref-status-filter" style="width:auto;min-width:160px;">
          <option value="all"${state.referralStatusFilter === "all" ? " selected" : ""}>All statuses</option>
          ${AFFILIATE_REFERRAL_STATUSES.map(
            (st) => `<option value="${escapeHtml(st)}"${state.referralStatusFilter === st ? " selected" : ""}>${escapeHtml(st)}</option>`,
          ).join("")}
        </select>
        <select class="form-select" id="aff-ref-sort" style="width:auto;min-width:140px;">
          <option value="newest"${state.referralSort === "newest" ? " selected" : ""}>Newest first</option>
          <option value="oldest"${state.referralSort === "oldest" ? " selected" : ""}>Oldest first</option>
          <option value="status"${state.referralSort === "status" ? " selected" : ""}>Status</option>
        </select>
      </div>

      ${
        filtered.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No referrals match your current view.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Type</th>
                    <th>Candidate / Client</th>
                    <th>Role / Context</th>
                    <th>Status</th>
                    <th>Claimed</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map(
                      (r) => `
                        <tr>
                          <td><code>${escapeHtml(r.referenceNumber)}</code></td>
                          <td style="text-transform:capitalize;">${escapeHtml(r.type)}</td>
                          <td>
                            <strong>${escapeHtml(r.type === "candidate" ? r.candidateName || "—" : r.clientCompany || "—")}</strong>
                            ${r.duplicateFlag ? `<div class="meta-line" style="color:var(--warning,#92400e);">Duplicate flagged</div>` : ""}
                          </td>
                          <td>${escapeHtml(r.jobTitle || r.summary.slice(0, 60))}</td>
                          <td><span class="aff-status-pill ${statusPillClass(r.status)}">${escapeHtml(r.status)}</span></td>
                          <td>${fmtDate(r.claimedAt)}</td>
                          <td><button type="button" class="btn btn-outline btn-xs" data-select-ref="${escapeHtml(r.id)}">Details</button></td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </section>

    ${
      selected
        ? `
          <section class="aff-panel">
            <div class="aff-panel-head">
              <div>
                <h2 style="margin:0;">${escapeHtml(selected.referenceNumber)} — ${escapeHtml(selected.type === "candidate" ? selected.candidateName || "Candidate" : selected.clientCompany || "Client")}</h2>
                <span class="meta-line">Claimed ${fmtDate(selected.claimedAt)} · Status: ${escapeHtml(selected.status)}</span>
              </div>
              <button type="button" class="btn btn-outline btn-xs" id="aff-close-ref-detail">Close</button>
            </div>

            ${selected.duplicateWarning ? `<div class="form-status is-error">${escapeHtml(selected.duplicateWarning)}</div>` : ""}
            <p style="margin:0;line-height:1.6;">${escapeHtml(selected.summary)}</p>

            <div class="aff-timeline">
              ${AFFILIATE_REFERRAL_STATUSES.filter((st) => st !== "Not progressed" || selected.status === "Not progressed")
                .map((st) => {
                  const active = st === selected.status;
                  return `<div class="aff-timeline-item" style="${active ? "font-weight:700;" : "color:var(--text-muted);"}">${escapeHtml(st)}${active ? " (current)" : ""}</div>`;
                })
                .join("")}
            </div>

            <div style="display:grid;gap:0.65rem;">
              <h3 style="margin:0;font-family:var(--font-serif);font-size:1.1rem;">Shared notes</h3>
              ${
                selected.affiliateNotes.length === 0
                  ? `<p class="meta-line" style="margin:0;">No notes yet.</p>`
                  : selected.affiliateNotes
                      .map(
                        (n) => `
                          <div style="padding:0.7rem 0.9rem;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-alt);">
                            <div class="meta-line"><strong>${escapeHtml(n.authorName)}</strong> (${escapeHtml(n.authorRole)}) · ${fmtDate(n.createdAt)}</div>
                            <p style="margin:0.25rem 0 0;font-size:0.9rem;">${escapeHtml(n.text)}</p>
                          </div>
                        `,
                      )
                      .join("")
              }
              ${
                selected.status !== "Submitted"
                  ? `
                    <form id="aff-ref-note-form" style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                      <input class="form-input" id="aff-ref-note-input" placeholder="Add a note for our search partners..." required style="flex:1;min-width:220px;" />
                      <button type="submit" class="btn btn-primary btn-sm">Add note</button>
                    </form>
                  `
                  : `<p class="meta-line" style="margin:0;">Additional notes unlock once review starts.</p>`
              }
            </div>
          </section>
        `
        : ""
    }
  `;
}

function renderRoles(): string {
  return `
    <div>
      <p class="section-kicker" style="margin:0 0 0.25rem;">Mandates</p>
      <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Eligible open roles</h1>
      <p class="meta-line" style="margin:0.35rem 0 0;">Active searches currently open to affiliate candidate referrals.</p>
    </div>

    ${
      state.roles.length === 0
        ? `<div class="aff-panel"><div class="aff-empty"><p style="margin:0;">No open roles are marked eligible for affiliate referrals right now.</p></div></div>`
        : `<div class="aff-benefits-grid">
            ${state.roles
              .map((job) => {
                const slug = getJobSlug(job);
                return `
                  <article class="aff-panel" style="gap:0.75rem;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                      <h2 style="font-family:var(--font-serif);font-size:1.25rem;margin:0;">${escapeHtml(job.title)}</h2>
                      <span class="aff-tier-badge">${typeof job.affiliateCommissionRate === "number" ? `${job.affiliateCommissionRate}%` : "Eligible"}</span>
                    </div>
                    <p class="meta-line" style="margin:0;">${escapeHtml(job.companyName || job.company)} · ${escapeHtml(job.location)} · ${escapeHtml(job.salaryLabel)}</p>
                    ${job.affiliateCommissionNote ? `<p style="margin:0;font-size:0.86rem;color:var(--text-muted);">${escapeHtml(job.affiliateCommissionNote)}</p>` : ""}
                    <div style="display:flex;gap:0.55rem;flex-wrap:wrap;margin-top:auto;">
                      <a href="/jobs/${encodeURIComponent(slug)}" target="_blank" rel="noopener" class="btn btn-outline btn-xs">View role</a>
                      <button type="button" class="btn btn-primary btn-xs" data-refer-job-id="${escapeHtml(job.id)}" data-refer-job-title="${escapeHtml(job.title)}">Refer a candidate to this role</button>
                    </div>
                  </article>
                `;
              })
              .join("")}
          </div>`
    }
  `;
}

function renderEarnings(): string {
  const months = Array.from(
    new Set(
      state.commissions.map((c) => {
        const d = new Date(c.createdAt);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      }),
    ),
  ).sort().reverse();

  const rows = state.commissions.filter((c) => {
    if (state.monthlyFilter === "all") return true;
    const d = new Date(c.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return key === state.monthlyFilter;
  });

  const sumBy = (st: AffiliateCommission["status"][]) =>
    rows.filter((c) => st.includes(c.status)).reduce((s, c) => s + c.commissionAmountUsd, 0);

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
      <div>
        <p class="section-kicker" style="margin:0 0 0.25rem;">Ledger</p>
        <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Earnings &amp; payouts</h1>
      </div>
      <div class="aff-no-print" style="display:flex;gap:0.65rem;flex-wrap:wrap;">
        <select class="form-select" id="aff-earnings-month" style="width:auto;min-width:150px;">
          <option value="all"${state.monthlyFilter === "all" ? " selected" : ""}>All months</option>
          ${months.map((m) => `<option value="${escapeHtml(m)}"${state.monthlyFilter === m ? " selected" : ""}>${escapeHtml(m)}</option>`).join("")}
        </select>
        <button type="button" class="btn btn-outline btn-sm" id="aff-print-statement-btn">Print / PDF statement</button>
      </div>
    </div>

    <div class="aff-kpi-grid">
      <div class="aff-kpi-card"><span class="aff-kpi-label">Pending</span><strong class="aff-kpi-value">${formatUsd(sumBy(["Pending"]))}</strong></div>
      <div class="aff-kpi-card"><span class="aff-kpi-label">Approved</span><strong class="aff-kpi-value">${formatUsd(sumBy(["Approved"]))}</strong></div>
      <div class="aff-kpi-card"><span class="aff-kpi-label">Paid</span><strong class="aff-kpi-value">${formatUsd(sumBy(["Paid"]))}</strong></div>
    </div>

    <section class="aff-panel">
      <div class="aff-panel-head">
        <h2>Commission ledger</h2>
        <span class="meta-line">Payouts are arranged outside this portal. No bank or card details are stored here.</span>
      </div>
      ${
        rows.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No commission entries recorded for this period yet.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Role / Client</th>
                    <th>Type</th>
                    <th>Fee Basis</th>
                    <th>Rate</th>
                    <th>Commission</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows
                    .map(
                      (c) => `
                        <tr>
                          <td><code>${escapeHtml(c.referralRef)}</code></td>
                          <td>${escapeHtml(c.roleOrClient)}</td>
                          <td style="text-transform:capitalize;">${escapeHtml(c.dealType.replace("_", " "))}</td>
                          <td>${formatUsd(c.feeBasisUsd)}</td>
                          <td>${c.commissionPct}%</td>
                          <td><strong>${formatUsd(c.commissionAmountUsd)}</strong></td>
                          <td><span class="aff-status-pill ${statusPillClass(c.status)}">${escapeHtml(c.status)}</span></td>
                          <td>${fmtDate(c.payoutDate ? new Date(c.payoutDate).getTime() : c.createdAt)}</td>
                          <td>${escapeHtml(c.notes || "—")}</td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </section>
  `;
}

function renderDeals(): string {
  const acc = state.account!;
  const rates = resolveAffiliateRates(state.deals, acc);
  const sampleFee = 35000;
  return `
    <div>
      <p class="section-kicker" style="margin:0 0 0.25rem;">Your Agreement</p>
      <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Deals &amp; terms</h1>
      <p class="meta-line" style="margin:0.35rem 0 0;">Personalized for your ${escapeHtml(acc.tier)} tier${state.deals.isExampleSeed ? " · Example template values until confirmed by admin" : ""}.</p>
    </div>

    <div class="aff-kpi-grid">
      <div class="aff-kpi-card"><span class="aff-kpi-label">Candidate referral</span><strong class="aff-kpi-value">${rates.candidateReferralPct}%</strong><span class="meta-line">Of cleared placement fee</span></div>
      <div class="aff-kpi-card"><span class="aff-kpi-label">Client referral</span><strong class="aff-kpi-value">${rates.clientReferralPct}%</strong><span class="meta-line">Of first placement fee</span></div>
      <div class="aff-kpi-card"><span class="aff-kpi-label">Co-recruiting (${escapeHtml(acc.tier)})</span><strong class="aff-kpi-value">${rates.coRecruitingPct}%</strong><span class="meta-line">Assigned shared search</span></div>
    </div>

    <section class="aff-panel">
      <h2 style="font-family:var(--font-serif);margin:0;">Worked example (${formatUsd(sampleFee)} placement fee)</h2>
      <div class="aff-table-wrap">
        <table class="aff-table">
          <thead><tr><th>Model</th><th>Client Fee</th><th>Your Rate</th><th>Estimated Commission</th></tr></thead>
          <tbody>
            <tr><td>Candidate referral</td><td>${formatUsd(sampleFee)}</td><td>${rates.candidateReferralPct}%</td><td><strong>${formatUsd(calculateCommissionAmountUsd(sampleFee, rates.candidateReferralPct))}</strong></td></tr>
            <tr><td>Client referral</td><td>${formatUsd(sampleFee)}</td><td>${rates.clientReferralPct}%</td><td><strong>${formatUsd(calculateCommissionAmountUsd(sampleFee, rates.clientReferralPct))}</strong></td></tr>
            <tr><td>Co-recruiting split</td><td>${formatUsd(sampleFee)}</td><td>${rates.coRecruitingPct}%</td><td><strong>${formatUsd(calculateCommissionAmountUsd(sampleFee, rates.coRecruitingPct))}</strong></td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="aff-panel">
      <h2 style="font-family:var(--font-serif);margin:0;">Payment conditions</h2>
      <p style="margin:0;line-height:1.65;color:var(--text-muted);">${escapeHtml(state.deals.paymentConditions)}</p>
      <p class="meta-line" style="margin:0;">${escapeHtml(state.deals.disclaimer)}</p>
    </section>
  `;
}

function renderResources(): string {
  return `
    <div>
      <p class="section-kicker" style="margin:0 0 0.25rem;">Library</p>
      <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Resources &amp; agreements</h1>
    </div>
    <section class="aff-panel">
      ${
        state.resources.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No resources have been published yet.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead><tr><th>Title</th><th>Category</th><th>File</th><th>Size</th><th></th></tr></thead>
                <tbody>
                  ${state.resources
                    .map(
                      (r) => `
                        <tr>
                          <td><strong>${escapeHtml(r.title)}</strong><div class="meta-line">${escapeHtml(r.description)}</div></td>
                          <td>${escapeHtml(r.category)}</td>
                          <td>${escapeHtml(r.fileName)}</td>
                          <td>${formatFileSize(r.sizeBytes)}</td>
                          <td><a href="${escapeHtml(r.fileUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-xs">Download</a></td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </section>
  `;
}

function renderMessages(): string {
  return `
    <div>
      <p class="section-kicker" style="margin:0 0 0.25rem;">Partner Desk</p>
      <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Messages</h1>
    </div>
    <section class="aff-panel">
      <div class="aff-msg-thread">
        ${
          state.messages.length === 0
            ? `<div class="aff-empty"><p style="margin:0;">Start a conversation with our search partner desk below.</p></div>`
            : state.messages
                .map(
                  (m) => `
                    <div class="aff-msg-bubble${m.senderRole === "affiliate" ? " is-self" : ""}">
                      <div class="meta-line"><strong>${escapeHtml(m.senderName)}</strong> · ${fmtDate(m.createdAt)}</div>
                      <p style="margin:0;line-height:1.55;">${escapeHtml(m.body)}</p>
                    </div>
                  `,
                )
                .join("")
        }
      </div>
      <form id="aff-msg-form" style="display:flex;gap:0.65rem;flex-wrap:wrap;border-top:1px solid var(--border);padding-top:1rem;">
        <input class="form-input" id="aff-msg-body" name="body" placeholder="Write a message to Piers Fisher Agency..." required style="flex:1;min-width:220px;" />
        <button type="submit" class="btn btn-primary btn-sm">Send</button>
      </form>
    </section>
  `;
}

function renderProfile(): string {
  const acc = state.account!;
  return `
    <div>
      <p class="section-kicker" style="margin:0 0 0.25rem;">Account</p>
      <h1 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">Profile &amp; security</h1>
    </div>

    <div class="aff-two-col">
      <section class="aff-panel">
        <div class="aff-panel-head">
          <h2>Partner profile</h2>
          <span class="aff-tier-badge">${escapeHtml(acc.tier)} · ${escapeHtml(acc.status)}</span>
        </div>
        <form id="aff-profile-form" style="display:grid;gap:0.9rem;">
          <div class="form-field">
            <label class="form-label" for="prof-name">Full name</label>
            <input class="form-input" id="prof-name" name="name" value="${escapeHtml(acc.name)}" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="prof-email">Email (read-only)</label>
            <input class="form-input" id="prof-email" value="${escapeHtml(acc.email)}" disabled />
          </div>
          <div class="form-field">
            <label class="form-label" for="prof-company">Company</label>
            <input class="form-input" id="prof-company" name="company" value="${escapeHtml(acc.company)}" required />
          </div>
          <div class="form-field">
            <span class="form-label">Regions</span>
            <div class="aff-check-grid">
              ${AFFILIATE_REGIONS.map(
                (reg) => `
                  <label class="aff-check-label">
                    <input type="checkbox" name="regions" value="${escapeHtml(reg)}"${acc.regions.includes(reg) ? " checked" : ""} />
                    <span>${escapeHtml(reg)}</span>
                  </label>
                `,
              ).join("")}
            </div>
          </div>
          <div class="form-field">
            <span class="form-label">Specialties</span>
            <div class="aff-check-grid">
              ${AFFILIATE_INDUSTRIES.filter((i) => i !== "Other").map(
                (sp) => `
                  <label class="aff-check-label">
                    <input type="checkbox" name="specialties" value="${escapeHtml(sp)}"${acc.specialties.includes(sp) ? " checked" : ""} />
                    <span>${escapeHtml(sp)}</span>
                  </label>
                `,
              ).join("")}
            </div>
          </div>
          <div style="display:grid;gap:0.4rem;">
            <span class="form-label">Notification preferences</span>
            <label class="aff-check-label"><input type="checkbox" name="prefRef"${acc.notificationPrefs.referralUpdates ? " checked" : ""} /><span>Referral status updates</span></label>
            <label class="aff-check-label"><input type="checkbox" name="prefComm"${acc.notificationPrefs.commissionUpdates ? " checked" : ""} /><span>Commission ledger updates</span></label>
            <label class="aff-check-label"><input type="checkbox" name="prefAnn"${acc.notificationPrefs.announcements ? " checked" : ""} /><span>Agency announcements</span></label>
            <label class="aff-check-label"><input type="checkbox" name="prefMsg"${acc.notificationPrefs.messages ? " checked" : ""} /><span>New messages</span></label>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Save profile</button>
        </form>
      </section>

      <section class="aff-panel" style="align-content:start;">
        <h2 style="font-family:var(--font-serif);margin:0;">Change password</h2>
        <form id="aff-pwd-form" style="display:grid;gap:0.9rem;">
          <div class="form-field">
            <label class="form-label" for="prof-cur-pwd">Current password</label>
            <input class="form-input" id="prof-cur-pwd" name="currentPassword" type="password" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="prof-new-pwd">New password (min. 10 characters)</label>
            <input class="form-input" id="prof-new-pwd" name="newPassword" type="password" minlength="10" required />
          </div>
          <div class="form-field">
            <label class="form-label" for="prof-confirm-pwd">Confirm new password</label>
            <input class="form-input" id="prof-confirm-pwd" name="confirmPassword" type="password" minlength="10" required />
          </div>
          <button type="submit" class="btn btn-outline btn-sm">Update password</button>
        </form>
        <p class="meta-line" style="margin:0;">
          Tier (${escapeHtml(acc.tier)}) and status (${escapeHtml(acc.status)}) are managed by Piers Fisher Agency partners.
          No bank account or card numbers are ever collected in this portal.
        </p>
      </section>
    </div>
  `;
}

function render(): void {
  const root = qs("#aff-dashboard-root");
  if (!root || !state.account) return;
  const unread = unreadMessageCount();

  const navItems: Array<{ key: DashTab; label: string; badge?: number }> = [
    { key: "overview", label: "Overview" },
    { key: "referrals", label: "Referrals" },
    { key: "roles", label: "Open roles" },
    { key: "earnings", label: "Earnings & payouts" },
    { key: "deals", label: "Deals & terms" },
    { key: "resources", label: "Resources" },
    { key: "messages", label: "Messages", badge: unread },
    { key: "profile", label: "Profile" },
  ];

  let viewHtml = "";
  if (state.loading) viewHtml = renderSkeletons();
  else if (state.tab === "overview") viewHtml = renderOverview();
  else if (state.tab === "referrals") viewHtml = renderReferrals();
  else if (state.tab === "roles") viewHtml = renderRoles();
  else if (state.tab === "earnings") viewHtml = renderEarnings();
  else if (state.tab === "deals") viewHtml = renderDeals();
  else if (state.tab === "resources") viewHtml = renderResources();
  else if (state.tab === "messages") viewHtml = renderMessages();
  else if (state.tab === "profile") viewHtml = renderProfile();

  root.innerHTML = `
    <div class="aff-dash">
      <aside class="aff-dash-sidebar" aria-label="Affiliate dashboard navigation">
        <a href="/" class="aff-dash-brand">
          <span class="brand-monogram" aria-hidden="true">PF</span>
          <div>
            <strong>Piers Fisher</strong>
            <span>Affiliate Portal</span>
          </div>
        </a>
        <nav class="aff-dash-nav">
          ${navItems
            .map(
              (item) => `
                <button type="button" class="aff-nav-btn${state.tab === item.key ? " is-active" : ""}" data-dash-tab="${item.key}">
                  <span>${item.label}</span>
                  ${item.badge && item.badge > 0 ? `<span class="aff-nav-badge">${item.badge}</span>` : ""}
                </button>
              `,
            )
            .join("")}
        </nav>
        <div style="border-top:1px solid var(--border);padding-top:0.85rem;display:grid;gap:0.5rem;">
          <a href="/" class="btn btn-outline btn-xs">Public site</a>
          <button type="button" class="btn btn-danger btn-xs" id="aff-dash-signout-side">Sign out</button>
        </div>
      </aside>

      <div class="aff-dash-main">
        <header class="aff-dash-topbar">
          <div class="aff-dash-user">
            <strong>${escapeHtml(state.account.name)}</strong>
            <span class="aff-tier-badge">${escapeHtml(state.account.tier)}</span>
          </div>
          <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-xs" data-goto-dash-tab="messages">
              Messages${unread > 0 ? ` (${unread})` : ""}
            </button>
            ${renderThemeToggleButton()}
            <button type="button" class="btn btn-outline btn-xs" id="aff-dash-signout-top">Sign out</button>
          </div>
        </header>

        <div class="aff-dash-body">
          ${
            state.banner
              ? `<div class="form-status ${state.banner.kind === "error" ? "is-error" : "is-success"}" role="status" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
                  <span>${escapeHtml(state.banner.text)}</span>
                  <button type="button" class="btn btn-outline btn-xs" id="aff-dismiss-banner">&times;</button>
                </div>`
              : ""
          }
          ${viewHtml}
        </div>
      </div>
    </div>

    <nav class="aff-mobile-tabs" aria-label="Mobile dashboard navigation">
      ${[
        { key: "overview" as DashTab, label: "Home" },
        { key: "referrals" as DashTab, label: "Referrals" },
        { key: "roles" as DashTab, label: "Roles" },
        { key: "earnings" as DashTab, label: "Earnings" },
        { key: "messages" as DashTab, label: unread > 0 ? `Chat (${unread})` : "Chat" },
      ]
        .map(
          (t) => `<button type="button" class="${state.tab === t.key ? "is-active" : ""}" data-dash-tab="${t.key}">${t.label}</button>`,
        )
        .join("")}
    </nav>
  `;

  initThemeToggle();
  bindDashEvents();
}

function bindDashEvents(): void {
  const doSignOut = async () => {
    stopInactivity?.();
    clearAffiliateSessionMarker();
    if (auth) await signOut(auth);
    window.location.assign("/affiliates/login");
  };

  qs("#aff-dash-signout-side")?.addEventListener("click", () => void doSignOut());
  qs("#aff-dash-signout-top")?.addEventListener("click", () => void doSignOut());
  qs("#aff-dismiss-banner")?.addEventListener("click", () => {
    state.banner = null;
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-dash-tab], [data-goto-dash-tab]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const next = (btn.dataset.dashTab || btn.dataset.gotoDashTab || "overview") as DashTab;
      state.tab = next;
      state.banner = null;
      if (next === "messages") {
        const unreadAdmin = state.messages.filter((m) => m.senderRole === "admin" && !m.readByAffiliate);
        await Promise.all(unreadAdmin.map((m) => markAffiliateMessageRead(m.id, "affiliate")));
        state.messages = state.messages.map((m) => ({ ...m, readByAffiliate: true }));
      }
      render();
    });
  });

  qs("[data-quick-new-referral]")?.addEventListener("click", () => {
    state.tab = "referrals";
    state.showNewReferralForm = true;
    state.prefillJobId = "";
    state.prefillJobTitle = "";
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-refer-job-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = "referrals";
      state.showNewReferralForm = true;
      state.newReferralType = "candidate";
      state.prefillJobId = btn.dataset.referJobId ?? "";
      state.prefillJobTitle = btn.dataset.referJobTitle ?? "";
      render();
    });
  });

  qs("#aff-toggle-new-ref")?.addEventListener("click", () => {
    state.showNewReferralForm = !state.showNewReferralForm;
    render();
  });
  qs("#ref-cancel-btn")?.addEventListener("click", () => {
    state.showNewReferralForm = false;
    render();
  });
  document.querySelectorAll<HTMLButtonElement>("[data-ref-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.newReferralType = btn.dataset.refType === "client" ? "client" : "candidate";
      render();
    });
  });

  qs<HTMLInputElement>("#aff-ref-search")?.addEventListener("input", (e) => {
    state.referralSearch = (e.currentTarget as HTMLInputElement).value;
    render();
  });
  qs<HTMLSelectElement>("#aff-ref-status-filter")?.addEventListener("change", (e) => {
    state.referralStatusFilter = (e.currentTarget as HTMLSelectElement).value;
    render();
  });
  qs<HTMLSelectElement>("#aff-ref-sort")?.addEventListener("change", (e) => {
    state.referralSort = (e.currentTarget as HTMLSelectElement).value as DashState["referralSort"];
    render();
  });

  document.querySelectorAll<HTMLButtonElement>("[data-select-ref]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedReferralId = btn.dataset.selectRef ?? null;
      render();
    });
  });
  qs("#aff-close-ref-detail")?.addEventListener("click", () => {
    state.selectedReferralId = null;
    render();
  });

  // Duplicate check preview
  const checkDupLive = () => {
    const host = qs<HTMLElement>("#ref-dup-warning");
    const box = host?.querySelector<HTMLElement>(".form-status");
    if (!host || !box) return;
    const dup = detectDuplicateReferral(state.referrals, {
      type: state.newReferralType,
      candidateEmail: qs<HTMLInputElement>("#ref-cand-email")?.value ?? "",
      clientCompany: qs<HTMLInputElement>("#ref-client-company")?.value ?? "",
    });
    host.hidden = !dup.duplicate;
    box.textContent = dup.warning;
  };
  qs("#ref-cand-email")?.addEventListener("blur", checkDupLive);
  qs("#ref-client-company")?.addEventListener("blur", checkDupLive);

  qs<HTMLInputElement>("#ref-cand-resume")?.addEventListener("change", async (e) => {
    const input = e.currentTarget as HTMLInputElement;
    const status = qs<HTMLElement>("#ref-resume-status");
    const file = input.files?.[0];
    if (!status) return;
    if (!file) {
      status.textContent = "";
      return;
    }
    const check = await validateDocumentFileBytes(file, 5 * 1024 * 1024);
    if (!check.valid) {
      status.textContent = check.error;
      input.value = "";
      return;
    }
    status.textContent = `Ready: ${file.name} (${formatFileSize(file.size)})`;
  });

  qs<HTMLFormElement>("#aff-new-ref-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.account) return;
    const errBox = qs<HTMLElement>("#ref-form-error");
    const submitBtn = qs<HTMLButtonElement>("#ref-submit-btn");
    const showErr = (m: string) => {
      if (errBox) {
        errBox.hidden = false;
        errBox.textContent = m;
      }
    };
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const consent = Boolean(qs<HTMLInputElement>("#ref-consent")?.checked);
    const summary = String(fd.get("summary") ?? "").trim();
    if (!consent) return showErr("You must confirm consent before submitting a referral.");
    if (summary.length < 3) return showErr("Please enter a short introduction summary.");

    const candidateName = String(fd.get("candidateName") ?? "").trim();
    const candidateEmail = String(fd.get("candidateEmail") ?? "").trim();
    const clientCompany = String(fd.get("clientCompany") ?? "").trim();
    const clientContactName = String(fd.get("clientContactName") ?? "").trim();

    if (state.newReferralType === "candidate") {
      if (!candidateName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) {
        return showErr("Enter the candidate's full name and valid email address.");
      }
    } else if (!clientCompany || !clientContactName) {
      return showErr("Enter the client company and hiring contact name.");
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting...";
    }

    try {
      const resumeFile = qs<HTMLInputElement>("#ref-cand-resume")?.files?.[0] ?? null;
      const uploadedResume =
        state.newReferralType === "candidate" && resumeFile
          ? await uploadAffiliateReferralResume(state.account.uid, resumeFile)
          : null;
      const selectedJobId = String(fd.get("jobId") ?? "");
      const matchedJob = state.roles.find((j) => j.id === selectedJobId);
      const feeRaw = Number(fd.get("clientEstimatedFeeUsd") ?? 0);

      const res = await createAffiliateReferral({
        affiliate: state.account,
        existingReferrals: state.referrals,
        type: state.newReferralType,
        candidateName,
        candidateEmail,
        candidatePhone: String(fd.get("candidatePhone") ?? ""),
        candidateLocation: String(fd.get("candidateLocation") ?? ""),
        jobId: matchedJob?.id ?? "",
        jobTitle: matchedJob?.title ?? state.prefillJobTitle,
        resume: uploadedResume,
        clientCompany,
        clientContactName,
        clientContactEmail: String(fd.get("clientContactEmail") ?? ""),
        clientContactPhone: String(fd.get("clientContactPhone") ?? ""),
        clientEstimatedFeeUsd: Number.isFinite(feeRaw) && feeRaw > 0 ? feeRaw : undefined,
        summary,
        consentConfirmed: true,
      });

      state.showNewReferralForm = false;
      state.prefillJobId = "";
      state.prefillJobTitle = "";
      state.referrals = await listOwnAffiliateReferrals(state.account.uid);
      setBanner(
        "success",
        res.duplicateWarning
          ? `Referral ${res.referenceNumber} submitted. Note: ${res.duplicateWarning}`
          : `Referral ${res.referenceNumber} submitted and timestamped.`,
      );
    } catch (err) {
      showErr(getReadableFirebaseError(err));
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit referral";
      }
    }
  });

  qs<HTMLFormElement>("#aff-ref-note-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.account || !state.selectedReferralId) return;
    const ref = state.referrals.find((r) => r.id === state.selectedReferralId);
    const input = qs<HTMLInputElement>("#aff-ref-note-input");
    const text = input?.value.trim() ?? "";
    if (!ref || !text) return;
    try {
      await addAffiliateReferralNote(ref, {
        authorRole: "affiliate",
        authorName: state.account.name,
        text,
      });
      state.referrals = await listOwnAffiliateReferrals(state.account.uid);
      setBanner("success", "Note added.");
    } catch (err) {
      setBanner("error", getReadableFirebaseError(err));
    }
  });

  qs<HTMLSelectElement>("#aff-earnings-month")?.addEventListener("change", (e) => {
    state.monthlyFilter = (e.currentTarget as HTMLSelectElement).value;
    render();
  });
  qs("#aff-print-statement-btn")?.addEventListener("click", () => window.print());

  qs<HTMLFormElement>("#aff-msg-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.account) return;
    const input = qs<HTMLInputElement>("#aff-msg-body");
    const body = input?.value.trim() ?? "";
    if (!body) return;
    try {
      await sendAffiliateMessage({
        affiliateUid: state.account.uid,
        affiliateName: state.account.name,
        senderRole: "affiliate",
        senderName: state.account.name,
        body,
      });
      state.messages = await listOwnAffiliateMessages(state.account.uid);
      render();
    } catch (err) {
      setBanner("error", getReadableFirebaseError(err));
    }
  });

  qs<HTMLFormElement>("#aff-profile-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.account) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    try {
      const updates = {
        name: String(fd.get("name") ?? "").trim(),
        company: String(fd.get("company") ?? "").trim(),
        regions: fd.getAll("regions").map(String),
        specialties: fd.getAll("specialties").map(String),
        notificationPrefs: {
          referralUpdates: Boolean(fd.get("prefRef")),
          commissionUpdates: Boolean(fd.get("prefComm")),
          announcements: Boolean(fd.get("prefAnn")),
          messages: Boolean(fd.get("prefMsg")),
        },
      };
      await updateOwnAffiliateProfile(state.account.uid, updates);
      state.account = { ...state.account, ...updates };
      setBanner("success", "Profile updated.");
    } catch (err) {
      setBanner("error", getReadableFirebaseError(err));
    }
  });

  qs<HTMLFormElement>("#aff-pwd-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!auth?.currentUser || !state.account) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const cur = String(fd.get("currentPassword") ?? "");
    const next = String(fd.get("newPassword") ?? "");
    const confirm = String(fd.get("confirmPassword") ?? "");
    if (next.length < 10) return setBanner("error", "New password must be at least 10 characters.");
    if (next !== confirm) return setBanner("error", "New passwords do not match.");
    try {
      const cred = EmailAuthProvider.credential(state.account.email, cur);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, next);
      setBanner("success", "Password updated.");
    } catch (err) {
      setBanner("error", getReadableFirebaseError(err));
    }
  });
}

onReady(() => {
  const root = qs("#aff-dashboard-root");
  if (!auth) {
    if (root) root.innerHTML = `<div class="container" style="padding:4rem 1rem;"><p>Service unavailable.</p></div>`;
    return;
  }
  if (root) {
    root.innerHTML = `<div class="aff-dash-body">${renderSkeletons()}</div>`;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      clearAffiliateSessionMarker();
      window.location.replace("/affiliates/login");
      return;
    }

    // Strict affiliate-only guard: never inspect /admins or redirect to any other portal.
    const check = await verifyAffiliateSession(user.uid);
    if (!check.ok || !check.account) {
      clearAffiliateSessionMarker();
      await signOut(auth!);
      const reason = check.reason === "inactive" ? "inactive" : "not-affiliate";
      window.location.replace(`/affiliates/login?reason=${reason}`);
      return;
    }

    if (check.account.mustChangePassword) {
      window.location.replace("/affiliates/login");
      return;
    }

    state.user = user;
    state.account = check.account;
    setAffiliateSessionMarker(check.account.uid);
    stopInactivity?.();
    stopInactivity = startAffiliateInactivitySignOut(() => {
      if (auth) void signOut(auth).then(() => window.location.assign("/affiliates/login"));
    });
    await loadAllData();
  });
});
