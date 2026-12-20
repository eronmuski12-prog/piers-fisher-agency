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
} from "../data/contact";
import { createImagePicker, renderImageHtml } from "../data/images";
import { getReviewSummary, reviews, reviewSources } from "../data/reviews";
import { getMergedReviews, subscribeSiteContent } from "../lib/firestore-service";
import type { Review, ReviewSource, ReviewType } from "../types";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam, updateQueryParams } from "../utils/query";

const PAGE_SIZE = 12;

type ReviewSort = "newest" | "highest" | "lowest";

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseReviewDate(label: string): number {
  const parts = label.trim().split(/\s+/);
  const monthKey = (parts[0] ?? "").slice(0, 3).toLowerCase();
  const year = Number(parts[1] ?? "2020");
  const month = MONTHS[monthKey] ?? 0;
  return year * 12 + month;
}

function parseReviewFiltersFromUrl(): {
  search: string;
  type: "all" | ReviewType;
  rating: "all" | "5" | "4" | "3" | "2" | "1";
  source: "All" | ReviewSource;
  sort: ReviewSort;
} {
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

  const rawSource = getQueryParam("source");
  const source: "All" | ReviewSource = (reviewSources as readonly string[]).includes(rawSource)
    ? (rawSource as "All" | ReviewSource)
    : "All";

  const rawSort = getQueryParam("sort");
  const sort: ReviewSort =
    rawSort === "highest" || rawSort === "lowest" ? rawSort : "newest";

  return {
    search: getQueryParam("q"),
    type,
    rating,
    source,
    sort,
  };
}

