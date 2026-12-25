import "../styles/main.css";
import {
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from "firebase/auth";
import { initThemeToggle, renderThemeToggleButton } from "../components/theme-toggle";
import { createImagePicker, renderImageHtml } from "../data/images";
import {
  AFFILIATE_INACTIVE_MSG,
  AFFILIATE_NOT_ACCOUNT_MSG,
  clearAffiliateSessionMarker,
  setAffiliateSessionMarker,
  startAffiliateInactivitySignOut,
  updateOwnAffiliateProfile,
  verifyAffiliateSession,
} from "../lib/affiliate-service";
import { auth, getReadableFirebaseError, isFirebaseConfigured } from "../lib/firebase";
import { escapeHtml, onReady, qs } from "../utils/dom";
import { serverTimestamp } from "firebase/firestore";

const INACTIVE_ACCOUNT_MSG = AFFILIATE_INACTIVE_MSG;

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email address or password. Please try again.";
    case "auth/user-disabled":
      return INACTIVE_ACCOUNT_MSG;
    case "auth/too-many-requests":
      return "Too many sign-in attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network error. Please check your connection and try again.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 10 characters).";
    case "auth/requires-recent-login":
      return "Please sign in again before updating your password.";
    default:
      return getReadableFirebaseError(err);
  }
}

function renderSplitShell(innerHtml: string): void {
  const root = qs("#main-content");
  if (!root) return;
  const picker = createImagePicker();
  const sideImg = picker.pick("skylines");

  root.innerHTML = `
    <div class="aff-login-shell">
      <aside class="aff-login-visual" aria-label="Affiliate partner portal">
        ${renderImageHtml(sideImg.id, {
          lazy: false,
          blurUp: false,
          sizes: "(max-width: 900px) 100vw, 54vw",
          widths: [640, 1080, 1600],
        })}
        <div class="aff-login-visual-scrim" aria-hidden="true"></div>
        <div class="aff-login-visual-copy">
          <p class="aff-hero-kicker" style="margin-bottom:0.65rem;">Piers Fisher Agency</p>
          <h2>Invitation-only portal for approved search partners.</h2>
          <p>
            Submit consented candidate and client referrals, track claim timestamps, and review
            your commission statements in one secure workspace.
          </p>
        </div>
      </aside>

      <section class="aff-login-panel">
        <div class="aff-login-box">
          <div class="aff-login-topbar">
            <a href="/" class="brand-wordmark" aria-label="Piers Fisher Agency home">
              <img src="/assets/aistudio/logo-light_0f905741.png" alt="Piers Fisher Agency" class="brand-logo brand-logo-light" height="36" />
              <img src="/assets/aistudio/logo-dark_65e9bd46.png" alt="Piers Fisher Agency" class="brand-logo brand-logo-dark" height="36" />
            </a>
            ${renderThemeToggleButton()}
          </div>
          ${innerHtml}
        </div>
      </section>
    </div>
  `;
  initThemeToggle();
}

