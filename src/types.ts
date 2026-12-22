export type ThemeMode = "light" | "dark";

export type NavKey =
  | "index"
  | "about"
  | "services"
  | "jobs"
  | "employers"
  | "candidates"
  | "gallery"
  | "reviews"
  | "blog"
  | "contact";

export type ImageCategory =
  | "interviews"
  | "handshakes"
  | "panelInterviews"
  | "videoCalls"
  | "resumeReviews"
  | "whiteboards"
  | "offices"
  | "skylines"
  | "networkingEvents"
  | "onboarding"
  | "careerFairs"
  | "remoteWork"
  | "teamCelebrations"
  | "portraits"
  | "workshops"
  | "cityScenes"
  | "boardrooms"
  | "coworkingSpaces"
  | "candidatesAtLaptops"
  | "mentoring"
  | "conferences"
  | "training"
  | "biotech";

export interface ImageAsset {
  readonly id: string;
  readonly baseUrl: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: string;
  readonly category?: ImageCategory;
  readonly credit?: string;
}

export type ReviewStatus = "pending" | "approved" | "rejected";
export type ReviewOrigin = "website" | "collected";
export type ReviewType = "employer" | "candidate";
export type ReviewDisplayPref = "full" | "first_initial" | "initials";

export interface Review {
  readonly id: string;
  readonly name: string;
  readonly displayName: string;
  readonly type: ReviewType;
  readonly jobTitle?: string;
  readonly role?: string;
  readonly company?: string;
  readonly location?: string;
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly title?: string;
  readonly text: string;
  readonly photoUrl?: string;
  readonly photoStoragePath?: string;
  readonly status: ReviewStatus;
  readonly origin: ReviewOrigin;
  readonly verified: boolean;
  readonly featured: boolean;
  readonly edited: boolean;
  readonly sample?: boolean;
  readonly date?: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface ReviewContact {
  readonly id: string;
  readonly reviewId: string;
  readonly email: string;
  readonly createdAt: number;
}

export interface ReviewSummary {
  readonly average: number;
  readonly total: number;
  readonly distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface ActivityTickerItem {
  readonly label: string;
  readonly detail: string;
  readonly timeAgo: string;
  readonly ageMinutes?: number;
  readonly isDynamic?: boolean;
}

export type JobIndustry =
  | "Financial Services"
  | "Technology"
  | "Healthcare & Life Sciences"
  | "Legal & Compliance"
  | "Architecture & Engineering"
  | "Consumer & Retail"
  | "Private Equity"
  | "Life Sciences and Biotech"
  | "Biotech and Biopharma";

export type JobType = "Executive Search" | "Permanent" | "Contract" | "Advisory";
export type JobRegion = "US" | "International";
export type JobUrgency = "Standard" | "Urgent" | "Critical";
export type JobStatus = "draft" | "open" | "filled" | "on_hold" | "closed";

export interface JobAdditionalSection {
  readonly heading: string;
  readonly content: string;
}

export interface Job {
  readonly id: string;
  readonly slug?: string;
  readonly title: string;
  readonly company: string;
  readonly companyName?: string;
  readonly companyOverview?: string;
  readonly companyLogoUrl?: string;
  readonly companyLogoStoragePath?: string;
  readonly industry: JobIndustry;
  readonly location: string;
  readonly locationNote?: string;
  readonly region: JobRegion;
  readonly type: JobType;
  readonly employmentType?: string;
  readonly employmentNote?: string;
  readonly workMode: "On-site" | "Hybrid" | "Remote" | "Remote, with regular travel required";
  readonly salaryMin: number;
  readonly salaryMax: number;
  readonly salaryCurrency?: string;
  readonly salaryUnit: "year" | "hour";
  readonly salaryNote?: string;
  readonly salaryLabel: string;
  readonly salaryDisplay?: string;
  readonly postedDate: string;
  readonly applicationDeadline?: string;
  readonly urgency?: JobUrgency;
  readonly status?: JobStatus;
  readonly filledAt?: number | null;
  readonly filledNote?: string;
  readonly placementId?: string;
  readonly archived?: boolean;
  readonly archivedAt?: number | null;
  readonly featured?: boolean;
  readonly imageKey: string;
  readonly jobImageUrl?: string;
  readonly jobImageStoragePath?: string;
  readonly summary: string;
  readonly roleOverview?: string;
  readonly responsibilities: readonly string[];
  readonly requirements: readonly string[];
  readonly requiredQualifications?: readonly string[];
  readonly requiredExperience?: readonly string[];
  readonly preferredQualifications?: readonly string[];
  readonly competenciesExpected?: readonly string[];
  readonly additionalSections?: readonly JobAdditionalSection[];
  readonly sample?: boolean;
  readonly createdAt?: number;
  readonly updatedAt?: number;
}

export type JobFieldStatus = "found" | "inferred" | "missing";

export interface JobParseWarning {
  readonly code: string;
  readonly field?: string;
  readonly message: string;
  readonly removedText?: string;
}

export interface JobPrivate {
  readonly jobId: string;
  readonly internalNotes: string;
  readonly descriptionRaw: string;
  readonly parseWarnings: readonly JobParseWarning[];
  readonly updatedAt?: number;
}

export interface ParsedJob {
  readonly title: string;
  readonly companyName: string;
  readonly location: string;
  readonly locationNote: string;
  readonly region: JobRegion;
  readonly workMode: Job["workMode"];
  readonly type: JobType;
  readonly employmentType: string;
  readonly employmentNote: string;
  readonly industry: JobIndustry;
  readonly imageKey: string;
  readonly salaryMin: number;
  readonly salaryMax: number;
  readonly salaryCurrency: string;
  readonly salaryUnit: "year" | "hour";
  readonly salaryDisplay: string;
  readonly salaryNote: string;
  readonly applicationDeadline: string;
  readonly companyOverview: string;
  readonly roleOverview: string;
  readonly responsibilities: readonly string[];
  readonly requiredExperience: readonly string[];
  readonly requiredQualifications: readonly string[];
  readonly requiredCombined: readonly string[];
  readonly preferredQualifications: readonly string[];
  readonly competenciesExpected: readonly string[];
  readonly benefits: readonly string[];
  readonly additionalSections: readonly JobAdditionalSection[];
  readonly internalNotes: string;
  readonly slug: string;
  readonly fieldStatus: Record<string, JobFieldStatus>;
  readonly warnings: readonly JobParseWarning[];
  readonly removedSentences: readonly string[];
  readonly detectedCount: number;
  readonly totalTrackedFields: number;
  readonly confidence: number;
  readonly duplicateOfId?: string;
  readonly duplicateOfTitle?: string;
}

export interface JobFilterState {
  search: string;
  industry: string;
  location: string;
  type: string;
  sort: "newest" | "salary-high" | "salary-low" | "title";
}

export type ApplicationType = "jobApplication" | "generalSeeker";
export type ApplicationStatus =
  | "New"
  | "Reviewing"
  | "Matched"
  | "Forwarded"
  | "Rejected"
  | "Placed"
  | "Archived";

export interface ComplianceAnswer {
  readonly answer: "Yes" | "No";
}

export interface JobApplicationCompliance {
  readonly i9Ack: ComplianceAnswer;
  readonly unrestrictedWorkRight: ComplianceAnswer;
  readonly requiresSponsorship: ComplianceAnswer;
  readonly govEmployeeLast5Years: ComplianceAnswer;
  readonly relativeGovEmployee: ComplianceAnswer;
  readonly immediateFamilyGovEmployee: ComplianceAnswer;
  readonly noPostGovRestrictions: ComplianceAnswer;
  readonly federalDebarred: ComplianceAnswer;
}

export interface JobApplicationRecord {
  readonly id: string;
  readonly referenceNumber: string;
  readonly type: ApplicationType;
  readonly status: ApplicationStatus;
  readonly read: boolean;
  readonly jobId: string;
  readonly positionApplyingFor: string;
  readonly companyName?: string;
  readonly fullName: string;
  readonly employeeId: string;
  readonly applicationDate: string;
  readonly email: string;
  readonly phone: string;
  readonly location: string;
  readonly preferredLocation: string;
  readonly employmentSituations: readonly string[];
  readonly gender: string;
  readonly veteranStatus: string;
  readonly ethnicity: string;
  readonly compliance?: JobApplicationCompliance;
  readonly targetRoles: readonly string[];
  readonly otherRoles: string;
  readonly yearsExperience: string;
  readonly currentEmployerTitle: string;
  readonly skills: readonly string[];
  readonly expectedSalary: string;
  readonly earliestStartDate: string;
  readonly linkedInUrl: string;
  readonly coverNote: string;
  // General Job Seeker fields
  readonly currentStatus?: string;
  readonly primaryTargetRole?: string;
  readonly altTargetRoles?: readonly string[];
  readonly industries?: readonly string[];
  readonly industryOther?: string;
  readonly seniorityLevel?: string;
  readonly department?: string;
  readonly employmentTypesWanted?: readonly string[];
  readonly workArrangement?: string;
  readonly preferredLocations?: readonly string[];
  readonly openToRelocation?: "Yes" | "No" | "";
  readonly salaryMin?: string;
  readonly salaryMax?: string;
  readonly salaryCurrency?: string;
  readonly salaryFlexible?: boolean;
  readonly availability?: string;
  readonly avoidRoles?: string;
  readonly educationLevel?: string;
  readonly certifications?: string;
  readonly idealRoleSummary?: string;
  readonly workAuthorized?: "Yes" | "No" | "Prefer to discuss" | "";
  readonly needsVisaSponsorship?: "Yes" | "No" | "Prefer to discuss" | "";
  readonly hearAboutUs?: string;
  readonly matchedJobId?: string;
  readonly matchedJobTitle?: string;
  // Resume & consent
  readonly resumeUrl: string;
  readonly resumeFileName: string;
  readonly resumeContentType: string;
  readonly resumeSizeBytes: number;
  readonly resumeStoragePath: string;
  readonly signature: string;
  readonly consentConfirmed: boolean;
  readonly adminNotes?: string;
  readonly website?: string;
  readonly createdAt: number;
  readonly updatedAt?: number;
}

export type MessageType = "contact" | "employerHiring";

export interface MessageRecord {
  readonly id: string;
  readonly type: MessageType;
  readonly read: boolean;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly company: string;
  readonly topic: string;
  readonly roleTitle: string;
  readonly engagementModel: string;
  readonly body: string;
  readonly adminNotes?: string;
  readonly website?: string;
  readonly createdAt: number;
}

export interface PlacementRecord {
  readonly id: string;
  readonly role: string;
  readonly company: string;
  readonly location: string;
  readonly placedDate: string;
  readonly testimonial?: string;
  readonly jobId?: string;
  readonly createdAt: number;
}

export type SiteImageCategory =
  | "hero"
  | "interviews"
  | "handshakes"
  | "offices"
  | "skylines"
  | "networking"
  | "onboarding"
  | "team"
  | "portraits"
  | "gallery"
  | "blog"
  | "jobs";

export type SiteImageSource = "upload" | "link";

export interface SiteImage {
  readonly id: string;
  readonly url: string;
  readonly source: SiteImageSource;
  readonly category: SiteImageCategory;
  readonly altText: string;
  readonly placement?: string;
  readonly active: boolean;
  readonly sortOrder: number;
  readonly storagePath?: string;
  readonly createdAt: number;
  readonly updatedAt?: number;
}

export type AdminRole = "owner" | "member";

export interface AdminMember {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: AdminRole;
  readonly active: boolean;
  readonly createdAt: number;
  readonly createdBy: string;
  readonly lastLoginAt: number;
}

export interface ResumeUploadRecord {
  readonly id: string;
  readonly referenceNumber: string;
  readonly resumeUrl: string;
  readonly resumeStoragePath: string;
  readonly resumeFileName: string;
  readonly resumeContentType: string;
  readonly resumeSizeBytes: number;
  readonly matchedApplicationId?: string;
  readonly read: boolean;
  readonly website?: string;
  readonly createdAt: number;
  readonly updatedAt?: number;
}

export type AuditEntityType =
  | "job"
  | "placement"
  | "siteImage"
  | "application"
  | "message"
  | "siteContent"
  | "review"
  | "team";

export interface AuditLogEntry {
  readonly id: string;
  readonly actorUid: string;
  readonly actorName?: string;
  readonly actorEmail: string;
  readonly action: string;
  readonly entityType: AuditEntityType;
  readonly entityId: string;
  readonly entityLabel: string;
  readonly details?: string;
  readonly createdAt: number;
}

export interface SiteStatItem {
  readonly label: string;
  readonly value: number;
  readonly suffix: string;
  readonly detail: string;
}

export interface SiteContentDoc {
  readonly heroEyebrow: string;
  readonly heroHeadlineTop: string;
  readonly heroHeadlineMid: string;
  readonly heroHeadlineBottom: string;
  readonly heroTagline: string;
  readonly contactAddressLine1: string;
  readonly contactAddressLine2: string;
  readonly internationalCountries: string;
  readonly foundedYear: string;
  readonly totalPlacementsCount: number;
  readonly reviewsOpen: boolean;
  readonly stats: readonly SiteStatItem[];
  readonly targetRoles: readonly string[];
  readonly faqs: readonly FaqItem[];
  readonly customReviews?: readonly Review[];
  readonly removedReviewIds?: readonly string[];
  readonly updatedAt?: number;
}

export interface Testimonial {
  readonly id: string;
  readonly quote: string;
  readonly author: string;
  readonly role: string;
  readonly company: string;
  readonly location: string;
  readonly outcome: string;
  readonly imageKey: string;
}

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly practice: string;
  readonly location: string;
  readonly bio: string;
  readonly imageKey: string;
  readonly featured?: boolean;
}

export type BlogCategory =
  | "Executive Search"
  | "Compensation"
  | "Hiring Strategy"
  | "Career Advice";

export interface BlogSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

export interface BlogPost {
  readonly slug: string;
  readonly title: string;
  readonly category: BlogCategory;
  readonly date: string;
  readonly readTime: string;
  readonly author: string;
  readonly authorRole: string;
  readonly imageKey: string;
  readonly excerpt: string;
  readonly sections: readonly BlogSection[];
}

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export type GalleryCategory =
  | "Interviews"
  | "Recruiting"
  | "Onboarding"
  | "Networking Events";

export interface GalleryItem {
  readonly id: string;
  readonly imageKey: string;
  readonly category: GalleryCategory;
  readonly caption: string;
  readonly location: string;
  readonly orientation: "landscape" | "portrait" | "square";
}

export interface ServiceItem {
  readonly id: string;
  readonly index: string;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly highlights: readonly string[];
  readonly imageKey: string;
  readonly ctaLabel: string;
  readonly ctaHref: string;
}

export interface ProcessStep {
  readonly step: string;
  readonly title: string;
  readonly duration: string;
  readonly summary: string;
  readonly deliverables: readonly string[];
  readonly imageKey: string;
}

export interface TimelineEntry {
  readonly year: string;
  readonly title: string;
  readonly description: string;
  readonly imageKey: string;
}

export interface ValidationRule {
  readonly required?: boolean;
  readonly email?: boolean;
  readonly phone?: boolean;
  readonly minLength?: number;
  readonly label: string;
}

export type ValidationErrors = Record<string, string>;
