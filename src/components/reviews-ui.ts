// Shared review UI renderers reading from src/data/reviews.ts.

import { getReviewSummary, reviews } from "../data/reviews";
import type { Review, ReviewSummary } from "../types";
import { escapeHtml, prefersReducedMotion, qsa } from "../utils/dom";

export function renderStarsHtml(rating: number, labelPrefix = "Rated"): string {
  const full = Math.round(rating);
  const stars = Array.from({ length: 5 })
    .map((_, idx) => {
      const filled = idx < full;
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    })
    .join("");
  return `<span class="star-row" role="img" aria-label="${labelPrefix} ${rating} out of 5 stars">${stars}</span>`;
}

export function renderReviewCardHtml(review: Review): string {
  return `
    <article id="${escapeHtml(review.id)}" class="review-card">
      <div class="review-card-top">
        ${renderStarsHtml(review.rating)}
        <span class="review-source-badge">${escapeHtml(review.source)}</span>
      </div>
      <blockquote class="review-card-text">&ldquo;${escapeHtml(review.text)}&rdquo;</blockquote>
      <div class="review-card-author">
        <img class="review-avatar" src="${escapeHtml(review.avatarUrl)}" alt="Portrait of ${escapeHtml(review.name)}" width="44" height="44" loading="lazy" decoding="async" />
        <div class="review-author-meta">
          <strong>${escapeHtml(review.name)}</strong>
          <span class="meta-line">${escapeHtml(review.role)} &middot; ${escapeHtml(review.company)}</span>
          <span class="meta-line">${escapeHtml(review.type === "employer" ? "Employer" : "Candidate")} &middot; ${escapeHtml(review.date)}</span>
        </div>
      </div>
    </article>
  `;
}

export function renderReviewSnippetCardHtml(review: Review): string {
  return `
    <article class="review-card review-snippet-card">
      <div class="review-card-top">
        ${renderStarsHtml(review.rating)}
        <span class="review-source-badge">${escapeHtml(review.source)}</span>
      </div>
      <blockquote class="review-card-text">
        <a href="reviews.html#${escapeHtml(review.id)}" class="review-snippet-anchor">&ldquo;${escapeHtml(review.text)}&rdquo;</a>
      </blockquote>
      <div class="review-card-author">
        <img class="review-avatar" src="${escapeHtml(review.avatarUrl)}" alt="Portrait of ${escapeHtml(review.name)}" width="44" height="44" loading="lazy" decoding="async" />
        <div class="review-author-meta">
          <strong>${escapeHtml(review.name)}</strong>
          <span class="meta-line">${escapeHtml(review.role)} &middot; ${escapeHtml(review.company)}</span>
          <span class="meta-line">${escapeHtml(review.date)}</span>
        </div>
      </div>
    </article>
  `;
}

export function renderReviewSummaryHtml(summary: ReviewSummary = getReviewSummary()): string {
  const bars = ([5, 4, 3, 2, 1] as const)
    .map((star) => {
      const count = summary.distribution[star];
      const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
      return `
        <div class="rating-bar-row">
          <span class="rating-bar-label tabular">${star} star</span>
          <div class="rating-bar-track" aria-hidden="true">
            <div class="rating-bar-fill" style="width:${pct}%"></div>
          </div>
          <span class="rating-bar-count tabular">${count}</span>
        </div>
      `;
    })
    .join("");

  return `
    <div class="review-summary-card">
      <div class="review-summary-score">
        <span class="review-big-num tabular">${summary.average.toFixed(1)}</span>
        ${renderStarsHtml(summary.average, "Average rating")}
        <span class="meta-line">Based on ${summary.total} reviews</span>
      </div>
      <div class="review-summary-bars">${bars}</div>
    </div>
  `;
}

/**
 * Rotating single-line review strip tucked cleanly beneath the hero.
 */
export function renderRotatingReviewStripHtml(list: readonly Review[] = reviews.slice(0, 8)): string {
  const items = list
    .map(
      (review, idx) => `
      <div class="review-strip-item${idx === 0 ? " is-active" : ""}" data-review-strip-item aria-hidden="${idx === 0 ? "false" : "true"}">
        ${renderStarsHtml(review.rating)}
        <a href="reviews.html#${escapeHtml(review.id)}" class="review-strip-quote review-strip-anchor">&ldquo;${escapeHtml(review.text)}&rdquo;</a>
        <span class="meta-line review-strip-meta">${escapeHtml(review.name)}, ${escapeHtml(review.company)} &middot; ${escapeHtml(review.source)}</span>
      </div>`,
    )
    .join("");

  return `
    <div class="review-strip" data-review-strip aria-label="Client review highlights">
      <div class="container review-strip-inner">
        <div class="review-strip-track">${items}</div>
        <a href="reviews.html" class="review-strip-link">Read all reviews &rarr;</a>
      </div>
    </div>
  `;
}

export function initRotatingReviewStrips(root: ParentNode = document): void {
  qsa<HTMLElement>("[data-review-strip]", root).forEach((strip) => {
    const items = qsa<HTMLElement>("[data-review-strip-item]", strip);
    if (items.length <= 1 || prefersReducedMotion()) {
      return;
    }

    let idx = 0;
    let isHovered = false;
    let isVisible = true;

    strip.addEventListener("mouseenter", () => {
      isHovered = true;
    });
    strip.addEventListener("mouseleave", () => {
      isHovered = false;
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.1 },
      ).observe(strip);
    }

    window.setInterval(() => {
      if (isHovered || !isVisible || document.visibilityState === "hidden") {
        return;
      }
      items[idx].classList.remove("is-active");
      items[idx].setAttribute("aria-hidden", "true");
      idx = (idx + 1) % items.length;
      items[idx].classList.add("is-active");
      items[idx].setAttribute("aria-hidden", "false");
    }, 5200);
  });
}

export function renderFooterReviewSnippetsHtml(): string {
  const picks = reviews.slice(0, 3);
  return picks
    .map(
      (r) => `
      <a href="reviews.html#${escapeHtml(r.id)}" class="footer-review-snippet">
        ${renderStarsHtml(r.rating)}
        <p>&ldquo;${escapeHtml(r.text)}&rdquo;</p>
        <span class="meta-line meta-line-light">${escapeHtml(r.name)} &middot; ${escapeHtml(r.source)}</span>
      </a>`,
    )
    .join("");
}
