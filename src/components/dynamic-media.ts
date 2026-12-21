import {
  getImage,
  getImageUrl,
  imageLibrary,
  renderImageHtml,
} from "../data/images";
import { subscribeSiteImages } from "../lib/firestore-service";
import type {
  ActivityTickerItem,
  ImageAsset,
  ImageCategory,
  SiteImage,
  SiteImageCategory,
} from "../types";
import { escapeHtml, prefersReducedMotion, qsa } from "../utils/dom";
import { initImageFallbacks } from "../utils/image-fallback";
import { sanitizeExternalUrl } from "../utils/security";
import { createLightbox } from "./lightbox";
import type { LightboxSlide } from "./lightbox";

const MAX_CONCURRENT_HERO_PRELOAD = 1;
const MAX_CONCURRENT_MOSAIC_SWAPS = 2;

function isTabVisible(): boolean {
  return document.visibilityState !== "hidden";
}

export function initVisibilityPause(): void {
  const sync = (): void => {
    document.body.classList.toggle("tab-hidden", !isTabVisible());
  };
  sync();
  document.addEventListener("visibilitychange", sync);
}

/**
 * Pauses infinite marquees and tickers when scrolled off-screen to save GPU/CPU cycles.
 */
export function initOffscreenAnimationPause(root: ParentNode = document): void {
  if (!("IntersectionObserver" in window)) {
    return;
  }

  const targets = qsa<HTMLElement>(
    "[data-photo-marquee], .live-ticker-band, .marquee-wrap",
    root,
  );
  if (targets.length === 0) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.target instanceof HTMLElement) {
          entry.target.dataset.offscreen = entry.isIntersecting ? "false" : "true";
        }
      });
    },
    { threshold: 0.02, rootMargin: "120px 0px" },
  );

  targets.forEach((el) => observer.observe(el));
}

/**
 * Fades in blur-up placeholder images once full-resolution image decodes.
 */
export function initBlurUpImages(root: ParentNode = document): void {
  const imgs = qsa<HTMLImageElement>("img.blur-up-img", root);
  imgs.forEach((img) => {
    const done = (): void => {
      img.classList.add("is-loaded");
    };
    if (img.complete && img.naturalWidth > 0) {
      done();
    } else {
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    }
  });
}

/**
 * Branded wipe page transition for same-origin navigation links.
 */
export function initPageTransitions(): void {
  if (prefersReducedMotion()) {
    return;
  }

  let overlay = document.querySelector<HTMLElement>(".page-wipe-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "page-wipe-overlay";
    overlay.setAttribute("aria-hidden", "true");
    document.body.appendChild(overlay);
  }

  document.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    const target = event.target instanceof Element ? event.target.closest("a") : null;
    if (!target) {
      return;
    }
    const href = target.getAttribute("href");
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("http") ||
      target.target === "_blank"
    ) {
      return;
    }

    const currentUrl = new URL(window.location.href);
    const nextUrl = new URL(href, window.location.href);
    if (nextUrl.origin !== currentUrl.origin) {
      return;
    }
    if (currentUrl.pathname === nextUrl.pathname && currentUrl.search === nextUrl.search) {
      return;
    }

    event.preventDefault();
    overlay?.classList.add("is-entering");
    window.setTimeout(() => {
      window.location.href = nextUrl.toString();
    }, 260);
  });
}

/**
 * Pure full-bleed Ken Burns hero crossfade slideshow with zero controls, dots, indicators, or previews.
 * Only slide 0 is preloaded eagerly; remaining slides lazy-load in small batches and join rotation
 * strictly after they finish loading successfully. Failed slides are silently skipped.
 */
