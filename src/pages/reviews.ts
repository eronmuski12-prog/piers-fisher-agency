import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { initDynamicMedia, renderPhotoMarqueeHtml } from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  renderReviewCardHtml,
  renderReviewSummaryHtml,
} from "../components/reviews-ui";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
  CONTACT_PHONE_ARIA_LABEL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
} from "../data/contact";
import { createImagePicker, renderImageHtml } from "../data/images";
import {
  filterAndSortReviews,
  formatReviewerDisplayName,
  getReviewSummary,
  REVIEW_PHOTO_MAX_BYTES,
  REVIEW_TEXT_MAX,
  REVIEW_TEXT_MIN,
  type ReviewFilterState,
  type ReviewSort,
  validateReviewSubmission,
} from "../data/reviews";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import {
  submitPublicReviewDoc,
  subscribeApprovedReviews,
  subscribeSiteContent,
  uploadReviewPhotoFile,
} from "../lib/firestore-service";
import type { Review, ReviewDisplayPref, ReviewType } from "../types";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam, updateQueryParams } from "../utils/query";
import { renderHoneypotFieldHtml } from "../utils/security";

const PAGE_SIZE = 12;
const RATE_LIMIT_KEY = "pfa_review_last_submit";
const RATE_LIMIT_MS = 60_000;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function parseReviewFiltersFromUrl(): ReviewFilterState {
  const rawType = getQueryParam("type");
  const type: "all" | ReviewType =
    rawType === "employer" || rawType === "candidate" ? rawType : "all";

  const rawRating = getQueryParam("rating");
  const rating: "all" | "5" | "4" | "3" | "2" | "1" =
    rawRating === "5" ||
    rawRating === "4" ||
    rawRating === "3" ||
    rawRating === "2" ||
    rawRating === "1"
      ? rawRating
      : "all";

  const rawSort = getQueryParam("sort");
  const sort: ReviewSort =
    rawSort === "highest" || rawSort === "lowest" ? rawSort : "newest";

  return {
    search: getQueryParam("q"),
    type,
    rating,
    sort,
  };
}

