import { readStorage, writeStorage } from "./storage";

const RATE_LIMIT_PREFIX = "pf-rate-limit:";

/**
 * Generates an accessible hidden honeypot field for spam protection on public forms.
 * Human visitors and screen readers ignore it; automated bots typically fill it out.
 */
export function renderHoneypotFieldHtml(idSuffix = "hp"): string {
  return `
    <div class="hp-field" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;">
      <label for="pf-website-${idSuffix}">Leave this field blank</label>
      <input id="pf-website-${idSuffix}" name="website" type="text" tabindex="-1" autocomplete="off" />
    </div>
  `;
}

export function isHoneypotTriggered(form: HTMLFormElement): boolean {
  const input = form.elements.namedItem("website");
  if (input instanceof HTMLInputElement) {
    return input.value.trim().length > 0;
  }
  return false;
}

export interface RateLimitCheck {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

/**
 * Simple client-side sliding-window rate limit stored in localStorage.
 * Default: max 3 submissions per 10 minutes per form key.
 */
export function checkClientRateLimit(
  bucketKey: string,
  maxAttempts = 3,
  windowMs = 10 * 60 * 1000,
  now = Date.now(),
): RateLimitCheck {
  const key = `${RATE_LIMIT_PREFIX}${bucketKey}`;
  const raw = readStorage(key);
  let timestamps: number[] = [];

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed.filter(
          (val): val is number => typeof val === "number" && now - val < windowMs,
        );
      }
    } catch {
      timestamps = [];
    }
  }

  if (timestamps.length >= maxAttempts) {
    const oldest = Math.min(...timestamps);
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordClientRateLimitHit(
  bucketKey: string,
  windowMs = 10 * 60 * 1000,
  now = Date.now(),
): void {
  const key = `${RATE_LIMIT_PREFIX}${bucketKey}`;
  const raw = readStorage(key);
  let timestamps: number[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed.filter(
          (val): val is number => typeof val === "number" && now - val < windowMs,
        );
      }
    } catch {
      timestamps = [];
    }
  }
  timestamps.push(now);
  writeStorage(key, JSON.stringify(timestamps));
}

/**
 * Validates user-supplied URLs so only http(s) links are rendered in href/src attributes.
 */
export function sanitizeExternalUrl(raw: string | undefined | null): string {
  const value = (raw ?? "").trim();
  if (!value || value.startsWith("//")) {
    return "";
  }
  try {
    const parsed = new URL(value, "https://example.invalid");
    if (value.startsWith("/")) {
      return value;
    }
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return value;
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * Sanitizes uploaded file names before storing them in Firebase Storage paths.
 */
export function sanitizeStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .toLowerCase()
    .replace(/\.\./g, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
  return (cleaned || "resume.pdf").slice(0, 120);
}

/**
 * Generates a short human-readable application reference number (e.g. PFA-2026-8K4M2).
 */
export function generateReferenceNumber(prefix = "PFA"): string {
  const year = new Date().getFullYear();
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const suffix = Array.from(bytes)
    .map((b) => alphabet[b % alphabet.length])
    .join("");
  return `${prefix}-${year}-${suffix}`;
}

export function generateRandomUploadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `u-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}

/**
 * Escapes CSV cell values and guards against spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(raw: unknown): string {
  let str = raw == null ? "" : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