export function initKenBurnsHero(root: HTMLElement, intervalMs = 6200): void {
  const slides = qsa<HTMLElement>("[data-kb-slide]", root);
  const eyebrowEl = root.querySelector<HTMLElement>("[data-kb-eyebrow]");

  if (slides.length === 0) {
    return;
  }

  const readyOrder: number[] = [];
  let currentSlideIdx = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let isVisible = true;
  let loadQueueIndex = 1;
  let inFlightLoads = 0;

  const markReady = (index: number): void => {
    if (!readyOrder.includes(index)) {
      readyOrder.push(index);
    }
  };

  const applySlide = (slideIdx: number): void => {
    currentSlideIdx = slideIdx;
    elapsed = 0;

    slides.forEach((slide, idx) => {
      const active = idx === slideIdx;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
      const img = slide.querySelector("img");
      if (img && active) {
        img.classList.remove("kb-zoom");
        void img.offsetWidth;
        img.classList.add("kb-zoom");
      }
    });

    const current = slides[slideIdx];
    if (eyebrowEl && current?.dataset.eyebrow) {
      eyebrowEl.textContent = current.dataset.eyebrow;
    }
  };

  const pumpQueue = (): void => {
    while (inFlightLoads < MAX_CONCURRENT_HERO_PRELOAD && loadQueueIndex < slides.length) {
      const idx = loadQueueIndex;
      loadQueueIndex += 1;

      const slide = slides[idx];
      const img = slide?.querySelector<HTMLImageElement>("img");
      if (!img) {
        continue;
      }

      const deferSrc = img.dataset.deferSrc;
      const deferSrcset = img.dataset.deferSrcset;
      if (!deferSrc) {
        if (img.complete && img.naturalWidth > 0) {
          markReady(idx);
        }
        continue;
      }

      inFlightLoads += 1;
      const onFinish = (loaded: boolean): void => {
        inFlightLoads = Math.max(0, inFlightLoads - 1);
        if (loaded && img.naturalWidth > 0) {
          markReady(idx);
        }
        window.setTimeout(pumpQueue, 1400);
      };

      img.addEventListener("load", () => onFinish(true), { once: true });
      img.addEventListener("error", () => onFinish(false), { once: true });
      img.srcset = deferSrcset ?? "";
      img.src = deferSrc;
      img.removeAttribute("data-defer-src");
      img.removeAttribute("data-defer-srcset");
    }
  };

  const startLazyLoading = (): void => {
    if (slides.length <= 1 || prefersReducedMotion()) {
      return;
    }
    window.setTimeout(pumpQueue, 900);
  };

  const firstImg = slides[0]?.querySelector<HTMLImageElement>("img");
  if (firstImg) {
    if (firstImg.complete && firstImg.naturalWidth > 0) {
      markReady(0);
      startLazyLoading();
    } else {
      firstImg.addEventListener(
        "load",
        () => {
          markReady(0);
          startLazyLoading();
        },
        { once: true },
      );
      firstImg.addEventListener(
        "error",
        () => {
          startLazyLoading();
        },
        { once: true },
      );
    }
  } else {
    markReady(0);
    startLazyLoading();
  }

  applySlide(0);

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        root.dataset.offscreen = isVisible ? "false" : "true";
      },
      { threshold: 0.05 },
    );
    observer.observe(root);
  }

  const tick = (ts: number): void => {
    if (!lastTs) {
      lastTs = ts;
    }
    const delta = ts - lastTs;
    lastTs = ts;

    if (
      isVisible &&
      isTabVisible() &&
      !prefersReducedMotion() &&
      readyOrder.length > 1
    ) {
      elapsed += delta;
      if (elapsed >= intervalMs) {
        const pos = readyOrder.indexOf(currentSlideIdx);
        const nextSlideIdx = readyOrder[(pos + 1) % readyOrder.length];
        applySlide(nextSlideIdx);
      }
    }

    rafId = window.requestAnimationFrame(tick);
  };

  if (!prefersReducedMotion()) {
    rafId = window.requestAnimationFrame(tick);
  }

  window.addEventListener("beforeunload", () => window.cancelAnimationFrame(rafId), {
    once: true,
  });
}

/**
 * Renders an auto-shifting mosaic wall whose tiles crossfade on staggered timers when visible.
 */
