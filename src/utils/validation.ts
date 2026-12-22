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
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp"];
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_DOC_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateResumeFile(file: { name: string; size: number }): string {
  const lower = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasAllowedExtension) {
    return "Upload a PDF, DOC, or DOCX resume file.";
  }
  if (file.size === 0) {
    return "The selected file appears to be empty.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "File size must be under 5 MB.";
  }
  return "";
}

export function validateImageFile(file: { name: string; size: number; type?: string }): string {
  const lower = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_IMAGE_EXTS.some((ext) => lower.endsWith(ext));
  const mimeOk = !file.type || ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase());
  if (!hasAllowedExtension || !mimeOk) {
    return "Upload a JPG, PNG, or WebP image file.";
  }
  if (file.size === 0) {
    return "The selected image appears to be empty.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "Image size must be 5 MB or smaller.";
  }
  return "";
}

/**
 * Inspects file header magic bytes to determine the real image format.
 */
export function detectImageMagicType(
  bytes: Uint8Array,
): "image/jpeg" | "image/png" | "image/webp" | "" {
  if (bytes.length < 12) return "";
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return "";
}

/**
 * Inspects file header magic bytes to determine the real document format.
 */
export function detectDocumentMagicType(
  bytes: Uint8Array,
  fileName = "",
):
  | "application/pdf"
  | "application/msword"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  | "" {
  if (bytes.length < 8) return "";
  const lower = fileName.toLowerCase();
  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }
  // DOC (OLE2 Compound File): D0 CF 11 E0 A1 B1 1A E1
  if (
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1
  ) {
    return "application/msword";
  }
  // DOCX (ZIP container): PK 03 04 / 05 06 / 07 08
  if (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08)) &&
    (!lower || lower.endsWith(".docx"))
  ) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return "";
}

async function readMagicHeaderBytes(file: Blob, count = 16): Promise<Uint8Array> {
  const buf = await file.slice(0, count).arrayBuffer();
  return new Uint8Array(buf);
}

export async function validateImageFileBytes(
  file: File | Blob,
  maxBytes = MAX_UPLOAD_BYTES,
): Promise<{
  valid: boolean;
  error: string;
  contentType: "image/jpeg" | "image/png" | "image/webp" | "";
}> {
  const fileName = "name" in file && typeof file.name === "string" ? file.name : "";
  if (fileName) {
    const basicErr = validateImageFile({ name: fileName, size: file.size, type: file.type });
    if (basicErr) return { valid: false, error: basicErr, contentType: "" };
  } else {
    if (file.size === 0) return { valid: false, error: "The selected image appears to be empty.", contentType: "" };
    if (file.size > maxBytes) return { valid: false, error: `Image size must be ${formatFileSize(maxBytes)} or smaller.`, contentType: "" };
    if (file.type && !ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
      return { valid: false, error: "Upload a JPG, PNG, or WebP image file.", contentType: "" };
    }
  }
  if (file.size > maxBytes) {
    return { valid: false, error: `Image size must be ${formatFileSize(maxBytes)} or smaller.`, contentType: "" };
  }
  const bytes = await readMagicHeaderBytes(file, 16);
  const detected = detectImageMagicType(bytes);
  if (!detected) {
    return {
      valid: false,
      error: "File content does not match a valid JPG, PNG, or WebP image.",
      contentType: "",
    };
  }
  return { valid: true, error: "", contentType: detected };
}

export async function validateDocumentFileBytes(
  file: File,
  maxBytes = MAX_UPLOAD_BYTES,
): Promise<{
  valid: boolean;
  error: string;
  contentType:
    | "application/pdf"
    | "application/msword"
    | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    | "";
}> {
  const basicErr = validateResumeFile(file);
  if (basicErr) return { valid: false, error: basicErr, contentType: "" };
  if (file.size > maxBytes) {
    return { valid: false, error: `File size must be ${formatFileSize(maxBytes)} or smaller.`, contentType: "" };
  }
  if (file.type && !ALLOWED_DOC_MIMES.has(file.type.toLowerCase())) {
    return { valid: false, error: "Upload a valid PDF, DOC, or DOCX file.", contentType: "" };
  }
  const bytes = await readMagicHeaderBytes(file, 16);
  const detected = detectDocumentMagicType(bytes, file.name);
  if (!detected) {
    return {
      valid: false,
      error: "File content does not match a valid PDF, DOC, or DOCX document.",
      contentType: "",
    };
  }
  return { valid: true, error: "", contentType: detected };
}

/**
 * Validates real image bytes, resizes proportionally to max 2000px on the long side,
 * compresses at ~80% quality, and strips EXIF/location metadata via canvas re-encoding.
 */
export async function prepareImageForUpload(
  file: File,
  options?: { maxDimension?: number; maxLongSide?: number; quality?: number; squareCropSize?: number },
): Promise<{
  blob: Blob;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  fileName: string;
  width: number;
  height: number;
  previewUrl: string;
}> {
  const check = await validateImageFileBytes(file);
  if (!check.valid || !check.contentType) {
    throw new Error(check.error || "Upload a JPG, PNG, or WebP image file.");
  }

  const maxDim = options?.maxLongSide ?? options?.maxDimension ?? 2000;
  const quality = options?.quality ?? 0.8;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image file."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onerror = () => reject(new Error("Could not decode that image. Try a JPG, PNG, or WebP file."));
    el.onload = () => resolve(el);
    el.src = dataUrl;
  });

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) {
    throw new Error("The selected image has invalid dimensions.");
  }

  const canvas = document.createElement("canvas");
  let outW = natW;
  let outH = natH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Image processing is unavailable in this browser.");
  }

  if (options?.squareCropSize) {
    const size = options.squareCropSize;
    const minSide = Math.min(natW, natH);
    const sx = Math.round((natW - minSide) / 2);
    const sy = Math.round((natH - minSide) / 2);
    canvas.width = size;
    canvas.height = size;
    outW = size;
    outH = size;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  } else {
    const longSide = Math.max(natW, natH);
    if (longSide > maxDim) {
      const scale = maxDim / longSide;
      outW = Math.max(1, Math.round(natW * scale));
      outH = Math.max(1, Math.round(natH * scale));
    }
    canvas.width = outW;
    canvas.height = outH;
    ctx.drawImage(img, 0, 0, outW, outH);
  }

  const encode = (type: "image/jpeg" | "image/png" | "image/webp", q: number): Promise<Blob> =>
    new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not compress the selected image."))),
        type,
        q,
      );
    });

  let outType: "image/jpeg" | "image/png" | "image/webp" =
    check.contentType === "image/png"
      ? "image/png"
      : check.contentType === "image/webp"
        ? "image/webp"
        : "image/jpeg";

  let blob = await encode(outType, quality);
  if (blob.size > MAX_UPLOAD_BYTES && outType === "image/png") {
    outType = "image/jpeg";
    blob = await encode(outType, quality);
  }
  if (blob.size > MAX_UPLOAD_BYTES) {
    blob = await encode("image/jpeg", 0.65);
    outType = "image/jpeg";
  }
  if (blob.size <= 0 || blob.size > MAX_UPLOAD_BYTES) {
    throw new Error("Processed image is still larger than 5 MB. Choose a smaller photo.");
  }

  const ext = outType === "image/png" ? ".png" : outType === "image/webp" ? ".webp" : ".jpg";
  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  const previewUrl = URL.createObjectURL(blob);
  return {
    blob,
    contentType: outType,
    fileName: `${baseName}${ext}`,
    width: outW,
    height: outH,
    previewUrl,
  };
}

