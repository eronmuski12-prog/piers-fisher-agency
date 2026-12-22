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
  CONTACT_SUBJECT_OPTIONS,
  FORM_CONFIRMATION_MESSAGE,
} from "../data/contact";
import { contactFaqs } from "../data/faqs";
import { createImagePicker, renderImageHtml } from "../data/images";
import { getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import { submitMessageDoc, subscribeSiteContent } from "../lib/firestore-service";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { renderHoneypotFieldHtml } from "../utils/security";

function makeInquiryRef(): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PF-MSG-${stamp}-${rand}`;
}

function renderContactPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const preselectedSubject = params.get("subject") ?? "";

  const picker = createImagePicker();
  const heroBg = picker.pick("skylines");
  const hqPhoto = picker.pick("offices");
  const parallaxBg = picker.pick("cityScenes");
  const faqPhoto = picker.pick("interviews");
  const officeMosaic = picker.pickFromCategories(
    ["boardrooms", "skylines", "coworkingSpaces", "interviews", "handshakes", "mentoring", "conferences", "cityScenes"],
    8,
  );

  const subjectOptionsHtml = CONTACT_SUBJECT_OPTIONS.map((opt) => {
    const selected = opt.toLowerCase() === preselectedSubject.toLowerCase() ? " selected" : "";
    return `<option value="${escapeHtml(opt)}"${selected}>${escapeHtml(opt)}</option>`;
  }).join("");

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
        <h1 class="page-hero-title">Send us a message.</h1>
        <p class="page-hero-sub">
          Confidential inquiries regarding executive mandates, talent advisory, or senior career
          transitions are answered within one business day using the details you provide.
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
            <h2 style="color:var(--text-on-dark);font-size:2rem;" data-contact-addr-1>450 Park Avenue, Suite 1800</h2>
            <p style="color:var(--text-on-dark-muted);">
              <span data-contact-addr-2>New York, NY 10022</span><br />
              Monday – Friday &middot; 8:00 AM – 6:30 PM ET
            </p>
            <p style="color:var(--text-on-dark-muted);font-size:0.86rem;margin-top:0.35rem;">
              Regional offices in Chicago, Boston, and San Francisco.
            </p>
          </div>
        </div>

        <div class="contact-form-panel" data-reveal="right">
          <p class="section-kicker" style="margin-bottom:0.35rem;">Send us a message</p>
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
                <label for="contact-phone" class="form-label">Phone (optional)</label>
                <input id="contact-phone" name="phone" class="form-input" type="tel" />
                <span class="form-error" data-error-for="phone" hidden></span>
              </div>
              <div class="form-field">
                <label for="contact-topic" class="form-label">Subject *</label>
                <select id="contact-topic" name="topic" class="form-select" required>
                  ${subjectOptionsHtml}
                </select>
              </div>
            </div>

            <div class="form-field" style="margin-top:1rem;">
              <label for="contact-message" class="form-label">Message *</label>
              <textarea id="contact-message" name="message" class="form-textarea" placeholder="Share a brief overview of your mandate, question, or timeline..." required></textarea>
              <span class="form-error" data-error-for="message" hidden></span>
            </div>

            <div style="margin-top:1.25rem;">
              <button type="submit" class="btn btn-primary btn-full">Send Message</button>
            </div>
            <p class="form-email-note">
              By submitting, you agree to our <a href="/privacy">Privacy Notice</a>.
              Your draft is saved locally in your browser until submitted.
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

  const faqHost = qs<HTMLElement>("[data-contact-faq-host]");
  const addr1El = qs<HTMLElement>("[data-contact-addr-1]");
  const addr2El = qs<HTMLElement>("[data-contact-addr-2]");
  subscribeSiteContent((content) => {
    if (addr1El) addr1El.textContent = content.contactAddressLine1;
    if (addr2El) addr2El.textContent = content.contactAddressLine2;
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
      draftKey: "pf-draft-contact",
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
        const refCode = makeInquiryRef();
        try {
          await submitMessageDoc({
            type: "contact",
            read: false,
            name: (values.name ?? "").trim(),
            email: (values.email ?? "").trim(),
            phone: (values.phone ?? "").trim(),
            company: "",
            topic: (values.topic ?? "General enquiry").trim(),
            roleTitle: refCode,
            engagementModel: "",
            body: (values.message ?? "").trim(),
            website: "",
            createdAt: Date.now(),
          });
          return refCode;
        } catch (err) {
          throw new Error(getReadableFirebaseError(err));
        }
      },
      successTitle: "Message received.",
      successMessage: FORM_CONFIRMATION_MESSAGE,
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