export function renderMosaicWallHtml(
  assets: readonly ImageAsset[],
  categories: readonly ImageCategory[],
  wallId = "mosaic-wall",
): string {
  const poolKeys = categories
    .flatMap((cat) => imageLibrary[cat])
    .map((asset) => asset.id)
    .join(",");

  const tilesHtml = assets
    .map((asset, index) => {
      const sizeClass =
        index === 0 ? "mosaic-tile-tall" : index === 3 || index === 6 ? "mosaic-tile-wide" : "";
      return `
      <figure class="mosaic-tile ${sizeClass}" data-mosaic-tile="${index}">
        ${renderImageHtml(asset.id, {
          sizes: "(max-width: 768px) 50vw, 25vw",
          widths: [480, 800, 1024],
          lightboxCaption: asset.alt,
          lightboxMeta: "Piers Fisher Agency · Practice Archive",
        })}
        <figcaption class="mosaic-caption">
          <span>${escapeHtml(asset.alt)}</span>
        </figcaption>
      </figure>`;
    })
    .join("");

  const poolCats = categories.join(",");
  return `<div class="mosaic-wall" data-mosaic-wall="${escapeHtml(wallId)}" data-mosaic-pool="${escapeHtml(poolKeys)}" data-mosaic-cats="${escapeHtml(poolCats)}">${tilesHtml}</div>`;
}

export function initMosaicWalls(root: ParentNode = document): void {
  const walls = qsa<HTMLElement>("[data-mosaic-wall]", root);
  walls.forEach((wall) => {
    const pool = (wall.dataset.mosaicPool ?? "").split(",").filter(Boolean);
    const tiles = qsa<HTMLElement>("[data-mosaic-tile]", wall);
    if (pool.length <= tiles.length || tiles.length === 0) {
      return;
    }

    let isVisible = false;
    let isHovered = false;
    let activeSwaps = 0;
    let cursor = tiles.length;
    const timers: number[] = [];

    const pickNextKey = (): string => {
      const shownKeys = new Set(
        tiles
          .map((t) => t.querySelector("img")?.dataset.imageKey ?? "")
          .filter(Boolean),
      );
      for (let i = 0; i < pool.length; i += 1) {
        const key = pool[(cursor + i) % pool.length];
        if (!shownKeys.has(key)) {
          cursor = (cursor + i + 1) % pool.length;
          return key;
        }
      }
      const fallback = pool[cursor % pool.length];
      cursor = (cursor + 1) % pool.length;
      return fallback;
    };

    const swapTile = (tile: HTMLElement): void => {
      if (
        !isVisible ||
        isHovered ||
        !isTabVisible() ||
        prefersReducedMotion() ||
        activeSwaps >= MAX_CONCURRENT_MOSAIC_SWAPS
      ) {
        return;
      }
      const img = tile.querySelector<HTMLImageElement>("img");
      const cap = tile.querySelector<HTMLElement>("figcaption span");
      if (!img) {
        return;
      }

      const nextKey = pickNextKey();
      const nextAsset = getImage(nextKey);
      const nextSrc = getImageUrl(nextKey, 800, 75);

      activeSwaps += 1;
      const preload = new Image();
      preload.onload = () => {
        img.style.opacity = "0";
        window.setTimeout(() => {
          img.src = nextSrc;
          img.removeAttribute("srcset");
          img.dataset.imageKey = nextAsset.id;
          img.dataset.imageCategory = nextAsset.category ?? "offices";
          img.alt = nextAsset.alt;
          img.dataset.lightboxSrc = getImageUrl(nextKey, 1600, 75);
          img.dataset.lightboxCaption = nextAsset.alt;
          if (cap) {
            cap.textContent = nextAsset.alt;
          }
          img.style.opacity = "1";
          activeSwaps = Math.max(0, activeSwaps - 1);
        }, 320);
      };
      preload.onerror = () => {
        // Silently skip any image that fails to preload.
        activeSwaps = Math.max(0, activeSwaps - 1);
      };
      preload.src = nextSrc;
    };

    const startTimers = (): void => {
      stopTimers();
      if (prefersReducedMotion()) {
        return;
      }
      tiles.forEach((tile, idx) => {
        const delay = 4200 + (idx % 4) * 1650;
        const id = window.setInterval(() => swapTile(tile), delay);
        timers.push(id);
      });
    };

    const stopTimers = (): void => {
      timers.forEach((id) => window.clearInterval(id));
      timers.length = 0;
    };

    wall.addEventListener("mouseenter", () => {
      isHovered = true;
    });
    wall.addEventListener("mouseleave", () => {
      isHovered = false;
    });

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? false;
          wall.dataset.offscreen = isVisible ? "false" : "true";
          if (isVisible) {
            startTimers();
          } else {
            stopTimers();
          }
        },
        { threshold: 0.1 },
      );
      observer.observe(wall);
    } else {
      isVisible = true;
      startTimers();
    }
  });
}

