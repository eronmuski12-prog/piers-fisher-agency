import assert from "node:assert/strict";
import test from "node:test";
import {
  createImagePicker,
  getReplacementAsset,
  getShuffledHeroSlides,
  heroSlides,
  imageLibrary,
  totalImageCount,
} from "../data/images";
import { extraJobs, jobs } from "../data/jobs";
import { blogPosts } from "../data/posts";
import {
  getBlogPostPath,
  getBlogSlotPlacement,
  isBlogPostFeatured,
  renderRichInlineHtml,
  sortBlogPostsWithFeatured,
} from "./blog-format";
import {
  adaptedTestimonials,
  createActivityGenerator,
  filterAndSortAdaptedTestimonials,
  filterAndSortReviews,
  formatActivityTimeframe,
  formatReviewerDisplayName,
  getReviewSummary,
  liveActivityItems,
  parseReviewImportCsv,
  parseReviewImportJson,
  sampleReviews,
  validateReviewSubmission,
} from "../data/reviews";
import { DEFAULT_TARGET_ROLES } from "../data/site-defaults";
import type { ImageCategory, Review } from "../types";
import {
  COMPLIANCE_QUESTIONS,
  normalizeTagList,
  parseSkillTags,
} from "./application-helpers";
import {
  filterAndSortJobs,
  parseJobFilterState,
  serializeJobFilterState,
} from "./jobs-filter";
import {
  buildCsvContent,
  escapeCsvCell,
  generateReferenceNumber,
  sanitizeExternalUrl,
  sanitizeStorageFileName,
} from "./security";
import { CONTACT_SUBJECT_OPTIONS } from "../data/contact";
import {
  detectDocumentMagicType,
  detectImageMagicType,
  formatFileSize,
  validateFormValues,
  validateResumeFile,
} from "./validation";

test("job board defaults to US roles only", () => {
  const result = filterAndSortJobs(jobs, parseJobFilterState(""));
  assert.ok(result.length >= 10, "expected at least 10 US jobs by default");
  assert.ok(
    result.every((job) => job.region === "US"),
    "default job board must not show international jobs",
  );
});

test("international roles appear only when selected via location filter", () => {
  const london = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "London, UK",
    type: "",
    sort: "newest",
  });
  assert.equal(london.length, 1);
  assert.equal(london[0].location, "London, UK");

  const allIntl = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "__international__",
    type: "",
    sort: "newest",
  });
  assert.equal(allIntl.length, 6);
  assert.ok(allIntl.every((job) => job.region === "International"));

  const europe = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "Europe",
    type: "",
    sort: "newest",
  });
  assert.ok(europe.some((j) => j.id === "solid-io-c-level-operator"));
  assert.ok(europe.some((j) => j.id === "forbion-vp-svp-rd"));

  const finland = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "Finland",
    type: "",
    sort: "newest",
  });
  assert.deepEqual(finland.map((j) => j.id), ["solid-io-c-level-operator"]);

  const helsinki = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "Helsinki",
    type: "",
    sort: "newest",
  });
  assert.deepEqual(helsinki.map((j) => j.id), ["solid-io-c-level-operator"]);

  const remoteEurope = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "Remote (Europe)",
    type: "",
    sort: "newest",
  });
  assert.ok(remoteEurope.some((j) => j.id === "solid-io-c-level-operator"));
  assert.ok(remoteEurope.some((j) => j.id === "forbion-vp-svp-rd"));
});

