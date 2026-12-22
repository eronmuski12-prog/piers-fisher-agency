import type { ValidationRule } from "../types";
import { escapeHtml } from "../utils/dom";
import {
  checkClientRateLimit,
  isHoneypotTriggered,
  recordClientRateLimitHit,
} from "../utils/security";
import { validateField, validateFormValues } from "../utils/validation";

export interface FormBindOptions {
  readonly form: HTMLFormElement;
  readonly rules: Record<string, ValidationRule>;
  readonly successTitle: string;
  readonly successMessage: string;
  readonly rateLimitKey?: string;
  readonly draftKey?: string;
  readonly extraValidate?: () => Record<string, string>;
  readonly onValidSubmit?: (values: Record<string, string>) => string | void | Promise<string | void>;
}

export function bindValidatedForm(options: FormBindOptions): void {
  const {
    form,
    rules,
    successTitle,
    successMessage,
    rateLimitKey,
    draftKey,
    extraValidate,
    onValidSubmit,
  } = options;
  const statusEl = form.querySelector<HTMLElement>("[data-form-status]");
  const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const originalSubmitText = submitBtn?.textContent ?? "Submit";

  const hideStatus = (): void => {
    if (!statusEl) return;
    statusEl.hidden = true;
    statusEl.className = "form-status";
    statusEl.textContent = "";
  };

  hideStatus();

  const restoreDraft = (): void => {
    if (!draftKey) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as Record<string, string>;
      Object.entries(saved).forEach(([key, val]) => {
        if (key === "website") return;
        const field = form.elements.namedItem(key);
        if (
          (field instanceof HTMLInputElement && field.type !== "file" && field.type !== "checkbox") ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        ) {
          if (typeof val === "string" && !field.value) {
            field.value = val;
          }
        }
      });
    } catch {
      // Ignore invalid stored draft
    }
  };

  const saveDraft = (): void => {
    if (!draftKey) return;
    try {
      const data = new FormData(form);
      const draft: Record<string, string> = {};
      data.forEach((value, key) => {
        if (key !== "website" && typeof value === "string") {
          draft[key] = value;
        }
      });
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  };

  const clearDraft = (): void => {
    if (!draftKey) return;
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
  };

  restoreDraft();
  if (draftKey) {
    form.addEventListener("input", saveDraft);
    form.addEventListener("change", saveDraft);
  }

  const getValues = (): Record<string, string> => {
    const data = new FormData(form);
    const values: Record<string, string> = {};
    data.forEach((value, key) => {
      values[key] = typeof value === "string" ? value : value.name;
    });
    return values;
  };

  const setFieldError = (fieldName: string, message: string): void => {
    const field = form.elements.namedItem(fieldName);
    const errorEl = form.querySelector<HTMLElement>(`[data-error-for="${fieldName}"]`);
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = !message;
    }
    if (field instanceof HTMLElement) {
      field.classList.toggle("is-invalid", Boolean(message));
      if (message) {
        field.setAttribute("aria-invalid", "true");
      } else {
        field.removeAttribute("aria-invalid");
      }
    }
  };

  Object.entries(rules).forEach(([fieldName, rule]) => {
    const field = form.elements.namedItem(fieldName);
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement ||
      field instanceof HTMLSelectElement
    ) {
      field.addEventListener("blur", () => {
        const msg = validateField(field.value, rule);
        setFieldError(fieldName, msg);
      });
      field.addEventListener("input", () => {
        if (field.classList.contains("is-invalid")) {
          setFieldError(fieldName, validateField(field.value, rule));
        }
      });
    }
  });

  const renderErrorWithRetry = (msg: string): void => {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.className = "form-status is-error";
    statusEl.innerHTML = `
      <span>${escapeHtml(msg)}</span>
      <button type="button" class="btn btn-outline btn-sm" data-form-retry style="margin-left:0.75rem;">Try again</button>
    `;
    statusEl.querySelector<HTMLButtonElement>("[data-form-retry]")?.addEventListener("click", () => {
      form.requestSubmit();
    });
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isHoneypotTriggered(form)) {
      return;
    }

    if (rateLimitKey) {
      const check = checkClientRateLimit(rateLimitKey, 4, 10 * 60 * 1000);
      if (!check.allowed) {
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.className = "form-status is-error";
          statusEl.textContent = `Too many submissions right now. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) and try again.`;
        }
        return;
      }
    }

    const values = getValues();
    const errors = {
      ...validateFormValues(values, rules),
      ...(extraValidate?.() ?? {}),
    };

    Object.keys(rules).forEach((fieldName) => setFieldError(fieldName, errors[fieldName] ?? ""));
    if (extraValidate) {
      Object.entries(errors).forEach(([fieldName, message]) => setFieldError(fieldName, message));
    }

    const firstErrorField = Object.keys(errors)[0];
    if (firstErrorField) {
      const target = form.elements.namedItem(firstErrorField);
      if (target instanceof HTMLElement) {
        target.focus();
      }
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = "form-status is-error";
        statusEl.textContent = "Please review the highlighted fields before submitting.";
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending...";
    }
    hideStatus();

    try {
      const referenceCode = await onValidSubmit?.(values);
      if (rateLimitKey) {
        recordClientRateLimitHit(rateLimitKey);
      }
      clearDraft();
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = "form-status is-success";
        const refHtml = referenceCode
          ? `<div style="margin-top:0.35rem;font-size:0.9rem;">Reference number: <strong>${escapeHtml(referenceCode)}</strong></div>`
          : "";
        statusEl.innerHTML = `<strong>${escapeHtml(successTitle)}</strong><span>${escapeHtml(successMessage)}</span>${refHtml}`;
      }
      form.reset();
      Object.keys(rules).forEach((fieldName) => setFieldError(fieldName, ""));
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "We could not send your submission right now. Please check your connection and try again.";
      renderErrorWithRetry(message);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalSubmitText;
      }
    }
  });
}
