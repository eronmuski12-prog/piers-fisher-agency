import type {
  AffiliateAccount,
  AffiliateCommissionRates,
  AffiliateDealsConfig,
  AffiliateReferral,
  AffiliateReferralStatus,
  AffiliateTier,
} from "../types";

export const AFFILIATE_TIERS: readonly AffiliateTier[] = [
  "Partner",
  "Senior Partner",
  "Preferred",
];

export const AFFILIATE_REFERRAL_STATUSES: readonly AffiliateReferralStatus[] = [
  "Submitted",
  "Under review",
  "Accepted",
  "Interviewing",
  "Offer",
  "Placed",
  "Not progressed",
];

export const AFFILIATE_INDUSTRIES: readonly string[] = [
  "Executive & Board Search",
  "Financial Services",
  "Private Equity & Venture",
  "Technology & Engineering",
  "Healthcare & Life Sciences",
  "Biotech & Biopharma",
  "Legal & Compliance",
  "Consumer & Retail",
  "Architecture & Industrial",
  "Supply Chain & Operations",
  "Other",
];

export const AFFILIATE_REGIONS: readonly string[] = [
  "United States — Northeast",
  "United States — Midwest",
  "United States — South",
  "United States — West",
  "Canada",
  "United Kingdom",
  "Continental Europe",
  "Middle East & Africa",
  "Asia-Pacific",
  "Latin America",
  "Global / Remote",
];

export const NETWORK_SIZE_RANGES: readonly string[] = [
  "Under 500",
  "500 – 2,000",
  "2,000 – 5,000",
  "5,000 – 15,000",
  "15,000+",
];

export const CLIENT_RELATIONSHIP_RANGES: readonly string[] = [
  "0 – 5 active clients",
  "6 – 15 active clients",
  "16 – 30 active clients",
  "31 – 50 active clients",
  "50+ active clients",
];

export const YEARS_RECRUITING_OPTIONS: readonly string[] = [
  "1 – 2 years",
  "3 – 5 years",
  "6 – 10 years",
  "11 – 15 years",
  "15+ years",
];

export const HEAR_ABOUT_OPTIONS: readonly string[] = [
  "LinkedIn",
  "Referral from another recruiter",
  "Industry conference or event",
  "Search engine",
  "Piers Fisher Agency team member",
  "Other",
];

export const DEFAULT_AFFILIATE_DEALS: AffiliateDealsConfig = {
  showPublicly: false,
  isExampleSeed: true,
  candidateReferralPct: 10,
  clientReferralPct: 10,
  coRecruitingByTier: {
    Partner: 30,
    "Senior Partner": 40,
    Preferred: 50,
  },
  tierBonuses: [
    {
      placementsPerQuarter: 2,
      bonusUsd: 1500,
      label: "Momentum bonus — 2 placements in a quarter",
    },
    {
      placementsPerQuarter: 4,
      bonusUsd: 4000,
      label: "Executive partner bonus — 4 placements in a quarter",
    },
  ],
  deals: [
    {
      id: "candidate-referral",
      title: "Candidate Referral",
      description:
        "Introduce a qualified executive or specialist to an eligible mandate. Paid once the candidate starts and completes the guarantee period.",
      rateLabel: "10% of placement fee (Example)",
      ratePct: 10,
      terms: "Applies to direct introductions not already active in our database within the last 12 months.",
    },
    {
      id: "client-referral",
      title: "Client Mandate Referral",
      description:
        "Connect us with a hiring leader or board seeking retained or direct-hire search support. Earn on the first placement fee under that mandate.",
      rateLabel: "10% of first placement fee (Example)",
      ratePct: 10,
      terms: "Claimed at submission date when the client company is introduced with documented consent.",
    },
    {
      id: "co-recruiting",
      title: "Co-Recruiting Split",
      description:
        "Collaborate directly on sourcing, screening, and shortlist calibration alongside our practice partners.",
      rateLabel: "30% – 50% by tier (Example)",
      ratePct: 30,
      terms: "Partner: 30% · Senior Partner: 40% · Preferred: 50%. Requires written role assignment before outreach.",
    },
  ],
  paymentConditions:
    "Commissions are payable net 30 days after the agency receives the cleared client placement fee and the placed candidate passes the agreed guarantee window (typically 60–90 days). All figures shown in this default template are EXAMPLE rates and are subject to your countersigned affiliate agreement.",
  disclaimer:
    "These terms are illustrative until confirmed in your signed Affiliate Recruiter Agreement. Payout schedules are processed outside the portal — never submit bank account or card details inside the platform.",
};