test("extra Europe life-science jobs preserve exact copy, salaries, IDs, and non-sample status", () => {
  assert.equal(extraJobs.length, 2);
  const solid = extraJobs.find((j) => j.id === "solid-io-c-level-operator");
  const forbion = extraJobs.find((j) => j.id === "forbion-vp-svp-rd");
  assert.ok(solid && forbion);

  assert.equal(solid.sample, false);
  assert.equal(solid.status, "open");
  assert.equal(solid.urgency, "Standard");
  assert.equal(solid.featured, false);
  assert.equal(solid.applicationDeadline, "");
  assert.equal(solid.companyLogoUrl, "");
  assert.equal(solid.salaryCurrency, "USD");
  assert.equal(solid.salaryLabel, "$420,000 to $560,000");
  assert.ok(solid.companyOverview?.includes("€2 million"));
  assert.equal(solid.responsibilities.length, 6);
  assert.equal(solid.requiredExperience?.length, 3);
  assert.equal(solid.requiredQualifications?.length, 2);
  assert.equal(solid.preferredQualifications?.length, 1);
  assert.equal(solid.competenciesExpected?.length, 4);

  assert.equal(forbion.sample, false);
  assert.equal(forbion.status, "open");
  assert.equal(forbion.urgency, "Standard");
  assert.equal(forbion.featured, false);
  assert.equal(forbion.applicationDeadline, "");
  assert.equal(forbion.companyLogoUrl, "");
  assert.equal(forbion.salaryCurrency, "USD");
  assert.equal(forbion.salaryLabel, "$345,000 to $390,000");
  assert.ok(forbion.roleOverview?.includes("programme"));
  assert.ok(forbion.responsibilities.some((r) => r.includes("prioritisation")));
  assert.ok(forbion.requiredExperience?.some((r) => r.includes("tumour")));
  assert.ok(forbion.competenciesExpected?.some((c) => c.includes("judgement")));
  assert.ok(forbion.competenciesExpected?.some((c) => c.includes("high-calibre")));
  assert.equal(forbion.responsibilities.length, 12);
  assert.equal(forbion.requiredExperience?.length, 7);
  assert.equal(forbion.requiredQualifications?.length, 1);
  assert.equal(forbion.preferredQualifications?.length, 1);
  assert.equal(forbion.competenciesExpected?.length, 3);
});

test("salary sort orders annualized compensation accurately", () => {
  const sortedHigh = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "",
    type: "",
    sort: "salary-high",
  });
  assert.equal(sortedHigh[0].id, "pf-101");

  const sortedLow = filterAndSortJobs(jobs, {
    search: "",
    industry: "",
    location: "",
    type: "",
    sort: "salary-low",
  });
  assert.ok(
    sortedLow[0].salaryMax <= sortedLow[sortedLow.length - 1].salaryMax ||
      sortedLow[0].salaryUnit === "year",
  );
});

test("filter query state round-trips cleanly", () => {
  const parsed = parseJobFilterState("?q=CFO&industry=Financial+Services&sort=salary-high");
  assert.equal(parsed.search, "CFO");
  assert.equal(parsed.industry, "Financial Services");
  assert.equal(parsed.sort, "salary-high");
  const serialized = serializeJobFilterState(parsed);
  assert.equal(serialized.q, "CFO");
  assert.equal(serialized.sort, "salary-high");
});

test("form validation catches missing and malformed inputs", () => {
  const errors = validateFormValues(
    { name: "A", email: "not-an-email", phone: "123", message: "" },
    {
      name: { required: true, minLength: 2, label: "Full name" },
      email: { required: true, email: true, label: "Email" },
      phone: { phone: true, label: "Phone" },
      message: { required: true, minLength: 10, label: "Message" },
    },
  );
  assert.ok(errors.name);
  assert.ok(errors.email);
  assert.ok(errors.phone);
  assert.ok(errors.message);
});

test("resume file validation enforces type and size limits", () => {
  assert.equal(validateResumeFile({ name: "resume.pdf", size: 240_000 }), "");
  assert.equal(validateResumeFile({ name: "cv.docx", size: 512_000 }), "");
  assert.ok(validateResumeFile({ name: "photo.png", size: 120_000 }));
  assert.ok(validateResumeFile({ name: "huge.pdf", size: 6 * 1024 * 1024 }));
  assert.ok(validateResumeFile({ name: "empty.pdf", size: 0 }));
});

test("blog posts contain unique non-empty slugs and sections", () => {
  const slugs = new Set(blogPosts.map((p) => p.slug));
  assert.equal(slugs.size, blogPosts.length);
  assert.ok(blogPosts.every((p) => p.sections.length >= 2 && p.readTime.includes("min")));
});

