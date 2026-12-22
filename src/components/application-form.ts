import type { UploadTask } from "firebase/storage";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import {
  submitApplicationDoc,
  uploadResumeFile,
} from "../lib/firestore-service";
import type {
  ComplianceAnswer,
  Job,
  JobApplicationRecord,
} from "../types";
import {
  COMPLIANCE_QUESTIONS,
  EMPLOYMENT_SITUATION_OPTIONS,
  ETHNICITY_OPTIONS,
  GENDER_OPTIONS,
  parseSkillTags,
  VETERAN_OPTIONS,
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

const DRAFT_STORAGE_KEY = "pf-job-application-draft-v2";

interface ListedJobDraft {
  jobId: string;
  positionApplyingFor: string;
  companyName: string;
  fullName: string;
  employeeId: string;
  applicationDate: string;
  email: string;
  phone: string;
  location: string;
  preferredLocation: string;
  employmentSituations: string[];
  gender: string;
  veteranStatus: string;
  ethnicity: string;
  compliance: Record<string, "" | "Yes" | "No">;
  yearsExperience: string;
  currentEmployerTitle: string;
  skillsRaw: string;
  expectedSalary: string;
  earliestStartDate: string;
  linkedInUrl: string;
  coverNote: string;
  signature: string;
  consentConfirmed: boolean;
}

export interface MultiStepApplicationOptions {
  readonly container: HTMLElement;
  readonly preselectedJob: Job;
  readonly idPrefix?: string;
  readonly hideLockedJobBanner?: boolean;
}

function createEmptyDraft(job: Job): ListedJobDraft {
  const compliance: ListedJobDraft["compliance"] = {};
  COMPLIANCE_QUESTIONS.forEach((q) => {
    compliance[q.key] = "";
  });

  const companyName = job.companyName ?? job.company;
  return {
    jobId: job.id,
    positionApplyingFor: job.title,
    companyName,
    fullName: "",
    employeeId: "",
    applicationDate: new Date().toISOString().slice(0, 10),
    email: "",
    phone: "",
    location: "",
    preferredLocation: job.location ?? "",
    employmentSituations: [],
    gender: "Prefer not to say",
    veteranStatus: "Prefer not to say",
    ethnicity: "Prefer not to say",
    compliance,
    yearsExperience: "",
    currentEmployerTitle: "",
    skillsRaw: "",
    expectedSalary: "",
    earliestStartDate: "",
    linkedInUrl: "",
    coverNote: "",
    signature: "",
    consentConfirmed: false,
  };
}

function loadDraft(job: Job): ListedJobDraft {
  const fallback = createEmptyDraft(job);
  const raw = readStorage(DRAFT_STORAGE_KEY);
  if (!raw) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ListedJobDraft>;
    const mergedCompliance: ListedJobDraft["compliance"] = { ...fallback.compliance };
    if (parsed.compliance && typeof parsed.compliance === "object") {
      COMPLIANCE_QUESTIONS.forEach((q) => {
        const val = parsed.compliance?.[q.key];
        mergedCompliance[q.key] = val === "Yes" || val === "No" ? val : "";
      });
    }
    const companyName = job.companyName ?? job.company;
    return {
      ...fallback,
      ...parsed,
      // Always lock job identity to the selected listing
      jobId: job.id,
      positionApplyingFor: job.title,
      companyName,
      preferredLocation: parsed.preferredLocation || fallback.preferredLocation,
      employmentSituations: Array.isArray(parsed.employmentSituations)
        ? parsed.employmentSituations
        : [],
      compliance: mergedCompliance,
      consentConfirmed: Boolean(parsed.consentConfirmed),
    };
  } catch {
    return fallback;
  }
}

