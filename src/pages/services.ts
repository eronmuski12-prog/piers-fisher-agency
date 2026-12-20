import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initDynamicMedia,
  renderBeforeAfterHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import { renderReviewSnippetCardHtml } from "../components/reviews-ui";
import { processSteps, services } from "../data/faqs";
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { reviews } from "../data/reviews";
import { escapeHtml, onReady, qs, qsa } from "../utils/dom";

function renderServicesPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker([
    ...services.map((s) => getImage(s.imageKey).baseUrl),
    ...processSteps.map((p) => getImage(p.imageKey).baseUrl),
  ]);
  const heroBg = picker.pick("boardrooms");
  const parallaxBg = picker.pick("skylines");
  const beforeAsset = picker.pick("resumeReviews");
  const afterAsset = picker.pick("handshakes");
  const marqueeA = picker.pickFromCategories(["boardrooms", "panelInterviews", "offices", "whiteboards", "mentoring", "handshakes"], 6);
  const marqueeB = picker.pickFromCategories(["conferences", "coworkingSpaces", "training", "candidatesAtLaptops", "workshops", "skylines"], 6);

  const servicesHtml = services
    .map((service, index) => {
      const reversed = index % 2 === 1 ? " is-reversed" : "";
      const highlightsHtml = service.highlights
        .map((line) => `<li>${escapeHtml(line)}</li>`)
        .join("");

      return `
      <article id="${service.id}" class="service-alt-row${reversed}" data-reveal="clip">
        <div class="service-alt-media">
          ${renderImageHtml(service.imageKey, {
            sizes: "(max-width: 900px) 100vw, 55vw",
            lightboxCaption: service.title,
            lightboxMeta: service.subtitle,
          })}
        </div>
        <div class="service-alt-body">
          <span class="meta-line">${service.index} &middot; ${escapeHtml(service.subtitle)}</span>
          <h2 class="section-title">${escapeHtml(service.title)}</h2>
          <p style="color:var(--text-muted);">${escapeHtml(service.description)}</p>
          <ul class="check-list">
            ${highlightsHtml}
          </ul>
          <div style="margin-top:0.5rem;">
            <a href="${service.ctaHref}" class="btn btn-primary">${escapeHtml(service.ctaLabel)}</a>
          </div>
        </div>
      </article>`;
    })
    .join("");

  const stepButtonsHtml = processSteps
    .map(
      (step, index) => `
      <button type="button" class="stepper-btn${index === 0 ? " is-active" : ""}" data-step-btn="${index}" aria-selected="${index === 0 ? "true" : "false"}" role="tab">
        <span class="stepper-btn-num">${step.step} &middot; ${escapeHtml(step.duration)}</span>
        <span class="stepper-btn-title">${escapeHtml(step.title)}</span>
      </button>`,
    )
    .join("");

  const stickyStepsHtml = processSteps
    .map(
      (step, index) => `
      <div class="sticky-step-card${index === 0 ? " is-active" : ""}" data-sticky-step="${index}">
        <span class="meta-line">Stage ${step.step} &middot; ${escapeHtml(step.duration)}</span>
        <h3 style="font-size:1.55rem;margin-block:0.35rem;">${escapeHtml(step.title)}</h3>
        <p style="color:var(--text-muted);font-size:0.94rem;">${escapeHtml(step.summary)}</p>
      </div>`,
    )
    .join("");

  const stickyVisualsHtml = processSteps
    .map(
      (step, index) => `
      <div class="sticky-visual-item${index === 0 ? " is-active" : ""}" data-sticky-visual="${index}" aria-hidden="${index === 0 ? "false" : "true"}">
        ${renderImageHtml(step.imageKey, {
          lazy: index !== 0,
          sizes: "(max-width: 960px) 100vw, 52vw",
          lightboxCaption: `${step.step}. ${step.title}`,
          lightboxMeta: step.duration,
        })}
        <div class="sticky-visual-caption">
          <strong>${step.step}. ${escapeHtml(step.title)}</strong> &middot; ${escapeHtml(step.duration)}
        </div>
      </div>`,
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
        <p class="page-hero-kicker">Our Services</p>
        <h1 class="page-hero-title">Tailored search solutions built around your inflection point.</h1>
        <p class="page-hero-sub">
          From retained C-suite appointments to rapid interim leadership, every engagement follows
          a disciplined, transparent methodology.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${servicesHtml}
      </div>
    </section>

    <section class="parallax-band" style="min-height:300px;">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content">
        <p class="page-hero-kicker">From Spec to Signed Offer</p>
        <h2 class="parallax-title">Average 38-day cycle from kickoff to accepted leadership offer.</h2>
      </div>
    </section>

    <section id="process" class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Interactive Stepper</p>
          <h2 class="section-title">Five disciplined stages from brief to signed offer.</h2>
          <p class="section-lead">Select any phase to inspect deliverables and expected timeline.</p>
        </div>

        <div class="stepper-nav" role="tablist" aria-label="Search process steps">
          ${stepButtonsHtml}
        </div>
        <div class="stepper-panel" data-stepper-panel role="tabpanel"></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Brief-to-Offer Transformation</p>
          <h2 class="section-title">Drag to compare search start and signed leadership outcome.</h2>
        </div>
        ${renderBeforeAfterHtml({
          beforeKey: beforeAsset.id,
          afterKey: afterAsset.id,
          beforeLabel: "Day 1 · Role Brief & Mapping",
          afterLabel: "Day 38 · Offer Accepted",
          caption: "Drag the divider or use Left/Right arrow keys to compare stages.",
        })}
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Scroll Walkthrough</p>
          <h2 class="section-title">How our partners execute every mandate step by step.</h2>
        </div>
        <div class="sticky-split" data-sticky-split>
          <div class="sticky-steps">${stickyStepsHtml}</div>
          <div class="sticky-visual-column">
            <div class="sticky-visual-frame">${stickyVisualsHtml}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row">
          <div class="section-header">
            <p class="section-kicker">Client Reviews</p>
            <h2 class="section-title">Proven across retained and interim mandates.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="reviews-grid">
          ${reviews.slice(6, 9).map(renderReviewSnippetCardHtml).join("")}
        </div>
      </div>
    </section>
  `;

  const panel = qs("[data-stepper-panel]");
  const buttons = qsa<HTMLButtonElement>("[data-step-btn]");

  const renderStep = (index: number): void => {
    const item = processSteps[index] ?? processSteps[0];
    if (!panel || !item) {
      return;
    }
    buttons.forEach((btn, idx) => {
      const active = idx === index;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    const deliverables = item.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join("");
    panel.innerHTML = `
      <div class="stepper-media">
        ${renderImageHtml(item.imageKey, {
          lazy: false,
          blurUp: false,
          sizes: "(max-width: 860px) 100vw, 55vw",
        })}
      </div>
      <div class="stepper-copy">
        <span class="meta-line">Stage ${item.step} &middot; ${escapeHtml(item.duration)}</span>
        <h3 style="font-size:2rem;">${escapeHtml(item.title)}</h3>
        <p style="color:var(--text-muted);">${escapeHtml(item.summary)}</p>
        <ul class="check-list">
          ${deliverables}
        </ul>
      </div>
    `;
  };

  buttons.forEach((btn, index) => {
    btn.addEventListener("click", () => renderStep(index));
  });

  renderStep(0);
}

onReady(() => {
  mountHeader("services");
  mountFooter();
  renderServicesPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