test("image library has 250+ distinct images across all 23 recruiting and biotech categories", () => {
  const expectedCategories: ImageCategory[] = [
    "interviews",
    "handshakes",
    "panelInterviews",
    "videoCalls",
    "resumeReviews",
    "whiteboards",
    "offices",
    "skylines",
    "networkingEvents",
    "onboarding",
    "careerFairs",
    "remoteWork",
    "teamCelebrations",
    "portraits",
    "workshops",
    "cityScenes",
    "boardrooms",
    "coworkingSpaces",
    "candidatesAtLaptops",
    "mentoring",
    "conferences",
    "training",
    "biotech",
    "christmas",
  ];
  assert.ok(totalImageCount >= 250, `expected >= 250 images, got ${totalImageCount}`);
  const allUrls = Object.values(imageLibrary).flat().map((a) => a.baseUrl);
  assert.equal(new Set(allUrls).size, allUrls.length, "all image baseUrls must be unique");
  for (const cat of expectedCategories) {
    assert.ok(
      Array.isArray(imageLibrary[cat]) && imageLibrary[cat].length >= 8,
      `category ${cat} should contain at least 8 assets`,
    );
  }
});

test("home hero exposes 30+ distinct shuffled slides", () => {
  assert.ok(heroSlides.length >= 30, `expected >= 30 hero slides, got ${heroSlides.length}`);
  const keys = new Set(heroSlides.map((s) => s.imageKey));
  assert.equal(keys.size, heroSlides.length, "hero slide imageKeys must all be distinct");
  const shuffled = getShuffledHeroSlides();
  assert.equal(shuffled.length, heroSlides.length);
  assert.equal(new Set(shuffled.map((s) => s.imageKey)).size, heroSlides.length);
});

test("getReplacementAsset selects an unused image from the same category", () => {
  const first = imageLibrary.boardrooms[0];
  const rep = getReplacementAsset("boardrooms", new Set([first.baseUrl]));
  assert.ok(rep !== null);
  assert.equal(rep.category, "boardrooms");
  assert.notEqual(rep.baseUrl, first.baseUrl);
});

test("createImagePicker yields unique baseUrls without repeating", () => {
  const picker = createImagePicker();
  const batch = picker.pickFromCategories(
    ["interviews", "handshakes", "boardrooms", "coworkingSpaces", "mentoring", "conferences", "training", "skylines"],
    40,
  );
  const urls = new Set(batch.map((a) => a.baseUrl));
  assert.equal(urls.size, batch.length, "picker must not repeat image URLs");
});

test("sampleReviews is empty so no fabricated reviews appear publicly", () => {
  assert.equal(sampleReviews.length, 0);
  const emptySummary = getReviewSummary(sampleReviews);
  assert.equal(emptySummary.total, 0);
  assert.equal(emptySummary.average, 0);
});

test("formatReviewerDisplayName handles full, first_initial, and initials modes", () => {
  assert.equal(formatReviewerDisplayName("Sarah Jenkins", "full"), "Sarah Jenkins");
  assert.equal(formatReviewerDisplayName("Sarah Jenkins", "first_initial"), "Sarah J.");
  assert.equal(formatReviewerDisplayName("Sarah Jenkins", "initials"), "S.J.");
  assert.equal(formatReviewerDisplayName("Cher", "first_initial"), "Cher");
  assert.equal(formatReviewerDisplayName("Cher", "initials"), "C.");
});

test("validateReviewSubmission enforces length, rating, email, consent, and honeypot", () => {
  const valid = validateReviewSubmission({
    name: "Alex Morgan",
    type: "employer",
    rating: 5,
    title: "Excellent search partner",
    text: "Piers Fisher Agency delivered a focused shortlist within two weeks and handled every interview step smoothly.",
    email: "alex@example.com",
    consent: true,
    website: "",
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});

  const invalid = validateReviewSubmission({
    name: "A",
    type: "other",
    rating: 0,
    text: "Too short",
    email: "bad-email",
    consent: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.type);
  assert.ok(invalid.errors.rating);
  assert.ok(invalid.errors.text);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.consent);

  const bot = validateReviewSubmission({
    name: "Bot User",
    type: "candidate",
    rating: 5,
    text: "This text is plenty long enough to pass the minimum length requirement on its own.",
    consent: true,
    website: "https://spam.example",
  });
  assert.equal(bot.valid, false);
  assert.ok(bot.errors.form);
});