function renderLoginForm(initialError = ""): void {
  renderSplitShell(`
    <div>
      <h1>Affiliate login</h1>
      <p class="aff-login-sub" style="margin-top:0.35rem;">
        Sign in with the email and password issued after your application was approved.
      </p>
    </div>

    ${
      !isFirebaseConfigured
        ? `<div class="form-status is-error" role="alert">Sign-in is temporarily unavailable right now.</div>`
        : ""
    }

    <form id="aff-login-form" novalidate style="display:grid;gap:1rem;">
      <div class="form-field">
        <label class="form-label" for="aff-login-email">Email address</label>
        <input class="form-input" id="aff-login-email" name="email" type="email" autocomplete="username" required />
      </div>

      <div class="form-field">
        <label class="form-label" for="aff-login-password">Password</label>
        <div class="aff-pwd-wrap">
          <input class="form-input" id="aff-login-password" name="password" type="password" autocomplete="current-password" required />
          <button type="button" class="btn btn-outline aff-pwd-toggle" id="aff-toggle-pwd" aria-label="Show password" aria-pressed="false">Show</button>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
        <button type="button" class="aff-quiet-link" id="aff-forgot-pwd">Forgot password?</button>
      </div>

      <div id="aff-login-error" class="form-status is-error" role="alert"${initialError ? "" : " hidden"}>${escapeHtml(initialError)}</div>
      <div id="aff-login-status" class="form-status is-success" role="status" aria-live="polite" hidden></div>

      <button type="submit" class="btn btn-primary" id="aff-login-submit" style="width:100%;">Sign in</button>
    </form>

    <p class="meta-line" style="margin:0;text-align:center;">
      Not an affiliate yet? <a href="/affiliates#apply" class="email-inline-link">Apply here</a>
    </p>
  `);

  const form = qs<HTMLFormElement>("#aff-login-form");
  const emailInput = qs<HTMLInputElement>("#aff-login-email");
  const pwdInput = qs<HTMLInputElement>("#aff-login-password");
  const toggleBtn = qs<HTMLButtonElement>("#aff-toggle-pwd");
  const forgotBtn = qs<HTMLButtonElement>("#aff-forgot-pwd");
  const submitBtn = qs<HTMLButtonElement>("#aff-login-submit");
  const errorBox = qs<HTMLElement>("#aff-login-error");
  const statusBox = qs<HTMLElement>("#aff-login-status");

  const showError = (msg: string): void => {
    if (statusBox) statusBox.hidden = true;
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent = msg;
    }
  };

  const showStatus = (msg: string): void => {
    if (errorBox) errorBox.hidden = true;
    if (statusBox) {
      statusBox.hidden = false;
      statusBox.textContent = msg;
    }
  };

  toggleBtn?.addEventListener("click", () => {
    if (!pwdInput || !toggleBtn) return;
    const isText = pwdInput.type === "text";
    pwdInput.type = isText ? "password" : "text";
    toggleBtn.textContent = isText ? "Show" : "Hide";
    toggleBtn.setAttribute("aria-label", isText ? "Show password" : "Hide password");
    toggleBtn.setAttribute("aria-pressed", String(!isText));
  });

  forgotBtn?.addEventListener("click", async () => {
    if (!emailInput || !forgotBtn) return;
    const email = emailInput.value.trim();
    if (!email) {
      showError("Enter your email address above, then click Forgot password?");
      emailInput.focus();
      return;
    }
    if (!auth) {
      showError("Authentication is temporarily unavailable.");
      return;
    }
    forgotBtn.disabled = true;
    try {
      await sendPasswordResetEmail(auth, email);
      showStatus("If an account exists for that email, a password reset link has been sent.");
    } catch (err) {
      showError(friendlyAuthError(err));
    } finally {
      forgotBtn.disabled = false;
    }
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!emailInput || !pwdInput || !submitBtn) return;
    const email = emailInput.value.trim();
    const password = pwdInput.value;
    if (!email || !password) {
      showError("Enter both your email address and password.");
      return;
    }
    if (!auth) {
      showError("Authentication is temporarily unavailable.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in...";
    if (errorBox) errorBox.hidden = true;
    if (statusBox) statusBox.hidden = true;

    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await routeAuthenticatedAffiliate(cred.user, password);
    } catch (err) {
      showError(friendlyAuthError(err));
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign in";
    }
  });
}

