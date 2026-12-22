import type { Job } from "../types";

/**
 * Produces a lowercase, hyphenated URL slug from job title and company name.
 * Deduplicates against existingSlugs using -2, -3, etc.
 */
export function generateJobSlug(
  title: string,
  company: string,
  existingSlugs: Iterable<string> = [],
): string {
  const raw = `${title} ${company}`
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");
  const base = raw || "open-role";
  const taken = new Set(Array.from(existingSlugs, (s) => s.toLowerCase()));
  if (!taken.has(base)) {
    return base;
  }
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function getJobSlug(job: Pick<Job, "id" | "slug" | "title" | "company" | "companyName">): string {
  if (job.slug && job.slug.trim()) {
    return job.slug.trim();
  }
  return generateJobSlug(job.title, job.companyName || job.company || job.id);
}

/**
 * Additional non-sample European life-science and biotech mandates.
 * Shared with scripts/seed-jobs.ts (`seedExtraJobs`) so fixed document IDs,
 * exact copy, and salaries stay synchronized.
 */
const extraJobsRaw: readonly Job[] = [
  {
    id: "solid-io-c-level-operator",
    title: "C-Level Operator in Life Science",
    company: "Solid IO",
    companyName: "Solid IO",
    companyOverview:
      "Solid IO is a Helsinki-based University of Helsinki spinout founded in 2025 to personalize cancer treatment, starting with immunotherapies. Its technology tests how a patient's own tumor and immune cells respond to treatment options in a human-relevant model. The company reports technical proof of concept, clinical feasibility validation underway, €2 million raised, and work with its first paying customer.",
    companyLogoUrl: "",
    industry: "Life Sciences and Biotech",
    location: "Remote (Europe), headquarters in Helsinki, Finland",
    region: "International",
    type: "Executive Search",
    employmentType: "Full-time, co-founder level",
    workMode: "Remote, with regular travel required",
    salaryMin: 420000,
    salaryMax: 560000,
    salaryCurrency: "USD",
    salaryUnit: "year",
    salaryLabel: "$420,000 to $560,000",
    postedDate: "2026-12-21",
    applicationDeadline: "",
    urgency: "Standard",
    status: "open",
    archived: false,
    featured: false,
    imageKey: "biotechLab",
    jobImageUrl: "",
    summary:
      "This is a senior commercial and strategic leadership role working with the C-team to turn Solid IO's science into a business. The successful candidate would help decide financing, market focus, partnerships, commercialization, and the type of company Solid IO builds as it grows.",
    roleOverview:
      "This is a senior commercial and strategic leadership role working with the C-team to turn Solid IO's science into a business. The successful candidate would help decide financing, market focus, partnerships, commercialization, and the type of company Solid IO builds as it grows.",
    responsibilities: [
      "Turn the company's science into business",
      "Build partnerships with pharma, biotech and diagnostics companies, leading cancer centers, and key opinion leaders",
      "Design and execute the market access and commercialization path",
      "Build and lead the commercial team as the company grows",
      "Establish and maintain relationships with international investors",
      "Help shape Solid IO's direction, growth, and future with the founding C-team",
    ],
    requiredExperience: [
      "Experienced entrepreneurial commercial builder with a track record of turning scientific innovation into business",
      "Experience finding customers, building partnerships, raising capital, opening markets, and creating commercial traction in an early-stage company or new business",
      "Knowledge of the international life science sector",
    ],
    requiredQualifications: [
      "Comfort working with investors, pharma and biotech companies, cancer centers, clinicians, and key opinion leaders",
      "Ability to build trust, open doors, and convert relationships into results",
    ],
    requirements: [
      "Comfort working with investors, pharma and biotech companies, cancer centers, clinicians, and key opinion leaders",
      "Ability to build trust, open doors, and convert relationships into results",
    ],
    preferredQualifications: [
      "Diagnostics experience is a strong plus, but not required",
    ],
    competenciesExpected: [
      "Ambitious and curious",
      "Comfortable with uncertainty",
      "Willing to take ownership in an early-stage team",
      "Builds trust and converts relationships into results",
    ],
    sample: false,
  },
  {
    id: "forbion-vp-svp-rd",
    title: "Vice President or Senior Vice President, Research and Development",
    company: "Confidential (Forbion portfolio company)",
    companyName: "Confidential (Forbion portfolio company)",
    companyOverview:
      "The employer is an unnamed Forbion portfolio company described as a science-led European biotech developing differentiated biologic medicines for serious diseases. It is advancing an innovative portfolio toward the clinic. The company is looking for a development-led scientific leader who can connect strong science with rigorous translational strategy and execution.",
    companyLogoUrl: "",
    industry: "Biotech and Biopharma",
    location: "Europe, Remote",
    region: "International",
    type: "Executive Search",
    employmentType: "Full-time",
    workMode: "Remote",
    salaryMin: 345000,
    salaryMax: 390000,
    salaryCurrency: "USD",
    salaryUnit: "year",
    salaryLabel: "$345,000 to $390,000",
    postedDate: "2026-12-21",
    applicationDeadline: "",
    urgency: "Standard",
    status: "open",
    archived: false,
    featured: false,
    imageKey: "bio-7",
    jobImageUrl: "",
    summary:
      "The Vice President or Senior Vice President, Research and Development will work closely with the Chief Scientific Officer and Discovery leadership to bridge research and development. The role owns translational strategy and programme progression from discovery and candidate selection through preclinical development and IND-enabling activities.",
    roleOverview:
      "The Vice President or Senior Vice President, Research and Development will work closely with the Chief Scientific Officer and Discovery leadership to bridge research and development. The role owns translational strategy and programme progression from discovery and candidate selection through preclinical development and IND-enabling activities.",
    responsibilities: [
      "Provide scientific and strategic leadership for programmes progressing from discovery through candidate selection, preclinical development, and IND-enabling activities",
      "Partner with Discovery leadership so programmes transition with clear target product profiles, biological rationale, and development plans",
      "Establish translational strategies covering mechanism of action, pharmacology, biomarkers, target engagement, efficacy, safety, and clinically relevant models",
      "Ensure programmes are designed early for human translation and clinical differentiation",
      "Identify critical scientific questions and development risks early",
      "Provide scientific input into IND-enabling packages and regulatory submissions",
      "Lead and develop Project Science Leads",
      "Drive cross-functional teams against milestones, timelines, decision points, and stage gates",
      "Work with the Chief Scientific Officer and Research Leadership Team on portfolio prioritisation, resource allocation, and investment decisions",
      "Own scientific relationships with key contract research organizations and external research partners",
      "Prepare scientific materials for senior leadership, the Board, partners, and external stakeholders",
      "Represent the company's science with partners, advisors, key opinion leaders, and at scientific meetings",
    ],
    requiredExperience: [
      "Approximately 15+ years of relevant research and development experience in biotech or biopharma",
      "Deep expertise in immunology, ideally including human immunology, immune-mediated disease, inflammation, or tumour immunology",
      "Demonstrated experience progressing therapeutic programmes through candidate selection and IND-enabling development",
      "Strong translational science capability across human biology, biomarkers, pharmacology, target engagement, and clinically relevant models",
      "Experience designing and interpreting in vitro, ex vivo, and in vivo studies supporting therapeutic development",
      "Working knowledge of nonclinical safety, toxicology, bioanalytics, and regulatory requirements for IND or CTA submissions",
      "Significant experience managing contract research organizations and specialist external partners",
    ],
    requiredQualifications: [
      "PhD, MD-PhD, or equivalent advanced scientific training in immunology, tumour immunology, molecular or cell biology, pharmacology, or a related discipline",
    ],
    requirements: [
      "PhD, MD-PhD, or equivalent advanced scientific training in immunology, tumour immunology, molecular or cell biology, pharmacology, or a related discipline",
    ],
    preferredQualifications: [
      "Experience across more than one relevant biotech or pharmaceutical environment",
    ],
    competenciesExpected: [
      "Strong programme and portfolio judgement, including stop or go decisions based on incomplete or evolving data",
      "Ability to lead, motivate, and develop high-calibre scientific teams",
      "Exceptional communication skills, from detailed scientific discussion through executive and Board-level dialogue",
    ],
    sample: false,
  },
];

function attachSlugs(items: readonly Job[], taken: Set<string>): Job[] {
  return items.map((item) => {
    const slug = item.slug && item.slug.trim()
      ? item.slug.trim()
      : generateJobSlug(item.title, item.companyName || item.company, taken);
    taken.add(slug);
    return {
      ...item,
      slug,
      companyName: item.companyName ?? item.company,
      salaryDisplay: item.salaryDisplay ?? item.salaryLabel,
      roleOverview: item.roleOverview ?? item.summary,
    };
  });
}

const initialSlugSet = new Set<string>();
export const extraJobs: readonly Job[] = attachSlugs(extraJobsRaw, initialSlugSet);

const jobsRaw: readonly Job[] = [
  {
    id: "pf-101",
    title: "Chief Financial Officer",
    company: "Northstar Industrial Holdings",
    industry: "Financial Services",
    location: "New York, NY",
    region: "US",
    type: "Executive Search",
    workMode: "Hybrid",
    salaryMin: 420000,
    salaryMax: 520000,
    salaryUnit: "year",
    salaryLabel: "$420,000 – $520,000",
    postedDate: "2026-12-14",
    imageKey: "financeOffice",
    summary:
      "Lead capital allocation, lender relations, and financial integration for a multi-state industrial platform preparing for its next institutional recapitalization.",
    responsibilities: [
      "Own consolidated FP&A, monthly board reporting, and three-year strategic financial modeling.",
      "Partner with the CEO and private equity sponsors on add-on acquisitions and post-close integration.",
      "Oversee a 38-person finance, treasury, tax, and audit organization across four US offices.",
    ],
    requirements: [
      "15+ years of progressive finance leadership, including prior CFO or SVP Finance tenure.",
      "Demonstrated experience managing debt facilities above $250M and M&A diligence.",
      "CPA or MBA strongly preferred; comfort working directly with institutional boards.",
    ],
  },
  {
    id: "pf-102",
    title: "VP of Platform Engineering",
    company: "Beacon Cloud Systems",
    industry: "Technology",
    location: "San Francisco, CA",
    region: "US",
    type: "Executive Search",
    workMode: "Hybrid",
    salaryMin: 310000,
    salaryMax: 375000,
    salaryUnit: "year",
    salaryLabel: "$310,000 – $375,000",
    postedDate: "2026-12-12",
    imageKey: "techTeam",
    summary:
      "Scale distributed infrastructure, reliability engineering, and developer productivity teams supporting enterprise banking workloads nationwide.",
    responsibilities: [
      "Guide 95 engineers across infrastructure, security architecture, and site reliability.",
      "Reduce deployment lead times while maintaining 99.99% uptime and SOC 2 Type II compliance.",
      "Establish hiring bars, promotion ladders, and engineering planning rhythms with the CTO.",
    ],
    requirements: [
      "12+ years in systems engineering with 5+ years managing multi-layer engineering teams.",
      "Track record running high-throughput cloud platforms on AWS or GCP in regulated markets.",
      "Clear executive communicator comfortable in enterprise customer architecture reviews.",
    ],
  },
  {
    id: "pf-103",
    title: "General Counsel",
    company: "Harborview Health Partners",
    industry: "Healthcare & Life Sciences",
    location: "Boston, MA",
    region: "US",
    type: "Executive Search",
    workMode: "Hybrid",
    salaryMin: 340000,
    salaryMax: 410000,
    salaryUnit: "year",
    salaryLabel: "$340,000 – $410,000",
    postedDate: "2026-12-10",
    imageKey: "legalOffice",
    summary:
      "Serve as chief legal advisor and corporate secretary to a multi-hospital outpatient care network operating across New England and the Mid-Atlantic.",
    responsibilities: [
      "Advise the board and executive committee on regulatory risk, governance, and joint ventures.",
      "Lead clinical compliance, HIPAA privacy oversight, and complex payer contracting.",
      "Manage outside counsel budgets and mentor a six-attorney in-house legal team.",
    ],
    requirements: [
      "JD from an accredited law school with active US bar admission.",
      "12+ years of healthcare regulatory and corporate law experience in-house or at a premier firm.",
      "Proven ability to balance legal rigor with pragmatic commercial judgment.",
    ],
  },
  {
    id: "pf-104",
    title: "Managing Director, Operating Partner",
    company: "Caledonia Equity Group",
    industry: "Private Equity",
    location: "Chicago, IL",
    region: "US",
    type: "Executive Search",
    workMode: "On-site",
    salaryMin: 380000,
    salaryMax: 475000,
    salaryUnit: "year",
    salaryLabel: "$380,000 – $475,000",
    postedDate: "2026-12-09",
    imageKey: "chicagoSkyline",
    summary:
      "Work directly with portfolio CEOs across B2B services and manufacturing investments to drive commercial acceleration and executive bench strength.",
    responsibilities: [
      "Develop 100-day value-creation plans alongside deal teams immediately following close.",
      "Coach portfolio executives on pricing discipline, sales productivity, and KPI reporting.",
      "Identify C-suite succession needs and coordinate leadership assessments with search partners.",
    ],
    requirements: [
      "Prior CEO, COO, or Operating Partner experience in lower-middle-market industrial services.",
      "Track record delivering measurable EBITDA expansion across multiple portfolio exits.",
      "Ability to travel 35% domestically across Midwest and Southeast portfolio sites.",
    ],
  },
  {
    id: "pf-105",
    title: "Director of Clinical Operations",
    company: "Redwood Biotherapeutics",
    industry: "Healthcare & Life Sciences",
    location: "Boston, MA",
    region: "US",
    type: "Permanent",
    workMode: "Hybrid",
    salaryMin: 215000,
    salaryMax: 255000,
    salaryUnit: "year",
    salaryLabel: "$215,000 – $255,000",
    postedDate: "2026-12-07",
    imageKey: "biotechLab",
    summary:
      "Direct Phase II and III oncology clinical trial execution across 42 US academic medical centers with direct reporting to the Chief Medical Officer.",
    responsibilities: [
      "Lead CRO selection, site activation timelines, and trial budget forecasting.",
      "Ensure strict adherence to FDA GCP standards and inspection readiness protocols.",
      "Coordinate cross-functional deliverables across biostatistics, medical affairs, and regulatory.",
    ],
    requirements: [
      "10+ years of clinical operations leadership in oncology or rare disease biopharma.",
      "Experience overseeing multi-center US trials through NDA/BLA submission readiness.",
      "Bachelor's degree in life sciences; advanced degree preferred.",
    ],
  },
  {
    id: "pf-106",
    title: "Principal Structural Engineer",
    company: "Kestrel Architectural Group",
    industry: "Architecture & Engineering",
    location: "Chicago, IL",
    region: "US",
    type: "Permanent",
    workMode: "Hybrid",
    salaryMin: 185000,
    salaryMax: 225000,
    salaryUnit: "year",
    salaryLabel: "$185,000 – $225,000",
    postedDate: "2026-12-06",
    imageKey: "architectureOffice",
    summary:
      "Lead structural design and client delivery for mixed-use high-rises, civic landmarks, and adaptive reuse commercial towers across the Midwest.",
    responsibilities: [
      "Serve as Engineer of Record on flagship commercial and institutional commissions.",
      "Mentor senior project engineers and direct technical quality reviews.",
      "Represent the firm in owner interviews, developer pursuits, and city approvals.",
    ],
    requirements: [
      "PE and SE licensure required; 12+ years in commercial structural engineering.",
      "Portfolio of steel, concrete, and mass-timber buildings exceeding 20 stories.",
      "Collaborative leadership style suited to multidisciplinary design studios.",
    ],
  },
  {
    id: "pf-107",
    title: "Head of Enterprise Compliance",
    company: "First Meridian Bancorp",
    industry: "Legal & Compliance",
    location: "New York, NY",
    region: "US",
    type: "Permanent",
    workMode: "Hybrid",
    salaryMin: 265000,
    salaryMax: 315000,
    salaryUnit: "year",
    salaryLabel: "$265,000 – $315,000",
    postedDate: "2026-12-04",
    imageKey: "officeGlass",
    summary:
      "Strengthen BSA/AML controls, regulatory exam readiness, and governance reporting for a fast-growing commercial banking institution.",
    responsibilities: [
      "Direct enterprise compliance testing, risk assessments, and remediation tracking.",
      "Serve as primary liaison with federal banking regulators during scheduled examinations.",
      "Deliver quarterly committee briefings to the Audit and Risk Committee of the Board.",
    ],
    requirements: [
      "12+ years of commercial banking compliance leadership within US institutions.",
      "Deep command of OCC, Federal Reserve, and FinCEN supervisory expectations.",
      "CRCM or CAMS certification strongly preferred.",
    ],
  },
  {
    id: "pf-108",
    title: "Interim VP of Supply Chain",
    company: "Alder & Pine Home Goods",
    industry: "Consumer & Retail",
    location: "Austin, TX",
    region: "US",
    type: "Contract",
    workMode: "Hybrid",
    salaryMin: 165,
    salaryMax: 195,
    salaryUnit: "hour",
    salaryLabel: "$165 – $195 / hr",
    postedDate: "2026-12-03",
    imageKey: "coworking",
    summary:
      "Six-to-nine month executive engagement stabilizing inventory planning, freight costs, and three-region fulfillment center operations.",
    responsibilities: [
      "Audit vendor lead times and implement S&OP forecasting discipline ahead of peak season.",
      "Renegotiate domestic carrier agreements to recapture margin across parcel shipments.",
      "Coach internal logistics managers while assisting in the search for a permanent VP.",
    ],
    requirements: [
      "15+ years in omnichannel retail supply chain leadership with prior interim assignments.",
      "Demonstrated mastery of WMS/ERP cutovers and working-capital optimization.",
      "Immediate availability to deploy on-site in Austin two to three days per week.",
    ],
  },
  {
    id: "pf-109",
    title: "Senior Director of Product",
    company: "Vantage Health Analytics",
    industry: "Technology",
    location: "Remote (US)",
    region: "US",
    type: "Permanent",
    workMode: "Remote",
    salaryMin: 245000,
    salaryMax: 290000,
    salaryUnit: "year",
    salaryLabel: "$245,000 – $290,000",
    postedDate: "2026-12-02",
    imageKey: "remoteWork",
    summary:
      "Own product roadmap and commercial packaging for a clinical decision-support SaaS platform adopted by over 180 US hospital systems.",
    responsibilities: [
      "Lead a team of nine product managers spanning core analytics and workflow automation.",
      "Partner with sales and customer success on enterprise expansion and renewal priorities.",
      "Translate clinical buyer feedback into disciplined quarterly release plans.",
    ],
    requirements: [
      "10+ years of B2B SaaS product leadership, ideally within healthcare technology.",
      "Experience managing products generating $40M+ in annual recurring revenue.",
      "Strong analytical foundation and comfort presenting to C-suite hospital buyers.",
    ],
  },
  {
    id: "pf-110",
    title: "Chief People Officer",
    company: "Summit Hospitality Group",
    industry: "Consumer & Retail",
    location: "Denver, CO",
    region: "US",
    type: "Executive Search",
    workMode: "On-site",
    salaryMin: 275000,
    salaryMax: 330000,
    salaryUnit: "year",
    salaryLabel: "$275,000 – $330,000",
    postedDate: "2026-11-30",
    imageKey: "teamDiscussion",
    summary:
      "Shape talent retention, leadership development, and total rewards architecture across 28 boutique properties and 3,400 US team members.",
    responsibilities: [
      "Design executive compensation frameworks and property-level incentive programs.",
      "Modernize HRIS workflows, manager coaching, and seasonal hiring pipelines.",
      "Advise ownership and the CEO on culture, succession, and multi-state labor compliance.",
    ],
    requirements: [
      "14+ years in HR leadership, with multi-site hospitality or consumer services scale.",
      "Proven track record reducing frontline turnover while lifting leadership engagement.",
      "Strong executive presence with grounded, hands-on operational judgment.",
    ],
  },
  {
    id: "pf-111",
    title: "Fractional Corporate Controller",
    company: "Bramble Robotics Inc.",
    industry: "Architecture & Engineering",
    location: "San Francisco, CA",
    region: "US",
    type: "Advisory",
    workMode: "Hybrid",
    salaryMin: 150,
    salaryMax: 185,
    salaryUnit: "hour",
    salaryLabel: "$150 – $185 / hr",
    postedDate: "2026-11-28",
    imageKey: "engineeringLab",
    summary:
      "Guide audit preparation, revenue recognition policy, and ERP implementation for a Series C industrial robotics company expanding US manufacturing.",
    responsibilities: [
      "Standardize month-end close timelines from 16 business days down to 7.",
      "Partner with Big Four auditors on hardware-plus-software ASC 606 compliance.",
      "Mentor two accounting managers preparing to assume full-time controller duties.",
    ],
    requirements: [
      "Active CPA with Big Four roots and prior controller leadership at hardware companies.",
      "Hands-on NetSuite implementation and inventory costing expertise.",
      "Commitment of 20–25 hours per week for a six-month advisory mandate.",
    ],
  },
  {
    id: "pf-112",
    title: "Head of Institutional Sales, EMEA",
    company: "Clearwater Asset Management",
    industry: "Financial Services",
    location: "London, UK",
    region: "International",
    type: "Executive Search",
    workMode: "Hybrid",
    salaryMin: 295000,
    salaryMax: 360000,
    salaryUnit: "year",
    salaryLabel: "$295,000 – $360,000 (USD eq.)",
    postedDate: "2026-11-26",
    imageKey: "boardroom",
    summary:
      "Expand sovereign, pension, and insurance investor partnerships across the United Kingdom and Northern Europe for a US-headquartered credit manager.",
    responsibilities: [
      "Build institutional distribution plans across public pensions and private wealth platforms.",
      "Partner with US portfolio managers during quarterly roadshows and diligence sessions.",
      "Lead a five-person relationship management desk out of our Mayfair office.",
    ],
    requirements: [
      "12+ years in institutional asset management distribution across UK and European allocators.",
      "Deep familiarity with private credit, direct lending, or multi-asset fixed income.",
      "Established C-level allocator relationships and clean regulatory standing.",
    ],
  },
  {
    id: "pf-113",
    title: "VP of Regulatory Affairs, Europe",
    company: "Solstice Medical Devices",
    industry: "Healthcare & Life Sciences",
    location: "Zurich, Switzerland",
    region: "International",
    type: "Permanent",
    workMode: "Hybrid",
    salaryMin: 250000,
    salaryMax: 305000,
    salaryUnit: "year",
    salaryLabel: "$250,000 – $305,000 (USD eq.)",
    postedDate: "2026-11-24",
    imageKey: "healthcarePro",
    summary:
      "Oversee EU MDR submissions, notified body relationships, and Swissmedic compliance for a US cardiovascular device manufacturer.",
    responsibilities: [
      "Direct cross-border regulatory strategy covering product launches in 18 European markets.",
      "Lead quality and clinical evaluation alignment with US headquarters teams.",
      "Manage a team of eleven regulatory specialists across Zurich and Munich.",
    ],
    requirements: [
      "12+ years leading Class III medical device regulatory submissions under EU MDR.",
      "Fluency in English; working proficiency in German strongly advantageous.",
      "Proven leadership interacting directly with European notified bodies.",
    ],
  },
  {
    id: "pf-114",
    title: "Director of Engineering, Payments",
    company: "Meridian Commerce Ltd.",
    industry: "Technology",
    location: "Toronto, Canada",
    region: "International",
    type: "Permanent",
    workMode: "Hybrid",
    salaryMin: 210000,
    salaryMax: 250000,
    salaryUnit: "year",
    salaryLabel: "$210,000 – $250,000 (USD eq.)",
    postedDate: "2026-11-22",
    imageKey: "deskAnalysis",
    summary:
      "Direct North American settlement architecture, fraud controls, and banking partner integrations from Toronto's downtown engineering hub.",
    responsibilities: [
      "Lead four product engineering squads building high-volume payment rails.",
      "Partner with finance and risk teams on ledger integrity and PCI-DSS governance.",
      "Drive technical hiring across senior backend and distributed systems roles.",
    ],
    requirements: [
      "10+ years of software engineering with 4+ years leading fintech or payments groups.",
      "Expertise designing idempotent financial ledgers and real-time webhook systems.",
      "Authorization to work in Canada; quarterly travel to New York headquarters.",
    ],
  },
  {
    id: "pf-115",
    title: "Regional Finance Director, APAC",
    company: "Pacific Rim Precision Corp.",
    industry: "Private Equity",
    location: "Singapore",
    region: "International",
    type: "Contract",
    workMode: "On-site",
    salaryMin: 175,
    salaryMax: 210,
    salaryUnit: "hour",
    salaryLabel: "$175 – $210 / hr (USD eq.)",
    postedDate: "2026-11-20",
    imageKey: "conferenceRoom",
    summary:
      "Lead post-merger financial consolidation, FX hedging, and statutory reporting across six regional subsidiaries for a US-backed industrial group.",
    responsibilities: [
      "Align subsidiary accounting policies with US GAAP reporting requirements.",
      "Implement unified cash-pooling visibility and treasury controls across Asia.",
      "Support the Group CFO through annual audit completion and refinancing milestones.",
    ],
    requirements: [
      "CPA, ACCA, or Chartered Accountant with 14+ years in multinational manufacturing.",
      "Prior experience supporting US private equity-owned regional subsidiaries.",
      "Nine-month engagement with potential extension into a permanent leadership seat.",
    ],
  },
];

export const jobs: readonly Job[] = [
  ...attachSlugs(jobsRaw, initialSlugSet),
  ...extraJobs,
];

export function findLocalJobBySlugOrId(slugOrId: string): Job | undefined {
  const target = slugOrId.trim().toLowerCase();
  if (!target) return undefined;
  return jobs.find(
    (j) =>
      (j.slug && j.slug.toLowerCase() === target) ||
      j.id.toLowerCase() === target ||
      getJobSlug(j).toLowerCase() === target,
  );
}

export const usIndustries: readonly string[] = Array.from(
  new Set(jobs.filter((job) => job.region === "US").map((job) => job.industry)),
).sort();

export const allJobIndustries: readonly string[] = Array.from(
  new Set(jobs.map((job) => job.industry)),
).sort();

export const usLocations: readonly string[] = Array.from(
  new Set(jobs.filter((job) => job.region === "US").map((job) => job.location)),
).sort();

export const internationalLocations: readonly string[] = Array.from(
  new Set(jobs.filter((job) => job.region === "International").map((job) => job.location)),
).sort();

export const jobTypes: readonly string[] = ["Executive Search", "Permanent", "Contract", "Advisory"];
