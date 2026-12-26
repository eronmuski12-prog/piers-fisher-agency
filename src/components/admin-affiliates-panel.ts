import { sendPasswordResetEmail } from "firebase/auth";
import {
  AFFILIATE_REFERRAL_STATUSES,
  AFFILIATE_TIERS,
  calculateCommissionAmountUsd,
  DEFAULT_AFFILIATE_DEALS,
  formatUsd,
  generateTemporaryPassword,
  resolveAffiliateRates,
} from "../data/affiliates";
import {
  addAffiliateReferralNote,
  adminUpdateAffiliateAccount,
  adminUpdateAffiliateCommission,
  adminUpdateAffiliateReferral,
  callAdminCreateAffiliate,
  callAdminRemoveAffiliate,
  callAdminSetAffiliateStatus,
  callAdminSetAffiliateTier,
  createAffiliateAnnouncement,
  createAffiliateCommission,
  deleteAffiliateResource,
  fetchAffiliateDeals,
  listAffiliateAccounts,
  listAffiliateAnnouncements,
  listAffiliateApplications,
  listAffiliateResources,
  listAllAffiliateCommissions,
  listAllAffiliateMessages,
  listAllAffiliateReferrals,
  markAffiliateMessageRead,
  saveAffiliateDeals,
  sendAffiliateMessage,
  toggleAffiliateAnnouncement,
  updateAffiliateApplication,
  uploadAffiliateResource,
} from "../lib/affiliate-service";
import { auth, getReadableFirebaseError } from "../lib/firebase";
import { logAuditEvent } from "../lib/firestore-service";
import type {
  AffiliateAccount,
  AffiliateAnnouncement,
  AffiliateApplication,
  AffiliateCommission,
  AffiliateCommissionStatus,
  AffiliateDealsConfig,
  AffiliateMessage,
  AffiliateReferral,
  AffiliateReferralStatus,
  AffiliateResource,
  AffiliateStatus,
  AffiliateTier,
  AuditEntityType,
} from "../types";
import { escapeHtml, formatShortDate } from "../utils/dom";
import { buildCsvContent, downloadCsvFile } from "../utils/security";
import { formatFileSize } from "../utils/validation";
import type { User } from "firebase/auth";

type SubTab =
  | "applications"
  | "affiliates"
  | "referrals"
  | "commissions"
  | "deals"
  | "resources"
  | "announcements"
  | "messages";

interface PanelContext {
  user: User;
  actorName: string;
  isOwner: boolean;
  onNotify: (kind: "success" | "error", text: string) => void;
}

const pState: {
  loaded: boolean;
  loading: boolean;
  subTab: SubTab;
  applications: AffiliateApplication[];
  affiliates: AffiliateAccount[];
  referrals: AffiliateReferral[];
  commissions: AffiliateCommission[];
  deals: AffiliateDealsConfig;
  resources: AffiliateResource[];
  announcements: AffiliateAnnouncement[];
  messages: AffiliateMessage[];
  lastTempCredentials: { email: string; password: string } | null;
  selectedMessageAffiliateUid: string | null;
} = {
  loaded: false,
  loading: false,
  subTab: "applications",
  applications: [],
  affiliates: [],
  referrals: [],
  commissions: [],
  deals: DEFAULT_AFFILIATE_DEALS,
  resources: [],
  announcements: [],
  messages: [],
  lastTempCredentials: null,
  selectedMessageAffiliateUid: null,
};

function fmtDate(ms: number): string {
  return formatShortDate(new Date(ms).toISOString());
}

function audit(
  ctx: PanelContext,
  action: string,
  entityType: AuditEntityType,
  entityId: string,
  entityLabel: string,
  details?: string,
): void {
  void logAuditEvent({
    actor: ctx.user,
    actorName: ctx.actorName,
    action,
    entityType,
    entityId,
    entityLabel,
    details,
  });
}

export function getAffiliateUnreadCounts(): {
  newApplications: number;
  unreadMessages: number;
  total: number;
} {
  const newApplications = pState.applications.filter((a) => !a.read || a.status === "new").length;
  const unreadMessages = pState.messages.filter((m) => m.senderRole === "affiliate" && !m.readByAdmin).length;
  return { newApplications, unreadMessages, total: newApplications + unreadMessages };
}

export async function loadAffiliateAdminData(force = false): Promise<void> {
  if (pState.loading || (pState.loaded && !force)) return;
  pState.loading = true;
  const [applications, affiliates, referrals, commissions, deals, resources, announcements, messages] =
    await Promise.all([
      listAffiliateApplications().catch(() => []),
      listAffiliateAccounts().catch(() => []),
      listAllAffiliateReferrals().catch(() => []),
      listAllAffiliateCommissions().catch(() => []),
      fetchAffiliateDeals().catch(() => DEFAULT_AFFILIATE_DEALS),
      listAffiliateResources(false).catch(() => []),
      listAffiliateAnnouncements(false).catch(() => []),
      listAllAffiliateMessages().catch(() => []),
    ]);
  pState.applications = applications;
  pState.affiliates = affiliates;
  pState.referrals = referrals;
  pState.commissions = commissions;
  pState.deals = deals;
  pState.resources = resources;
  pState.announcements = announcements;
  pState.messages = messages;
  pState.loaded = true;
  pState.loading = false;
}

