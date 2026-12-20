import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCarousel } from "../components/carousel";
import { initCookieBanner } from "../components/cookie-banner";
import { initCounters } from "../components/counter";
import {
  initDynamicMedia,
  initKenBurnsHero,
  renderDraggableCarouselHtml,
  renderLiveTickerHtml,
  renderMosaicWallHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  initRotatingReviewStrips,
  renderReviewSnippetCardHtml,
  renderRotatingReviewStripHtml,
} from "../components/reviews-ui";
import { CONTACT_EMAIL_ARIA_LABEL, CONTACT_MAILTO } from "../data/contact";
import { services } from "../data/faqs";
import {
  createImagePicker,
  getImage,
  getShuffledHeroSlides,
  renderImageHtml,
} from "../data/images";
import { usIndustries, usLocations } from "../data/jobs";
import { reviews } from "../data/reviews";
import { clientLogos, testimonials } from "../data/testimonials";
import {
  getMergedTickerItems,
  subscribePlacements,
  subscribeSiteContent,
} from "../lib/firestore-service";
import type { SiteContentDoc } from "../types";
import { escapeHtml, onReady, qs, qsa } from "../utils/dom";

function renderHomePage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const shuffledSlides = getShuffledHeroSlides();

  const picker = createImagePicker([
    ...shuffledSlides.map((s) => getImage(s.imageKey).baseUrl),
    ...testimonials.map((t) => getImage(t.imageKey).baseUrl),
    getImage("sky-6").baseUrl,
  ]);

  const slidesHtml = shuffledSlides
    .map(
      (slide, index) => `
      <div class="hero-slide${index === 0 ? " is-active" : ""}" data-kb-slide data-eyebrow="${escapeHtml(slide.eyebrow)}" aria-hidden="${index === 0 ? "false" : "true"}">
        ${renderImageHtml(slide.imageKey, {
          lazy: index !== 0,
          deferLoad: index !== 0,
          blurUp: false,
          sizes: "100vw",
          widths: [800, 1280, 1920],
        })}
      </div>`,
    )
    .join("");

  const serviceTilesHtml = services
    .map((service, index) => {
      const spanClass = index === 0 || index === 3 ? "service-tile-wide" : "service-tile-narrow";
      const asset = picker.pick(
        index === 0
          ? "boardrooms"
          : index === 1
            ? "panelInterviews"
            : index === 2
              ? "handshakes"
              : "mentoring",
      );
      return `
      <a href="services.html#${service.id}" class="service-tile ${spanClass}" data-reveal="clip" data-reveal-delay="${index * 60}">
        ${renderImageHtml(asset.id, {
          sizes: "(max-width: 768px) 100vw, 55vw",
        })}
        <span class="service-tile-scrim" aria-hidden="true"></span>
        <div class="service-tile-body">
          <span class="service-tile-num">${service.index}</span>
          <h3 class="service-tile-title">${escapeHtml(service.title)}</h3>
          <p class="service-tile-desc">${escapeHtml(service.subtitle)}</p>
        </div>
      </a>`;
    })
    .join("");

  const mosaicAssets = picker.pickFromCategories(
    ["interviews", "handshakes", "boardrooms", "coworkingSpaces", "conferences", "training", "skylines", "teamCelebrations"],
    8,
  );
  const marqueeRowA = picker.pickFromCategories(
    ["interviews", "boardrooms", "panelInterviews", "skylines", "videoCalls", "resumeReviews", "mentoring"],
    7,
  );
  const marqueeRowB = picker.pickFromCategories(
    ["onboarding", "networkingEvents", "careerFairs", "cityScenes", "coworkingSpaces", "candidatesAtLaptops", "training"],
    7,
  );
  const dragPhotos = picker.pickFromCategories(
    ["conferences", "handshakes", "whiteboards", "mentoring", "boardrooms", "teamCelebrations", "coworkingSpaces", "offices"],
    8,
  );

  const parallaxImg1 = picker.pick("training");
  const parallaxImg2 = picker.pick("skylines");
  const parallaxImg3 = picker.pick("cityScenes");
  const tickerBg = picker.pick("coworkingSpaces");
  const ctaBg = picker.pick("conferences");

  const testimonialSlidesHtml = testimonials
    .map(
      (item, index) => `
      <article class="testimonial-slide${index === 0 ? " is-active" : ""}" data-carousel-slide aria-hidden="${index === 0 ? "false" : "true"}">
        <div class="testimonial-media">
          ${renderImageHtml(item.imageKey, {
            sizes: "(max-width: 840px) 100vw, 42vw",
            widths: [480, 800, 1024],
            altOverride: `Portrait of ${item.author}, ${item.role} at ${item.company}`,
          })}
        </div>
        <div class="testimonial-body">
          <span class="meta-line">${escapeHtml(item.outcome)} · ${escapeHtml(item.location)}</span>
          <blockquote class="testimonial-quote">&ldquo;${escapeHtml(item.quote)}&rdquo;</blockquote>
          <div class="testimonial-author">
            <strong>${escapeHtml(item.author)}</strong>
            <span class="meta-line">${escapeHtml(item.role)} · ${escapeHtml(item.company)}</span>
          </div>
        </div>
      </article>`,
    )
    .join("");

  const testimonialDotsHtml = testimonials
    .map(
      (item, index) =>
        `<button type="button" class="carousel-dot${index === 0 ? " is-active" : ""}" data-carousel-dot aria-selected="${index === 0 ? "true" : "false"}" aria-label="View testimonial from ${escapeHtml(item.author)}"></button>`,
    )
    .join("");

  const homeReviewsHtml = reviews
    .slice(0, 3)
    .map((r) => renderReviewSnippetCardHtml(r))
    .join("");

  const marqueeHtml = [...clientLogos, ...clientLogos]
    .map((name) => `<span class="marquee-item">${escapeHtml(name)}</span>`)
    .join("");

  const locationOptionsHtml = usLocations
    .map((loc) => `<option value="${escapeHtml(loc)}">${escapeHtml(loc)}</option>`)
    .join("");
  const sectorOptionsHtml = usIndustries
    .map((ind) => `<option value="${escapeHtml(ind)}">${escapeHtml(ind)}</option>`)
    .join("");

  root.innerHTML = `
    <section class="hero-slideshow" data-kb-hero aria-label="Featured recruitment photography">
      ${slidesHtml}
      <div class="hero-scrim" aria-hidden="true"></div>
      <div class="container hero-content">
        <div class="hero-copy">
          <p class="hero-eyebrow" data-kb-eyebrow>${escapeHtml(shuffledSlides[0].eyebrow)}</p>
          <h1 class="hero-headline">
            <span class="hero-headline-bold">Right Leadership</span>
            <span class="hero-headline-light">When You Need the</span>
            <span class="hero-headline-bold">Talent</span>
          </h1>
          <p class="hero-lead">
            Find vetted C-suite executives, in-demand US opportunities, and the search partners
            you need to build standout leadership teams.
          </p>
          <div class="hero-ctas">
            <a href="jobs.html" class="btn-hero-crimson">Find a job</a>
            <a href="employers.html" class="btn-hero-ice">Find talent</a>
          </div>
        </div>

        <div class="hero-search-dock" role="search" aria-label="Search open roles or start a hiring brief">
          <p class="hero-search-heading">Start your search instantly</p>
          <form class="hero-search-form" id="hero-quick-search">
            <label class="sr-only" for="hero-location-select">Select US location</label>
            <select id="hero-location-select" name="location" class="hero-search-select">
              <option value="">All US Locations</option>
              ${locationOptionsHtml}
            </select>

            <label class="sr-only" for="hero-sector-select">Select sector or practice</label>
            <select id="hero-sector-select" name="sector" class="hero-search-select">
              <option value="">All Sectors</option>
              ${sectorOptionsHtml}
            </select>

            <div class="hero-role-switch" role="radiogroup" aria-label="Choose your goal">
              <label class="hero-role-option is-active" data-role-label="employer">
                <input type="radio" name="intent" value="employer" checked />
                <span class="hero-role-dot" aria-hidden="true">&#10003;</span>
                <span>I&rsquo;m a Hiring Manager</span>
              </label>
              <label class="hero-role-option" data-role-label="candidate">
                <input type="radio" name="intent" value="candidate" />
                <span class="hero-role-dot" aria-hidden="true">&#10003;</span>
                <span>I&rsquo;m a Job Seeker</span>
              </label>
            </div>

            <button type="submit" class="hero-search-go">
              <span>GO</span>
              <span aria-hidden="true">&raquo;</span>
            </button>
          </form>
        </div>
      </div>
    </section>

    ${renderRotatingReviewStripHtml()}

    <div data-home-ticker-host>
      ${renderLiveTickerHtml(getMergedTickerItems([]), tickerBg.id)}
    </div>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Core Practices</p>
            <h2 class="section-title">Search expertise across every critical seat.</h2>
          </div>
          <a href="services.html" class="text-link">Explore all services &rarr;</a>
        </div>
        <div class="services-bento">
          ${serviceTilesHtml}
        </div>
      </div>
    </section>

    <section class="parallax-band" aria-label="Midtown Manhattan leadership advisory">
      ${renderImageHtml(parallaxImg1.id, {
        className: "parallax-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.22" data-parallax-layer="1"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Partner-Led Execution</p>
        <h2 class="parallax-title">Every brief handled directly by a senior partner.</h2>
        <p class="parallax-copy">
          From boardroom alignment to 90-day onboarding check-ins, we maintain focused search loads
          so every appointment commands undivided attention.
        </p>
        <div>
          <a href="about.html" class="btn btn-gold">Meet the Partnership</a>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Living Archive</p>
            <h2 class="section-title">Interviews, panels, and leadership rooms in motion.</h2>
          </div>
          <a href="gallery.html" class="text-link">Full gallery &rarr;</a>
        </div>
        ${renderMosaicWallHtml(mosaicAssets, ["interviews", "handshakes", "boardrooms", "coworkingSpaces", "conferences", "training", "mentoring", "skylines"], "home-mosaic")}
      </div>
    </section>

    <section class="stats-photo-band section" aria-label="Agency track record">
      ${renderImageHtml(parallaxImg2.id, {
        className: "stats-photo-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18" data-parallax-layer="1.15"')}
      <div class="stats-photo-scrim" aria-hidden="true"></div>
      <div class="container">
        <div class="stats-strip">
          <div class="stat-item" data-reveal>
            <span class="stat-number" data-counter="2400" data-suffix="+">0</span>
            <span class="stat-label">US Placements</span>
            <span class="stat-detail">Completed since 2009</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="60">
            <span class="stat-number" data-counter="640" data-suffix="+">0</span>
            <span class="stat-label">Client Organizations</span>
            <span class="stat-detail">Public, private &amp; PE-backed</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="120">
            <span class="stat-number" data-counter="17" data-suffix="">0</span>
            <span class="stat-label">Years Independent</span>
            <span class="stat-detail">Four major US offices</span>
          </div>
          <div class="stat-item" data-reveal data-reveal-delay="180">
            <span class="stat-number" data-counter="94" data-suffix="%">0</span>
            <span class="stat-label">3-Year Retention</span>
            <span class="stat-detail">Placed executives in seat</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Inside the Practice</p>
            <h2 class="section-title">Drag through recent moments across our US desks.</h2>
          </div>
          <a href="gallery.html" class="text-link">Explore archive &rarr;</a>
        </div>
        ${renderDraggableCarouselHtml(dragPhotos, "home-drag")}
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeRowA, marqueeRowB)}
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Client Perspectives</p>
            <h2 class="section-title">Trusted by US CEOs, boards, and founders.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="testimonial-carousel" data-testimonial-carousel>
          <div class="testimonial-stage">
            ${testimonialSlidesHtml}
          </div>
          <div class="testimonial-controls">
            <div class="carousel-dots" role="tablist" aria-label="Testimonial slides">
              ${testimonialDotsHtml}
            </div>
            <div class="carousel-arrows">
              <button type="button" class="carousel-btn" data-carousel-prev aria-label="Previous testimonial">&#8592;</button>
              <button type="button" class="carousel-btn" data-carousel-next aria-label="Next testimonial">&#8594;</button>
            </div>
          </div>
        </div>
        <div class="reviews-grid" style="margin-top:1.75rem;">
          ${homeReviewsHtml}
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Selected US client network">
      ${renderImageHtml(parallaxImg3.id, {
        className: "parallax-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.14"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div style="position:relative;z-index:2;width:100%;padding-block:2.5rem;">
        <div class="container">
          <p class="page-hero-kicker" style="text-align:center;margin-bottom:1.25rem;">Selected US Clients</p>
        </div>
        <div class="marquee-wrap" style="border-color:rgba(248,246,242,0.22);" aria-label="Selected client companies">
          <div class="marquee-track">
            ${marqueeHtml.replace(/class="marquee-item"/g, 'class="marquee-item" style="color:#f3ebdd;"')}
          </div>
        </div>
      </div>
    </section>

    <section class="full-cta-band">
      ${renderImageHtml(ctaBg.id, {
        className: "full-cta-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      })}
      <div class="full-cta-scrim" aria-hidden="true"></div>
      <div class="container full-cta-inner" data-reveal>
        <p class="page-hero-kicker">Ready for What Comes Next</p>
        <h2 class="full-cta-title">Begin a confidential conversation with our US partners.</h2>
        <p class="parallax-copy">
          Whether filling a pivotal board mandate or exploring your next executive move,
          every inquiry is answered personally within one business day.
        </p>
        <div class="hero-ctas">
          <a href="contact.html" class="btn btn-gold">Speak With a Partner</a>
          <a href="${CONTACT_MAILTO}" class="btn btn-outline-light" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
          <a href="jobs.html" class="btn btn-outline-light">View Open Roles</a>
        </div>
      </div>
    </section>
  `;

  const heroEl = qs("[data-kb-hero]");
  if (heroEl) {
    initKenBurnsHero(heroEl, 6200);
  }
  const quickSearchForm = qs<HTMLFormElement>("#hero-quick-search");
  if (quickSearchForm) {
    const roleLabels = qsa<HTMLElement>("[data-role-label]", quickSearchForm);
    const syncRoleUi = (): void => {
      const checked = quickSearchForm.querySelector<HTMLInputElement>('input[name="intent"]:checked');
      const value = checked?.value ?? "employer";
      roleLabels.forEach((label) => {
        label.classList.toggle("is-active", label.dataset.roleLabel === value);
      });
    };
    quickSearchForm.querySelectorAll<HTMLInputElement>('input[name="intent"]').forEach((input) => {
      input.addEventListener("change", syncRoleUi);
    });
    syncRoleUi();

    quickSearchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const loc = qs<HTMLSelectElement>("#hero-location-select", quickSearchForm)?.value ?? "";
      const sec = qs<HTMLSelectElement>("#hero-sector-select", quickSearchForm)?.value ?? "";
      const intent =
        quickSearchForm.querySelector<HTMLInputElement>('input[name="intent"]:checked')?.value ??
        "employer";

      const params = new URLSearchParams();
      if (intent === "candidate") {
        if (loc) params.set("location", loc);
        if (sec) params.set("industry", sec);
        const q = params.toString();
        window.location.href = q ? `jobs.html?${q}` : "jobs.html";
      } else {
        if (loc) params.set("location", loc);
        if (sec) params.set("sector", sec);
        const q = params.toString();
        window.location.href = q ? `employers.html?${q}#hiring-form` : "employers.html#hiring-form";
      }
    });
  }
  const testimonialCarousel = qs("[data-testimonial-carousel]");
  if (testimonialCarousel) {
    initCarousel(testimonialCarousel, { intervalMs: 7000 });
  }

  const applyLiveSiteContent = (content: SiteContentDoc): void => {
    const headlineEl = qs(".hero-headline");
    if (headlineEl) {
      headlineEl.innerHTML = `
        <span class="hero-headline-bold">${escapeHtml(content.heroHeadlineTop)}</span>
        <span class="hero-headline-light">${escapeHtml(content.heroHeadlineMid)}</span>
        <span class="hero-headline-bold">${escapeHtml(content.heroHeadlineBottom)}</span>
      `;
    }
    const leadEl = qs(".hero-lead");
    if (leadEl) {
      leadEl.textContent = content.heroTagline;
    }
    const eyebrowEl = qs("[data-kb-eyebrow]");
    if (eyebrowEl && content.heroEyebrow) {
      eyebrowEl.textContent = content.heroEyebrow;
    }
    const statsStrip = qs(".stats-strip");
    if (statsStrip && content.stats.length > 0) {
      const items = qsa<HTMLElement>(".stat-item", statsStrip);
      content.stats.forEach((stat, idx) => {
        const el = items[idx];
        if (!el) return;
        const numEl = el.querySelector<HTMLElement>(".stat-number");
        const labelEl = el.querySelector<HTMLElement>(".stat-label");
        const detailEl = el.querySelector<HTMLElement>(".stat-detail");
        if (numEl) {
          numEl.dataset.counter = String(stat.value);
          numEl.dataset.suffix = stat.suffix;
          numEl.textContent = `${stat.value.toLocaleString("en-US")}${stat.suffix}`;
        }
        if (labelEl) {
          labelEl.textContent = stat.label;
        }
        if (detailEl) {
          detailEl.textContent = stat.detail;
        }
      });
    }
  };

  subscribeSiteContent(applyLiveSiteContent);

  const tickerHost = qs<HTMLElement>("[data-home-ticker-host]");
  if (tickerHost) {
    subscribePlacements((placements) => {
      if (placements.length > 0) {
        tickerHost.innerHTML = renderLiveTickerHtml(
          getMergedTickerItems(placements),
          tickerBg.id,
        );
      }
    });
  }
}

onReady(() => {
  mountHeader("index");
  mountFooter();
  renderHomePage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initCounters();
  initReveal();
  initParallax();
  initRotatingReviewStrips();
  initDynamicMedia();
});
