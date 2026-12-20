export const CONTACT_EMAIL = "advisory@piersfisheragency.com";

export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

export const CONTACT_EMAIL_ARIA_LABEL = "Email Piers Fisher Agency";

export function getJobApplicationMailto(jobTitle: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Application: ${jobTitle}`)}`;
}
