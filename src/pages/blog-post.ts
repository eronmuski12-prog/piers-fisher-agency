import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initDynamicMedia,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  renderReviewSnippetCardHtml,
} from "../components/reviews-ui";
import { CONTACT_EMAIL_ARIA_LABEL, CONTACT_MAILTO } from "../data/contact";
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { blogPosts } from "../data/posts";
import { reviews } from "../data/reviews";
import { subscribeSiteImages } from "../lib/firestore-service";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam } from "../utils/query";
import { sanitizeExternalUrl } from "../utils/security";

function renderBlogPostPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const slug = getQueryParam("slug");
  const post = blogPosts.find((p) => p.slug === slug) ?? blogPosts[0];
  const relatedPosts = blogPosts.filter((p) => p.slug !== post.slug).slice(0, 3);

  const picker = createImagePicker([
    getImage(post.imageKey).baseUrl,
    ...relatedPosts.map((r) => getImage(r.imageKey).baseUrl),
  ]);
  const inlinePhoto = picker.pick("whiteboards");
  const parallaxBg = picker.pick("skylines");
  const marqueeA = picker.pickFromCategories(
    ["interviews", "panelInterviews", "offices", "resumeReviews", "handshakes", "workshops"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["onboarding", "networkingEvents", "teamCelebrations", "videoCalls", "cityScenes", "careerFairs"],
    6,
  );

  document.title = `${post.title} | Piers Fisher Agency`;
  const descMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (descMeta) {
    descMeta.content = post.excerpt;
  }

  const sectionsHtml = post.sections
    .map(
      (section, idx) => `
      <section class="article-section">
        <h2>${escapeHtml(section.heading)}</h2>
        ${section.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}
      </section>
      ${
        idx === 0
          ? `<figure class="article-hero-image" style="margin-block:1rem;" data-reveal="clip">
              ${renderImageHtml(inlinePhoto.id, {
                sizes: "(max-width: 820px) 100vw, 760px",
                widths: [640, 1024, 1400],
                lightboxCaption: `${post.title} — Field Perspective`,
                lightboxMeta: "Piers Fisher Agency Research",
              })}
            </figure>`
          : ""
      }`,
    )
    .join("");

  const relatedHtml = relatedPosts
    .map(
      (item) => `
      <a href="blog-post.html?slug=${encodeURIComponent(item.slug)}" class="editorial-card">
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

  root.innerHTML = `
    <section class="section" style="padding-top:calc(var(--header-height) + 3.5rem);">
      <div class="container">
        <article class="article-layout">
          <a href="blog.html" class="text-link" style="align-self:flex-start;">&larr; Back to Insights</a>
          <div class="meta-line">
            <span>${escapeHtml(post.category)}</span>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(post.date)}</span>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(post.readTime)}</span>
          </div>
          <h1 style="font-size:clamp(2.1rem, 4vw, 3.35rem);">${escapeHtml(post.title)}</h1>
          <p style="font-size:1.15rem;color:var(--text-muted);">${escapeHtml(post.excerpt)}</p>

          <div class="article-hero-image">
            ${renderImageHtml(post.imageKey, {
              lazy: false,
              blurUp: false,
              sizes: "(max-width: 820px) 100vw, 760px",
              widths: [640, 1024, 1400],
              lightboxCaption: post.title,
              lightboxMeta: `${post.category} · ${post.date}`,
            })}
          </div>

          ${sectionsHtml}

          <div class="article-author-box">
            <div>
              <strong>${escapeHtml(post.author)}</strong>
              <p class="meta-line">${escapeHtml(post.authorRole)} &middot; Piers Fisher Agency</p>
            </div>
            <a href="contact.html" class="btn btn-primary btn-sm">Discuss With Our Partners</a>
          </div>

          <div style="margin-top:0.75rem;">
            ${renderReviewSnippetCardHtml(reviews[15])}
            <div style="margin-top:0.6rem;text-align:right;">
              <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Advisory call to action">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Partner Consultation</p>
        <h2 class="parallax-title">Benchmark your next leadership hire against live US market data.</h2>
        <div class="hero-ctas" style="justify-content:center;">
          <a href="contact.html" class="btn btn-gold">Speak With a Partner</a>
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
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

  subscribeSiteImages((images) => {
    const blogImgs = images.filter(
      (img) => img.active && Boolean(sanitizeExternalUrl(img.url)) && img.category === "blog",
    );
    if (blogImgs.length === 0) return;

    const postIdx = Math.max(0, blogPosts.findIndex((p) => p.slug === post.slug));
    const heroOverride = blogImgs[postIdx % blogImgs.length];
    const heroImg = root.querySelector<HTMLImageElement>(".article-hero-image img");
    if (heroImg && heroOverride) {
      const safe = sanitizeExternalUrl(heroOverride.url);
      if (safe) {
        const probe = new Image();
        probe.onload = () => {
          heroImg.src = safe;
          heroImg.removeAttribute("srcset");
          heroImg.alt = heroOverride.altText || post.title;
          heroImg.dataset.lightboxSrc = safe;
        };
        probe.src = safe;
      }
    }

    root.querySelectorAll<HTMLImageElement>(".blog-grid .editorial-card-media img").forEach((img, idx) => {
      const item = blogImgs[(postIdx + idx + 1) % blogImgs.length];
      const safe = item ? sanitizeExternalUrl(item.url) : "";
      if (!safe) return;
      const probe = new Image();
      probe.onload = () => {
        img.src = safe;
        img.removeAttribute("srcset");
        if (item?.altText) img.alt = item.altText;
      };
      probe.src = safe;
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
