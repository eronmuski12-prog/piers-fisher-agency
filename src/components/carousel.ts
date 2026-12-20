import { prefersReducedMotion, qsa } from "../utils/dom";

export interface CarouselOptions {
  readonly intervalMs?: number;
  readonly pauseOnHover?: boolean;
}

export interface CarouselController {
  goTo(index: number): void;
  next(): void;
  prev(): void;
  destroy(): void;
}

export function initCarousel(
  root: HTMLElement,
  options: CarouselOptions = {},
): CarouselController {
  const slides = qsa<HTMLElement>("[data-carousel-slide]", root);
  const dots = qsa<HTMLButtonElement>("[data-carousel-dot]", root);
  const prevBtn = root.querySelector<HTMLButtonElement>("[data-carousel-prev]");
  const nextBtn = root.querySelector<HTMLButtonElement>("[data-carousel-next]");
  const intervalMs = options.intervalMs ?? 5500;
  const pauseOnHover = options.pauseOnHover ?? true;

  let activeIndex = 0;
  let timerId: number | null = null;
  let isPaused = false;
  let touchStartX = 0;

  const render = (): void => {
    slides.forEach((slide, idx) => {
      const active = idx === activeIndex;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    dots.forEach((dot, idx) => {
      const active = idx === activeIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });
  };

  const goTo = (index: number): void => {
    if (slides.length === 0) {
      return;
    }
    activeIndex = ((index % slides.length) + slides.length) % slides.length;
    render();
  };

  const next = (): void => goTo(activeIndex + 1);
  const prev = (): void => goTo(activeIndex - 1);

  const stopTimer = (): void => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const startTimer = (): void => {
    stopTimer();
    if (slides.length <= 1 || isPaused || prefersReducedMotion()) {
      return;
    }
    timerId = window.setInterval(next, intervalMs);
  };

  const handleMouseEnter = (): void => {
    isPaused = true;
    stopTimer();
  };

  const handleMouseLeave = (): void => {
    isPaused = false;
    startTimer();
  };

  const handleTouchStart = (event: TouchEvent): void => {
    touchStartX = event.changedTouches[0]?.clientX ?? 0;
  };

  const handleTouchEnd = (event: TouchEvent): void => {
    const endX = event.changedTouches[0]?.clientX ?? 0;
    const delta = endX - touchStartX;
    if (Math.abs(delta) > 45) {
      if (delta < 0) {
        next();
      } else {
        prev();
      }
      startTimer();
    }
  };

  prevBtn?.addEventListener("click", () => {
    prev();
    startTimer();
  });

  nextBtn?.addEventListener("click", () => {
    next();
    startTimer();
  });

  dots.forEach((dot, idx) => {
    dot.addEventListener("click", () => {
      goTo(idx);
      startTimer();
    });
  });

  if (pauseOnHover) {
    root.addEventListener("mouseenter", handleMouseEnter);
    root.addEventListener("mouseleave", handleMouseLeave);
    root.addEventListener("focusin", handleMouseEnter);
    root.addEventListener("focusout", handleMouseLeave);
  }

  root.addEventListener("touchstart", handleTouchStart, { passive: true });
  root.addEventListener("touchend", handleTouchEnd, { passive: true });

  render();
  startTimer();

  return {
    goTo,
    next,
    prev,
    destroy: () => {
      stopTimer();
      root.removeEventListener("mouseenter", handleMouseEnter);
      root.removeEventListener("mouseleave", handleMouseLeave);
      root.removeEventListener("focusin", handleMouseEnter);
      root.removeEventListener("focusout", handleMouseLeave);
      root.removeEventListener("touchstart", handleTouchStart);
      root.removeEventListener("touchend", handleTouchEnd);
    },
  };
}
