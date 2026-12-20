import { CONTACT_EMAIL_ARIA_LABEL, CONTACT_MAILTO } from "../data/contact";
import type { NavKey } from "../types";
import { qs } from "../utils/dom";
import { initThemeToggle, renderThemeToggleButton } from "./theme-toggle";

interface NavItem {
  readonly key: NavKey;
  readonly label: string;
  readonly href: string;
}

const PRIMARY_NAV: readonly NavItem[] = [
  { key: "about", label: "About", href: "about.html" },
  { key: "services", label: "Services", href: "services.html" },
  { key: "jobs", label: "Jobs", href: "jobs.html" },
  { key: "employers", label: "Employers", href: "employers.html" },
  { key: "candidates", label: "Candidates", href: "candidates.html" },
  { key: "gallery", label: "Gallery", href: "gallery.html" },
  { key: "reviews", label: "Reviews", href: "reviews.html" },
  { key: "blog", label: "Insights", href: "blog.html" },
  { key: "contact", label: "Contact", href: "contact.html" },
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
        <a href="index.html" class="brand-wordmark" aria-label="Piers Fisher Agency">
          <img src="/logo-light.svg" alt="Piers Fisher Agency" class="brand-logo brand-logo-light" height="40" />
          <img src="/logo-dark.svg" alt="Piers Fisher Agency" class="brand-logo brand-logo-dark" height="40" />
        </a>
        <nav class="primary-nav" aria-label="Primary navigation">
          ${navLinksHtml}
        </nav>
        <div class="header-actions">
          <a href="tel:+12125550194" class="header-phone-link" aria-label="Call Piers Fisher Agency">(212) 555-0194</a>
          <a href="${CONTACT_MAILTO}" class="header-email-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
          ${renderThemeToggleButton()}
          <button type="button" class="menu-toggle" data-menu-toggle aria-label="Open navigation menu" aria-expanded="false" aria-controls="mobile-nav-drawer">
            <span class="menu-bar"></span>
            <span class="menu-bar"></span>
          </button>
        </div>
      </div>
    </header>
    <div class="mobile-nav-backdrop" data-menu-backdrop hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-nav-drawer" data-mobile-drawer aria-label="Mobile navigation" aria-hidden="true">
      <div class="mobile-nav-top">
        <a href="index.html" class="brand-wordmark" aria-label="Piers Fisher Agency">
          <img src="/logo-light.svg" alt="Piers Fisher Agency" class="brand-logo brand-logo-light" height="40" />
          <img src="/logo-dark.svg" alt="Piers Fisher Agency" class="brand-logo brand-logo-dark" height="40" />
        </a>
        <button type="button" class="mobile-close" data-menu-close aria-label="Close navigation menu">&times;</button>
      </div>
      <nav class="mobile-nav-links" aria-label="Mobile links">
        <a href="index.html" class="mobile-nav-link${activePage === "index" ? " is-active" : ""}">Home</a>
        ${mobileLinksHtml}
        <a href="tel:+12125550194" class="mobile-nav-link">Call (212) 555-0194</a>
        <a href="${CONTACT_MAILTO}" class="mobile-nav-link mobile-email-link" aria-label="${CONTACT_EMAIL_ARIA_LABEL}">Email us</a>
      </nav>
      <div class="mobile-nav-footer">
        <a href="jobs.html" class="btn btn-primary btn-full">Explore US Roles</a>
        <a href="employers.html#hiring-form" class="btn btn-outline btn-full">Hire Leadership</a>
      </div>
    </aside>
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
  if (!toggleBtn || !drawer || !backdrop) {
    return;
  }

  const setOpen = (open: boolean): void => {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
    toggleBtn.setAttribute("aria-expanded", String(open));
    toggleBtn.classList.toggle("is-open", open);
    backdrop.hidden = !open;
    document.body.classList.toggle("nav-locked", open);
    if (open) {
      closeBtn?.focus();
    } else {
      toggleBtn.focus();
    }
  };

  toggleBtn.addEventListener("click", () => {
    const isOpen = drawer.classList.contains("is-open");
    setOpen(!isOpen);
  });

  closeBtn?.addEventListener("click", () => setOpen(false));
  backdrop.addEventListener("click", () => setOpen(false));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) {
      setOpen(false);
    }
  });
}
