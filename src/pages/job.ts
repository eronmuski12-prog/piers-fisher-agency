import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { initBlurUpImages, initDynamicMedia } from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initReveal } from "../components/reveal";
import { images, renderImageHtml } from "../data/images";
import { getJobSlug } from "../data/jobs";
import {
  fetchPublicJobBySlugOrId,
  subscribePublicJobs,
} from "../lib/firestore-service";
import type { Job } from "../types";
import { escapeHtml, formatShortDate, onReady, qs } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import { getQueryParam } from "../utils/query";
import { sanitizeExternalUrl } from "../utils/security";

const COPY_ICON_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2.5"></rect>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
  </svg>`;

const CHECK_ICON_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12"></polyline>
  </svg>`;

function getSlugFromLocation(): string {
  const path = window.location.pathname.replace(/\/+$/, "");
  const match = path.match(/^\/jobs\/([^/]+)$/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return getQueryParam("slug") || getQueryParam("id") || getQueryParam("jobId") || "";
}

function renderParagraphsHtml(text: string): string {
  const paras = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paras.length === 0) return "";
  return paras
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

function renderAdditionalContentHtml(content: string): string {
  const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bulletLines = lines.filter((l) => /^[•\-–—*]\s+/.test(l));
  if (bulletLines.length >= Math.max(2, lines.length - 1)) {
    const items = lines.map((l) => l.replace(/^[•\-–—*]\s+/, "").trim()).filter(Boolean);
    return `<ul class="job-gold-list">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>`;
  }
  return renderParagraphsHtml(content);
}

function getCombinedRequirements(job: Job): string[] {
  const seen = new Set<string>();
  const combined: string[] = [];
  const pushUnique = (items?: readonly string[]): void => {
    if (!items) return;
    for (const raw of items) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(cleaned);
      }
    }
  };
  pushUnique(job.requiredExperience);
  pushUnique(job.requiredQualifications);
  pushUnique(job.requirements);
  return combined;
}

function renderHeroMedia(job: Job): string {
  const customUrl = sanitizeExternalUrl(job.jobImageUrl);
  if (customUrl) {
    return `<img src="${escapeHtml(customUrl)}" alt="${escapeHtml(job.title)} at ${escapeHtml(job.companyName ?? job.company)}" class="job-detail-hero-bg" loading="eager" decoding="async" />`;
  }
  const hasLib = Boolean(
    job.imageKey && Object.prototype.hasOwnProperty.call(images, job.imageKey),
  );
  const key = hasLib ? job.imageKey : "boardroom";
  return renderImageHtml(key, {
    className: "job-detail-hero-bg",
    lazy: false,
    blurUp: false,
    sizes: "100vw",
    widths: [800, 1280, 1920],
  });
}

function renderSimilarCard(job: Job): string {
  const slug = getJobSlug(job);
  const company = job.companyName ?? job.company;
  const customUrl = sanitizeExternalUrl(job.jobImageUrl);
  const mediaHtml = customUrl
    ? `<img src="${escapeHtml(customUrl)}" alt="${escapeHtml(job.title)}" loading="lazy" decoding="async" />`
    : renderImageHtml(
        job.imageKey && Object.prototype.hasOwnProperty.call(images, job.imageKey)
          ? job.imageKey
          : "boardroom",
        { lazy: true, sizes: "(max-width: 768px) 100vw, 33vw", widths: [480, 720] },
      );

  return `
    <article class="job-card job-similar-card">
      <a href="/jobs/${encodeURIComponent(slug)}" class="job-card-media-link" tabindex="-1" aria-hidden="true">
        <div class="job-card-media">${mediaHtml}</div>
      </a>
      <div class="job-card-body">
        <p class="meta-line">
          <span>${escapeHtml(job.industry)}</span>
          <span aria-hidden="true">&middot;</span>
          <span>${escapeHtml(job.employmentType || job.type)}</span>
        </p>
        <h3 class="job-card-title">
          <a href="/jobs/${encodeURIComponent(slug)}" class="job-card-title-link">${escapeHtml(job.title)}</a>
        </h3>
        <p class="meta-line">
          <strong>${escapeHtml(company)}</strong>
          <span aria-hidden="true">&middot;</span>
          <span>${escapeHtml(job.location)}</span>
        </p>
        <p class="job-card-salary">${escapeHtml(job.salaryDisplay || job.salaryLabel)}</p>
        <div class="job-card-actions">
          <span class="meta-line">${escapeHtml(job.workMode)}</span>
          <a href="/jobs/${encodeURIComponent(slug)}" class="btn btn-outline btn-sm">View role</a>
        </div>
      </div>
    </article>
  `;
}

