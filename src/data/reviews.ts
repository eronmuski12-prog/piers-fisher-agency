import type {
  ActivityTickerItem,
  Review,
  ReviewDisplayPref,
  ReviewSummary,
  ReviewType,
} from "../types";

export const REVIEW_TEXT_MIN = 50;
export const REVIEW_TEXT_MAX = 1500;
export const REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const REVIEW_SUMMARY_MIN_COUNT = 5;

// Legacy sample placeholder reviews are intentionally excluded from public display and stats.
// Real reviews live in Firestore /reviews and appear on /reviews only once approved.
export const sampleReviews: readonly Review[] = [];

export interface AdaptedTestimonial {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly reviewerName: string | null;
  readonly rating: number | null;
  readonly date: string | null;
  readonly text: string;
  readonly isAdaptedExample: true;
}

/**
 * Adapted client testimonial examples based on supplied source material.
 * Kept strictly separate from live verified/approved Firestore /reviews.
 * Branding normalized: "Boardsi" -> "Piers Fisher Agency"; "Lisa Williams" / "Lisa W." -> "Piers".
 * Other employee names (Kacey Card, Rashel, Jennifer, Lisa Wilson, Jen (Swaby), Ms. Swaby) retained.
 * Previously unrated entries display a 3.6 star rating; dates remain null where not supplied.
 * Previously unnamed entries use the requested display labels (Anonymous, Customer, Leader, Confidential, Joe, Racheal).
 */
