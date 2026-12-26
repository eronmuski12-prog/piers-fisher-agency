import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateCommissionAmountUsd,
  DEFAULT_AFFILIATE_DEALS,
  detectDuplicateReferral,
  generateAffiliateRef,
  generateTemporaryPassword,
  normalizeNewAffiliateInput,
  resolveAffiliateRates,
} from "../data/affiliates";

describe("Affiliate Recruiter Portal helpers", () => {
  it("calculates commission amount accurately and guards non-positive inputs", () => {
    assert.equal(calculateCommissionAmountUsd(35000, 10), 3500);
    assert.equal(calculateCommissionAmountUsd(42500, 40), 17000);
    assert.equal(calculateCommissionAmountUsd(0, 10), 0);
    assert.equal(calculateCommissionAmountUsd(35000, 0), 0);
    assert.equal(calculateCommissionAmountUsd(-1000, 10), 0);
  });

  it("defaults public deals visibility to OFF and flags example seed", () => {
    assert.equal(DEFAULT_AFFILIATE_DEALS.showPublicly, false);
    assert.equal(DEFAULT_AFFILIATE_DEALS.isExampleSeed, true);
  });

  it("resolves affiliate rates by tier and honors custom overrides", () => {
    assert.equal(
      resolveAffiliateRates(DEFAULT_AFFILIATE_DEALS, { tier: "Partner" }).coRecruitingPct,
      30,
    );
    assert.equal(
      resolveAffiliateRates(DEFAULT_AFFILIATE_DEALS, { tier: "Senior Partner" }).coRecruitingPct,
      40,
    );
    assert.equal(
      resolveAffiliateRates(DEFAULT_AFFILIATE_DEALS, { tier: "Preferred" }).coRecruitingPct,
      50,
    );
    assert.equal(
      resolveAffiliateRates(DEFAULT_AFFILIATE_DEALS, {
        tier: "Partner",
        commissionRates: { candidateReferralPct: 15 },
      }).candidateReferralPct,
      15,
    );
  });

  it("detects duplicate candidate emails and client company names case-insensitively", () => {
    const existing = [
      {
        id: "1",
        type: "candidate" as const,
        candidateEmail: "alex.rivera@example.com",
        referenceNumber: "REF-ABC123",
        claimedAt: 1000,
      },
      {
        id: "2",
        type: "client" as const,
        clientCompany: "Northstar Holdings",
        referenceNumber: "REF-XYZ789",
        claimedAt: 2000,
      },
    ];
    const candDup = detectDuplicateReferral(existing, {
      type: "candidate",
      candidateEmail: "  ALEX.RIVERA@example.com ",
    });
    assert.equal(candDup.duplicate, true);
    assert.equal(candDup.matchedRef, "REF-ABC123");

    const clientDup = detectDuplicateReferral(existing, {
      type: "client",
      clientCompany: "northstar   holdings",
    });
    assert.equal(clientDup.duplicate, true);
    assert.equal(clientDup.matchedRef, "REF-XYZ789");

    const fresh = detectDuplicateReferral(existing, {
      type: "candidate",
      candidateEmail: "new@example.com",
    });
    assert.equal(fresh.duplicate, false);
  });

  it("generates properly formatted reference codes and strong temporary passwords", () => {
    assert.match(generateAffiliateRef("AFF"), /^AFF-[A-Z2-9]{6}$/);
    assert.match(generateAffiliateRef("REF"), /^REF-[A-Z2-9]{6}$/);
    const pwd = generateTemporaryPassword(14);
    assert.equal(pwd.length, 14);
    assert.match(pwd, /[A-Z]/);
    assert.match(pwd, /[a-z]/);
    assert.match(pwd, /[2-9]/);
  });

  it("normalizes and validates new affiliate account payloads to match firestore.rules", () => {
    const valid = normalizeNewAffiliateInput({
      name: "  Jordan Blake  ",
      email: "  JORDAN.BLAKE@PartnerFirm.com ",
      company: "   ",
      country: " United States ",
      region: " New York ",
      regions: [" US ", "", "Europe"],
      specialties: [" Executive Search ", "Private Equity"],
      tier: "Senior Partner",
      temporaryPassword: "TempPassword1!",
      applicationId: " app-123 ",
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.data.name, "Jordan Blake");
      assert.equal(valid.data.email, "jordan.blake@partnerfirm.com");
      assert.equal(valid.data.company, "Independent");
      assert.equal(valid.data.country, "United States");
      assert.equal(valid.data.region, "New York");
      assert.deepEqual(valid.data.regions, ["US", "Europe"]);
      assert.deepEqual(valid.data.specialties, ["Executive Search", "Private Equity"]);
      assert.equal(valid.data.tier, "Senior Partner");
      assert.equal(valid.data.status, "active");
      assert.equal(valid.data.mustChangePassword, true);
      assert.equal(valid.data.applicationId, "app-123");
      assert.deepEqual(valid.data.notificationPrefs, {
        referralUpdates: true,
        commissionUpdates: true,
        announcements: true,
        messages: true,
      });
    }

    assert.equal(
      normalizeNewAffiliateInput({
        name: "A",
        email: "valid@example.com",
        company: "Acme",
        regions: [],
        specialties: [],
        tier: "Partner",
        temporaryPassword: "TempPassword1!",
      }).ok,
      false,
    );
    assert.equal(
      normalizeNewAffiliateInput({
        name: "Jordan Blake",
        email: "not-an-email",
        company: "Acme",
        regions: [],
        specialties: [],
        tier: "Partner",
        temporaryPassword: "TempPassword1!",
      }).ok,
      false,
    );
    assert.equal(
      normalizeNewAffiliateInput({
        name: "Jordan Blake",
        email: "valid@example.com",
        company: "Acme",
        regions: [],
        specialties: [],
        tier: "Partner",
        temporaryPassword: "short",
      }).ok,
      false,
    );
  });
});