/**
 * Dual-direction infinite photo marquee rows that pause on hover, off-screen & hidden tab.
 */
export function renderPhotoMarqueeHtml(
  rowA: readonly ImageAsset[],
  rowB: readonly ImageAsset[],
): string {
  const buildRow = (items: readonly ImageAsset[], reverse = false): string => {
    const cards = [...items, ...items]
      .map(
        (asset) => `
        <div class="photo-marquee-card">
          ${renderImageHtml(asset.id, {
            sizes: "320px",
            widths: [360, 640],
            lightboxCaption: asset.alt,
            lightboxMeta: "Piers Fisher Agency · Gallery",
          })}
        </div>`,
      )
      .join("");
    return `<div class="photo-marquee-row${reverse ? " is-reverse" : ""}"><div class="photo-marquee-track">${cards}</div></div>`;
  };

  return `<div class="photo-marquee-wrap" data-photo-marquee aria-label="Continuous recruitment photography showcase">
    ${buildRow(rowA, false)}
    ${buildRow(rowB, true)}
  </div>`;
}

/**
 * Draggable horizontal photo carousel with arrow controls & touch scroll.
 */
export function renderDraggableCarouselHtml(
  items: readonly ImageAsset[],
  id = "drag-carousel",
): string {
  const cards = items
    .map(
      (asset) => `
      <figure class="drag-slide">
        ${renderImageHtml(asset.id, {
          sizes: "(max-width: 768px) 82vw, 34vw",
          widths: [480, 800, 1024],
          lightboxCaption: asset.alt,
          lightboxMeta: "Click to inspect full photograph",
        })}
        <figcaption class="drag-slide-caption">${escapeHtml(asset.alt)}</figcaption>
      </figure>`,
    )
    .join("");

  return `
    <div class="drag-carousel" data-drag-carousel="${escapeHtml(id)}">
      <div class="drag-carousel-controls">
        <span class="meta-line">Drag or swipe horizontally &middot; click any photo to enlarge</span>
        <div class="carousel-arrows">
          <button type="button" class="carousel-btn" data-drag-prev aria-label="Scroll photos left">&#8592;</button>
          <button type="button" class="carousel-btn" data-drag-next aria-label="Scroll photos right">&#8594;</button>
        </div>
      </div>
      <div class="drag-track" data-drag-track tabindex="0" role="region" aria-label="Horizontal photography reel">
        ${cards}
      </div>
    </div>
  `;
}

