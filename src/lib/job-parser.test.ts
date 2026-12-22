import assert from "node:assert/strict";
import test from "node:test";
import { parseJobDescription } from "./job-parser";

/**
 * Reconstructed ZenBusiness fixture matching every requirement stated in the specification
 * (since the prompt included a placeholder for pasting the literal external job text).
 */
const ZENBUSINESS_FIXTURE = `Director of Engineering, Platform & Integrations — ZenBusiness

Location: Remote (United States) (suitable to explore from Lehi, Utah)
Employment Type: Full-time
Salary Range: $235,200–$279,000 base + eligible incentive compensation

Company Overview
ZenBusiness is an AI-powered platform helping entrepreneurs start, run, and grow their micro-businesses with confidence. Backed by leading investors, we combine automation with human expertise to simplify formation, compliance, and financial operations.

Our engineering teams operate remotely across the United States with a culture centered on ownership, velocity, and customer empathy. We ship reliable systems that serve hundreds of thousands of business owners every month.

Role Overview
We are seeking a Director of Engineering, Platform & Integrations to lead our core platform APIs, third-party partner integrations, and event-driven infrastructure. For Amanda, this role is especially appealing given her background leading multi-tenant SaaS integrations. You will partner closely with Product, Security, and Enterprise Partnerships to scale our developer ecosystem and accelerate partner launches.

Responsibilities
• Own the technical roadmap and delivery for Platform APIs, webhooks, and partner integration services.
• Lead, coach, and grow a distributed organization of engineering managers and senior engineers.
• Establish clear SLOs, observability standards, and operational excellence practices across production systems.
• Partner with Product and Commercial teams to prioritize high-impact ecosystem integrations.
• Drive architecture reviews ensuring scalability, resilience, and secure data isolation.
• Standardize API versioning, developer documentation, and partner onboarding workflows.
• Improve deployment velocity through automated testing, CI/CD enhancements, and progressive delivery.
• Manage vendor relationships and evaluate build-versus-buy decisions for integration middleware.
• Collaborate with Security and Compliance on SOC 2, data privacy, and audit readiness.
• Track engineering health metrics, delivery predictability, and incident post-mortem follow-through.
• Represent Platform Engineering in executive planning and quarterly roadmap reviews.
• Foster an inclusive, accountable engineering culture focused on pragmatic problem solving.

Required Experience & Qualifications
• 10+ years of software engineering experience with at least 4 years managing engineering teams and managers.
• Track record designing and operating high-throughput REST, GraphQL, or event-driven platform APIs.
• Deep experience integrating with enterprise SaaS, fintech, payments, or CRM ecosystems.
• Strong command of cloud infrastructure on AWS or GCP, container orchestration, and observability tooling.
• Proven ability to align technical architecture with measurable business and partner outcomes.
• Excellent communication skills with technical and non-technical executive stakeholders.
• Experience mentoring staff engineers and raising hiring bars across distributed remote teams.
• Familiarity with security compliance frameworks such as SOC 2 or ISO 27001.
• Bachelor's degree in Computer Science, Software Engineering, or a related technical field.
• AWS Solutions Architect or comparable cloud certification preferred.

Preferred Qualifications
• Experience in B2B2C platforms serving SMBs or micro-businesses.
• Background leading distributed teams spanning US time zones.
`;

test("parses reconstructed ZenBusiness role accurately and strips candidate-specific sentence", () => {
  const parsed = parseJobDescription(ZENBUSINESS_FIXTURE);

  assert.equal(parsed.title, "Director of Engineering, Platform & Integrations");
  assert.equal(parsed.companyName, "ZenBusiness");
  assert.equal(parsed.location, "Remote (United States)");
  assert.equal(parsed.locationNote, "suitable to explore from Lehi, Utah");
  assert.equal(parsed.region, "US");
  assert.equal(parsed.workMode, "Remote");
  assert.equal(parsed.employmentType, "Full-time");
  assert.equal(parsed.salaryMin, 235200);
  assert.equal(parsed.salaryMax, 279000);
  assert.equal(parsed.salaryCurrency, "USD");
  assert.equal(parsed.salaryUnit, "year");
  assert.equal(parsed.salaryDisplay, "$235,200 – $279,000");
  assert.match(parsed.salaryNote, /base \+ eligible incentive compensation/i);

  // Two-paragraph company overview preserved
  const companyParas = parsed.companyOverview.split("\n\n").filter(Boolean);
  assert.equal(companyParas.length, 2);

  // Candidate-specific "For Amanda, ..." sentence removed & flagged
  assert.ok(!parsed.roleOverview.includes("Amanda"), "roleOverview must not leak candidate name");
  assert.ok(parsed.internalNotes.includes("Amanda"), "internalNotes must hold removed sentence");
  assert.ok(
    parsed.warnings.some((w) => w.message.includes("specific candidate")),
    "should warn about removed candidate-specific sentence",
  );

  // Exact list counts
  assert.equal(parsed.responsibilities.length, 12);
  assert.equal(parsed.requiredCombined.length, 10);
  assert.ok(parsed.requiredQualifications.length >= 2, "degree/certification moved to qualifications");
  assert.ok(parsed.requiredExperience.length >= 7, "experience items kept in experience");
  assert.equal(parsed.preferredQualifications.length, 2);
  assert.equal(parsed.slug, "director-of-engineering-platform-and-integrations-zenbusiness");
  assert.ok(parsed.detectedCount >= 10);
});