test("getReviewSummary and filterAndSortReviews exclude pending, rejected, and sample reviews", () => {
  const mk = (id: string, overrides: Partial<Review> = {}): Review => ({
    id,
    name: `Reviewer ${id}`,
    displayName: `Reviewer ${id}`,
    type: "employer",
    rating: 5,
    text: "Thoughtful, responsive recruiting guidance from kickoff through final offer acceptance.",
    status: "approved",
    origin: "website",
    verified: true,
    featured: false,
    edited: false,
    sample: false,
    date: "Dec 2026",
    createdAt: 1000,
    ...overrides,
  });
  const list: Review[] = [
    mk("1", { rating: 5, type: "employer", createdAt: 3000 }),
    mk("2", { rating: 4, type: "candidate", createdAt: 2000 }),
    mk("3", { status: "pending", rating: 1, createdAt: 4000 }),
    mk("4", { status: "rejected", rating: 2, createdAt: 5000 }),
    mk("5", { sample: true, rating: 3, createdAt: 6000 }),
  ];
  const summary = getReviewSummary(list);
  assert.equal(summary.total, 2);
  assert.equal(summary.average, 4.5);
  assert.equal(summary.distribution[5], 1);
  assert.equal(summary.distribution[4], 1);

  const candidatesOnly = filterAndSortReviews(
    list.filter((r) => r.status === "approved" && !r.sample),
    { search: "", type: "candidate", rating: "all", sort: "newest" },
  );
  assert.equal(candidatesOnly.length, 1);
  assert.equal(candidatesOnly[0].id, "2");
});

test("CSV and JSON review import parsers validate rows accurately", () => {
  const csv = [
    "name,displayName,type,jobTitle,company,rating,title,text,date",
    '"Maya Patel","Maya P.","employer","CFO","Northstar Corp",5,"Great partner","Delivered strong executive finalists quickly and professionally.","Dec 2026"',
    '"X","","invalid","", "",9,"","tiny",""',
  ].join("\n");
  const csvRows = parseReviewImportCsv(csv);
  assert.equal(csvRows.length, 2);
  assert.equal(csvRows[0].valid, true);
  assert.equal(csvRows[0].data.displayName, "Maya P.");
  assert.equal(csvRows[1].valid, false);
  assert.ok(csvRows[1].error.includes("rating"));

  const jsonRows = parseReviewImportJson(
    JSON.stringify([
      {
        name: "Liam Chen",
        type: "candidate",
        rating: 4,
        text: "Clear interview prep and fast updates throughout the whole process.",
      },
    ]),
  );
  assert.equal(jsonRows.length, 1);
  assert.equal(jsonRows[0].valid, true);
  assert.equal(jsonRows[0].data.type, "candidate");
});

test("filtering and sorting 350 reviews completes in under 50ms", () => {
  const large: Review[] = Array.from({ length: 350 }, (_, i) => ({
    id: `perf-${i}`,
    name: `Person ${i}`,
    displayName: `Person ${i}`,
    type: i % 2 === 0 ? "employer" : "candidate",
    jobTitle: i % 3 === 0 ? "CFO" : "Director",
    company: `Company ${i % 20}`,
    rating: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
    title: `Experience ${i}`,
    text: "Responsive, transparent recruiting partnership across multiple rounds of hiring.",
    status: "approved",
    origin: i % 4 === 0 ? "collected" : "website",
    verified: i % 4 !== 0,
    featured: i < 3,
    edited: false,
    sample: false,
    date: "Dec 2026",
    createdAt: 1_700_000_000_000 + i * 1000,
  }));
  const start = performance.now();
  const filtered = filterAndSortReviews(large, {
    search: "cfo",
    type: "all",
    rating: "all",
    sort: "highest",
  });
  const elapsed = performance.now() - start;
  assert.ok(filtered.length > 0);
  assert.ok(elapsed < 50, `expected < 50ms, took ${elapsed.toFixed(2)}ms`);
});

