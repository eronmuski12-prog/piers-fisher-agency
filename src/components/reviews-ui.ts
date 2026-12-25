// Dedicated review UI renderers used solely on the /reviews page.

import {
  getInitialsAvatarColor,
  getReviewInitials,
  REVIEW_SUMMARY_MIN_COUNT,
} from "../data/reviews";
import type { AdaptedTestimonial } from "../data/reviews";
import type { Review, ReviewSummary } from "../types";
import { escapeHtml } from "../utils/dom";
import { sanitizeExternalUrl } from "../utils/security";

let fractionalStarSeq = 0;

export function renderStarsHtml(rating: number, labelPrefix = "Rated"): string {
  const clamped = Math.max(0, Math.min(5, rating));
  const stars = Array.from({ length: 5 })
    .map((_, idx) => {
      const fillRatio = Math.max(0, Math.min(1, clamped - idx));
      if (fillRatio >= 0.99) {
        return `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      }
      if (fillRatio <= 0.01) {
        return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
      }
      fractionalStarSeq += 1;
      const gradId = `pf-star-grad-${fractionalStarSeq}`;
      const pct = Math.round(fillRatio * 100);
      return `<svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0"><stop offset="${pct}%" stop-color="currentColor"/><stop offset="${pct}%" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="url(#${gradId})"/></svg>`;
    })
    .join("");
  const formatted = Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1);
  return `<span class="star-row" role="img" aria-label="${labelPrefix} ${formatted} out of 5 stars">${stars}</span>`;
}

export function renderReviewerAvatarHtml(name: string, photoUrl?: string): string {
  const safeUrl = sanitizeExternalUrl(photoUrl);
  if (safeUrl) {
    return `<img class="review-avatar" src="${escapeHtml(safeUrl)}" alt="Photo of ${escapeHtml(name)}" width="48" height="48" loading="lazy" decoding="async" />`;
  }
  const initials = getReviewInitials(name);
  const bg = getInitialsAvatarColor(name || "PF");
  return `<span class="review-avatar review-avatar-initials" style="background-color:${bg};" role="img" aria-label="Initials for ${escapeHtml(name)}">${escapeHtml(initials)}</span>`;
}

function formatReviewDisplayDate(review: Review): string {
  if (review.date && review.date.trim()) return review.date.trim();
  if (review.createdAt) {
    return new Date(review.createdAt).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  }
  return "";
}

export function renderReviewCardHtml(review: Review): string {
  const displayName = review.displayName || review.name;
  const roleParts = [review.jobTitle || review.role || "", review.company || ""]
    .map((s) => s.trim())
    .filter(Boolean);
  const roleLine = roleParts.join(" · ");
  const dateLabel = formatReviewDisplayDate(review);
  const typeLabel = review.type === "employer" ? "Employer" : "Candidate";

  return `
    <article id="${escapeHtml(review.id)}" class="review-card${review.featured ? " is-featured" : ""}">
      <div class="review-card-top">
        ${renderStarsHtml(review.rating)}
        <span class="review-type-badge is-${review.type}">${typeLabel}</span>
      </div>
      ${review.title ? `<h3 class="review-card-title">${escapeHtml(review.title)}</h3>` : ""}
      <blockquote class="review-card-text">${escapeHtml(review.text)}</blockquote>
      <div class="review-card-author">
        ${renderReviewerAvatarHtml(displayName, review.photoUrl)}
        <div class="review-author-meta">
          <strong>${escapeHtml(displayName)}</strong>
          ${roleLine ? `<span class="meta-line">${escapeHtml(roleLine)}</span>` : ""}
          <span class="meta-line">${escapeHtml(dateLabel)}${review.edited ? " &middot; Edited" : ""}</span>
        </div>
      </div>
      ${
        review.verified
          ? `<div class="review-verified-row">
              <span class="review-verified-badge">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
                Verified on Piers Fisher Agency
              </span>
            </div>`
          : ""
      }
    </article>
  `;
}

export function renderReviewSummaryHtml(summary: ReviewSummary): string {
  if (summary.total < REVIEW_SUMMARY_MIN_COUNT) {
    return "";
  }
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
        <span class="meta-line">Based on ${summary.total} ${summary.total === 1 ? "review" : "reviews"}</span>
      </div>
      <div class="review-summary-bars">${bars}</div>
    </div>
  `;
}

export function renderAdaptedTestimonialCardHtml(item: AdaptedTestimonial): string {
  const hasReviewer = Boolean(item.reviewerName && item.reviewerName.trim());
  const reviewerLabel = hasReviewer ? item.reviewerName!.trim() : "Reviewer not supplied";
  const avatarHtml = hasReviewer
    ? `<span class="review-avatar review-avatar-initials adapted-card-avatar" style="background-color:${getInitialsAvatarColor(reviewerLabel)};" role="img" aria-label="Initials for ${escapeHtml(reviewerLabel)}">${escapeHtml(getReviewInitials(reviewerLabel))}</span>`
    : `<span class="adapted-avatar-neutral" aria-hidden="true">&mdash;</span>`;

  const formattedRating =
    item.rating !== null
      ? Number.isInteger(item.rating)
        ? String(item.rating)
        : item.rating.toFixed(1)
      : "";
  const ratingHtml =
    item.rating !== null
      ? `${renderStarsHtml(item.rating, "Rating")}
         <span class="adapted-card-rating-text tabular">${formattedRating}/5 stars</span>`
      : `<span class="adapted-card-rating-missing">Rating not supplied</span>`;

  const paragraphsHtml = item.text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
    .join("");

  const lowRatingCls = item.rating !== null && item.rating <= 2 ? " is-low-rating" : "";

  return `
    <article id="${escapeHtml(item.id)}" class="adapted-card${lowRatingCls}">
      <div class="adapted-card-header">
        <div class="adapted-card-author-block">
          ${avatarHtml}
          <div class="review-author-meta">
            <p class="adapted-card-reviewer${hasReviewer ? "" : " is-missing"}">${escapeHtml(reviewerLabel)}</p>
            ${item.date ? `<span class="adapted-card-date">${escapeHtml(item.date)}</span>` : ""}
          </div>
        </div>
      </div>
      <div class="adapted-card-rating-row">
        ${ratingHtml}
      </div>
      <h3 class="adapted-card-headline">${escapeHtml(item.title)}</h3>
      <div class="adapted-card-body">
        ${paragraphsHtml}
      </div>
    </article>
  `;
}
