import { CONTACT_PHONE_DISPLAY } from "./contact";
import { contactFaqs } from "./faqs";
import type { SiteContentDoc } from "../types";

export const DEFAULT_TARGET_ROLES: readonly string[] = [
  "Senior Document Control Specialist",
  "Document Control Lead",
  "Document Control Analyst",
  "Quality Systems Specialist",
  "Senior Quality Systems Analyst",
  "Quality Systems Coordinator",
  "Quality Documentation Specialist",
  "Document Management Specialist",
  "Change Control Specialist",
  "Configuration Management Specialist",
  "Quality Assurance Documentation Specialist",
  "Regulatory Documentation Specialist",
  "Quality Systems & Compliance Specialist",
  "Document Control Manager",
  "Quality Systems Manager",
];

export const DEFAULT_SITE_CONTENT: SiteContentDoc = {
  heroEyebrow: "Executive Search & Selection",
  heroHeadlineTop: "Right Leadership",
  heroHeadlineMid: "When You Need the",
  heroHeadlineBottom: "Talent",
  heroTagline:
    "Find vetted C-suite executives, in-demand US opportunities, and the search partners you need to build standout leadership teams.",
  contactPhone: CONTACT_PHONE_DISPLAY,
  contactAddressLine1: "450 Park Avenue, Suite 1800",
  contactAddressLine2: "New York, NY 10022",
  internationalCountries:
    "United Kingdom, Canada, Switzerland, Germany, Netherlands, Singapore, Australia",
  foundedYear: "2009",
  totalPlacementsCount: 2400,
  reviewsOpen: true,
  stats: [
    { label: "US Placements", value: 2400, suffix: "+", detail: "Completed since 2009" },
    { label: "Client Organizations", value: 650, suffix: "+", detail: "Public, private & PE-backed" },
    { label: "Years Independent", value: 17, suffix: "", detail: "Four major US offices" },
    { label: "3-Year Retention", value: 94, suffix: "%", detail: "Placed executives in seat" },
  ],
  targetRoles: [...DEFAULT_TARGET_ROLES],
  faqs: contactFaqs.map((item) => ({ ...item })),
};
