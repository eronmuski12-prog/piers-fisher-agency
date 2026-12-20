export function initPreloader(): void {
  if (document.querySelector(".page-preloader")) {
    return;
  }

  const loader = document.createElement("div");
  loader.className = "page-preloader";
  loader.setAttribute("aria-hidden", "true");
  loader.innerHTML = `<div class="preloader-inner"><span class="preloader-mark">PF</span><span class="preloader-line"></span></div>`;
  document.body.appendChild(loader);

  const dismiss = (): void => {
    loader.classList.add("is-hidden");
    window.setTimeout(() => loader.remove(), 420);
  };

  if (document.readyState === "complete") {
    window.setTimeout(dismiss, 140);
  } else {
    window.addEventListener("load", () => window.setTimeout(dismiss, 120), { once: true });
    window.setTimeout(dismiss, 900);
  }
}
