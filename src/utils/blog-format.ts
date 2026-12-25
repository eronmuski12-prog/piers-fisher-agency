import { escapeHtml } from "./dom";
import { sanitizeExternalUrl } from "./security";

/**
 * Canonical Firestore `siteImages.placement` key for a blog post's image slot.
 * Kept concise so it stays well inside the 120-character Firestore rule limit.
 */
export function getBlogSlotPlacement(slug: string, slot: number): string {
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  return `blog:${cleanSlug}:slot-${slot}`;
}

/**
 * Canonical clean URL path for a blog post (`/blog/{slug}`).
 */
export function getBlogPostPath(slug: string): string {
  return `/blog/${encodeURIComponent(slug)}`;
}

/**
 * Extract slug from a clean `/blog/{slug}` pathname, or return empty string.
 */
export function extractBlogSlugFromPath(pathname: string): string {
  const match = pathname.match(/^\/blog\/([^/]+)\/?$/);
  if (!match || !match[1]) {
    return "";
  }
  const raw = match[1];
  if (raw.includes(".")) {
    return "";
  }
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Strip literal `[IMAGE SLOT n]` markers if any accidentally appear in raw text.
 */
export function stripImageSlotMarkers(text: string): string {
  return text.replace(/\[IMAGE SLOT\s+\d+[^\]]*\]/gi, "").trim();
}

/**
 * XSS-safe inline markdown formatter for article copy.
 * Supports:
 * - `[label](https://...)` -> `<a href="..." target="_blank" rel="noopener noreferrer">label</a>`
 * - `**bold text**` -> `<strong>bold text</strong>`
 *
 * Raw text is HTML-escaped BEFORE formatting, and every link URL is validated
 * with `sanitizeExternalUrl`.
 */
export function renderRichInlineHtml(rawText: string): string {
  const cleaned = stripImageSlotMarkers(rawText);
  const tokens: { readonly placeholder: string; readonly html: string }[] = [];
  let idx = 0;

  const pushToken = (html: string): string => {
    const placeholder = `\u0000PF_TOK_${idx++}\u0000`;
    tokens.push({ placeholder, html });
    return placeholder;
  };

  // 1. Replace markdown links `[label](url)` with safe anchor tokens.
  let working = cleaned.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_full, label: string, url: string) => {
      const safeUrl = sanitizeExternalUrl(url);
      if (!safeUrl) {
        return escapeHtml(label);
      }
      return pushToken(
        `<a href="${escapeHtml(safeUrl)}" class="article-inline-link" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`,
      );
    },
  );

  // 2. Replace `**bold**` segments with strong tokens.
  working = working.replace(/\*\*([^*]+)\*\*/g, (_full, inner: string) =>
    pushToken(`<strong>${escapeHtml(inner)}</strong>`),
  );

  // 3. Escape everything else, then restore safe tokens.
  let escaped = escapeHtml(working);
  for (const token of tokens) {
    escaped = escaped.replace(token.placeholder, token.html);
  }
  return escaped;
}