export function renderAdminAffiliatesSection(): string {
  const newApps = pState.applications.filter((a) => !a.read || a.status === "new").length;
  const unreadMsgs = pState.messages.filter((m) => m.senderRole === "affiliate" && !m.readByAdmin).length;

  const subTabs: Array<{ key: SubTab; label: string; badge?: number }> = [
    { key: "applications", label: "Applications", badge: newApps },
    { key: "affiliates", label: `Affiliates (${pState.affiliates.length})` },
    { key: "referrals", label: `Referrals (${pState.referrals.length})` },
    { key: "commissions", label: `Commissions (${pState.commissions.length})` },
    { key: "deals", label: "Deals & terms" },
    { key: "resources", label: "Resources" },
    { key: "announcements", label: "Announcements" },
    { key: "messages", label: "Messages", badge: unreadMsgs },
  ];

  return `
    <div id="admin-affiliates-root" style="display:grid;gap:1.25rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
        <div>
          <h1 style="font-family:var(--font-serif);margin:0;">Affiliate Recruiter Portal</h1>
          <p class="meta-line" style="margin:0.25rem 0 0;">Manage applications, approved partners, referrals, commissions, deals, resources, and messages.</p>
        </div>
        <button type="button" class="btn btn-outline btn-xs" id="aff-admin-refresh">Refresh</button>
      </div>

      ${
        pState.lastTempCredentials
          ? `<div class="aff-temp-pwd-box" role="status">
              <strong>One-time temporary password created</strong>
              <span class="meta-line">Share securely with <strong>${escapeHtml(pState.lastTempCredentials.email)}</strong>. It will not be shown again. They must change it on first login.</span>
              <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                <code class="aff-temp-pwd-code" id="aff-temp-pwd-val">${escapeHtml(pState.lastTempCredentials.password)}</code>
                <button type="button" class="btn btn-outline btn-xs" id="aff-copy-temp-pwd">Copy</button>
                <button type="button" class="btn btn-outline btn-xs" id="aff-dismiss-temp-pwd">Dismiss</button>
              </div>
            </div>`
          : ""
      }

      <div class="aff-subnav">
        ${subTabs
          .map(
            (t) => `
              <button type="button" class="btn btn-sm ${pState.subTab === t.key ? "btn-primary" : "btn-outline"}" data-aff-subtab="${t.key}">
                ${escapeHtml(t.label)}${t.badge && t.badge > 0 ? ` (${t.badge})` : ""}
              </button>
            `,
          )
          .join("")}
      </div>

      <div id="admin-aff-subtab-body">
        ${pState.loading ? `<div class="aff-panel"><div class="aff-skeleton"></div><div class="aff-skeleton"></div></div>` : renderSubTabBody()}
      </div>
    </div>
  `;
}

function renderSubTabBody(): string {
  switch (pState.subTab) {
    case "applications":
      return renderApplicationsSubTab();
    case "affiliates":
      return renderAffiliatesSubTab();
    case "referrals":
      return renderReferralsSubTab();
    case "commissions":
      return renderCommissionsSubTab();
    case "deals":
      return renderDealsSubTab();
    case "resources":
      return renderResourcesSubTab();
    case "announcements":
      return renderAnnouncementsSubTab();
    case "messages":
      return renderMessagesSubTab();
  }
}

