import "../styles/main.css";
import { initAccordions, renderAccordionHtml } from "../components/accordion";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import {
  initDynamicMedia,
  renderMosaicWallHtml,
} from "../components/dynamic-media";
import { mountFooter } from "../components/footer";
import { bindValidatedForm } from "../components/form-validation";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initParallax, initReveal } from "../components/reveal";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
  CONTACT_PHONE_ARIA_LABEL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
} from "../data/contact";
import { contactFaqs } from "../data/faqs";
import { createImagePicker, renderImageHtml } from "../data/images";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import { submitMessageDoc, subscribeSiteContent } from "../lib/firestore-service";
import { onReady, qs } from "../utils/dom";
import { renderHoneypotFieldHtml } from "../utils/security";

function renderContactPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker();
  const heroBg = picker.pick("skylines");
  const hqPhoto = picker.pick("offices");
  const parallaxBg = picker.pick("cityScenes");
  const faqPhoto = picker.pick("interviews");
  const officeMosaic = picker.pickFromCategories(
    ["boardrooms", "skylines", "coworkingSpaces", "interviews", "handshakes", "mentoring", "conferences", "cityScenes"],
    8,
  );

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
        <p class="page-hero-kicker">Contact Us</p>
        <h1 class="page-hero-title">Speak directly with our US headquarters.</h1>
        <p class="page-hero-sub">
          Confidential inquiries regarding executive mandates, talent advisory, or senior career
          transitions are answered within one business day.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container contact-split">
        <div class="contact-image-panel" data-reveal="left">
          ${renderImageHtml(hqPhoto.id, {
            sizes: "(max-width: 960px) 100vw, 45vw",
          })}
          <div class="contact-image-scrim" aria-hidden="true"></div>
          <div class="contact-image-info">
            <p class="page-hero-kicker" style="margin:0;">United States Headquarters</p>
            <h2 style="color:var(--text-on-dark);font-size:2rem;">450 Park Avenue, Suite 1800</h2>
            <p style="color:var(--text-on-dark-muted);">
              New York, NY 10022<br />
              Monday – Friday &middot; 8:00 AM – 6:30 PM ET
            </p>
            <div class="meta-line meta-line-light">
              <a href="${CONTACT_PHONE_HREF}" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
              <span aria-hidden="true">&middot;</span>
              <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>
            </div>
            <p style="color:var(--text-on-dark-muted);font-size:0.86rem;margin-top:0.35rem;">
              Regional offices in Chicago, Boston, and San Francisco. Cross-border mandates also
              supported across the UK, Canada, Europe, and APAC upon request.
            </p>
          </div>
        </div>

        <div class="contact-form-panel" data-reveal="right">
          <div class="email-callout-box" aria-label="Direct email contact">
            <div class="email-callout-info">
              <span class="meta-line">Direct Partner Email</span>
              <a href="${CONTACT_MAILTO}" class="email-callout-address" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>
            </div>
            <div class="email-callout-actions">
              <button
                type="button"
                class="copy-email-btn"
                data-copy-email
                aria-label="Copy email address"
                title="Copy email"
              >
                <svg
                  class="copy-icon copy-icon-copy"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="9" y="9" width="11" height="11" rx="2.5"></rect>
                  <path d="M7.5 15h-1A2.5 2.5 0 0 1 4 12.5v-6A2.5 2.5 0 0 1 6.5 4h6A2.5 2.5 0 0 1 15 6.5v1"></path>
                </svg>
                <svg
                  class="copy-icon copy-icon-check"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              </button>
              <span class="sr-only" data-copy-status role="status" aria-live="polite"></span>
            </div>
          </div>

          <p class="section-kicker" style="margin-bottom:0.35rem;">Send a Message</p>
          <h2 style="font-size:2rem;margin-bottom:1.25rem;">How can we assist you?</h2>
          <form id="contact-form" novalidate>
            ${renderHoneypotFieldHtml("contact")}
            <div class="form-grid form-grid-2">
              <div class="form-field">
                <label for="contact-name" class="form-label">Full name *</label>
                <input id="contact-name" name="name" class="form-input" type="text" required />
                <span class="form-error" data-error-for="name" hidden></span>
              </div>
              <div class="form-field">
                <label for="contact-email" class="form-label">Email *</label>
                <input id="contact-email" name="email" class="form-input" type="email" required />
                <span class="form-error" data-error-for="email" hidden></span>
              </div>
            </div>

            <div class="form-grid form-grid-2" style="margin-top:1rem;">
              <div class="form-field">
                <label for="contact-phone" class="form-label">Phone</label>
                <input id="contact-phone" name="phone" class="form-input" type="tel" />
                <span class="form-error" data-error-for="phone" hidden></span>
              </div>
              <div class="form-field">
                <label for="contact-topic" class="form-label">Inquiry type</label>
                <select id="contact-topic" name="topic" class="form-select">
                  <option value="Executive Search">Hiring / Executive Search</option>
                  <option value="Candidate Inquiry">Senior Candidate Inquiry</option>
                  <option value="Interim Talent">Interim / Contract Staffing</option>
                  <option value="Talent Consulting">Compensation &amp; Advisory</option>
                  <option value="Media">Press / General</option>
                </select>
              </div>
            </div>

            <div class="form-field" style="margin-top:1rem;">
              <label for="contact-message" class="form-label">Message *</label>
              <textarea id="contact-message" name="message" class="form-textarea" placeholder="Share a brief overview of your mandate, question, or timeline..." required></textarea>
              <span class="form-error" data-error-for="message" hidden></span>
            </div>

            <div style="margin-top:1.25rem;">
              <button type="submit" class="btn btn-primary btn-full">Send Inquiry</button>
            </div>
            <p class="form-email-note">
              By submitting, you agree to our <a href="/privacy">Privacy Notice</a>.
              Or email us at <a href="${CONTACT_MAILTO}" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>.
            </p>
            <div class="form-status" data-form-status role="status" aria-live="polite" hidden></div>
          </form>
        </div>
      </div>
    </section>

    <section class="parallax-band" style="min-height:280px;" aria-label="Midtown Manhattan presence">
      ${renderImageHtml(parallaxBg.id, {
        className: "parallax-bg",
        sizes: "100vw",
        blurUp: false,
      }).replace("<img", '<img data-parallax="0.18"')}
      <div class="parallax-scrim" aria-hidden="true"></div>
      <div class="container parallax-content" data-reveal="scale">
        <p class="page-hero-kicker">Coast-to-Coast Reach</p>
        <h2 class="parallax-title">Private partner offices in New York, Chicago, Boston, and San Francisco.</h2>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Midtown Manhattan</p>
          <h2 class="section-title">Visit our Park Avenue office.</h2>
        </div>
        <div class="map-frame-wrap" data-reveal>
          <iframe
            title="Map showing 450 Park Avenue, New York, NY"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            src="https://www.openstreetmap.org/export/embed.html?bbox=-73.9795%2C40.7580%2C-73.9665%2C40.7652&amp;layer=mapnik&amp;marker=40.7616%2C-73.9731"
          ></iframe>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container split-grid">
        <div class="split-copy" data-reveal="left">
          <p class="section-kicker">Frequently Asked Questions</p>
          <h2 class="section-title">Direct answers before we speak.</h2>
          <p>
            Every search engagement is tailored around confidentiality, speed, and board-level
            reporting transparency.
          </p>
          <div style="border-radius:var(--radius-sm);overflow:hidden;aspect-ratio:4/3;margin-top:0.5rem;">
            ${renderImageHtml(faqPhoto.id, {
              sizes: "(max-width: 900px) 100vw, 48vw",
              lightboxCaption: "Partner advisory meeting at 450 Park Avenue",
              lightboxMeta: "Piers Fisher Agency Headquarters",
            })}
          </div>
        </div>
        <div data-reveal="right" data-contact-faq-host style="align-self:center;">
          ${renderAccordionHtml(contactFaqs, "faq")}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header" data-reveal>
          <p class="section-kicker">Inside Our US Desks</p>
          <h2 class="section-title">Boardrooms, briefings, and client offices.</h2>
        </div>
        ${renderMosaicWallHtml(officeMosaic, ["boardrooms", "coworkingSpaces", "skylines", "interviews", "handshakes", "mentoring", "conferences"], "contact-mosaic")}
      </div>
    </section>
  `;

  initAccordions(root);

  const copyBtn = qs<HTMLButtonElement>("[data-copy-email]");
  const copyStatus = qs<HTMLElement>("[data-copy-status]");
  let copyTimer = 0;
  copyBtn?.addEventListener("click", async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(CONTACT_EMAIL);
      } else {
        throw new Error("Clipboard API unavailable");
      }
    } catch {
      const temp = document.createElement("textarea");
      temp.value = CONTACT_EMAIL;
      temp.setAttribute("readonly", "");
      temp.style.position = "absolute";
      temp.style.left = "-9999px";
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
    }
    copyBtn.classList.add("is-copied");
    copyBtn.title = "Copied";
    if (copyStatus) {
      copyStatus.textContent = "";
      window.requestAnimationFrame(() => {
        copyStatus.textContent = "Email address copied";
      });
    }
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      copyBtn.classList.remove("is-copied");
      copyBtn.title = "Copy email";
      if (copyStatus) {
        copyStatus.textContent = "";
      }
    }, 2000);
  });

  const faqHost = qs<HTMLElement>("[data-contact-faq-host]");
  subscribeSiteContent((content) => {
    if (faqHost && content.faqs.length > 0) {
      faqHost.innerHTML = renderAccordionHtml(content.faqs, "faq");
      initAccordions(faqHost);
    }
  });

  const form = qs<HTMLFormElement>("#contact-form");
  if (form) {
    bindValidatedForm({
      form,
      rateLimitKey: "contact-form",
      rules: {
        name: { required: true, minLength: 2, label: "Full name" },
        email: { required: true, email: true, label: "Email" },
        phone: { phone: true, label: "Phone" },
        message: { required: true, minLength: 10, label: "Message" },
      },
      onValidSubmit: async (values) => {
        if (!isFirebaseConfigured) {
          throw new Error(getReadableFirebaseError(null));
        }
        try {
          await submitMessageDoc({
            type: "contact",
            read: false,
            name: (values.name ?? "").trim(),
            email: (values.email ?? "").trim(),
            phone: (values.phone ?? "").trim(),
            company: "",
            topic: (values.topic ?? "Executive Search").trim(),
            roleTitle: "",
            engagementModel: "",
            body: (values.message ?? "").trim(),
            website: "",
            createdAt: Date.now(),
          });
        } catch (err) {
          throw new Error(getReadableFirebaseError(err));
        }
      },
      successTitle: "Message sent.",
      successMessage:
        "Thank you for contacting Piers Fisher Agency. A partner will follow up within one business day.",
    });
  }
}

onReady(() => {
  mountHeader("contact");
  mountFooter();
  renderContactPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
  initParallax();
  initDynamicMedia();
});