import fs from "node:fs";
import path from "node:path";

describe("Affiliate & Admin login isolation and security rules", () => {
  const read = (rel: string): string => fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8");

  it("affiliates-login.ts never imports admin auth, never checks admins, and never redirects to /admin", () => {
    const src = read("src/pages/affiliates-login.ts");
    assert.equal(src.includes("verifyAdminAccess"), false);
    assert.equal(src.includes("admin-auth-modal"), false);
    assert.equal(src.includes("firestore-service"), false);
    assert.equal(src.includes('"/admin"'), false);
    assert.equal(src.includes("'/admin'"), false);
    assert.match(src, /AFFILIATE_NOT_ACCOUNT_MSG/);
  });

  it("affiliates-dashboard.ts never imports admin auth, never checks admins, and never redirects to /admin", () => {
    const src = read("src/pages/affiliates-dashboard.ts");
    assert.equal(src.includes("verifyAdminAccess"), false);
    assert.equal(src.includes("admin-auth-modal"), false);
    assert.equal(src.includes("firestore-service"), false);
    assert.equal(src.includes('"/admin"'), false);
    assert.equal(src.includes("'/admin'"), false);
    assert.equal(src.includes("listAffiliateApplications"), false);
    assert.equal(src.includes("listAllAffiliateReferrals"), false);
    assert.equal(src.includes("listAllAffiliateCommissions"), false);
    assert.equal(src.includes("listAllAffiliateMessages"), false);
    assert.equal(src.includes("listAffiliateAccounts"), false);
  });

  it("affiliate-service.ts exports the exact non-affiliate error message and does not rely on Cloud Functions", () => {
    const src = read("src/lib/affiliate-service.ts");
    assert.match(
      src,
      /This is the affiliate login\. This account is not an affiliate account\./,
    );
    assert.equal(src.includes("httpsCallable"), false);
    assert.equal(src.includes("adminCreateAffiliate"), false);
  });

  it("firestore-service.ts does not rely on Cloud Functions for team or job operations", () => {
    const src = read("src/lib/firestore-service.ts");
    assert.equal(src.includes("httpsCallable"), false);
    assert.equal(src.includes("firebase/functions"), false);
    assert.match(src, /withSecondaryAuthUser/);
    assert.match(src, /affiliateEligible: Boolean\(raw\.affiliateEligible\)/);
    assert.match(src, /MAX_SALARY_VALUE = 50_000_000/);
  });

  it("admin.html, affiliates-login.html, and affiliates-dashboard.html are noindex and excluded from sitemap.xml", () => {
    for (const htmlFile of ["admin.html", "affiliates-login.html", "affiliates-dashboard.html"]) {
      const html = read(htmlFile);
      assert.match(html, /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/>/i);
    }
    const sitemap = read("public/sitemap.xml");
    assert.equal(sitemap.includes("/admin"), false);
    assert.equal(sitemap.includes("/affiliates/login"), false);
    assert.equal(sitemap.includes("/affiliates/dashboard"), false);
    const robots = read("public/robots.txt");
    assert.match(robots, /Disallow:\s*\/admin/);
    assert.match(robots, /Disallow:\s*\/affiliates\/login/);
    assert.match(robots, /Disallow:\s*\/affiliates\/dashboard/);
  });

  it("firestore.rules strictly isolates every required role and collection", () => {
    const rules = read("firestore.rules");
    // Default deny catch-all
    assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    // admins list is owner-only; get is self or owner
    assert.match(rules, /match \/admins\/\{adminUid\}[\s\S]*?allow list: if isOwner\(\);/);
    // affiliates list is admin-only; get is self or admin
    assert.match(rules, /match \/affiliates\/\{affiliateUid\}[\s\S]*?allow list: if isAdmin\(\);/);
    // affiliateReferrals scoped strictly to own affiliateUid
    assert.match(
      rules,
      /match \/affiliateReferrals\/\{referralId\}[\s\S]*?allow list: if isAdmin\(\)\s*\|\| \(isActiveAffiliate\(\) && resource\.data\.affiliateUid == request\.auth\.uid\);/,
    );
    // affiliateCommissions read-only to own affiliateUid
    assert.match(
      rules,
      /match \/affiliateCommissions\/\{commissionId\}[\s\S]*?allow create: if isAdmin\(\)/,
    );
    // affiliateMessages scoped to own affiliateUid
    assert.match(
      rules,
      /match \/affiliateMessages\/\{messageId\}[\s\S]*?allow list: if isAdmin\(\)\s*\|\| \(isActiveAffiliate\(\) && resource\.data\.affiliateUid == request\.auth\.uid\);/,
    );
    // Admin-only collections reject affiliates
    for (const col of ["jobsPrivate", "applications", "resumeUploads", "messages", "auditLog", "reviewContacts", "affiliateApplications"]) {
      const rx = new RegExp(`match \\/${col}\\/\\{[^}]+\\}[\\s\\S]*?allow list: if isAdmin\\(\\);`);
      assert.match(rules, rx, `${col} list must require isAdmin()`);
    }
    // siteContent writes require isAdmin()
    assert.match(rules, /match \/siteContent\/\{docId\}[\s\S]*?allow update: if isAdmin\(\)/);
    // jobs drafts denied to non-admins
    assert.match(rules, /match \/jobs\/\{jobId\}[\s\S]*?resource\.data\.status in \['open', 'filled'\]\s*\|\| isAdmin\(\);/);
    // reviews pending denied to non-admins
    assert.match(
      rules,
      /match \/reviews\/\{reviewId\}[\s\S]*?\(resource\.data\.status == 'approved' && resource\.data\.sample == false\)\s*\|\| isAdmin\(\);/,
    );
  });

  it("storage.rules restricts affiliateReferrals uploads and reads to active owning affiliate or admin", () => {
    const srules = read("storage.rules");
    assert.match(
      srules,
      /match \/affiliateReferrals\/\{affiliateUid\}\/\{uploadId\}\/\{fileName\}[\s\S]*?allow create: if isActiveAffiliate\(\)\s*&& request\.auth\.uid == affiliateUid/,
    );
    assert.match(
      srules,
      /match \/affiliateReferrals\/\{affiliateUid\}\/\{uploadId\}\/\{fileName\}[\s\S]*?allow read: if isAdmin\(\) \|\| \(isActiveAffiliate\(\) && request\.auth\.uid == affiliateUid\);/,
    );
  });
});

