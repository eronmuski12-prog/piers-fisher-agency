import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
} from "../data/contact";
import { renderImageHtml } from "../data/images";
import { subscribeSiteContent } from "../lib/firestore-service";
import { qs } from "../utils/dom";
import { bindFooterAdminTrigger } from "./admin-auth-modal";
import { renderFooterReviewSnippetsHtml } from "./reviews-ui";

export function mountFooter(): void {
  const host = qs("#site-footer");
  if (!host) {
    return;
  }

  const year = new Date().getFullYear();

  host.innerHTML = `
    <section class="footer-photo-band" aria-label="Client review highlights">
      ${renderImageHtml("sky-6", {
        className: "footer-photo-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      })}
      <div class="footer-photo-scrim" aria-hidden="true"></div>
      <div class="container footer-review-band-inner">
        <div class="footer-review-band-head">
          <span class="page-hero-kicker" style="margin:0;">Client &amp; Candidate Voices</span>
          <a href="reviews.html" class="text-link" style="color:#49cadc;">Read all reviews &rarr;</a>
        </div>
        <div class="footer-review-grid">
          ${renderFooterReviewSnippetsHtml()}
        </div>
      </div>
    </section>

    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand-col">
            <a href="index.html" class="footer-wordmark footer-logo-link" aria-label="Piers Fisher Agency">
              <img src="/logo-dark.svg" alt="Piers Fisher Agency" class="footer-logo" height="40" />
            </a>
            <p class="footer-tagline">
              Independent executive search and recruitment advisory serving corporate boards,
              investors, and high-growth employers across the United States.
            </p>
            <p class="footer-address">
              <span data-footer-addr-1>450 Park Avenue, Suite 1800</span><br />
              <span data-footer-addr-2>New York, NY 10022</span><br />
              <a href="tel:+12125550194" data-footer-phone>+1 (212) 555-0194</a><br />
              <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>
            </p>
          </div>

          <div class="footer-col">
            <h2 class="footer-heading">Firm</h2>
            <ul class="footer-list">
              <li><a href="about.html">About Us</a></li>
              <li><a href="services.html">Search Services</a></li>
              <li><a href="gallery.html">Gallery</a></li>
              <li><a href="reviews.html">Client Reviews</a></li>
              <li><a href="blog.html">Insights</a></li>
              <li><a href="contact.html">Contact</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h2 class="footer-heading">Clients &amp; Talent</h2>
            <ul class="footer-list">
              <li><a href="jobs.html">US Open Roles</a></li>
              <li><a href="employers.html">Hire With Us</a></li>
              <li><a href="candidates.html">Candidate Advisory</a></li>
              <li><a href="services.html#process">Our Process</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h2 class="footer-heading">US Offices</h2>
            <ul class="footer-list footer-offices">
              <li>New York · 450 Park Avenue</li>
              <li>Chicago · 155 North Wacker</li>
              <li>Boston · 100 Federal Street</li>
              <li>San Francisco · 525 Market Street</li>
            </ul>
          </div>
        </div>

        <div class="footer-intl-note">
          <span>We also recruit internationally</span>
          <span aria-hidden="true">·</span>
          <span data-footer-intl-countries>United Kingdom, Canada, Switzerland, Germany, Netherlands, Singapore, Australia</span>
        </div>

        <div class="footer-bottom">
          <p class="footer-copy"><span class="footer-copyright-symbol" data-admin-trigger>&copy;</span> ${year} Piers Fisher Agency LLC. All rights reserved.</p>
          <div class="footer-legal">
            <a href="privacy.html">Privacy Notice</a>
            <span aria-hidden="true">·</span>
            <a href="contact.html">Equal Opportunity Employer</a>
            <span aria-hidden="true">·</span>
            <a href="contact.html">Confidentiality Notice</a>
          </div>
        </div>
      </div>
    </footer>
  `;

  bindFooterAdminTrigger(host.querySelector<HTMLElement>("[data-admin-trigger]"));

  subscribeSiteContent((content) => {
    const addr1 = host.querySelector<HTMLElement>("[data-footer-addr-1]");
    const addr2 = host.querySelector<HTMLElement>("[data-footer-addr-2]");
    const phone = host.querySelector<HTMLAnchorElement>("[data-footer-phone]");
    const intl = host.querySelector<HTMLElement>("[data-footer-intl-countries]");
    if (addr1) addr1.textContent = content.contactAddressLine1;
    if (addr2) addr2.textContent = content.contactAddressLine2;
    if (phone) {
      phone.textContent = content.contactPhone;
      const digits = content.contactPhone.replace(/[^\d+]/g, "");
      if (digits) phone.href = `tel:${digits}`;
    }
    if (intl) intl.textContent = content.internationalCountries;
  });
}
