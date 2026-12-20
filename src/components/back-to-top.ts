export function initBackToTop(): void {
  if (document.querySelector("[data-back-to-top]")) {
    return;
  }

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "back-to-top";
  btn.setAttribute("data-back-to-top", "true");
  btn.setAttribute("aria-label", "Back to top");
  btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
  document.body.appendChild(btn);

  const sync = (): void => {
    btn.classList.toggle("is-visible", window.scrollY > 420);
  };

  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  sync();
  window.addEventListener("scroll", sync, { passive: true });
}
