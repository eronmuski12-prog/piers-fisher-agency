import "../styles/main.css";
import { initAccordions, renderAccordionHtml } from "../components/accordion";
import { mountMultiStepApplicationForm } from "../components/application-form";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initDynamicMedia,
  renderDraggableCarouselHtml,
  renderPhotoMarqueeHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { mountJobSeekerForm } from "../components/job-seeker-form";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import { renderReviewSnippetCardHtml } from "../components/reviews-ui";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
} from "../data/contact";
import { interviewTips } from "../data/faqs";
import { createImagePicker, getImage, renderImageHtml } from "../data/images";
import { careerAdviceCards } from "../data/posts";
import { reviews } from "../data/reviews";
import { subscribePublicJobs } from "../lib/firestore-service";
import type { Job } from "../types";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam } from "../utils/query";

function renderCandidatesPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker(
    careerAdviceCards.map((c) => getImage(c.imageKey).baseUrl),
  );
  const heroBg = picker.pick("candidatesAtLaptops");
  const tipsPhoto = picker.pick("mentoring");
  const parallaxBg = picker.pick("skylines");
  const formPhoto = picker.pick("coworkingSpaces");
  const dragPhotos = picker.pickFromCategories(
    [
      "candidatesAtLaptops",
      "mentoring",
      "interviews",
      "onboarding",
      "handshakes",
      "training",
      "conferences",
      "coworkingSpaces",
    ],
    8,
  );
  const marqueeA = picker.pickFromCategories(
    ["candidatesAtLaptops", "resumeReviews", "videoCalls", "onboarding", "mentoring", "workshops"],
    6,
  );
  const marqueeB = picker.pickFromCategories(
    ["handshakes", "conferences", "teamCelebrations", "coworkingSpaces", "training", "skylines"],
    6,
  );

  const adviceHtml = careerAdviceCards
    .map(
      (card, index) => `
      <a href="${card.href}" class="editorial-card" data-reveal="clip" data-reveal-delay="${index * 60}">
        <div class="editorial-card-media">
          ${renderImageHtml(card.imageKey, { sizes: "(max-width: 768px) 100vw, 25vw" })}
        </div>
        <div class="editorial-card-body">
          <div class="meta-line">
            <span>${escapeHtml(card.category)}</span>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(card.readTime)}</span>
          </div>
          <h3 class="editorial-card-title">${escapeHtml(card.title)}</h3>
          <p class="editorial-card-text">${escapeHtml(card.excerpt)}</p>
        </div>
      </a>`,
    )
    .join("");

  const candidateReviewsHtml = reviews
    .filter((r) => r.type === "candidate")
    .slice(3, 6)
    .map(renderReviewSnippetCardHtml)
    .join("");

  const urlMode = getQueryParam("mode");
  const urlJobId = getQueryParam("jobId");
  const isJobMode = urlMode === "job" && Boolean(urlJobId);
  let showingSeekerForm = !isJobMode;
  let liveJobs: Job[] = [];
  let jobsLoadedOnce = false;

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
        <p class="page-hero-kicker">For Candidates</p>
        <h1 class="page-hero-title">Discreet career counsel for senior US professionals.</h1>
        <p class="page-hero-sub">
          Your background is never circulated without explicit approval. Apply directly for a
          listed role or tell us what you&rsquo;re looking for confidentially.
        </p>
      </div>
    </section>

    <section id="cv-upload" class="section">
      <div class="container" id="apply-section">
        <div class="section-header" data-reveal style="margin-bottom:1.75rem;">
          <p class="section-kicker">Job Seeker Pathways</p>
          <h2 class="section-title">Choose how you would like to engage.</h2>
        </div>

        <div class="seeker-path-grid">
          <a href="jobs.html" class="seeker-path-card seeker-path-card-link${!showingSeekerForm ? " is-active" : ""}">
            <span class="seeker-path-kicker">Open Mandates</span>
            <strong>Apply for a listed job</strong>
            <span>Browse our active opportunities and submit a focused 3-step application tied directly to the role you choose.</span>
            <span class="seeker-path-cta">Browse open roles &rarr;</span>
          </a>

          <button
            type="button"
            class="seeker-path-card${showingSeekerForm ? " is-active" : ""}"
            id="open-seeker-form-btn"
          >
            <span class="seeker-path-kicker">Confidential Network</span>
            <strong>Looking for a job that isn&rsquo;t listed?</strong>
            <span>Tell us what you&rsquo;re looking for in a shorter, personal 4-step profile so our partners can match you proactively.</span>
            <span class="seeker-path-cta">Start your profile &darr;</span>
          </button>
        </div>

        <div class="app-shell-card" id="job-seeker-section" style="margin-top:2rem;">
          <div class="app-shell-side">
            <div style="border-radius:var(--radius-md);overflow:hidden;aspect-ratio:4/3;margin-bottom:1rem;">
              ${renderImageHtml(formPhoto.id, {
                sizes: "(max-width: 960px) 100vw, 320px",
                lightboxCaption: "Private candidate advisory suite",
                lightboxMeta: "Piers Fisher Agency",
              })}
            </div>
            <h3 style="font-size:1.2rem;margin-bottom:0.45rem;" data-path-heading></h3>
            <p style="font-size:0.9rem;color:var(--text-muted);margin-bottom:0.85rem;" data-path-copy></p>
            <p class="form-email-note" style="text-align:left;margin-top:0.5rem;">
              Resume optional — or email it to <a href="${CONTACT_MAILTO}" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
            </p>
            <p class="form-email-note" style="text-align:left;margin-top:0.4rem;">
              Protected under our <a href="privacy.html">Privacy Notice</a>.
            </p>
          </div>
          <div class="app-shell-main" id="candidate-multi-step-host"></div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Career Advice</p>
            <h2 class="section-title">Practical guidance from search partners.</h2>
          </div>
          <a href="jobs.html" class="text-link">Browse open US roles &rarr;</a>
        </div>
        <div class="values-grid">
          ${adviceHtml}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container split-grid">
        <div class="split-copy" data-reveal="left">
          <p class="section-kicker">Interview Preparation</p>
          <h2 class="section-title">Five habits that distinguish top finalists.</h2>
          <p>
            Whether entering a board panel or a first-round video screen, structured preparation
            keeps the conversation anchored to business judgment and measurable impact.
          </p>
          <div style="border-radius:var(--radius-sm);overflow:hidden;aspect-ratio:4/3;margin-top:0.5rem;">
            ${renderImageHtml(tipsPhoto.id, {
              sizes: "(max-width: 900px) 100vw, 48vw",
              lightboxCaption: "Executive interview preparation briefing",
              lightboxMeta: "Candidate Advisory",
            })}
          </div>
        </div>
        <div data-reveal="right" style="align-self:center;">
          ${renderAccordionHtml(interviewTips, "tips")}
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Confidential candidate representation">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Zero Unapproved Submissions</p>
        <h2 class="parallax-title">Your resume only moves forward when you say yes.</h2>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header-row" data-reveal>
          <div class="section-header">
            <p class="section-kicker">Candidate Stories</p>
            <h2 class="section-title">Real transitions led with discretion.</h2>
          </div>
          <a href="reviews.html" class="text-link">Read all reviews &rarr;</a>
        </div>
        <div class="reviews-grid">
          ${candidateReviewsHtml}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Onboarding &amp; Career Milestones</p>
          <h2 class="section-title">From confidential intro to first 90 days in seat.</h2>
        </div>
        ${renderDraggableCarouselHtml(dragPhotos, "candidates-drag")}
      </div>
    </section>

    <section class="section-tight" style="padding-inline:0;">
      ${renderPhotoMarqueeHtml(marqueeA, marqueeB)}
    </section>
  `;

  initAccordions(root);

  const host = qs<HTMLElement>("#candidate-multi-step-host");
  const pathHeading = qs<HTMLElement>("[data-path-heading]");
  const pathCopy = qs<HTMLElement>("[data-path-copy]");
  const seekerCardBtn = qs<HTMLButtonElement>("#open-seeker-form-btn");
  const jobCardLink = root.querySelector<HTMLAnchorElement>(".seeker-path-card-link");

  const mountActiveForm = (): void => {
    if (!host) return;

    seekerCardBtn?.classList.toggle("is-active", showingSeekerForm);
    jobCardLink?.classList.toggle("is-active", !showingSeekerForm);

    if (showingSeekerForm) {
      if (pathHeading) pathHeading.textContent = "Tell us what you're looking for";
      if (pathCopy) {
        pathCopy.textContent =
          "Share your target role, preferred setup, and background in a short 4-step profile. No resume is required to submit.";
      }
      mountJobSeekerForm({ container: host, idPrefix: "seeker" });
      return;
    }

    const preselectedJob = urlJobId ? liveJobs.find((j) => j.id === urlJobId) ?? null : null;

    if (pathHeading) pathHeading.textContent = "Apply for a Listed Role";
    if (pathCopy) {
      pathCopy.textContent =
        "Complete the 3-step application tied directly to this open position. Only authorized search partners can view your submission.";
    }

    if (!preselectedJob) {
      if (!jobsLoadedOnce) {
        host.innerHTML = `
          <div class="app-no-job-notice">
            <p class="section-kicker" style="margin:0;">Loading role</p>
            <h3>Preparing your application&hellip;</h3>
            <p>Retrieving the details for this mandate.</p>
          </div>
        `;
      } else {
        host.innerHTML = `
          <div class="app-no-job-notice">
            <p class="section-kicker" style="margin:0;">Select an Open Role</p>
            <h3>Choose a listed job to apply</h3>
            <p>
              Listed-job applications are launched directly from a specific mandate so your role
              and company are locked in accurately. Browse our open roles, or share a general
              profile if you&rsquo;re exploring unlisted opportunities.
            </p>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.25rem;">
              <a href="jobs.html" class="btn btn-primary btn-sm">Browse Open Roles</a>
              <button type="button" class="btn btn-outline btn-sm" id="fallback-to-seeker-btn">Tell us what you&rsquo;re looking for</button>
            </div>
          </div>
        `;
        qs("#fallback-to-seeker-btn")?.addEventListener("click", () => {
          showingSeekerForm = true;
          mountActiveForm();
        });
      }
      return;
    }

    const jobStatus = preselectedJob.status ?? "open";
    if (jobStatus !== "open") {
      const statusLabel =
        jobStatus === "filled"
          ? "Position filled"
          : jobStatus === "on_hold"
            ? "On hold"
            : "Closed";
      const badgeCls =
        jobStatus === "filled"
          ? "urgency-badge is-filled"
          : jobStatus === "on_hold"
            ? "urgency-badge is-on-hold"
            : "urgency-badge is-closed";
      const heading =
        jobStatus === "filled"
          ? "This position has been filled"
          : jobStatus === "on_hold"
            ? "This search is currently on hold"
            : "This position is closed";
      const copy =
        jobStatus === "filled"
          ? preselectedJob.filledNote || "We have completed this mandate and are no longer accepting applications for this seat."
          : jobStatus === "on_hold"
            ? "Hiring for this role is temporarily paused. You can browse active roles or register your profile confidentially."
            : "Applications for this mandate have closed. Explore our open roles or share your background for future mandates.";
      host.innerHTML = `
        <div class="app-no-job-notice">
          <div style="margin-bottom:0.5rem;"><span class="${badgeCls}">${escapeHtml(statusLabel)}</span></div>
          <h3>${escapeHtml(preselectedJob.title)} &mdash; ${escapeHtml(preselectedJob.companyName ?? preselectedJob.company)}</h3>
          <p><strong>${escapeHtml(heading)}.</strong> ${escapeHtml(copy)}</p>
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:0.4rem;">
            <a href="jobs.html?industry=${encodeURIComponent(preselectedJob.industry)}" class="btn btn-primary btn-sm">See similar open roles</a>
            <button type="button" class="btn btn-outline btn-sm" id="closed-to-seeker-btn">Tell us what you&rsquo;re looking for</button>
          </div>
        </div>
      `;
      qs("#closed-to-seeker-btn")?.addEventListener("click", () => {
        showingSeekerForm = true;
        mountActiveForm();
      });
      return;
    }

    mountMultiStepApplicationForm({
      container: host,
      preselectedJob,
      idPrefix: "jobapp",
    });
  };

  seekerCardBtn?.addEventListener("click", () => {
    showingSeekerForm = true;
    mountActiveForm();
    qs("#job-seeker-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  mountActiveForm();

  if (isJobMode) {
    subscribePublicJobs((items) => {
      liveJobs = items;
      if (!jobsLoadedOnce) {
        jobsLoadedOnce = true;
        if (!showingSeekerForm) {
          mountActiveForm();
        }
      }
    });
  }
}

onReady(() => {
  mountHeader("candidates");
  mountFooter();
  renderCandidatesPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
