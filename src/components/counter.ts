import { prefersReducedMotion, qsa } from "../utils/dom";

export function initCounters(root: ParentNode = document): void {
  const elements = qsa<HTMLElement>("[data-counter]", root);
  if (elements.length === 0) {
    return;
  }

  const animate = (el: HTMLElement): void => {
    if (el.dataset.counted === "true") {
      return;
    }
    el.dataset.counted = "true";

    const target = Number(el.dataset.counter ?? "0");
    const suffix = el.dataset.suffix ?? "";
    const prefix = el.dataset.prefix ?? "";

    if (prefersReducedMotion() || Number.isNaN(target)) {
      el.textContent = `${prefix}${target.toLocaleString("en-US")}${suffix}`;
      return;
    }

    const duration = 1200;
    const startTime = performance.now();

    const step = (now: number): void => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(target * eased);
      el.textContent = `${prefix}${current.toLocaleString("en-US")}${suffix}`;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };

    window.requestAnimationFrame(step);
  };

  if (!("IntersectionObserver" in window)) {
    elements.forEach(animate);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.target instanceof HTMLElement) {
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2 },
  );

  elements.forEach((el) => observer.observe(el));
}
