import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
  CONTACT_PHONE_ARIA_LABEL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
  formatPhoneTelHref,
} from "../data/contact";
import { subscribeSiteContent } from "../lib/firestore-service";
import { qs } from "../utils/dom";
import { bindFooterAdminTrigger } from "./admin-auth-modal";

export function mountFooter(): void {
  const host = qs("#site-footer");
  if (!host) {
    return;
  }

  const year = new Date().getFullYear();

  host.innerHTML = `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand-col">
            <a href="/" class="footer-wordmark footer-logo-link" aria-label="Piers Fisher Agency">
              <img src="/assets/aistudio/logo-light_0f905741.png" alt="Piers Fisher Agency" class="footer-logo footer-logo-light" height="56" />
              <img src="/assets/aistudio/logo-dark_65e9bd46.png" alt="Piers Fisher Agency" class="footer-logo footer-logo-dark" height="56" />
            </a>
            <p class="footer-tagline">
              Independent executive search and recruitment advisory serving corporate boards,
              investors, and high-growth employers across the United States.
            </p>
            <p class="footer-address">
              <span data-footer-addr-1>450 Park Avenue, Suite 1800</span><br />
              <span data-footer-addr-2>New York, NY 10022</span><br />
              <a href="${CONTACT_PHONE_HREF}" data-footer-phone aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a><br />
              <a href="${CONTACT_MAILTO}" class="email-inline-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">${CONTACT_EMAIL}</a>
            </p>
          </div>

          <div class="footer-col">
            <h2 class="footer-heading">Firm</h2>
            <ul class="footer-list">
              <li><a href="/about">About Us</a></li>
              <li><a href="/services">Search Services</a></li>
              <li><a href="/gallery">Gallery</a></li>
              <li><a href="/reviews">Reviews</a></li>
              <li><a href="/blog">Insights</a></li>
              <li><a href="/contact">Contact</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h2 class="footer-heading">Clients &amp; Talent</h2>
            <ul class="footer-list">
              <li><a href="/jobs">US Open Roles</a></li>
              <li><a href="/employers">Hire With Us</a></li>
              <li><a href="/candidates">Candidate Advisory</a></li>
              <li><a href="/services#process">Our Process</a></li>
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
            <a href="/privacy">Privacy Notice</a>
            <span aria-hidden="true">·</span>
            <a href="/contact">Equal Opportunity Employer</a>
            <span aria-hidden="true">·</span>
            <a href="/contact">Confidentiality Notice</a>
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
      const display = content.contactPhone || CONTACT_PHONE_DISPLAY;
      phone.textContent = display;
      phone.href = formatPhoneTelHref(display);
      phone.setAttribute("aria-label", CONTACT_PHONE_ARIA_LABEL);
    }
    if (intl) intl.textContent = content.internationalCountries;
  });
}