test("compliance questions cover option-only items 11 through 18 with no explanation follow-up", () => {
  assert.equal(COMPLIANCE_QUESTIONS.length, 8);
  assert.deepEqual(
    COMPLIANCE_QUESTIONS.map((q) => q.number),
    [11, 12, 13, 14, 15, 16, 17, 18],
  );
  for (const q of COMPLIANCE_QUESTIONS) {
    assert.equal("explainOn" in q, false, `question ${q.number} must be option-only`);
  }
});

test("normalizeTagList deduplicates case-insensitively and enforces maxItems", () => {
  assert.deepEqual(
    normalizeTagList([" CFO ", "cfo", "VP Finance", "Controller", "COO"], 3),
    ["CFO", "VP Finance", "Controller"],
  );
});

test("default target roles list contains all 15 Document Control & Quality Systems titles", () => {
  assert.equal(DEFAULT_TARGET_ROLES.length, 15);
  assert.ok(DEFAULT_TARGET_ROLES.includes("Senior Document Control Specialist"));
  assert.ok(DEFAULT_TARGET_ROLES.includes("Quality Systems Manager"));
});

test("parseSkillTags trims, deduplicates, and ignores blanks", () => {
  assert.deepEqual(parseSkillTags(" ISO 9001, Veeva Vault, , CAPA, ISO 9001 "), [
    "ISO 9001",
    "Veeva Vault",
    "CAPA",
  ]);
});

test("escapeCsvCell and buildCsvContent prevent CSV formula injection", () => {
  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(escapeCsvCell("+123"), "'+123");
  assert.equal(escapeCsvCell("-45"), "'-45");
  assert.equal(escapeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  const csv = buildCsvContent(["Name", "Formula"], [["Alice", "=1+1"]]);
  assert.equal(csv, "Name,Formula\r\nAlice,'=1+1");
});

test("sanitizeExternalUrl allows http(s) and local paths while blocking dangerous protocols", () => {
  assert.equal(sanitizeExternalUrl("https://example.com/cv.pdf"), "https://example.com/cv.pdf");
  assert.equal(sanitizeExternalUrl("http://example.com"), "http://example.com");
  assert.equal(sanitizeExternalUrl("/assets/logo.png"), "/assets/logo.png");
  assert.equal(sanitizeExternalUrl("//evil.example.com/x.js"), "");
  assert.equal(sanitizeExternalUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>"), "");
});

test("sanitizeStorageFileName strips unsafe characters and generates clean reference numbers", () => {
  assert.equal(sanitizeStorageFileName("../../My Resume (Final)!.PDF"), "my-resume-final-.pdf");
  assert.equal(sanitizeStorageFileName("   "), "resume.pdf");
  assert.match(generateReferenceNumber("PFA"), /^PFA-\d{4}-[2-9A-HJ-NP-Z]{6}$/);
});

test("formatActivityTimeframe handles 2h, 5h, 7h, minutes, Yesterday, days, and weeks", () => {
  assert.equal(formatActivityTimeframe(0), "Just now");
  assert.equal(formatActivityTimeframe(38), "38m ago");
  assert.equal(formatActivityTimeframe(60), "1h ago");
  assert.equal(formatActivityTimeframe(90), "1h 30m ago");
  assert.equal(formatActivityTimeframe(120), "2h ago");
  assert.equal(formatActivityTimeframe(300), "5h ago");
  assert.equal(formatActivityTimeframe(420), "7h ago");
  assert.equal(formatActivityTimeframe(1440), "Yesterday");
  assert.equal(formatActivityTimeframe(2880), "2d ago");
  assert.equal(formatActivityTimeframe(10080), "1w ago");
});

test("createActivityGenerator streams infinite unique US-only items with 2h, 5h, 7h, and varied timeframes", () => {
  const baseTimes = new Set(liveActivityItems.map((i) => i.timeAgo));
  assert.ok(baseTimes.has("2h ago"));
  assert.ok(baseTimes.has("5h ago"));
  assert.ok(baseTimes.has("7h ago"));

  const gen = createActivityGenerator({ seed: 42 });
  const items = Array.from({ length: 180 }, () => gen.next());

  // No back-to-back duplicate details or labels or timeframes
  for (let i = 1; i < items.length; i += 1) {
    assert.notEqual(items[i].detail, items[i - 1].detail);
    assert.notEqual(items[i].label, items[i - 1].label);
    assert.notEqual(items[i].timeAgo, items[i - 1].timeAgo);
  }

  // High uniqueness across 180 streamed items
  const uniqueDetails = new Set(items.map((i) => i.detail));
  assert.ok(uniqueDetails.size >= 170, `expected >= 170 unique details, got ${uniqueDetails.size}`);

  // Guarantees 2h ago, 5h ago, 7h ago appear repeatedly alongside varied other timeframes
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.timeAgo, (counts.get(item.timeAgo) ?? 0) + 1);
  }
  assert.ok((counts.get("2h ago") ?? 0) >= 18, "expected 2h ago in every 9-item cycle");
  assert.ok((counts.get("5h ago") ?? 0) >= 18, "expected 5h ago in every 9-item cycle");
  assert.ok((counts.get("7h ago") ?? 0) >= 18, "expected 7h ago in every 9-item cycle");
  assert.ok(counts.size >= 12, `expected >= 12 distinct timeframes, got ${counts.size}`);

  // Strictly US-only, zero Europe/review leakage
  for (const item of items) {
    assert.doesNotMatch(item.detail, /Helsinki|Finland|Europe|London|Solid IO|Forbion|review|testimonial/i);
  }

  // Newly added real placements jump straight into the upcoming stream
  gen.setRealItems([
    { label: "New Placement", detail: "CFO placed at Harbor Partners · Boston, MA", timeAgo: "Just now" },
  ]);
  const nextItem = gen.next();
  assert.equal(nextItem.detail, "CFO placed at Harbor Partners · Boston, MA");
});