export function initDraggableCarousels(root: ParentNode = document): void {
  qsa<HTMLElement>("[data-drag-carousel]", root).forEach((carousel) => {
    const track = carousel.querySelector<HTMLElement>("[data-drag-track]");
    const prevBtn = carousel.querySelector<HTMLButtonElement>("[data-drag-prev]");
    const nextBtn = carousel.querySelector<HTMLButtonElement>("[data-drag-next]");
    if (!track) {
      return;
    }

    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let moved = false;

    track.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch") {
        return;
      }
      isDown = true;
      moved = false;
      startX = event.pageX;
      startScroll = track.scrollLeft;
      track.classList.add("is-dragging");
    });

    window.addEventListener("pointermove", (event) => {
      if (!isDown) {
        return;
      }
      const delta = event.pageX - startX;
      if (Math.abs(delta) > 6) {
        moved = true;
      }
      track.scrollLeft = startScroll - delta * 1.25;
    });

    window.addEventListener("pointerup", () => {
      if (!isDown) {
        return;
      }
      isDown = false;
      track.classList.remove("is-dragging");
      if (moved) {
        window.setTimeout(() => {
          moved = false;
        }, 50);
      }
    });

    track.addEventListener(
      "click",
      (event) => {
        if (moved) {
          event.stopPropagation();
          event.preventDefault();
        }
      },
      true,
    );

    prevBtn?.addEventListener("click", () => {
      track.scrollBy({ left: -Math.round(track.clientWidth * 0.72), behavior: "smooth" });
    });
    nextBtn?.addEventListener("click", () => {
      track.scrollBy({ left: Math.round(track.clientWidth * 0.72), behavior: "smooth" });
    });
  });
}

/**
 * Before / After visual comparison slider (pointer draggable + range keyboard accessible).
 */
export function renderBeforeAfterHtml(options: {
  beforeKey: string;
  afterKey: string;
  beforeLabel: string;
  afterLabel: string;
  caption: string;
}): string {
  return `
    <div class="ba-slider" data-ba-slider>
      <div class="ba-frame">
        ${renderImageHtml(options.afterKey, {
          className: "ba-img ba-img-after",
          sizes: "(max-width: 900px) 100vw, 70vw",
          widths: [640, 1024, 1400],
          blurUp: false,
        })}
        <div class="ba-before-wrap" data-ba-wrap style="clip-path: inset(0 50% 0 0);">
          ${renderImageHtml(options.beforeKey, {
            className: "ba-img ba-img-before",
            sizes: "(max-width: 900px) 100vw, 70vw",
            widths: [640, 1024, 1400],
            blurUp: false,
          })}
        </div>
        <span class="ba-label ba-label-left">${escapeHtml(options.beforeLabel)}</span>
        <span class="ba-label ba-label-right">${escapeHtml(options.afterLabel)}</span>
        <div class="ba-divider" data-ba-divider style="left: 50%;" aria-hidden="true">
          <span class="ba-handle">&#8596;</span>
        </div>
        <input
          type="range"
          min="5"
          max="95"
          value="50"
          class="ba-range"
          data-ba-range
          aria-label="Compare ${escapeHtml(options.beforeLabel)} and ${escapeHtml(options.afterLabel)}"
        />
      </div>
      <p class="meta-line" style="margin-top:0.75rem;">${escapeHtml(options.caption)}</p>
    </div>
  `;
}

export function initBeforeAfterSliders(root: ParentNode = document): void {
  qsa<HTMLElement>("[data-ba-slider]", root).forEach((slider) => {
    const range = slider.querySelector<HTMLInputElement>("[data-ba-range]");
    const wrap = slider.querySelector<HTMLElement>("[data-ba-wrap]");
    const divider = slider.querySelector<HTMLElement>("[data-ba-divider]");
    if (!range || !wrap || !divider) {
      return;
    }

    const sync = (): void => {
      const pct = Number(range.value);
      wrap.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      divider.style.left = `${pct}%`;
    };

    range.addEventListener("input", sync);
    sync();
  });
}

/**
 * Sticky split section where the sticky photograph swaps as user scrolls through steps.
 */
export function initStickySplits(root: ParentNode = document): void {
  qsa<HTMLElement>("[data-sticky-split]", root).forEach((section) => {
    const steps = qsa<HTMLElement>("[data-sticky-step]", section);
    const visuals = qsa<HTMLElement>("[data-sticky-visual]", section);
    if (steps.length === 0 || visuals.length === 0 || !("IntersectionObserver" in window)) {
      return;
    }

    const activate = (index: number): void => {
      steps.forEach((step, idx) => step.classList.toggle("is-active", idx === index));
      visuals.forEach((vis, idx) => {
        const active = idx === index;
        vis.classList.toggle("is-active", active);
        vis.setAttribute("aria-hidden", String(!active));
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            const idx = Number(entry.target.dataset.stickyStep ?? "0");
            activate(idx);
          }
        });
      },
      { rootMargin: "-32% 0px -38% 0px", threshold: 0.05 },
    );

    steps.forEach((step) => observer.observe(step));
    activate(0);
  });
}

