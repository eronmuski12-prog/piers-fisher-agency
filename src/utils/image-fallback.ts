import {
  buildAssetSrcSet,
  buildAssetUrl,
  getImage,
  getReplacementAsset,
} from "../data/images";
import type { ImageCategory } from "../types";
import { qsa } from "./dom";

const failedBaseUrls = new Set<string>();

export function buildPlaceholderDataUri(title: string): string {
  const safe = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 48);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" role="img" aria-label="${safe}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0F1E33"/>
        <stop offset="100%" stop-color="#1D3557"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="800" fill="url(#g)"/>
    <rect x="44" y="44" width="1112" height="712" fill="none" stroke="#D4A857" stroke-opacity="0.35" stroke-width="2"/>
    <text x="600" y="388" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="#F8F6F2" letter-spacing="2">PIERS FISHER AGENCY</text>
    <text x="600" y="438" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#D4A857">${safe || "Executive Search"}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function collectActiveBaseUrls(root: ParentNode): Set<string> {
  const excluded = new Set<string>(failedBaseUrls);
  qsa<HTMLImageElement>("img", root).forEach((el) => {
    const key = el.dataset.imageKey;
    if (key) {
      excluded.add(getImage(key).baseUrl);
    }
    const raw = (el.getAttribute("src") ?? "").split("?")[0];
    if (raw.startsWith("http")) {
      excluded.add(raw);
    }
  });
  return excluded;
}

function applySvgFallback(img: HTMLImageElement): void {
  img.dataset.fallbackApplied = "true";
  img.removeAttribute("srcset");
  img.removeAttribute("sizes");
  img.src = buildPlaceholderDataUri(img.dataset.fallbackTitle ?? img.alt ?? "Piers Fisher Agency");
}

function replaceWithSameCategory(img: HTMLImageElement, root: ParentNode): void {
  if (img.dataset.fallbackApplied === "true") {
    return;
  }

  const attempts = Number(img.dataset.fallbackAttempts ?? "0");
  const currentKey = img.dataset.imageKey;
  if (currentKey) {
    failedBaseUrls.add(getImage(currentKey).baseUrl);
  }
  const currentRaw = (img.getAttribute("src") ?? "").split("?")[0];
  if (currentRaw.startsWith("http")) {
    failedBaseUrls.add(currentRaw);
  }

  if (attempts >= 3) {
    applySvgFallback(img);
    return;
  }

  const category = img.dataset.imageCategory as ImageCategory | undefined;
  const excluded = collectActiveBaseUrls(root);
  const replacement = getReplacementAsset(category, excluded);

  if (!replacement) {
    applySvgFallback(img);
    return;
  }

  img.dataset.fallbackAttempts = String(attempts + 1);
  img.dataset.imageKey = replacement.id;
  img.dataset.imageCategory = replacement.category ?? category ?? "offices";
  img.alt = replacement.alt;
  img.src = buildAssetUrl(replacement.baseUrl, 1024, 75);
  img.srcset = buildAssetSrcSet(replacement.baseUrl, [640, 1024, 1600], 75);

  if (img.dataset.lightboxSrc) {
    img.dataset.lightboxSrc = buildAssetUrl(replacement.baseUrl, 1600, 75);
    img.dataset.lightboxCaption = replacement.alt;
  }
}

export function initImageFallbacks(root: ParentNode = document): void {
  const imgs = qsa<HTMLImageElement>("img", root);
  imgs.forEach((img) => {
    // Skip deferred hero images until they are actively loaded by the hero scheduler.
    if (img.hasAttribute("data-defer-src") && !img.getAttribute("src")) {
      return;
    }

    img.addEventListener("error", () => {
      replaceWithSameCategory(img, root);
    });

    if (img.getAttribute("src") && img.complete && img.naturalWidth === 0) {
      replaceWithSameCategory(img, root);
    }
  });
}
