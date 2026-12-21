export const CONTACT_EMAIL = "advisory@piersfisheragency.com";

export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

export const CONTACT_EMAIL_ARIA_LABEL = "Email Piers Fisher Agency";

export const CONTACT_PHONE_DISPLAY = "+1 (914) 201-0206";

export const CONTACT_PHONE_TEL = "+19142010206";

export const CONTACT_PHONE_HREF = `tel:${CONTACT_PHONE_TEL}`;

export const CONTACT_PHONE_SCHEMA = "+1-914-201-0206";

export const CONTACT_PHONE_ARIA_LABEL = "Call Piers Fisher Agency";

export function formatPhoneTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!cleaned) return CONTACT_PHONE_HREF;
  if (cleaned.startsWith("+")) return `tel:${cleaned}`;
  if (cleaned.length === 10) return `tel:+1${cleaned}`;
  return `tel:+${cleaned}`;
}

export function getJobApplicationMailto(jobTitle: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Application: ${jobTitle}`)}`;
}
