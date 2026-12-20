import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initBlurUpImages,
  initDynamicMedia,
  renderDraggableCarouselHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { createLightbox } from "../components/lightbox";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  renderReviewSnippetCardHtml,
} from "../components/reviews-ui";
import {
  createImagePicker,
  galleryItems,
  getImage,
  getImageUrl,
  renderImageHtml,
} from "../data/images";
import { reviews } from "../data/reviews";
import { subscribeSiteImages } from "../lib/firestore-service";
import type { GalleryCategory, SiteImage } from "../types";
import { escapeHtml, onReady, qs, qsa } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import { sanitizeExternalUrl } from "../utils/security";

const CATEGORIES: readonly ("All" | GalleryCategory)[] = [
  "All",
  "Interviews",
  "Recruiting",
  "Onboarding",
  "Networking Events",
];

function renderGalleryPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker(
    galleryItems.map((item) => getImage(item.imageKey).baseUrl),
  );
  const heroBg = picker.pick("networkingEvents");
  const parallaxBg = picker.pick("skylines");
  const reelPhotos = picker.pickFromCategories(
    ["interviews", "handshakes", "offices", "onboarding", "panelInterviews", "teamCelebrations", "whiteboards", "workshops"],
    8,
  );
  const marqueeA = picker.pickFromCategories(
    ["offices", "interviews", "cityScenes", "resumeReviews", "videoCalls", "careerFairs"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["networkingEvents", "handshakes", "onboarding", "remoteWork", "workshops", "skylines"],
    6,
  );

  const lightbox = createLightbox();
  let activeCategory: "All" | GalleryCategory = "All";
  let liveGalleryItems: Array<{
    id: string;
    url: string;
    caption: string;
    category: GalleryCategory;
    location: string;
    orientation: "landscape" | "portrait" | "square";
  }> = [];

  const tabsHtml = CATEGORIES.map(
    (category) =>
      `<button type="button" class="filter-tab${category === activeCategory ? " is-active" : ""}" data-gallery-filter="${escapeHtml(category)}" aria-pressed="${category === activeCategory ? "true" : "false"}">${escapeHtml(category)}</button>`,
  ).join("");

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
        <p class="page-hero-kicker">Photo Gallery</p>
        <h1 class="page-hero-title">Inside the rooms where careers and companies meet.</h1>
        <p class="page-hero-sub">
          Moments from panel interviews, recruiting briefings, executive onboarding, and client
          roundtables across the United States.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" style="margin-bottom:2rem;">
          <div class="filter-tabs" role="group" aria-label="Filter gallery by category">
            ${tabsHtml}
          </div>
          <span class="meta-line" data-gallery-count>${galleryItems.length} photographs</span>
        </div>

        <div class="masonry-grid" data-gallery-grid></div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="US office network">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Archive in Motion</p>
        <h2 class="parallax-title">Every search documented from first briefing to Day 90.</h2>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Extended Reel</p>
          <h2 class="section-title">Drag horizontally through recent practice moments.</h2>
        </div>
        ${renderDraggableCarouselHtml(reelPhotos, "gallery-reel")}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Client Voices</p>
            <h2 class="section-title">Feedback behind the photographs.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="reviews-grid">
          ${reviews.slice(9, 12).map(renderReviewSnippetCardHtml).join("")}
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const grid = qs<HTMLElement>("[data-gallery-grid]");
  const countEl = qs<HTMLElement>("[data-gallery-count]");
  const buttons = qsa<HTMLButtonElement>("[data-gallery-filter]");

  const renderGrid = (): void => {
    if (!grid || !countEl) {
      return;
    }

    const useLive = liveGalleryItems.length > 0;
    const filteredStatic =
      activeCategory === "All"
        ? galleryItems
        : galleryItems.filter((item) => item.category === activeCategory);
    const filteredLive =
      activeCategory === "All"
        ? liveGalleryItems
        : liveGalleryItems.filter((item) => item.category === activeCategory);

    if (useLive && filteredLive.length > 0) {
      countEl.textContent = `${filteredLive.length} ${filteredLive.length === 1 ? "photograph" : "photographs"}`;
      grid.innerHTML = filteredLive
        .map(
          (item, index) => `
          <button type="button" class="gallery-tile is-${item.orientation}" data-lb-index="${index}" aria-label="View full image: ${escapeHtml(item.caption)}">
            <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.caption)}" loading="lazy" decoding="async" />
            <span class="gallery-tile-overlay">
              <strong>${escapeHtml(item.caption)}</strong>
              <span>${escapeHtml(item.category)} &middot; ${escapeHtml(item.location)}</span>
            </span>
          </button>`,
        )
        .join("");

      grid.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
        img.addEventListener("error", () => {
          img.closest(".gallery-tile")?.remove();
        }, { once: true });
      });

      const slides = filteredLive.map((item) => ({
        src: item.url,
        alt: item.caption,
        caption: item.caption,
        meta: `${item.category} · ${item.location}`,
      }));

      grid.querySelectorAll<HTMLButtonElement>("[data-lb-index]").forEach((tile) => {
        tile.addEventListener("click", () => {
          const index = Number(tile.dataset.lbIndex ?? "0");
          lightbox.open(slides, index);
        });
      });
      return;
    }

    countEl.textContent = `${filteredStatic.length} ${filteredStatic.length === 1 ? "photograph" : "photographs"}`;

    grid.innerHTML = filteredStatic
      .map(
        (item, index) => `
        <button type="button" class="gallery-tile is-${item.orientation}" data-lb-index="${index}" aria-label="View full image: ${escapeHtml(item.caption)}">
          ${renderImageHtml(item.imageKey, {
            sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw",
            widths: [480, 800, 1024],
            altOverride: item.caption,
          })}
          <span class="gallery-tile-overlay">
            <strong>${escapeHtml(item.caption)}</strong>
            <span>${escapeHtml(item.category)} &middot; ${escapeHtml(item.location)}</span>
          </span>
        </button>`,
      )
      .join("");

    initImageFallbacks(grid);
    initBlurUpImages(grid);

    const slides = filteredStatic.map((item) => {
      const asset = getImage(item.imageKey);
      return {
        src: getImageUrl(item.imageKey, 1600),
        alt: asset.alt,
        caption: item.caption,
        meta: `${item.category} · ${item.location}`,
      };
    });

    grid.querySelectorAll<HTMLButtonElement>("[data-lb-index]").forEach((tile) => {
      tile.addEventListener("click", () => {
        const index = Number(tile.dataset.lbIndex ?? "0");
        lightbox.open(slides, index);
      });
    });
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const value = btn.dataset.galleryFilter as "All" | GalleryCategory;
      activeCategory = value;
      buttons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });
      renderGrid();
    });
  });

  renderGrid();

  const mapToGalleryCategory = (img: SiteImage): GalleryCategory => {
    if (img.category === "interviews") return "Interviews";
    if (img.category === "onboarding") return "Onboarding";
    if (img.category === "networking") return "Networking Events";
    return "Recruiting";
  };

  subscribeSiteImages((images) => {
    const activeGallery = images.filter(
      (img) =>
        img.active &&
        Boolean(sanitizeExternalUrl(img.url)) &&
        (img.category === "gallery" ||
          img.category === "interviews" ||
          img.category === "onboarding" ||
          img.category === "networking"),
    );
    liveGalleryItems = activeGallery.map((img, idx) => ({
      id: img.id,
      url: sanitizeExternalUrl(img.url),
      caption: img.altText || "Piers Fisher Agency",
      category: mapToGalleryCategory(img),
      location: img.placement || "United States",
      orientation: idx % 5 === 0 ? "portrait" : idx % 3 === 0 ? "square" : "landscape",
    }));
    renderGrid();
  });
}

onReady(() => {
  mountHeader("gallery");
  mountFooter();
  renderGalleryPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