export const adaptedTestimonials: readonly AdaptedTestimonial[] = [
  {
    id: "adapted-01",
    order: 1,
    title: "A Great Experience",
    reviewerName: "Anonymous",
    rating: 3.6,
    date: null,
    text: "I am grateful to Piers Fisher Agency and its services. I specifically want to thank Piers and Kacey Card for their hard work. I enjoy taking the online courses on Board Management, which I can only say are Masterclasses. The whole team is amazing and is seeking to find strategic cultural fit so that all will benefit. Even though I have been with them a short time, the experience has been worth it.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-02",
    order: 2,
    title: "Excellent Executive Bio Support",
    reviewerName: "Customer",
    rating: 3.6,
    date: null,
    text: "So far, the experience has been great. Piers and the team quickly got to work on an Executive Bio, and it looks fantastic. I've already gotten a number of comments from friends who saw it on LinkedIn. I'm hoping it results in some inbound interest to me about a possible board position soon!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-03",
    order: 3,
    title: "A Successful Advisory Opportunity",
    reviewerName: "Michael J. McGinn",
    rating: 5,
    date: "August 4, 2026",
    text: "Piers Fisher Agency came through in a big way by finding me a position as a Key Advisor for the CEO of ECOR, an eco-friendly global organization based in California. I am very excited to be a member of their team and look forward to contributing to the best of my ability to their future success. Would not be here without them. Thank you, Piers Fisher Agency!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-04",
    order: 4,
    title: "I Am a True Believer!",
    reviewerName: "Leader",
    rating: 3.6,
    date: null,
    text: "What made my experience great was the systematic approach to building my Brand. Also, helping me understand that being an Advisor first in my targeted advanced manufacturing vertical vs being a Board director was very valuable to me.\n\nSharing documents with the BIO team, PPT deck, resume, LI profile etc., then seeing the great output was a huge WOW effect for me. Very well done. Piers is great and good to know that I have further support from Piers and the team as things evolve for me.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-05",
    order: 5,
    title: "Professional Profile Development",
    reviewerName: "Confidential",
    rating: 3.6,
    date: null,
    text: "I worked with Piers to put my profile together. It was amazing as soon as it was posted I got over 600 views and impressions on LinkedIn. The only reason I say that is because they did an amazing job actually, Piers did an amazing job putting all of it together. It is very important to have a very good executive profile. Specially, if you are at an executive level and looking for a board appointment. Thank you Piers for everything. I really appreciate it.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-06",
    order: 6,
    title: "Professional and Personalized Support",
    reviewerName: "Joe",
    rating: 3.6,
    date: null,
    text: "Piers supported me during my board and advisory board membership applications by creating my professional profile. Piers used all available information, allowed a review, and edited the document based on the feedback provided. And Piers has done this all with genuine care and timely manner. Thanks Piers!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-07",
    order: 7,
    title: "A Great Writing Experience",
    reviewerName: "Racheal",
    rating: 3.6,
    date: null,
    text: "Working with writer Piers and the profile development program was a great experience. They wrote beautifully and really captured the essence of my professional background. They were thorough, thoughtful, and a pleasure to work with. I'm delighted with the result and highly recommend them.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-08",
    order: 8,
    title: "Total Waste of Time, No Show",
    reviewerName: "James Akers",
    rating: 1,
    date: "November 6, 2026",
    text: "Very unprofessional, these people can't even keep an appointment and no show you, just wasting your time. If you are thinking about joining them, save yourself the trouble and DON'T! They have no clue what a schedule or a calendar is.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-09",
    order: 9,
    title: "Excellent Guidance",
    reviewerName: "Ken Wuestenfeld",
    rating: 5,
    date: "July 14, 2026",
    text: "Piers did an excellent job of guiding me through the process, explaining each step along the way. Piers helped coordinate the professional biography and was quick to respond to all my questions.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-10",
    order: 10,
    title: "Great Support",
    reviewerName: "Kevin B.",
    rating: 5,
    date: "November 13, 2026",
    text: "Jennifer was great with connecting us with individuals who were interested, and were a great fit. She supported with a couple rounds of matchmaking, so we were able to have great follow-ups with a couple of people.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-11",
    order: 11,
    title: "Pleased with Onboarding Help!",
    reviewerName: "Daphne",
    rating: 5,
    date: "September 27, 2026",
    text: "So far the onboarding process has been very helpful. Piers has been very responsive and Kacey Card crafted a well-written narrative about my past experiences that was first rate. I look forward to the next steps!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-12",
    order: 12,
    title: "Hands On and Proactive",
    reviewerName: "Noah Moss",
    rating: 5,
    date: "August 27, 2026",
    text: "It's good to know that Piers Fisher Agency takes my career seriously. After a thoughtful over-the-phone interview, real people created my profile and wrote a flattering article helping prospects better understand what I could offer as a board member. They are very hands on and proactive about my future, and I greatly appreciate that.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-13",
    order: 13,
    title: "Positive Experience with Piers Fisher Agency",
    reviewerName: "Paul Jacoby",
    rating: 5,
    date: "April 22, 2026",
    text: "I've just completed the initial onboarding with Piers Fisher Agency which included a professional write-up/biography in order to promote my candidacy for Board positions. Special thanks to Piers for the efforts and thank you to Kacey Card for the great write-up. The team has been responsive and highly professional. I'm confident that positive results will follow.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-14",
    order: 14,
    title: "Great Experience with Profile Development",
    reviewerName: "Nick",
    rating: 5,
    date: "November 6, 2026",
    text: "It was a great experience with the development of my profile and Piers handled it all. Great work! I even had a friend message me in the middle of the night commenting on how professional the announcement was!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-15",
    order: 15,
    title: "Lemons to Lemonade!",
    reviewerName: "Anonymous",
    rating: 5,
    date: "July 15, 2026",
    text: "Rashel took lemons and made it into lemonade. Great customer service that completely changed my opinion. Thoroughly explained NDA, but gave me outreach numbers and \"hits\" along with an opportunity to expand my industry interests. Also offered to have monthly update call. Good stuff!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-16",
    order: 16,
    title: "Definitely Have Enjoyed Working With the Team",
    reviewerName: "Debbie Haag",
    rating: 5,
    date: "June 25, 2026",
    text: "Definitely have enjoyed working with the team. All of my meetings have been professional and the follow up and follow through have been great so far. I have an interview lined up so we'll see what happens next. So far so good.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-17",
    order: 17,
    title: "Excellent Experience",
    reviewerName: "Ken",
    rating: 5,
    date: "October 2, 2026",
    text: "My experience with the team was excellent. Piers wrote a great bio for me and everything went smoothly and was stress free. Piers made things easy for me.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-18",
    order: 18,
    title: "Great Experience with Piers Fisher Agency",
    reviewerName: "Sherry Dunbar",
    rating: 5,
    date: "November 19, 2026",
    text: "Everyone I worked with at Piers Fisher Agency has been wonderful and has made the process easy. Piers and the team prepared an excellent executive biography for me based on my CV and a professional summary that I provided.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-19",
    order: 19,
    title: "Excellent Service",
    reviewerName: "Kristian Jensen",
    rating: 5,
    date: "October 12, 2026",
    text: "Lisa Wilson is very service minded and always followed up promptly on my questions. Very satisfied with her and the team in general.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-20",
    order: 20,
    title: "Great Support",
    reviewerName: "Rico",
    rating: 5,
    date: "December 2, 2026",
    text: "Jen (Swaby) has been exceptionally supportive and effective in helping me find and develop a suitable board position. Many thanks.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-21",
    order: 21,
    title: "Outstanding Executive Biography",
    reviewerName: "Randall",
    rating: 5,
    date: "October 12, 2026",
    text: "Piers and the team did an outstanding job of capturing and highlighting my career achievements, weaving them into a compelling, cohesive narrative that is both polished and impactful.\n\nPiers and the team were easy to work with and timely in updating and synthesizing my suggestions into a distinguished executive biography. Thank you!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-22",
    order: 22,
    title: "Piers and the Team",
    reviewerName: "Mike Ray",
    rating: 5,
    date: "July 15, 2026",
    text: "Piers and the Piers Fisher Agency team have been very helpful in starting my quest for Board appointments. I'm seeing and applying for opportunities I had no idea existed. Thank you!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-23",
    order: 23,
    title: "Outstanding Executive Bio",
    reviewerName: "Hank Mullany",
    rating: 5,
    date: "November 8, 2026",
    text: "Piers and the team did an incredible job! They created the best executive bio and marketing document I have ever seen! I am very pleased and grateful for their work and would highly recommend them!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-24",
    order: 24,
    title: "Seamless and Easy Process",
    reviewerName: "John",
    rating: 5,
    date: "June 5, 2026",
    text: "Piers has been super helpful finishing my bio and getting it live. The whole process has been seamless and easy. Thanks so much!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-25",
    order: 25,
    title: "Fantastic Support",
    reviewerName: "John T Wiesler",
    rating: 5,
    date: "August 5, 2026",
    text: "Piers has been fantastic to work with. Piers has been very responsive and helpful and did great work creating my bio. I was very impressed with the work!",
    isAdaptedExample: true,
  },
  {
    id: "adapted-26",
    order: 26,
    title: "Outstanding Bio Development",
    reviewerName: "Matt Lewis",
    rating: 5,
    date: "August 26, 2026",
    text: "Piers has been outstanding! Piers is very timely in responses and overall support and development of my Bio/Profile is stellar.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-27",
    order: 27,
    title: "Excellent Collaboration and Communication",
    reviewerName: "Aaron",
    rating: 5,
    date: "November 5, 2026",
    text: "I had a great experience working with Piers on my executive biography. Piers was responsive, collaborative, and clear throughout the process, and made it easy to work through revisions and get the details right.\n\nI especially appreciated how well Piers listened to my feedback and kept me informed at each step. The finished biography is polished, authentic to my experience, and something I am proud to share. Piers was a pleasure to work with.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-28",
    order: 28,
    title: "A Great Experience",
    reviewerName: "Brandon Stewart",
    rating: 5,
    date: "August 7, 2026",
    text: "Piers Fisher Agency was a great experience — the team was attentive and helped connect me with a board placement that matched my background well. Professional, responsive, and genuinely helpful throughout the process. Would recommend to anyone looking to advance their board career.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-29",
    order: 29,
    title: "Exceptional Support",
    reviewerName: "customer",
    rating: 5,
    date: "November 30, 2026",
    text: "Ms. Swaby goes above and beyond. I truly appreciate the efforts she has made throughout this process.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-30",
    order: 30,
    title: "Exceptional Bio Development",
    reviewerName: "Felicia",
    rating: 5,
    date: "September 25, 2026",
    text: "I was thoroughly pleased with the exceptional excellent work completed on my bio. Every person I worked with provided kindness, care and professionalism during our encounters gathering information to complete my professional bio. Thank you for time well spent.",
    isAdaptedExample: true,
  },
  {
    id: "adapted-31",
    order: 31,
    title: "Professional and Helpful",
    reviewerName: "Rick Z",
    rating: 5,
    date: "October 6, 2026",
    text: "Piers was very professional, helpful and courteous. I really appreciate the work Piers did in helping me portray my experience and skills in a way which will provide real value to business leadership.",
    isAdaptedExample: true,
  },
];