function updateMetaTag(selector: string, attr: string, value: string): void {
  const el = document.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

function removeJobPostingJsonLd(): void {
  document.getElementById("job-posting-jsonld")?.remove();
}

function updateJobSeo(job: Job | null): void {
  if (!job) {
    document.title = "Role No Longer Available | Piers Fisher Agency";
    updateMetaTag('meta[name="description"]', "content", "This position is no longer available. Browse current open roles at Piers Fisher Agency.");
    updateMetaTag('meta[property="og:title"]', "content", "Role No Longer Available | Piers Fisher Agency");
    updateMetaTag('meta[property="og:description"]', "content", "Explore active mandates represented by Piers Fisher Agency.");
    removeJobPostingJsonLd();
    return;
  }

  const slug = getJobSlug(job);
  const company = job.companyName ?? job.company;
  const canonicalUrl = `https://piersfisheragency.com/jobs/${slug}`;
  const desc = (job.roleOverview || job.summary || `${job.title} at ${company} — ${job.location}`).slice(0, 160);
  const isOpen = (job.status ?? "open") === "open" && !job.archived;

  document.title = `${job.title} — ${company} | Piers Fisher Agency`;
  updateMetaTag('meta[name="description"]', "content", desc);
  updateMetaTag('link[rel="canonical"]', "href", canonicalUrl);
  updateMetaTag('meta[property="og:title"]', "content", `${job.title} — ${company}`);
  updateMetaTag('meta[property="og:description"]', "content", desc);
  updateMetaTag('meta[property="og:url"]', "content", canonicalUrl);

  removeJobPostingJsonLd();
  if (!isOpen) {
    return;
  }

  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [job.companyOverview, job.roleOverview || job.summary].filter(Boolean).join("\n\n"),
    datePosted: job.postedDate,
    employmentType: job.employmentType || job.type,
    hiringOrganization: {
      "@type": "Organization",
      name: company,
    },
    jobLocationType: job.workMode.toLowerCase().includes("remote") ? "TELECOMMUTE" : undefined,
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        addressCountry: job.region === "US" ? "US" : undefined,
      },
    },
  };
  if (job.applicationDeadline) {
    ld.validThrough = job.applicationDeadline;
  }
  if (job.salaryMin > 0 || job.salaryMax > 0) {
    ld.baseSalary = {
      "@type": "MonetaryAmount",
      currency: job.salaryCurrency || "USD",
      value: {
        "@type": "QuantitativeValue",
        minValue: job.salaryMin || undefined,
        maxValue: job.salaryMax || undefined,
        unitText: job.salaryUnit === "hour" ? "HOUR" : "YEAR",
      },
    };
  }

  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.id = "job-posting-jsonld";
  script.textContent = JSON.stringify(ld);
  document.head.appendChild(script);
}

function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function renderUnavailable(root: HTMLElement): void {
  updateJobSeo(null);
  root.innerHTML = `
    <section class="section job-unavailable-section">
      <div class="container job-unavailable-card">
        <p class="page-hero-kicker" style="color:var(--accent-dark);">Mandate Status</p>
        <h1 class="job-unavailable-title">This role is no longer available</h1>
        <p class="job-unavailable-copy">
          This position may have been filled, paused, or removed from our active board.
          Explore our current open mandates or register a confidential profile with our partners.
        </p>
        <div class="job-unavailable-actions">
          <a href="/jobs" class="btn btn-primary">Browse open roles &rarr;</a>
          <a href="/candidates#apply-section" class="btn btn-outline">Register confidential profile</a>
        </div>
      </div>
    </section>
  `;
}

