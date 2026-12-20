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
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  renderReviewSnippetCardHtml,
} from "../components/reviews-ui";
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { blogCategories, blogPosts } from "../data/posts";
import { reviews } from "../data/reviews";
import { subscribeSiteImages } from "../lib/firestore-service";
import type { SiteImage } from "../types";
import { escapeHtml, onReady, qs, qsa } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import { sanitizeExternalUrl } from "../utils/security";

function renderBlogPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker(
    blogPosts.map((post) => getImage(post.imageKey).baseUrl),
  );
  const heroBg = picker.pick("workshops");
  const parallaxBg = picker.pick("skylines");
  const highlightPhotos = picker.pickFromCategories(
    ["resumeReviews", "whiteboards", "panelInterviews", "interviews", "offices", "networkingEvents", "handshakes", "onboarding"],
    8,
  );
  const marqueeA = picker.pickFromCategories(
    ["whiteboards", "workshops", "resumeReviews", "interviews", "offices", "cityScenes"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["panelInterviews", "videoCalls", "remoteWork", "networkingEvents", "teamCelebrations", "skylines"],
    6,
  );

  let activeCategory = "All";
  let liveBlogImages: SiteImage[] = [];

  const tabsHtml = blogCategories
    .map(
      (cat) =>
        `<button type="button" class="filter-tab${cat === activeCategory ? " is-active" : ""}" data-blog-filter="${escapeHtml(cat)}" aria-pressed="${cat === activeCategory ? "true" : "false"}">${escapeHtml(cat)}</button>`,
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
        <p class="page-hero-kicker">Insights &amp; Research</p>
        <h1 class="page-hero-title">Briefings on US executive talent and compensation.</h1>
        <p class="page-hero-sub">
          Field notes from active CFO, technology, healthcare, and boardroom searches across the
          United States.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" style="margin-bottom:2rem;">
          <div class="filter-tabs" role="group" aria-label="Filter articles by category">
            ${tabsHtml}
          </div>
          <span class="meta-line" data-blog-count>${blogPosts.length} articles</span>
        </div>
        <div class="blog-grid" data-blog-grid></div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Quarterly executive market intelligence">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Market Intelligence</p>
        <h2 class="parallax-title">Real-time US compensation bands grounded in closed searches.</h2>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Highlight Reel</p>
          <h2 class="section-title">Inside our research briefings and roundtables.</h2>
        </div>
        ${renderDraggableCarouselHtml(highlightPhotos, "blog-highlights")}
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Reader Perspectives</p>
            <h2 class="section-title">Trusted counsel for boards and executives.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="reviews-grid">
          ${reviews.slice(12, 15).map(renderReviewSnippetCardHtml).join("")}
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const grid = qs<HTMLElement>("[data-blog-grid]");
  const countEl = qs<HTMLElement>("[data-blog-count]");
  const buttons = qsa<HTMLButtonElement>("[data-blog-filter]");

  const renderGrid = (): void => {
    if (!grid || !countEl) {
      return;
    }
    const filtered =
      activeCategory === "All"
        ? blogPosts
        : blogPosts.filter((post) => post.category === activeCategory);

    countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "article" : "articles"}`;

    grid.innerHTML = filtered
      .map(
        (post, idx) => {
          const override = liveBlogImages.length > 0 ? liveBlogImages[idx % liveBlogImages.length] : null;
          const safeOverride = override ? sanitizeExternalUrl(override.url) : "";
          const mediaHtml = safeOverride
            ? `<img src="${escapeHtml(safeOverride)}" alt="${escapeHtml(override?.altText || post.title)}" loading="lazy" decoding="async" data-fallback-key="${escapeHtml(post.imageKey)}" />`
            : renderImageHtml(post.imageKey, {
                sizes: "(max-width: 720px) 100vw, (max-width: 1080px) 50vw, 33vw",
                widths: [480, 800, 1024],
              });
          return `
          <a href="blog-post.html?slug=${encodeURIComponent(post.slug)}" class="editorial-card">
            <div class="editorial-card-media">
              ${mediaHtml}
            </div>
            <div class="editorial-card-body">
              <div class="meta-line">
                <span>${escapeHtml(post.category)}</span>
                <span aria-hidden="true">&middot;</span>
                <span>${escapeHtml(post.readTime)}</span>
              </div>
              <h2 class="editorial-card-title">${escapeHtml(post.title)}</h2>
              <p class="editorial-card-text">${escapeHtml(post.excerpt)}</p>
              <span class="meta-line" style="margin-top:auto;padding-top:0.75rem;">
                ${escapeHtml(post.author)} &middot; ${escapeHtml(post.date)}
              </span>
            </div>
          </a>`;
        },
      )
      .join("");

    grid.querySelectorAll<HTMLImageElement>("img[data-fallback-key]").forEach((img) => {
      img.addEventListener("error", () => {
        const key = img.dataset.fallbackKey;
        if (key) {
          img.removeAttribute("data-fallback-key");
          img.src = getImage(key).baseUrl;
        }
      }, { once: true });
    });

    initImageFallbacks(grid);
    initBlurUpImages(grid);
  };

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.blogFilter ?? "All";
      buttons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });
      renderGrid();
    });
  });

  renderGrid();

  subscribeSiteImages((images) => {
    liveBlogImages = images.filter(
      (img) => img.active && Boolean(sanitizeExternalUrl(img.url)) && img.category === "blog",
    );
    if (liveBlogImages.length > 0) {
      renderGrid();
    }
  });
}

onReady(() => {
  mountHeader("blog");
  mountFooter();
  renderBlogPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
