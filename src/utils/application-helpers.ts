export interface ComplianceQuestionDef {
  readonly key:
    | "i9Ack"
    | "unrestrictedWorkRight"
    | "requiresSponsorship"
    | "govEmployeeLast5Years"
    | "relativeGovEmployee"
    | "immediateFamilyGovEmployee"
    | "noPostGovRestrictions"
    | "federalDebarred";
  readonly number: number;
  readonly prompt: string;
}

export const EMPLOYMENT_SITUATION_OPTIONS: readonly string[] = [
  "Currently employed",
  "Not currently employed",
  "Open to contract work",
  "Open to relocation",
  "Open to remote only",
];

export const GENDER_OPTIONS: readonly string[] = [
  "Prefer not to say",
  "Female",
  "Male",
  "Non-binary",
  "Self-describe",
];

export const VETERAN_OPTIONS: readonly string[] = [
  "Prefer not to say",
  "I am a protected veteran",
  "I am not a protected veteran",
];

export const ETHNICITY_OPTIONS: readonly string[] = [
  "Prefer not to say",
  "American Indian or Alaska Native",
  "Asian",
  "Black or African American",
  "Hispanic or Latino",
  "Native Hawaiian or Other Pacific Islander",
  "White",
  "Two or more races",
];

export const COMPLIANCE_QUESTIONS: readonly ComplianceQuestionDef[] = [
  {
    number: 11,
    key: "i9Ack",
    prompt:
      "I understand that upon employment, proof of legal right to work in the U.S. and completion of an I-9 form will be required.",
  },
  {
    number: 12,
    key: "unrestrictedWorkRight",
    prompt:
      "Do you have the unrestricted right to work in the country to which you are applying?",
  },
  {
    number: 13,
    key: "requiresSponsorship",
    prompt:
      "Will you now or could you in the future require sponsorship to obtain work authorization or to transfer or extend your current visa?",
  },
  {
    number: 14,
    key: "govEmployeeLast5Years",
    prompt:
      "In the last 5 years, have you been an employee of a U.S. federal, state, or local government, including a special Government employee, or a member of the U.S. Armed Services, including Reserve and Guard components?",
  },
  {
    number: 15,
    key: "relativeGovEmployee",
    prompt:
      "Do you have a relative who is a government employee or an employee of one of its subsidiaries?",
  },
  {
    number: 16,
    key: "immediateFamilyGovEmployee",
    prompt:
      "Do you have an immediate family member who is currently an employee of a U.S. federal, state, or local government, including a special Government employee, or a member of the U.S. Armed Services?",
  },
  {
    number: 17,
    key: "noPostGovRestrictions",
    prompt:
      "I attest/confirm that I have no post-government employment restrictions currently applicable to me that have not already been addressed or disclosed in the previous questions, or that I will disclose any applicable restrictions to the recruiter if contacted for further processing of my application.",
  },
  {
    number: 18,
    key: "federalDebarred",
    prompt:
      "Are you currently, or have you in the past been, debarred, suspended, proposed for debarment, or declared ineligible for award of a contract by any federal agency?",
  },
];

// ---- Job Seeker Form Option Lists ----

export const SEEKER_STATUS_OPTIONS: readonly string[] = [
  "Employed",
  "Unemployed",
  "Student or recent graduate",
  "Freelancing or contracting",
  "Career changer",
];

export const PRIMARY_ROLE_SUGGESTIONS: readonly string[] = [
  "Chief Financial Officer",
  "VP of Finance",
  "Controller",
  "FP&A Director",
  "Quality Systems Manager",
  "Document Control Lead",
  "Regulatory Affairs Director",
  "Chief Operating Officer",
  "VP of Operations",
  "Program Manager",
  "Software Engineering Manager",
  "VP of Engineering",
  "Product Director",
  "Data Science Lead",
  "Healthcare Administrator",
  "Clinical Operations Director",
  "General Counsel",
  "Compliance Officer",
  "VP of Sales",
  "Account Executive",
  "Head of People / HR",
  "Talent Acquisition Director",
  "Supply Chain Director",
  "Management Consultant",
];

export const SEEKER_INDUSTRY_OPTIONS: readonly string[] = [
  "Financial Services",
  "Private Equity & Venture Capital",
  "Technology & Software",
  "Healthcare & Life Sciences",
  "Biotech & Pharmaceuticals",
  "Legal & Compliance",
  "Architecture & Engineering",
  "Manufacturing & Industrial",
  "Consumer & Retail",
  "Energy & Infrastructure",
  "Government & Defense",
  "Media & Telecom",
  "Education & Non-profit",
  "Other",
];

export const SENIORITY_LEVEL_OPTIONS: readonly string[] = [
  "Entry",
  "Mid",
  "Senior",
  "Lead or Manager",
  "Director",
  "Executive",
];

export const DEPARTMENT_OPTIONS: readonly string[] = [
  "Finance",
  "Quality and Compliance",
  "Operations",
  "Technology",
  "Healthcare",
  "Legal",
  "Sales",
  "HR",
  "Other",
];

export const EMPLOYMENT_TYPE_OPTIONS: readonly string[] = [
  "Full-time",
  "Part-time",
  "Contract",
  "Temporary",
  "Open to any",
];

export const WORK_ARRANGEMENT_OPTIONS: readonly string[] = [
  "Onsite",
  "Hybrid",
  "Remote",
  "Open to any",
];

export const US_LOCATION_OPTIONS: readonly string[] = [
  "Remote (US)",
  "New York, NY",
  "Boston, MA",
  "Chicago, IL",
  "San Francisco, CA",
  "Los Angeles, CA",
  "San Diego, CA",
  "Austin, TX",
  "Dallas, TX",
  "Houston, TX",
  "Atlanta, GA",
  "Charlotte, NC",
  "Miami, FL",
  "Washington, DC",
  "Philadelphia, PA",
  "Seattle, WA",
  "Denver, CO",
  "Minneapolis, MN",
  "Phoenix, AZ",
  "Nashville, TN",
  "London, UK",
  "Toronto, Canada",
  "International / Other",
];

export const SALARY_CURRENCY_OPTIONS: readonly string[] = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
];

export const AVAILABILITY_OPTIONS: readonly string[] = [
  "Immediately",
  "2 weeks",
  "1 month",
  "2 to 3 months",
  "Flexible",
];

export const YEARS_EXPERIENCE_OPTIONS: readonly string[] = [
  "Less than 1 year",
  "1 to 2 years",
  "3 to 5 years",
  "6 to 9 years",
  "10 to 14 years",
  "15 to 19 years",
  "20+ years",
];

export const EDUCATION_LEVEL_OPTIONS: readonly string[] = [
  "High school diploma or equivalent",
  "Some college / Associate degree",
  "Bachelor's degree",
  "Master's degree (incl. MBA)",
  "Doctorate (PhD, MD, JD, etc.)",
  "Trade / Vocational certification",
  "Prefer not to say",
];

export const WORK_AUTH_OPTIONS: readonly ("Yes" | "No" | "Prefer to discuss")[] = [
  "Yes",
  "No",
  "Prefer to discuss",
];

export const HEAR_ABOUT_OPTIONS: readonly string[] = [
  "LinkedIn",
  "Google / Search engine",
  "Referral from a friend or colleague",
  "Industry event or conference",
  "Job board",
  "Email outreach from Piers Fisher Agency",
  "Social media",
  "Other",
];

export function parseSkillTags(raw: string, maxItems = 30): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
    ),
  ).slice(0, maxItems);
}

export function normalizeTagList(tags: readonly string[], maxItems: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