function renderSummaryCardHtml(job: Job, slug: string, isOpen: boolean, copyUrl: string): string {
  const company = job.companyName ?? job.company;
  const salaryText = job.salaryDisplay || job.salaryLabel;
  return `
    <div class="job-summary-card">
      <p class="job-summary-kicker">Role Summary</p>
      <dl class="job-summary-dl">
        <div>
          <dt>Company</dt>
          <dd>${escapeHtml(company)}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>
            ${escapeHtml(job.location)}
            ${job.locationNote ? `<span class="job-summary-subnote">${escapeHtml(job.locationNote)}</span>` : ""}
          </dd>
        </div>
        <div>
          <dt>Work Mode</dt>
          <dd>${escapeHtml(job.workMode)}</dd>
        </div>
        <div>
          <dt>Employment Type</dt>
          <dd>
            ${escapeHtml(job.employmentType || job.type)}
            ${job.employmentNote ? `<span class="job-summary-subnote">${escapeHtml(job.employmentNote)}</span>` : ""}
          </dd>
        </div>
        <div>
          <dt>Compensation</dt>
          <dd class="job-summary-salary">
            ${escapeHtml(salaryText)}
            ${job.salaryNote ? `<span class="job-summary-subnote">${escapeHtml(job.salaryNote)}</span>` : ""}
          </dd>
        </div>
        <div>
          <dt>Posted</dt>
          <dd>${escapeHtml(formatShortDate(job.postedDate))}</dd>
        </div>
        ${
          job.applicationDeadline
            ? `<div><dt>Apply By</dt><dd>${escapeHtml(formatShortDate(job.applicationDeadline))}</dd></div>`
            : ""
        }
      </dl>

      <div class="job-summary-actions">
        ${
          isOpen
            ? `<a href="/apply?job=${encodeURIComponent(slug)}" class="btn btn-primary job-summary-apply">Apply for this role &rarr;</a>`
            : `<button type="button" class="btn btn-outline job-summary-apply" disabled aria-disabled="true">Position filled</button>`
        }
        <button
          type="button"
          class="job-copy-link-btn"
          data-copy-job-link="${escapeHtml(copyUrl)}"
          aria-label="Copy link to this job"
          title="Copy link"
        >
          ${COPY_ICON_SVG}
        </button>
      </div>
      <span class="sr-only" aria-live="polite" data-copy-live></span>
    </div>
  `;
}