test("parses KeyBank-style role with currency code and bonus note", () => {
  const input = `Managing Director, Specialty Finance – KeyBank
Location: Cleveland, OH (Hybrid)
Compensation: USD 295,000 to 445,000 base + eligible incentive compensation
Type: Permanent Full-Time

About KeyBank
KeyBank is one of the largest bank-based financial services companies in the United States.

About the Role
Lead national origination across specialty finance verticals.

What You'll Do:
- Originate complex credit facilities
  across middle-market sponsors
- Build C-suite client relationships

What You Bring:
* 12+ years in specialty finance
* Bachelor's degree in Finance or Accounting
`;

  const parsed = parseJobDescription(input);
  assert.equal(parsed.title, "Managing Director, Specialty Finance");
  assert.equal(parsed.companyName, "KeyBank");
  assert.equal(parsed.workMode, "Hybrid");
  assert.equal(parsed.salaryMin, 295000);
  assert.equal(parsed.salaryMax, 445000);
  assert.equal(parsed.salaryCurrency, "USD");
  assert.equal(parsed.employmentType, "Full-time");
  assert.equal(parsed.industry, "Financial Services");
  assert.equal(parsed.responsibilities.length, 2);
  assert.match(parsed.responsibilities[0], /across middle-market sponsors/);
  assert.equal(parsed.requiredQualifications.length, 1);
  assert.equal(parsed.requiredExperience.length, 1);
});

test("parses Solid IO Europe biotech role with employment note and travel", () => {
  const input = `C-Level Operator in Life Science — Solid IO
Location: Remote (Europe), headquarters in Helsinki, Finland
Work Arrangement: Remote, with regular travel required
Employment Type: Full-time, co-founder level
Salary: $420,000 to $560,000
Industry: Life Sciences and Biotech

Company Overview
Solid IO is a Helsinki-based University of Helsinki spinout founded in 2025.

Role Overview
Senior commercial and strategic leadership role turning science into business.

Key Responsibilities
· Turn the company's science into business
· Build partnerships with pharma, biotech and diagnostics companies

Qualifications
· Experienced entrepreneurial commercial builder
· Knowledge of the international life science sector

Competencies Expected
· Ambitious and curious
· Comfortable with uncertainty
`;

  const parsed = parseJobDescription(input);
  assert.equal(parsed.title, "C-Level Operator in Life Science");
  assert.equal(parsed.companyName, "Solid IO");
  assert.equal(parsed.region, "International");
  assert.equal(parsed.workMode, "Remote, with regular travel required");
  assert.equal(parsed.employmentType, "Full-time");
  assert.equal(parsed.employmentNote, "co-founder level");
  assert.equal(parsed.industry, "Life Sciences and Biotech");
  assert.equal(parsed.fieldStatus.industry, "found");
  assert.equal(parsed.salaryMin, 420000);
  assert.equal(parsed.salaryMax, 560000);
  assert.equal(parsed.competenciesExpected.length, 2);
});

test("handles hyphenated titles, k-salaries, euro/pound, missing company, and unknown headings", () => {
  const hyphenInput = `Co-Founder & VP - Product Engineering - Nova-Tech Labs
Location: London, UK
Salary: £140k-£180k
Role Overview
Lead core product engineering.

Responsibilities
1. Architect distributed services
2) Mentor senior engineers

Requirements
1. 8+ years experience

Tech Stack:
TypeScript, Rust, and PostgreSQL
`;

  const parsed = parseJobDescription(hyphenInput);
  assert.equal(parsed.title, "Co-Founder & VP - Product Engineering");
  assert.equal(parsed.companyName, "Nova-Tech Labs");
  assert.equal(parsed.region, "International");
  assert.equal(parsed.salaryMin, 140000);
  assert.equal(parsed.salaryMax, 180000);
  assert.equal(parsed.salaryCurrency, "GBP");
  assert.equal(parsed.responsibilities.length, 2);
  assert.equal(parsed.additionalSections.length, 1);
  assert.equal(parsed.additionalSections[0].heading, "Tech Stack");

  // Missing company warning
  const missingCo = parseJobDescription("Senior Product Designer\nLocation: Austin, TX\nSalary: €80,000–€95,000");
  assert.equal(missingCo.title, "Senior Product Designer");
  assert.equal(missingCo.companyName, "");
  assert.equal(missingCo.fieldStatus.companyName, "missing");
  assert.equal(missingCo.salaryCurrency, "EUR");
  assert.ok(missingCo.warnings.some((w) => w.code === "missing_company"));

  // Duplicate detection & inverted salary check
  const dup = parseJobDescription(
    "Chief Financial Officer — Northstar Industrial Holdings\nSalary: $500,000 – $400,000",
    [{ id: "pf-101", slug: "chief-financial-officer-northstar-industrial-holdings", title: "Chief Financial Officer", company: "Northstar Industrial Holdings" }],
  );
  assert.equal(dup.duplicateOfId, "pf-101");
  assert.equal(dup.salaryMin, 400000);
  assert.equal(dup.salaryMax, 500000);
  assert.ok(dup.warnings.some((w) => w.code === "salary_inverted"));
  assert.equal(dup.slug, "chief-financial-officer-northstar-industrial-holdings-2");
});