export function mountMultiStepApplicationForm(options: MultiStepApplicationOptions): void {
  const { container, preselectedJob, idPrefix = "jobapp", hideLockedJobBanner = false } = options;

  const companyDisplay = preselectedJob.companyName ?? preselectedJob.company;
  let step = 1;
  let draft = loadDraft(preselectedJob);
  let resumeFile: File | null = null;
  let isSubmitting = false;

  const persistDraft = (): void => {
    writeStorage(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  };

  const renderProgress = (): string => {
    const labels = [
      "1. Applicant Details",
      "2. Experience & Resume",
      "3. Review & Consent",
    ];
    const pct = Math.round((step / 3) * 100);
    return `
      <div class="app-progress" aria-label="Application progress">
        <div class="app-progress-bar">
          <div class="app-progress-fill" style="width:${pct}%"></div>
        </div>
        <ol class="app-steps-list is-3-step">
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

  const renderLockedJobBanner = (): string => `
    <div class="app-locked-job-banner" aria-label="Selected position">
      <div>
        <span class="seeker-path-kicker">Applying For</span>
        <h4>${escapeHtml(preselectedJob.title)}</h4>
        <p>${escapeHtml(companyDisplay)} &middot; ${escapeHtml(preselectedJob.location)} &middot; ${escapeHtml(preselectedJob.workMode)}</p>
      </div>
      <a href="/jobs" class="link-btn">Change role</a>
    </div>
  `;

  const renderResumeNote = (): string =>
    `<p class="resume-gentle-note">You can attach your resume below (PDF, DOC, or DOCX, up to 5 MB).</p>`;

  const renderStep1 = (): string => {
    const situationChecks = EMPLOYMENT_SITUATION_OPTIONS.map((opt) => {
      const checked = draft.employmentSituations.includes(opt);
      return `
        <label class="app-check-card">
          <input type="checkbox" name="employmentSituations" value="${escapeHtml(opt)}"${checked ? " checked" : ""} />
          <span>${escapeHtml(opt)}</span>
        </label>
      `;
    }).join("");

    const complianceHtml = COMPLIANCE_QUESTIONS.map((q) => {
      const answer = draft.compliance[q.key] ?? "";
      return `
        <div class="compliance-item" data-compliance-item="${q.key}">
          <p class="compliance-prompt"><strong>${q.number}.</strong> ${escapeHtml(q.prompt)} <span aria-hidden="true">*</span></p>
          <div class="compliance-radios" role="radiogroup" aria-label="Question ${q.number}">
            <label class="compliance-radio">
              <input type="radio" name="comp_${q.key}" value="Yes"${answer === "Yes" ? " checked" : ""} required />
              <span>Yes</span>
            </label>
            <label class="compliance-radio">
              <input type="radio" name="comp_${q.key}" value="No"${answer === "No" ? " checked" : ""} required />
              <span>No</span>
            </label>
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 1: Applicant Details</h3>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-fullName" class="form-label">1. Full name *</label>
            <input id="${idPrefix}-fullName" name="fullName" class="form-input" type="text" value="${escapeHtml(draft.fullName)}" required />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-employeeId" class="form-label">2. Employee ID (if applicable)</label>
            <input id="${idPrefix}-employeeId" name="employeeId" class="form-input" type="text" value="${escapeHtml(draft.employeeId)}" placeholder="Optional" />
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-top:0.9rem;">
          <div class="form-field">
            <label for="${idPrefix}-date" class="form-label">3. Date *</label>
            <input id="${idPrefix}-date" name="applicationDate" class="form-input" type="date" value="${escapeHtml(draft.applicationDate)}" required />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-email" class="form-label">4a. Email *</label>
            <input id="${idPrefix}-email" name="email" class="form-input" type="email" value="${escapeHtml(draft.email)}" required />
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-top:0.9rem;">
          <div class="form-field">
            <label for="${idPrefix}-phone" class="form-label">4b. Phone *</label>
            <input id="${idPrefix}-phone" name="phone" class="form-input" type="tel" value="${escapeHtml(draft.phone)}" placeholder="+1 (555) 000-0000" required />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-location" class="form-label">4c. Current city and state / country *</label>
            <input id="${idPrefix}-location" name="location" class="form-input" type="text" value="${escapeHtml(draft.location)}" placeholder="e.g. New York, NY" required />
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-top:0.9rem;">
          <div class="form-field">
            <label for="${idPrefix}-position" class="form-label">5. Position applying for (locked)</label>
            <input id="${idPrefix}-position" name="positionApplyingFor" class="form-input" type="text" value="${escapeHtml(`${preselectedJob.title} (${companyDisplay})`)}" readonly aria-readonly="true" />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-prefLocation" class="form-label">7. Preferred geographic location *</label>
            <input id="${idPrefix}-prefLocation" name="preferredLocation" class="form-input" type="text" value="${escapeHtml(draft.preferredLocation)}" placeholder="e.g. Remote (US), Chicago, IL" required />
          </div>
        </div>

        <div class="form-field" style="margin-top:1.1rem;">
          <span class="form-label">6. Please check all applicable boxes</span>
          <div class="app-check-grid">${situationChecks}</div>
        </div>

        <div class="app-subsection">
          <p class="section-kicker" style="margin-bottom:0.25rem;">Voluntary Self-Identification</p>
          <h4 style="margin:0 0 0.35rem;font-size:1.1rem;">Equal Opportunity Information (Voluntary)</h4>
          <p style="font-size:0.86rem;color:var(--text-muted);margin:0 0 1rem;">
            Providing this information is completely voluntary and does not affect consideration for employment.
          </p>
          <div class="form-grid form-grid-3">
            <div class="form-field">
              <label for="${idPrefix}-gender" class="form-label">8. Gender</label>
              <select id="${idPrefix}-gender" name="gender" class="form-select">
                ${GENDER_OPTIONS.map((o) => `<option value="${escapeHtml(o)}"${draft.gender === o ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label for="${idPrefix}-veteran" class="form-label">9. Veteran status</label>
              <select id="${idPrefix}-veteran" name="veteranStatus" class="form-select">
                ${VETERAN_OPTIONS.map((o) => `<option value="${escapeHtml(o)}"${draft.veteranStatus === o ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label for="${idPrefix}-ethnicity" class="form-label">10. Ethnicity</label>
              <select id="${idPrefix}-ethnicity" name="ethnicity" class="form-select">
                ${ETHNICITY_OPTIONS.map((o) => `<option value="${escapeHtml(o)}"${draft.ethnicity === o ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}
              </select>
            </div>
          </div>
        </div>

        <div class="app-subsection">
          <p class="section-kicker" style="margin-bottom:0.25rem;">Required Eligibility</p>
          <h4 style="margin:0 0 0.85rem;font-size:1.1rem;">Eligibility &amp; Disclosures (All required)</h4>
          <div class="compliance-list">${complianceHtml}</div>
        </div>
      </div>
    `;
  };

  const renderStep2 = (): string => {
    const tags = parseSkillTags(draft.skillsRaw);
    const tagsHtml = tags
      .map((t) => `<span class="app-skill-tag">${escapeHtml(t)}</span>`)
      .join("");

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 2: Experience &amp; Resume</h3>
        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="${idPrefix}-yearsExp" class="form-label">Years of experience *</label>
            <input id="${idPrefix}-yearsExp" name="yearsExperience" class="form-input" type="text" placeholder="e.g. 8 years" value="${escapeHtml(draft.yearsExperience)}" required />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-currentEmployer" class="form-label">Current or most recent employer &amp; title *</label>
            <input id="${idPrefix}-currentEmployer" name="currentEmployerTitle" class="form-input" type="text" placeholder="e.g. Quality Systems Lead, Acme Corp" value="${escapeHtml(draft.currentEmployerTitle)}" required />
          </div>
        </div>

        <div class="form-field" style="margin-top:0.9rem;">
          <label for="${idPrefix}-skills" class="form-label">Key skills (comma-separated tags)</label>
          <input id="${idPrefix}-skills" name="skillsRaw" class="form-input" type="text" placeholder="e.g. ISO 9001, CAPA, Veeva Vault, FDA 21 CFR Part 11" value="${escapeHtml(draft.skillsRaw)}" />
          <div class="app-skill-tags" data-skill-preview>${tagsHtml}</div>
        </div>

        <div class="form-grid form-grid-3" style="margin-top:0.9rem;">
          <div class="form-field">
            <label for="${idPrefix}-salary" class="form-label">Expected salary (USD)</label>
            <input id="${idPrefix}-salary" name="expectedSalary" class="form-input" type="text" placeholder="e.g. $120,000 – $140,000" value="${escapeHtml(draft.expectedSalary)}" />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-startDate" class="form-label">Earliest start date</label>
            <input id="${idPrefix}-startDate" name="earliestStartDate" class="form-input" type="date" value="${escapeHtml(draft.earliestStartDate)}" />
          </div>
          <div class="form-field">
            <label for="${idPrefix}-linkedin" class="form-label">LinkedIn or portfolio link (optional)</label>
            <input id="${idPrefix}-linkedin" name="linkedInUrl" class="form-input" type="url" placeholder="https://linkedin.com/in/..." value="${escapeHtml(draft.linkedInUrl)}" />
          </div>
        </div>

        <div class="form-field" style="margin-top:0.9rem;">
          <label for="${idPrefix}-coverNote" class="form-label">Short cover note</label>
          <textarea id="${idPrefix}-coverNote" name="coverNote" class="form-textarea" rows="3" placeholder="Share a concise summary of your key accomplishments relevant to this role...">${escapeHtml(draft.coverNote)}</textarea>
        </div>

        <div class="form-field" style="margin-top:1.1rem;">
          <span class="form-label">Resume / CV <span class="app-optional-badge">Optional</span> (PDF, DOC, DOCX, up to 5 MB)</span>
          <div class="dropzone" data-app-dropzone>
            <p style="color:var(--text-muted);font-size:0.9rem;margin:0;">
              Drag and drop your resume here, or choose a file from your device.
            </p>
            <input id="${idPrefix}-resume-input" type="file" accept=".pdf,.doc,.docx" class="sr-only" />
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;justify-content:center;align-items:center;">
              <label for="${idPrefix}-resume-input" class="btn btn-outline btn-sm" style="cursor:pointer;">Choose file</label>
              <button type="button" class="btn btn-outline btn-sm" data-clear-resume ${resumeFile ? "" : "hidden"}>Remove</button>
            </div>
            <span class="dropzone-file" data-app-file-label ${resumeFile ? "" : "hidden"}>${resumeFile ? `${escapeHtml(resumeFile.name)} (${Math.max(1, Math.round(resumeFile.size / 1024))} KB)` : ""}</span>
          </div>
          <span class="form-error" data-app-file-error hidden></span>
          ${!resumeFile ? renderResumeNote() : ""}
        </div>
      </div>
    `;
  };

  const renderStep3 = (): string => {
    const skills = parseSkillTags(draft.skillsRaw);
    const compSummary = COMPLIANCE_QUESTIONS.map((q) => {
      const answer = draft.compliance[q.key] || "Not answered";
      return `<li><strong>Q${q.number}:</strong> ${escapeHtml(answer)}</li>`;
    }).join("");

    return `
      <div class="app-step-panel">
        <h3 class="app-step-title">Step 3: Review &amp; Consent</h3>
        <div class="app-review-grid">
          <div class="app-review-card">
            <h4>Applicant Details</h4>
            <p><strong>Position:</strong> ${escapeHtml(preselectedJob.title)} (${escapeHtml(companyDisplay)})</p>
            <p><strong>Name:</strong> ${escapeHtml(draft.fullName)}</p>
            <p><strong>Employee ID:</strong> ${escapeHtml(draft.employeeId || "—")}</p>
            <p><strong>Date:</strong> ${escapeHtml(draft.applicationDate)}</p>
            <p><strong>Email / Phone:</strong> ${escapeHtml(draft.email)} · ${escapeHtml(draft.phone)}</p>
            <p><strong>Current Location:</strong> ${escapeHtml(draft.location)}</p>
            <p><strong>Preferred Location:</strong> ${escapeHtml(draft.preferredLocation)}</p>
            <p><strong>Status:</strong> ${escapeHtml(draft.employmentSituations.join(", ") || "None selected")}</p>
          </div>
          <div class="app-review-card">
            <h4>Voluntary EEO &amp; Experience</h4>
            <p><strong>Gender:</strong> ${escapeHtml(draft.gender)}</p>
            <p><strong>Veteran:</strong> ${escapeHtml(draft.veteranStatus)}</p>
            <p><strong>Ethnicity:</strong> ${escapeHtml(draft.ethnicity)}</p>
            <p><strong>Experience:</strong> ${escapeHtml(draft.yearsExperience)}</p>
            <p><strong>Recent Role:</strong> ${escapeHtml(draft.currentEmployerTitle)}</p>
            <p><strong>Skills:</strong> ${escapeHtml(skills.join(", ") || "—")}</p>
            <p><strong>Expected Salary:</strong> ${escapeHtml(draft.expectedSalary || "—")}</p>
            <p><strong>Earliest Start:</strong> ${escapeHtml(draft.earliestStartDate || "—")}</p>
            <p><strong>Resume:</strong> ${resumeFile ? `${escapeHtml(resumeFile.name)}` : "Not attached"}</p>
          </div>
          <div class="app-review-card" style="grid-column:1/-1;">
            <h4>Eligibility &amp; Disclosures (11–18)</h4>
            <ul class="app-review-list">${compSummary}</ul>
          </div>
        </div>

        ${!resumeFile ? renderResumeNote() : ""}

        <div class="app-subsection">
          <label class="app-check-card app-consent-box">
            <input type="checkbox" name="consentConfirmed" id="${idPrefix}-consent"${draft.consentConfirmed ? " checked" : ""} required />
            <span>
              I confirm the information is accurate and agree to be contacted regarding this
              application. I have read the <a href="/privacy" target="_blank" rel="noopener">Privacy Notice</a>.
            </span>
          </label>

          <div class="form-field" style="margin-top:1rem;">
            <label for="${idPrefix}-signature" class="form-label">Electronic signature (type your full name) *</label>
            <input id="${idPrefix}-signature" name="signature" class="form-input" type="text" placeholder="${escapeHtml(draft.fullName || "Your full name")}" value="${escapeHtml(draft.signature)}" required />
          </div>
        </div>

        <div class="app-upload-progress" data-upload-progress hidden>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
            <span data-upload-status>Uploading resume...</span>
            <button type="button" class="btn btn-outline btn-xs" data-upload-cancel>Cancel</button>
          </div>
          <div class="app-progress-bar"><div class="app-progress-fill" data-upload-fill style="width:0%"></div></div>
        </div>
      </div>
    `;
  };

  const syncDraftFromCurrentDom = (): void => {
    const form = container.querySelector<HTMLFormElement>("[data-multi-app-form]");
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
      draft.employeeId = getVal("employeeId");
      draft.applicationDate = getVal("applicationDate");
      draft.email = getVal("email");
      draft.phone = getVal("phone");
      draft.location = getVal("location");
      draft.preferredLocation = getVal("preferredLocation");
      draft.gender = getVal("gender") || "Prefer not to say";
      draft.veteranStatus = getVal("veteranStatus") || "Prefer not to say";
      draft.ethnicity = getVal("ethnicity") || "Prefer not to say";

      draft.employmentSituations = Array.from(
        form.querySelectorAll<HTMLInputElement>('input[name="employmentSituations"]:checked'),
      ).map((cb) => cb.value);

      COMPLIANCE_QUESTIONS.forEach((q) => {
        const checkedRadio = form.querySelector<HTMLInputElement>(
          `input[name="comp_${q.key}"]:checked`,
        );
        draft.compliance[q.key] =
          checkedRadio?.value === "Yes" || checkedRadio?.value === "No"
            ? checkedRadio.value
            : "";
      });
    } else if (step === 2) {
      draft.yearsExperience = getVal("yearsExperience");
      draft.currentEmployerTitle = getVal("currentEmployerTitle");
      draft.skillsRaw = getVal("skillsRaw");
      draft.expectedSalary = getVal("expectedSalary");
      draft.earliestStartDate = getVal("earliestStartDate");
      draft.linkedInUrl = getVal("linkedInUrl");
      draft.coverNote = getVal("coverNote");
    } else if (step === 3) {
      const consent = form.querySelector<HTMLInputElement>(`#${idPrefix}-consent`);
      draft.consentConfirmed = Boolean(consent?.checked);
      draft.signature = getVal("signature");
    }

    persistDraft();
  };

  const validateCurrentStep = (): string => {
    if (step === 1) {
      if (!draft.fullName.trim() || draft.fullName.trim().length < 2) {
        return "Please enter your full name.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
        return "Please enter a valid email address.";
      }
      if (!draft.phone.trim() || draft.phone.trim().length < 7) {
        return "Please enter a valid phone number.";
      }
      if (!draft.location.trim()) {
        return "Please enter your current city and state or country.";
      }
      if (!draft.preferredLocation.trim()) {
        return "Please enter your preferred geographic location.";
      }
      for (const q of COMPLIANCE_QUESTIONS) {
        const answer = draft.compliance[q.key];
        if (answer !== "Yes" && answer !== "No") {
          return `Please answer question ${q.number} (Yes or No).`;
        }
      }
      return "";
    }

    if (step === 2) {
      if (!draft.yearsExperience.trim()) {
        return "Please enter your years of experience.";
      }
      if (!draft.currentEmployerTitle.trim()) {
        return "Please enter your current or most recent employer and title.";
      }
      if (draft.linkedInUrl.trim() && !/^https?:\/\//i.test(draft.linkedInUrl.trim())) {
        return "LinkedIn or portfolio URL must begin with https:// or http://";
      }
      if (resumeFile) {
        const fileErr = validateResumeFile(resumeFile);
        if (fileErr) return fileErr;
      }
      return "";
    }

    if (step === 3) {
      if (!draft.consentConfirmed) {
        return "Please confirm the accuracy and consent checkbox before submitting.";
      }
      if (draft.signature.trim().length < 2) {
        return "Please type your full name as your electronic signature.";
      }
      return "";
    }

    return "";
  };

  const showError = (msg: string): void => {
    const errEl = container.querySelector<HTMLElement>("[data-app-error]");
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
      step === 1 ? renderStep1() : step === 2 ? renderStep2() : renderStep3();

    container.innerHTML = `
      <form class="multi-app-form" data-multi-app-form novalidate>
        ${renderHoneypotFieldHtml(idPrefix)}
        ${hideLockedJobBanner ? "" : renderLockedJobBanner()}
        ${renderProgress()}
        <div class="app-draft-banner">
          <span>Draft saves automatically in your browser.</span>
          <button type="button" class="link-btn" data-reset-draft>Clear draft</button>
        </div>
        ${stepBody}
        <div class="form-status" data-app-error role="alert" aria-live="polite" hidden style="margin-top:1rem;"></div>
        <div class="app-nav-actions">
          <button type="button" class="btn btn-outline" data-app-prev ${step === 1 ? "disabled" : ""}>&larr; Back</button>
          ${
            step < 3
              ? `<button type="button" class="btn btn-primary" data-app-next>Save &amp; Continue &rarr;</button>`
              : `<button type="submit" class="btn btn-primary" data-app-submit>${isSubmitting ? "Submitting..." : "Submit Application"}</button>`
          }
        </div>
        <p class="form-email-note" style="margin-top:1rem;">
          By submitting, you acknowledge our <a href="/privacy">Privacy Notice</a>.
        </p>
      </form>
    `;

    const form = container.querySelector<HTMLFormElement>("[data-multi-app-form]");
    if (!form) return;

    form.addEventListener("input", () => {
      syncDraftFromCurrentDom();
      if (step === 2) {
        const preview = form.querySelector<HTMLElement>("[data-skill-preview]");
        if (preview) {
          preview.innerHTML = parseSkillTags(draft.skillsRaw)
            .map((t) => `<span class="app-skill-tag">${escapeHtml(t)}</span>`)
            .join("");
        }
      }
    });

    form.addEventListener("change", () => {
      syncDraftFromCurrentDom();
    });

    form.querySelector<HTMLButtonElement>("[data-reset-draft]")?.addEventListener("click", () => {
      removeStorage(DRAFT_STORAGE_KEY);
      draft = createEmptyDraft(preselectedJob);
      resumeFile = null;
      step = 1;
      render();
    });

    form.querySelector<HTMLButtonElement>("[data-app-prev]")?.addEventListener("click", () => {
      syncDraftFromCurrentDom();
      if (step > 1) {
        step -= 1;
        render();
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    form.querySelector<HTMLButtonElement>("[data-app-next]")?.addEventListener("click", () => {
      syncDraftFromCurrentDom();
      const err = validateCurrentStep();
      if (err) {
        showError(err);
        return;
      }
      step += 1;
      render();
      container.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    if (step === 2) {
      const dropzone = form.querySelector<HTMLElement>("[data-app-dropzone]");
      const fileInput = form.querySelector<HTMLInputElement>(`#${idPrefix}-resume-input`);
      const fileLabel = form.querySelector<HTMLElement>("[data-app-file-label]");
      const fileError = form.querySelector<HTMLElement>("[data-app-file-error]");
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
      syncDraftFromCurrentDom();

      if (isHoneypotTriggered(form)) {
        return;
      }

      const rateCheck = checkClientRateLimit("application-submit", 3, 10 * 60 * 1000);
      if (!rateCheck.allowed) {
        showError(
          `Please wait ${Math.ceil(rateCheck.retryAfterSeconds / 60)} minute(s) before submitting another application.`,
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
      const submitBtn = form.querySelector<HTMLButtonElement>("[data-app-submit]");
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

        const referenceNumber = generateReferenceNumber("PFA");
        const toComp = (key: string): ComplianceAnswer => ({
          answer: draft.compliance[key] === "Yes" ? "Yes" : "No",
        });

        const payload: Omit<JobApplicationRecord, "id"> = {
          referenceNumber,
          type: "jobApplication",
          status: "New",
          read: false,
          jobId: preselectedJob.id,
          positionApplyingFor: preselectedJob.title,
          companyName: companyDisplay,
          fullName: draft.fullName.trim(),
          employeeId: draft.employeeId.trim(),
          applicationDate: draft.applicationDate,
          email: draft.email.trim(),
          phone: draft.phone.trim(),
          location: draft.location.trim(),
          preferredLocation: draft.preferredLocation.trim(),
          employmentSituations: draft.employmentSituations,
          gender: draft.gender,
          veteranStatus: draft.veteranStatus,
          ethnicity: draft.ethnicity,
          compliance: {
            i9Ack: toComp("i9Ack"),
            unrestrictedWorkRight: toComp("unrestrictedWorkRight"),
            requiresSponsorship: toComp("requiresSponsorship"),
            govEmployeeLast5Years: toComp("govEmployeeLast5Years"),
            relativeGovEmployee: toComp("relativeGovEmployee"),
            immediateFamilyGovEmployee: toComp("immediateFamilyGovEmployee"),
            noPostGovRestrictions: toComp("noPostGovRestrictions"),
            federalDebarred: toComp("federalDebarred"),
          },
          targetRoles: [],
          otherRoles: "",
          yearsExperience: draft.yearsExperience.trim(),
          currentEmployerTitle: draft.currentEmployerTitle.trim(),
          skills: parseSkillTags(draft.skillsRaw),
          expectedSalary: draft.expectedSalary.trim(),
          earliestStartDate: draft.earliestStartDate,
          linkedInUrl: draft.linkedInUrl.trim(),
          coverNote: draft.coverNote.trim(),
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
        recordClientRateLimitHit("application-submit");
        removeStorage(DRAFT_STORAGE_KEY);

        container.innerHTML = `
          <div class="app-confirmation" role="status" aria-live="polite">
            <p class="section-kicker" style="margin-bottom:0.35rem;">Application Received</p>
            <h3 style="font-size:1.75rem;margin-bottom:0.5rem;">Thank you, ${escapeHtml(payload.fullName)}.</h3>
            <p style="color:var(--text-muted);max-width:56ch;margin:0 auto 1.25rem;">
              Your application for <strong>${escapeHtml(preselectedJob.title)}</strong> at <strong>${escapeHtml(companyDisplay)}</strong>
              has been submitted confidentially. Our search partners will follow up discreetly.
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
          submitBtn.textContent = "Submit Application";
        }
        if (uploadBox) uploadBox.hidden = true;
      }
    });
  };

  render();
}
