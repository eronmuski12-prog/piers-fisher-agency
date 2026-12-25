import "../styles/main.css";
import { initBackToTop } from "../components/back-to-top";
import { initCookieBanner } from "../components/cookie-banner";
import { mountFooter } from "../components/footer";
import { mountHeader } from "../components/header";
import { initPreloader } from "../components/preloader";
import { initReveal } from "../components/reveal";
import { CONTACT_PAGE_PATH } from "../data/contact";
import { createImagePicker, renderImageHtml } from "../data/images";
import { onReady, qs } from "../utils/dom";

function renderPrivacyPage(): void {
  const root = qs("#main-content");
  if (!root) {
    return;
  }

  const picker = createImagePicker();
  const heroBg = picker.pick("boardrooms");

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
        <p class="page-hero-kicker">Data Governance</p>
        <h1 class="page-hero-title">Privacy Notice</h1>
        <p class="page-hero-sub">
          How Piers Fisher Agency collects, safeguards, uses, and deletes information submitted
          through our job application, candidate registration, employer, and contact forms.
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container" style="max-width:860px;">
        <article class="privacy-article" data-reveal>
          <p class="meta-line" style="margin-bottom:1.5rem;">Last updated: December 2026</p>

          <h2>1. What information we collect</h2>
          <p>
            When you apply for a listed role, register as a candidate seeking opportunities, submit
            a hiring brief, or send an inquiry, we may collect:
          </p>
          <ul class="check-list">
            <li><strong>Contact &amp; identity details:</strong> Full name, email address, phone number, current city/state/country, optional employee ID, and typed signature confirming your application.</li>
            <li><strong>Professional details:</strong> Position applied for, target roles, employment status, preferred geographic location, years of experience, current/most recent employer and title, skills, expected compensation, earliest start date, LinkedIn/portfolio URL, cover note, and optional resume file (PDF, DOC, or DOCX up to 5 MB).</li>
            <li><strong>Eligibility &amp; compliance disclosures:</strong> Required Yes/No responses covering right-to-work authorization, sponsorship requirements, government service or family-member conflict disclosures, post-government restrictions, and federal debarment attestation.</li>
            <li><strong>Voluntary equal opportunity responses:</strong> Optional gender, veteran status, and ethnicity selections. Every field offers a &ldquo;Prefer not to say&rdquo; option and answers do not affect consideration.</li>
            <li><strong>Employer &amp; general messages:</strong> Name, company, work email, phone number, role title, engagement preference, and message content.</li>
          </ul>

          <h2>2. Why we collect this information</h2>
          <p>
            We use submitted data strictly to evaluate candidacy for open executive and specialist
            mandates, match registered job seekers with relevant roles, respond to employer hiring
            briefs and general inquiries, satisfy client compliance screening requirements, and
            communicate directly with you about your submission.
          </p>

          <h2>3. Who can see your data</h2>
          <p>
            Application records, resumes, and message submissions are stored securely in access-controlled
            cloud storage and database collections. Security rules enforce write-only creation for
            public visitors: <strong>only authorized Piers Fisher Agency administrators</strong> can
            read, review, export, or delete submitted records and resume files.
          </p>
          <p>
            Your resume and profile are never shared with any prospective employer or third party
            without your explicit prior approval for that specific opportunity.
          </p>

          <h2>4. Local draft saving &amp; spam protection</h2>
          <p>
            To prevent accidental loss of progress on our multi-step application form, drafts are
            temporarily saved in your own browser&rsquo;s <code>localStorage</code> until you submit
            or clear the form (uploaded resume files are not stored in browser storage). Basic
            anti-spam checks, including hidden form fields and client-side rate limits, help keep
            submissions secure.
          </p>

          <h2>5. Data retention &amp; requesting deletion</h2>
          <p>
            We retain candidate and inquiry records only as long as necessary to fulfill recruiting
            purposes, respond to inquiries, or satisfy legal obligations. You may request access to,
            correction of, or permanent deletion of your personal data and resume at any time through
            our <a href="${CONTACT_PAGE_PATH}?subject=Data+or+privacy+request" class="email-inline-link">contact form</a>
            by selecting the subject <em>&ldquo;Data or privacy request&rdquo;</em> and including your
            reference number (if available). We process verified deletion requests promptly and
            confirm once completed.
          </p>

          <h2>6. Affiliate recruiter applications &amp; referral portal</h2>
          <p>
            Independent recruiters and boutique search partners who apply through <code>/affiliates</code>
            submit contact details, recruiting focus, network ranges, an optional website/profile link,
            optional device-uploaded profile documentation (PDF, DOC, or DOCX up to 5 MB), and a typed
            signature. Affiliate portal accounts are created strictly by invitation after approval;
            there is no public self sign-up.
          </p>
          <p>
            Active affiliate partners may submit candidate referrals and client leads only after
            confirming explicit consent. Uploaded referral resumes are stored in access-controlled
            storage scoped to the submitting partner and authorized administrators. Each affiliate
            can access only their own referrals, commission records, messages, and assigned resources.
            We never collect or store bank account numbers or payment card details inside the portal.
          </p>

          <h2>7. Contact us</h2>
          <p>
            Piers Fisher Agency LLC &middot; 450 Park Avenue, Suite 1800, New York, NY 10022<br />
            Inquiries: <a href="${CONTACT_PAGE_PATH}" class="email-inline-link">Send us a message</a>
          </p>
        </article>
      </div>
    </section>
  `;
}

onReady(() => {
  mountHeader("contact");
  mountFooter();
  renderPrivacyPage();
  initPreloader();
  initBackToTop();
  initCookieBanner();
  initReveal();
});
