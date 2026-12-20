import { signInWithEmailAndPassword, signInWithPopup, signOut } from "firebase/auth";
import {
  auth,
  getReadableFirebaseError,
  googleProvider,
  isFirebaseConfigured,
} from "../lib/firebase";
import { verifyAdminAccess } from "../lib/firestore-service";
import { escapeHtml } from "../utils/dom";

const ADMIN_MODAL_ID = "pf-admin-auth-modal";
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

let modalEl: HTMLElement | null = null;
let keydownBound = false;

function ensureModal(): HTMLElement {
  if (modalEl) {
    return modalEl;
  }

  const wrap = document.createElement("div");
  wrap.id = ADMIN_MODAL_ID;
  wrap.className = "modal-backdrop admin-auth-backdrop";
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-labelledby", "admin-auth-title");
  wrap.hidden = true;

  wrap.innerHTML = `
    <div class="modal-dialog admin-auth-dialog">
      <div class="modal-header">
        <h2 id="admin-auth-title" class="modal-title">Partner Console Sign In</h2>
        <button type="button" class="modal-close" data-admin-close aria-label="Close sign in modal">&times;</button>
      </div>
      <div class="modal-body">
        ${
          !isFirebaseConfigured
            ? `<div class="form-status is-error" role="alert" style="margin-bottom:1rem;">
                Firebase is not configured yet. Complete setup to enable partner sign-in.
              </div>`
            : ""
        }
        <button type="button" class="btn btn-primary btn-full" id="admin-google-signin" style="display:inline-flex;align-items:center;justify-content:center;gap:0.6rem;">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M21.8 10.23H12v3.94h5.61c-.24 1.3-1.54 3.81-5.61 3.81-3.38 0-6.13-2.8-6.13-6.25S8.62 5.48 12 5.48c1.92 0 3.21.82 3.95 1.52l2.69-2.59C16.91 2.8 14.68 1.8 12 1.8 6.48 1.8 2 6.28 2 11.73s4.48 9.93 10 9.93c5.77 0 9.6-4.05 9.6-9.76 0-.66-.07-1.15-.16-1.67z"/>
          </svg>
          <span>Continue with Google</span>
        </button>

        <div id="admin-login-error" class="form-status is-error" role="alert" style="margin-top:0.95rem;" hidden></div>

        <details style="margin-top:1.15rem;border-top:1px solid var(--border);padding-top:0.85rem;">
          <summary style="cursor:pointer;font-size:0.84rem;color:var(--text-muted);user-select:none;">
            Use email &amp; password instead
          </summary>
          <form id="pf-admin-login-form" novalidate style="margin-top:0.9rem;">
            <div class="form-field">
              <label for="admin-login-email" class="form-label">Email address</label>
              <input id="admin-login-email" name="email" type="email" class="form-input" autocomplete="username" required />
            </div>
            <div class="form-field" style="margin-top:0.85rem;">
              <label for="admin-login-password" class="form-label">Password</label>
              <input id="admin-login-password" name="password" type="password" class="form-input" autocomplete="current-password" required />
            </div>
            <div style="display:flex;gap:0.65rem;margin-top:1.1rem;justify-content:flex-end;">
              <button type="button" class="btn btn-outline btn-sm" data-admin-close>Cancel</button>
              <button type="submit" class="btn btn-outline btn-sm" id="admin-login-submit">Sign In</button>
            </div>
          </form>
        </details>
      </div>
    </div>
  `;

  document.body.appendChild(wrap);
  modalEl = wrap;

  const close = (): void => {
    if (!modalEl || modalEl.hidden) return;
    modalEl.classList.remove("is-open");
    document.body.classList.remove("nav-locked");
    const errEl = modalEl.querySelector<HTMLElement>("#admin-login-error");
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
    }
    window.setTimeout(() => {
      if (modalEl) {
        modalEl.hidden = true;
      }
    }, 180);
  };

  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) {
      close();
    }
  });

  wrap.querySelectorAll("[data-admin-close]").forEach((btn) => {
    btn.addEventListener("click", close);
  });

  if (!keydownBound) {
    keydownBound = true;
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && modalEl && !modalEl.hidden) {
        close();
      }
    });
  }

  const googleBtn = wrap.querySelector<HTMLButtonElement>("#admin-google-signin");
  const form = wrap.querySelector<HTMLFormElement>("#pf-admin-login-form");
  const emailInput = wrap.querySelector<HTMLInputElement>("#admin-login-email");
  const passwordInput = wrap.querySelector<HTMLInputElement>("#admin-login-password");
  const errorBox = wrap.querySelector<HTMLElement>("#admin-login-error");
  const submitBtn = wrap.querySelector<HTMLButtonElement>("#admin-login-submit");

  googleBtn?.addEventListener("click", async () => {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";

    if (!isFirebaseConfigured || !auth) {
      errorBox.hidden = false;
      errorBox.textContent = getReadableFirebaseError(null);
      return;
    }

    googleBtn.disabled = true;
    const labelSpan = googleBtn.querySelector("span");
    if (labelSpan) labelSpan.textContent = "Signing in...";

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const isAdmin = await verifyAdminAccess(cred.user);
      if (!isAdmin) {
        await signOut(auth);
        errorBox.hidden = false;
        errorBox.textContent = "Access denied";
        return;
      }
      window.location.assign("admin.html");
    } catch (err) {
      errorBox.hidden = false;
      errorBox.innerHTML = escapeHtml(getReadableFirebaseError(err));
    } finally {
      googleBtn.disabled = false;
      if (labelSpan) labelSpan.textContent = "Continue with Google";
    }
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!errorBox || !submitBtn || !emailInput || !passwordInput) {
      return;
    }
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    errorBox.hidden = true;
    errorBox.textContent = "";

    if (!email || !password) {
      errorBox.hidden = false;
      errorBox.textContent = "Enter both your email address and password.";
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      errorBox.hidden = false;
      errorBox.textContent = getReadableFirebaseError(null);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const isAdmin = await verifyAdminAccess(cred.user);
      if (!isAdmin) {
        await signOut(auth);
        errorBox.hidden = false;
        errorBox.textContent = "Access denied";
        return;
      }
      window.location.assign("admin.html");
    } catch (err) {
      errorBox.hidden = false;
      errorBox.innerHTML = escapeHtml(getReadableFirebaseError(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
    }
  });

  return wrap;
}

