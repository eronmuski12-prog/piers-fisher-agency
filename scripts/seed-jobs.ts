/**
 * Seed script for Piers Fisher Agency Firestore `jobs` collection.
 *
 * Usage:
 *   1. Ensure .env contains VITE_FIREBASE_* keys.
 *   2. Provide your admin credentials in the environment:
 *        SEED_ADMIN_EMAIL=admin@yourdomain.com SEED_ADMIN_PASSWORD=yourpassword npx tsx scripts/seed-jobs.ts
 *
 * Every seeded role is flagged with `sample: true` so you can easily edit or
 * remove it later from the Partner Console.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, updateDoc, type Firestore } from "firebase/firestore";
import { extraJobs, generateJobSlug } from "../src/data/jobs";

function loadEnvFile(): void {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) {
    return;
  }
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function loadAppletConfig(): Record<string, string> {
  const cfgPath = resolve(process.cwd(), "firebase-applet-config.json");
  if (!existsSync(cfgPath)) {
    return {};
  }
  try {
    return JSON.parse(readFileSync(cfgPath, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

loadEnvFile();
const appletConfig = loadAppletConfig();

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey || "",
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain || "",
  projectId: process.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId || "",
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket || "",
  messagingSenderId:
    process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId || "",
  appId: process.env.VITE_FIREBASE_APP_ID || appletConfig.appId || "",
};
const firestoreDatabaseId =
  process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || appletConfig.firestoreDatabaseId || "";

for (const [key, value] of Object.entries(firebaseConfig)) {
  if (!value) {
    console.error(`Missing required Firebase configuration value: ${key}`);
    process.exit(1);
  }
}

const adminEmail = process.env.SEED_ADMIN_EMAIL;
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (!adminEmail || !adminPassword) {
  console.error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD before running this script.");
  process.exit(1);
}

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
const today = new Date().toISOString().slice(0, 10);

const sampleJobs = [
  {
    id: "sample-keybank-md-specialty-finance",
    title: "Managing Director, Specialty Finance",
    company: "KeyBank",
    companyName: "KeyBank",
    companyOverview:
      "KeyCorp's roots trace back nearly 200 years to Albany, New York. Headquartered in Cleveland, Ohio, KeyBank is one of the nation's largest bank-based financial services companies, providing deposit, lending, cash management, and investment services to individuals, businesses, and institutional clients across the United States.",
    companyLogoUrl: "",
    industry: "Financial Services",
    location: "Remote, United States",
    region: "US",
    type: "Executive Search",
    employmentType: "Full-time",
    workMode: "Remote",
    salaryMin: 295000,
    salaryMax: 445000,
    salaryUnit: "year",
    salaryNote: "base + eligible incentive compensation",
    salaryLabel: "$295,000 – $445,000",
    postedDate: today,
    applicationDeadline: "2027-02-28",
    urgency: "Urgent",
    status: "open",
    featured: true,
    imageKey: "boardroom",
    jobImageUrl: "",
    summary:
      "Lead national origination, structuring, and portfolio stewardship across specialty finance verticals while partnering closely with credit, syndications, and senior corporate banking leadership.",
    roleOverview:
      "Lead national origination, structuring, and portfolio stewardship across specialty finance verticals while partnering closely with credit, syndications, and senior corporate banking leadership. This executive seat owns strategic revenue growth, complex bilateral and syndicated transaction execution, and mentorship of a high-performing commercial banking team.",
    responsibilities: [
      "Originate, structure, and execute complex specialty finance credit facilities ranging from $25M to $250M+.",
      "Build and deepen C-suite and private equity sponsor relationships across national target sectors.",
      "Collaborate with Credit Risk, Syndications, and Treasury Management to optimize risk-adjusted returns.",
      "Maintain strong portfolio credit quality, covenant discipline, and ongoing client advisory engagement.",
      "Mentor Vice Presidents and Directors on underwriting rigor, client coverage, and deal execution.",
    ],
    requiredExperience: [
      "12+ years in specialty finance, leveraged lending, asset-based lending, or corporate banking origination.",
      "Proven track record generating recurring middle-market and sponsor-backed transaction flow.",
      "Experience leading credit committee presentations and negotiating complex loan documentation.",
    ],
    requiredQualifications: [
      "Bachelor's degree in Finance, Accounting, Economics, or a related quantitative discipline.",
      "Deep mastery of financial statement analysis, cash flow modeling, and collateral structures.",
      "Ability to travel domestically as needed for client and sponsor engagements.",
    ],
    requirements: [
      "Bachelor's degree in Finance, Accounting, Economics, or a related quantitative discipline.",
      "12+ years in specialty finance, leveraged lending, or corporate banking origination.",
      "Deep mastery of financial statement analysis, cash flow modeling, and collateral structures.",
    ],
    preferredQualifications: [
      "MBA, CFA, or advanced credit training from a national commercial or investment bank.",
      "Established network of institutional investors, direct lenders, and private equity partners.",
    ],
    competenciesExpected: [
      "Executive-level commercial judgment and negotiation agility.",
      "Collaborative leadership across distributed underwriting and product teams.",
      "Clear written and verbal communication with boards, sponsors, and credit executives.",
    ],
    sample: true,
  },
  {
    id: "sample-senior-document-control-specialist",
    title: "Senior Document Control Specialist",
    company: "Meridian Biologics Group",
    companyName: "Meridian Biologics Group",
    companyOverview:
      "Commercial-stage biopharmaceutical organization operating FDA-regulated manufacturing and quality systems across the United States.",
    companyLogoUrl: "",
    industry: "Healthcare & Life Sciences",
    location: "Boston, MA",
    region: "US",
    type: "Permanent",
    employmentType: "Full-time",
    workMode: "Hybrid",
    salaryMin: 98000,
    salaryMax: 122000,
    salaryUnit: "year",
    salaryNote: "base + annual performance bonus",
    salaryLabel: "$98,000 – $122,000",
    postedDate: today,
    applicationDeadline: "2027-02-15",
    urgency: "Critical",
    status: "open",
    featured: true,
    imageKey: "office",
    jobImageUrl: "",
    summary:
      "Own electronic document lifecycle governance, GMP revision control, and audit-readiness across manufacturing and QA teams.",
    roleOverview:
      "Own electronic document lifecycle governance, GMP revision control, and audit-readiness across manufacturing and QA teams inside an expanding commercial biologics campus.",
    responsibilities: [
      "Administer electronic Document Management System (eDMS) workflows including authoring, review, approval, and archiving.",
      "Coordinate SOP, batch record, and controlled form revisions to meet 21 CFR Part 11 and ISO standards.",
      "Support FDA, EMA, and customer quality audits by retrieving validated documentation rapidly.",
      "Train cross-functional authors and approvers on document formatting, numbering, and change control protocols.",
    ],
    requiredExperience: [
      "5+ years in regulated document control within pharma, biotech, or medical devices.",
      "Hands-on experience with Veeva Vault, MasterControl, or comparable enterprise eDMS platforms.",
    ],
    requiredQualifications: [
      "Bachelor's degree or equivalent regulated quality documentation experience.",
      "Working knowledge of cGMP, ISO 9001, and 21 CFR Part 11 compliance.",
    ],
    requirements: [
      "5+ years in regulated document control within pharma, biotech, or medical devices.",
      "Hands-on experience with Veeva Vault or MasterControl.",
    ],
    preferredQualifications: [
      "ASQ certification or direct participation in regulatory inspections.",
    ],
    competenciesExpected: [
      "Exceptional attention to detail and revision accuracy.",
      "Ability to balance rapid operational turnarounds with strict compliance.",
    ],
    sample: true,
  },
  {
    id: "sample-quality-systems-manager",
    title: "Quality Systems Manager",
    company: "Northbridge Precision Systems",
    companyName: "Northbridge Precision Systems",
    companyOverview:
      "Precision aerospace and defense component manufacturer serving Tier-1 primes from four US production facilities.",
    companyLogoUrl: "",
    industry: "Architecture & Engineering",
    location: "Chicago, IL",
    region: "US",
    type: "Permanent",
    employmentType: "Full-time",
    workMode: "On-site",
    salaryMin: 132000,
    salaryMax: 158000,
    salaryUnit: "year",
    salaryNote: "base + bonus + relocation assistance",
    salaryLabel: "$132,000 – $158,000",
    postedDate: today,
    applicationDeadline: "2027-03-01",
    urgency: "Standard",
    status: "open",
    featured: false,
    imageKey: "conference",
    jobImageUrl: "",
    summary:
      "Lead CAPA governance, internal audit programs, and AS9100/ISO 9001 compliance across multi-site engineering operations.",
    roleOverview:
      "Lead CAPA governance, internal audit programs, and AS9100/ISO 9001 compliance across multi-site engineering operations while partnering with plant leadership on continuous improvement.",
    responsibilities: [
      "Direct enterprise QMS governance covering change control, CAPA, NCRs, and management review.",
      "Schedule and execute internal and supplier quality audits against AS9100D requirements.",
      "Publish monthly KPI dashboards tracking defect trends, audit closures, and training compliance.",
    ],
    requiredExperience: [
      "7+ years leading quality systems in aerospace, defense, or high-precision manufacturing.",
      "Proven leadership managing document control and quality compliance specialists.",
    ],
    requiredQualifications: [
      "Bachelor's degree in Engineering, Quality Management, or Operations.",
      "Thorough command of ISO 9001 / AS9100D frameworks.",
    ],
    requirements: [
      "7+ years leading quality systems in precision manufacturing.",
      "Bachelor's degree in Engineering or related field.",
    ],
    preferredQualifications: [
      "ASQ Certified Manager of Quality (CMQ/OE) or Lead Auditor credential.",
    ],
    competenciesExpected: [
      "Root-cause problem solving and structured audit leadership.",
      "Executive reporting clarity and cross-site stakeholder influence.",
    ],
    sample: true,
  },
  {
    id: "sample-vp-engineering-ai",
    title: "VP of Engineering, Platform & Data",
    company: "Alder Cloud Systems",
    companyName: "Alder Cloud Systems",
    companyOverview:
      "Series C B2B infrastructure software company powering enterprise observability across Fortune 500 engineering organizations.",
    companyLogoUrl: "",
    industry: "Technology",
    location: "San Francisco, CA",
    region: "US",
    type: "Executive Search",
    employmentType: "Full-time",
    workMode: "Hybrid",
    salaryMin: 265000,
    salaryMax: 325000,
    salaryUnit: "year",
    salaryNote: "base + equity + annual bonus",
    salaryLabel: "$265,000 – $325,000",
    postedDate: today,
    applicationDeadline: "2027-02-20",
    urgency: "Urgent",
    status: "open",
    featured: true,
    imageKey: "coworking",
    jobImageUrl: "",
    summary:
      "Scale a 75-person distributed platform and data engineering organization supporting multi-region enterprise workloads.",
    roleOverview:
      "Scale a 75-person distributed platform and data engineering organization supporting multi-region enterprise workloads with industry-leading uptime and developer velocity.",
    responsibilities: [
      "Partner with the CTO and CPO on multi-year architecture, reliability, and cost-efficiency roadmaps.",
      "Mentor engineering directors and principal engineers across distributed US hubs.",
      "Establish crisp engineering metrics covering deployment frequency, MTTR, and security compliance.",
    ],
    requiredExperience: [
      "10+ years in software engineering leadership managing 40+ engineers.",
      "Experience operating high-throughput SaaS data platforms at scale.",
    ],
    requiredQualifications: [
      "Strong background in cloud infrastructure (GCP/AWS), distributed systems, and security governance.",
    ],
    requirements: [
      "10+ years in engineering leadership managing 40+ engineers.",
      "High-throughput cloud platform experience.",
    ],
    preferredQualifications: [
      "Prior experience guiding a company through SOC 2 Type II or FedRAMP readiness.",
    ],
    competenciesExpected: [
      "Strategic technical vision paired with pragmatic execution.",
      "Strong hiring bar and retention-focused leadership.",
    ],
    sample: true,
  },
  {
    id: "sample-change-control-specialist",
    title: "Change Control & Configuration Specialist",
    company: "HarborGrid Energy Solutions",
    companyName: "HarborGrid Energy Solutions",
    companyOverview:
      "Clean energy grid modernization firm delivering utility-scale storage and transmission upgrades across North America.",
    companyLogoUrl: "",
    industry: "Architecture & Engineering",
    location: "Remote, United States",
    region: "US",
    type: "Contract",
    employmentType: "Contract (12 months)",
    workMode: "Remote",
    salaryMin: 62,
    salaryMax: 78,
    salaryUnit: "hour",
    salaryNote: "W-2 or corp-to-corp eligible",
    salaryLabel: "$62 – $78 / hr",
    postedDate: today,
    applicationDeadline: "2027-01-31",
    urgency: "Standard",
    status: "open",
    featured: false,
    imageKey: "training",
    jobImageUrl: "",
    summary:
      "Manage engineering change notices (ECNs), configuration baselines, and controlled drawing revisions across capital energy projects.",
    roleOverview:
      "Manage engineering change notices (ECNs), configuration baselines, and controlled drawing revisions across capital energy projects for a national utility modernization portfolio.",
    responsibilities: [
      "Process engineering change requests and verify impact assessments prior to CCB approval.",
      "Maintain configuration baselines and controlled bill-of-materials revisions in PLM tools.",
      "Audit vendor submittals for metadata completeness and document numbering standards.",
    ],
    requiredExperience: [
      "4+ years in configuration management, ECN coordination, or engineering document control.",
    ],
    requiredQualifications: [
      "Experience with Aconex, SharePoint, PLM, or enterprise engineering document systems.",
    ],
    requirements: [
      "4+ years in configuration management or engineering document control.",
    ],
    preferredQualifications: [
      "CMII certification or prior utility/renewable infrastructure project experience.",
    ],
    competenciesExpected: [
      "Structured change governance and proactive cross-team communication.",
    ],
    sample: true,
  },
  {
    id: "sample-cco-private-credit",
    title: "Chief Compliance Officer, Private Credit",
    company: "Brampton Capital Partners",
    companyName: "Brampton Capital Partners",
    companyOverview:
      "Institutional private credit manager overseeing $9B in direct lending and structured credit commitments from New York.",
    companyLogoUrl: "",
    industry: "Legal & Compliance",
    location: "New York, NY",
    region: "US",
    type: "Executive Search",
    employmentType: "Full-time",
    workMode: "Hybrid",
    salaryMin: 245000,
    salaryMax: 310000,
    salaryUnit: "year",
    salaryNote: "base + carried interest eligibility",
    salaryLabel: "$245,000 – $310,000",
    postedDate: today,
    applicationDeadline: "2027-02-25",
    urgency: "Critical",
    status: "open",
    featured: false,
    imageKey: "skyline",
    jobImageUrl: "",
    summary:
      "Lead SEC compliance oversight, regulatory filings, and LP governance across direct lending and co-investment vehicles.",
    roleOverview:
      "Lead SEC compliance oversight, regulatory filings, and LP governance across direct lending and co-investment vehicles reporting directly to the Managing Partners.",
    responsibilities: [
      "Maintain the Investment Advisers Act compliance program, Form ADV filings, and annual testing.",
      "Oversee AML/KYC onboarding, marketing rule review, and conflict-of-interest governance.",
      "Serve as primary point of contact for external counsel, regulators, and institutional LP due diligence.",
    ],
    requiredExperience: [
      "10+ years in asset management or private credit compliance leadership.",
      "Direct experience navigating SEC exams and Advisers Act rule updates.",
    ],
    requiredQualifications: [
      "JD or equivalent senior regulatory compliance track record.",
    ],
    requirements: [
      "10+ years in private credit or alternative asset management compliance.",
      "Deep SEC Investment Advisers Act expertise.",
    ],
    preferredQualifications: [
      "Prior experience serving as named CCO for an SEC-registered adviser.",
    ],
    competenciesExpected: [
      "Sound regulatory judgment and high integrity.",
      "Executive poise in board and institutional LP settings.",
    ],
    sample: true,
  },
];

/**
 * Idempotently seeds the two non-sample European life-science/biotech roles
 * (`solid-io-c-level-operator` and `forbion-vp-svp-rd`) using fixed document IDs.
 * Safe to run more than once without creating duplicates or overwriting admin edits.
 */