export interface AffiliatePageImage {
  src: string;
  alt: string;
  width: number;
  height: number;
  positionClass?: "is-top" | "is-upper" | "is-center";
}

export const AFFILIATE_PAGE_IMAGES = {
  hero: {
    src: "/assets/aistudio/diverse-business-team-collaborating-in-a-bright-office-focusing-on-data-analysis-and-project-discussions-with-printed-documents-photo_364c4f1b.jpg",
    alt: "Diverse recruiting team collaborating over a laptop and briefing documents",
    width: 1245,
    height: 700,
    positionClass: "is-upper",
  },
  deals: {
    src: "/assets/aistudio/two-businessmen-shaking-hands-after-260nw-2852336235_2_6fdd1ca9.jpg",
    alt: "Business partners shaking hands alongside a smiling colleague after finalizing an agreement",
    width: 389,
    height: 256,
    positionClass: "is-upper",
  },
  faq: {
    src: "/assets/aistudio/two-business-men-in-suits-looking-at-a-laptop-free-photo_95d127c6.jpg",
    alt: "Two suited executives reviewing candidate profiles on a laptop and clipboard",
    width: 467,
    height: 700,
    positionClass: "is-top",
  },
  apply: {
    src: "/assets/aistudio/male-hr-manager-female-applicant-260nw-4216921149_2_f734c264.jpg",
    alt: "Smiling applicant shaking hands with a hiring manager across an office table",
    width: 389,
    height: 254,
    positionClass: "is-upper",
  },
} as const satisfies Record<string, AffiliatePageImage>;

