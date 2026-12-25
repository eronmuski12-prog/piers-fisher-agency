import { blogPosts } from "../data/posts";
import { getImageUrl } from "../data/images";
import { getReadableFirebaseError } from "../lib/firebase";
import {
  addSiteImageDoc,
  replaceSiteImageWithUploadDoc,
  updateSiteImageDoc,
  uploadSiteImageFile,
} from "../lib/firestore-service";
import type { SiteImage } from "../types";
import { getBlogSlotPlacement } from "../utils/blog-format";
import { escapeHtml } from "../utils/dom";
import { sanitizeExternalUrl } from "../utils/security";
import { prepareImageForUpload, validateImageFileBytes } from "../utils/validation";

const MAX_BLOG_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Renders the Admin Console panel for managing per-slot direct device uploads
 * on blog posts that define `imageSlots`.
 */
export function renderAdminBlogSlotsSection(siteImages: readonly SiteImage[]): string {
  const slottedPosts = blogPosts.filter((p) => p.imageSlots && p.imageSlots.length > 0);
  if (slottedPosts.length === 0) {
    return "";
  }

  return slottedPosts
    .map((post) => {
      const slots = post.imageSlots ?? [];
      const cardsHtml = slots
        .map((slot) => {
          const placement = getBlogSlotPlacement(post.slug, slot.slot);
          const existing =
            siteImages.find(
              (img) =>
                img.active &&
                img.category === "blog" &&
                img.placement === placement &&
                Boolean(sanitizeExternalUrl(img.url)),
            ) ?? null;

          const fallbackUrl = getImageUrl(slot.imageKey ?? post.imageKey, slot.width, 78);
          const previewUrl = existing ? sanitizeExternalUrl(existing.url) : fallbackUrl;
          const altValue = existing?.altText?.trim() || slot.alt;
          const inputId = `blog-slot-file-${escapeHtml(post.slug)}-${slot.slot}`;
          const altId = `blog-slot-alt-${escapeHtml(post.slug)}-${slot.slot}`;

          return `
            <article class="admin-card" style="padding:0.9rem;display:grid;grid-template-columns:132px 1fr;gap:0.95rem;align-items:start;" data-blog-slot-card="${escapeHtml(placement)}">
              <div style="width:132px;aspect-ratio:${slot.width} / ${slot.height};border-radius:8px;overflow:hidden;border:1px solid var(--border);background:var(--surface-alt);">
                <img src="${escapeHtml(previewUrl)}" alt="${escapeHtml(altValue)}" style="width:100%;height:100%;object-fit:cover;display:block;" loading="lazy" />
              </div>
              <div style="display:flex;flex-direction:column;gap:0.55rem;min-width:0;">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.4rem;align-items:center;">
                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.45rem;">
                    <strong>Slot ${slot.slot}: ${escapeHtml(slot.label)}</strong>
                    <span class="meta-line">${slot.width} &times; ${slot.height}</span>
                  </div>
                  <span class="admin-status-pill ${existing ? "is-open" : "is-on_hold"}">
                    ${existing ? "Custom upload active" : "Replace with your own upload"}
                  </span>
                </div>
                <p class="meta-line" style="margin:0;">${escapeHtml(slot.subject)}</p>
                <div class="form-field" style="margin:0;">
                  <label class="form-label" for="${altId}">Alt text (required) *</label>
                  <input id="${altId}" type="text" class="form-input" maxlength="300" required value="${escapeHtml(altValue)}" data-blog-slot-alt="${escapeHtml(placement)}" />
                </div>
                <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.65rem;">
                  <input id="${inputId}" type="file" accept="image/jpeg,image/png,image/webp" class="form-input" style="max-width:290px;" data-blog-slot-file="${escapeHtml(placement)}" data-blog-slot-width="${slot.width}" data-blog-slot-doc="${escapeHtml(existing?.id ?? "")}" />
                  <button type="button" class="btn btn-outline btn-xs" data-blog-slot-save-alt="${escapeHtml(placement)}" data-blog-slot-doc="${escapeHtml(existing?.id ?? "")}"${existing ? "" : " disabled"}>Save alt text</button>
                  <span class="meta-line" data-blog-slot-status="${escapeHtml(placement)}" aria-live="polite"></span>
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      return `
        <div class="admin-card" style="margin-top:1.25rem;">
          <div class="admin-card-head">
            <div>
              <h3>Blog Post Image Slots</h3>
              <p class="meta-line" style="margin:0.2rem 0 0;">${escapeHtml(post.title)} &mdash; JPG, PNG, or WebP, max 5 MB each. Automatically resized to slot width before saving.</p>
            </div>
            <a href="/blog/${encodeURIComponent(post.slug)}" class="btn btn-outline btn-xs">View post</a>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.8rem;">
            ${cardsHtml}
          </div>
        </div>
      `;
    })
    .join("");
}

/**
 * Wires direct device-upload and alt-text save handlers for the blog slot cards.
 */
export function bindAdminBlogSlotsEvents(
  root: HTMLElement,
  deps: {
    siteImages: readonly SiteImage[];
    showBanner: (kind: "success" | "error", msg: string) => void;
    audit: (action: string, entityType: string, entityId: string, summary: string, details?: string) => void;
  },
): void {
  root.querySelectorAll<HTMLInputElement>("[data-blog-slot-file]").forEach((input) => {
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      const placement = input.dataset.blogSlotFile ?? "";
      if (!file || !placement) return;

      const statusEl = root.querySelector<HTMLElement>(`[data-blog-slot-status="${placement}"]`);
      const altInput = root.querySelector<HTMLInputElement>(`[data-blog-slot-alt="${placement}"]`);
      const targetWidth = Number(input.dataset.blogSlotWidth ?? "1200") || 1200;
      const existingDocId = input.dataset.blogSlotDoc ?? "";

      const setStatus = (text: string, isError = false): void => {
        if (!statusEl) return;
        statusEl.textContent = text;
        statusEl.style.color = isError ? "var(--danger)" : "var(--text-muted)";
      };

      const altText = altInput?.value.trim() ?? "";
      if (!altText) {
        setStatus("Alt text is required before uploading.", true);
        input.value = "";
        altInput?.focus();
        return;
      }

      if (file.size > MAX_BLOG_IMAGE_BYTES) {
        setStatus("File exceeds the 5 MB limit.", true);
        input.value = "";
        return;
      }

      const byteCheck = await validateImageFileBytes(file, MAX_BLOG_IMAGE_BYTES);
      if (!byteCheck.valid) {
        setStatus(byteCheck.error || "Invalid image file. Use JPG, PNG, or WebP.", true);
        input.value = "";
        return;
      }

      input.disabled = true;
      setStatus("Preparing & resizing image…");
      try {
        const prepared = await prepareImageForUpload(file, {
          maxLongSide: targetWidth,
          quality: 0.84,
        });
        setStatus("Uploading… 0%");
        const uploaded = await uploadSiteImageFile(
          prepared.blob,
          prepared.fileName,
          (pct) => setStatus(`Uploading… ${pct}%`),
        );

        if (existingDocId) {
          const prev = deps.siteImages.find((img) => img.id === existingDocId);
          await replaceSiteImageWithUploadDoc(
            { id: existingDocId, storagePath: prev?.storagePath ?? "" },
            { url: uploaded.url, storagePath: uploaded.path },
          );
          await updateSiteImageDoc(existingDocId, {
            category: "blog",
            altText,
            placement,
            active: true,
          });
          deps.audit("Replaced blog slot image", "siteImage", existingDocId, altText, placement);
        } else {
          const docId = await addSiteImageDoc({
            url: uploaded.url,
            category: "blog",
            altText,
            placement,
            active: true,
            sortOrder: deps.siteImages.length,
            storagePath: uploaded.path,
          });
          deps.audit("Uploaded blog slot image", "siteImage", docId, altText, placement);
        }

        setStatus("Saved.");
        deps.showBanner("success", `Updated ${placement}.`);
      } catch (err) {
        const msg = getReadableFirebaseError(err);
        setStatus(msg, true);
        deps.showBanner("error", msg);
      } finally {
        input.disabled = false;
        input.value = "";
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-blog-slot-save-alt]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const placement = btn.dataset.blogSlotSaveAlt ?? "";
      const docId = btn.dataset.blogSlotDoc ?? "";
      if (!placement || !docId) return;

      const altInput = root.querySelector<HTMLInputElement>(`[data-blog-slot-alt="${placement}"]`);
      const statusEl = root.querySelector<HTMLElement>(`[data-blog-slot-status="${placement}"]`);
      const altText = altInput?.value.trim() ?? "";
      if (!altText) {
        if (statusEl) {
          statusEl.textContent = "Alt text cannot be empty.";
          statusEl.style.color = "var(--danger)";
        }
        altInput?.focus();
        return;
      }

      btn.disabled = true;
      try {
        await updateSiteImageDoc(docId, { altText });
        deps.audit("Updated blog slot alt text", "siteImage", docId, altText, placement);
        if (statusEl) {
          statusEl.textContent = "Alt text saved.";
          statusEl.style.color = "var(--success)";
        }
      } catch (err) {
        const msg = getReadableFirebaseError(err);
        if (statusEl) {
          statusEl.textContent = msg;
          statusEl.style.color = "var(--danger)";
        }
        deps.showBanner("error", msg);
      } finally {
        btn.disabled = false;
      }
    });
  });
}
