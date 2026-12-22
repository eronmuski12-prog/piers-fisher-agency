import "../styles/main.css";
import { mountMultiStepApplicationForm } from "../components/application-form";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { initDynamicMedia } from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initReveal } from "../components/reveal";
import { getJobSlug } from "../data/jobs";
import { fetchPublicJobBySlugOrId } from "../lib/firestore-service";
import type { Job } from "../types";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { getQueryParam } from "../utils/query";

function renderApplyUnavailable(root: HTMLElement, reason: "missing" | "filled"): void {
  document.title =
    reason === "filled"
      ? "Position Filled | Piers Fisher Agency"
      : "Role Not Found | Piers Fisher Agency";

  root.innerHTML = `
    <section class="section job-unavailable-section">
      <div class="container job-unavailable-card">
        <p class="page-hero-kicker" style="color:var(--accent-dark);">Application Status</p>
        <h1 class="job-unavailable-title">
          ${reason === "filled" ? "This position has been filled" : "This role is no longer available"}
        </h1>
        <p class="job-unavailable-copy">
          ${
            reason === "filled"
              ? "We are no longer accepting new applications for this mandate. Explore current open roles or register your profile for upcoming searches."
              : "We could not find an open role matching this application link. Please choose an active opportunity from our jobs board."
          }
        </p>
        <div class="job-unavailable-actions">
          <a href="/jobs" class="btn btn-primary">Browse open roles &rarr;</a>
          <a href="/candidates#apply-section" class="btn btn-outline">Register confidential profile</a>
        </div>
      </div>
    </section>
  `;
}

function renderApplyPage(root: HTMLElement, job: Job): void {
  const slug = getJobSlug(job);
  const company = job.companyName ?? job.company;
  const salaryText = job.salaryDisplay || job.salaryLabel;

  document.title = `Apply: ${job.title} — ${company} | Piers Fisher Agency`;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute("href", `https://piersfisheragency.com/apply?job=${encodeURIComponent(slug)}`);
  }

  root.innerHTML = `
    <section class="section apply-page-section">
      <div class="container apply-page-container">
        <nav class="job-breadcrumb is-light" aria-label="Breadcrumb">
          <a href="/jobs">Jobs</a>
          <span aria-hidden="true">/</span>
          <a href="/jobs/${encodeURIComponent(slug)}">${escapeHtml(job.title)}</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Apply</span>
        </nav>

        <header class="apply-job-summary-card">
          <div>
            <p class="job-summary-kicker">Applying For</p>
            <h1 class="apply-job-title">${escapeHtml(job.title)}</h1>
            <p class="apply-job-meta">
              <strong>${escapeHtml(company)}</strong>
              <span aria-hidden="true">&middot;</span>
              <span>${escapeHtml(job.location)}</span>
              <span aria-hidden="true">&middot;</span>
              <span>${escapeHtml(job.workMode)}</span>
              <span aria-hidden="true">&middot;</span>
              <span class="apply-job-salary">${escapeHtml(salaryText)}</span>
            </p>
          </div>
          <a href="/jobs/${encodeURIComponent(slug)}" class="btn btn-outline btn-sm">View full role</a>
        </header>

        <div class="apply-form-shell" data-apply-form-host></div>
      </div>
    </section>
  `;

  const host = qs<HTMLElement>("[data-apply-form-host]", root);
  if (!host) return;
  mountMultiStepApplicationForm({
    container: host,
    preselectedJob: job,
    idPrefix: "apply-page",
    hideLockedJobBanner: true,
  });
}

async function initApplyPage(): Promise<void> {
  const root = qs<HTMLElement>("#main-content");
  if (!root) return;

  root.innerHTML = `
    <section class="section apply-page-section">
      <div class="container apply-page-container">
        <div class="skeleton-block" style="height:120px;border-radius:12px;"></div>
      </div>
    </section>
  `;

  const slugOrId = getQueryParam("job") || getQueryParam("slug") || getQueryParam("jobId") || "";
  if (!slugOrId) {
    renderApplyUnavailable(root, "missing");
    return;
  }

  const job = await fetchPublicJobBySlugOrId(slugOrId);
  if (!job || job.archived) {
    renderApplyUnavailable(root, "missing");
    return;
  }
  if (job.status === "filled") {
    renderApplyUnavailable(root, "filled");
    return;
  }
  if ((job.status ?? "open") !== "open") {
    renderApplyUnavailable(root, "missing");
    return;
  }

  renderApplyPage(root, job);
}

onReady(() => {
  mountHeader("jobs");
  mountFooter();
  void initApplyPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initDynamicMedia();
});
