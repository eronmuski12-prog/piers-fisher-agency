import {
  CONTACT_EMAIL_ARIA_LABEL,
  CONTACT_MAILTO,
  CONTACT_PHONE_ARIA_LABEL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_HREF,
} from "../data/contact";
import type { NavKey } from "../types";
import { qs } from "../utils/dom";
import { initThemeToggle, renderThemeToggleButton } from "./theme-toggle";

interface NavItem {
  readonly key: NavKey;
  readonly label: string;
  readonly href: string;
}

const PRIMARY_NAV: readonly NavItem[] = [
  { key: "about", label: "About", href: "/about" },
  { key: "services", label: "Services", href: "/services" },
  { key: "jobs", label: "Jobs", href: "/jobs" },
  { key: "employers", label: "Employers", href: "/employers" },
  { key: "candidates", label: "Candidates", href: "/candidates" },
  { key: "gallery", label: "Gallery", href: "/gallery" },
  { key: "reviews", label: "Reviews", href: "/reviews" },
  { key: "blog", label: "Insights", href: "/blog" },
  { key: "contact", label: "Contact", href: "/contact" },
];

export function mountHeader(activePage: NavKey): void {
  const host = qs("#site-header");
  if (!host) {
    return;
  }

  const navLinksHtml = PRIMARY_NAV.map((item) => {
    const isCurrent = item.key === activePage;
    return `<a href="${item.href}" class="nav-link${isCurrent ? " is-active" : ""}"${isCurrent ? ' aria-current="page"' : ""}>${item.label}</a>`;
  }).join("");

  const mobileLinksHtml = PRIMARY_NAV.map((item) => {
    const isCurrent = item.key === activePage;
    return `<a href="${item.href}" class="mobile-nav-link${isCurrent ? " is-active" : ""}"${isCurrent ? ' aria-current="page"' : ""}>${item.label}</a>`;
  }).join("");

  const isOverlayHero = activePage === "index";

  host.innerHTML = `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <header class="site-header${isOverlayHero ? " is-overlay" : ""}" data-site-header>
      <div class="container header-inner">
        <a href="/" class="brand-wordmark" aria-label="Piers Fisher Agency">
          <img src="/assets/aistudio/logo-light_0f905741.png" alt="Piers Fisher Agency" class="brand-logo brand-logo-light" height="40" />
          <img src="/assets/aistudio/logo-dark_65e9bd46.png" alt="Piers Fisher Agency" class="brand-logo brand-logo-dark" height="40" />
        </a>
        <nav class="primary-nav" aria-label="Primary navigation">
          ${navLinksHtml}
        </nav>
        <div class="header-actions">
          <a href="${CONTACT_PHONE_HREF}" class="header-phone-link" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
          <a href="${CONTACT_MAILTO}" class="header-email-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
          ${renderThemeToggleButton()}
          <button type="button" class="menu-toggle" data-menu-toggle aria-label="Open navigation menu" aria-expanded="false" aria-controls="mobile-nav-drawer">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
              <line x1="4" y1="9" x2="20" y2="9"></line>
              <line x1="4" y1="15" x2="20" y2="15"></line>
            </svg>
          </button>
        </div>
      </div>
    </header>
    <div class="mobile-nav-backdrop" data-menu-backdrop hidden></div>
    <nav id="mobile-nav-drawer" class="mobile-nav-drawer" data-mobile-drawer aria-label="Mobile navigation" aria-hidden="true">
      <div class="mobile-nav-head">
        <span class="mobile-nav-title">Menu</span>
        <button type="button" class="theme-toggle" data-menu-close aria-label="Close navigation menu">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <line x1="5" y1="5" x2="19" y2="19"></line>
            <line x1="19" y1="5" x2="5" y2="19"></line>
          </svg>
        </button>
      </div>
      <div class="mobile-nav-links">
        <a href="/" class="mobile-nav-link${activePage === "index" ? " is-active" : ""}">Home</a>
        ${mobileLinksHtml}
        <a href="${CONTACT_PHONE_HREF}" class="mobile-nav-link" aria-label="${CONTACT_PHONE_ARIA_LABEL}">${CONTACT_PHONE_DISPLAY}</a>
        <a href="${CONTACT_MAILTO}" class="mobile-nav-link mobile-email-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
      </div>
    </nav>
  `;

  initThemeToggle();
  bindStickyHeader();
  bindMobileMenu();
}

function bindStickyHeader(): void {
  const header = qs("[data-site-header]");
  if (!header) {
    return;
  }

  const sync = (): void => {
    header.classList.toggle("is-scrolled", window.scrollY > 36);
  };

  sync();
  window.addEventListener("scroll", sync, { passive: true });
}

function bindMobileMenu(): void {
  const toggleBtn = qs<HTMLButtonElement>("[data-menu-toggle]");
  const closeBtn = qs<HTMLButtonElement>("[data-menu-close]");
  const drawer = qs<HTMLElement>("[data-mobile-drawer]");
  const backdrop = qs<HTMLElement>("[data-menu-backdrop]");
  if (!toggleBtn || !closeBtn || !drawer || !backdrop) {
    return;
  }

  const setOpen = (open: boolean): void => {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    toggleBtn.setAttribute("aria-expanded", String(open));
    backdrop.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
      closeBtn.focus();
    } else {
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener("click", () => setOpen(true));
  closeBtn.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));

  drawer.querySelectorAll<HTMLAnchorElement>(".mobile-nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      toggleBtn.setAttribute("aria-expanded", "false");
      backdrop.hidden = true;
      document.body.style.overflow = "";
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) {
      setOpen(false);
    }
  });
}