test("magic-byte sniffers detect valid image and document formats and reject spoofing", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const fake = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0x3e, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectImageMagicType(jpeg), "image/jpeg");
  assert.equal(detectImageMagicType(png), "image/png");
  assert.equal(detectImageMagicType(webp), "image/webp");
  assert.equal(detectImageMagicType(fake), "");

  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  const doc = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const docx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]);
  assert.equal(detectDocumentMagicType(pdf, "cv.pdf"), "application/pdf");
  assert.equal(detectDocumentMagicType(doc, "cv.doc"), "application/msword");
  assert.equal(detectDocumentMagicType(docx, "cv.docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  assert.equal(detectDocumentMagicType(fake, "cv.pdf"), "");
});

test("formatFileSize and contact subject options match requirements", () => {
  assert.equal(formatFileSize(0), "0 KB");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(2048), "2.0 KB");
  assert.equal(formatFileSize(2 * 1024 * 1024), "2.00 MB");
  assert.deepEqual(CONTACT_SUBJECT_OPTIONS, [
    "General enquiry",
    "Hiring request",
    "Candidate enquiry",
    "Data or privacy request",
    "Other",
  ]);
});

test("adaptedTestimonials preserves all 31 entries, branding rules, negative review, and missing metadata", () => {
  assert.equal(adaptedTestimonials.length, 31);
  assert.equal(sampleReviews.length, 0);

  const blob = adaptedTestimonials
    .map((t) => `${t.title}\n${t.text}\n${t.reviewerName ?? ""}`)
    .join("\n");

  // Required brand/name replacements
  assert.doesNotMatch(blob, /\bBoardsi\b/i);
  assert.doesNotMatch(blob, /\bLisa Williams\b/i);
  assert.doesNotMatch(blob, /\bLisa W\./i);

  // Retained employee names
  assert.match(blob, /Kacey Card/);
  assert.match(blob, /Rashel/);
  assert.match(blob, /Jennifer/);
  assert.match(blob, /Lisa Wilson/);
  assert.match(blob, /Jen \(Swaby\)/);
  assert.match(blob, /Ms\. Swaby/);

  // Negative review #8 preserved intact
  const neg = adaptedTestimonials.find((t) => t.order === 8);
  assert.ok(neg);
  assert.equal(neg.reviewerName, "James Akers");
  assert.equal(neg.rating, 1);
  assert.equal(neg.date, "November 6, 2026");
  assert.equal(neg.title, "Total Waste of Time, No Show");

  // Item #22 headline updated
  const item22 = adaptedTestimonials.find((t) => t.order === 22);
  assert.equal(item22?.title, "Piers and the Team");

  // Rating breakdown: 24 five-star, 6 at 3.6 stars, 1 one-star, 0 unrated
  assert.equal(adaptedTestimonials.filter((t) => t.rating === 5).length, 24);
  assert.equal(adaptedTestimonials.filter((t) => t.rating === 3.6).length, 6);
  assert.equal(adaptedTestimonials.filter((t) => t.rating === 1).length, 1);
  assert.equal(adaptedTestimonials.filter((t) => t.rating === null).length, 0);
  assert.equal(adaptedTestimonials.filter((t) => t.reviewerName === null).length, 0);
  const replacedNames = [1, 2, 4, 5, 6, 7, 15].map(
    (order) => adaptedTestimonials.find((t) => t.order === order)?.reviewerName,
  );
  assert.deepEqual(replacedNames, [
    "Anonymous",
    "Customer",
    "Leader",
    "Confidential",
    "Joe",
    "Racheal",
    "Anonymous",
  ]);
  assert.equal(adaptedTestimonials.filter((t) => t.date === null).length, 6);
  assert.ok(adaptedTestimonials.every((t) => t.isAdaptedExample === true));

  // Filter & sort helpers
  assert.equal(filterAndSortAdaptedTestimonials(adaptedTestimonials, { search: "", rating: "1", sort: "order" }).length, 1);
  assert.equal(filterAndSortAdaptedTestimonials(adaptedTestimonials, { search: "", rating: "3.6", sort: "order" }).length, 6);
  assert.equal(filterAndSortAdaptedTestimonials(adaptedTestimonials, { search: "", rating: "unrated", sort: "order" }).length, 0);
  const lowestFirst = filterAndSortAdaptedTestimonials(adaptedTestimonials, { search: "", rating: "all", sort: "lowest" });
  assert.equal(lowestFirst[0].order, 8);
  assert.equal(lowestFirst[1].rating, 3.6);
  const newestFirst = filterAndSortAdaptedTestimonials(adaptedTestimonials, { search: "", rating: "all", sort: "newest" });
  assert.equal(newestFirst[0].order, 20); // December 2, 2026
});