export function openAdminAuthModal(): void {
  const modal = ensureModal();
  modal.hidden = false;
  document.body.classList.add("nav-locked");
  const googleBtn = modal.querySelector<HTMLButtonElement>("#admin-google-signin");
  window.requestAnimationFrame(() => {
    modal.classList.add("is-open");
    googleBtn?.focus();
  });
}

/**
 * Attaches hidden admin sign-in triggers to the © symbol in the footer:
 * - Double-click on desktop
 * - Triple-tap within 900ms on touch/mobile devices
 * Preserves the normal browser cursor and displays no visible Admin link.
 */
export function bindFooterAdminTrigger(target: HTMLElement | null): void {
  if (!target) {
    return;
  }

  let tapTimestamps: number[] = [];

  target.addEventListener("dblclick", (event) => {
    event.preventDefault();
    openAdminAuthModal();
  });

  target.addEventListener("touchend", () => {
    const now = Date.now();
    tapTimestamps = tapTimestamps.filter((t) => now - t < 900);
    tapTimestamps.push(now);
    if (tapTimestamps.length >= 3) {
      tapTimestamps = [];
      openAdminAuthModal();
    }
  });
}

/**
 * Automatically signs the admin out after 30 minutes of inactivity.
 */
export function startInactivitySignOut(onTimeout: () => void): () => void {
  let timer = 0;

  const reset = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      onTimeout();
    }, INACTIVITY_TIMEOUT_MS);
  };

  const events = ["mousemove", "mousedown", "keydown", "scroll", "touchstart"];
  events.forEach((evt) => window.addEventListener(evt, reset, { passive: true }));
  reset();

  return () => {
    window.clearTimeout(timer);
    events.forEach((evt) => window.removeEventListener(evt, reset));
  };
}