export type AdaptedSort = "order" | "newest" | "highest" | "lowest";

export interface AdaptedFilterState {
  search: string;
  rating: "all" | "5" | "3.6" | "1" | "unrated";
  sort: AdaptedSort;
}

function parseAdaptedDateMs(dateStr: string | null): number {
  if (!dateStr) return 0;
  const ms = Date.parse(dateStr);
  return Number.isFinite(ms) ? ms : 0;
}

export function filterAndSortAdaptedTestimonials(
  list: readonly AdaptedTestimonial[],
  state: AdaptedFilterState,
): AdaptedTestimonial[] {
  const q = state.search.trim().toLowerCase();
  const filtered = list.filter((item) => {
    if (state.rating === "unrated" && item.rating !== null) return false;
    if (state.rating === "5" && item.rating !== 5) return false;
    if (state.rating === "3.6" && item.rating !== 3.6) return false;
    if (state.rating === "1" && item.rating !== 1) return false;
    if (q) {
      const hay = `${item.reviewerName ?? ""} ${item.title} ${item.text} ${item.date ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (state.sort === "newest") {
      return parseAdaptedDateMs(b.date) - parseAdaptedDateMs(a.date) || a.order - b.order;
    }
    if (state.sort === "highest") {
      const ra = a.rating ?? -1;
      const rb = b.rating ?? -1;
      return rb - ra || a.order - b.order;
    }
    if (state.sort === "lowest") {
      const ra = a.rating ?? 99;
      const rb = b.rating ?? 99;
      return ra - rb || a.order - b.order;
    }
    return a.order - b.order;
  });
}

// Live activity ticker feed (non-review US placement & role updates only).
export const liveActivityItems: readonly ActivityTickerItem[] = [
  { label: "New Placement", detail: "CFO placed at Industrial Holdings · New York, NY", timeAgo: "2h ago", ageMinutes: 120 },
  { label: "Role Posted", detail: "VP of Platform Engineering · San Francisco, CA ($310K–$375K)", timeAgo: "5h ago", ageMinutes: 300 },
  { label: "Shortlist Delivered", detail: "5 finalists submitted for General Counsel · Boston, MA", timeAgo: "7h ago", ageMinutes: 420 },
  { label: "New Placement", detail: "Operating Partner appointed · Chicago, IL", timeAgo: "Yesterday", ageMinutes: 1440 },
  { label: "Role Posted", detail: "Chief People Officer · Denver, CO ($275K–$330K)", timeAgo: "2d ago", ageMinutes: 2880 },
  { label: "Offer Accepted", detail: "Director of Clinical Operations · Boston, MA", timeAgo: "3d ago", ageMinutes: 4320 },
  { label: "Interim Deployed", detail: "Fractional Corporate Controller · San Francisco, CA", timeAgo: "4d ago", ageMinutes: 5760 },
];

export const ACTIVITY_PRIORITY_MINUTES: readonly number[] = [120, 300, 420]; // 2h, 5h, 7h

const ACTIVITY_VARIED_MINUTES: readonly number[] = [
  25, 38, 50, 60, 90, 180, 240, 360, 480, 540, 600, 660, 720, 840, 960, 1080,
  1260, 1440, 2880, 4320, 5760, 7200, 8640, 10080,
];

interface ActivityRoleSpec {
  readonly title: string;
  readonly band: string;
}

const ACTIVITY_ROLES: readonly ActivityRoleSpec[] = [
  { title: "Chief Financial Officer", band: "$380K–$460K" },
  { title: "VP of Platform Engineering", band: "$310K–$375K" },
  { title: "General Counsel", band: "$340K–$420K" },
  { title: "Chief Operating Officer", band: "$360K–$445K" },
  { title: "Chief People Officer", band: "$275K–$330K" },
  { title: "Operating Partner", band: "$400K–$520K" },
  { title: "Director of Clinical Operations", band: "$225K–$270K" },
  { title: "Fractional Corporate Controller", band: "$210K–$255K" },
  { title: "Chief Revenue Officer", band: "$350K–$430K" },
  { title: "VP of Corporate Development", band: "$295K–$360K" },
  { title: "Chief Technology Officer", band: "$390K–$480K" },
  { title: "Head of Regulatory Affairs", band: "$265K–$320K" },
  { title: "SVP of Supply Chain", band: "$285K–$345K" },
  { title: "Chief Risk Officer", band: "$330K–$410K" },
  { title: "Managing Director, Private Credit", band: "$425K–$540K" },
  { title: "VP of FP&A", band: "$245K–$295K" },
  { title: "Chief Marketing Officer", band: "$315K–$385K" },
  { title: "Chief Information Security Officer", band: "$325K–$400K" },
  { title: "VP of Product Management", band: "$275K–$340K" },
  { title: "Head of Investor Relations", band: "$255K–$310K" },
  { title: "VP of Clinical Quality", band: "$260K–$315K" },
  { title: "Deputy General Counsel", band: "$270K–$325K" },
  { title: "Chief Accounting Officer", band: "$290K–$355K" },
  { title: "VP of Data & AI Architecture", band: "$305K–$370K" },
  { title: "SVP of Commercial Operations", band: "$295K–$365K" },
  { title: "Head of Total Rewards", band: "$235K–$285K" },
  { title: "Interim Chief Financial Officer", band: "$340K–$420K" },
  { title: "VP of Mergers & Acquisitions", band: "$310K–$380K" },
  { title: "Chief Compliance Officer", band: "$300K–$370K" },
  { title: "Director of Quality Systems", band: "$195K–$240K" },
  { title: "VP of Enterprise Sales", band: "$280K–$350K" },
  { title: "Principal, Growth Equity", band: "$320K–$410K" },
  { title: "Head of Treasury & Tax", band: "$260K–$315K" },
  { title: "VP of Manufacturing Operations", band: "$250K–$305K" },
  { title: "Chief Strategy Officer", band: "$345K–$425K" },
  { title: "SVP of Medical Affairs", band: "$360K–$440K" },
  { title: "VP of Engineering, Infrastructure", band: "$290K–$350K" },
  { title: "Head of Procurement", band: "$220K–$270K" },
  { title: "Director of Document Control", band: "$165K–$205K" },
  { title: "VP of Biometrics", band: "$285K–$345K" },
  { title: "Partner, Healthcare Buyouts", band: "$450K–$560K" },
  { title: "Chief Legal Officer", band: "$355K–$435K" },
];

const ACTIVITY_COMPANIES: readonly string[] = [
  "Industrial Holdings",
  "Harborview Capital",
  "Meridian Logistics",
  "Keystone Health Partners",
  "Northstar Cloud",
  "Summit Infrastructure",
  "Crestline Therapeutics",
  "Blue Ridge Energy",
  "Alderbrook Financial",
  "Clearwater Diagnostics",
  "Ironwood Manufacturing",
  "Redwood Growth Partners",
  "Beacon Life Sciences",
  "Granite Peak Holdings",
  "Vanguard Industrial Group",
  "Sterling Retail Corp",
  "Commonwealth Bancorp",
  "Oakridge Medical Systems",
  "Pacific Coast Logistics",
  "Heartland Food Group",
  "Bayside Cyber Defense",
  "Atlas Grid Technologies",
  "Cedar Point Capital",
  "Liberty Aerospace",
  "Silverline Software",
  "Piedmont Healthcare",
  "Veridian Materials",
  "Crossroads Equity",
  "Seaboard Maritime",
  "Lakefront Robotics",
  "Monarch Consumer Brands",
  "Bridgewater Energy Partners",
  "Broadstreet Insurance",
  "Cascade Precision",
  "Highline Architecture",
  "Evergreen Biopharma",
];

const ACTIVITY_US_CITIES: readonly string[] = [
  "New York, NY",
  "Chicago, IL",
  "Boston, MA",
  "San Francisco, CA",
  "Denver, CO",
  "Austin, TX",
  "Seattle, WA",
  "Atlanta, GA",
  "Dallas, TX",
  "Miami, FL",
  "Charlotte, NC",
  "Philadelphia, PA",
  "Minneapolis, MN",
  "Washington, DC",
  "Los Angeles, CA",
  "Houston, TX",
  "Nashville, TN",
  "Raleigh, NC",
  "San Diego, CA",
  "Phoenix, AZ",
];

const ACTIVITY_KINDS: readonly string[] = [
  "New Placement",
  "Role Posted",
  "Shortlist Delivered",
  "Offer Accepted",
  "Interim Deployed",
  "Search Launched",
  "Final Panel",
];

/**
 * Formats an elapsed duration in minutes into a concise executive ticker label.
 * Guarantees clean exact output for 2h ago (120), 5h ago (300), and 7h ago (420).
 */
export function formatActivityTimeframe(ageMinutes: number): string {
  const mins = Math.max(0, Math.round(ageMinutes));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins === 90) return "1h 30m ago";
  if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
  if (mins < 2880) return "Yesterday";
  if (mins < 10080) return `${Math.floor(mins / 1440)}d ago`;
  if (mins < 40320) return `${Math.floor(mins / 10080)}w ago`;
  return `${Math.floor(mins / 43200)}mo ago`;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface ActivityGenerator {
  next(): ActivityTickerItem;
  setRealItems(items: readonly ActivityTickerItem[]): void;
}

/**
 * Infinite US-only executive activity generator with zero immediate repetition.
 * Every timeframe cycle guarantees 2h ago, 5h ago, and 7h ago mixed with varied other intervals.
 */
export function createActivityGenerator(options?: {
  seed?: number;
  realItems?: readonly ActivityTickerItem[];
}): ActivityGenerator {
  const seed = options?.seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff));
  const rng = mulberry32(seed);

  let realItems: readonly ActivityTickerItem[] = [...(options?.realItems ?? [])];
  let priorityQueue: ActivityTickerItem[] = [];
  let generatedCount = 0;

  let timeDeck: number[] = [];
  let lastTimeLabel = "";
  let lastLabel = "";
  const recentDetails: string[] = [];
  const recentRoles: string[] = [];

  const pushRecent = (arr: string[], value: string, max: number): void => {
    arr.push(value);
    if (arr.length > max) arr.shift();
  };

  const refillTimeDeck = (): void => {
    const others = shuffleWithRng(ACTIVITY_VARIED_MINUTES, rng).slice(0, 6);
    const deck = shuffleWithRng([...ACTIVITY_PRIORITY_MINUTES, ...others], rng);
    if (deck.length > 1 && formatActivityTimeframe(deck[0]) === lastTimeLabel) {
      const swapIdx = deck.findIndex((m) => formatActivityTimeframe(m) !== lastTimeLabel);
      if (swapIdx > 0) {
        [deck[0], deck[swapIdx]] = [deck[swapIdx], deck[0]];
      }
    }
    timeDeck = deck;
  };

  const nextAgeMinutes = (): number => {
    if (timeDeck.length === 0) refillTimeDeck();
    const mins = timeDeck.shift() ?? 120;
    lastTimeLabel = formatActivityTimeframe(mins);
    return mins;
  };

  const pickNextKind = (): string => {
    const candidates = ACTIVITY_KINDS.filter((k) => k !== lastLabel);
    const chosen = candidates[Math.floor(rng() * candidates.length)] ?? ACTIVITY_KINDS[0];
    lastLabel = chosen;
    return chosen;
  };

  const pickNextRole = (): ActivityRoleSpec => {
    const candidates = ACTIVITY_ROLES.filter((r) => !recentRoles.includes(r.title));
    const pool = candidates.length > 0 ? candidates : ACTIVITY_ROLES;
    const chosen = pool[Math.floor(rng() * pool.length)] ?? ACTIVITY_ROLES[0];
    pushRecent(recentRoles, chosen.title, 16);
    return chosen;
  };

  const pickFrom = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(rng() * arr.length)] ?? arr[0];

  const buildDetail = (kind: string, role: ActivityRoleSpec): string => {
    const company = pickFrom(ACTIVITY_COMPANIES);
    const city = pickFrom(ACTIVITY_US_CITIES);
    switch (kind) {
      case "New Placement":
        return rng() > 0.35
          ? `${role.title} placed at ${company} · ${city}`
          : `${role.title} appointed · ${city}`;
      case "Role Posted":
        return `${role.title} · ${city} (${role.band})`;
      case "Shortlist Delivered": {
        const count = 3 + Math.floor(rng() * 4);
        return `${count} finalists submitted for ${role.title} · ${city}`;
      }
      case "Offer Accepted":
        return `${role.title} · ${city}`;
      case "Interim Deployed": {
        const prefix = /^(Interim|Fractional)\b/.test(role.title) ? "" : "Fractional ";
        return `${prefix}${role.title} · ${city}`;
      }
      case "Search Launched":
        return `Retained ${role.title} mandate · ${city}`;
      case "Final Panel":
        return `Board interviews scheduled for ${role.title} · ${city}`;
      default:
        return `${role.title} · ${city}`;
    }
  };

  const setRealItems = (items: readonly ActivityTickerItem[]): void => {
    const prevDetails = new Set(realItems.map((i) => i.detail));
    realItems = [...items];
    const fresh = items.filter((i) => !prevDetails.has(i.detail));
    if (fresh.length > 0) {
      priorityQueue.unshift(...fresh);
    }
  };

  const next = (): ActivityTickerItem => {
    generatedCount += 1;

    // Newly arrived real Firestore placements surface first
    if (priorityQueue.length > 0) {
      const real = priorityQueue.shift()!;
      pushRecent(recentDetails, real.detail, 60);
      lastLabel = real.label.replace(/:$/, "");
      return real;
    }

    // Periodically highlight an existing real Firestore placement among the infinite stream
    if (realItems.length > 0 && generatedCount % 6 === 0) {
      const pick = realItems[Math.floor(generatedCount / 6 - 1) % realItems.length];
      if (pick) {
        lastLabel = pick.label.replace(/:$/, "");
        return pick;
      }
    }

    const label = pickNextKind();
    let detail = "";
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const role = pickNextRole();
      const candidate = buildDetail(label, role);
      if (!recentDetails.includes(candidate)) {
        detail = candidate;
        break;
      }
    }
    if (!detail) {
      detail = buildDetail(label, pickFrom(ACTIVITY_ROLES));
    }
    pushRecent(recentDetails, detail, 60);

    const ageMinutes = nextAgeMinutes();
    return {
      label,
      detail,
      timeAgo: formatActivityTimeframe(ageMinutes),
      ageMinutes,
      isDynamic: true,
    };
  };

  return { next, setRealItems };
}

export function filterPublicReviews(list: readonly Review[]): Review[] {
  return list.filter((r) => r.status === "approved" && r.sample !== true);
}

export function getReviewSummary(list: readonly Review[]): ReviewSummary {
  const approved = filterPublicReviews(list);
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (approved.length === 0) {
    return { average: 0, total: 0, distribution };
  }
  let sum = 0;
  for (const r of approved) {
    const rating = Math.min(5, Math.max(1, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
    sum += rating;
    distribution[rating] += 1;
  }
  return {
    average: Number((sum / approved.length).toFixed(1)),
    total: approved.length,
    distribution,
  };
}

export function formatReviewerDisplayName(
  fullName: string,
  pref: ReviewDisplayPref,
): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (pref === "full") return parts.join(" ");
  if (pref === "first_initial") {
    if (parts.length === 1) return parts[0];
    return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
  }
  // initials only
  if (parts.length === 1) return `${parts[0][0].toUpperCase()}.`;
  return `${parts[0][0].toUpperCase()}.${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function getReviewInitials(name: string): string {
  const clean = name.replace(/\./g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_PALETTES: readonly string[] = [
  "#1E3A5F",
  "#2C5282",
  "#3B4D61",
  "#5B4636",
  "#6B4E3D",
  "#4A5568",
  "#7C5A2B",
  "#2D4739",
];

export function getInitialsAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export type ReviewSort = "newest" | "highest" | "lowest";

export interface ReviewFilterState {
  search: string;
  type: "all" | ReviewType;
  rating: "all" | "5" | "4" | "3" | "2" | "1";
  sort: ReviewSort;
}

export function filterAndSortReviews(
  list: readonly Review[],
  state: ReviewFilterState,
): Review[] {
  const q = state.search.trim().toLowerCase();
  const filtered = list.filter((r) => {
    if (state.type !== "all" && r.type !== state.type) return false;
    if (state.rating !== "all" && String(r.rating) !== state.rating) return false;
    if (q) {
      const hay = `${r.displayName} ${r.name} ${r.jobTitle ?? ""} ${r.role ?? ""} ${r.company ?? ""} ${r.title ?? ""} ${r.text}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (state.sort === "highest") {
      return b.rating - a.rating || b.createdAt - a.createdAt;
    }
    if (state.sort === "lowest") {
      return a.rating - b.rating || b.createdAt - a.createdAt;
    }
    return b.createdAt - a.createdAt;
  });
}

export interface ReviewValidationResult {
  readonly valid: boolean;
  readonly errors: Record<string, string>;
}

export function validateReviewSubmission(input: {
  name: string;
  type: string;
  rating: number;
  title?: string;
  text: string;
  email?: string;
  consent: boolean;
  website?: string;
}): ReviewValidationResult {
  const errors: Record<string, string> = {};
  if (input.website && input.website.trim().length > 0) {
    errors.form = "Submission could not be processed.";
    return { valid: false, errors };
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120) {
    errors.name = "Please enter your full name (2–120 characters).";
  }
  if (input.type !== "employer" && input.type !== "candidate") {
    errors.type = "Please select whether you are a candidate or an employer.";
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = "Please select a star rating from 1 to 5.";
  }
  const title = (input.title ?? "").trim();
  if (title.length > 120) {
    errors.title = "Review title must be 120 characters or fewer.";
  }
  const text = input.text.trim();
  if (text.length < REVIEW_TEXT_MIN) {
    errors.text = `Please share at least ${REVIEW_TEXT_MIN} characters about your experience.`;
  } else if (text.length > REVIEW_TEXT_MAX) {
    errors.text = `Please keep your review under ${REVIEW_TEXT_MAX.toLocaleString("en-US")} characters.`;
  }
  const email = (input.email ?? "").trim();
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Please enter a valid email address or leave this field blank.";
  }
  if (!input.consent) {
    errors.consent = "Please confirm permission to publish this review on our website.";
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export interface ParsedReviewImportRow {
  readonly rowNumber: number;
  readonly valid: boolean;
  readonly error: string;
  readonly data: {
    readonly name: string;
    readonly displayName: string;
    readonly type: ReviewType;
    readonly jobTitle: string;
    readonly company: string;
    readonly rating: 1 | 2 | 3 | 4 | 5;
    readonly title: string;
    readonly text: string;
    readonly date: string;
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeImportRow(
  raw: Record<string, unknown>,
  rowNumber: number,
): ParsedReviewImportRow {
  const name = String(raw.name ?? raw.fullName ?? "").trim();
  const displayName = String(raw.displayName ?? raw.display_name ?? name).trim() || name;
  const rawType = String(raw.type ?? "employer").trim().toLowerCase();
  const type: ReviewType = rawType === "candidate" ? "candidate" : "employer";
  const jobTitle = String(raw.jobTitle ?? raw.job_title ?? raw.role ?? "").trim();
  const company = String(raw.company ?? "").trim();
  const ratingNum = Number(raw.rating ?? 0);
  const title = String(raw.title ?? "").trim();
  const text = String(raw.text ?? raw.experience ?? "").trim();
  const date = String(raw.date ?? "").trim();

  const errs: string[] = [];
  if (name.length < 2 || name.length > 120) errs.push("name required (2–120 chars)");
  if (rawType !== "candidate" && rawType !== "employer") errs.push("type must be candidate or employer");
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) errs.push("rating must be 1–5");
  if (text.length < 10 || text.length > REVIEW_TEXT_MAX) errs.push(`text must be 10–${REVIEW_TEXT_MAX} chars`);
  if (title.length > 120) errs.push("title max 120 chars");

  const safeRating = Math.min(5, Math.max(1, Math.round(ratingNum || 5))) as 1 | 2 | 3 | 4 | 5;
  return {
    rowNumber,
    valid: errs.length === 0,
    error: errs.join("; "),
    data: {
      name,
      displayName,
      type,
      jobTitle: jobTitle.slice(0, 120),
      company: company.slice(0, 120),
      rating: safeRating,
      title: title.slice(0, 120),
      text: text.slice(0, REVIEW_TEXT_MAX),
      date: date.slice(0, 40),
    },
  };
}

export function parseReviewImportCsv(csvText: string): ParsedReviewImportRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, "").trim());
  return lines.slice(1).map((line, idx) => {
    const cells = parseCsvLine(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      obj[h] = cells[i] ?? "";
    });
    return normalizeImportRow(obj, idx + 2);
  });
}

export function parseReviewImportJson(jsonText: string): ParsedReviewImportRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return [];
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { reviews?: unknown[] }).reviews)
      ? (parsed as { reviews: unknown[] }).reviews
      : [];
  return arr
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, idx) => normalizeImportRow(item, idx + 1));
}