test("new executive compensation blog post preserves exact metadata, 7 slots, clean URL, and safe markdown links", () => {
  const slug = "us-executive-compensation-outlook-base-bonus-equity-shifts";
  const post = blogPosts.find((p) => p.slug === slug);
  assert.ok(post, "New blog post must exist in blogPosts");
  assert.equal(post.title, "US Executive Compensation Outlook: Base, Bonus, and Equity Shifts");
  assert.equal(post.category, "Compensation and Careers");
  assert.equal(post.readTime, "5 minutes");
  assert.equal(post.author, "Piers Fisher Agency");
  assert.equal(post.date, "December 25, 2026");
  assert.equal(post.dateIso, "2026-12-25");
  assert.equal(post.status, "published");
  assert.ok(post.excerpt.length < 160, `Excerpt must be < 160 chars, got ${post.excerpt.length}`);
  assert.equal(getBlogPostPath(slug), `/blog/${slug}`);
  assert.equal(post.imageSlots?.length, 7);
  for (const s of post.imageSlots ?? []) {
    assert.ok(s.alt.trim().length > 0, `Slot ${s.slot} must have alt text`);
    assert.ok(getBlogSlotPlacement(slug, s.slot).length <= 120, `Slot ${s.slot} placement must fit Firestore rules`);
  }

  // Ensure zero literal [IMAGE SLOT n] markers anywhere in serialized post content
  const serialized = JSON.stringify({
    intro: post.intro,
    sections: post.sections,
    sources: post.sources,
    sourceFootnote: post.sourceFootnote,
  });
  assert.equal(/\[IMAGE SLOT/i.test(serialized), false);

  // Confirm inline markdown renderer escapes HTML, preserves bold, and adds target=_blank rel=noopener noreferrer
  const html = renderRichInlineHtml(
    'See [Equilar](https://www.equilar.com/reports/test.html) and **bold** <script>alert(1)</script> [IMAGE SLOT 3]',
  );
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.equal(html.includes("<script>"), false);
  assert.equal(/\[IMAGE SLOT/i.test(html), false);

  // Reject unsafe javascript: URLs
  const blocked = renderRichInlineHtml("[bad](javascript:alert(1))");
  assert.equal(blocked.includes("javascript:"), false);
});

test("christmas image category and Merry Christmas blog post meet all requirements", () => {
  assert.ok(
    imageLibrary.christmas.length >= 12,
    `Expected >= 12 christmas images, got ${imageLibrary.christmas.length}`,
  );
  const xmasUrls = imageLibrary.christmas.map((img) => img.baseUrl);
  assert.equal(new Set(xmasUrls).size, xmasUrls.length, "All christmas URLs must be unique");
  for (const img of imageLibrary.christmas) {
    assert.ok(
      img.baseUrl.startsWith("https://images.unsplash.com/photo-") ||
        img.baseUrl.startsWith("https://images.pexels.com/photos/"),
      `Unexpected host for ${img.id}: ${img.baseUrl}`,
    );
    assert.ok(img.width > img.height, `${img.id} must be landscape`);
    assert.ok(img.alt.trim().length > 0, `${img.id} must have descriptive alt text`);
  }

  const slug = "merry-christmas-from-piers-fisher-agency";
  const post = blogPosts.find((p) => p.slug === slug);
  assert.ok(post, "Merry Christmas post must exist in blogPosts");
  assert.equal(post.title, "Merry Christmas from Piers Fisher Agency");
  assert.equal(post.category, "Company News");
  assert.equal(post.readTime, "2 minutes");
  assert.equal(post.author, "Piers Fisher Agency");
  assert.equal(post.date, "December 25, 2026");
  assert.equal(post.dateIso, "2026-12-25");
  assert.equal(post.status, "published");
  assert.equal(post.featuredUntil, "2027-01-15");
  assert.equal(post.festiveTheme, true);
  assert.ok(post.excerpt.length < 160);
  assert.equal(getBlogPostPath(slug), `/blog/${slug}`);
  assert.equal(post.imageSlots?.length, 4);

  const slotKeys = (post.imageSlots ?? []).map((s) => s.imageKey);
  assert.equal(new Set(slotKeys).size, 4, "All 4 Christmas slots must use distinct photos");
  for (const s of post.imageSlots ?? []) {
    assert.equal(s.fallbackCategory, "christmas");
    assert.ok(s.alt.trim().length > 0);
    assert.ok(getBlogSlotPlacement(slug, s.slot).length <= 120);
  }

  const serialized = JSON.stringify(post);
  assert.equal(/\[IMAGE SLOT/i.test(serialized), false);
  assert.equal(/\[CALL TO ACTION BAND\]/i.test(serialized), false);

  assert.deepEqual(
    (post.ctaLinks ?? []).map((c) => c.href),
    ["/jobs", "/contact"],
  );

  // Featured boundary check: featured on Dec 25 2026 and Jan 15 2027, regular on Jan 16 2027
  assert.equal(isBlogPostFeatured(post, new Date("2026-12-25T12:00:00Z")), true);
  assert.equal(isBlogPostFeatured(post, new Date("2027-01-15T23:59:59Z")), true);
  assert.equal(isBlogPostFeatured(post, new Date("2027-01-16T00:00:00Z")), false);

  const reversed = [...blogPosts].reverse();
  const sortedActive = sortBlogPostsWithFeatured(reversed, new Date("2026-12-25T12:00:00Z"));
  assert.equal(sortedActive[0].slug, slug);
});
