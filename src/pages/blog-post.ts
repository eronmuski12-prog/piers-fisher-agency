import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initBlurUpImages,
  initDynamicMedia,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import { createImagePicker, getImage, getImageUrl, renderImageHtml } from "../data/images";
import { blogPosts } from "../data/posts";
import { subscribeSiteImages } from "../lib/firestore-service";
import type { BlogBlock, BlogImageSlot, BlogPost, BlogSection, ImageCategory, SiteImage } from "../types";
import {
  extractBlogSlugFromPath,
  getBlogPostPath,
  getBlogSlotPlacement,
  renderRichInlineHtml,
  sortBlogPostsWithFeatured,
} from "../utils/blog-format";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import { getQueryParam } from "../utils/query";
import { sanitizeExternalUrl } from "../utils/security";

const SHARE_ICON_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>`;

const CHECK_ICON_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) {
    el.content = content;
  }
}

function updateArticleSeo(post: BlogPost, heroImageUrl: string): void {
  const postUrl = `https://piersfisheragency.com${getBlogPostPath(post.slug)}`;
  document.title = `${post.title} | Piers Fisher Agency`;
  setMetaContent('meta[name="description"]', post.excerpt);
  setMetaContent('meta[property="og:title"]', post.title);
  setMetaContent('meta[property="og:description"]', post.excerpt);
  setMetaContent('meta[property="og:type"]', "article");
  setMetaContent('meta[property="og:url"]', postUrl);
  setMetaContent('meta[property="og:image"]', heroImageUrl);

  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) {
    canonical.href = postUrl;
  }

  const datePublished =
    post.dateIso ??
    (Number.isNaN(Date.parse(post.date)) ? post.date : new Date(post.date).toISOString().slice(0, 10));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished,
    author: {
      "@type": "Organization",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: "Piers Fisher Agency",
      url: "https://piersfisheragency.com",
    },
    image: [heroImageUrl],
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": postUrl,
    },
  };

  let script = document.querySelector<HTMLScriptElement>("script[data-article-jsonld]");
  if (!script) {
    script = document.createElement("script");
    script.type = "application/ld+json";
    script.setAttribute("data-article-jsonld", "true");
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(jsonLd);
}

function pickFallbackImageKey(
  slot: BlogImageSlot,
  picker: ReturnType<typeof createImagePicker>,
  fallbackPostKey: string,
): string {
  if (slot.imageKey) {
    return slot.imageKey;
  }
  const cat = slot.fallbackCategory as ImageCategory;
  try {
    return picker.pick(cat).id;
  } catch {
    return fallbackPostKey;
  }
}

function renderHeroSnowHtml(): string {
  const flakes = Array.from({ length: 14 }, (_v, i) => `<span class="snowflake snowflake-${i + 1}"></span>`).join("");
  return `<div class="article-hero-snow" aria-hidden="true">${flakes}</div>`;
}

function renderSlotFigureHtml(
  slot: BlogImageSlot,
  imageKey: string,
  options: {
    variant: "hero" | "inline" | "banner";
    lazy: boolean;
    postTitle: string;
    postMeta: string;
    snowOverlay?: boolean;
  },
): string {
  const aspectRatio = `${slot.width} / ${slot.height}`;
  const className =
    options.variant === "hero"
      ? "article-slot-figure article-slot-hero"
      : options.variant === "banner"
        ? "article-slot-figure article-slot-banner"
        : "article-slot-figure article-slot-inline";

  const widths =
    options.variant === "hero" || options.variant === "banner"
      ? [640, 1200, 1600]
      : [640, 960, 1200];

  const sizes =
    options.variant === "hero" || options.variant === "banner"
      ? "(max-width: 1080px) 100vw, 1040px"
      : "(max-width: 760px) 100vw, 720px";

  return `
    <figure class="${className}" data-blog-slot="${slot.slot}">
      <div class="article-slot-frame" style="aspect-ratio:${aspectRatio};">
        ${renderImageHtml(imageKey, {
          lazy: options.lazy,
          blurUp: options.lazy,
          sizes,
          widths,
          altOverride: slot.alt,
          lightboxCaption: slot.alt,
          lightboxMeta: `${options.postTitle} · ${options.postMeta}`,
        })}
        ${options.snowOverlay ? renderHeroSnowHtml() : ""}
      </div>
    </figure>
  `;
}

function renderBlockHtml(block: BlogBlock): string {
  if (block.type === "subheading") {
    return `<h3 class="article-subheading">${renderRichInlineHtml(block.text)}</h3>`;
  }
  if (block.type === "bullets") {
    return `<ul class="article-bullets">${block.items
      .map((item) => `<li>${renderRichInlineHtml(item)}</li>`)
      .join("")}</ul>`;
  }
  return `<p>${renderRichInlineHtml(block.text)}</p>`;
}

