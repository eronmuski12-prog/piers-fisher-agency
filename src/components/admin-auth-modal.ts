import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  auth,
  getReadableFirebaseError,
  isFirebaseConfigured,
} from "../lib/firebase";
import { logAuditEvent, verifyAdminAccess } from "../lib/firestore-service";
import { escapeHtml } from "../utils/dom";

const ADMIN_MODAL_ID = "pf-admin-auth-modal";
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

let modalEl: HTMLElement | null = null;
let keydownBound = false;
let failedAttempts = 0;
let lockedUntilMs = 0;
let lockoutTimer = 0;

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
        <h2 id="admin-auth-title" class="modal-title">Team Console Sign In</h2>
        <button type="button" class="modal-close" data-admin-close aria-label="Close sign in modal">&times;</button>
      </div>
      <div class="modal-body">
        ${
          !isFirebaseConfigured
            ? `<div class="form-status is-error" role="alert" style="margin-bottom:1rem;">
                Authentication is unavailable right now. Complete Firebase setup to enable team sign-in.
              </div>`
            : ""
        }
        <form id="pf-admin-login-form" novalidate>
          <div class="form-field">
            <label for="admin-login-email" class="form-label">Email address</label>
            <input id="admin-login-email" name="email" type="email" class="form-input" autocomplete="username" required />
          </div>
          <div class="form-field" style="margin-top:0.85rem;">
            <label for="admin-login-password" class="form-label">Password</label>
            <div style="position:relative;display:flex;align-items:center;">
              <input id="admin-login-password" name="password" type="password" class="form-input" autocomplete="current-password" required style="padding-right:4.25rem;" />
              <button type="button" id="admin-toggle-password" class="btn btn-outline btn-sm" aria-label="Show password" aria-pressed="false" style="position:absolute;right:0.35rem;padding:0.25rem 0.55rem;min-height:auto;font-size:0.75rem;">
                Show
              </button>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.65rem;gap:0.75rem;">
            <button type="button" id="admin-forgot-password" style="background:none;border:0;padding:0;color:var(--accent);font-size:0.84rem;text-decoration:underline;cursor:pointer;">
              Forgot password?
            </button>
          </div>

          <div id="admin-login-error" class="form-status is-error" role="alert" style="margin-top:0.9rem;" hidden></div>
          <div id="admin-login-status" class="form-status is-success" role="status" aria-live="polite" style="margin-top:0.9rem;" hidden></div>

          <div style="display:flex;gap:0.65rem;margin-top:1.15rem;justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" data-admin-close>Cancel</button>
            <button type="submit" class="btn btn-primary btn-sm" id="admin-login-submit">Sign in</button>
          </div>
        </form>
        <div id="admin-not-team-panel" hidden>
          <div class="form-status is-error" role="alert" style="margin-bottom:0.9rem;">
            Access denied — your account is not active on the team yet.
          </div>
          <p style="font-size:0.88rem;color:var(--text-muted);margin:0 0 0.85rem;">
            Share the details below with a team owner to get access. For security, you have been signed out.
          </p>
          <div style="padding:0.8rem 0.95rem;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-alt);display:grid;gap:0.55rem;font-size:0.86rem;">
            <div>
              <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;">Email</div>
              <div id="admin-denied-email" style="word-break:break-all;font-weight:600;"></div>
            </div>
            <div>
              <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-muted);font-weight:600;">UID</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                <code id="admin-denied-uid" style="word-break:break-all;font-size:0.8rem;"></code>
                <button type="button" class="btn btn-outline btn-sm" id="admin-copy-uid-btn" aria-label="Copy UID">Copy</button>
              </div>
            </div>
          </div>
          <span id="admin-copy-uid-live" class="sr-only" aria-live="polite"></span>
          <div style="display:flex;gap:0.65rem;margin-top:1.1rem;justify-content:flex-end;">
            <button type="button" class="btn btn-outline btn-sm" id="admin-back-to-login">Try another account</button>
            <button type="button" class="btn btn-primary btn-sm" data-admin-close>Close</button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(wrap);
  modalEl = wrap;

  const errorBox = wrap.querySelector<HTMLElement>("#admin-login-error");
  const statusBox = wrap.querySelector<HTMLElement>("#admin-login-status");
  const form = wrap.querySelector<HTMLFormElement>("#pf-admin-login-form");
  const emailInput = wrap.querySelector<HTMLInputElement>("#admin-login-email");
  const passwordInput = wrap.querySelector<HTMLInputElement>("#admin-login-password");
  const togglePwdBtn = wrap.querySelector<HTMLButtonElement>("#admin-toggle-password");
  const forgotBtn = wrap.querySelector<HTMLButtonElement>("#admin-forgot-password");
  const submitBtn = wrap.querySelector<HTMLButtonElement>("#admin-login-submit");
  const notTeamPanel = wrap.querySelector<HTMLElement>("#admin-not-team-panel");
  const deniedEmailEl = wrap.querySelector<HTMLElement>("#admin-denied-email");
  const deniedUidEl = wrap.querySelector<HTMLElement>("#admin-denied-uid");
  const copyUidBtn = wrap.querySelector<HTMLButtonElement>("#admin-copy-uid-btn");
  const copyUidLive = wrap.querySelector<HTMLElement>("#admin-copy-uid-live");
  const backToLoginBtn = wrap.querySelector<HTMLButtonElement>("#admin-back-to-login");
  let lastDeniedUid = "";

  const clearNotices = (): void => {
    if (errorBox) {
      errorBox.hidden = true;
      errorBox.textContent = "";
    }
    if (statusBox) {
      statusBox.hidden = true;
      statusBox.textContent = "";
    }
  };

  const showError = (msg: string): void => {
    if (statusBox) {
      statusBox.hidden = true;
      statusBox.textContent = "";
    }
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.innerHTML = escapeHtml(msg);
    }
  };

  const showStatus = (msg: string): void => {
    if (errorBox) {
      errorBox.hidden = true;
      errorBox.textContent = "";
    }
    if (statusBox) {
      statusBox.hidden = false;
      statusBox.textContent = msg;
    }
  };

  const showLoginForm = (): void => {
    if (notTeamPanel) notTeamPanel.hidden = true;
    if (form) form.hidden = false;
  };

  const showNotOnTeam = (email: string, uid: string): void => {
    lastDeniedUid = uid;
    if (deniedEmailEl) deniedEmailEl.textContent = email || "Not provided";
    if (deniedUidEl) deniedUidEl.textContent = uid;
    if (copyUidBtn) copyUidBtn.textContent = "Copy";
    if (form) form.hidden = true;
    if (notTeamPanel) notTeamPanel.hidden = false;
  };

  const close = (): void => {
    if (!modalEl || modalEl.hidden) return;
    modalEl.classList.remove("is-open");
    document.body.classList.remove("nav-locked");
    clearNotices();
    showLoginForm();
    window.setTimeout(() => {
      if (modalEl) {
        modalEl.hidden = true;
      }
    }, 180);
  };

  const syncLockoutUi = (): void => {
    if (!submitBtn) return;
    const remainingMs = lockedUntilMs - Date.now();
    if (remainingMs <= 0) {
      window.clearInterval(lockoutTimer);
      lockoutTimer = 0;
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign in";
      return;
    }
    const secs = Math.ceil(remainingMs / 1000);
    submitBtn.disabled = true;
    submitBtn.textContent = `Wait ${secs}s...`;
  };

  const applyFailureDelay = (): void => {
    failedAttempts += 1;
    if (failedAttempts < 3) return;
    const delaySecs = Math.min(30, 3 * (failedAttempts - 2));
    lockedUntilMs = Date.now() + delaySecs * 1000;
    syncLockoutUi();
    window.clearInterval(lockoutTimer);
    lockoutTimer = window.setInterval(syncLockoutUi, 250);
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

  togglePwdBtn?.addEventListener("click", () => {
    if (!passwordInput || !togglePwdBtn) return;
    const showing = passwordInput.type === "text";
    passwordInput.type = showing ? "password" : "text";
    togglePwdBtn.textContent = showing ? "Show" : "Hide";
    togglePwdBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    togglePwdBtn.setAttribute("aria-pressed", showing ? "false" : "true");
  });

  backToLoginBtn?.addEventListener("click", () => {
    clearNotices();
    showLoginForm();
    emailInput?.focus();
  });

  copyUidBtn?.addEventListener("click", async () => {
    if (!lastDeniedUid) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(lastDeniedUid);
      } else {
        const ta = document.createElement("textarea");
        ta.value = lastDeniedUid;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      copyUidBtn.textContent = "Copied";
      if (copyUidLive) copyUidLive.textContent = "UID copied";
      window.setTimeout(() => {
        copyUidBtn.textContent = "Copy";
      }, 2000);
    } catch {
      copyUidBtn.textContent = "Copy failed";
    }
  });

  forgotBtn?.addEventListener("click", async () => {
    clearNotices();
    if (!emailInput || !forgotBtn) return;
    const email = emailInput.value.trim();
    if (!email) {
      showError("Enter your email address above, then click Forgot password.");
      emailInput.focus();
      return;
    }
    if (!isFirebaseConfigured || !auth) {
      showError(getReadableFirebaseError(null));
      return;
    }
    forgotBtn.disabled = true;
    try {
      await sendPasswordResetEmail(auth, email);
      showStatus("Password reset email sent. Check your inbox for further instructions.");
    } catch (err) {
      showError(getReadableFirebaseError(err));
    } finally {
      forgotBtn.disabled = false;
    }
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!submitBtn || !emailInput || !passwordInput) {
      return;
    }
    if (Date.now() < lockedUntilMs) {
      syncLockoutUi();
      return;
    }

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    clearNotices();

    if (!email || !password) {
      showError("Enter both your email address and password.");
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      showError(getReadableFirebaseError(null));
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const member = await verifyAdminAccess(cred.user);
      if (!member) {
        const deniedEmail = cred.user.email ?? email;
        const deniedUid = cred.user.uid;
        await signOut(auth);
        applyFailureDelay();
        showNotOnTeam(deniedEmail, deniedUid);
        return;
      }
      failedAttempts = 0;
      lockedUntilMs = 0;
      await logAuditEvent({
        actor: cred.user,
        actorName: member.name,
        action: "Signed in",
        entityType: "team",
        entityId: cred.user.uid,
        entityLabel: `${member.name} (${member.email})`,
      });
      window.location.assign("/admin");
    } catch (err) {
      applyFailureDelay();
      showError(getReadableFirebaseError(err));
    } finally {
      if (Date.now() >= lockedUntilMs) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign in";
      } else {
        syncLockoutUi();
      }
    }
  });

  return wrap;
}

export function openAdminAuthModal(): void {
  const modal = ensureModal();
  modal.hidden = false;
  document.body.classList.add("nav-locked");
  const emailInput = modal.querySelector<HTMLInputElement>("#admin-login-email");
  window.requestAnimationFrame(() => {
    modal.classList.add("is-open");
    emailInput?.focus();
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
