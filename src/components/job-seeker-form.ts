import type { UploadTask } from "firebase/storage";
import { CONTACT_PAGE_PATH } from "../data/contact";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import {
  submitApplicationDoc,
  uploadResumeFile,
} from "../lib/firestore-service";
import type { JobApplicationRecord } from "../types";
import {
  AVAILABILITY_OPTIONS,
  DEPARTMENT_OPTIONS,
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  HEAR_ABOUT_OPTIONS,
  normalizeTagList,
  PRIMARY_ROLE_SUGGESTIONS,
  SALARY_CURRENCY_OPTIONS,
  SEEKER_INDUSTRY_OPTIONS,
  SEEKER_STATUS_OPTIONS,
  SENIORITY_LEVEL_OPTIONS,
  US_LOCATION_OPTIONS,
  WORK_ARRANGEMENT_OPTIONS,
  WORK_AUTH_OPTIONS,
  YEARS_EXPERIENCE_OPTIONS,
} from "../utils/application-helpers";
import { escapeHtml } from "../utils/dom";
import {
  checkClientRateLimit,
  generateReferenceNumber,
  isHoneypotTriggered,
  recordClientRateLimitHit,
  renderHoneypotFieldHtml,
} from "../utils/security";
import { readStorage, removeStorage, writeStorage } from "../utils/storage";
import { formatFileSize, validateDocumentFileBytes, validateResumeFile } from "../utils/validation";

const DRAFT_STORAGE_KEY = "pf-job-seeker-draft-v1";
const SUMMARY_MAX = 1500;
const SUMMARY_MIN = 100;

interface JobSeekerDraft {
  // Step 1: About you
  fullName: string;
  email: string;
  phone: string;
  location: string;
  currentStatus: string;
  linkedInUrl: string;
  // Step 2: The role you want
  primaryTargetRole: string;
  altTargetRoles: string[];
  industries: string[];
  industryOther: string;
  seniorityLevel: string;
  department: string;
  employmentTypesWanted: string[];
  workArrangement: string;
  preferredLocations: string[];
  openToRelocation: "" | "Yes" | "No";
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  salaryFlexible: boolean;
  availability: string;
  avoidRoles: string;
  // Step 3: Your background
  yearsExperience: string;
  currentEmployerTitle: string;
  skills: string[];
  educationLevel: string;
  certifications: string;
  idealRoleSummary: string;
  workAuthorized: "" | "Yes" | "No" | "Prefer to discuss";
  needsVisaSponsorship: "" | "Yes" | "No" | "Prefer to discuss";
  // Step 4: Resume & consent
  hearAboutUs: string;
  signature: string;
  consentConfirmed: boolean;
}

export interface JobSeekerFormOptions {
  readonly container: HTMLElement;
  readonly idPrefix?: string;
}

function createEmptyDraft(): JobSeekerDraft {
  return {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    currentStatus: "",
    linkedInUrl: "",
    primaryTargetRole: "",
    altTargetRoles: [],
    industries: [],
    industryOther: "",
    seniorityLevel: "",
    department: "",
    employmentTypesWanted: [],
    workArrangement: "",
    preferredLocations: [],
    openToRelocation: "",
    salaryMin: "",
    salaryMax: "",
    salaryCurrency: "USD",
    salaryFlexible: false,
    availability: "",
    avoidRoles: "",
    yearsExperience: "",
    currentEmployerTitle: "",
    skills: [],
    educationLevel: "",
    certifications: "",
    idealRoleSummary: "",
    workAuthorized: "",
    needsVisaSponsorship: "",
    hearAboutUs: "",
    signature: "",
    consentConfirmed: false,
  };
}

function loadDraft(): JobSeekerDraft {
  const fallback = createEmptyDraft();
  const raw = readStorage(DRAFT_STORAGE_KEY);
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<JobSeekerDraft>;
    return {
      ...fallback,
      ...parsed,
      altTargetRoles: Array.isArray(parsed.altTargetRoles)
        ? normalizeTagList(parsed.altTargetRoles, 3)
        : [],
      industries: Array.isArray(parsed.industries) ? parsed.industries : [],
      employmentTypesWanted: Array.isArray(parsed.employmentTypesWanted)
        ? parsed.employmentTypesWanted
        : [],
      preferredLocations: Array.isArray(parsed.preferredLocations)
        ? parsed.preferredLocations
        : [],
      skills: Array.isArray(parsed.skills)
        ? normalizeTagList(parsed.skills, 30)
        : [],
      salaryFlexible: Boolean(parsed.salaryFlexible),
      consentConfirmed: Boolean(parsed.consentConfirmed),
    };
  } catch {
    return fallback;
  }
}