function renderSectionBodyHtml(section: BlogSection): string {
  if (section.blocks && section.blocks.length > 0) {
    return section.blocks.map(renderBlockHtml).join("");
  }
  const paragraphs = section.paragraphs
    .map((p) => `<p>${renderRichInlineHtml(p)}</p>`)
    .join("");
  const bullets =
    section.bullets && section.bullets.length > 0
      ? `<ul class="article-bullets">${section.bullets
          .map((item) => `<li>${renderRichInlineHtml(item)}</li>`)
          .join("")}</ul>`
      : "";
  return `${paragraphs}${bullets}`;
}

function findSlotOverride(
  images: readonly SiteImage[],
  slug: string,
  slotNumber: number,
): SiteImage | null {
  const placement = getBlogSlotPlacement(slug, slotNumber);
  return (
    images.find(
      (img) =>
        img.active &&
        img.placement === placement &&
        Boolean(sanitizeExternalUrl(img.url)),
    ) ?? null
  );
}

function renderBlogPostPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const publishedPosts = sortBlogPostsWithFeatured(
    blogPosts.filter((p) => p.status !== "draft"),
  );
  const slug = extractBlogSlugFromPath(window.location.pathname) || getQueryParam("slug");
  const post = publishedPosts.find((p) => p.slug === slug) ?? publishedPosts[0];
  const relatedPosts = publishedPosts.filter((p) => p.slug !== post.slug).slice(0, 3);

  const picker = createImagePicker([
    ...relatedPosts.map((r) => getImage(r.imageKey).baseUrl),
  ]);

  // Pre-assign deterministic fallback image keys for every slot on this post.
  const slotMap = new Map<number, { slot: BlogImageSlot; fallbackKey: string }>();
  if (post.imageSlots && post.imageSlots.length > 0) {
    for (const slot of post.imageSlots) {
      slotMap.set(slot.slot, {
        slot,
        fallbackKey: pickFallbackImageKey(slot, picker, post.imageKey),
      });
    }
  }

  const heroEntry = slotMap.get(post.heroImageSlot ?? 1) ?? null;
  const heroFallbackKey = heroEntry ? heroEntry.fallbackKey : post.imageKey;
  const heroFallbackUrl = getImageUrl(heroFallbackKey, 1600, 80);

  updateArticleSeo(post, heroFallbackUrl);

  const hasRichSlots = slotMap.size > 0;
  const inlinePhoto = !hasRichSlots ? picker.pick("whiteboards") : null;
  const parallaxBg = picker.pick("skylines");
  const marqueeA = picker.pickFromCategories(
    ["interviews", "panelInterviews", "offices", "resumeReviews", "handshakes", "workshops"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["onboarding", "networkingEvents", "teamCelebrations", "videoCalls", "cityScenes", "careerFairs"],
    6,
  );

  const heroHtml = heroEntry
    ? renderSlotFigureHtml(heroEntry.slot, heroEntry.fallbackKey, {
        variant: "hero",
        lazy: false,
        postTitle: post.title,
        postMeta: `${post.category} · ${post.date}`,
        snowOverlay: Boolean(post.festiveTheme),
      })
    : `<figure class="article-slot-figure article-slot-hero" data-blog-slot="1">
        <div class="article-slot-frame" style="aspect-ratio:16 / 9;">
          ${renderImageHtml(post.imageKey, {
            lazy: false,
            blurUp: false,
            sizes: "(max-width: 1080px) 100vw, 1040px",
            widths: [640, 1200, 1600],
            lightboxCaption: post.title,
            lightboxMeta: `${post.category} · ${post.date}`,
          })}
          ${post.festiveTheme ? renderHeroSnowHtml() : ""}
        </div>
      </figure>`;

  const introHtml =
    post.intro && post.intro.length > 0
      ? `<div class="article-intro">${post.intro
          .map((p) => `<p>${renderRichInlineHtml(p)}</p>`)
          .join("")}</div>`
      : "";

  const sectionsHtml = post.sections
    .map((section, idx) => {
      const slotEntry = section.imageSlotAfter
        ? slotMap.get(section.imageSlotAfter) ?? null
        : null;
      const isClosingBanner = Boolean(slotEntry && slotEntry.slot.height <= 750 && slotEntry.slot.width >= 1400);
      const afterMediaHtml = slotEntry
        ? renderSlotFigureHtml(slotEntry.slot, slotEntry.fallbackKey, {
            variant: isClosingBanner ? "banner" : "inline",
            lazy: true,
            postTitle: post.title,
            postMeta: post.category,
          })
        : !hasRichSlots && idx === 0 && inlinePhoto
          ? `<figure class="article-slot-figure article-slot-inline" data-reveal="clip">
              <div class="article-slot-frame" style="aspect-ratio:16 / 9;">
                ${renderImageHtml(inlinePhoto.id, {
                  sizes: "(max-width: 760px) 100vw, 720px",
                  widths: [640, 1024, 1400],
                  lightboxCaption: `${post.title} — Field Perspective`,
                  lightboxMeta: "Piers Fisher Agency Research",
                })}
              </div>
            </figure>`
          : "";

      return `
        <section class="article-section">
          <h2>${renderRichInlineHtml(section.heading)}</h2>
          ${renderSectionBodyHtml(section)}
        </section>
        ${afterMediaHtml}
      `;
    })
    .join("");

  const sourcesHtml =
    post.sources && post.sources.length > 0
      ? `<section class="article-sources" aria-labelledby="article-sources-heading">
          <h3 id="article-sources-heading">Sources</h3>
          <ul class="article-bullets">
            ${post.sources.map((item) => `<li>${renderRichInlineHtml(item)}</li>`).join("")}
          </ul>
          ${
            post.sourceFootnote
              ? `<p class="article-source-footnote">${renderRichInlineHtml(post.sourceFootnote)}</p>`
              : ""
          }
        </section>`
      : "";

  const relatedHtml = relatedPosts
    .map(
      (item) => `
      <a href="${escapeHtml(getBlogPostPath(item.slug))}" class="editorial-card">
        <div class="editorial-card-media">
          ${renderImageHtml(item.imageKey, {
            sizes: "(max-width: 720px) 100vw, 33vw",
            widths: [480, 800],
          })}
        </div>
        <div class="editorial-card-body">
          <span class="meta-line">${escapeHtml(item.category)} &middot; ${escapeHtml(item.readTime)}</span>
          <h3 class="editorial-card-title">${escapeHtml(item.title)}</h3>
        </div>
      </a>`,
    )
    .join("");

  const bylineRole = post.authorRole ? ` &middot; ${escapeHtml(post.authorRole)}` : "";

  root.innerHTML = `
    <section class="section article-page-section">
      <div class="container">
        <article class="article-editorial${post.festiveTheme ? " article-editorial--festive" : ""}">
          <header class="article-header">
            <div class="article-top-bar">
              <a href="/blog" class="article-back-link">&larr; Back to blog</a>
              <button
                type="button"
                class="btn btn-outline article-copy-btn"
                data-copy-article-link
                aria-label="Share article link"
                title="Share article link"
              >
                ${SHARE_ICON_SVG}
              </button>
            </div>
            <div class="article-meta-bar">
              <span class="article-category-label">${escapeHtml(post.category)}</span>
              <span class="article-meta-dot" aria-hidden="true">&middot;</span>
              <time${post.dateIso ? ` datetime="${escapeHtml(post.dateIso)}"` : ""}>${escapeHtml(post.date)}</time>
              <span class="article-reading-chip">${escapeHtml(post.readTime)}</span>
            </div>
            <h1 class="article-title">${escapeHtml(post.title)}</h1>
            ${post.festiveTheme ? '<div class="article-festive-rule" aria-hidden="true"></div>' : ""}
            <p class="article-excerpt">${escapeHtml(post.excerpt)}</p>
            <p class="article-byline">By <strong>${escapeHtml(post.author)}</strong>${bylineRole}</p>
          </header>

          ${heroHtml}

          <div class="article-body">
            ${introHtml}
            ${sectionsHtml}
            ${sourcesHtml}
          </div>

          <div class="article-author-box">
            <div>
              <strong>${escapeHtml(post.author)}</strong>
              <p class="meta-line">${escapeHtml(post.authorRole ?? "Executive Search & Advisory")} &middot; ${escapeHtml(post.date)}</p>
            </div>
            <div class="article-author-actions">
              <button
                type="button"
                class="btn btn-outline article-copy-btn"
                data-copy-article-link
                aria-label="Share article link"
                title="Share article link"
              >
                ${SHARE_ICON_SVG}
              </button>
              <span class="sr-only" aria-live="polite" data-article-share-live></span>
              <a href="/contact" class="btn btn-primary btn-sm">Contact us</a>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="parallax-band article-cta-band" aria-label="Advisory call to action">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Executive Search &amp; Advisory</p>
        <h2 class="parallax-title">${escapeHtml(post.ctaTitle ?? "Discussing an upcoming leadership hire or compensation package?")}</h2>
        ${post.ctaBody ? `<p class="article-cta-copy">${escapeHtml(post.ctaBody)}</p>` : ""}
        <div class="hero-ctas" style="justify-content:center;">
          ${
            post.ctaLinks && post.ctaLinks.length > 0
              ? post.ctaLinks
                  .map((cta) => {
                    const cls = cta.variant === "outline" ? "btn btn-outline article-cta-outline" : "btn btn-gold";
                    return `<a href="${escapeHtml(cta.href)}" class="${cls}">${escapeHtml(cta.label)}</a>`;
                  })
                  .join("")
              : `<a href="/contact" class="btn btn-gold">${escapeHtml(post.ctaLabel ?? "Contact us")}</a>`
          }
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header">
          <p class="section-kicker">Continue Reading</p>
          <h2 class="section-title">Related briefings</h2>
        </div>
        <div class="blog-grid">
          ${relatedHtml}
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  initImageFallbacks(root);
  initBlurUpImages(root);

  // Wire share / copy-link icon buttons
  const copyButtons = root.querySelectorAll<HTMLButtonElement>("[data-copy-article-link]");
  const liveRegion = root.querySelector<HTMLElement>("[data-article-share-live]");
  const canonicalUrl = `https://piersfisheragency.com${getBlogPostPath(post.slug)}`;
  copyButtons.forEach((btn) => {
    let resetTimer = 0;
    btn.addEventListener("click", async () => {
      const targetUrl = window.location.href || canonicalUrl;
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(targetUrl);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        const input = document.createElement("textarea");
        input.value = targetUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        try {
          copied = document.execCommand("copy");
        } catch {
          copied = false;
        }
        input.remove();
      }
      if (resetTimer) {
        window.clearTimeout(resetTimer);
      }
      const statusText = copied ? "Link copied" : "Copy failed";
      btn.innerHTML = copied ? CHECK_ICON_SVG : SHARE_ICON_SVG;
      btn.title = statusText;
      btn.setAttribute("aria-label", statusText);
      btn.classList.toggle("is-copied", copied);
      if (liveRegion) {
        liveRegion.textContent = statusText;
      }
      resetTimer = window.setTimeout(() => {
        btn.innerHTML = SHARE_ICON_SVG;
        btn.title = "Share article link";
        btn.setAttribute("aria-label", "Share article link");
        btn.classList.remove("is-copied");
        if (liveRegion) {
          liveRegion.textContent = "";
        }
      }, 2200);
    });
  });

  // Live Firestore siteImages slot override matching
  subscribeSiteImages((images) => {
    const blogImgs = images.filter(
      (img) => img.active && Boolean(sanitizeExternalUrl(img.url)) && img.category === "blog",
    );
    if (blogImgs.length === 0) return;

    // 1. Exact slot-placement overrides for this post
    const slotFigures = root.querySelectorAll<HTMLElement>("[data-blog-slot]");
    let matchedHeroUrl = "";
    slotFigures.forEach((fig) => {
      const slotNum = Number(fig.dataset.blogSlot ?? "0");
      if (!slotNum) return;
      const override = findSlotOverride(blogImgs, post.slug, slotNum);
      if (!override) return;
      const safe = sanitizeExternalUrl(override.url);
      const img = fig.querySelector<HTMLImageElement>("img");
      if (!safe || !img) return;
      img.src = safe;
      img.removeAttribute("srcset");
      if (override.altText) {
        img.alt = override.altText;
      }
      img.dataset.lightboxSrc = safe;
      if (slotNum === (post.heroImageSlot ?? 1)) {
        matchedHeroUrl = safe;
      }
    });

    if (matchedHeroUrl) {
      updateArticleSeo(post, matchedHeroUrl);
    }

    // 2. Fallback rotation for legacy posts without explicit imageSlots
    if (!hasRichSlots) {
      const postIdx = Math.max(0, publishedPosts.findIndex((p) => p.slug === post.slug));
      const slot1Override = findSlotOverride(blogImgs, post.slug, 1);
      const genericBlogImgs = blogImgs.filter((img) => !img.placement?.includes(":slot-"));
      const heroOverride = slot1Override ?? (genericBlogImgs.length > 0 ? genericBlogImgs[postIdx % genericBlogImgs.length] : null);
      const heroImg = root.querySelector<HTMLImageElement>(".article-slot-hero img");
      if (heroImg && heroOverride) {
        const safe = sanitizeExternalUrl(heroOverride.url);
        if (safe) {
          heroImg.src = safe;
          heroImg.removeAttribute("srcset");
          heroImg.alt = heroOverride.altText || post.title;
          heroImg.dataset.lightboxSrc = safe;
          updateArticleSeo(post, safe);
        }
      }
    }

    // 3. Related cards overrides
    root.querySelectorAll<HTMLImageElement>(".blog-grid .editorial-card-media img").forEach((img, idx) => {
      const rel = relatedPosts[idx];
      if (!rel) return;
      const exact = findSlotOverride(blogImgs, rel.slug, 1);
      const safe = exact ? sanitizeExternalUrl(exact.url) : "";
      if (!safe) return;
      img.src = safe;
      img.removeAttribute("srcset");
      if (exact?.altText) img.alt = exact.altText;
    });
  });
}

onReady(() => {
  mountHeader("blog");
  mountFooter();
  renderBlogPostPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