export const AFFILIATE_STEPS = [
  {
    step: "01",
    title: "Apply",
    summary:
      "Share your recruiting background, focus industries, and regions through our confidential partner application.",
    imageCategory: "interviews" as const,
    image: {
      src: "/assets/aistudio/smiling-candidate-handshake-recruiter-office-260nw-2841805597_2_4252a1c6.jpg",
      alt: "Smiling candidate shaking hands with a recruiter across an office desk",
      width: 382,
      height: 256,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    step: "02",
    title: "Get approved",
    summary:
      "Our partners review every submission individually. Approved affiliates receive an invitation account — there is no self sign-up.",
    imageCategory: "handshakes" as const,
    image: {
      src: "/assets/aistudio/close-view-job-interview-office-260nw-2396187623_2_a4efbf7d.jpg",
      alt: "Two professionals shaking hands with an agreement document in hand",
      width: 583,
      height: 247,
      positionClass: "is-center",
    } as AffiliatePageImage,
  },
  {
    step: "03",
    title: "Refer candidates and clients",
    summary:
      "Submit consented candidate profiles or hiring-client leads directly through your private portal with timestamped duplicate protection.",
    imageCategory: "networkingEvents" as const,
    image: {
      src: "/assets/aistudio/multiethnic-businesspeople-shaking-hands-after-260nw-2753070577_2_6f950a52.jpg",
      alt: "Two smiling businesspeople shaking hands in a bright modern office",
      width: 389,
      height: 259,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    step: "04",
    title: "Earn commission",
    summary:
      "Track review milestones, placements, fee calculations, and monthly commission statements transparently from one dashboard.",
    imageCategory: "boardrooms" as const,
    image: {
      src: "/assets/aistudio/team-at-work-group-of-young-business-people-in-smart-casual-wear-working-together-in-creative-office-photo_6d9f23df.jpg",
      alt: "Recruiting team reviewing laptop data and printed sales metrics",
      width: 1052,
      height: 700,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
];

export const AFFILIATE_BENEFITS = [
  {
    title: "Retained & Executive Mandates",
    summary:
      "Collaborate on senior searches across financial services, private equity, technology, life sciences, and corporate legal.",
    imageCategory: "skylines" as const,
    image: {
      src: "/assets/aistudio/startup-business-team-holding-a-white-paper-over-face-free-photo_1cf1c50c.jpg",
      alt: "Recruiting team gathered around a conference table holding blank sheets of paper",
      width: 1050,
      height: 700,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    title: "Transparent Claim Timestamps",
    summary:
      "Every submitted candidate email or client introduction logs an immutable claim date so referral ownership stays clear.",
    imageCategory: "resumeReviews" as const,
    image: {
      src: "/assets/aistudio/hr-recruiters-interviewing-job-seeker-260nw-2522985411_2_c12e64e1.jpg",
      alt: "Recruiter writing notes on an application log during an executive review",
      width: 459,
      height: 253,
      positionClass: "is-center",
    } as AffiliatePageImage,
  },
  {
    title: "Dedicated Partner Desk",
    summary:
      "Message our search directors inside your portal for briefing context, feedback on shortlists, and deal updates.",
    imageCategory: "offices" as const,
    image: {
      src: "/assets/aistudio/happy-female-recruiter-holds-resume-260nw-4207338437_2_6eb39202.jpg",
      alt: "Smiling candidate shaking hands with a recruiter at a partner desk",
      width: 389,
      height: 252,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    title: "Structured Earnings Ledger",
    summary:
      "Review pending, approved, and paid commissions with downloadable monthly statements and zero guesswork on splits.",
    imageCategory: "panelInterviews" as const,
    image: {
      src: "/assets/aistudio/hr-worker-implementing-diversity-recruitment-260nw-2647442677_2_9221c4e4.jpg",
      alt: "Two recruiting partners discussing candidate metrics across a desk",
      width: 390,
      height: 259,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
];

export const AFFILIATE_AUDIENCE = [
  {
    title: "Independent Headhunters",
    summary: "Solo specialists with deep vertical networks who want access to higher-tier executive mandates.",
    imageCategory: "portraits" as const,
    image: {
      src: "/assets/aistudio/male-coworkers-exchange-ideas-about-company-growth-in-a-focused-setting-featuring-business-meeting-photo_69ac1980.jpg",
      alt: "Two recruiting partners exchanging ideas during a meeting",
      width: 1049,
      height: 700,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    title: "Boutique Search Firms",
    summary: "Regional agencies seeking cross-border co-recruiting partners across US and international hubs.",
    imageCategory: "teamCelebrations" as const,
    image: {
      src: "/assets/aistudio/headhunters-team-going-through-selection-260nw-2600671231_2_890877c6.jpg",
      alt: "Two search firm partners reviewing candidate dossiers overlooking city towers",
      width: 462,
      height: 254,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
  {
    title: "Industry Advisors & Talent Scouts",
    summary: "Former operators and executives who regularly connect high-caliber leaders with hiring boards.",
    imageCategory: "mentoring" as const,
    image: {
      src: "/assets/aistudio/recruitment-specialist-interviewing-young-professional-260nw-2799247547_2_b815156a.jpg",
      alt: "Senior recruiting advisor conducting a structured candidate interview",
      width: 389,
      height: 258,
      positionClass: "is-upper",
    } as AffiliatePageImage,
  },
];

export const AFFILIATE_FAQS = [
  {
    q: "Is there a self sign-up or instant registration option?",
    a: "No. Accounts are created by invitation only after our partners review and approve your affiliate application. This protects mandate confidentiality and keeps the network curated.",
  },
  {
    q: "How do I know my candidate or client referral is protected?",
    a: "Each referral receives a unique reference number and timestamped claim date. If a candidate email or client company already exists in our system, we flag it immediately for transparent review.",
  },
  {
    q: "Do I need candidate or client consent before submitting a referral?",
    a: "Yes. Every candidate referral and client lead requires explicit consent confirmation inside the portal before submission.",
  },
  {
    q: "How and when are commissions calculated and paid?",
    a: "Commission percentages follow your approved tier and countersigned agreement. Payouts are tracked in your Earnings ledger as Pending, Approved, and Paid, and settled outside the portal after client fees clear and the guarantee period concludes.",
  },
  {
    q: "Do you collect bank account or card numbers in the portal?",
    a: "No. We never ask for or store bank account details, routing numbers, or payment card numbers inside the web application.",
  },
  {
    q: "Can affiliate recruiters access internal agency admin tools?",
    a: "No. Affiliate accounts are strictly isolated from our internal partner console and can only view their own referrals, earnings, assigned resources, messages, and eligible open roles.",
  },
];

export function resolveAffiliateRates(
  deals: AffiliateDealsConfig,
  account?: Pick<AffiliateAccount, "tier" | "commissionRates"> | null,
): AffiliateCommissionRates {
  const tier: AffiliateTier = account?.tier ?? "Partner";
  const baseCo = deals.coRecruitingByTier[tier] ?? deals.coRecruitingByTier.Partner;
  return {
    candidateReferralPct:
      typeof account?.commissionRates?.candidateReferralPct === "number"
        ? account.commissionRates.candidateReferralPct
        : deals.candidateReferralPct,
    clientReferralPct:
      typeof account?.commissionRates?.clientReferralPct === "number"
        ? account.commissionRates.clientReferralPct
        : deals.clientReferralPct,
    coRecruitingPct:
      typeof account?.commissionRates?.coRecruitingPct === "number"
        ? account.commissionRates.coRecruitingPct
        : baseCo,
  };
}

export function calculateCommissionAmountUsd(
  feeBasisUsd: number,
  commissionPct: number,
): number {
  if (!Number.isFinite(feeBasisUsd) || !Number.isFinite(commissionPct)) return 0;
  if (feeBasisUsd <= 0 || commissionPct <= 0) return 0;
  return Math.round(feeBasisUsd * (commissionPct / 100) * 100) / 100;
}

export function detectDuplicateReferral(
  existing: readonly Pick<
    AffiliateReferral,
    "id" | "type" | "candidateEmail" | "clientCompany" | "referenceNumber" | "claimedAt"
  >[],
  input: { type: "candidate" | "client"; candidateEmail?: string; clientCompany?: string },
): { duplicate: boolean; warning: string; matchedRef?: string } {
  if (input.type === "candidate") {
    const email = (input.candidateEmail ?? "").trim().toLowerCase();
    if (!email) return { duplicate: false, warning: "" };
    const hit = existing.find(
      (r) => r.type === "candidate" && (r.candidateEmail ?? "").trim().toLowerCase() === email,
    );
    if (hit) {
      return {
        duplicate: true,
        matchedRef: hit.referenceNumber,
        warning: `This candidate email matches an existing submission (${hit.referenceNumber}). Your claim date will still be recorded for partner review.`,
      };
    }
    return { duplicate: false, warning: "" };
  }

  const company = (input.clientCompany ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!company) return { duplicate: false, warning: "" };
  const hit = existing.find(
    (r) =>
      r.type === "client" &&
      (r.clientCompany ?? "").trim().toLowerCase().replace(/\s+/g, " ") === company,
  );
  if (hit) {
    return {
      duplicate: true,
      matchedRef: hit.referenceNumber,
      warning: `This client company matches an existing lead (${hit.referenceNumber}). Your claim date will still be recorded for partner review.`,
    };
  }
  return { duplicate: false, warning: "" };
}

export function generateAffiliateRef(prefix: "AFF" | "REF"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const arr =
    typeof crypto !== "undefined" && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(6))
      : Array.from({ length: 6 }, () => Math.floor(Math.random() * 100000));
  for (let i = 0; i < 6; i++) {
    code += chars[arr[i]! % chars.length];
  }
  return `${prefix}-${code}`;
}

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function generateTemporaryPassword(length = 14): string {
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const symbols = "!@#$%&*-_";
  const all = lower + upper + digits + symbols;
  const pick = (pool: string, seed: number) => pool[seed % pool.length]!;
  const bytes =
    typeof crypto !== "undefined" && crypto.getRandomValues
      ? crypto.getRandomValues(new Uint32Array(length))
      : Array.from({ length }, () => Math.floor(Math.random() * 1000000));
  const out = [
    pick(upper, bytes[0]!),
    pick(lower, bytes[1]!),
    pick(digits, bytes[2]!),
    pick(symbols, bytes[3]!),
  ];
  for (let i = 4; i < length; i++) {
    out.push(pick(all, bytes[i]!));
  }
  return out.join("");
}

const AFFILIATE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_AFFILIATE_TIERS: readonly AffiliateTier[] = ["Partner", "Senior Partner", "Preferred"];
const VALID_AFFILIATE_STATUSES: readonly AffiliateAccount["status"][] = [
  "active",
  "suspended",
  "removed",
];

export interface NewAffiliateInput {
  name: string;
  email: string;
  company: string;
  country?: string;
  region?: string;
  regions: readonly string[];
  specialties: readonly string[];
  tier: AffiliateTier;
  temporaryPassword: string;
  applicationId?: string;
}

export interface NormalizedNewAffiliateData {
  name: string;
  email: string;
  company: string;
  country?: string;
  region?: string;
  regions: string[];
  specialties: string[];
  tier: AffiliateTier;
  status: "active";
  mustChangePassword: true;
  notificationPrefs: {
    referralUpdates: true;
    commissionUpdates: true;
    announcements: true;
    messages: true;
  };
  applicationId?: string;
}

function sanitizeStringList(list: readonly string[], maxItems = 25, maxLen = 120): string[] {
  return list
    .map((item) => (typeof item === "string" ? item.trim().slice(0, maxLen) : ""))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function isValidAffiliateTierValue(value: unknown): value is AffiliateTier {
  return typeof value === "string" && (VALID_AFFILIATE_TIERS as readonly string[]).includes(value);
}

export function isValidAffiliateStatusValue(value: unknown): value is AffiliateAccount["status"] {
  return (
    typeof value === "string" && (VALID_AFFILIATE_STATUSES as readonly string[]).includes(value)
  );
}

/**
 * Validates and normalizes affiliate creation fields to match firestore.rules
 * (isValidAffiliateAccount) before provisioning the Auth user and Firestore doc.
 */
export function normalizeNewAffiliateInput(input: NewAffiliateInput): {
  ok: true;
  data: NormalizedNewAffiliateData;
  temporaryPassword: string;
} | {
  ok: false;
  error: string;
} {
  const name = (input.name ?? "").trim().slice(0, 160);
  const email = (input.email ?? "").trim().toLowerCase().slice(0, 200);
  const company = (input.company ?? "").trim().slice(0, 200) || "Independent";
  const country = (input.country ?? "").trim().slice(0, 120);
  const region = (input.region ?? "").trim().slice(0, 160);
  const applicationId = (input.applicationId ?? "").trim().slice(0, 128);
  const temporaryPassword = typeof input.temporaryPassword === "string" ? input.temporaryPassword : "";

  if (name.length < 2) {
    return { ok: false, error: "Name must be at least 2 characters." };
  }
  if (email.length < 5 || !AFFILIATE_EMAIL_RE.test(email)) {
    return { ok: false, error: "A valid email address is required." };
  }
  if (!isValidAffiliateTierValue(input.tier)) {
    return { ok: false, error: "Tier must be Partner, Senior Partner, or Preferred." };
  }
  if (temporaryPassword.length < 10 || temporaryPassword.length > 128) {
    return {
      ok: false,
      error: "Temporary password must be between 10 and 128 characters.",
    };
  }

  const data: NormalizedNewAffiliateData = {
    name,
    email,
    company,
    ...(country ? { country } : {}),
    ...(region ? { region } : {}),
    regions: sanitizeStringList(Array.isArray(input.regions) ? input.regions : []),
    specialties: sanitizeStringList(Array.isArray(input.specialties) ? input.specialties : []),
    tier: input.tier,
    status: "active",
    mustChangePassword: true,
    notificationPrefs: {
      referralUpdates: true,
      commissionUpdates: true,
      announcements: true,
      messages: true,
    },
    ...(applicationId ? { applicationId } : {}),
  };

  return { ok: true, data, temporaryPassword };
}