function cropImageToSquareBlob(file: File, size = 400): Promise<{ blob: Blob; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That image could not be decoded. Try a JPG, PNG, or WebP file."));
      img.onload = () => {
        const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        if (minSide <= 0) {
          reject(new Error("Invalid image dimensions."));
          return;
        }
        const sx = Math.round(((img.naturalWidth || img.width) - minSide) / 2);
        const sy = Math.round(((img.naturalHeight || img.height) - minSide) / 2);
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas cropping is unavailable in this browser."));
          return;
        }
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Could not prepare cropped image."));
              return;
            }
            resolve({ blob, previewUrl: canvas.toDataURL(outputType, 0.88) });
          },
          outputType,
          0.88,
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function renderReviewsPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker();
  const heroAsset = picker.pick("conferences");
  const pillarImgs = [
    picker.pick("offices"),
    picker.pick("panelInterviews"),
    picker.pick("onboarding"),
    picker.pick("handshakes"),
  ];
  const interBandImgs = [
    picker.pick("skylines"),
    picker.pick("boardrooms"),
    picker.pick("coworkingSpaces"),
  ];
  const marqueeA = picker.pickFromCategories(
    ["handshakes", "boardrooms", "onboarding", "coworkingSpaces", "skylines", "mentoring"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["teamCelebrations", "panelInterviews", "training", "candidatesAtLaptops", "conferences", "interviews"],
    6,
  );

  const pillars = [
    {
      title: "Confidential by default",
      text: "Every conversation and background stays private until you explicitly approve a next step.",
      img: pillarImgs[0],
    },
    {
      title: "We keep our word on timelines",
      text: "Clear milestones, honest updates, and prompt follow-through at every stage of a search.",
      img: pillarImgs[1],
    },
    {
      title: "Dream roles found",
      text: "Guiding accomplished leaders into positions aligned with their scope, values, and future.",
      img: pillarImgs[2],
    },
    {
      title: "Right-fit candidates delivered",
      text: "Connecting hiring boards and teams with thoroughly vetted professionals built to endure.",
      img: pillarImgs[3],
    },
  ];

  const pillarsHtml = pillars
    .map(
      (pillar, idx) => `
      <article class="review-pillar-card" data-reveal="clip" data-reveal-delay="${idx * 60}">
        <div class="review-pillar-media">
          ${renderImageHtml(pillar.img.id, {
            sizes: "(max-width: 720px) 100vw, (max-width: 1080px) 50vw, 25vw",
            widths: [480, 760],
          })}
        </div>
        <div class="review-pillar-body">
          <h3>${escapeHtml(pillar.title)}</h3>
          <p>${escapeHtml(pillar.text)}</p>
        </div>
      </article>`,
    )
    .join("");

  let allReviews: Review[] = [];
  let hasLoaded = false;
  let reviewsOpen = true;
  const state = parseReviewFiltersFromUrl();
  let visibleCount = PAGE_SIZE;

  let selectedRating = 0;
  let selectedPhotoBlob: Blob | null = null;
  let selectedPhotoName = "";
  let selectedPhotoPreview = "";

  root.innerHTML = `
    <section class="page-hero reviews-hero">
      ${renderImageHtml(heroAsset.id, {
        className: "page-hero-bg",
        lazy: false,
        blurUp: false,
        sizes: "100vw",
        widths: [800, 1280, 1920],
      })}
      <div class="page-hero-scrim" aria-hidden="true"></div>
      <div class="container page-hero-content">
        <p class="page-hero-kicker">Client &amp; Candidate Reviews</p>
        <h1 class="page-hero-title">Welcome. See what it is like to work with us.</h1>
        <p class="page-hero-sub">
          Candidates and employers who have worked with Piers Fisher Agency share, in their own words,
          how we handled confidentiality, kept to the timelines we promised, and matched people with
          roles and teams that fit.
        </p>
        <div class="hero-ctas" style="margin-top:1.35rem;">
          <a href="#reviews-wall-section" class="btn btn-gold" data-scroll-to="reviews-wall-section">Read reviews</a>
          <a href="#write-review-section" class="btn btn-outline-light" data-scroll-to="write-review-section">Write a review</a>
        </div>
      </div>
    </section>

    <section class="section" aria-label="Our commitments">
      <div class="container">
        <div class="review-pillars-grid">
          ${pillarsHtml}
        </div>
      </div>
    </section>

    <section id="reviews-wall-section" class="section section-alt">
      <div class="container">
        <div data-reviews-summary-host></div>

        <div class="jobs-toolbar" style="grid-template-columns:repeat(auto-fit,minmax(175px,1fr));" role="group" aria-label="Filter and search reviews">
          <div class="form-field">
            <label class="form-label" for="rev-search">Search</label>
            <input id="rev-search" class="form-input" type="search" placeholder="Name, company, keyword..." value="${escapeHtml(state.search)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rev-type">Reviewer type</label>
            <select id="rev-type" class="form-select">
              <option value="all"${state.type === "all" ? " selected" : ""}>All reviewers</option>
              <option value="candidate"${state.type === "candidate" ? " selected" : ""}>Candidates</option>
              <option value="employer"${state.type === "employer" ? " selected" : ""}>Employers</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rev-rating">Star rating</label>
            <select id="rev-rating" class="form-select">
              <option value="all"${state.rating === "all" ? " selected" : ""}>All ratings</option>
              <option value="5"${state.rating === "5" ? " selected" : ""}>5 stars</option>
              <option value="4"${state.rating === "4" ? " selected" : ""}>4 stars</option>
              <option value="3"${state.rating === "3" ? " selected" : ""}>3 stars</option>
              <option value="2"${state.rating === "2" ? " selected" : ""}>2 stars</option>
              <option value="1"${state.rating === "1" ? " selected" : ""}>1 star</option>
            </select>
          </div>
          <div class="form-field">
            <label class="form-label" for="rev-sort">Sort by</label>
            <select id="rev-sort" class="form-select">
              <option value="newest"${state.sort === "newest" ? " selected" : ""}>Newest</option>
              <option value="highest"${state.sort === "highest" ? " selected" : ""}>Highest rated</option>
              <option value="lowest"${state.sort === "lowest" ? " selected" : ""}>Lowest rated</option>
            </select>
          </div>
        </div>

        <div class="jobs-meta-bar">
          <p data-reviews-count aria-live="polite">Loading reviews...</p>
          <button type="button" class="btn btn-outline btn-sm" data-reviews-reset>Reset filters</button>
        </div>

        <div data-reviews-wall-host></div>

        <div class="reviews-load-more" data-reviews-load-wrap hidden>
          <button type="button" class="btn btn-outline" data-reviews-load-more>Load more reviews</button>
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:260px;" aria-label="Piers Fisher Agency partnership">
      ${renderImageHtml(interBandImgs[0].id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.16"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Direct Partnership</p>
        <h2 class="parallax-title">Every review submitted here is read by our partners before publication.</h2>
        <div class="hero-ctas" style="justify-content:center;margin-top:0.5rem;">
          <a href="#write-review-section" class="btn btn-gold" data-scroll-to="write-review-section">Write a review</a>
          <a href="${CONTACT_PHONE_HREF}" class="btn btn-outline-light" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
        </div>
      </div>
    </section>

    <section id="write-review-section" class="section">
      <div class="container">
        <div class="review-form-layout">
          <div class="review-form-intro" data-reveal="left">
            <p class="section-kicker">Share Your Experience</p>
            <h2 class="section-title">Write a review</h2>
            <p style="color:var(--text-muted);">
              Whether we placed you in a new role or partnered with your team to fill a critical seat,
              your honest perspective helps future candidates and employers know what to expect.
            </p>
            <div class="review-form-side-photo">
              ${renderImageHtml(interBandImgs[1].id, {
                sizes: "(max-width: 960px) 100vw, 420px",
              })}
            </div>
            <p class="meta-line">
              Questions? Call <a href="${CONTACT_PHONE_HREF}" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
              or write to <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
            </p>
          </div>

          <div class="contact-form-panel" data-review-form-host data-reveal="right"></div>
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>

    <a href="#write-review-section" class="sticky-review-btn" data-sticky-review-btn data-scroll-to="write-review-section" aria-label="Jump to write a review form">
      Write a review
    </a>
  `;

  root.querySelectorAll<HTMLAnchorElement>("[data-scroll-to]").forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetId = link.dataset.scrollTo;
      if (!targetId) return;
      const el = document.getElementById(targetId);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  const wallHost = qs<HTMLElement>("[data-reviews-wall-host]");
  const countEl = qs<HTMLElement>("[data-reviews-count]");
  const loadWrap = qs<HTMLElement>("[data-reviews-load-wrap]");
  const loadMoreBtn = qs<HTMLButtonElement>("[data-reviews-load-more]");
  const summaryHost = qs<HTMLElement>("[data-reviews-summary-host]");
  const searchEl = qs<HTMLInputElement>("#rev-search");
  const typeEl = qs<HTMLSelectElement>("#rev-type");
  const ratingEl = qs<HTMLSelectElement>("#rev-rating");
  const sortEl = qs<HTMLSelectElement>("#rev-sort");
  const resetBtn = qs<HTMLButtonElement>("[data-reviews-reset]");
  const formHost = qs<HTMLElement>("[data-review-form-host]");

  const syncUrl = (): void => {
    updateQueryParams({
      q: state.search.trim(),
      type: state.type === "all" ? "" : state.type,
      rating: state.rating === "all" ? "" : state.rating,
      sort: state.sort === "newest" ? "" : state.sort,
    });
  };

  const resetFilters = (): void => {
    state.search = "";
    state.type = "all";
    state.rating = "all";
    state.sort = "newest";
    visibleCount = PAGE_SIZE;

    if (searchEl) searchEl.value = "";
    if (typeEl) typeEl.value = "all";
    if (ratingEl) ratingEl.value = "all";
    if (sortEl) sortEl.value = "newest";
    renderWall();
  };

  const renderPhotoDividerHtml = (imgIdx: number): string => {
    const asset = interBandImgs[imgIdx % interBandImgs.length];
    return `
      <figure class="reviews-inline-photo" data-reveal="clip">
        ${renderImageHtml(asset.id, {
          sizes: "(max-width: 1080px) 100vw, 1180px",
          widths: [640, 1024, 1400],
        })}
      </figure>
    `;
  };

  const renderWall = (): void => {
    if (!wallHost || !countEl || !loadWrap) return;

    if (summaryHost) {
      summaryHost.innerHTML = renderReviewSummaryHtml(getReviewSummary(allReviews));
    }

    syncUrl();

    if (!hasLoaded) {
      countEl.textContent = "Loading reviews...";
      loadWrap.hidden = true;
      return;
    }

    if (allReviews.length === 0) {
      countEl.textContent = "Showing 0 of 0 reviews";
      wallHost.innerHTML = `
        <div class="empty-state">
          <h2 style="font-size:1.5rem;">Be the first to share your experience</h2>
          <p style="color:var(--text-muted);max-width:48ch;">
            We are inviting candidates and employers we have partnered with to share their thoughts here.
            Every submission is reviewed by our team before publishing.
          </p>
          <a href="#write-review-section" class="btn btn-primary btn-sm" data-empty-write-btn>Write a review</a>
        </div>`;
      wallHost.querySelector<HTMLAnchorElement>("[data-empty-write-btn]")?.addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("write-review-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      loadWrap.hidden = true;
      return;
    }

    const matches = filterAndSortReviews(allReviews, state);
    const slice = matches.slice(0, visibleCount);
    countEl.textContent = `Showing ${slice.length} of ${matches.length} ${matches.length === 1 ? "review" : "reviews"}`;

    if (matches.length === 0) {
      wallHost.innerHTML = `
        <div class="empty-state">
          <h2 style="font-size:1.45rem;">No reviews match those filters</h2>
          <p style="color:var(--text-muted);max-width:44ch;">
            Try clearing your search term or resetting filters to view all ${allReviews.length} ${allReviews.length === 1 ? "review" : "reviews"}.
          </p>
          <button type="button" class="btn btn-primary btn-sm" data-empty-reset>Reset filters</button>
        </div>`;
      wallHost.querySelector("[data-empty-reset]")?.addEventListener("click", resetFilters);
      loadWrap.hidden = true;
      return;
    }

    // Group into batches of 12 with calm photo dividers between groups for long walls
    const chunks: string[] = [];
    for (let i = 0; i < slice.length; i += PAGE_SIZE) {
      const group = slice.slice(i, i + PAGE_SIZE);
      chunks.push(`<div class="reviews-masonry">${group.map(renderReviewCardHtml).join("")}</div>`);
      if (i + PAGE_SIZE < slice.length) {
        chunks.push(renderPhotoDividerHtml(Math.floor(i / PAGE_SIZE) + 1));
      }
    }
    wallHost.innerHTML = chunks.join("");
    initReveal(wallHost);

    loadWrap.hidden = visibleCount >= matches.length;
    if (!loadWrap.hidden && loadMoreBtn) {
      const remaining = matches.length - slice.length;
      loadMoreBtn.textContent = `Load more reviews (${remaining} remaining)`;
    }
  };

  const renderReviewForm = (): void => {
    if (!formHost) return;
    if (!reviewsOpen) {
      formHost.innerHTML = `
        <div class="empty-state" style="padding-block:2.5rem;">
          <h3 style="font-size:1.35rem;">New review submissions are currently paused</h3>
          <p style="color:var(--text-muted);max-width:44ch;">
            Thank you for thinking of us. You are always welcome to reach out directly at
            <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
          </p>
        </div>`;
      return;
    }

    formHost.innerHTML = `
      <form id="write-review-form" novalidate>
        ${renderHoneypotFieldHtml("review")}

        <div class="form-grid form-grid-2">
          <div class="form-field">
            <label for="rev-f-name" class="form-label">Full name *</label>
            <input id="rev-f-name" name="name" class="form-input" type="text" maxlength="120" required />
            <span class="form-error" data-error-for="name" hidden></span>
          </div>
          <div class="form-field">
            <label for="rev-f-display" class="form-label">Display my name as</label>
            <select id="rev-f-display" name="displayPref" class="form-select">
              <option value="full">Full name</option>
              <option value="first_initial">First name and last initial</option>
              <option value="initials">Initials only</option>
            </select>
            <span class="meta-line" data-display-preview style="margin-top:0.2rem;"></span>
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-top:1rem;">
          <div class="form-field">
            <span class="form-label" id="rev-type-group-label">I am a *</span>
            <div class="review-type-radios" role="radiogroup" aria-labelledby="rev-type-group-label">
              <label class="review-radio-pill">
                <input type="radio" name="type" value="candidate" checked />
                <span>Candidate</span>
              </label>
              <label class="review-radio-pill">
                <input type="radio" name="type" value="employer" />
                <span>Employer</span>
              </label>
            </div>
            <span class="form-error" data-error-for="type" hidden></span>
          </div>

          <div class="form-field">
            <span class="form-label" id="rev-rating-group-label">Star rating *</span>
            <div class="review-star-picker" role="radiogroup" aria-labelledby="rev-rating-group-label">
              ${[1, 2, 3, 4, 5]
                .map(
                  (num) => `
                <button type="button" class="review-star-btn" data-star-pick="${num}" role="radio" aria-checked="false" aria-label="${num} ${num === 1 ? "star" : "stars"}">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </button>`,
                )
                .join("")}
            </div>
            <span class="meta-line" data-rating-label>Select 1 to 5 stars</span>
            <span class="form-error" data-error-for="rating" hidden></span>
          </div>
        </div>

        <div class="form-grid form-grid-2" style="margin-top:1rem;">
          <div class="form-field">
            <label for="rev-f-jobtitle" class="form-label">Job title (optional)</label>
            <input id="rev-f-jobtitle" name="jobTitle" class="form-input" type="text" maxlength="120" />
          </div>
          <div class="form-field">
            <label for="rev-f-company" class="form-label">Company (optional)</label>
            <input id="rev-f-company" name="company" class="form-input" type="text" maxlength="120" />
          </div>
        </div>

        <div class="form-field" style="margin-top:1rem;">
          <label for="rev-f-title" class="form-label">Review title (optional)</label>
          <input id="rev-f-title" name="title" class="form-input" type="text" maxlength="120" placeholder="A brief headline for your experience" />
          <span class="form-error" data-error-for="title" hidden></span>
        </div>

        <div class="form-field" style="margin-top:1rem;">
          <label for="rev-f-text" class="form-label">Your experience *</label>
          <textarea id="rev-f-text" name="text" class="form-textarea" rows="5" minlength="${REVIEW_TEXT_MIN}" maxlength="${REVIEW_TEXT_MAX}" placeholder="Share how we handled confidentiality, timelines, communication, and fit..." required></textarea>
          <div class="review-char-meta">
            <span class="form-error" data-error-for="text" hidden></span>
            <span class="meta-line tabular" data-char-counter>0 / ${REVIEW_TEXT_MAX.toLocaleString("en-US")} (min ${REVIEW_TEXT_MIN})</span>
          </div>
        </div>

        <div class="form-field" style="margin-top:1rem;">
          <label class="form-label" for="rev-f-photo">Your photo (optional &middot; JPG, PNG, or WebP, max 3 MB)</label>
          <div class="review-photo-dropzone" data-photo-dropzone>
            <input id="rev-f-photo" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" />
            <div data-photo-empty-state class="review-photo-empty">
              <p>Drag and drop a photo here, or <label for="rev-f-photo" class="review-photo-browse">choose a file</label>.</p>
              <span class="meta-line">Photos are automatically cropped to a square. If skipped, we show your initials.</span>
            </div>
            <div data-photo-preview-state class="review-photo-preview" hidden>
              <img data-photo-preview-img alt="Cropped reviewer photo preview" width="80" height="80" />
              <div class="review-photo-preview-meta">
                <strong data-photo-preview-name></strong>
                <span class="meta-line">Cropped square preview</span>
                <button type="button" class="btn btn-outline btn-xs" data-photo-remove>Remove photo</button>
              </div>
            </div>
            <div class="review-upload-progress" data-upload-progress-wrap hidden>
              <div class="review-upload-progress-bar" data-upload-progress-bar></div>
            </div>
          </div>
          <span class="form-error" data-error-for="photo" hidden></span>
        </div>

        <div class="form-field" style="margin-top:1rem;">
          <label for="rev-f-email" class="form-label">Email (optional &middot; kept strictly private, never shown publicly)</label>
          <input id="rev-f-email" name="email" class="form-input" type="email" maxlength="200" autocomplete="email" />
          <span class="form-error" data-error-for="email" hidden></span>
        </div>

        <label class="review-consent-label" style="margin-top:1rem;">
          <input type="checkbox" name="consent" id="rev-f-consent" required />
          <span>I agree to publish this review, with my chosen name and photo, on the Piers Fisher Agency website. Read our <a href="/privacy">Privacy Notice</a>.</span>
        </label>
        <span class="form-error" data-error-for="consent" hidden></span>

        <div style="margin-top:1.35rem;">
          <button type="submit" class="btn btn-primary btn-full" id="review-submit-btn">Submit review</button>
        </div>
        <div class="form-status" data-review-form-status role="status" aria-live="polite" hidden></div>
      </form>
    `;

    bindReviewFormEvents();
  };

  const bindReviewFormEvents = (): void => {
    const form = qs<HTMLFormElement>("#write-review-form");
    if (!form) return;

    const nameEl = qs<HTMLInputElement>("#rev-f-name", form);
    const displayEl = qs<HTMLSelectElement>("#rev-f-display", form);
    const displayPreview = qs<HTMLElement>("[data-display-preview]", form);
    const textEl = qs<HTMLTextAreaElement>("#rev-f-text", form);
    const charCounter = qs<HTMLElement>("[data-char-counter]", form);
    const ratingLabel = qs<HTMLElement>("[data-rating-label]", form);
    const starButtons = Array.from(form.querySelectorAll<HTMLButtonElement>("[data-star-pick]"));
    const statusBox = qs<HTMLElement>("[data-review-form-status]", form);
    const submitBtn = qs<HTMLButtonElement>("#review-submit-btn", form);

    const dropzone = qs<HTMLElement>("[data-photo-dropzone]", form);
    const fileInput = qs<HTMLInputElement>("#rev-f-photo", form);
    const photoEmpty = qs<HTMLElement>("[data-photo-empty-state]", form);
    const photoPreviewWrap = qs<HTMLElement>("[data-photo-preview-state]", form);
    const photoPreviewImg = qs<HTMLImageElement>("[data-photo-preview-img]", form);
    const photoPreviewName = qs<HTMLElement>("[data-photo-preview-name]", form);
    const photoRemoveBtn = qs<HTMLButtonElement>("[data-photo-remove]", form);
    const progressWrap = qs<HTMLElement>("[data-upload-progress-wrap]", form);
    const progressBar = qs<HTMLElement>("[data-upload-progress-bar]", form);

    const setFieldError = (field: string, message: string): void => {
      const el = form.querySelector<HTMLElement>(`[data-error-for="${field}"]`);
      if (!el) return;
      el.textContent = message;
      el.hidden = !message;
    };

    const clearAllErrors = (): void => {
      form.querySelectorAll<HTMLElement>("[data-error-for]").forEach((el) => {
        el.textContent = "";
        el.hidden = true;
      });
      if (statusBox) {
        statusBox.textContent = "";
        statusBox.hidden = true;
        statusBox.className = "form-status";
      }
    };

    const showStatus = (kind: "error" | "success", text: string): void => {
      if (!statusBox) return;
      statusBox.textContent = text;
      statusBox.className = `form-status is-${kind}`;
      statusBox.setAttribute("role", kind === "error" ? "alert" : "status");
      statusBox.hidden = false;
    };

    const syncDisplayPreview = (): void => {
      if (!displayPreview || !nameEl || !displayEl) return;
      const val = nameEl.value.trim();
      const pref = (displayEl.value as ReviewDisplayPref) || "full";
      displayPreview.textContent = val
        ? `Shown as: ${formatReviewerDisplayName(val, pref)}`
        : "";
    };
    nameEl?.addEventListener("input", syncDisplayPreview);
    displayEl?.addEventListener("change", syncDisplayPreview);

    const syncChars = (): void => {
      if (!charCounter || !textEl) return;
      const len = textEl.value.trim().length;
      charCounter.textContent = `${len.toLocaleString("en-US")} / ${REVIEW_TEXT_MAX.toLocaleString("en-US")} (min ${REVIEW_TEXT_MIN})`;
      charCounter.classList.toggle("is-ok", len >= REVIEW_TEXT_MIN && len <= REVIEW_TEXT_MAX);
    };
    textEl?.addEventListener("input", syncChars);
    syncChars();

    const setRating = (value: number): void => {
      selectedRating = value;
      starButtons.forEach((btn) => {
        const btnVal = Number(btn.dataset.starPick);
        const active = btnVal <= value;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-checked", String(btnVal === value));
        const poly = btn.querySelector("polygon");
        if (poly) poly.setAttribute("fill", active ? "currentColor" : "none");
      });
      if (ratingLabel) {
        const labels = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
        ratingLabel.textContent = value > 0 ? `${value} out of 5 — ${labels[value]}` : "Select 1 to 5 stars";
      }
      setFieldError("rating", "");
    };

    starButtons.forEach((btn, idx) => {
      btn.addEventListener("click", () => setRating(Number(btn.dataset.starPick)));
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = Math.min(5, (idx + 1) + 1);
          setRating(next);
          starButtons[next - 1]?.focus();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
          e.preventDefault();
          const prev = Math.max(1, idx);
          setRating(prev);
          starButtons[prev - 1]?.focus();
        }
      });
    });

    const resetPhoto = (): void => {
      selectedPhotoBlob = null;
      selectedPhotoName = "";
      selectedPhotoPreview = "";
      if (fileInput) fileInput.value = "";
      if (photoEmpty) photoEmpty.hidden = false;
      if (photoPreviewWrap) photoPreviewWrap.hidden = true;
      if (progressWrap) progressWrap.hidden = true;
      if (progressBar) progressBar.style.width = "0%";
      setFieldError("photo", "");
    };

    const handlePhotoFile = async (file: File | undefined): Promise<void> => {
      if (!file) return;
      setFieldError("photo", "");
      if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
        setFieldError("photo", "Only JPG, PNG, or WebP images are allowed.");
        return;
      }
      if (file.size <= 0 || file.size > REVIEW_PHOTO_MAX_BYTES) {
        setFieldError("photo", "Photo must be non-empty and 3 MB or smaller.");
        return;
      }
      try {
        const cropped = await cropImageToSquareBlob(file, 400);
        selectedPhotoBlob = cropped.blob;
        selectedPhotoName = file.name.replace(/\.[^.]+$/, "") + (cropped.blob.type === "image/png" ? ".png" : ".jpg");
        selectedPhotoPreview = cropped.previewUrl;
        if (photoPreviewImg) photoPreviewImg.src = selectedPhotoPreview;
        if (photoPreviewName) photoPreviewName.textContent = selectedPhotoName;
        if (photoEmpty) photoEmpty.hidden = true;
        if (photoPreviewWrap) photoPreviewWrap.hidden = false;
      } catch (err) {
        setFieldError("photo", err instanceof Error ? err.message : "Could not process photo.");
      }
    };

    fileInput?.addEventListener("change", () => {
      void handlePhotoFile(fileInput.files?.[0]);
    });
    photoRemoveBtn?.addEventListener("click", resetPhoto);

    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone?.addEventListener("dragleave", () => {
      dropzone.classList.remove("is-dragover");
    });
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      void handlePhotoFile(e.dataTransfer?.files?.[0]);
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAllErrors();

      try {
        const lastRaw = window.localStorage.getItem(RATE_LIMIT_KEY);
        const lastMs = lastRaw ? Number(lastRaw) : 0;
        if (lastMs && Date.now() - lastMs < RATE_LIMIT_MS) {
          const secs = Math.ceil((RATE_LIMIT_MS - (Date.now() - lastMs)) / 1000);
          showStatus("error", `Please wait ${secs} seconds before submitting another review.`);
          return;
        }
      } catch {
        // Ignore storage restrictions
      }

      const fd = new FormData(form);
      const name = String(fd.get("name") ?? "").trim();
      const displayPref = (String(fd.get("displayPref") ?? "full") as ReviewDisplayPref) || "full";
      const type = String(fd.get("type") ?? "candidate") as ReviewType;
      const jobTitle = String(fd.get("jobTitle") ?? "").trim();
      const company = String(fd.get("company") ?? "").trim();
      const title = String(fd.get("title") ?? "").trim();
      const text = String(fd.get("text") ?? "").trim();
      const privateEmail = String(fd.get("email") ?? "").trim();
      const consent = fd.get("consent") === "on";
      const honeypot = String(fd.get("website") ?? "");

      const validation = validateReviewSubmission({
        name,
        type,
        rating: selectedRating,
        title,
        text,
        email: privateEmail,
        consent,
        website: honeypot,
      });

      if (!validation.valid) {
        Object.entries(validation.errors).forEach(([k, msg]) => {
          if (k === "form") {
            showStatus("error", msg);
          } else {
            setFieldError(k, msg);
          }
        });
        showStatus("error", "Please review the highlighted fields before submitting.");
        return;
      }

      if (!isFirebaseConfigured) {
        showStatus("error", getReadableFirebaseError(null));
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        let photoUrl = "";
        let photoStoragePath = "";
        if (selectedPhotoBlob) {
          if (progressWrap) progressWrap.hidden = false;
          const uploaded = await uploadReviewPhotoFile(
            selectedPhotoBlob,
            selectedPhotoName || "reviewer.jpg",
            (pct) => {
              if (progressBar) progressBar.style.width = `${pct}%`;
            },
          );
          photoUrl = uploaded.url;
          photoStoragePath = uploaded.path;
        }

        const displayName = formatReviewerDisplayName(name, displayPref);
        await submitPublicReviewDoc({
          name,
          displayName,
          type,
          jobTitle,
          company,
          rating: selectedRating as 1 | 2 | 3 | 4 | 5,
          title,
          text,
          photoUrl,
          photoStoragePath,
          privateEmail,
          website: honeypot,
        });

        try {
          window.localStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
        } catch {
          // Ignore storage restrictions
        }

        selectedRating = 0;
        resetPhoto();
        if (formHost) {
          formHost.innerHTML = `
            <div class="review-thankyou" role="status" aria-live="polite">
              <div class="review-thankyou-icon" aria-hidden="true">&#10003;</div>
              <h3>Thank you. Your review will appear once it has been approved.</h3>
              <p style="color:var(--text-muted);max-width:44ch;">
                Our partners review every submission before publishing to keep this space authentic and respectful.
              </p>
              <button type="button" class="btn btn-outline btn-sm" id="review-write-another">Write another review</button>
            </div>
          `;
          qs("#review-write-another", formHost)?.addEventListener("click", () => {
            renderReviewForm();
          });
        }
      } catch (err) {
        showStatus("error", getReadableFirebaseError(err));
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit review";
        }
      }
    });
  };

  searchEl?.addEventListener("input", () => {
    state.search = searchEl.value;
    visibleCount = PAGE_SIZE;
    renderWall();
  });
  typeEl?.addEventListener("change", () => {
    state.type = (typeEl.value as "all" | ReviewType) ?? "all";
    visibleCount = PAGE_SIZE;
    renderWall();
  });
  ratingEl?.addEventListener("change", () => {
    state.rating = (ratingEl.value as "all" | "5" | "4" | "3" | "2" | "1") ?? "all";
    visibleCount = PAGE_SIZE;
    renderWall();
  });
  sortEl?.addEventListener("change", () => {
    const val = sortEl.value;
    state.sort = val === "highest" || val === "lowest" ? val : "newest";
    visibleCount = PAGE_SIZE;
    renderWall();
  });
  loadMoreBtn?.addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderWall();
  });
  resetBtn?.addEventListener("click", resetFilters);

  const applyHashTarget = (hashValue: string): void => {
    const id = hashValue.replace(/^#/, "");
    if (!id || id === "reviews-wall-section" || id === "write-review-section") return;
    const matches = filterAndSortReviews(allReviews, state);
    const targetIdx = matches.findIndex((r) => r.id === id);
    if (targetIdx >= visibleCount) {
      visibleCount = Math.ceil((targetIdx + 1) / PAGE_SIZE) * PAGE_SIZE;
      renderWall();
    }
    wallHost?.querySelectorAll(".review-card.is-targeted").forEach((el) => {
      el.classList.remove("is-targeted");
    });
    const targetCard = document.getElementById(id);
    if (targetCard) {
      targetCard.classList.add("is-targeted");
      window.setTimeout(() => {
        targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 160);
    }
  };

  renderReviewForm();
  window.addEventListener("hashchange", () => {
    applyHashTarget(window.location.hash);
  });

  // Hide sticky "Write a review" button when the form section itself is in view
  const stickyBtn = qs<HTMLElement>("[data-sticky-review-btn]");
  const formSection = qs<HTMLElement>("#write-review-section");
  if (stickyBtn && formSection && "IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        stickyBtn.classList.toggle("is-hidden", entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.15 },
    ).observe(formSection);
  }

  subscribeApprovedReviews((items) => {
    allReviews = items;
    hasLoaded = true;
    renderWall();
    applyHashTarget(window.location.hash);
  });

  subscribeSiteContent((content) => {
    const nextOpen = content.reviewsOpen !== false;
    if (nextOpen !== reviewsOpen) {
      reviewsOpen = nextOpen;
      renderReviewForm();
    }
    if (stickyBtn) {
      stickyBtn.hidden = !reviewsOpen;
    }
  });
}

onReady(() => {
  mountHeader("reviews");
  mountFooter();
  renderReviewsPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
