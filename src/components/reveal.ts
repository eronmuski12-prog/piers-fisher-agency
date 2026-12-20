import { prefersReducedMotion, qsa } from "../utils/dom";

export function initReveal(root: ParentNode = document): void {
  const nodes = qsa<HTMLElement>("[data-reveal]", root);
  if (nodes.length === 0) {
    return;
  }

  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    nodes.forEach((node) => node.classList.add("is-revealed"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.target instanceof HTMLElement) {
          const delay = Number(entry.target.dataset.revealDelay ?? "0");
          if (delay > 0) {
            entry.target.style.transitionDelay = `${delay}ms`;
          }
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -36px 0px" },
  );

  nodes.forEach((node) => observer.observe(node));
}

export function initParallax(root: ParentNode = document): void {
  const targets = qsa<HTMLElement>("[data-parallax]", root);
  if (targets.length === 0 || prefersReducedMotion()) {
    return;
  }

  let ticking = false;
  const update = (): void => {
    if (document.visibilityState === "hidden") {
      ticking = false;
      return;
    }
    const viewH = window.innerHeight;
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -160 || rect.top > viewH + 160) {
        return;
      }
      const speed = Number(el.dataset.parallax ?? "0.18");
      const layer = Number(el.dataset.parallaxLayer ?? "1");
      const centerOffset = rect.top + rect.height / 2 - viewH / 2;
      const translateY = Math.round(centerOffset * speed * layer * -0.42);
      el.style.transform = `translate3d(0, ${translateY}px, 0) scale(1.12)`;
    });
    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true },
  );

  update();
}
