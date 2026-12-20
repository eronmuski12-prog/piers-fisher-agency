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
  readonly extraValidate?: () => Record<string, string>;
  readonly onValidSubmit?: (values: Record<string, string>) => void | Promise<void>;
}

export function bindValidatedForm(options: FormBindOptions): void {
  const {
    form,
    rules,
    successTitle,
    successMessage,
    rateLimitKey,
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
          statusEl.textContent = `Too many submissions right now. Please wait ${Math.ceil(check.retryAfterSeconds / 60)} minute(s) or email us directly.`;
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
      await onValidSubmit?.(values);
      if (rateLimitKey) {
        recordClientRateLimitHit(rateLimitKey);
      }
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = "form-status is-success";
        statusEl.innerHTML = `<strong>${escapeHtml(successTitle)}</strong><span>${escapeHtml(successMessage)}</span>`;
      }
      form.reset();
      Object.keys(rules).forEach((fieldName) => setFieldError(fieldName, ""));
    } catch (err) {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.className = "form-status is-error";
        statusEl.textContent =
          err instanceof Error
            ? err.message
            : "We could not send your submission right now. Please try again or email us directly.";
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalSubmitText;
      }
    }
  });
}