/**
 * Live activity ticker over an image band (placements & newly opened US roles).
 */
export function renderLiveTickerHtml(
  items: readonly ActivityTickerItem[],
  bgImageKey: string,
): string {
  const repeated = [...items, ...items]
    .map(
      (item) => `
      <span class="ticker-item">
        <strong>${escapeHtml(item.label)}:</strong>
        <span>${escapeHtml(item.detail)}</span>
        <span class="ticker-time">&middot; ${escapeHtml(item.timeAgo)}</span>
      </span>`,
    )
    .join("");

  return `
    <section class="live-ticker-band" aria-label="Recent firm placement and role activity">
      ${renderImageHtml(bgImageKey, {
        className: "live-ticker-bg",
        sizes: "100vw",
        widths: [800, 1280, 1920],
        blurUp: false,
      })}
      <div class="live-ticker-scrim" aria-hidden="true"></div>
      <div class="live-ticker-inner">
        <span class="live-ticker-label">Recent Activity</span>
        <div class="live-ticker-viewport">
          <div class="live-ticker-track">${repeated}</div>
        </div>
      </div>
    </section>
  `;
}

/**
 * Global lightbox launcher for any image carrying [data-lightbox-src].
 */
export function initGlobalLightbox(root: ParentNode = document): void {
  const lightbox = createLightbox();
  root.addEventListener("click", (event) => {
    const img =
      event.target instanceof Element
        ? event.target.closest<HTMLImageElement>("img[data-lightbox-src]")
        : null;
    if (!img) {
      return;
    }
    const allImgs = qsa<HTMLImageElement>("img[data-lightbox-src]");
    const index = Math.max(0, allImgs.indexOf(img));
    const slides: LightboxSlide[] = allImgs.map((el) => ({
      src: el.dataset.lightboxSrc ?? el.src,
      alt: el.alt,
      caption: el.dataset.lightboxCaption ?? el.alt,
      meta: el.dataset.lightboxMeta ?? "Piers Fisher Agency",
    }));
    lightbox.open(slides, index);
  });
}

const IMAGE_TO_SITE_CATEGORY: Partial<Record<ImageCategory, SiteImageCategory>> = {
  interviews: "interviews",
  panelInterviews: "interviews",
  handshakes: "handshakes",
  offices: "offices",
  boardrooms: "offices",
  coworkingSpaces: "offices",
  skylines: "skylines",
  cityScenes: "skylines",
  networkingEvents: "networking",
  conferences: "networking",
  careerFairs: "networking",
  onboarding: "onboarding",
  training: "onboarding",
  mentoring: "onboarding",
  teamCelebrations: "team",
  workshops: "team",
  whiteboards: "team",
  portraits: "portraits",
  candidatesAtLaptops: "portraits",
  resumeReviews: "interviews",
  videoCalls: "interviews",
  remoteWork: "offices",
};

function preloadAndSwapImg(
  img: HTMLImageElement,
  url: string,
  altText: string,
  meta = "Piers Fisher Agency · Live Archive",
  onAfter?: () => void,
): void {
  const safe = sanitizeExternalUrl(url);
  if (!safe || img.dataset.liveSrc === safe) {
    return;
  }
  const probe = new Image();
  probe.onload = () => {
    if (probe.naturalWidth === 0) return;
    img.src = safe;
    img.removeAttribute("srcset");
    img.removeAttribute("data-defer-src");
    img.removeAttribute("data-defer-srcset");
    img.dataset.liveSrc = safe;
    if (altText) {
      img.alt = altText;
      img.dataset.lightboxCaption = altText;
    }
    img.dataset.lightboxSrc = safe;
    img.dataset.lightboxMeta = meta;
    img.classList.add("is-loaded");
    onAfter?.();
  };
  probe.onerror = () => {
    // Silently skip broken URLs.
  };
  probe.src = safe;
}

