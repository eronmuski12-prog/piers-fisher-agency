import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initReveal } from "../components/reveal";
import {
  AFFILIATE_AUDIENCE,
  AFFILIATE_BENEFITS,
  AFFILIATE_FAQS,
  AFFILIATE_INDUSTRIES,
  AFFILIATE_REGIONS,
  AFFILIATE_STEPS,
  CLIENT_RELATIONSHIP_RANGES,
  HEAR_ABOUT_OPTIONS,
  NETWORK_SIZE_RANGES,
  YEARS_RECRUITING_OPTIONS,
} from "../data/affiliates";
import { createImagePicker, renderImageHtml } from "../data/images";
import {
  fetchPublicAffiliateDeals,
  submitAffiliateApplication,
  uploadAffiliateApplicationDoc,
} from "../lib/affiliate-service";
import { getReadableFirebaseError } from "../lib/firebase";
import type { AffiliateDealsConfig } from "../types";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { formatFileSize, validateDocumentFileBytes } from "../utils/validation";

const DRAFT_STORAGE_KEY = "pf-affiliate-application-draft";
const RATE_LIMIT_KEY = "pf-affiliate-application-last-submit";
const RATE_LIMIT_MS = 60_000;

interface DraftState {
  fullName: string;
  company: string;
  country: string;
  region: string;
  yearsRecruiting: string;
  industries: string[];
  industryOther: string;
  recruitingRegions: string[];
  typicalRoles: string;
  candidateNetworkSize: string;
  clientRelationshipsSize: string;
  websiteUrl: string;
  hearAboutUs: string;
  message: string;
  contactEmail: string;
  contactPhone: string;
  consentConfirmed: boolean;
  signature: string;
}

const EMPTY_DRAFT: DraftState = {
  fullName: "",
  company: "",
  country: "",
  region: "",
  yearsRecruiting: "",
  industries: [],
  industryOther: "",
  recruitingRegions: [],
  typicalRoles: "",
  candidateNetworkSize: "",
  clientRelationshipsSize: "",
  websiteUrl: "",
  hearAboutUs: "",
  message: "",
  contactEmail: "",
  contactPhone: "",
  consentConfirmed: false,
  signature: "",
};

function loadDraft(): DraftState {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { ...EMPTY_DRAFT };
    const parsed = JSON.parse(raw) as Partial<DraftState>;
    return {
      ...EMPTY_DRAFT,
      ...parsed,
      industries: Array.isArray(parsed.industries) ? parsed.industries : [],
      recruitingRegions: Array.isArray(parsed.recruitingRegions) ? parsed.recruitingRegions : [],
      consentConfirmed: Boolean(parsed.consentConfirmed),
    };
  } catch {
    return { ...EMPTY_DRAFT };
  }
}

