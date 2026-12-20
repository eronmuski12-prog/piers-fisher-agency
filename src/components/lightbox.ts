import { escapeHtml } from "../utils/dom";
import { buildPlaceholderDataUri } from "../utils/image-fallback";

export interface LightboxSlide {
  readonly src: string;
  readonly alt: string;
  readonly caption: string;
  readonly meta: string;
}

export interface LightboxController {
  open(slides: readonly LightboxSlide[], startIndex: number): void;
  close(): void;
}

export function createLightbox(): LightboxController {
  const existing = document.getElementById("pf-lightbox");
  if (existing) {
    existing.remove();
  }

  const root = document.createElement("div");
  root.id = "pf-lightbox";
  root.className = "lightbox";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Image gallery viewer");
  root.hidden = true;
  root.innerHTML = `
    <div class="lightbox-top">
      <span class="lightbox-counter" data-lb-counter>1 / 1</span>
      <button type="button" class="lightbox-close" data-lb-close aria-label="Close image viewer">&times;</button>
    </div>
    <div class="lightbox-stage">
      <button type="button" class="lightbox-nav lightbox-prev" data-lb-prev aria-label="Previous image">&#8592;</button>
      <figure class="lightbox-figure">
        <img class="lightbox-image" data-lb-img alt="" />
        <figcaption class="lightbox-caption">
          <strong data-lb-caption></strong>
          <span data-lb-meta></span>
        </figcaption>
      </figure>
      <button type="button" class="lightbox-nav lightbox-next" data-lb-next aria-label="Next image">&#8594;</button>
    </div>
  `;
  document.body.appendChild(root);

  const imgEl = root.querySelector<HTMLImageElement>("[data-lb-img]");
  const counterEl = root.querySelector<HTMLElement>("[data-lb-counter]");
  const captionEl = root.querySelector<HTMLElement>("[data-lb-caption]");
  const metaEl = root.querySelector<HTMLElement>("[data-lb-meta]");
  const closeBtn = root.querySelector<HTMLButtonElement>("[data-lb-close]");
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-lb-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-lb-next]");

  let slides: readonly LightboxSlide[] = [];
  let currentIndex = 0;
  let touchStartX = 0;
  let lastFocused: HTMLElement | null = null;

  const render = (): void => {
    const slide = slides[currentIndex];
    if (!slide || !imgEl) {
      return;
    }
    imgEl.onerror = () => {
      imgEl.onerror = null;
      imgEl.src = buildPlaceholderDataUri(escapeHtml(slide.caption));
    };
    imgEl.src = slide.src;
    imgEl.alt = slide.alt;
    if (counterEl) {
      counterEl.textContent = `${currentIndex + 1} / ${slides.length}`;
    }
    if (captionEl) {
      captionEl.textContent = slide.caption;
    }
    if (metaEl) {
      metaEl.textContent = slide.meta;
    }
  };

  const step = (delta: number): void => {
    if (slides.length === 0) {
      return;
    }
    currentIndex = ((currentIndex + delta) % slides.length + slides.length) % slides.length;
    render();
  };

  const close = (): void => {
    if (root.hidden) {
      return;
    }
    root.classList.remove("is-open");
    document.body.classList.remove("nav-locked");
    window.setTimeout(() => {
      root.hidden = true;
      lastFocused?.focus();
    }, 180);
  };

  const open = (newSlides: readonly LightboxSlide[], startIndex: number): void => {
    if (newSlides.length === 0) {
      return;
    }
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    slides = newSlides;
    currentIndex = Math.max(0, Math.min(startIndex, slides.length - 1));
    render();
    root.hidden = false;
    document.body.classList.add("nav-locked");
    window.requestAnimationFrame(() => {
      root.classList.add("is-open");
      closeBtn?.focus();
    });
  };

  closeBtn?.addEventListener("click", close);
  prevBtn?.addEventListener("click", () => step(-1));
  nextBtn?.addEventListener("click", () => step(1));

  root.addEventListener("click", (event) => {
    if (event.target === root || event.target === root.querySelector(".lightbox-stage")) {
      close();
    }
  });

  root.addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.changedTouches[0]?.clientX ?? 0;
    },
    { passive: true },
  );
  root.addEventListener(
    "touchend",
    (event) => {
      const endX = event.changedTouches[0]?.clientX ?? 0;
      const delta = endX - touchStartX;
      if (Math.abs(delta) > 45) {
        step(delta < 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  document.addEventListener("keydown", (event) => {
    if (root.hidden) {
      return;
    }
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowRight") {
      step(1);
    } else if (event.key === "ArrowLeft") {
      step(-1);
    }
  });

  return { open, close };
}
