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
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { blogCategories, blogPosts } from "../data/posts";
import { subscribeSiteImages } from "../lib/firestore-service";
import type { SiteImage } from "../types";
import {
  getBlogPostPath,
  getBlogSlotPlacement,
  isBlogPostFeatured,
  sortBlogPostsWithFeatured,
} from "../utils/blog-format";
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
        <div data-blog-featured></div>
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

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  const featuredEl = qs<HTMLElement>("[data-blog-featured]");
  const grid = qs<HTMLElement>("[data-blog-grid]");
  const countEl = qs<HTMLElement>("[data-blog-count]");
  const buttons = qsa<HTMLButtonElement>("[data-blog-filter]");

  const resolveCardMediaHtml = (post: (typeof blogPosts)[number], idx: number, sizes: string, widths: number[], lazy = true): string => {
    const slotPlacement = getBlogSlotPlacement(post.slug, post.heroImageSlot ?? 1);
    const exactOverride = liveBlogImages.find((img) => img.placement === slotPlacement) ?? null;
    const genericBlogImages = liveBlogImages.filter((img) => !img.placement?.includes(":slot-"));
    const override =
      exactOverride ??
      (genericBlogImages.length > 0 ? genericBlogImages[idx % genericBlogImages.length] : null);
    const safeOverride = override ? sanitizeExternalUrl(override.url) : "";
    if (safeOverride) {
      return `<img src="${escapeHtml(safeOverride)}" alt="${escapeHtml(override?.altText || post.title)}" loading="${lazy ? "lazy" : "eager"}" decoding="${lazy ? "async" : "sync"}" data-fallback-key="${escapeHtml(post.imageKey)}" />`;
    }
    return renderImageHtml(post.imageKey, {
      sizes,
      widths,
      lazy,
      blurUp: lazy,
    });
  };

  const renderGrid = (): void => {
    if (!grid || !countEl) {
      return;
    }
    const visiblePosts = sortBlogPostsWithFeatured(
      blogPosts.filter((post) => post.status !== "draft"),
    );
    const filtered =
      activeCategory === "All"
        ? visiblePosts
        : visiblePosts.filter((post) => post.category === activeCategory);

    countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "article" : "articles"}`;

    const featuredPost =
      filtered.length > 0 && isBlogPostFeatured(filtered[0]) ? filtered[0] : null;
    const gridPosts = featuredPost ? filtered.slice(1) : filtered;

    if (featuredEl) {
      if (featuredPost) {
        featuredEl.innerHTML = `
          <a href="${escapeHtml(getBlogPostPath(featuredPost.slug))}" class="blog-featured-card${featuredPost.festiveTheme ? " is-festive" : ""}">
            <div class="blog-featured-media">
              ${resolveCardMediaHtml(featuredPost, 0, "(max-width: 960px) 100vw, 58vw", [640, 1024, 1440], false)}
            </div>
            <div class="blog-featured-body">
              <div class="meta-line">
                <span class="blog-featured-label">Featured</span>
                <span aria-hidden="true">&middot;</span>
                <span>${escapeHtml(featuredPost.category)}</span>
                <span aria-hidden="true">&middot;</span>
                <span>${escapeHtml(featuredPost.readTime)}</span>
              </div>
              <h2 class="blog-featured-title">${escapeHtml(featuredPost.title)}</h2>
              ${featuredPost.festiveTheme ? '<div class="article-festive-rule blog-featured-rule" aria-hidden="true"></div>' : ""}
              <p class="editorial-card-text">${escapeHtml(featuredPost.excerpt)}</p>
              <div class="blog-featured-footer">
                <span class="meta-line">${escapeHtml(featuredPost.author)} &middot; ${escapeHtml(featuredPost.date)}</span>
                <span class="blog-featured-cta">Read article &rarr;</span>
              </div>
            </div>
          </a>`;
      } else {
        featuredEl.innerHTML = "";
      }
    }

    grid.innerHTML = gridPosts
      .map(
        (post, idx) => `
          <a href="${escapeHtml(getBlogPostPath(post.slug))}" class="editorial-card">
            <div class="editorial-card-media">
              ${resolveCardMediaHtml(post, idx + (featuredPost ? 1 : 0), "(max-width: 720px) 100vw, (max-width: 1080px) 50vw, 33vw", [480, 800, 1024], true)}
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
          </a>`,
      )
      .join("");

    const containers: HTMLElement[] = featuredEl ? [featuredEl, grid] : [grid];
    for (const container of containers) {
      container.querySelectorAll<HTMLImageElement>("img[data-fallback-key]").forEach((img) => {
        img.addEventListener("error", () => {
          const key = img.dataset.fallbackKey;
          if (key) {
            img.removeAttribute("data-fallback-key");
            img.src = getImage(key).baseUrl;
          }
        }, { once: true });
      });
      initImageFallbacks(container);
      initBlurUpImages(container);
    }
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
