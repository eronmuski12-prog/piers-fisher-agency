import { readStorage, writeStorage } from "../utils/storage";

const COOKIE_KEY = "pf-cookie-consent";

export function initCookieBanner(): void {
  if (readStorage(COOKIE_KEY)) {
    return;
  }

  const banner = document.createElement("aside");
  banner.className = "cookie-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", "Cookie preferences");
  banner.innerHTML = `
    <p class="cookie-text">
      We use essential cookies to keep this site functioning and remember your display preferences.
    </p>
    <div class="cookie-actions">
      <button type="button" class="btn btn-outline btn-sm" data-cookie-decline>Essential only</button>
      <button type="button" class="btn btn-primary btn-sm" data-cookie-accept>Accept</button>
    </div>
  `;

  document.body.appendChild(banner);

  window.setTimeout(() => banner.classList.add("is-visible"), 450);

  const close = (choice: string): void => {
    writeStorage(COOKIE_KEY, choice);
    banner.classList.remove("is-visible");
    window.setTimeout(() => banner.remove(), 260);
  };

  banner.querySelector("[data-cookie-accept]")?.addEventListener("click", () => close("accepted"));
  banner.querySelector("[data-cookie-decline]")?.addEventListener("click", () => close("essential"));
}