function renderForcePasswordChange(uid: string, email: string, knownCurrentPassword = ""): void {
  startAffiliateInactivitySignOut(() => {
    clearAffiliateSessionMarker();
    if (auth) void signOut(auth).then(() => renderLoginForm("You were signed out after 30 minutes of inactivity."));
  });

  renderSplitShell(`
    <div>
      <h1>Set a new password</h1>
      <p class="aff-login-sub" style="margin-top:0.35rem;">
        For security on your first sign-in, please replace your temporary password before opening
        your affiliate dashboard.
      </p>
    </div>

    <form id="aff-first-pwd-form" novalidate style="display:grid;gap:1rem;">
      ${
        knownCurrentPassword
          ? ""
          : `<div class="form-field">
              <label class="form-label" for="aff-cur-pwd">Temporary password</label>
              <input class="form-input" id="aff-cur-pwd" name="currentPassword" type="password" autocomplete="current-password" required />
            </div>`
      }
      <div class="form-field">
        <label class="form-label" for="aff-new-pwd">New password (min. 10 characters)</label>
        <input class="form-input" id="aff-new-pwd" name="newPassword" type="password" autocomplete="new-password" minlength="10" required />
      </div>
      <div class="form-field">
        <label class="form-label" for="aff-confirm-pwd">Confirm new password</label>
        <input class="form-input" id="aff-confirm-pwd" name="confirmPassword" type="password" autocomplete="new-password" minlength="10" required />
      </div>
      <div id="aff-first-pwd-err" class="form-status is-error" role="alert" hidden></div>
      <button type="submit" class="btn btn-primary" id="aff-first-pwd-submit" style="width:100%;">Update password &amp; continue</button>
      <button type="button" class="btn btn-outline" id="aff-first-pwd-signout" style="width:100%;">Sign out</button>
    </form>
  `);

  qs<HTMLButtonElement>("#aff-first-pwd-signout")?.addEventListener("click", async () => {
    clearAffiliateSessionMarker();
    if (auth) await signOut(auth);
    renderLoginForm();
  });

  qs<HTMLFormElement>("#aff-first-pwd-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = qs<HTMLElement>("#aff-first-pwd-err");
    const submitBtn = qs<HTMLButtonElement>("#aff-first-pwd-submit");
    const curPwd = knownCurrentPassword || qs<HTMLInputElement>("#aff-cur-pwd")?.value || "";
    const newPwd = qs<HTMLInputElement>("#aff-new-pwd")?.value || "";
    const confirmPwd = qs<HTMLInputElement>("#aff-confirm-pwd")?.value || "";

    const showErr = (m: string) => {
      if (errBox) {
        errBox.hidden = false;
        errBox.textContent = m;
      }
    };

    if (!curPwd) return showErr("Enter your temporary password.");
    if (newPwd.length < 10) return showErr("New password must be at least 10 characters.");
    if (newPwd !== confirmPwd) return showErr("Passwords do not match.");
    if (!auth?.currentUser) return showErr("Your session expired. Please sign in again.");

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Updating...";
    }

    try {
      const cred = EmailAuthProvider.credential(email, curPwd);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPwd);
      await updateOwnAffiliateProfile(uid, {
        mustChangePassword: false,
        lastLoginAt: serverTimestamp(),
      });
      setAffiliateSessionMarker(uid);
      window.location.assign("/affiliates/dashboard");
    } catch (err) {
      showErr(friendlyAuthError(err));
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Update password & continue";
      }
    }
  });
}

let checkingLogin = false;

/**
 * Affiliate-only sign-in guard.
 * Strictly verifies an active affiliates/{uid} document.
 * Agency admins and any non-affiliate accounts are signed out without
 * revealing account type or linking to any other portal.
 */
async function routeAuthenticatedAffiliate(
  user: import("firebase/auth").User,
  knownPassword = "",
): Promise<void> {
  if (checkingLogin) return;
  checkingLogin = true;
  try {
    const check = await verifyAffiliateSession(user.uid);
    if (!check.ok || !check.account) {
      clearAffiliateSessionMarker();
      if (auth) await signOut(auth);
      renderLoginForm(
        check.reason === "inactive" ? INACTIVE_ACCOUNT_MSG : AFFILIATE_NOT_ACCOUNT_MSG,
      );
      return;
    }

    const affiliate = check.account;
    if (affiliate.mustChangePassword) {
      renderForcePasswordChange(affiliate.uid, affiliate.email || user.email || "", knownPassword);
      return;
    }

    setAffiliateSessionMarker(affiliate.uid);
    await updateOwnAffiliateProfile(affiliate.uid, {
      lastLoginAt: serverTimestamp(),
    }).catch(() => undefined);

    window.location.assign("/affiliates/dashboard");
  } finally {
    checkingLogin = false;
  }
}

onReady(() => {
  const params = new URLSearchParams(window.location.search);
  const reason = params.get("reason");
  const initialMsg =
    reason === "not-affiliate"
      ? AFFILIATE_NOT_ACCOUNT_MSG
      : reason === "inactive"
        ? INACTIVE_ACCOUNT_MSG
        : "";
  renderLoginForm(initialMsg);
  if (!auth) return;
  const unsub = onAuthStateChanged(auth, (user) => {
    unsub();
    if (user) {
      void routeAuthenticatedAffiliate(user);
    }
  });
});