function filterAndSortReviews(
  list: readonly Review[],
  state: ReturnType<typeof parseReviewFiltersFromUrl>,
): Review[] {
  const q = state.search.trim().toLowerCase();
  const filtered = list.filter((r) => {
    if (state.type !== "all" && r.type !== state.type) return false;
    if (state.rating !== "all" && String(r.rating) !== state.rating) return false;
    if (state.source !== "All" && r.source !== state.source) return false;
    if (q) {
      const hay = `${r.name} ${r.role} ${r.company} ${r.location} ${r.source} ${r.text}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (state.sort === "highest") {
      return b.rating - a.rating || parseReviewDate(b.date) - parseReviewDate(a.date);
    }
    if (state.sort === "lowest") {
      return a.rating - b.rating || parseReviewDate(b.date) - parseReviewDate(a.date);
    }
    return parseReviewDate(b.date) - parseReviewDate(a.date);
  });
}

function renderReviewsPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker();
  const heroAsset = picker.pick("conferences");
  const marqueeA = picker.pickFromCategories(
    ["handshakes", "boardrooms", "onboarding", "coworkingSpaces", "skylines", "mentoring"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["teamCelebrations", "panelInterviews", "training", "candidatesAtLaptops", "conferences", "interviews"],
    6,
  );
  const dividerImg = picker.pick("skylines");

  let allReviews: Review[] = [...reviews];
  const state = parseReviewFiltersFromUrl();
  let visibleCount = PAGE_SIZE;

  const targetHashId = window.location.hash.replace(/^#/, "");
  if (targetHashId) {
    const initialMatches = filterAndSortReviews(allReviews, state);
    const targetIdx = initialMatches.findIndex((r) => r.id === targetHashId);
    if (targetIdx >= visibleCount) {
      visibleCount = Math.ceil((targetIdx + 1) / PAGE_SIZE) * PAGE_SIZE;
    }
  }

  const sourceOptions = reviewSources
    .map(
      (s) =>
        `<option value="${escapeHtml(s)}"${state.source === s ? " selected" : ""}>${s === "All" ? "All sources" : escapeHtml(s)}</option>`,
    )
    .join("");

  root.innerHTML = `
    <section class="page-hero">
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
        <h1 class="page-hero-title">Voices from boards, founders, and placed executives.</h1>
        <p class="page-hero-sub">
          Feedback across retained CFO, technology, healthcare, legal, and interim leadership
          mandates nationwide.
        </p>
        <div style="margin-top:1.15rem;">
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light btn-sm" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div data-reviews-summary-host>${renderReviewSummaryHtml(getReviewSummary(allReviews))}</div>

        <div class="jobs-toolbar" style="grid-template-columns:repeat(auto-fit,minmax(165px,1fr));" role="group" aria-label="Filter and search reviews">
          <div class="form-field">
            <label class="form-label" for="rev-search">Search</label>
            <input id="rev-search" class="form-input" type="search" placeholder="Name, company, keyword..." value="${escapeHtml(state.search)}" />
          </div>
          <div class="form-field">
            <label class="form-label" for="rev-type">Reviewer type</label>
            <select id="rev-type" class="form-select">
              <option value="all"${state.type === "all" ? " selected" : ""}>All reviewers</option>
              <option value="employer"${state.type === "employer" ? " selected" : ""}>Employers &amp; Boards</option>
              <option value="candidate"${state.type === "candidate" ? " selected" : ""}>Placed Candidates</option>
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
            <label class="form-label" for="rev-source">Source</label>
            <select id="rev-source" class="form-select">
              ${sourceOptions}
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
          <p data-reviews-count aria-live="polite">Showing ${Math.min(visibleCount, reviews.length)} of ${reviews.length} reviews</p>
          <button type="button" class="btn btn-outline btn-sm" data-reviews-reset>Reset filters</button>
        </div>

        <div class="reviews-masonry" data-reviews-wall></div>

        <div class="reviews-load-more" data-reviews-load-wrap hidden>
          <button type="button" class="btn btn-outline" data-reviews-load-more>Load more reviews</button>
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Executive placement photography">
      ${renderImageHtml(dividerImg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.16"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content">
        <p class="page-hero-kicker">Verified Outcomes</p>
        <h2 class="parallax-title">94% three-year executive retention across US placements.</h2>
        <div class="hero-ctas" style="justify-content:center;margin-top:0.5rem;">
          <a href="contact.html" class="btn btn-gold">Speak With a Partner</a>
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
        </div>
        <p class="meta-line meta-line-light" style="margin-top:0.4rem;">
          Or write directly to <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>
        </p>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const wall = qs<HTMLElement>("[data-reviews-wall]");
  const countEl = qs<HTMLElement>("[data-reviews-count]");
  const loadWrap = qs<HTMLElement>("[data-reviews-load-wrap]");
  const loadMoreBtn = qs<HTMLButtonElement>("[data-reviews-load-more]");
  const searchEl = qs<HTMLInputElement>("#rev-search");
  const typeEl = qs<HTMLSelectElement>("#rev-type");
  const ratingEl = qs<HTMLSelectElement>("#rev-rating");
  const sourceEl = qs<HTMLSelectElement>("#rev-source");
  const sortEl = qs<HTMLSelectElement>("#rev-sort");
  const resetBtn = qs<HTMLButtonElement>("[data-reviews-reset]");

  const syncUrl = (): void => {
    updateQueryParams({
      q: state.search.trim(),
      type: state.type === "all" ? "" : state.type,
      rating: state.rating === "all" ? "" : state.rating,
      source: state.source === "All" ? "" : state.source,
      sort: state.sort === "newest" ? "" : state.sort,
    });
  };

  const resetFilters = (): void => {
    state.search = "";
    state.type = "all";
    state.rating = "all";
    state.source = "All";
    state.sort = "newest";
    visibleCount = PAGE_SIZE;

    if (searchEl) searchEl.value = "";
    if (typeEl) typeEl.value = "all";
    if (ratingEl) ratingEl.value = "all";
    if (sourceEl) sourceEl.value = "All";
    if (sortEl) sortEl.value = "newest";
    renderWall();
  };

  const renderWall = (): void => {
    if (!wall || !countEl || !loadWrap) {
      return;
    }

    syncUrl();
    const matches = filterAndSortReviews(allReviews, state);
    const slice = matches.slice(0, visibleCount);
    countEl.textContent = `Showing ${slice.length} of ${matches.length} reviews`;

    if (matches.length === 0) {
      wall.classList.remove("reviews-masonry");
      wall.innerHTML = `
        <div class="empty-state">
          <h2 style="font-size:1.45rem;">No reviews match those filters</h2>
          <p style="color:var(--text-muted);max-width:44ch;">
            Try clearing your search term or resetting filters to view all ${allReviews.length} reviews.
          </p>
          <button type="button" class="btn btn-primary btn-sm" data-empty-reset>Reset filters</button>
        </div>`;
      wall.querySelector("[data-empty-reset]")?.addEventListener("click", resetFilters);
      loadWrap.hidden = true;
      return;
    }

    wall.classList.add("reviews-masonry");
    wall.innerHTML = slice.map(renderReviewCardHtml).join("");
    loadWrap.hidden = visibleCount >= matches.length;
    if (!loadWrap.hidden && loadMoreBtn) {
      const remaining = matches.length - slice.length;
      loadMoreBtn.textContent = `Load more reviews (${remaining} remaining)`;
    }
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
  sourceEl?.addEventListener("change", () => {
    state.source = (sourceEl.value as "All" | ReviewSource) ?? "All";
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
    if (!id) {
      return;
    }
    const matches = filterAndSortReviews(allReviews, state);
    const targetIdx = matches.findIndex((r) => r.id === id);
    if (targetIdx >= visibleCount) {
      visibleCount = Math.ceil((targetIdx + 1) / PAGE_SIZE) * PAGE_SIZE;
      renderWall();
    }
    wall?.querySelectorAll(".review-card.is-targeted").forEach((el) => {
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

  renderWall();
  applyHashTarget(window.location.hash);
  window.addEventListener("hashchange", () => {
    applyHashTarget(window.location.hash);
  });

  const summaryHost = qs<HTMLElement>("[data-reviews-summary-host]");
  subscribeSiteContent((content) => {
    allReviews = getMergedReviews(content);
    if (summaryHost) {
      summaryHost.innerHTML = renderReviewSummaryHtml(getReviewSummary(allReviews));
    }
    renderWall();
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