export function getActiveSiteImagesByCategories(
  images: readonly SiteImage[],
  categories: readonly SiteImageCategory[],
): SiteImage[] {
  const catSet = new Set<SiteImageCategory>(categories);
  return images.filter((img) => img.active && Boolean(sanitizeExternalUrl(img.url)) && catSet.has(img.category));
}

function applyLiveSiteImagesToDom(images: readonly SiteImage[]): void {
  const active = images.filter((img) => img.active && Boolean(sanitizeExternalUrl(img.url)));
  if (active.length === 0) {
    return;
  }

  // 1. Home Ken Burns hero slides
  const heroImages = getActiveSiteImagesByCategories(active, ["hero"]);
  if (heroImages.length > 0) {
    qsa<HTMLElement>("[data-kb-hero] [data-kb-slide]").forEach((slide, idx) => {
      const img = slide.querySelector<HTMLImageElement>("img");
      if (!img) return;
      const pick = heroImages[idx % heroImages.length];
      if (!pick) return;
      preloadAndSwapImg(img, pick.url, pick.altText || img.alt, "Piers Fisher Agency · Featured", () => {
        if (pick.placement) {
          slide.dataset.eyebrow = pick.placement;
        }
      });
    });
  }

  // 2. Mosaic walls
  qsa<HTMLElement>("[data-mosaic-wall]").forEach((wall) => {
    const rawCats = (wall.dataset.mosaicCats ?? "").split(",").filter(Boolean) as ImageCategory[];
    const mappedCats = Array.from(
      new Set(
        rawCats
          .map((cat) => IMAGE_TO_SITE_CATEGORY[cat])
          .filter((cat): cat is SiteImageCategory => Boolean(cat)),
      ),
    );
    const pool = mappedCats.length > 0
      ? getActiveSiteImagesByCategories(active, mappedCats)
      : active;
    if (pool.length === 0) return;

    qsa<HTMLElement>("[data-mosaic-tile]", wall).forEach((tile, idx) => {
      const img = tile.querySelector<HTMLImageElement>("img");
      const cap = tile.querySelector<HTMLElement>("figcaption span");
      if (!img) return;
      const pick = pool[idx % pool.length];
      if (!pick) return;
      preloadAndSwapImg(img, pick.url, pick.altText || img.alt, "Piers Fisher Agency · Practice Archive", () => {
        if (cap && pick.altText) {
          cap.textContent = pick.altText;
        }
      });
    });
  });

  // 3. Photo marquees
  const marqueePool = getActiveSiteImagesByCategories(active, [
    "interviews",
    "handshakes",
    "offices",
    "skylines",
    "networking",
    "onboarding",
    "team",
    "portraits",
    "gallery",
  ]);
  if (marqueePool.length > 0) {
    qsa<HTMLElement>("[data-photo-marquee]").forEach((marquee) => {
      qsa<HTMLImageElement>(".photo-marquee-card img", marquee).forEach((img, idx) => {
        const pick = marqueePool[idx % marqueePool.length];
        if (!pick) return;
        preloadAndSwapImg(img, pick.url, pick.altText || img.alt, "Piers Fisher Agency · Gallery");
      });
    });
  }
}

let liveMediaSubscribed = false;

function initLiveSiteImagesSync(): void {
  if (liveMediaSubscribed) {
    return;
  }
  liveMediaSubscribed = true;
  subscribeSiteImages((images) => {
    applyLiveSiteImagesToDom(images);
  });
}

/**
 * Shared dynamic enhancer run after page render on every multi-page entry.
 */
export function initDynamicMedia(): void {
  initVisibilityPause();
  initOffscreenAnimationPause();
  initBlurUpImages();
  initMosaicWalls();
  initDraggableCarousels();
  initBeforeAfterSliders();
  initStickySplits();
  initGlobalLightbox();
  initPageTransitions();
  initImageFallbacks();
  initLiveSiteImagesSync();
}