function renderApplicationsSubTab(): string {
  if (pState.applications.length === 0) {
    return `<div class="aff-panel"><div class="aff-empty"><p style="margin:0;">No affiliate applications yet.</p></div></div>`;
  }
  return `
    <div class="aff-panel">
      <div class="aff-table-wrap">
        <table class="aff-table">
          <thead>
            <tr>
              <th>Ref</th>
              <th>Applicant</th>
              <th>Company / Region</th>
              <th>Focus &amp; Network</th>
              <th>Contact</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${pState.applications
              .map(
                (a) => `
                  <tr>
                    <td><code>${escapeHtml(a.referenceNumber)}</code><div class="meta-line">${fmtDate(a.createdAt)}</div></td>
                    <td><strong>${escapeHtml(a.fullName)}</strong>${!a.read ? ` <span class="aff-nav-badge">New</span>` : ""}${a.profileDocUrl ? `<div class="meta-line"><a href="${escapeHtml(a.profileDocUrl)}" target="_blank" rel="noopener noreferrer">View CV/Profile</a></div>` : ""}</td>
                    <td>${escapeHtml(a.company)}<div class="meta-line">${escapeHtml(a.region)}, ${escapeHtml(a.country)}</div></td>
                    <td>${escapeHtml(a.industries.join(", "))}<div class="meta-line">Network: ${escapeHtml(a.candidateNetworkSize)} · Clients: ${escapeHtml(a.clientRelationshipsSize)}</div></td>
                    <td>${escapeHtml(a.contactEmail)}${a.contactPhone ? `<div class="meta-line">${escapeHtml(a.contactPhone)}</div>` : ""}${a.websiteUrl ? `<div class="meta-line"><a href="${escapeHtml(a.websiteUrl)}" target="_blank" rel="noopener noreferrer">Profile link</a></div>` : ""}</td>
                    <td><span class="aff-status-pill">${escapeHtml(a.status)}</span></td>
                    <td>
                      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        ${
                          a.status !== "approved"
                            ? `<button type="button" class="btn btn-primary btn-xs" data-app-approve="${escapeHtml(a.id)}">Approve &amp; create</button>`
                            : `<span class="meta-line">Approved</span>`
                        }
                        ${
                          a.status !== "declined" && a.status !== "approved"
                            ? `<button type="button" class="btn btn-outline btn-xs" data-app-decline="${escapeHtml(a.id)}">Decline</button>`
                            : ""
                        }
                        <button type="button" class="btn btn-outline btn-xs" data-app-note="${escapeHtml(a.id)}">Notes</button>
                      </div>
                      ${a.adminNotes ? `<div class="meta-line" style="margin-top:0.35rem;">${escapeHtml(a.adminNotes)}</div>` : ""}
                    </td>
                  </tr>
                `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAffiliatesSubTab(): string {
  return `
    <div class="aff-panel">
      ${
        pState.affiliates.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No approved affiliate accounts yet. Approve an application to create one.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead>
                  <tr><th>Partner</th><th>Company</th><th>Tier</th><th>Status</th><th>Last Login</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  ${pState.affiliates
                    .map(
                      (a) => `
                        <tr>
                          <td><strong>${escapeHtml(a.name)}</strong><div class="meta-line">${escapeHtml(a.email)}</div></td>
                          <td>${escapeHtml(a.company)}</td>
                          <td>
                            <select class="form-select" data-aff-tier="${escapeHtml(a.uid)}" style="min-width:130px;padding:0.25rem 0.5rem;">
                              ${AFFILIATE_TIERS.map((t) => `<option value="${t}"${a.tier === t ? " selected" : ""}>${t}</option>`).join("")}
                            </select>
                          </td>
                          <td><span class="aff-status-pill">${escapeHtml(a.status)}</span></td>
                          <td>${a.lastLoginAt ? fmtDate(a.lastLoginAt) : "Never"}</td>
                          <td>
                            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                              ${
                                a.status === "active"
                                  ? `<button type="button" class="btn btn-outline btn-xs" data-aff-status="suspended" data-aff-uid="${escapeHtml(a.uid)}">Suspend</button>`
                                  : `<button type="button" class="btn btn-primary btn-xs" data-aff-status="active" data-aff-uid="${escapeHtml(a.uid)}">Reactivate</button>`
                              }
                              <button type="button" class="btn btn-outline btn-xs" data-aff-reset="${escapeHtml(a.email)}">Send reset</button>
                              <button type="button" class="btn btn-danger btn-xs" data-aff-delete="${escapeHtml(a.uid)}">Remove</button>
                            </div>
                          </td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

function renderReferralsSubTab(): string {
  if (pState.referrals.length === 0) {
    return `<div class="aff-panel"><div class="aff-empty"><p style="margin:0;">No affiliate referrals submitted yet.</p></div></div>`;
  }
  return `
    <div class="aff-panel">
      <div class="aff-table-wrap">
        <table class="aff-table">
          <thead>
            <tr><th>Ref</th><th>Partner</th><th>Type &amp; Lead</th><th>Status</th><th>Claimed</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${pState.referrals
              .map(
                (r) => `
                  <tr>
                    <td><code>${escapeHtml(r.referenceNumber)}</code></td>
                    <td>${escapeHtml(r.affiliateName)}</td>
                    <td>
                      <strong style="text-transform:capitalize;">${escapeHtml(r.type)}:</strong>
                      ${escapeHtml(r.type === "candidate" ? r.candidateName || "" : r.clientCompany || "")}
                      <div class="meta-line">${escapeHtml(r.jobTitle || r.summary.slice(0, 70))}</div>
                      ${r.resumeUrl ? `<div class="meta-line"><a href="${escapeHtml(r.resumeUrl)}" target="_blank" rel="noopener noreferrer">Resume</a></div>` : ""}
                      ${r.duplicateFlag ? `<div class="meta-line" style="color:var(--warning,#92400e);">Duplicate flagged</div>` : ""}
                    </td>
                    <td>
                      <select class="form-select" data-ref-status-select="${escapeHtml(r.id)}" style="min-width:140px;padding:0.25rem 0.5rem;">
                        ${AFFILIATE_REFERRAL_STATUSES.map((st) => `<option value="${st}"${r.status === st ? " selected" : ""}>${st}</option>`).join("")}
                      </select>
                    </td>
                    <td>${fmtDate(r.claimedAt)}</td>
                    <td>
                      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                        <button type="button" class="btn btn-outline btn-xs" data-ref-public-note="${escapeHtml(r.id)}">Add note</button>
                        ${
                          r.status === "Placed" && !r.commissionId
                            ? `<button type="button" class="btn btn-primary btn-xs" data-ref-create-comm="${escapeHtml(r.id)}">Create commission</button>`
                            : ""
                        }
                      </div>
                    </td>
                  </tr>
                `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCommissionsSubTab(): string {
  return `
    <div class="aff-panel">
      <div class="aff-panel-head">
        <h2 style="font-family:var(--font-serif);margin:0;">Commission Ledger</h2>
        <button type="button" class="btn btn-outline btn-xs" id="aff-export-comm-csv">Export CSV</button>
      </div>
      ${
        pState.commissions.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No commission entries yet. Mark a referral Placed to generate one.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead>
                  <tr><th>Ref</th><th>Affiliate</th><th>Role / Client</th><th>Fee Basis</th><th>Rate</th><th>Amount</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  ${pState.commissions
                    .map(
                      (c) => `
                        <tr>
                          <td><code>${escapeHtml(c.referralRef)}</code></td>
                          <td>${escapeHtml(c.affiliateName)}</td>
                          <td>${escapeHtml(c.roleOrClient)}</td>
                          <td>${formatUsd(c.feeBasisUsd)}</td>
                          <td>${c.commissionPct}%</td>
                          <td><strong>${formatUsd(c.commissionAmountUsd)}</strong></td>
                          <td><span class="aff-status-pill">${escapeHtml(c.status)}</span></td>
                          <td>
                            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                              ${c.status === "Pending" ? `<button type="button" class="btn btn-primary btn-xs" data-comm-status="Approved" data-comm-id="${escapeHtml(c.id)}">Approve</button>` : ""}
                              ${c.status === "Approved" ? `<button type="button" class="btn btn-primary btn-xs" data-comm-pay="${escapeHtml(c.id)}">Mark Paid</button>` : ""}
                              ${c.status === "Pending" ? `<button type="button" class="btn btn-outline btn-xs" data-comm-status="Rejected" data-comm-id="${escapeHtml(c.id)}">Reject</button>` : ""}
                            </div>
                          </td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

function renderDealsSubTab(): string {
  const d = pState.deals;
  return `
    <div class="aff-panel">
      ${
        d.isExampleSeed
          ? `<div class="form-status is-error" role="status"><strong>Example values: set your real percentages before launch.</strong> Public display is OFF by default.</div>`
          : ""
      }
      <form id="aff-deals-form" style="display:grid;gap:1rem;">
        <label class="aff-check-label">
          <input type="checkbox" name="showPublicly"${d.showPublicly ? " checked" : ""} />
          <span><strong>Show deals publicly</strong> on /affiliates (keep OFF until real rates are finalized)</span>
        </label>
        <div class="aff-form-grid">
          <div class="form-field">
            <label class="form-label">Candidate referral (%)</label>
            <input class="form-input" name="candidateReferralPct" type="number" min="0" max="100" step="0.5" value="${d.candidateReferralPct}" />
          </div>
          <div class="form-field">
            <label class="form-label">Client referral (%)</label>
            <input class="form-input" name="clientReferralPct" type="number" min="0" max="100" step="0.5" value="${d.clientReferralPct}" />
          </div>
          <div class="form-field">
            <label class="form-label">Co-recruiting — Partner (%)</label>
            <input class="form-input" name="coPartner" type="number" min="0" max="100" step="0.5" value="${d.coRecruitingByTier.Partner}" />
          </div>
          <div class="form-field">
            <label class="form-label">Co-recruiting — Senior Partner (%)</label>
            <input class="form-input" name="coSenior" type="number" min="0" max="100" step="0.5" value="${d.coRecruitingByTier["Senior Partner"]}" />
          </div>
          <div class="form-field">
            <label class="form-label">Co-recruiting — Preferred (%)</label>
            <input class="form-input" name="coPreferred" type="number" min="0" max="100" step="0.5" value="${d.coRecruitingByTier.Preferred}" />
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">Payment conditions</label>
          <textarea class="form-textarea" name="paymentConditions" rows="3">${escapeHtml(d.paymentConditions)}</textarea>
        </div>
        <div class="form-field">
          <label class="form-label">Disclaimer</label>
          <textarea class="form-textarea" name="disclaimer" rows="2">${escapeHtml(d.disclaimer)}</textarea>
        </div>
        <label class="aff-check-label">
          <input type="checkbox" name="markFinal"${!d.isExampleSeed ? " checked" : ""} />
          <span>Mark these rates as finalized (removes Example banner)</span>
        </label>
        <div>
          <button type="submit" class="btn btn-primary btn-sm">Save deals &amp; terms</button>
        </div>
      </form>
    </div>
  `;
}

function renderResourcesSubTab(): string {
  return `
    <div class="aff-panel">
      <h2 style="font-family:var(--font-serif);margin:0;">Upload partner resource (device only)</h2>
      <form id="aff-resource-form" style="display:grid;gap:0.85rem;">
        <div class="aff-form-grid">
          <div class="form-field">
            <label class="form-label">Title *</label>
            <input class="form-input" name="title" required />
          </div>
          <div class="form-field">
            <label class="form-label">Category</label>
            <select class="form-select" name="category">
              <option value="Agreement">Agreement</option>
              <option value="Brand & Deck">Brand &amp; Deck</option>
              <option value="Playbook">Playbook</option>
              <option value="Role Brief">Role Brief</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div class="form-field is-full">
            <label class="form-label">Description</label>
            <input class="form-input" name="description" />
          </div>
          <div class="form-field is-full">
            <label class="form-label">Upload file from device (PDF, DOC, DOCX, PPT, PPTX, JPG, PNG, WebP, max 10 MB) *</label>
            <input class="form-input" name="file" type="file" required />
          </div>
        </div>
        <div><button type="submit" class="btn btn-primary btn-sm">Upload resource</button></div>
      </form>

      ${
        pState.resources.length === 0
          ? `<div class="aff-empty"><p style="margin:0;">No resources uploaded yet.</p></div>`
          : `<div class="aff-table-wrap">
              <table class="aff-table">
                <thead><tr><th>Title</th><th>Category</th><th>File</th><th>Size</th><th></th></tr></thead>
                <tbody>
                  ${pState.resources
                    .map(
                      (r) => `
                        <tr>
                          <td><strong>${escapeHtml(r.title)}</strong></td>
                          <td>${escapeHtml(r.category)}</td>
                          <td><a href="${escapeHtml(r.fileUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.fileName)}</a></td>
                          <td>${formatFileSize(r.sizeBytes)}</td>
                          <td><button type="button" class="btn btn-danger btn-xs" data-res-delete="${escapeHtml(r.id)}">Delete</button></td>
                        </tr>
                      `,
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

function renderAnnouncementsSubTab(): string {
  return `
    <div class="aff-panel">
      <h2 style="font-family:var(--font-serif);margin:0;">Publish announcement</h2>
      <form id="aff-announcement-form" style="display:grid;gap:0.85rem;">
        <div class="aff-form-grid">
          <div class="form-field">
            <label class="form-label">Title *</label>
            <input class="form-input" name="title" required />
          </div>
          <div class="form-field">
            <label class="form-label">Priority</label>
            <select class="form-select" name="priority">
              <option value="info">Info</option>
              <option value="important">Important</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div class="form-field is-full">
            <label class="form-label">Message *</label>
            <textarea class="form-textarea" name="body" rows="3" required></textarea>
          </div>
        </div>
        <div><button type="submit" class="btn btn-primary btn-sm">Publish</button></div>
      </form>

      <div style="display:grid;gap:0.65rem;">
        ${pState.announcements
          .map(
            (a) => `
              <div class="aff-announcement${a.priority === "urgent" ? " is-urgent" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                  <strong>${escapeHtml(a.title)}</strong>
                  <button type="button" class="btn btn-outline btn-xs" data-ann-toggle="${escapeHtml(a.id)}" data-ann-active="${a.active ? "1" : "0"}">${a.active ? "Hide" : "Show"}</button>
                </div>
                <p style="margin:0;color:var(--text-muted);font-size:0.9rem;">${escapeHtml(a.body)}</p>
              </div>
            `,
          )
          .join("")}
      </div>
    </div>
  `;
}

function renderMessagesSubTab(): string {
  const byAff = new Map<string, { name: string; unread: number; msgs: AffiliateMessage[] }>();
  for (const m of pState.messages) {
    const entry = byAff.get(m.affiliateUid) ?? { name: m.affiliateName, unread: 0, msgs: [] };
    if (m.senderRole === "affiliate" && !m.readByAdmin) entry.unread += 1;
    entry.msgs.push(m);
    byAff.set(m.affiliateUid, entry);
  }
  const activeUid = pState.selectedMessageAffiliateUid || Array.from(byAff.keys())[0] || null;
  const activeThread = activeUid ? byAff.get(activeUid) : null;

  return `
    <div class="aff-two-col">
      <div class="aff-panel">
        <h2 style="font-family:var(--font-serif);margin:0;">Threads</h2>
        ${
          byAff.size === 0
            ? `<p class="meta-line">No affiliate messages yet.</p>`
            : Array.from(byAff.entries())
                .map(
                  ([uid, info]) => `
                    <button type="button" class="aff-nav-btn${activeUid === uid ? " is-active" : ""}" data-msg-thread-uid="${escapeHtml(uid)}">
                      <span>${escapeHtml(info.name)}</span>
                      ${info.unread > 0 ? `<span class="aff-nav-badge">${info.unread}</span>` : ""}
                    </button>
                  `,
                )
                .join("")
        }
      </div>
      <div class="aff-panel">
        ${
          activeThread && activeUid
            ? `
              <h2 style="font-family:var(--font-serif);margin:0;">${escapeHtml(activeThread.name)}</h2>
              <div class="aff-msg-thread">
                ${activeThread.msgs
                  .slice()
                  .sort((a, b) => a.createdAt - b.createdAt)
                  .map(
                    (m) => `
                      <div class="aff-msg-bubble${m.senderRole === "admin" ? " is-self" : ""}">
                        <div class="meta-line"><strong>${escapeHtml(m.senderName)}</strong> · ${fmtDate(m.createdAt)}</div>
                        <p style="margin:0;">${escapeHtml(m.body)}</p>
                      </div>
                    `,
                  )
                  .join("")}
              </div>
              <form id="aff-admin-reply-form" data-reply-uid="${escapeHtml(activeUid)}" data-reply-name="${escapeHtml(activeThread.name)}" style="display:flex;gap:0.5rem;">
                <input class="form-input" name="body" placeholder="Reply to affiliate..." required style="flex:1;" />
                <button type="submit" class="btn btn-primary btn-sm">Send</button>
              </form>
            `
            : `<p class="meta-line">Select a conversation thread to reply.</p>`
        }
      </div>
    </div>
  `;
}

export function bindAdminAffiliatesEvents(root: HTMLElement, ctx: PanelContext, rerender: () => void): void {
  const host = root.querySelector("#admin-affiliates-root");
  if (!host) return;

  const refreshAndRerender = async () => {
    await loadAffiliateAdminData(true);
    rerender();
  };

  host.querySelector("#aff-admin-refresh")?.addEventListener("click", () => void refreshAndRerender());

  host.querySelector("#aff-copy-temp-pwd")?.addEventListener("click", async () => {
    const val = pState.lastTempCredentials?.password ?? "";
    if (!val) return;
    await navigator.clipboard?.writeText(val).catch(() => undefined);
    ctx.onNotify("success", "Temporary password copied.");
  });
  host.querySelector("#aff-dismiss-temp-pwd")?.addEventListener("click", () => {
    pState.lastTempCredentials = null;
    rerender();
  });

  host.querySelectorAll<HTMLButtonElement>("[data-aff-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      pState.subTab = (btn.dataset.affSubtab as SubTab) ?? "applications";
      rerender();
    });
  });

  // Approve application -> create affiliate account (secondary Auth + Firestore)
  host.querySelectorAll<HTMLButtonElement>("[data-app-approve]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const app = pState.applications.find((a) => a.id === btn.dataset.appApprove);
      if (!app) return;
      if (!ctx.isOwner) {
        ctx.onNotify("error", "Only an active owner can create affiliate accounts.");
        return;
      }
      const tempPassword = generateTemporaryPassword(14);
      btn.disabled = true;
      try {
        await callAdminCreateAffiliate({
          name: app.fullName,
          email: app.contactEmail,
          company: app.company,
          country: app.country,
          region: app.region,
          regions: [...app.recruitingRegions],
          specialties: [...app.industries],
          tier: "Partner",
          temporaryPassword: tempPassword,
          applicationId: app.id,
        });
        pState.lastTempCredentials = { email: app.contactEmail, password: tempPassword };
        audit(ctx, "Approved affiliate application", "affiliateApplication", app.id, app.fullName);
        ctx.onNotify("success", `Affiliate account created for ${app.contactEmail}.`);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
        btn.disabled = false;
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-app-decline]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.appDecline ?? "";
      const app = pState.applications.find((a) => a.id === id);
      if (!app) return;
      try {
        await updateAffiliateApplication(id, { status: "declined", read: true });
        audit(ctx, "Declined affiliate application", "affiliateApplication", id, app.fullName);
        ctx.onNotify("success", "Application marked declined.");
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-app-note]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.appNote ?? "";
      const app = pState.applications.find((a) => a.id === id);
      if (!app) return;
      const note = window.prompt("Admin notes for this application:", app.adminNotes ?? "");
      if (note === null) return;
      try {
        await updateAffiliateApplication(id, { adminNotes: note.trim(), read: true });
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  // Affiliates manage
  host.querySelectorAll<HTMLSelectElement>("[data-aff-tier]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const uid = sel.dataset.affTier ?? "";
      const tier = sel.value as AffiliateTier;
      try {
        if (ctx.isOwner) await callAdminSetAffiliateTier({ uid, tier });
        else await adminUpdateAffiliateAccount(uid, { tier });
        audit(ctx, "Changed affiliate tier", "affiliate", uid, tier);
        ctx.onNotify("success", `Tier updated to ${tier}.`);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-aff-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.dataset.affUid ?? "";
      const status = btn.dataset.affStatus as AffiliateStatus;
      try {
        if (ctx.isOwner) await callAdminSetAffiliateStatus({ uid, status });
        else await adminUpdateAffiliateAccount(uid, { status });
        audit(ctx, `Set affiliate status: ${status}`, "affiliate", uid, status);
        ctx.onNotify("success", `Affiliate status set to ${status}.`);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-aff-reset]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const email = btn.dataset.affReset ?? "";
      if (!auth || !email) return;
      try {
        await sendPasswordResetEmail(auth, email);
        ctx.onNotify("success", `Password reset email sent to ${email}.`);
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-aff-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!ctx.isOwner) return ctx.onNotify("error", "Owner access required to remove affiliates.");
      const uid = btn.dataset.affDelete ?? "";
      try {
        await callAdminRemoveAffiliate({ uid });
        audit(ctx, "Removed affiliate account", "affiliate", uid, uid);
        ctx.onNotify("success", "Affiliate removed.");
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  // Referrals manage
  host.querySelectorAll<HTMLSelectElement>("[data-ref-status-select]").forEach((sel) => {
    sel.addEventListener("change", async () => {
      const r = pState.referrals.find((x) => x.id === sel.dataset.refStatusSelect);
      if (!r) return;
      const status = sel.value as AffiliateReferralStatus;
      try {
        await adminUpdateAffiliateReferral(r, { status });
        audit(ctx, `Updated referral status: ${status}`, "affiliateReferral", r.id, r.referenceNumber);
        ctx.onNotify("success", `Referral ${r.referenceNumber} updated to ${status}.`);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-ref-public-note]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = pState.referrals.find((x) => x.id === btn.dataset.refPublicNote);
      if (!r) return;
      const text = window.prompt("Add a note visible to this affiliate:", "");
      if (!text || !text.trim()) return;
      try {
        await addAffiliateReferralNote(r, {
          authorRole: "admin",
          authorName: ctx.actorName,
          text: text.trim(),
        });
        audit(ctx, "Added referral note", "affiliateReferral", r.id, r.referenceNumber);
        ctx.onNotify("success", "Note shared with affiliate.");
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-ref-create-comm]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = pState.referrals.find((x) => x.id === btn.dataset.refCreateComm);
      if (!r) return;
      const aff = pState.affiliates.find((a) => a.uid === r.affiliateUid);
      const feeStr = window.prompt("Cleared client placement fee (USD):", String(r.clientEstimatedFeeUsd ?? 35000));
      const fee = Number(feeStr);
      if (!feeStr || !Number.isFinite(fee) || fee <= 0) return;
      const startDate = window.prompt("Placement start date (YYYY-MM-DD, optional):", "") ?? "";
      const rates = resolveAffiliateRates(pState.deals, aff);
      const pct = r.type === "client" ? rates.clientReferralPct : rates.candidateReferralPct;
      try {
        const commId = await createAffiliateCommission({
          affiliateUid: r.affiliateUid,
          affiliateName: r.affiliateName,
          referralId: r.id,
          referralRef: r.referenceNumber,
          roleOrClient: r.jobTitle || r.clientCompany || r.candidateName || r.referenceNumber,
          dealType: r.type,
          feeBasisUsd: fee,
          commissionPct: pct,
          commissionAmountUsd: calculateCommissionAmountUsd(fee, pct),
          placementStartDate: startDate.trim(),
        });
        await adminUpdateAffiliateReferral(r, {
          placementFeeUsd: fee,
          placementStartDate: startDate.trim(),
          commissionId: commId,
        });
        audit(ctx, "Created pending commission", "affiliateCommission", commId, r.referenceNumber, `${pct}% of ${formatUsd(fee)}`);
        ctx.onNotify("success", "Pending commission entry created.");
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-comm-status]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const c = pState.commissions.find((x) => x.id === btn.dataset.commId);
      if (!c) return;
      const status = btn.dataset.commStatus as AffiliateCommissionStatus;
      try {
        await adminUpdateAffiliateCommission(c, {
          status,
          editedBy: ctx.actorName,
          editSummary: `Status ${c.status} → ${status}`,
        });
        audit(ctx, `Commission marked ${status}`, "affiliateCommission", c.id, c.referralRef);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-comm-pay]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const c = pState.commissions.find((x) => x.id === btn.dataset.commPay);
      if (!c) return;
      const payoutRef = window.prompt("Private payout reference (optional, e.g. Wire ID):", "") ?? "";
      try {
        await adminUpdateAffiliateCommission(c, {
          status: "Paid",
          payoutDate: new Date().toISOString().slice(0, 10),
          payoutReference: payoutRef.trim(),
          editedBy: ctx.actorName,
          editSummary: "Marked Paid",
        });
        audit(ctx, "Commission marked Paid", "affiliateCommission", c.id, c.referralRef);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelector("#aff-export-comm-csv")?.addEventListener("click", () => {
    const csv = buildCsvContent(
      ["Ref", "Affiliate", "Role/Client", "FeeBasisUSD", "RatePct", "AmountUSD", "Status", "PayoutDate", "PayoutRef"],
      pState.commissions.map((c) => [
        c.referralRef,
        c.affiliateName,
        c.roleOrClient,
        String(c.feeBasisUsd),
        String(c.commissionPct),
        String(c.commissionAmountUsd),
        c.status,
        c.payoutDate ?? "",
        c.payoutReference ?? "",
      ]),
    );
    downloadCsvFile("affiliate-commissions.csv", csv);
  });

  host.querySelector<HTMLFormElement>("#aff-deals-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const next: AffiliateDealsConfig = {
      ...pState.deals,
      showPublicly: Boolean(fd.get("showPublicly")),
      isExampleSeed: !fd.get("markFinal"),
      candidateReferralPct: Number(fd.get("candidateReferralPct") ?? 10),
      clientReferralPct: Number(fd.get("clientReferralPct") ?? 10),
      coRecruitingByTier: {
        Partner: Number(fd.get("coPartner") ?? 30),
        "Senior Partner": Number(fd.get("coSenior") ?? 40),
        Preferred: Number(fd.get("coPreferred") ?? 50),
      },
      paymentConditions: String(fd.get("paymentConditions") ?? ""),
      disclaimer: String(fd.get("disclaimer") ?? ""),
    };
    try {
      await saveAffiliateDeals(next);
      audit(ctx, "Updated affiliate deals", "affiliateDeal", "main", "Deals & terms");
      ctx.onNotify("success", "Deals & terms saved.");
      await refreshAndRerender();
    } catch (err) {
      ctx.onNotify("error", getReadableFirebaseError(err));
    }
  });

  host.querySelector<HTMLFormElement>("#aff-resource-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);
    const file = form.querySelector<HTMLInputElement>('input[name="file"]')?.files?.[0];
    if (!file) return ctx.onNotify("error", "Choose a file from your device.");
    try {
      await uploadAffiliateResource({
        title: String(fd.get("title") ?? ""),
        description: String(fd.get("description") ?? ""),
        category: String(fd.get("category") ?? "Other") as AffiliateResource["category"],
        file,
      });
      audit(ctx, "Uploaded affiliate resource", "affiliateResource", "new", String(fd.get("title") ?? ""));
      ctx.onNotify("success", "Resource uploaded.");
      await refreshAndRerender();
    } catch (err) {
      ctx.onNotify("error", getReadableFirebaseError(err));
    }
  });

  host.querySelectorAll<HTMLButtonElement>("[data-res-delete]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.resDelete ?? "";
      try {
        await deleteAffiliateResource(id);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelector<HTMLFormElement>("#aff-announcement-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    try {
      await createAffiliateAnnouncement({
        title: String(fd.get("title") ?? ""),
        body: String(fd.get("body") ?? ""),
        priority: String(fd.get("priority") ?? "info") as AffiliateAnnouncement["priority"],
      });
      ctx.onNotify("success", "Announcement published.");
      await refreshAndRerender();
    } catch (err) {
      ctx.onNotify("error", getReadableFirebaseError(err));
    }
  });

  host.querySelectorAll<HTMLButtonElement>("[data-ann-toggle]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.annToggle ?? "";
      const active = btn.dataset.annActive === "1";
      try {
        await toggleAffiliateAnnouncement(id, !active);
        await refreshAndRerender();
      } catch (err) {
        ctx.onNotify("error", getReadableFirebaseError(err));
      }
    });
  });

  host.querySelectorAll<HTMLButtonElement>("[data-msg-thread-uid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.dataset.msgThreadUid ?? null;
      pState.selectedMessageAffiliateUid = uid;
      if (uid) {
        const unread = pState.messages.filter((m) => m.affiliateUid === uid && m.senderRole === "affiliate" && !m.readByAdmin);
        await Promise.all(unread.map((m) => markAffiliateMessageRead(m.id, "admin")));
        pState.messages = pState.messages.map((m) => (m.affiliateUid === uid ? { ...m, readByAdmin: true } : m));
      }
      rerender();
    });
  });

  host.querySelector<HTMLFormElement>("#aff-admin-reply-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const uid = form.dataset.replyUid ?? "";
    const name = form.dataset.replyName ?? "";
    const body = String(new FormData(form).get("body") ?? "").trim();
    if (!uid || !body) return;
    try {
      await sendAffiliateMessage({
        affiliateUid: uid,
        affiliateName: name,
        senderRole: "admin",
        senderName: ctx.actorName,
        body,
      });
      await refreshAndRerender();
    } catch (err) {
      ctx.onNotify("error", getReadableFirebaseError(err));
    }
  });
}
