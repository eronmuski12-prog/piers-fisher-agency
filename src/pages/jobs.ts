import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initBlurUpImages,
  initDynamicMedia,
  renderLiveTickerHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { createModal } from "../components/modal";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
  CONTACT_PHONE_ARIA_LABEL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
  getJobApplicationMailto,
} from "../data/contact";
import { createImagePicker, getImage, images, renderImageHtml } from "../data/images";
import { allJobIndustries, jobs as fallbackJobs, jobTypes } from "../data/jobs";
import {
  getMergedTickerItems,
  subscribePlacements,
  subscribePublicJobs,
  subscribeSiteImages,
} from "../lib/firestore-service";
import type { Job, JobFilterState, PlacementRecord, SiteImage } from "../types";
import { escapeHtml, formatShortDate, onReady, qs } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import {
  filterAndSortJobs,
  parseJobFilterState,
  serializeJobFilterState,
} from "../utils/jobs-filter";
import { getQueryParam, updateQueryParams } from "../utils/query";
import { sanitizeExternalUrl } from "../utils/security";

const PAGE_SIZE = 6;

function renderSkeletons(count = 6): string {
  return Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-block" style="aspect-ratio:16/10;"></div>
        <div style="padding:1.35rem;display:grid;gap:0.7rem;">
          <div class="skeleton-block" style="height:14px;width:48%;border-radius:3px;"></div>
          <div class="skeleton-block" style="height:24px;width:82%;border-radius:3px;"></div>
          <div class="skeleton-block" style="height:14px;width:62%;border-radius:3px;"></div>
          <div class="skeleton-block" style="height:38px;width:100%;margin-top:0.5rem;border-radius:3px;"></div>
        </div>
      </div>`,
    )
    .join("");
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

function renderJobStatusBadge(status: Job["status"]): string {
  const s = status ?? "open";
  if (s === "filled") {
    return `<span class="urgency-badge is-filled">Position filled</span>`;
  }
  if (s === "on_hold") {
    return `<span class="urgency-badge is-on-hold">On hold</span>`;
  }
  if (s === "closed") {
    return `<span class="urgency-badge is-closed">Closed</span>`;
  }
  return "";
}

function getFallbackSiteJobImage(
  jobImages: readonly SiteImage[],
  index: number,
): SiteImage | null {
  if (jobImages.length === 0) return null;
  return jobImages[index % jobImages.length] ?? null;
}

function renderJobMediaHtml(
  job: Job,
  sizes: string,
  lazy = true,
  siteImgFallback: SiteImage | null = null,
): string {
  const customUrl = sanitizeExternalUrl(job.jobImageUrl);
  if (customUrl) {
    return `<img src="${escapeHtml(customUrl)}" alt="${escapeHtml(job.title)} at ${escapeHtml(job.companyName ?? job.company)}" loading="${lazy ? "lazy" : "eager"}" decoding="async" data-image-category="boardrooms" />`;
  }
  const hasExplicitLibraryImage = Boolean(
    job.imageKey && Object.prototype.hasOwnProperty.call(images, job.imageKey),
  );
  if (hasExplicitLibraryImage) {
    return renderImageHtml(job.imageKey, {
      lazy,
      sizes,
      widths: [480, 800, 1024],
      lightboxCaption: `${job.title} — ${job.location}`,
      lightboxMeta: `${job.companyName ?? job.company} · ${job.salaryLabel}`,
    });
  }
  if (siteImgFallback && sanitizeExternalUrl(siteImgFallback.url)) {
    return `<img src="${escapeHtml(sanitizeExternalUrl(siteImgFallback.url))}" alt="${escapeHtml(siteImgFallback.altText || `${job.title} at ${job.companyName ?? job.company}`)}" loading="${lazy ? "lazy" : "eager"}" decoding="async" data-image-category="boardrooms" />`;
  }
  return renderImageHtml("boardroom", {
    lazy,
    sizes,
    widths: [480, 800, 1024],
    lightboxCaption: `${job.title} — ${job.location}`,
    lightboxMeta: `${job.companyName ?? job.company} · ${job.salaryLabel}`,
  });
}

function renderJobCard(job: Job, index: number, jobSiteImages: readonly SiteImage[]): string {
  const company = job.companyName ?? job.company;
  const logoUrl = sanitizeExternalUrl(job.companyLogoUrl);
  const status = job.status ?? "open";
  const isFilled = status === "filled";
  const fallbackSiteImg = getFallbackSiteJobImage(jobSiteImages, index);
  return `
    <article class="job-card${isFilled ? " is-filled" : ""}" data-job-card="${escapeHtml(job.id)}">
      <div class="job-card-media">
        ${renderJobMediaHtml(job, "(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 33vw", true, fallbackSiteImg)}
        <div class="job-card-badges">
          ${isFilled ? renderJobStatusBadge(status) : renderUrgencyBadge(job.urgency)}
          ${!isFilled && job.featured ? `<span class="urgency-badge is-featured">Featured</span>` : ""}
        </div>
      </div>
      <div class="job-card-body">
        <div class="meta-line">
          ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="" class="job-company-logo" />` : ""}
          <span>${escapeHtml(job.industry)}</span>
          <span aria-hidden="true">&middot;</span>
          <span>${escapeHtml(job.employmentType ?? job.type)}</span>
        </div>
        <h2 class="job-card-title">${escapeHtml(job.title)}</h2>
        <p class="meta-line">
          <strong>${escapeHtml(company)}</strong>
          <span aria-hidden="true">&middot;</span>
          <span>${escapeHtml(job.location)}</span>
          <span aria-hidden="true">&middot;</span>
          <span>${escapeHtml(job.workMode)}</span>
        </p>
        <p class="job-card-salary">
          ${escapeHtml(job.salaryLabel)}
          ${job.salaryNote ? `<span class="job-salary-note">${escapeHtml(job.salaryNote)}</span>` : ""}
        </p>
        ${
          isFilled
            ? `
            ${job.filledNote ? `<p class="meta-line" style="margin-bottom:0.35rem;">${escapeHtml(job.filledNote)}</p>` : ""}
            <div class="job-card-actions">
              <a href="/jobs?industry=${encodeURIComponent(job.industry)}" class="text-link" data-similar-industry="${escapeHtml(job.industry)}">See similar open roles &rarr;</a>
              <div class="job-card-btn-group">
                <button type="button" class="btn btn-outline btn-sm" data-open-job="${escapeHtml(job.id)}">Details</button>
                <button type="button" class="btn btn-outline btn-sm" disabled aria-disabled="true">Position filled</button>
              </div>
            </div>`
            : `
            <div class="job-card-actions">
              <span class="meta-line">Posted ${escapeHtml(formatShortDate(job.postedDate))}</span>
              <div class="job-card-btn-group">
                <a href="${getJobApplicationMailto(job.title)}" class="job-email-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email</a>
                <button type="button" class="btn btn-primary btn-sm" data-open-job="${escapeHtml(job.id)}">View &amp; Apply</button>
              </div>
            </div>`
        }
      </div>
    </article>
  `;
}

function renderJobsPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  let liveJobs: Job[] = [];
  let livePlacements: PlacementRecord[] = [];
  let jobSiteImages: SiteImage[] = [];
  let hasLoaded = false;
  let showFilled = false;
  const directJobId = getQueryParam("jobId");
  let openedDirectJob = false;

  const picker = createImagePicker(fallbackJobs.map((j) => getImage(j.imageKey).baseUrl));
  const heroBg = picker.pick("offices");
  const tickerBg = picker.pick("cityScenes");
  const sidebarPhoto1 = picker.pick("interviews");
  const sidebarPhoto2 = picker.pick("onboarding");
  const parallaxBg = picker.pick("skylines");
  const marqueeA = picker.pickFromCategories(
    ["interviews", "panelInterviews", "handshakes", "whiteboards", "resumeReviews", "offices"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["onboarding", "teamCelebrations", "networkingEvents", "videoCalls", "remoteWork", "workshops"],
    6,
  );

  const state: JobFilterState = parseJobFilterState(window.location.search);
  let visibleCount = PAGE_SIZE;
  const modal = createModal("job-detail-modal");

  const industryOptions = allJobIndustries
    .map(
      (ind) =>
        `<option value="${escapeHtml(ind)}"${state.industry === ind ? " selected" : ""}>${escapeHtml(ind)}</option>`,
    )
    .join("");

  const typeOptions = jobTypes
    .map(
      (type) =>
        `<option value="${escapeHtml(type)}"${state.type === type ? " selected" : ""}>${escapeHtml(type)}</option>`,
    )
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
        <p class="page-hero-kicker">Open Mandates</p>
        <h1 class="page-hero-title">Current US executive and specialist opportunities.</h1>
        <p class="page-hero-sub">
          Live active mandates across finance, technology, healthcare, legal, engineering,
          and consumer leadership. All compensation listed in USD.
        </p>
      </div>
    </section>

    <div data-jobs-ticker-host>
      ${renderLiveTickerHtml(getMergedTickerItems([]), tickerBg.id)}
    </div>

    <section class="section">
      <div class="container">
        <form class="jobs-toolbar" id="jobs-filter-form" aria-label="Filter open roles">
          <div class="form-field">
            <label for="job-search" class="form-label">Search roles</label>
            <input id="job-search" class="form-input" type="search" placeholder="Title, company, keyword..." value="${escapeHtml(state.search)}" />
          </div>
          <div class="form-field">
            <label for="job-industry" class="form-label">Industry</label>
            <select id="job-industry" class="form-select">
              <option value="">All industries</option>
              ${industryOptions}
            </select>
          </div>
          <div class="form-field">
            <label for="job-location" class="form-label">Location</label>
            <select id="job-location" class="form-select">
              <option value="">All US locations</option>
            </select>
          </div>
          <div class="form-field">
            <label for="job-type" class="form-label">Role type</label>
            <select id="job-type" class="form-select">
              <option value="">All types</option>
              ${typeOptions}
            </select>
          </div>
          <div class="form-field">
            <label for="job-sort" class="form-label">Sort by</label>
            <select id="job-sort" class="form-select">
              <option value="newest"${state.sort === "newest" ? " selected" : ""}>Newest first</option>
              <option value="salary-high"${state.sort === "salary-high" ? " selected" : ""}>Salary: High to Low</option>
              <option value="salary-low"${state.sort === "salary-low" ? " selected" : ""}>Salary: Low to High</option>
              <option value="title"${state.sort === "title" ? " selected" : ""}>Title (A–Z)</option>
            </select>
          </div>
        </form>

        <div class="jobs-meta-bar">
          <p data-jobs-count>Loading live mandates...</p>
          <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;">
            <label class="jobs-toggle-label">
              <input type="checkbox" id="toggle-show-filled" />
              <span>Show recently filled</span>
            </label>
            <button type="button" class="btn btn-outline btn-sm" data-reset-filters>Reset filters</button>
          </div>
        </div>

        <div class="jobs-layout">
          <div>
            <div class="jobs-grid" data-jobs-grid aria-live="polite">
              ${renderSkeletons(6)}
            </div>

            <div class="jobs-load-more" data-load-more-wrap hidden>
              <button type="button" class="btn btn-outline" data-load-more>Load more roles</button>
            </div>
          </div>

          <aside class="jobs-sidebar" aria-label="Private registration and partner advisory">
            <div class="sidebar-photo-card" data-reveal="clip">
              ${renderImageHtml(sidebarPhoto1.id, {
                sizes: "310px",
                widths: [480, 640],
                blurUp: false,
              })}
              <div class="sidebar-photo-overlay">
                <p class="page-hero-kicker" style="margin:0;">Confidential Profile</p>
                <h3 style="color:var(--text-on-dark);font-size:1.25rem;margin:0;">Don&rsquo;t see the right seat?</h3>
                <a href="/candidates#apply-section" class="btn btn-gold btn-sm" style="align-self:flex-start;margin-top:0.25rem;">Register Profile</a>
              </div>
            </div>

            <div class="sidebar-photo-card" data-reveal="clip">
              ${renderImageHtml(sidebarPhoto2.id, {
                sizes: "310px",
                widths: [480, 640],
                blurUp: false,
              })}
              <div class="sidebar-photo-overlay">
                <p class="page-hero-kicker" style="margin:0;">Working With Us</p>
                <h3 style="color:var(--text-on-dark);font-size:1.2rem;margin:0;">Explore our dedicated reviews page</h3>
                <a href="/reviews" class="btn btn-outline-light btn-sm" style="align-self:flex-start;margin-top:0.25rem;">Visit Reviews</a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:300px;" aria-label="Hiring partnership">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Hiring a Leader?</p>
        <h2 class="parallax-title">Place a confidential brief with our US sector partners.</h2>
        <div class="hero-ctas" style="justify-content:center;">
          <a href="/employers#hiring-form" class="btn btn-gold">Start a Search</a>
          <a href="${CONTACT_PHONE_HREF}" class="btn btn-outline-light" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const searchInput = qs<HTMLInputElement>("#job-search");
  const industrySelect = qs<HTMLSelectElement>("#job-industry");
  const locationSelect = qs<HTMLSelectElement>("#job-location");
  const typeSelect = qs<HTMLSelectElement>("#job-type");
  const sortSelect = qs<HTMLSelectElement>("#job-sort");
  const grid = qs<HTMLElement>("[data-jobs-grid]");
  const countEl = qs<HTMLElement>("[data-jobs-count]");
  const loadMoreWrap = qs<HTMLElement>("[data-load-more-wrap]");
  const loadMoreBtn = qs<HTMLButtonElement>("[data-load-more]");
  const resetBtn = qs<HTMLButtonElement>("[data-reset-filters]");
  const showFilledToggle = qs<HTMLInputElement>("#toggle-show-filled");
  const tickerHost = qs<HTMLElement>("[data-jobs-ticker-host]");

  const populateLocations = (): void => {
    if (!locationSelect) return;
    const usLocs = Array.from(
      new Set(liveJobs.filter((j) => j.region === "US").map((j) => j.location)),
    ).sort();
    const intlPresets = ["Europe", "Finland", "Helsinki", "Remote (Europe)"];
    const presetLower = new Set(intlPresets.map((p) => p.toLowerCase()));
    const rawIntlLocs = Array.from(
      new Set(liveJobs.filter((j) => j.region === "International").map((j) => j.location)),
    )
      .filter((loc) => !presetLower.has(loc.toLowerCase()))
      .sort();
    const intlOptions = [
      ...intlPresets,
      ...rawIntlLocs,
    ];

    locationSelect.innerHTML = `
      <option value="">All US locations</option>
      <optgroup label="United States">
        ${usLocs.map((loc) => `<option value="${escapeHtml(loc)}"${state.location === loc ? " selected" : ""}>${escapeHtml(loc)}</option>`).join("")}
      </optgroup>
      <optgroup label="International Desks">
        <option value="__international__"${state.location === "__international__" ? " selected" : ""}>All international roles</option>
        ${intlOptions.map((loc) => `<option value="${escapeHtml(loc)}"${state.location === loc ? " selected" : ""}>${escapeHtml(loc)}</option>`).join("")}
      </optgroup>
    `;
  };

  const renderBulletSection = (title: string, items: readonly string[] | undefined): string => {
    if (!items || items.length === 0) return "";
    return `
      <div class="job-modal-section">
        <h3>${escapeHtml(title)}</h3>
        <ul class="check-list">${items.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
      </div>
    `;
  };

  const openJobModal = (job: Job): void => {
    const company = job.companyName ?? job.company;
    const status = job.status ?? "open";
    const isOpen = status === "open";
    const requiredQuals = job.requiredQualifications?.length
      ? job.requiredQualifications
      : job.requirements;
    const seenReq = new Set<string>();
    const combinedRequiredItems: string[] = [];
    for (const item of [...(job.requiredExperience ?? []), ...(requiredQuals ?? [])]) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seenReq.has(key)) {
        seenReq.add(key);
        combinedRequiredItems.push(cleaned);
      }
    }
    const roleOverviewText = (job.roleOverview || job.summary || "").trim();
    const companyOverviewText = (job.companyOverview || "").trim();
    const salaryDisplay = (job.salaryLabel || "").trim();
    const locationDisplay = (job.location || "").trim();
    const fallbackSiteImg = getFallbackSiteJobImage(jobSiteImages, 0);
    const bodyHtml = `
      <div class="job-modal-hero">
        ${renderJobMediaHtml(job, "720px", false, fallbackSiteImg)}
      </div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;margin-bottom:0.65rem;">
        ${isOpen ? renderUrgencyBadge(job.urgency) : renderJobStatusBadge(status)}
        <span class="meta-line">
          <strong>${escapeHtml(company)}</strong> &middot;
          ${escapeHtml(job.employmentType ?? job.type)}
        </span>
      </div>
      ${
        !isOpen
          ? `<div class="app-status-note" style="margin-bottom:0.9rem;">
              <strong>${status === "filled" ? "This position has been filled." : status === "on_hold" ? "This search is currently on hold." : "This position is closed."}</strong>
              ${status === "filled" && job.filledNote ? ` <span>${escapeHtml(job.filledNote)}</span>` : ""}
              ${status === "filled" && job.filledAt ? `<span class="meta-line" style="display:block;margin-top:0.2rem;">Filled ${escapeHtml(formatShortDate(new Date(job.filledAt).toISOString().slice(0, 10)))}</span>` : ""}
            </div>`
          : ""
      }
      ${job.applicationDeadline ? `<p class="meta-line" style="margin-bottom:0.85rem;">Application deadline: <strong>${escapeHtml(job.applicationDeadline)}</strong></p>` : ""}

      ${
        companyOverviewText
          ? `<div class="job-modal-section">
              <h3>Company Overview</h3>
              <p style="color:var(--text-muted);">${escapeHtml(companyOverviewText)}</p>
            </div>`
          : ""
      }

      ${
        roleOverviewText
          ? `<div class="job-modal-section">
              <h3>Role Overview</h3>
              <p style="color:var(--text-muted);">${escapeHtml(roleOverviewText)}</p>
            </div>`
          : ""
      }

      ${renderBulletSection("Key Responsibilities", job.responsibilities)}
      ${renderBulletSection("Required Experience and Qualifications", combinedRequiredItems)}
      ${renderBulletSection("Preferred Qualifications", job.preferredQualifications)}
      ${renderBulletSection("Competencies Expected", job.competenciesExpected)}

      ${
        salaryDisplay
          ? `<div class="job-modal-section">
              <h3>Salary</h3>
              <p class="job-card-salary" style="font-size:1.1rem;margin:0;">
                ${escapeHtml(salaryDisplay)}
                ${job.salaryNote ? `<span class="job-salary-note" style="display:block;font-size:0.86rem;">${escapeHtml(job.salaryNote)}</span>` : ""}
              </p>
            </div>`
          : ""
      }

      ${
        locationDisplay
          ? `<div class="job-modal-section">
              <h3>Location</h3>
              <p style="color:var(--text-muted);margin:0;">
                <strong>${escapeHtml(locationDisplay)}</strong>${job.workMode ? ` &middot; ${escapeHtml(job.workMode)}` : ""}
              </p>
            </div>`
          : ""
      }

      <div class="job-modal-apply">
        ${
          isOpen
            ? `<div class="job-card-btn-group" style="gap:0.75rem;flex-wrap:wrap;">
                <a href="/candidates?mode=job&jobId=${encodeURIComponent(job.id)}#apply-section" class="btn btn-primary">Apply for This Position &rarr;</a>
                <a href="${getJobApplicationMailto(job.title)}" class="btn btn-outline" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Apply by email</a>
              </div>
              <p class="form-email-note" style="margin-top:0.85rem;">
                Prefer email? Write to <a href="${getJobApplicationMailto(job.title)}" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
                Protected under our <a href="/privacy">Privacy Notice</a>.
              </p>`
            : `<div class="job-card-btn-group" style="gap:0.75rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline" disabled aria-disabled="true">${status === "filled" ? "Position filled" : status === "on_hold" ? "Search on hold" : "Position closed"}</button>
                <a href="/jobs?industry=${encodeURIComponent(job.industry)}" class="btn btn-primary" data-modal-similar="${escapeHtml(job.industry)}">See similar open roles &rarr;</a>
              </div>
              <p class="form-email-note" style="margin-top:0.85rem;">
                Explore similar roles or <a href="/candidates#apply-section">share a confidential profile</a> for upcoming mandates.
              </p>`
        }
      </div>
    `;

    modal.open(job.title, bodyHtml, (bodyEl) => {
      initImageFallbacks(bodyEl);
      initBlurUpImages(bodyEl);
      bodyEl.querySelector<HTMLAnchorElement>("[data-modal-similar]")?.addEventListener("click", (e) => {
        const ind = (e.currentTarget as HTMLAnchorElement).dataset.modalSimilar ?? "";
        if (!ind) return;
        e.preventDefault();
        state.industry = ind;
        showFilled = false;
        if (industrySelect) industrySelect.value = ind;
        if (showFilledToggle) showFilledToggle.checked = false;
        visibleCount = PAGE_SIZE;
        modal.close();
        renderList();
      });
    });
  };

  const renderList = (): void => {
    if (!grid || !countEl || !loadMoreWrap || !hasLoaded) {
      return;
    }

    updateQueryParams(serializeJobFilterState(state));
    const visibleJobs = liveJobs.filter((j) => {
      if (j.archived) return false;
      const status = j.status ?? "open";
      if (status === "open") return true;
      if (status === "filled") return showFilled;
      return false;
    });
    const matches = filterAndSortJobs(visibleJobs, state);
    const slice = matches.slice(0, visibleCount);
    const scopeLabel = !state.location
      ? showFilled ? "open & recently filled US roles" : "open US roles"
      : state.location === "__international__"
        ? "international roles"
        : `roles in ${state.location}`;

    const filledCount = liveJobs.filter((j) => !j.archived && j.status === "filled").length;
    if (showFilledToggle) {
      const labelSpan = showFilledToggle.closest("label")?.querySelector("span");
      if (labelSpan) {
        labelSpan.textContent = filledCount > 0 ? `Show recently filled (${filledCount})` : "Show recently filled";
      }
    }

    countEl.textContent = `Showing ${slice.length} of ${matches.length} ${scopeLabel}`;

    if (matches.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h2 style="font-size:1.5rem;">No matching roles found</h2>
          <p style="color:var(--text-muted);max-width:44ch;">
            Try clearing a filter or broadening your search term to view active mandates.
          </p>
          <button type="button" class="btn btn-primary btn-sm" data-empty-reset>Show all US roles</button>
        </div>
      `;
      grid.querySelector("[data-empty-reset]")?.addEventListener("click", resetFilters);
      loadMoreWrap.hidden = true;
      return;
    }

    grid.innerHTML = slice.map((job, idx) => renderJobCard(job, idx, jobSiteImages)).join("");
    loadMoreWrap.hidden = visibleCount >= matches.length;
    initImageFallbacks(grid);
    initBlurUpImages(grid);

    grid.querySelectorAll<HTMLButtonElement>("[data-open-job]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const jobId = btn.dataset.openJob;
        const found = liveJobs.find((j) => j.id === jobId);
        if (found) {
          openJobModal(found);
        }
      });
    });

    grid.querySelectorAll<HTMLAnchorElement>("[data-similar-industry]").forEach((link) => {
      link.addEventListener("click", (e) => {
        const ind = link.dataset.similarIndustry ?? "";
        if (!ind) return;
        e.preventDefault();
        state.industry = ind;
        showFilled = false;
        if (industrySelect) industrySelect.value = ind;
        if (showFilledToggle) showFilledToggle.checked = false;
        visibleCount = PAGE_SIZE;
        renderList();
      });
    });
  };

  const resetFilters = (): void => {
    state.search = "";
    state.industry = "";
    state.location = "";
    state.type = "";
    state.sort = "newest";
    visibleCount = PAGE_SIZE;

    if (searchInput) searchInput.value = "";
    if (industrySelect) industrySelect.value = "";
    if (locationSelect) locationSelect.value = "";
    if (typeSelect) typeSelect.value = "";
    if (sortSelect) sortSelect.value = "newest";
    renderList();
  };

  searchInput?.addEventListener("input", () => {
    state.search = searchInput.value;
    visibleCount = PAGE_SIZE;
    renderList();
  });
  industrySelect?.addEventListener("change", () => {
    state.industry = industrySelect.value;
    visibleCount = PAGE_SIZE;
    renderList();
  });
  locationSelect?.addEventListener("change", () => {
    state.location = locationSelect.value;
    visibleCount = PAGE_SIZE;
    renderList();
  });
  typeSelect?.addEventListener("change", () => {
    state.type = typeSelect.value;
    visibleCount = PAGE_SIZE;
    renderList();
  });
  sortSelect?.addEventListener("change", () => {
    const val = sortSelect.value;
    state.sort =
      val === "salary-high" || val === "salary-low" || val === "title" ? val : "newest";
    renderList();
  });
  loadMoreBtn?.addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderList();
  });
  showFilledToggle?.addEventListener("change", () => {
    showFilled = showFilledToggle.checked;
    visibleCount = PAGE_SIZE;
    renderList();
  });
  resetBtn?.addEventListener("click", resetFilters);

  subscribePublicJobs((items) => {
    liveJobs = items;
    hasLoaded = true;
    populateLocations();
    renderList();
    if (directJobId && !openedDirectJob) {
      const target = liveJobs.find((j) => j.id === directJobId);
      if (target) {
        openedDirectJob = true;
        openJobModal(target);
      }
    }
  });

  subscribeSiteImages((images) => {
    jobSiteImages = images.filter(
      (img) => img.active && Boolean(img.url) && img.category === "jobs",
    );
    if (hasLoaded) {
      renderList();
    }
  });

  subscribePlacements((items) => {
    livePlacements = items;
    if (tickerHost) {
      tickerHost.innerHTML = renderLiveTickerHtml(
        getMergedTickerItems(livePlacements),
        tickerBg.id,
      );
      initImageFallbacks(tickerHost);
    }
  });
}

onReady(() => {
  mountHeader("jobs");
  mountFooter();
  renderJobsPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
