import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initDynamicMedia,
  renderMosaicWallHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { firmValues, teamMembers, timelineEntries } from "../data/team";
import { subscribeSiteContent } from "../lib/firestore-service";
import { escapeHtml, onReady, qs } from "../utils/dom";

function renderAboutPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker([
    ...teamMembers.map((m) => getImage(m.imageKey).baseUrl),
    ...firmValues.map((v) => getImage(v.imageKey).baseUrl),
    ...timelineEntries.map((t) => getImage(t.imageKey).baseUrl),
  ]);
  const heroBg = picker.pick("panelInterviews");
  const parallaxMid = picker.pick("skylines");
  const founder = teamMembers[0];
  const partners = teamMembers.slice(1);
  const mosaic = picker.pickFromCategories(["boardrooms", "interviews", "handshakes", "coworkingSpaces", "conferences", "mentoring", "training", "teamCelebrations"], 8);
  const marqueeA = picker.pickFromCategories(["offices", "boardrooms", "skylines", "interviews", "workshops", "resumeReviews"], 6);
  const marqueeB = picker.pickFromCategories(["conferences", "coworkingSpaces", "mentoring", "training", "videoCalls", "teamCelebrations"], 6);

  const valuesHtml = firmValues
    .map(
      (value, index) => `
      <article class="editorial-card" data-reveal="clip" data-reveal-delay="${index * 60}">
        <div class="editorial-card-media">
          ${renderImageHtml(value.imageKey, {
            sizes: "(max-width: 768px) 100vw, 25vw",
            lightboxCaption: `${value.title} — ${value.description}`,
            lightboxMeta: "Piers Fisher Agency Values",
          })}
        </div>
        <div class="editorial-card-body">
          <span class="meta-line">${value.index}</span>
          <h3 class="editorial-card-title">${escapeHtml(value.title)}</h3>
          <p class="editorial-card-text">${escapeHtml(value.description)}</p>
        </div>
      </article>`,
    )
    .join("");

  const stickyStepsHtml = timelineEntries
    .map(
      (entry, index) => `
      <article class="sticky-step-card${index === 0 ? " is-active" : ""}" data-sticky-step="${index}">
        <div class="timeline-year" style="font-size:1.75rem;margin-bottom:0.35rem;">${escapeHtml(entry.year)}</div>
        <h3 style="font-size:1.45rem;margin-bottom:0.45rem;">${escapeHtml(entry.title)}</h3>
        <p style="color:var(--text-muted);font-size:0.95rem;">${escapeHtml(entry.description)}</p>
      </article>`,
    )
    .join("");

  const stickyVisualsHtml = timelineEntries
    .map(
      (entry, index) => `
      <div class="sticky-visual-item${index === 0 ? " is-active" : ""}" data-sticky-visual="${index}" aria-hidden="${index === 0 ? "false" : "true"}">
        ${renderImageHtml(entry.imageKey, {
          lazy: index !== 0,
          sizes: "(max-width: 960px) 100vw, 52vw",
          lightboxCaption: `${entry.year} — ${entry.title}`,
          lightboxMeta: "Piers Fisher Agency History",
        })}
        <div class="sticky-visual-caption">
          <strong>${escapeHtml(entry.year)} &middot; ${escapeHtml(entry.title)}</strong>
        </div>
      </div>`,
    )
    .join("");

  const teamHtml = partners
    .map(
      (member, index) => `
      <article class="editorial-card" data-reveal="scale" data-reveal-delay="${index * 60}">
        <div class="editorial-card-media editorial-card-media-portrait">
          ${renderImageHtml(member.imageKey, {
            sizes: "(max-width: 768px) 100vw, 33vw",
            widths: [480, 800, 1024],
            altOverride: `${member.name}, ${member.title}`,
            lightboxCaption: `${member.name} — ${member.title}`,
            lightboxMeta: member.location,
          })}
        </div>
        <div class="editorial-card-body">
          <h3 class="editorial-card-title">${escapeHtml(member.name)}</h3>
          <p class="meta-line">${escapeHtml(member.title)} &middot; ${escapeHtml(member.location)}</p>
          <p class="editorial-card-text">${escapeHtml(member.bio)}</p>
        </div>
      </article>`,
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
        <p class="page-hero-kicker">About Piers Fisher Agency</p>
        <h1 class="page-hero-title">Independent counsel for decisive leadership hires.</h1>
        <p class="page-hero-sub" data-about-hero-sub>
          Since 2009, our partners have helped US boards, founders, and executive teams appoint
          leaders who endure well beyond the first hundred days.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container split-grid">
        <div class="split-media" data-reveal="clip">
          ${renderImageHtml(founder.imageKey, {
            sizes: "(max-width: 900px) 100vw, 48vw",
            widths: [640, 1024, 1280],
            altOverride: `${founder.name}, ${founder.title}`,
            lightboxCaption: `${founder.name} — ${founder.title}`,
            lightboxMeta: founder.location,
          })}
        </div>
        <div class="split-copy" data-reveal="right">
          <p class="section-kicker">Founder's Story</p>
          <h2 class="section-title">Piers Fisher built the firm around one simple rule.</h2>
          <p>${escapeHtml(founder.bio)}</p>
          <p>
            Unlike volume-driven staffing conglomerates, we never delegate client assessments to
            untested junior recruiters. Every mandate stays in the hands of a senior partner who
            knows the sector, the compensation clearing price, and the boardroom expectations.
          </p>
          <div class="meta-line">
            <strong>${escapeHtml(founder.name)}</strong>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(founder.title)}</span>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(founder.location)}</span>
          </div>
          <div style="margin-top:0.5rem;">
            <a href="/contact" class="btn btn-primary">Connect With Piers</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Our Values</p>
          <h2 class="section-title">Four standards guiding every search mandate.</h2>
        </div>
        <div class="values-grid">
          ${valuesHtml}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Firm History</p>
          <h2 class="section-title">Scroll through seventeen years across four US hubs.</h2>
        </div>
        <div class="sticky-split" data-sticky-split>
          <div class="sticky-steps">${stickyStepsHtml}</div>
          <div class="sticky-visual-column">
            <div class="sticky-visual-frame">${stickyVisualsHtml}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:300px;" aria-label="Culture and offices">
      ${renderImageHtml(parallaxMid.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content">
        <p class="page-hero-kicker">Four US Offices</p>
        <h2 class="parallax-title">New York &middot; Chicago &middot; Boston &middot; San Francisco</h2>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Leadership Team</p>
          <h2 class="section-title">Senior partners leading every practice desk.</h2>
        </div>
        <div class="team-grid">
          ${teamHtml}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Office &amp; Partner Moments</p>
          <h2 class="section-title">Inside our daily search work.</h2>
        </div>
        ${renderMosaicWallHtml(mosaic, ["boardrooms", "coworkingSpaces", "interviews", "handshakes", "conferences", "mentoring", "training"], "about-mosaic")}
      </div>
    </section>
  `;

  subscribeSiteContent((content) => {
    const year = content.foundedYear || "2009";
    const total = (Number(content.totalPlacementsCount) || 2400).toLocaleString("en-US");
    const heroSub = root.querySelector<HTMLElement>("[data-about-hero-sub]");
    if (heroSub) {
      heroSub.textContent = `Since ${year}, our partners have helped US boards, founders, and executive teams appoint leaders who endure well beyond the first hundred days.`;
    }
    const timelineSteps = root.querySelectorAll<HTMLElement>("[data-sticky-step]");
    const firstYearEl = timelineSteps[0]?.querySelector<HTMLElement>(".timeline-year");
    if (firstYearEl) firstYearEl.textContent = year;
    const lastStepTitle = timelineSteps[timelineSteps.length - 1]?.querySelector<HTMLElement>("h3");
    if (lastStepTitle) lastStepTitle.textContent = `Over ${total} US Placements`;
  });
}

onReady(() => {
  mountHeader("about");
  mountFooter();
  renderAboutPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