export function mountJobSeekerForm(options: JobSeekerFormOptions): void {
  const { container, idPrefix = "seeker" } = options;

  let step = 1;
  let draft = loadDraft();
  let resumeFile: File | null = null;
  let isSubmitting = false;

  const persistDraft = (): void => {
    writeStorage(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  };

  const renderResumeNote = (): string =>
    `<p class="resume-gentle-note">You can attach your resume below (PDF, DOC, or DOCX, up to 5 MB).</p>`;

  const renderProgress = (): string => {
    const labels = [
      "1. About You",
      "2. The Role You Want",
      "3. Your Background",
      "4. Resume & Consent",
    ];
    const pct = Math.round((step / 4) * 100);
    return `
      <div class="app-progress" aria-label="Profile progress">
        <div class="app-progress-bar">
          <div class="app-progress-fill" style="width:${pct}%"></div>
        </div>
        <ol class="app-steps-list">
          ${labels
            .map((label, idx) => {
              const num = idx + 1;
              const cls = num === step ? "is-current" : num < step ? "is-complete" : "";
              return `<li class="app-step-pill ${cls}">${label}</li>`;
            })
            .join("")}
        </ol>
      </div>
    `;
  };

  const renderTagChips = (tags: readonly string[], kind: "alt" | "skill"): string =>
    tags
      .map(
        (tag, idx) => `
      <span class="app-skill-tag">
        ${escapeHtml(tag)}
        <button type="button" class="app-tag-remove" data-remove-tag="${kind}" data-tag-index="${idx}" aria-label="Remove ${escapeHtml(tag)}">&times;</button>
      </span>`,
      )
      .join("");

  const renderStep1 = (): string => `
    <div class="app-step-panel">
      <h3 class="app-step-title">Step 1: About you</h3>
      <p style="color:var(--text-muted);font-size:0.94rem;margin:0;">
        Start with the basics so our search partners know how to reach you discreetly.
      </p>

      <div class="form-grid form-grid-2">
        <div class="form-field">
          <label for="${idPrefix}-fullName" class="form-label">Full name *</label>
          <input id="${idPrefix}-fullName" name="fullName" class="form-input" type="text" autocomplete="name" value="${escapeHtml(draft.fullName)}" required />
        </div>
        <div class="form-field">
          <label for="${idPrefix}-email" class="form-label">Email address *</label>
          <input id="${idPrefix}-email" name="email" class="form-input" type="email" autocomplete="email" value="${escapeHtml(draft.email)}" required />
        </div>
      </div>

      <div class="form-grid form-grid-2">
        <div class="form-field">
          <label for="${idPrefix}-phone" class="form-label">Phone number *</label>
          <input id="${idPrefix}-phone" name="phone" class="form-input" type="tel" autocomplete="tel" placeholder="+1 (555) 000-0000" value="${escapeHtml(draft.phone)}" required />
        </div>
        <div class="form-field">
          <label for="${idPrefix}-location" class="form-label">Current city / state or country *</label>
          <input id="${idPrefix}-location" name="location" class="form-input" type="text" placeholder="e.g. Chicago, IL or London, UK" value="${escapeHtml(draft.location)}" required />
        </div>
      </div>

      <div class="form-grid form-grid-2">
        <div class="form-field">
          <label for="${idPrefix}-currentStatus" class="form-label">Current status *</label>
          <select id="${idPrefix}-currentStatus" name="currentStatus" class="form-select" required>
            <option value="">Select your current status...</option>
            ${SEEKER_STATUS_OPTIONS.map(
              (opt) =>
                `<option value="${escapeHtml(opt)}"${draft.currentStatus === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
            ).join("")}
          </select>
        </div>
        <div class="form-field">
          <label for="${idPrefix}-linkedInUrl" class="form-label">LinkedIn or portfolio link <span class="app-optional-badge">Optional</span></label>
          <input id="${idPrefix}-linkedInUrl" name="linkedInUrl" class="form-input" type="url" placeholder="https://linkedin.com/in/..." value="${escapeHtml(draft.linkedInUrl)}" />
        </div>
      </div>
    </div>
  `;

  const renderStep2 = (): string => {
    const showOtherIndustry = draft.industries.includes("Other");
    const roleSuggestionsDatalist = PRIMARY_ROLE_SUGGESTIONS.map(
      (title) => `<option value="${escapeHtml(title)}"></option>`,
    ).join("");

    const industryChecks = SEEKER_INDUSTRY_OPTIONS.map((ind) => {
      const checked = draft.industries.includes(ind);
      return `
        <label class="app-check-card">
          <input type="checkbox" name="industries" value="${escapeHtml(ind)}"${checked ? " checked" : ""} />
          <span>${escapeHtml(ind)}</span>
        </label>
      `;
    }).join("");

    const empTypeChecks = EMPLOYMENT_TYPE_OPTIONS.map((opt) => {
      const checked = draft.employmentTypesWanted.includes(opt);
      return `
        <label class="app-check-card">
          <input type="checkbox" name="employmentTypesWanted" value="${escapeHtml(opt)}"${checked ? " checked" : ""} />
          <span>${escapeHtml(opt)}</span>
        </label>
      `;
    }).join("");

    const locationChecks = US_LOCATION_OPTIONS.map((loc) => {
      const checked = draft.preferredLocations.includes(loc);
      return `
        <label class="app-check-card">
          <input type="checkbox" name="preferredLocations" value="${escapeHtml(loc)}"${checked ? " checked" : ""} />
          <span>${escapeHtml(loc)}</span>
        </label>
      `;
    }).join("");

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 2: The role you want</h3>
        <p style="color:var(--text-muted);font-size:0.94rem;margin:0;">
          Share the type of role, setting, and compensation range that would make your next move worth taking.
        </p>

        <div class="form-field">
          <label for="${idPrefix}-primaryRole" class="form-label">Primary role / job title you&rsquo;re targeting *</label>
          <input
            id="${idPrefix}-primaryRole"
            name="primaryTargetRole"
            class="form-input"
            type="text"
            list="${idPrefix}-role-suggestions"
            placeholder="e.g. VP of Finance, Quality Systems Manager, Product Director"
            value="${escapeHtml(draft.primaryTargetRole)}"
            required
          />
          <datalist id="${idPrefix}-role-suggestions">${roleSuggestionsDatalist}</datalist>
        </div>

        <div class="form-field">
          <label for="${idPrefix}-altRoleInput" class="form-label">Alternative job titles <span class="app-optional-badge">Up to 3 tags</span></label>
          <div class="app-tag-row">
            <input
              id="${idPrefix}-altRoleInput"
              type="text"
              class="form-input"
              placeholder="Type a title and click Add (or press Enter)"
              data-tag-input="alt"
              ${draft.altTargetRoles.length >= 3 ? "disabled" : ""}
            />
            <button type="button" class="btn btn-outline btn-sm" data-add-tag="alt" ${draft.altTargetRoles.length >= 3 ? "disabled" : ""}>Add</button>
          </div>
          <div class="app-skill-tags" data-tag-list="alt">${renderTagChips(draft.altTargetRoles, "alt")}</div>
        </div>

        <div class="form-field">
          <span class="form-label">Industry or industries *</span>
          <div class="app-check-grid-compact">${industryChecks}</div>
          <div class="form-field" style="margin-top:0.65rem;" data-industry-other-wrap ${showOtherIndustry ? "" : "hidden"}>
            <label for="${idPrefix}-industryOther" class="form-label">Specify other industry</label>
            <input id="${idPrefix}-industryOther" name="industryOther" class="form-input" type="text" placeholder="e.g. CleanTech, Aerospace..." value="${escapeHtml(draft.industryOther)}" />
          </div>
        </div>

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-seniority" class="form-label">Seniority level *</label>
            <select id="${idPrefix}-seniority" name="seniorityLevel" class="form-select" required>
              <option value="">Select seniority level...</option>
              ${SENIORITY_LEVEL_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.seniorityLevel === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="${idPrefix}-department" class="form-label">Function / department *</label>
            <select id="${idPrefix}-department" name="department" class="form-select" required>
              <option value="">Select function / department...</option>
              ${DEPARTMENT_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.department === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
        </div>

        <div class="form-field">
          <span class="form-label">Employment type wanted *</span>
          <div class="app-check-grid-compact">${empTypeChecks}</div>
        </div>

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-workArrangement" class="form-label">Work arrangement *</label>
            <select id="${idPrefix}-workArrangement" name="workArrangement" class="form-select" required>
              <option value="">Select work arrangement...</option>
              ${WORK_ARRANGEMENT_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.workArrangement === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="form-field">
            <span class="form-label">Open to relocation? *</span>
            <div class="compliance-radios" role="radiogroup" aria-label="Open to relocation">
              <label class="compliance-radio">
                <input type="radio" name="openToRelocation" value="Yes"${draft.openToRelocation === "Yes" ? " checked" : ""} required />
                <span>Yes</span>
              </label>
              <label class="compliance-radio">
                <input type="radio" name="openToRelocation" value="No"${draft.openToRelocation === "No" ? " checked" : ""} required />
                <span>No</span>
              </label>
            </div>
          </div>
        </div>

        <div class="form-field">
          <span class="form-label">Preferred locations (select all that apply)</span>
          <div class="app-check-grid-compact">${locationChecks}</div>
        </div>

        <div class="app-subsection">
          <h4 style="font-size:1rem;margin:0;">Target salary range</h4>
          <div class="form-grid form-grid-3">
            <div class="form-field">
              <label for="${idPrefix}-salaryMin" class="form-label">Minimum</label>
              <input id="${idPrefix}-salaryMin" name="salaryMin" class="form-input" type="text" placeholder="e.g. 120,000" value="${escapeHtml(draft.salaryMin)}" />
            </div>
            <div class="form-field">
              <label for="${idPrefix}-salaryMax" class="form-label">Maximum</label>
              <input id="${idPrefix}-salaryMax" name="salaryMax" class="form-input" type="text" placeholder="e.g. 160,000" value="${escapeHtml(draft.salaryMax)}" />
            </div>
            <div class="form-field">
              <label for="${idPrefix}-salaryCurrency" class="form-label">Currency</label>
              <select id="${idPrefix}-salaryCurrency" name="salaryCurrency" class="form-select">
                ${SALARY_CURRENCY_OPTIONS.map(
                  (c) =>
                    `<option value="${escapeHtml(c)}"${draft.salaryCurrency === c ? " selected" : ""}>${escapeHtml(c)}</option>`,
                ).join("")}
              </select>
            </div>
          </div>
          <label class="app-check-card" style="max-width:290px;">
            <input type="checkbox" name="salaryFlexible" ${draft.salaryFlexible ? " checked" : ""} />
            <span>Compensation is flexible for the right role</span>
          </label>
        </div>

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-availability" class="form-label">Earliest start date / availability *</label>
            <select id="${idPrefix}-availability" name="availability" class="form-select" required>
              <option value="">Select availability...</option>
              ${AVAILABILITY_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.availability === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="${idPrefix}-avoidRoles" class="form-label">Roles or industries you want to avoid <span class="app-optional-badge">Optional</span></label>
            <input id="${idPrefix}-avoidRoles" name="avoidRoles" class="form-input" type="text" placeholder="e.g. Commission-only sales, heavy travel..." value="${escapeHtml(draft.avoidRoles)}" />
          </div>
        </div>
      </div>
    `;
  };

  const renderStep3 = (): string => {
    const count = draft.idealRoleSummary.length;
    const countCls = count > SUMMARY_MAX ? "app-char-row is-over" : "app-char-row";

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 3: Your background</h3>
        <p style="color:var(--text-muted);font-size:0.94rem;margin:0;">
          Help us highlight your strongest experience when introducing you to hiring leaders.
        </p>

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-yearsExp" class="form-label">Total years of experience *</label>
            <select id="${idPrefix}-yearsExp" name="yearsExperience" class="form-select" required>
              <option value="">Select experience...</option>
              ${YEARS_EXPERIENCE_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.yearsExperience === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="${idPrefix}-currentEmployer" class="form-label">Current or most recent job title &amp; employer *</label>
            <input id="${idPrefix}-currentEmployer" name="currentEmployerTitle" class="form-input" type="text" placeholder="e.g. Finance Director, Northstar Health" value="${escapeHtml(draft.currentEmployerTitle)}" required />
          </div>
        </div>

        <div class="form-field">
          <label for="${idPrefix}-skillInput" class="form-label">Top skills (tags)</label>
          <div class="app-tag-row">
            <input
              id="${idPrefix}-skillInput"
              type="text"
              class="form-input"
              placeholder="Type a skill (or comma-separated list) and click Add"
              data-tag-input="skill"
            />
            <button type="button" class="btn btn-outline btn-sm" data-add-tag="skill">Add</button>
          </div>
          <div class="app-skill-tags" data-tag-list="skill">${renderTagChips(draft.skills, "skill")}</div>
        </div>

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-education" class="form-label">Highest education level *</label>
            <select id="${idPrefix}-education" name="educationLevel" class="form-select" required>
              <option value="">Select education level...</option>
              ${EDUCATION_LEVEL_OPTIONS.map(
                (opt) =>
                  `<option value="${escapeHtml(opt)}"${draft.educationLevel === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="${idPrefix}-certs" class="form-label">Certifications <span class="app-optional-badge">Optional</span></label>
            <input id="${idPrefix}-certs" name="certifications" class="form-input" type="text" placeholder="e.g. CPA, PMP, Six Sigma Black Belt, Bar Admission" value="${escapeHtml(draft.certifications)}" />
          </div>
        </div>

        <div class="form-field">
          <label for="${idPrefix}-idealSummary" class="form-label">Describe your ideal role and what you are good at *</label>
          <textarea
            id="${idPrefix}-idealSummary"
            name="idealRoleSummary"
            class="form-textarea"
            rows="5"
            maxlength="2000"
            placeholder="Tell us about the problems you enjoy solving, teams or outcomes you have led, and what kind of environment brings out your best work..."
            required
          >${escapeHtml(draft.idealRoleSummary)}</textarea>
          <div class="${countCls}" data-char-counter>
            <span>Suggested: ${SUMMARY_MIN}–${SUMMARY_MAX.toLocaleString("en-US")} characters</span>
            <span><strong data-char-count>${count}</strong> / ${SUMMARY_MAX.toLocaleString("en-US")}</span>
          </div>
        </div>

        <div class="app-subsection">
          <h4 style="font-size:1rem;margin:0;">Work authorization</h4>
          <div class="form-field">
            <span class="form-label">Are you legally authorized to work in the country where you are seeking employment? *</span>
            <div class="compliance-radios" role="radiogroup" aria-label="Work authorization">
              ${WORK_AUTH_OPTIONS.map(
                (opt) => `
                <label class="compliance-radio">
                  <input type="radio" name="workAuthorized" value="${escapeHtml(opt)}"${draft.workAuthorized === opt ? " checked" : ""} required />
                  <span>${escapeHtml(opt)}</span>
                </label>`,
              ).join("")}
            </div>
          </div>
          <div class="form-field" style="margin-top:0.5rem;">
            <span class="form-label">Will you need visa sponsorship? *</span>
            <div class="compliance-radios" role="radiogroup" aria-label="Visa sponsorship">
              ${WORK_AUTH_OPTIONS.map(
                (opt) => `
                <label class="compliance-radio">
                  <input type="radio" name="needsVisaSponsorship" value="${escapeHtml(opt)}"${draft.needsVisaSponsorship === opt ? " checked" : ""} required />
                  <span>${escapeHtml(opt)}</span>
                </label>`,
              ).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  };

  const renderStep4 = (): string => {
    const salaryDisplay = draft.salaryFlexible
      ? `${draft.salaryMin || draft.salaryMax ? `${draft.salaryCurrency} ${draft.salaryMin || "—"} – ${draft.salaryMax || "—"} (Flexible)` : "Flexible"}`
      : draft.salaryMin || draft.salaryMax
        ? `${draft.salaryCurrency} ${draft.salaryMin || "—"} – ${draft.salaryMax || "—"}`
        : "Not specified";

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 4: Resume &amp; consent</h3>
        <p style="color:var(--text-muted);font-size:0.94rem;margin:0;">
          Attach a resume if you have one ready, review your profile summary, and confirm permission for our team to reach out.
        </p>

        <div class="form-field">
          <span class="form-label">Resume / CV <span class="app-optional-badge">Optional</span> (PDF, DOC, DOCX, up to 5 MB)</span>
          <div class="dropzone" data-seeker-dropzone>
            <p style="color:var(--text-muted);font-size:0.9rem;margin:0;">
              Drag and drop your resume here, or choose a file from your device.
            </p>
            <input id="${idPrefix}-resume-input" type="file" accept=".pdf,.doc,.docx" class="sr-only" />
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;justify-content:center;align-items:center;">
              <label for="${idPrefix}-resume-input" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose file</label>
              <button type="button" class="btn btn-outline btn-sm" data-clear-resume ${resumeFile ? "" : "hidden"}>Remove</button>
            </div>
            <span class="dropzone-file" data-seeker-file-label ${resumeFile ? "" : "hidden"}>${resumeFile ? `${escapeHtml(resumeFile.name)} (${Math.max(1, Math.round(resumeFile.size / 1024))} KB)` : ""}</span>
          </div>
          <span class="form-error" data-seeker-file-error hidden></span>
          <div class="app-upload-progress" data-upload-progress hidden>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
              <span data-upload-status>Uploading resume...</span>
              <button type="button" class="btn btn-outline btn-xs" data-upload-cancel>Cancel</button>
            </div>
            <div class="app-progress-bar"><div class="app-progress-fill" data-upload-fill style="width:0%"></div></div>
          </div>
          ${!resumeFile ? renderResumeNote() : ""}
        </div>

        <div class="form-field">
          <label for="${idPrefix}-hearAbout" class="form-label">How did you hear about us? <span class="app-optional-badge">Optional</span></label>
          <select id="${idPrefix}-hearAbout" name="hearAboutUs" class="form-select">
            <option value="">Select an option...</option>
            ${HEAR_ABOUT_OPTIONS.map(
              (opt) =>
                `<option value="${escapeHtml(opt)}"${draft.hearAboutUs === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
            ).join("")}
          </select>
        </div>

        <div class="app-subsection">
          <h4 style="font-size:1rem;margin:0;">Review your profile summary</h4>
          <div class="app-review-grid">
            <div class="app-review-card">
              <h4>About You</h4>
              <p><strong>Name:</strong> ${escapeHtml(draft.fullName)}</p>
              <p><strong>Email / Phone:</strong> ${escapeHtml(draft.email)} · ${escapeHtml(draft.phone)}</p>
              <p><strong>Location:</strong> ${escapeHtml(draft.location)}</p>
              <p><strong>Status:</strong> ${escapeHtml(draft.currentStatus)}</p>
              <p><strong>LinkedIn:</strong> ${escapeHtml(draft.linkedInUrl || "—")}</p>
            </div>
            <div class="app-review-card">
              <h4>Role Preferences</h4>
              <p><strong>Target Role:</strong> ${escapeHtml(draft.primaryTargetRole)}</p>
              <p><strong>Alt Titles:</strong> ${escapeHtml(draft.altTargetRoles.join(", ") || "—")}</p>
              <p><strong>Industries:</strong> ${escapeHtml([...draft.industries, draft.industryOther].filter(Boolean).join(", ") || "—")}</p>
              <p><strong>Seniority / Dept:</strong> ${escapeHtml(draft.seniorityLevel)} · ${escapeHtml(draft.department)}</p>
              <p><strong>Type / Arrangement:</strong> ${escapeHtml(draft.employmentTypesWanted.join(", "))} · ${escapeHtml(draft.workArrangement)}</p>
              <p><strong>Locations:</strong> ${escapeHtml(draft.preferredLocations.join(", ") || "Flexible")} (Relocation: ${escapeHtml(draft.openToRelocation || "—")})</p>
              <p><strong>Target Salary:</strong> ${escapeHtml(salaryDisplay)}</p>
              <p><strong>Availability:</strong> ${escapeHtml(draft.availability)}</p>
            </div>
            <div class="app-review-card" style="grid-column:1/-1;">
              <h4>Background &amp; Authorization</h4>
              <p><strong>Experience:</strong> ${escapeHtml(draft.yearsExperience)} · <strong>Recent Role:</strong> ${escapeHtml(draft.currentEmployerTitle)}</p>
              <p><strong>Education:</strong> ${escapeHtml(draft.educationLevel)}${draft.certifications ? ` · <strong>Certifications:</strong> ${escapeHtml(draft.certifications)}` : ""}</p>
              <p><strong>Skills:</strong> ${escapeHtml(draft.skills.join(", ") || "—")}</p>
              <p><strong>Work Authorization:</strong> ${escapeHtml(draft.workAuthorized || "—")} · <strong>Visa Sponsorship:</strong> ${escapeHtml(draft.needsVisaSponsorship || "—")}</p>
              ${draft.avoidRoles ? `<p><strong>Avoid:</strong> ${escapeHtml(draft.avoidRoles)}</p>` : ""}
              <p style="white-space:pre-wrap;"><strong>Ideal Role &amp; Strengths:</strong> ${escapeHtml(draft.idealRoleSummary)}</p>
              <p><strong>Resume:</strong> ${resumeFile ? escapeHtml(resumeFile.name) : "Not attached"}</p>
            </div>
          </div>
        </div>

        <div class="app-subsection">
          <label class="app-check-card app-consent-box">
            <input type="checkbox" name="consentConfirmed" id="${idPrefix}-consent"${draft.consentConfirmed ? " checked" : ""} required />
            <span>
              I agree to be contacted and for my details to be shared with relevant employers.
              I have read the <a href="/privacy" target="_blank" rel="noopener">Privacy Notice</a>.
            </span>
          </label>

          <div class="form-field" style="margin-top:0.85rem;">
            <label for="${idPrefix}-signature" class="form-label">Electronic signature (type your full name) *</label>
            <input id="${idPrefix}-signature" name="signature" class="form-input" type="text" placeholder="${escapeHtml(draft.fullName || "Your full name")}" value="${escapeHtml(draft.signature)}" required />
          </div>
        </div>
      </div>
    `;
  };

  const syncDraftFromDom = (): void => {
    const form = container.querySelector<HTMLFormElement>("[data-seeker-form]");
    if (!form) return;

    const getVal = (name: string): string => {
      const el = form.elements.namedItem(name);
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      ) {
        return el.value;
      }
      return "";
    };

    if (step === 1) {
      draft.fullName = getVal("fullName");
      draft.email = getVal("email");
      draft.phone = getVal("phone");
      draft.location = getVal("location");
      draft.currentStatus = getVal("currentStatus");
      draft.linkedInUrl = getVal("linkedInUrl");
    } else if (step === 2) {
      draft.primaryTargetRole = getVal("primaryTargetRole");
      draft.industries = Array.from(
        form.querySelectorAll<HTMLInputElement>('input[name="industries"]:checked'),
      ).map((el) => el.value);
      draft.industryOther = getVal("industryOther");
      draft.seniorityLevel = getVal("seniorityLevel");
      draft.department = getVal("department");
      draft.employmentTypesWanted = Array.from(
        form.querySelectorAll<HTMLInputElement>('input[name="employmentTypesWanted"]:checked'),
      ).map((el) => el.value);
      draft.workArrangement = getVal("workArrangement");
      draft.preferredLocations = Array.from(
        form.querySelectorAll<HTMLInputElement>('input[name="preferredLocations"]:checked'),
      ).map((el) => el.value);
      const relo = form.querySelector<HTMLInputElement>('input[name="openToRelocation"]:checked');
      draft.openToRelocation =
        relo?.value === "Yes" || relo?.value === "No" ? relo.value : "";
      draft.salaryMin = getVal("salaryMin");
      draft.salaryMax = getVal("salaryMax");
      draft.salaryCurrency = getVal("salaryCurrency") || "USD";
      const flex = form.querySelector<HTMLInputElement>('input[name="salaryFlexible"]');
      draft.salaryFlexible = Boolean(flex?.checked);
      draft.availability = getVal("availability");
      draft.avoidRoles = getVal("avoidRoles");
    } else if (step === 3) {
      draft.yearsExperience = getVal("yearsExperience");
      draft.currentEmployerTitle = getVal("currentEmployerTitle");
      draft.educationLevel = getVal("educationLevel");
      draft.certifications = getVal("certifications");
      draft.idealRoleSummary = getVal("idealRoleSummary");
      const authRadio = form.querySelector<HTMLInputElement>('input[name="workAuthorized"]:checked');
      draft.workAuthorized =
        authRadio?.value === "Yes" ||
        authRadio?.value === "No" ||
        authRadio?.value === "Prefer to discuss"
          ? authRadio.value
          : "";
      const visaRadio = form.querySelector<HTMLInputElement>(
        'input[name="needsVisaSponsorship"]:checked',
      );
      draft.needsVisaSponsorship =
        visaRadio?.value === "Yes" ||
        visaRadio?.value === "No" ||
        visaRadio?.value === "Prefer to discuss"
          ? visaRadio.value
          : "";
    } else if (step === 4) {
      draft.hearAboutUs = getVal("hearAboutUs");
      const consent = form.querySelector<HTMLInputElement>(`#${idPrefix}-consent`);
      draft.consentConfirmed = Boolean(consent?.checked);
      draft.signature = getVal("signature");
    }

    persistDraft();
  };

  const validateCurrentStep = (): string => {
    if (step === 1) {
      if (draft.fullName.trim().length < 2) return "Please enter your full name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        return "Please enter a valid email address.";
      }
      if (draft.phone.trim().length < 7) return "Please enter a valid phone number.";
      if (!draft.location.trim()) return "Please enter your current city/state or country.";
      if (!draft.currentStatus) return "Please select your current status.";
      if (draft.linkedInUrl.trim() && !/^https?:\/\//i.test(draft.linkedInUrl.trim())) {
        return "LinkedIn or portfolio link must begin with https:// or http://";
      }
      return "";
    }

    if (step === 2) {
      if (!draft.primaryTargetRole.trim()) {
        return "Please enter the primary role or job title you are targeting.";
      }
      if (draft.industries.length === 0) {
        return "Please select at least one industry.";
      }
      if (!draft.seniorityLevel) return "Please select a seniority level.";
      if (!draft.department) return "Please select a function or department.";
      if (draft.employmentTypesWanted.length === 0) {
        return "Please choose at least one employment type.";
      }
      if (!draft.workArrangement) return "Please select a work arrangement preference.";
      if (!draft.openToRelocation) {
        return "Please indicate whether you are open to relocation.";
      }
      if (!draft.availability) return "Please select your earliest availability.";
      return "";
    }

    if (step === 3) {
      if (!draft.yearsExperience) return "Please select your total years of experience.";
      if (!draft.currentEmployerTitle.trim()) {
        return "Please enter your current or most recent job title and employer.";
      }
      if (!draft.educationLevel) return "Please select your highest education level.";
      if (draft.idealRoleSummary.trim().length < 20) {
        return "Please share a brief description of your ideal role and strengths (at least 20 characters).";
      }
      if (!draft.workAuthorized) {
        return "Please answer the work authorization question.";
      }
      if (!draft.needsVisaSponsorship) {
        return "Please answer the visa sponsorship question.";
      }
      return "";
    }

    if (step === 4) {
      if (resumeFile) {
        const fileErr = validateResumeFile(resumeFile);
        if (fileErr) return fileErr;
      }
      if (!draft.consentConfirmed) {
        return "Please confirm the consent checkbox before submitting.";
      }
      if (draft.signature.trim().length < 2) {
        return "Please type your full name as your electronic signature.";
      }
      return "";
    }

    return "";
  };

  const showError = (msg: string): void => {
    const errEl = container.querySelector<HTMLElement>("[data-seeker-error]");
    if (!errEl) return;
    if (!msg) {
      errEl.hidden = true;
      errEl.className = "form-status";
      errEl.textContent = "";
    } else {
      errEl.hidden = false;
      errEl.className = "form-status is-error";
      errEl.textContent = msg;
      errEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const render = (): void => {
    const stepBody =
      step === 1
        ? renderStep1()
        : step === 2
          ? renderStep2()
          : step === 3
            ? renderStep3()
            : renderStep4();

    container.innerHTML = `
      <form class="multi-app-form" data-seeker-form novalidate>
        ${renderHoneypotFieldHtml(idPrefix)}
        <div style="margin-bottom:1.15rem;">
          <p class="section-kicker" style="margin-bottom:0.25rem;">Confidential Job Seeker Profile</p>
          <h3 style="font-size:1.7rem;margin:0 0 0.25rem;">Tell us what you&rsquo;re looking for</h3>
          <p style="color:var(--text-muted);font-size:0.93rem;margin:0;">
            A quick, personal profile so our partners can introduce you to matching roles that aren&rsquo;t publicly posted.
          </p>
        </div>
        ${renderProgress()}
        <div class="app-draft-banner">
          <span>Draft saves automatically in your browser.</span>
          <button type="button" class="link-btn" data-reset-seeker-draft>Clear draft</button>
        </div>
        ${stepBody}
        <div class="form-status" data-seeker-error role="alert" aria-live="polite" hidden style="margin-top:1rem;"></div>
        <div class="app-nav-actions">
          <button type="button" class="btn btn-outline" data-seeker-prev ${step === 1 ? "disabled" : ""}>&larr; Back</button>
          ${
            step < 4
              ? `<button type="button" class="btn btn-primary" data-seeker-next>Save &amp; Continue &rarr;</button>`
              : `<button type="submit" class="btn btn-primary" data-seeker-submit>${isSubmitting ? "Submitting..." : "Submit Profile"}</button>`
          }
        </div>
        <p class="form-email-note" style="margin-top:1rem;">
          Protected under our <a href="/privacy">Privacy Notice</a>.
          Questions? Use our <a href="${CONTACT_PAGE_PATH}">contact form</a>.
        </p>
      </form>
    `;

    const form = container.querySelector<HTMLFormElement>("[data-seeker-form]");
    if (!form) return;

    const refreshTagUI = (kind: "alt" | "skill"): void => {
      const list = form.querySelector<HTMLElement>(`[data-tag-list="${kind}"]`);
      const input = form.querySelector<HTMLInputElement>(`[data-tag-input="${kind}"]`);
      const addBtn = form.querySelector<HTMLButtonElement>(`[data-add-tag="${kind}"]`);
      const items = kind === "alt" ? draft.altTargetRoles : draft.skills;
      if (list) list.innerHTML = renderTagChips(items, kind);
      if (kind === "alt") {
        const maxed = items.length >= 3;
        if (input) input.disabled = maxed;
        if (addBtn) addBtn.disabled = maxed;
      }
      list?.querySelectorAll<HTMLButtonElement>("[data-remove-tag]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.tagIndex);
          if (kind === "alt") {
            draft.altTargetRoles = draft.altTargetRoles.filter((_, i) => i !== idx);
          } else {
            draft.skills = draft.skills.filter((_, i) => i !== idx);
          }
          persistDraft();
          refreshTagUI(kind);
        });
      });
    };

    const addTags = (kind: "alt" | "skill"): void => {
      const input = form.querySelector<HTMLInputElement>(`[data-tag-input="${kind}"]`);
      if (!input) return;
      const raw = input.value.trim();
      if (!raw) return;
      if (kind === "alt") {
        const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
        draft.altTargetRoles = normalizeTagList([...draft.altTargetRoles, ...parts], 3);
      } else {
        const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
        draft.skills = normalizeTagList([...draft.skills, ...parts], 30);
      }
      input.value = "";
      persistDraft();
      refreshTagUI(kind);
    };

    (["alt", "skill"] as const).forEach((kind) => {
      refreshTagUI(kind);
      form.querySelector<HTMLButtonElement>(`[data-add-tag="${kind}"]`)?.addEventListener("click", () => {
        addTags(kind);
      });
      form.querySelector<HTMLInputElement>(`[data-tag-input="${kind}"]`)?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addTags(kind);
        }
      });
    });

    form.addEventListener("input", () => {
      syncDraftFromDom();
      if (step === 3) {
        const countEl = form.querySelector<HTMLElement>("[data-char-count]");
        const wrap = form.querySelector<HTMLElement>("[data-char-counter]");
        const len = draft.idealRoleSummary.length;
        if (countEl) countEl.textContent = String(len);
        if (wrap) wrap.classList.toggle("is-over", len > SUMMARY_MAX);
      }
    });

    form.addEventListener("change", () => {
      syncDraftFromDom();
      if (step === 2) {
        const otherWrap = form.querySelector<HTMLElement>("[data-industry-other-wrap]");
        if (otherWrap) {
          otherWrap.hidden = !draft.industries.includes("Other");
        }
      }
    });

    form.querySelector<HTMLButtonElement>("[data-reset-seeker-draft]")?.addEventListener("click", () => {
      removeStorage(DRAFT_STORAGE_KEY);
      draft = createEmptyDraft();
      resumeFile = null;
      step = 1;
      render();
    });

    form.querySelector<HTMLButtonElement>("[data-seeker-prev]")?.addEventListener("click", () => {
      syncDraftFromDom();
      if (step > 1) {
        step -= 1;
        render();
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    form.querySelector<HTMLButtonElement>("[data-seeker-next]")?.addEventListener("click", () => {
      // Flush any typed tag value if the user forgot to click Add
      if (step === 2) addTags("alt");
      if (step === 3) addTags("skill");
      syncDraftFromDom();
      const err = validateCurrentStep();
      if (err) {
        showError(err);
        return;
      }
      step += 1;
      render();
      container.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    if (step === 4) {
      const dropzone = form.querySelector<HTMLElement>("[data-seeker-dropzone]");
      const fileInput = form.querySelector<HTMLInputElement>(`#${idPrefix}-resume-input`);
      const fileLabel = form.querySelector<HTMLElement>("[data-seeker-file-label]");
      const fileError = form.querySelector<HTMLElement>("[data-seeker-file-error]");
      const clearBtn = form.querySelector<HTMLButtonElement>("[data-clear-resume]");

      const applyFile = async (file: File | null): Promise<void> => {
        if (!file) {
          resumeFile = null;
          if (fileLabel) fileLabel.hidden = true;
          if (clearBtn) clearBtn.hidden = true;
          if (fileError) {
            fileError.hidden = true;
            fileError.textContent = "";
          }
          return;
        }
        const check = await validateDocumentFileBytes(file);
        if (!check.valid) {
          resumeFile = null;
          if (fileLabel) fileLabel.hidden = true;
          if (clearBtn) clearBtn.hidden = true;
          if (fileError) {
            fileError.hidden = false;
            fileError.textContent = check.error || "Only PDF, DOC, and DOCX files up to 5 MB are allowed.";
          }
          return;
        }
        resumeFile = file;
        if (fileError) {
          fileError.hidden = true;
          fileError.textContent = "";
        }
        if (fileLabel) {
          fileLabel.hidden = false;
          fileLabel.textContent = `${file.name} (${formatFileSize(file.size)})`;
        }
        if (clearBtn) clearBtn.hidden = false;
      };

      fileInput?.addEventListener("change", () => void applyFile(fileInput.files?.[0] ?? null));
      clearBtn?.addEventListener("click", () => {
        if (fileInput) fileInput.value = "";
        void applyFile(null);
      });
      if (dropzone) {
        ["dragenter", "dragover"].forEach((evt) =>
          dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.add("is-dragover");
          }),
        );
        ["dragleave", "drop"].forEach((evt) =>
          dropzone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropzone.classList.remove("is-dragover");
          }),
        );
        dropzone.addEventListener("drop", (e) => {
          applyFile(e.dataTransfer?.files?.[0] ?? null);
        });
      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmitting) return;
      syncDraftFromDom();

      if (isHoneypotTriggered(form)) return;

      const rateCheck = checkClientRateLimit("seeker-submit", 3, 10 * 60 * 1000);
      if (!rateCheck.allowed) {
        showError(
          `Please wait ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s) before submitting another profile.`,
        );
        return;
      }

      const err = validateCurrentStep();
      if (err) {
        showError(err);
        return;
      }

      if (!isFirebaseConfigured) {
        showError(getReadableFirebaseError(null));
        return;
      }

      isSubmitting = true;
      const submitBtn = form.querySelector<HTMLButtonElement>("[data-seeker-submit]");
      const uploadBox = form.querySelector<HTMLElement>("[data-upload-progress]");
      const uploadFill = form.querySelector<HTMLElement>("[data-upload-fill]");
      const uploadStatus = form.querySelector<HTMLElement>("[data-upload-status]");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }
      showError("");

      let activeUploadTask: UploadTask | null = null;
      const uploadCancelBtn = form.querySelector<HTMLButtonElement>("[data-upload-cancel]");
      const onCancelUpload = (): void => {
        activeUploadTask?.cancel();
      };
      uploadCancelBtn?.addEventListener("click", onCancelUpload, { once: true });

      try {
        let uploaded = {
          url: "",
          path: "",
          contentType: "",
          size: 0,
          fileName: "",
        };

        if (resumeFile) {
          if (uploadBox) uploadBox.hidden = false;
          uploaded = await uploadResumeFile(
            resumeFile,
            (pct) => {
              if (uploadFill) uploadFill.style.width = `${pct}%`;
              if (uploadStatus) uploadStatus.textContent = `Uploading resume... ${pct}%`;
            },
            (task) => {
              activeUploadTask = task;
            },
          );
          activeUploadTask = null;
        }

        const referenceNumber = generateReferenceNumber("PFS");
        const salaryLabel = draft.salaryFlexible
          ? `${draft.salaryMin || draft.salaryMax ? `${draft.salaryCurrency} ${draft.salaryMin || "—"} – ${draft.salaryMax || "—"} (Flexible)` : "Flexible"}`
          : draft.salaryMin || draft.salaryMax
            ? `${draft.salaryCurrency} ${draft.salaryMin || "—"} – ${draft.salaryMax || "—"}`
            : "";

        const payload: Omit<JobApplicationRecord, "id"> = {
          referenceNumber,
          type: "generalSeeker",
          status: "New",
          read: false,
          jobId: "",
          positionApplyingFor: draft.primaryTargetRole.trim(),
          fullName: draft.fullName.trim(),
          employeeId: "",
          applicationDate: new Date().toISOString().slice(0, 10),
          email: draft.email.trim(),
          phone: draft.phone.trim(),
          location: draft.location.trim(),
          preferredLocation: draft.preferredLocations.join(", "),
          employmentSituations: draft.currentStatus ? [draft.currentStatus] : [],
          gender: "Prefer not to say",
          veteranStatus: "Prefer not to say",
          ethnicity: "Prefer not to say",
          targetRoles: [draft.primaryTargetRole.trim(), ...draft.altTargetRoles].filter(Boolean),
          otherRoles: "",
          yearsExperience: draft.yearsExperience,
          currentEmployerTitle: draft.currentEmployerTitle.trim(),
          skills: draft.skills,
          expectedSalary: salaryLabel,
          earliestStartDate: draft.availability,
          linkedInUrl: draft.linkedInUrl.trim(),
          coverNote: draft.idealRoleSummary.trim(),
          currentStatus: draft.currentStatus,
          primaryTargetRole: draft.primaryTargetRole.trim(),
          altTargetRoles: draft.altTargetRoles,
          industries: draft.industries,
          industryOther: draft.industryOther.trim(),
          seniorityLevel: draft.seniorityLevel,
          department: draft.department,
          employmentTypesWanted: draft.employmentTypesWanted,
          workArrangement: draft.workArrangement,
          preferredLocations: draft.preferredLocations,
          openToRelocation: draft.openToRelocation,
          salaryMin: draft.salaryMin.trim(),
          salaryMax: draft.salaryMax.trim(),
          salaryCurrency: draft.salaryCurrency,
          salaryFlexible: draft.salaryFlexible,
          availability: draft.availability,
          avoidRoles: draft.avoidRoles.trim(),
          educationLevel: draft.educationLevel,
          certifications: draft.certifications.trim(),
          idealRoleSummary: draft.idealRoleSummary.trim(),
          workAuthorized: draft.workAuthorized,
          needsVisaSponsorship: draft.needsVisaSponsorship,
          hearAboutUs: draft.hearAboutUs,
          resumeUrl: uploaded.url,
          resumeFileName: uploaded.fileName,
          resumeContentType: uploaded.contentType,
          resumeSizeBytes: uploaded.size,
          resumeStoragePath: uploaded.path,
          signature: draft.signature.trim(),
          consentConfirmed: true,
          website: "",
          createdAt: Date.now(),
        };

        await submitApplicationDoc(payload);
        recordClientRateLimitHit("seeker-submit");
        removeStorage(DRAFT_STORAGE_KEY);

        container.innerHTML = `
          <div class="app-confirmation" role="status" aria-live="polite">
            <p class="section-kicker" style="margin-bottom:0.35rem;">Profile Submitted</p>
            <h3 style="font-size:1.75rem;margin-bottom:0.5rem;">Thank you, ${escapeHtml(payload.fullName)}.</h3>
            <p style="color:var(--text-muted);max-width:56ch;margin:0 auto 1.25rem;">
              We&rsquo;ve received your profile for <strong>${escapeHtml(payload.primaryTargetRole || "your target role")}</strong>.
              Our search partners will reach out discreetly when aligned opportunities open.
            </p>
            <div class="app-ref-badge">
              <span>Reference Number</span>
              <strong>${escapeHtml(referenceNumber)}</strong>
            </div>
            ${!payload.resumeUrl && !payload.resumeStoragePath ? renderResumeNote() : ""}
            <div style="display:flex;gap:0.75rem;justify-content:center;flex-wrap:wrap;margin-top:1.5rem;">
              <a href="/jobs" class="btn btn-primary btn-sm">Browse Open Roles</a>
              <a href="/" class="btn btn-outline btn-sm">Return Home</a>
            </div>
          </div>
        `;
      } catch (submitErr) {
        showError(getReadableFirebaseError(submitErr));
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit Profile";
        }
        if (uploadBox) uploadBox.hidden = true;
      }
    });
  };

  render();
}
