import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { initCounters } from "../components/counter";
import {
  initDynamicMedia,
  renderMosaicWallHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { bindValidatedForm } from "../components/form-validation";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  renderReviewSnippetCardHtml,
} from "../components/reviews-ui";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
} from "../data/contact";
import { createImagePicker, renderImageHtml } from "../data/images";
import { reviews } from "../data/reviews";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import { submitMessageDoc } from "../lib/firestore-service";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam } from "../utils/query";
import { renderHoneypotFieldHtml } from "../utils/security";

const benefits = [
  {
    title: "Passive Executive Reach",
    text: "Over 78% of placed leaders were happily employed and not actively browsing public job boards when we reached out.",
    category: "offices" as const,
  },
  {
    title: "Faster Shortlists",
    text: "Receive four to six rigorously vetted finalists inside 15 to 21 business days instead of wading through stacks of resumes.",
    category: "panelInterviews" as const,
  },
  {
    title: "Verified References",
    text: "We conduct structured 360-degree referencing with former boards, direct reports, and peers before final offers go out.",
    category: "resumeReviews" as const,
  },
  {
    title: "Long-Term Retention",
    text: "Our 94% three-year executive retention rate is backed by a clear 12-month replacement guarantee and onboarding check-ins.",
    category: "handshakes" as const,
  },
];

const models = [
  {
    title: "Retained Executive Search",
    meta: "C-Suite & Board Mandates",
    description:
      "Dedicated market mapping, confidential outreach, and structured partner assessment for mission-critical leadership seats.",
    category: "whiteboards" as const,
  },
  {
    title: "Direct Permanent Hire",
    meta: "VP, Director & Principal Roles",
    description:
      "Agile direct-hire engagements for growing corporate teams seeking calibrated leaders with proven US operating experience.",
    category: "interviews" as const,
  },
  {
    title: "Interim & Advisory Deployment",
    meta: "7–10 Day Mobilization",
    description:
      "Seasoned executives stepping directly into audits, ERP implementations, integrations, or sudden leadership transitions.",
    category: "onboarding" as const,
  },
];

function renderEmployersPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker();
  const heroBg = picker.pick("panelInterviews");
  const statsBg = picker.pick("skylines");
  const parallaxBg = picker.pick("cityScenes");
  const formPhoto = picker.pick("interviews");
  const mosaic = picker.pickFromCategories(
    ["boardrooms", "handshakes", "whiteboards", "coworkingSpaces", "conferences", "training", "teamCelebrations", "mentoring"],
    8,
  );
  const marqueeA = picker.pickFromCategories(
    ["boardrooms", "handshakes", "panelInterviews", "whiteboards", "resumeReviews", "skylines"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["onboarding", "conferences", "coworkingSpaces", "training", "mentoring", "videoCalls"],
    6,
  );

  const benefitsHtml = benefits
    .map((b, idx) => {
      const asset = picker.pick(b.category);
      return `
      <article class="editorial-card" data-reveal="clip" data-reveal-delay="${idx * 60}">
        <div class="editorial-card-media">
          ${renderImageHtml(asset.id, {
            sizes: "(max-width: 768px) 100vw, 25vw",
            lightboxCaption: b.title,
            lightboxMeta: "For Employers · Piers Fisher Agency",
          })}
        </div>
        <div class="editorial-card-body">
          <h3 class="editorial-card-title">${escapeHtml(b.title)}</h3>
          <p class="editorial-card-text">${escapeHtml(b.text)}</p>
        </div>
      </article>`;
    })
    .join("");

  const modelsHtml = models
    .map((m, idx) => {
      const asset = picker.pick(m.category);
      return `
      <article class="engagement-card" data-reveal="scale" data-reveal-delay="${idx * 70}">
        <div class="engagement-card-media">
          ${renderImageHtml(asset.id, {
            sizes: "(max-width: 840px) 100vw, 33vw",
            lightboxCaption: `${m.title} — ${m.meta}`,
            lightboxMeta: "Engagement Model",
          })}
        </div>
        <span class="meta-line">${escapeHtml(m.meta)}</span>
        <h3 style="font-size:1.45rem;">${escapeHtml(m.title)}</h3>
        <p style="color:var(--text-muted);font-size:0.95rem;">${escapeHtml(m.description)}</p>
      </article>`;
    })
    .join("");

  const employerReviewsHtml = reviews
    .filter((r) => r.type === "employer")
    .slice(0, 3)
    .map(renderReviewSnippetCardHtml)
    .join("");

  root.innerHTML = `
    <section class="page-hero">
      ${renderImageHtml(heroBg.id, {
        className: "page-hero-bg",
        lazy: false,
        blurUp: false,
        sizes: "100vw",
        widths: [800, 1280, 1920],
      })}
      <div class="page-hero-scrim" aria-hidden="true"></div>
      <div class="container page-hero-content">
        <p class="page-hero-kicker">For Employers</p>
        <h1 class="page-hero-title">Hire with confidence across every leadership tier.</h1>
        <p class="page-hero-sub">
          Partner with an independent US search firm trusted by boards, private equity sponsors,
          and scaling enterprises nationwide.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Why Employers Choose Us</p>
          <h2 class="section-title">Precision search outcomes, measured in years in seat.</h2>
        </div>
        <div class="values-grid">
          ${benefitsHtml}
        </div>
      </div>
    </section>

    <section class="stats-photo-band section" aria-label="Employer search benchmarks">
      ${renderImageHtml(statsBg.id, {
        className: "stats-photo-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18" data-parallax-layer="1.15"')}
      <div class="stats-photo-scrim" aria-hidden="true"></div>
      <div class="container">
        <div class="stats-strip">
          <div class="stat-item" data-reveal>
            <span class="stat-number" data-counter="78" data-suffix="%">0</span>
            <span class="stat-label">Passive Talent</span>
            <span class="stat-detail">Not on public job boards</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="60">
            <span class="stat-number" data-counter="18" data-suffix=" days">0</span>
            <span class="stat-label">Median Shortlist</span>
            <span class="stat-detail">From kickoff to finalists</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="120">
            <span class="stat-number" data-counter="94" data-suffix="%">0</span>
            <span class="stat-label">3-Year Retention</span>
            <span class="stat-detail">Executives remaining in seat</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="180">
            <span class="stat-number" data-counter="12" data-suffix=" mo">0</span>
            <span class="stat-label">Replacement Guarantee</span>
            <span class="stat-detail">On retained mandates</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Engagement Models</p>
          <h2 class="section-title">Flexible structures aligned to urgency and role scope.</h2>
        </div>
        <div class="engagement-grid">
          ${modelsHtml}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Search Execution Archive</p>
            <h2 class="section-title">Boardrooms, briefings, and accepted offers.</h2>
          </div>
          <a href="gallery.html" class="text-link">Full gallery &rarr;</a>
        </div>
        ${renderMosaicWallHtml(mosaic, ["boardrooms", "handshakes", "whiteboards", "coworkingSpaces", "conferences", "training", "mentoring"], "employers-mosaic")}
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Employer Perspectives</p>
            <h2 class="section-title">Verified feedback from hiring boards and CEOs.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="reviews-grid">
          ${employerReviewsHtml}
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Confidential hiring advisory">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.16"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">US Practice Coverage</p>
        <h2 class="parallax-title">Every industry desk led by a dedicated operating partner.</h2>
      </div>
    </section>

    <section id="hiring-form" class="section">
      <div class="container split-grid">
        <div class="split-copy" data-reveal="left">
          <p class="section-kicker">Start a Mandate</p>
          <h2 class="section-title">Brief a senior partner directly.</h2>
          <p>
            Share a concise outline of your open position, target location, and timeline. All hiring
            requests are treated in strict confidence and routed directly to the partner leading
            your industry practice.
          </p>
          <div style="border-radius:var(--radius-sm);overflow:hidden;aspect-ratio:16/10;margin-top:0.5rem;">
            ${renderImageHtml(formPhoto.id, {
              sizes: "(max-width: 900px) 100vw, 48vw",
              lightboxCaption: "Confidential partner intake briefing",
              lightboxMeta: "Piers Fisher Agency",
            })}
          </div>
        </div>
        <div class="contact-form-panel" data-reveal="right">
          <form id="employer-hiring-form" novalidate>
            ${renderHoneypotFieldHtml("employer")}
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label for="emp-name" class="form-label">Your name *</label>
                <input id="emp-name" name="name" class="form-input" type="text" required />
                <span class="form-error" data-error-for="name" hidden></span>
              </div>
              <div class="form-field">
                <label for="emp-company" class="form-label">Company *</label>
                <input id="emp-company" name="company" class="form-input" type="text" required />
                <span class="form-error" data-error-for="company" hidden></span>
              </div>
            </div>
            <div class="form-grid form-grid-2" style="margin-top:1rem;">
              <div class="form-field">
                <label for="emp-email" class="form-label">Work email *</label>
                <input id="emp-email" name="email" class="form-input" type="email" required />
                <span class="form-error" data-error-for="email" hidden></span>
              </div>
              <div class="form-field">
                <label for="emp-phone" class="form-label">Phone</label>
                <input id="emp-phone" name="phone" class="form-input" type="tel" />
                <span class="form-error" data-error-for="phone" hidden></span>
              </div>
            </div>
            <div class="form-grid form-grid-2" style="margin-top:1rem;">
              <div class="form-field">
                <label for="emp-role" class="form-label">Role title *</label>
                <input id="emp-role" name="roleTitle" class="form-input" type="text" placeholder="e.g. Chief Financial Officer" required />
                <span class="form-error" data-error-for="roleTitle" hidden></span>
              </div>
              <div class="form-field">
                <label for="emp-model" class="form-label">Engagement type</label>
                <select id="emp-model" name="model" class="form-select">
                  <option value="Executive Search">Retained Executive Search</option>
                  <option value="Permanent Placement">Permanent Placement</option>
                  <option value="Contract Staffing">Interim / Contract Staffing</option>
                  <option value="Talent Consulting">Talent Consulting</option>
                </select>
              </div>
            </div>
            <div class="form-field" style="margin-top:1rem;">
              <label for="emp-brief" class="form-label">Role context &amp; timeline *</label>
              <textarea id="emp-brief" name="brief" class="form-textarea" placeholder="Location, compensation band (USD), reporting line, and target start date..." required></textarea>
              <span class="form-error" data-error-for="brief" hidden></span>
            </div>
            <div style="margin-top:1.25rem;">
              <button type="submit" class="btn btn-primary btn-full">Submit Hiring Request</button>
            </div>
            <p class="form-email-note">
              By submitting, you agree to our <a href="privacy.html">Privacy Notice</a>.
              Prefer email? Write to <a href="${CONTACT_MAILTO}" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
            </p>
            <div class="form-status" data-form-status role="status" aria-live="polite" hidden></div>
          </form>
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const form = qs<HTMLFormElement>("#employer-hiring-form");
  const prefLoc = getQueryParam("location");
  const prefSector = getQueryParam("sector");
  const briefEl = qs<HTMLTextAreaElement>("#emp-brief");
  if (briefEl && (prefLoc || prefSector) && !briefEl.value) {
    const parts: string[] = [];
    if (prefSector) parts.push(`Sector: ${prefSector}`);
    if (prefLoc) parts.push(`Location: ${prefLoc}`);
    briefEl.value = `${parts.join(" · ")}\n\n`;
  }
  if (form) {
    bindValidatedForm({
      form,
      rateLimitKey: "employer-form",
      rules: {
        name: { required: true, minLength: 2, label: "Your name" },
        company: { required: true, minLength: 2, label: "Company" },
        email: { required: true, email: true, label: "Work email" },
        phone: { phone: true, label: "Phone" },
        roleTitle: { required: true, minLength: 2, label: "Role title" },
        brief: { required: true, minLength: 15, label: "Role context" },
      },
      onValidSubmit: async (values) => {
        if (!isFirebaseConfigured) {
          throw new Error(getReadableFirebaseError(null));
        }
        try {
          await submitMessageDoc({
            type: "employerHiring",
            read: false,
            name: (values.name ?? "").trim(),
            email: (values.email ?? "").trim(),
            phone: (values.phone ?? "").trim(),
            company: (values.company ?? "").trim(),
            topic: "Hiring Request",
            roleTitle: (values.roleTitle ?? "").trim(),
            engagementModel: (values.model ?? "Executive Search").trim(),
            body: (values.brief ?? "").trim(),
            website: "",
            createdAt: Date.now(),
          });
        } catch (err) {
          throw new Error(getReadableFirebaseError(err));
        }
      },
      successTitle: "Hiring brief submitted.",
      successMessage:
        "Thank you. A managing partner will respond within one business day to schedule a confidential intake call.",
    });
  }
}

onReady(() => {
  mountHeader("employers");
  mountFooter();
  renderEmployersPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initCounters();
  initReveal();
  initParallax();
  initDynamicMedia();
});
