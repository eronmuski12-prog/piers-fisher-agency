import type { ValidationErrors, ValidationRule } from "../types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+]?[\d\s().-]{7,20}$/;

export function validateField(value: string, rule: ValidationRule): string {
  const trimmed = value.trim();

  if (rule.required && !trimmed) {
    return `${rule.label} is required.`;
  }

  if (!trimmed) {
    return "";
  }

  if (rule.minLength && trimmed.length < rule.minLength) {
    return `${rule.label} must be at least ${rule.minLength} characters.`;
  }

  if (rule.email && !EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address.";
  }

  if (rule.phone && !PHONE_PATTERN.test(trimmed)) {
    return "Enter a valid phone number.";
  }

  return "";
}

export function validateFormValues(
  values: Record<string, string>,
  rules: Record<string, ValidationRule>,
): ValidationErrors {
  const errors: ValidationErrors = {};
  Object.entries(rules).forEach(([fieldName, rule]) => {
    const message = validateField(values[fieldName] ?? "", rule);
    if (message) {
      errors[fieldName] = message;
    }
  });
  return errors;
}

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx"];
const MAX_CV_BYTES = 5 * 1024 * 1024;

export function validateResumeFile(file: { name: string; size: number }): string {
  const lower = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExtension) {
    return "Upload a PDF, DOC, or DOCX resume file.";
  }
  if (file.size === 0) {
    return "The selected file appears to be empty.";
  }
  if (file.size > MAX_CV_BYTES) {
    return "File size must be under 5 MB.";
  }
  return "";
}
