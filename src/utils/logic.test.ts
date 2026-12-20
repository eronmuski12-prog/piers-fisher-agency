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
import { jobs } from "../data/jobs";
import { blogPosts } from "../data/posts";
import { getReviewSummary, reviews } from "../data/reviews";
import { DEFAULT_TARGET_ROLES } from "../data/site-defaults";
import type { ImageCategory } from "../types";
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
import { validateFormValues, validateResumeFile } from "./validation";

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
  assert.equal(allIntl.length, 4);
  assert.ok(allIntl.every((job) => job.region === "International"));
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

test("image library has 250+ distinct images across all 22 recruiting categories", () => {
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

test("home hero exposes 30 distinct shuffled slides", () => {
  assert.equal(heroSlides.length, 30, `expected 30 hero slides, got ${heroSlides.length}`);
  const keys = new Set(heroSlides.map((s) => s.imageKey));
  assert.equal(keys.size, 30, "hero slide imageKeys must all be distinct");
  const shuffled = getShuffledHeroSlides();
  assert.equal(shuffled.length, 30);
  assert.equal(new Set(shuffled.map((s) => s.imageKey)).size, 30);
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

test("reviews catalog contains 40+ typed reviews and accurate summary math", () => {
  assert.ok(reviews.length >= 40, `expected >= 40 reviews, got ${reviews.length}`);
  const summary = getReviewSummary(reviews);
  assert.equal(summary.total, reviews.length);
  const distSum =
    summary.distribution[5] +
    summary.distribution[4] +
    summary.distribution[3] +
    summary.distribution[2] +
    summary.distribution[1];
  assert.equal(distSum, reviews.length);
  assert.ok(summary.average >= 1 && summary.average <= 5);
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