function renderJobDetail(root: HTMLElement, job: Job): void {
  const slug = getJobSlug(job);
  const company = job.companyName ?? job.company;
  const status = job.status ?? "open";
  const isFilled = status === "filled";
  const isOpen = status === "open" && !job.archived;
  const logoUrl = sanitizeExternalUrl(job.companyLogoUrl);
  const salaryText = job.salaryDisplay || job.salaryLabel;
  const canonicalUrl = `${window.location.origin}/jobs/${encodeURIComponent(slug)}`;
  const combinedReqs = getCombinedRequirements(job);
  const urgency = job.urgency ?? "Standard";
  const urgencyCls =
    urgency === "Critical"
      ? "urgency-badge is-critical"
      : urgency === "Urgent"
        ? "urgency-badge is-urgent"
        : "urgency-badge is-standard";

  if (window.location.pathname !== `/jobs/${slug}`) {
    window.history.replaceState({}, "", `/jobs/${encodeURIComponent(slug)}`);
  }

  updateJobSeo(job);

  root.innerHTML = `
    <section class="job-detail-hero">
      ${renderHeroMedia(job)}
      <div class="job-detail-hero-scrim" aria-hidden="true"></div>
      <div class="container job-detail-hero-inner">
        <nav class="job-breadcrumb" aria-label="Breadcrumb">
          <a href="/jobs">Jobs</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${escapeHtml(job.title)}</span>
        </nav>
        <a href="/jobs" class="job-back-link">&larr; Back to all jobs</a>

        <div class="job-hero-company-row">
          ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(company)} logo" class="job-hero-logo" />` : ""}
          <span class="job-hero-company-name">${escapeHtml(company)}</span>
          <span class="job-hero-dot" aria-hidden="true">&middot;</span>
          <span class="job-hero-industry">${escapeHtml(job.industry)}</span>
        </div>

        <h1 class="job-detail-title">${escapeHtml(job.title)}</h1>

        <div class="job-detail-chips">
          <span class="job-meta-chip">${escapeHtml(job.location)}</span>
          <span class="job-meta-chip">${escapeHtml(job.workMode)}</span>
          <span class="job-meta-chip">${escapeHtml(job.employmentType || job.type)}</span>
          <span class="job-meta-chip is-accent">${escapeHtml(salaryText)}</span>
          ${isFilled ? `<span class="urgency-badge is-filled">Position filled</span>` : `<span class="${urgencyCls}">${escapeHtml(urgency)}</span>`}
          <span class="job-meta-chip is-subtle">Posted ${escapeHtml(formatShortDate(job.postedDate))}</span>
        </div>
      </div>
    </section>

    ${
      isFilled
        ? `<div class="container job-filled-banner-wrap">
            <div class="job-filled-banner" role="status">
              <strong>Position filled.</strong>
              <span>This mandate has been placed${job.filledNote ? ` — ${escapeHtml(job.filledNote)}` : "."} Browse similar open roles below or share a confidential profile for upcoming searches.</span>
              <a href="/jobs?industry=${encodeURIComponent(job.industry)}" class="btn btn-outline btn-sm">Similar open roles</a>
            </div>
          </div>`
        : ""
    }

    <section class="section job-detail-body-section">
      <div class="container job-detail-layout">
        <article class="job-detail-article">
          <div class="job-mobile-summary-slot">
            ${renderSummaryCardHtml(job, slug, isOpen, canonicalUrl)}
          </div>

          ${
            job.companyOverview
              ? `<section class="job-content-block">
                  <h2>About the company</h2>
                  <div class="job-prose">${renderParagraphsHtml(job.companyOverview)}</div>
                </section>`
              : ""
          }

          ${
            job.roleOverview || job.summary
              ? `<section class="job-content-block">
                  <h2>About the role</h2>
                  <div class="job-prose">${renderParagraphsHtml(job.roleOverview || job.summary)}</div>
                </section>`
              : ""
          }

          ${
            job.responsibilities.length > 0
              ? `<section class="job-content-block">
                  <h2>Key responsibilities</h2>
                  <ul class="job-gold-list">
                    ${job.responsibilities.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
                  </ul>
                </section>`
              : ""
          }

          ${
            combinedReqs.length > 0
              ? `<section class="job-content-block">
                  <h2>Required experience and qualifications</h2>
                  <ul class="job-gold-list">
                    ${combinedReqs.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
                  </ul>
                </section>`
              : ""
          }

          ${
            job.preferredQualifications && job.preferredQualifications.length > 0
              ? `<section class="job-content-block">
                  <h2>Preferred qualifications</h2>
                  <ul class="job-gold-list">
                    ${job.preferredQualifications.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
                  </ul>
                </section>`
              : ""
          }

          ${
            job.competenciesExpected && job.competenciesExpected.length > 0
              ? `<section class="job-content-block">
                  <h2>Competencies expected</h2>
                  <ul class="job-gold-list">
                    ${job.competenciesExpected.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
                  </ul>
                </section>`
              : ""
          }

          ${
            (job.additionalSections ?? [])
              .filter((s) => s.heading && s.content)
              .map(
                (sec) => `
                  <section class="job-content-block">
                    <h2>${escapeHtml(sec.heading)}</h2>
                    <div class="job-prose">${renderAdditionalContentHtml(sec.content)}</div>
                  </section>`,
              )
              .join("")
          }
        </article>

        <aside class="job-detail-sidebar" aria-label="Role summary and application">
          ${renderSummaryCardHtml(job, slug, isOpen, canonicalUrl)}
        </aside>
      </div>
    </section>

    <section class="job-bottom-cta-band">
      <div class="container job-bottom-cta-inner">
        <div>
          <p class="page-hero-kicker">Confidential Application</p>
          <h2 class="job-bottom-cta-title">Interested in this role?</h2>
          <p class="job-bottom-cta-sub">
            ${
              isOpen
                ? "Apply directly in a few minutes. Your credentials remain strictly confidential with our search partners."
                : "This search is filled, but we continuously advise executives on upcoming mandates in this sector."
            }
          </p>
        </div>
        <div class="job-bottom-cta-actions">
          ${
            isOpen
              ? `<a href="/apply?job=${encodeURIComponent(slug)}" class="btn btn-gold btn-lg">Apply for this role &rarr;</a>`
              : `<button type="button" class="btn btn-outline-light btn-lg" disabled aria-disabled="true">Position filled</button>`
          }
          <a href="/jobs" class="btn btn-outline-light">Browse other roles</a>
        </div>
      </div>
    </section>

    <section class="section job-similar-section" data-similar-section hidden>
      <div class="container">
        <div class="section-head" style="margin-bottom:2rem;">
          <div>
            <p class="eyebrow">Explore More</p>
            <h2 style="margin-top:0.35rem;">Similar open roles</h2>
          </div>
          <a href="/jobs?industry=${encodeURIComponent(job.industry)}" class="text-link">View all in ${escapeHtml(job.industry)} &rarr;</a>
        </div>
        <div class="jobs-grid job-similar-grid" data-similar-grid></div>
      </div>
    </section>

    ${
      isOpen
        ? `<div class="job-sticky-mobile-bar" role="region" aria-label="Apply for this role">
            <div class="job-sticky-mobile-info">
              <strong>${escapeHtml(job.title)}</strong>
              <span>${escapeHtml(salaryText)}</span>
            </div>
            <a href="/apply?job=${encodeURIComponent(slug)}" class="btn btn-primary btn-sm">Apply</a>
          </div>`
        : ""
    }
  `;

  initImageFallbacks(root);
  initBlurUpImages(root);

  root.querySelectorAll<HTMLButtonElement>("[data-copy-job-link]").forEach((btn) => {
    let resetTimer: number | undefined;
    btn.addEventListener("click", async () => {
      const url = btn.dataset.copyJobLink || window.location.href;
      await copyTextToClipboard(url);
      btn.innerHTML = CHECK_ICON_SVG;
      btn.title = "Copied";
      btn.classList.add("is-copied");
      const live = btn.closest(".job-summary-card")?.querySelector<HTMLElement>("[data-copy-live]");
      if (live) live.textContent = "Job link copied";
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.innerHTML = COPY_ICON_SVG;
        btn.title = "Copy link";
        btn.classList.remove("is-copied");
        if (live) live.textContent = "";
      }, 2000);
    });
  });

  // Load up to 3 similar open roles (same industry first, then same region)
  const unsub = subscribePublicJobs((allJobs) => {
    const similarSection = qs<HTMLElement>("[data-similar-section]", root);
    const similarGrid = qs<HTMLElement>("[data-similar-grid]", root);
    if (!similarSection || !similarGrid) return;

    const openOthers = allJobs.filter(
      (candidate) =>
        candidate.id !== job.id &&
        !candidate.archived &&
        (candidate.status ?? "open") === "open",
    );
    const sameIndustry = openOthers.filter((c) => c.industry === job.industry);
    const sameRegion = openOthers.filter(
      (c) => c.industry !== job.industry && c.region === job.region,
    );
    const picks = [...sameIndustry, ...sameRegion].slice(0, 3);

    if (picks.length === 0) {
      similarSection.hidden = true;
      return;
    }

    similarGrid.innerHTML = picks.map(renderSimilarCard).join("");
    similarSection.hidden = false;
    initImageFallbacks(similarGrid);
    initBlurUpImages(similarGrid);
    unsub();
  });
}

async function initJobDetailPage(): Promise<void> {
  const root = qs<HTMLElement>("#main-content");
  if (!root) return;

  root.innerHTML = `
    <section class="job-detail-hero is-loading">
      <div class="container job-detail-hero-inner">
        <div class="skeleton-block" style="height:18px;width:180px;border-radius:4px;opacity:0.35;"></div>
        <div class="skeleton-block" style="height:44px;width:min(680px,92%);margin-top:1rem;border-radius:6px;opacity:0.35;"></div>
        <div class="skeleton-block" style="height:26px;width:min(420px,75%);margin-top:0.85rem;border-radius:6px;opacity:0.25;"></div>
      </div>
    </section>
  `;

  const slug = getSlugFromLocation();
  if (!slug) {
    renderUnavailable(root);
    return;
  }

  const job = await fetchPublicJobBySlugOrId(slug);
  if (!job) {
    renderUnavailable(root);
    return;
  }

  renderJobDetail(root, job);
}

onReady(() => {
  mountHeader("jobs");
  mountFooter();
  void initJobDetailPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initDynamicMedia();
});
