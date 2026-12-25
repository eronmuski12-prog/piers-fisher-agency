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

export const AFFILIATE_STEPS = [
  {
    step: "01",
    title: "Apply",
    summary:
      "Share your recruiting background, focus industries, and regions through our confidential partner application.",
    imageCategory: "interviews" as const,
  },
  {
    step: "02",
    title: "Get approved",
    summary:
      "Our partners review every submission individually. Approved affiliates receive an invitation account — there is no self sign-up.",
    imageCategory: "handshakes" as const,
  },
  {
    step: "03",
    title: "Refer candidates and clients",
    summary:
      "Submit consented candidate profiles or hiring-client leads directly through your private portal with timestamped duplicate protection.",
    imageCategory: "networkingEvents" as const,
  },
  {
    step: "04",
    title: "Earn commission",
    summary:
      "Track review milestones, placements, fee calculations, and monthly commission statements transparently from one dashboard.",
    imageCategory: "boardrooms" as const,
  },
];

export const AFFILIATE_BENEFITS = [
  {
    title: "Retained & Executive Mandates",
    summary:
      "Collaborate on senior searches across financial services, private equity, technology, life sciences, and corporate legal.",
    imageCategory: "skylines" as const,
  },
  {
    title: "Transparent Claim Timestamps",
    summary:
      "Every submitted candidate email or client introduction logs an immutable claim date so referral ownership stays clear.",
    imageCategory: "resumeReviews" as const,
  },
  {
    title: "Dedicated Partner Desk",
    summary:
      "Message our search directors inside your portal for briefing context, feedback on shortlists, and deal updates.",
    imageCategory: "offices" as const,
  },
  {
    title: "Structured Earnings Ledger",
    summary:
      "Review pending, approved, and paid commissions with downloadable monthly statements and zero guesswork on splits.",
    imageCategory: "panelInterviews" as const,
  },
];

export const AFFILIATE_AUDIENCE = [
  {
    title: "Independent Headhunters",
    summary: "Solo specialists with deep vertical networks who want access to higher-tier executive mandates.",
    imageCategory: "portraits" as const,
  },
  {
    title: "Boutique Search Firms",
    summary: "Regional agencies seeking cross-border co-recruiting partners across US and international hubs.",
    imageCategory: "teamCelebrations" as const,
  },
  {
    title: "Industry Advisors & Talent Scouts",
    summary: "Former operators and executives who regularly connect high-caliber leaders with hiring boards.",
    imageCategory: "mentoring" as const,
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