export async function seedExtraJobs(targetDb: Firestore = db): Promise<void> {
  const jobsRef = collection(targetDb, "jobs");
  let createdCount = 0;
  let skippedCount = 0;

  for (const job of extraJobs) {
    const docRef = doc(jobsRef, job.id);
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      console.log(`Skipped existing job: ${job.id} (${job.title})`);
      skippedCount += 1;
      continue;
    }

    const { id: _ignored, createdAt: _c, updatedAt: _u, ...payload } = job;
    await setDoc(docRef, {
      ...payload,
      slug: job.slug || generateJobSlug(job.title, job.companyName ?? job.company),
      companyName: job.companyName ?? job.company,
      companyLogoUrl: "",
      jobImageUrl: job.jobImageUrl ?? "",
      salaryCurrency: "USD",
      salaryDisplay: job.salaryDisplay ?? job.salaryLabel,
      postedDate: today,
      applicationDeadline: "",
      urgency: "Standard",
      status: "open",
      archived: false,
      featured: false,
      sample: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    console.log(`Seeded extra job: ${job.id} — ${job.title} (${job.companyName ?? job.company})`);
    createdCount += 1;
  }

  console.log(`seedExtraJobs complete: ${createdCount} created, ${skippedCount} skipped.`);
}

export async function backfillJobSlugs(targetDb: Firestore = db): Promise<void> {
  const snap = await getDocs(collection(targetDb, "jobs"));
  const taken = new Set<string>();
  for (const d of snap.docs) {
    const existingSlug = String(d.data().slug ?? "").trim();
    if (existingSlug) taken.add(existingSlug.toLowerCase());
  }
  let updated = 0;
  for (const d of snap.docs) {
    const data = d.data() as Record<string, unknown>;
    const existingSlug = String(data.slug ?? "").trim();
    if (existingSlug) continue;
    const title = String(data.title ?? "Open Role");
    const company = String(data.companyName ?? data.company ?? "Company");
    const slug = generateJobSlug(title, company, taken);
    taken.add(slug);
    await updateDoc(doc(targetDb, "jobs", d.id), {
      slug,
      updatedAt: serverTimestamp(),
    });
    console.log(`Backfilled slug for ${d.id}: ${slug}`);
    updated += 1;
  }
  console.log(`backfillJobSlugs complete: ${updated} updated.`);
}

async function run(): Promise<void> {
  console.log("Signing in as admin...");
  await signInWithEmailAndPassword(auth, adminEmail!, adminPassword!);
  console.log(`Authenticated UID: ${auth.currentUser?.uid}`);

  const onlyExtra = process.argv.includes("--only=extra");
  if (!onlyExtra) {
    for (const job of sampleJobs) {
      const { id, ...payload } = job;
      const docRef = doc(collection(db, "jobs"), id);
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        console.log(`Skipped existing sample job: ${id}`);
        continue;
      }
      await setDoc(docRef, {
        ...payload,
        slug: generateJobSlug(job.title, job.companyName ?? job.company),
        salaryDisplay: job.salaryLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      console.log(`Seeded sample job: ${job.title} (${job.companyName})`);
    }
    console.log(`\nSample jobs step complete.`);
  }

  await seedExtraJobs(db);
  await backfillJobSlugs(db);
  process.exit(0);
}

run().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