function saveDraft(draft: DraftState): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function renderDealsSectionHtml(deals: AffiliateDealsConfig | null, dealImgId: string): string {
  if (!deals || !deals.showPublicly) {
    return `
      <section class="section section-alt" id="deals">
        <div class="container">
          <div class="aff-deals-split" data-reveal>
            <div style="display:grid;gap:1rem;">
              <p class="section-kicker">Deals &amp; Commission</p>
              <h2 class="section-title">Structured splits shared upon approval</h2>
              <p class="section-lead">
                We offer transparent commission structures covering candidate referrals, client
                mandate introductions, and co-recruiting partnerships across eligible searches.
                Detailed percentages and tier schedules are shared privately inside your approved
                Affiliate Portal.
              </p>
              <p class="meta-line">
                Accounts are created by invitation after approval. There is no self sign-up.
              </p>
              <div>
                <a href="#apply" class="btn btn-primary">Apply to become an affiliate</a>
              </div>
            </div>
            <div class="aff-deal-visual">
              ${renderImageHtml(dealImgId, { sizes: "(max-width: 900px) 100vw, 40vw", widths: [480, 800] })}
              <div class="aff-deal-visual-caption">
                Every referral receives a reference number and timestamped claim date before review begins.
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  return `
    <section class="section section-alt" id="deals">
      <div class="container">
        <div class="section-head" data-reveal>
          <p class="section-kicker">Deals &amp; Commission</p>
          <h2 class="section-title">Partner commission framework</h2>
          <p class="section-lead">
            Indicative partnership terms across candidate referrals, client introductions, and
            co-recruiting mandates. Final rates are confirmed in your signed agreement.
          </p>
        </div>

        <div class="aff-deals-split" data-reveal>
          <div class="aff-deal-list">
            ${deals.deals
              .map(
                (d) => `
                  <article class="aff-deal-card">
                    <div class="aff-deal-card-head">
                      <h3 style="margin:0;font-family:var(--font-serif);font-size:1.3rem;">${escapeHtml(d.title)}</h3>
                      <span class="aff-deal-rate">${escapeHtml(d.rateLabel)}</span>
                    </div>
                    <p style="margin:0;color:var(--text-muted);line-height:1.6;">${escapeHtml(d.description)}</p>
                    <p class="meta-line" style="margin:0;">${escapeHtml(d.terms)}</p>
                  </article>
                `,
              )
              .join("")}
            <div class="aff-deal-card">
              <h3 style="margin:0;font-family:var(--font-serif);font-size:1.15rem;">Payment conditions</h3>
              <p style="margin:0;color:var(--text-muted);font-size:0.92rem;line-height:1.6;">
                ${escapeHtml(deals.paymentConditions)}
              </p>
              <p class="meta-line" style="margin:0;">${escapeHtml(deals.disclaimer)}</p>
            </div>
          </div>

          <div class="aff-deal-visual">
            ${renderImageHtml(dealImgId, { sizes: "(max-width: 900px) 100vw, 40vw", widths: [480, 800] })}
            <div class="aff-deal-visual-caption">
              <strong>Co-recruiting splits by tier</strong>
              <ul class="check-list" style="margin:0.75rem 0 0;">
                <li>Partner: ${deals.coRecruitingByTier.Partner}%</li>
                <li>Senior Partner: ${deals.coRecruitingByTier["Senior Partner"]}%</li>
                <li>Preferred: ${deals.coRecruitingByTier.Preferred}%</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderPage(deals: AffiliateDealsConfig | null): void {
  const root = qs("#main-content");
  if (!root) return;

  const picker = createImagePicker();
  const heroImg = picker.pick("handshakes");
  const dealImg = picker.pick("boardrooms");
  const faqImg = picker.pick("interviews");
  const applyImg = picker.pick("offices");
  const draft = loadDraft();

  root.innerHTML = `
    <section class="aff-hero">
      ${renderImageHtml(heroImg.id, {
        className: "aff-hero-media",
        lazy: false,
        blurUp: false,
        sizes: "100vw",
        widths: [800, 1280, 1920],
      })}
      <div class="aff-hero-scrim" aria-hidden="true"></div>
      <div class="container aff-hero-content">
        <p class="aff-hero-kicker">Affiliate Recruiter Program</p>
        <h1 class="aff-hero-title">Partner with Piers Fisher Agency</h1>
        <p class="aff-hero-lead">
          Collaborate on retained executive searches and senior direct-hire mandates with
          protected referral timestamps, transparent commission tracking, and a dedicated partner desk.
        </p>
        <div class="aff-hero-actions">
          <a href="#apply" class="btn btn-primary" data-scroll-apply>Apply to become an affiliate</a>
          <a href="/affiliates/login" class="btn btn-outline" style="color:#FAF7F0;border-color:rgba(250,247,240,0.45);">Affiliate login</a>
        </div>
        <p class="aff-invite-note">
          Accounts are created by invitation after approval. There is no self sign-up.
        </p>
      </div>
    </section>

    <section class="section" id="how-it-works">
      <div class="container">
        <div class="section-head" data-reveal>
          <p class="section-kicker">How It Works</p>
          <h2 class="section-title">Four steps from application to payout</h2>
          <p class="section-lead">
            A structured, confidential workflow designed for independent recruiters and boutique search partners.
          </p>
        </div>
        <div class="aff-steps-grid" data-reveal>
          ${AFFILIATE_STEPS.map((item) => {
            const img = picker.pick(item.imageCategory);
            return `
              <article class="aff-card">
                <div class="aff-card-media">
                  ${renderImageHtml(img.id, { sizes: "(max-width: 768px) 100vw, 25vw", widths: [480, 720] })}
                  <span class="aff-step-num">Step ${item.step}</span>
                </div>
                <div class="aff-card-body">
                  <h3>${escapeHtml(item.title)}</h3>
                  <p>${escapeHtml(item.summary)}</p>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>
    </section>

    <section class="section section-alt" id="benefits">
      <div class="container">
        <div class="section-head" data-reveal>
          <p class="section-kicker">Partner Benefits</p>
          <h2 class="section-title">Built for serious recruiting partnerships</h2>
        </div>
        <div class="aff-benefits-grid" data-reveal>
          ${AFFILIATE_BENEFITS.map((item) => {
            const img = picker.pick(item.imageCategory);
            return `
              <article class="aff-card">
                <div class="aff-card-media">
                  ${renderImageHtml(img.id, { sizes: "(max-width: 768px) 100vw, 25vw", widths: [480, 720] })}
                </div>
                <div class="aff-card-body">
                  <h3>${escapeHtml(item.title)}</h3>
                  <p>${escapeHtml(item.summary)}</p>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>
    </section>

    ${renderDealsSectionHtml(deals, dealImg.id)}

    <section class="section" id="who-we-work-with">
      <div class="container">
        <div class="section-head" data-reveal>
          <p class="section-kicker">Who We Work With</p>
          <h2 class="section-title">Experienced partners across global verticals</h2>
        </div>
        <div class="aff-audience-grid" data-reveal>
          ${AFFILIATE_AUDIENCE.map((item) => {
            const img = picker.pick(item.imageCategory);
            return `
              <article class="aff-card">
                <div class="aff-card-media">
                  ${renderImageHtml(img.id, { sizes: "(max-width: 768px) 100vw, 33vw", widths: [480, 760] })}
                </div>
                <div class="aff-card-body">
                  <h3>${escapeHtml(item.title)}</h3>
                  <p>${escapeHtml(item.summary)}</p>
                </div>
              </article>
            `;
          }).join("")}
        </div>
      </div>
    </section>

    <section class="section section-alt" id="faq">
      <div class="container">
        <div class="aff-faq-layout" data-reveal>
          <div class="aff-faq-media">
            ${renderImageHtml(faqImg.id, { sizes: "(max-width: 900px) 100vw, 38vw", widths: [480, 800] })}
          </div>
          <div style="display:grid;gap:1.25rem;">
            <div>
              <p class="section-kicker">Frequently Asked Questions</p>
              <h2 class="section-title">Before you apply</h2>
            </div>
            <div class="aff-faq-list">
              ${AFFILIATE_FAQS.map(
                (faq, i) => `
                  <details class="aff-faq-item"${i === 0 ? " open" : ""}>
                    <summary>${escapeHtml(faq.q)}</summary>
                    <div class="aff-faq-answer">${escapeHtml(faq.a)}</div>
                  </details>
                `,
              ).join("")}
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" id="apply">
      <div class="container">
        <div class="aff-apply-layout" data-reveal>
          <aside class="aff-apply-aside">
            ${renderImageHtml(applyImg.id, { sizes: "(max-width: 960px) 100vw, 32vw", widths: [480, 760] })}
            <div class="aff-apply-aside-body">
              <p class="section-kicker" style="margin:0;">Become an affiliate</p>
              <h2 style="font-family:var(--font-serif);font-size:1.55rem;margin:0;">Invitation-only partner review</h2>
              <p style="margin:0;color:var(--text-muted);font-size:0.92rem;line-height:1.6;">
                Every application is reviewed directly by our leadership team. Your progress saves
                automatically in this browser until you submit (uploaded files are never stored locally).
              </p>
              <p class="meta-line" style="margin:0;">
                Accounts are created by invitation after approval. There is no self sign-up.
              </p>
              <p class="meta-line" style="margin:0;">
                Already approved? <a href="/affiliates/login" class="email-inline-link">Affiliate login</a>
              </p>
            </div>
          </aside>

          <div class="aff-form-card" id="aff-form-host">
            <form id="aff-application-form" novalidate style="display:grid;gap:1.35rem;">
              <div>
                <h2 style="font-family:var(--font-serif);font-size:1.75rem;margin:0 0 0.35rem;">Affiliate Application</h2>
                <p style="margin:0;color:var(--text-muted);font-size:0.92rem;">
                  Fields marked * are required. We will respond using the preferred contact details you supply below.
                </p>
              </div>

              <!-- Honeypot spam trap -->
              <div class="aff-honeypot" aria-hidden="true">
                <label for="aff-website-hp">Leave this field blank</label>
                <input id="aff-website-hp" name="website" type="text" tabindex="-1" autocomplete="off" />
              </div>

              <div class="aff-form-grid">
                <div class="form-field">
                  <label class="form-label" for="aff-full-name">Full name *</label>
                  <input class="form-input" id="aff-full-name" name="fullName" type="text" required value="${escapeHtml(draft.fullName)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-company">Recruiting company (or &ldquo;Independent&rdquo;) *</label>
                  <input class="form-input" id="aff-company" name="company" type="text" required placeholder="Independent" value="${escapeHtml(draft.company)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-country">Country *</label>
                  <input class="form-input" id="aff-country" name="country" type="text" required value="${escapeHtml(draft.country)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-region">State or region *</label>
                  <input class="form-input" id="aff-region" name="region" type="text" required value="${escapeHtml(draft.region)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-years">Years in recruiting *</label>
                  <select class="form-select" id="aff-years" name="yearsRecruiting" required>
                    <option value="">Select experience...</option>
                    ${YEARS_RECRUITING_OPTIONS.map(
                      (opt) => `<option value="${escapeHtml(opt)}"${draft.yearsRecruiting === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
                    ).join("")}
                  </select>
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-hear-about">How did you hear about us? *</label>
                  <select class="form-select" id="aff-hear-about" name="hearAboutUs" required>
                    <option value="">Select an option...</option>
                    ${HEAR_ABOUT_OPTIONS.map(
                      (opt) => `<option value="${escapeHtml(opt)}"${draft.hearAboutUs === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
                    ).join("")}
                  </select>
                </div>

                <div class="form-field is-full">
                  <span class="form-label">Industries &amp; specialties *</span>
                  <div class="aff-check-grid" id="aff-industries-group">
                    ${AFFILIATE_INDUSTRIES.map(
                      (ind) => `
                        <label class="aff-check-label">
                          <input type="checkbox" name="industries" value="${escapeHtml(ind)}"${draft.industries.includes(ind) ? " checked" : ""} />
                          <span>${escapeHtml(ind)}</span>
                        </label>
                      `,
                    ).join("")}
                  </div>
                </div>

                <div class="form-field is-full" id="aff-industry-other-wrap"${draft.industries.includes("Other") ? "" : " hidden"}>
                  <label class="form-label" for="aff-industry-other">Specify other specialty</label>
                  <input class="form-input" id="aff-industry-other" name="industryOther" type="text" value="${escapeHtml(draft.industryOther)}" />
                </div>

                <div class="form-field is-full">
                  <span class="form-label">Regions you recruit in *</span>
                  <div class="aff-check-grid" id="aff-regions-group">
                    ${AFFILIATE_REGIONS.map(
                      (reg) => `
                        <label class="aff-check-label">
                          <input type="checkbox" name="recruitingRegions" value="${escapeHtml(reg)}"${draft.recruitingRegions.includes(reg) ? " checked" : ""} />
                          <span>${escapeHtml(reg)}</span>
                        </label>
                      `,
                    ).join("")}
                  </div>
                </div>

                <div class="form-field is-full">
                  <label class="form-label" for="aff-typical-roles">Typical roles &amp; seniority *</label>
                  <input class="form-input" id="aff-typical-roles" name="typicalRoles" type="text" required placeholder="e.g., VP Engineering, CFO, General Counsel, Managing Director" value="${escapeHtml(draft.typicalRoles)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-network-size">Approximate candidate network size *</label>
                  <select class="form-select" id="aff-network-size" name="candidateNetworkSize" required>
                    <option value="">Select range...</option>
                    ${NETWORK_SIZE_RANGES.map(
                      (opt) => `<option value="${escapeHtml(opt)}"${draft.candidateNetworkSize === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
                    ).join("")}
                  </select>
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-client-size">Active client relationships *</label>
                  <select class="form-select" id="aff-client-size" name="clientRelationshipsSize" required>
                    <option value="">Select range...</option>
                    ${CLIENT_RELATIONSHIP_RANGES.map(
                      (opt) => `<option value="${escapeHtml(opt)}"${draft.clientRelationshipsSize === opt ? " selected" : ""}>${escapeHtml(opt)}</option>`,
                    ).join("")}
                  </select>
                </div>

                <div class="form-field is-full">
                  <label class="form-label" for="aff-website-url">Website or professional profile (optional link)</label>
                  <input class="form-input" id="aff-website-url" name="websiteUrl" type="url" placeholder="https://" value="${escapeHtml(draft.websiteUrl)}" />
                </div>

                <div class="form-field is-full">
                  <label class="form-label" for="aff-profile-doc">Optional CV or company profile (upload from device: PDF, DOC, DOCX, max 5 MB)</label>
                  <input class="form-input" id="aff-profile-doc" name="profileDoc" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
                  <p class="meta-line" id="aff-profile-doc-info" style="margin:0.35rem 0 0;"></p>
                </div>

                <div class="form-field is-full">
                  <label class="form-label" for="aff-message">How would you like to work with us? *</label>
                  <textarea class="form-textarea" id="aff-message" name="message" rows="4" required placeholder="Share your focus markets, typical mandates, and partnership goals.">${escapeHtml(draft.message)}</textarea>
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-contact-email">Your preferred email address *</label>
                  <input class="form-input" id="aff-contact-email" name="contactEmail" type="email" required value="${escapeHtml(draft.contactEmail)}" />
                </div>

                <div class="form-field">
                  <label class="form-label" for="aff-contact-phone">Your phone number (optional)</label>
                  <input class="form-input" id="aff-contact-phone" name="contactPhone" type="tel" value="${escapeHtml(draft.contactPhone)}" />
                </div>

                <div class="form-field is-full">
                  <label class="aff-check-label">
                    <input id="aff-consent" name="consentConfirmed" type="checkbox" required${draft.consentConfirmed ? " checked" : ""} />
                    <span>
                      I confirm the information provided is accurate and agree to the
                      <a href="/privacy" class="email-inline-link">Privacy Notice</a> covering review of my affiliate application. *
                    </span>
                  </label>
                </div>

                <div class="form-field is-full">
                  <label class="form-label" for="aff-signature">Typed full name signature *</label>
                  <input class="form-input" id="aff-signature" name="signature" type="text" required placeholder="Type your full legal name" value="${escapeHtml(draft.signature)}" />
                </div>
              </div>

              <div id="aff-form-error" class="form-status is-error" role="alert" hidden></div>

              <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
                <span class="meta-line" id="aff-draft-status">Draft autosaved locally</span>
                <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm" id="aff-clear-draft-btn">Clear draft</button>
                  <button type="submit" class="btn btn-primary" id="aff-submit-btn">Submit application</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  `;

  bindFormHandlers();
}

function bindFormHandlers(): void {
  const form = qs<HTMLFormElement>("#aff-application-form");
  const formHost = qs<HTMLElement>("#aff-form-host");
  const errorBox = qs<HTMLElement>("#aff-form-error");
  const submitBtn = qs<HTMLButtonElement>("#aff-submit-btn");
  const clearBtn = qs<HTMLButtonElement>("#aff-clear-draft-btn");
  const draftStatus = qs<HTMLElement>("#aff-draft-status");
  const otherWrap = qs<HTMLElement>("#aff-industry-other-wrap");
  const fileInput = qs<HTMLInputElement>("#aff-profile-doc");
  const fileInfo = qs<HTMLElement>("#aff-profile-doc-info");

  if (!form || !formHost) return;

  const showError = (msg: string): void => {
    if (!errorBox) return;
    errorBox.hidden = false;
    errorBox.textContent = msg;
    errorBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const hideError = (): void => {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";
  };

  const readValues = (): DraftState => {
    const fd = new FormData(form);
    const industries = fd.getAll("industries").map(String);
    const recruitingRegions = fd.getAll("recruitingRegions").map(String);
    return {
      fullName: String(fd.get("fullName") ?? ""),
      company: String(fd.get("company") ?? ""),
      country: String(fd.get("country") ?? ""),
      region: String(fd.get("region") ?? ""),
      yearsRecruiting: String(fd.get("yearsRecruiting") ?? ""),
      industries,
      industryOther: String(fd.get("industryOther") ?? ""),
      recruitingRegions,
      typicalRoles: String(fd.get("typicalRoles") ?? ""),
      candidateNetworkSize: String(fd.get("candidateNetworkSize") ?? ""),
      clientRelationshipsSize: String(fd.get("clientRelationshipsSize") ?? ""),
      websiteUrl: String(fd.get("websiteUrl") ?? ""),
      hearAboutUs: String(fd.get("hearAboutUs") ?? ""),
      message: String(fd.get("message") ?? ""),
      contactEmail: String(fd.get("contactEmail") ?? ""),
      contactPhone: String(fd.get("contactPhone") ?? ""),
      consentConfirmed: Boolean(qs<HTMLInputElement>("#aff-consent")?.checked),
      signature: String(fd.get("signature") ?? ""),
    };
  };

  let saveTimer = 0;
  const scheduleSave = (): void => {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const values = readValues();
      saveDraft(values);
      if (otherWrap) {
        otherWrap.hidden = !values.industries.includes("Other");
      }
      if (draftStatus) draftStatus.textContent = "Draft saved locally";
    }, 350);
  };

  form.addEventListener("input", scheduleSave);
  form.addEventListener("change", scheduleSave);

  fileInput?.addEventListener("change", async () => {
    if (!fileInfo) return;
    const file = fileInput.files?.[0];
    if (!file) {
      fileInfo.textContent = "";
      return;
    }
    const check = await validateDocumentFileBytes(file, 5 * 1024 * 1024);
    if (!check.valid) {
      fileInfo.textContent = check.error;
      fileInput.value = "";
      return;
    }
    fileInfo.textContent = `Selected: ${file.name} (${formatFileSize(file.size)})`;
  });

  clearBtn?.addEventListener("click", () => {
    clearDraft();
    form.reset();
    if (otherWrap) otherWrap.hidden = true;
    if (fileInfo) fileInfo.textContent = "";
    if (draftStatus) draftStatus.textContent = "Draft cleared";
    hideError();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideError();

    // Honeypot check
    const hp = (qs<HTMLInputElement>("#aff-website-hp")?.value ?? "").trim();
    if (hp) {
      return;
    }

    // Client-side rate limit
    try {
      const last = Number(localStorage.getItem(RATE_LIMIT_KEY) || "0");
      if (Date.now() - last < RATE_LIMIT_MS) {
        showError("Please wait a minute before submitting another application.");
        return;
      }
    } catch {
      // Ignore storage error
    }

    const v = readValues();
    if (v.fullName.trim().length < 2) return showError("Please enter your full name.");
    if (!v.company.trim()) return showError("Please enter your recruiting company or 'Independent'.");
    if (v.country.trim().length < 2) return showError("Please enter your country.");
    if (!v.region.trim()) return showError("Please enter your state or region.");
    if (!v.yearsRecruiting) return showError("Please select your years in recruiting.");
    if (v.industries.length === 0) return showError("Select at least one industry or specialty.");
    if (v.recruitingRegions.length === 0) return showError("Select at least one region you recruit in.");
    if (v.typicalRoles.trim().length < 2) return showError("Please describe typical roles and seniority.");
    if (!v.candidateNetworkSize) return showError("Please select your approximate candidate network size.");
    if (!v.clientRelationshipsSize) return showError("Please select your active client relationships range.");
    if (v.websiteUrl.trim() && !/^https?:\/\/.+/i.test(v.websiteUrl.trim())) {
      return showError("Website or profile link must start with http:// or https://");
    }
    if (!v.hearAboutUs) return showError("Please select how you heard about us.");
    if (v.message.trim().length < 5) return showError("Please share how you would like to work with us.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.contactEmail.trim())) {
      return showError("Please enter a valid contact email address.");
    }
    if (!v.consentConfirmed) return showError("Please confirm the privacy consent checkbox.");
    if (v.signature.trim().length < 2) return showError("Please enter your typed full name signature.");

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting...";
    }

    try {
      const selectedFile = fileInput?.files?.[0] ?? null;
      let uploadedDoc: Awaited<ReturnType<typeof uploadAffiliateApplicationDoc>> | null = null;
      if (selectedFile) {
        uploadedDoc = await uploadAffiliateApplicationDoc(selectedFile);
      }

      const result = await submitAffiliateApplication({
        fullName: v.fullName,
        company: v.company,
        country: v.country,
        region: v.region,
        yearsRecruiting: v.yearsRecruiting,
        industries: v.industries,
        industryOther: v.industryOther,
        recruitingRegions: v.recruitingRegions,
        typicalRoles: v.typicalRoles,
        candidateNetworkSize: v.candidateNetworkSize,
        clientRelationshipsSize: v.clientRelationshipsSize,
        websiteUrl: v.websiteUrl,
        profileDoc: uploadedDoc,
        hearAboutUs: v.hearAboutUs,
        message: v.message,
        contactEmail: v.contactEmail,
        contactPhone: v.contactPhone,
        consentConfirmed: v.consentConfirmed,
        signature: v.signature,
        website: "",
      });

      clearDraft();
      try {
        localStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
      } catch {
        // Ignore
      }

      formHost.innerHTML = `
        <div class="aff-confirm-box" role="status" aria-live="polite">
          <p class="section-kicker" style="margin:0;">Application Received</p>
          <h2 style="font-family:var(--font-serif);font-size:1.85rem;margin:0;">
            Thank you. We will review your application and respond using the details you provided.
          </h2>
          <p style="margin:0;color:var(--text-muted);line-height:1.6;">
            Please keep your reference number for your records. Accounts are created by invitation
            after approval — there is no self sign-up.
          </p>
          <div class="aff-ref-badge" aria-label="Application reference number">${escapeHtml(result.referenceNumber)}</div>
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.5rem;">
            <a href="/" class="btn btn-primary">Return home</a>
            <a href="/jobs" class="btn btn-outline">Browse open roles</a>
          </div>
        </div>
      `;
    } catch (err) {
      showError(getReadableFirebaseError(err));
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit application";
      }
    }
  });
}

onReady(async () => {
  mountHeader("affiliates");
  mountFooter();
  const deals = await fetchPublicAffiliateDeals();
  renderPage(deals);
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
});
