// SAMPLE CONTENT — Replace with real, verified client reviews before launching to production.
// Do not scrape or copy reviews from third-party websites.

import type { ActivityTickerItem, Review, ReviewSource, ReviewSummary } from "../types";
import { getImageUrl, imageLibrary } from "./images";

function avatar(index: number): string {
  const pool = imageLibrary.portraits;
  const asset = pool[index % pool.length];
  return getImageUrl(asset.id, 180, 78);
}

// SAMPLE CONTENT
export const reviews: readonly Review[] = [
  { id: "rev-01", name: "Margaret Halvorsen", role: "Chief Executive Officer", company: "Northstar Industrial", location: "New York, NY", type: "employer", rating: 5, source: "Google", date: "Dec 2026", avatarUrl: avatar(1), text: "Delivered three board-ready CFO finalists in 24 days. Every leader understood debt markets and manufacturing margin discipline." },
  { id: "rev-02", name: "David Chen", role: "Co-Founder & CTO", company: "Beacon Cloud Systems", location: "San Francisco, CA", type: "employer", rating: 5, source: "LinkedIn", date: "Dec 2026", avatarUrl: avatar(8), text: "Their partners sat with our engineering managers before writing a single outreach email. Best VP hire we have ever made." },
  { id: "rev-03", name: "Catherine Morales", role: "Board Chair", company: "Harborview Health", location: "Boston, MA", type: "employer", rating: 5, source: "Direct Survey", date: "Nov 2026", avatarUrl: avatar(5), text: "Zero leaks during a sensitive General Counsel replacement. Thorough reference rigor and crisp negotiation advice." },
  { id: "rev-04", name: "Thomas Lindholm", role: "Managing Partner", company: "Caledonia Equity", location: "Chicago, IL", type: "employer", rating: 5, source: "Google", date: "Nov 2026", avatarUrl: avatar(4), text: "Seven executive placements across four Midwest portfolio businesses. Six remain promoted in seat three years later." },
  { id: "rev-05", name: "Rachel Goldstein", role: "Chief Financial Officer", company: "Redwood Biotherapeutics", location: "Boston, MA", type: "candidate", rating: 5, source: "Trustpilot", date: "Nov 2026", avatarUrl: avatar(3), text: "From the first confidential call to final equity negotiation, Piers Fisher gave honest market feedback at every turn." },
  { id: "rev-06", name: "Jonathan Ortiz", role: "VP of Supply Chain", company: "Alder & Pine", location: "Austin, TX", type: "candidate", rating: 5, source: "LinkedIn", date: "Nov 2026", avatarUrl: avatar(6), text: "The best candidate prep I have experienced. I walked into the CEO panel completely aligned on what mattered in quarter one." },
  { id: "rev-07", name: "Stephanie Park", role: "Chief People Officer", company: "Summit Hospitality", location: "Denver, CO", type: "employer", rating: 5, source: "Google", date: "Oct 2026", avatarUrl: avatar(7), text: "They understand culture without reciting buzzwords. Both directors they placed lifted retention inside six months." },
  { id: "rev-08", name: "Robert Kowalczyk", role: "General Counsel", company: "First Meridian Bancorp", location: "New York, NY", type: "candidate", rating: 5, source: "Direct Survey", date: "Oct 2026", avatarUrl: avatar(2), text: "Discreet, responsive, and realistic about compensation. Never pressured me toward a role that did not fit my goals." },
  { id: "rev-09", name: "Olivia Bennett", role: "Managing Director", company: "Westbrook Capital", location: "Chicago, IL", type: "employer", rating: 5, source: "LinkedIn", date: "Oct 2026", avatarUrl: avatar(9), text: "Shortlists are small on purpose and extraordinarily strong. Saved our deal team over a hundred interview hours." },
  { id: "rev-10", name: "Andrew Patel", role: "SVP of Engineering", company: "Vantage Analytics", location: "Seattle, WA", type: "candidate", rating: 5, source: "Google", date: "Oct 2026", avatarUrl: avatar(15), text: "Transparent timelines after every panel round. I never had to chase an update once during a five-week process." },
  { id: "rev-11", name: "Lauren McAllister", role: "Chief Operating Officer", company: "Kestrel Architectural", location: "Chicago, IL", type: "employer", rating: 4, source: "Trustpilot", date: "Sep 2026", avatarUrl: avatar(10), text: "Finding licensed PE/SE principals takes patience. Their shortlist arrived a week past estimate, and the final hire is outstanding." },
  { id: "rev-12", name: "Michael Brooks", role: "Head of Compliance", company: "Keystone Commercial Bank", location: "Philadelphia, PA", type: "candidate", rating: 5, source: "LinkedIn", date: "Sep 2026", avatarUrl: avatar(14), text: "Introduced me directly to the Audit Committee Chair. Thoughtful counsel helped bridge my unvested bonus cleanly." },
  { id: "rev-13", name: "Natalie Brooks-Reese", role: "CEO", company: "Bramble Robotics", location: "San Francisco, CA", type: "employer", rating: 5, source: "Google", date: "Sep 2026", avatarUrl: avatar(11), text: "Our interim controller stepped in within eight days and got our audit schedule back on track before Series C close." },
  { id: "rev-14", name: "Daniel Takahashi", role: "Director of Product", company: "Clearline Health", location: "Remote (US)", type: "candidate", rating: 5, source: "Direct Survey", date: "Sep 2026", avatarUrl: avatar(17), text: "Accurate comp bands right on call one. No surprises when the written offer arrived." },
  { id: "rev-15", name: "Victoria Alvarez", role: "Board Member", company: "Seaboard Logistics", location: "Miami, FL", type: "employer", rating: 5, source: "Google", date: "Aug 2026", avatarUrl: avatar(12), text: "Their compensation benchmark deck gave our remuneration committee total clarity before going to market." },
  { id: "rev-16", name: "Christopher Hayes", role: "VP of Finance", company: "Granite Manufacturing", location: "Minneapolis, MN", type: "candidate", rating: 4, source: "Trustpilot", date: "Aug 2026", avatarUrl: avatar(19), text: "Strong insight into Midwest industrial boards. Appreciated the candid 90-day onboarding check-in after starting." },
  { id: "rev-17", name: "Amanda Foster", role: "Head of Talent", company: "Pinnacle MedTech", location: "Boston, MA", type: "employer", rating: 5, source: "LinkedIn", date: "Aug 2026", avatarUrl: avatar(13), text: "Our internal recruiters love partnering with Piers Fisher. Communication is crisp, respectful, and genuinely collaborative." },
  { id: "rev-18", name: "Benjamin Carter", role: "Operating Partner", company: "Ironwood Partners", location: "Dallas, TX", type: "employer", rating: 5, source: "Direct Survey", date: "Aug 2026", avatarUrl: avatar(20), text: "Placed two portfolio CEOs in twelve months. Both hit year-one EBITDA plans ahead of forecast." },
  { id: "rev-19", name: "Samantha Rivera", role: "Clinical Ops Director", company: "Helios Therapeutics", location: "Boston, MA", type: "candidate", rating: 5, source: "Google", date: "Jul 2026", avatarUrl: avatar(18), text: "Elena Navarro truly understands FDA Phase III realities. I felt represented by a peer, not a salesperson." },
  { id: "rev-20", name: "Gregory Dawson", role: "CFO", company: "Tri-State Packaging", location: "Newark, NJ", type: "employer", rating: 5, source: "Trustpilot", date: "Jul 2026", avatarUrl: avatar(21), text: "Replaced a retiring controller smoothly with a month of overlap. Worth every dollar of the retained fee." },
  { id: "rev-21", name: "Jessica Lin", role: "VP of Platform", company: "Harbor Financial Tech", location: "New York, NY", type: "candidate", rating: 5, source: "LinkedIn", date: "Jul 2026", avatarUrl: avatar(16), text: "They pitched a company I would never have found on my own—now I lead a 70-person engineering organization there." },
  { id: "rev-22", name: "William Novak", role: "President", company: "Midwest Precision Tool", location: "Milwaukee, WI", type: "employer", rating: 4, source: "Google", date: "Jul 2026", avatarUrl: avatar(22), text: "Very disciplined weekly status calls. Candidate quality stayed high even inside a tight manufacturing market." },
  { id: "rev-23", name: "Sophia Mensah", role: "Chief Risk Officer", company: "Atlantic Trust Corp", location: "Charlotte, NC", type: "candidate", rating: 5, source: "Direct Survey", date: "Jun 2026", avatarUrl: avatar(13), text: "Respected my confidentiality while I was still leading a major bank exam. Seamless executive transition." },
  { id: "rev-24", name: "Peter Sullivan", role: "CEO", company: "Bluewater Energy", location: "Houston, TX", type: "employer", rating: 5, source: "Google", date: "Jun 2026", avatarUrl: avatar(23), text: "We interviewed four finalists and honestly could have hired three of them. Calibration was spot-on." },
  { id: "rev-25", name: "Hannah Okafor", role: "Principal Architect", company: "Sterling Civic Design", location: "Washington, DC", type: "candidate", rating: 5, source: "LinkedIn", date: "Jun 2026", avatarUrl: avatar(11), text: "Thoughtful feedback after each studio conversation made the entire decision effortless." },
  { id: "rev-26", name: "Douglas Mercer", role: "Managing Partner", company: "Redbrick Ventures", location: "San Francisco, CA", type: "employer", rating: 5, source: "Trustpilot", date: "Jun 2026", avatarUrl: avatar(4), text: "Every founder we refer comes back thanking us. Fast, senior, zero fluff." },
  { id: "rev-27", name: "Claire Donovan", role: "VP of Commercial Ops", company: "Northbridge Life Sci", location: "San Diego, CA", type: "candidate", rating: 5, source: "Google", date: "May 2026", avatarUrl: avatar(3), text: "They kept me informed even when internal board dates shifted by a week. True professionalism." },
  { id: "rev-28", name: "Edward Kim", role: "CTO", company: "Relay Commerce", location: "Austin, TX", type: "employer", rating: 5, source: "LinkedIn", date: "May 2026", avatarUrl: avatar(8), text: "Hired our Head of Security in 34 days after two prior agencies stalled for months." },
  { id: "rev-29", name: "Michelle Barnes", role: "Corporate Controller", company: "Cascade Foods", location: "Portland, OR", type: "candidate", rating: 4, source: "Direct Survey", date: "May 2026", avatarUrl: avatar(9), text: "Clear briefing packet on the company's ERP roadmap before interview one. Minor scheduling hiccup resolved quickly." },
  { id: "rev-30", name: "Richard Thornton", role: "Chair, Audit Committee", company: "Great Lakes Bancorp", location: "Detroit, MI", type: "employer", rating: 5, source: "Google", date: "May 2026", avatarUrl: avatar(2), text: "Outstanding governance fluency. Their reference report raised two smart questions we addressed before signing." },
  { id: "rev-31", name: "Emily Sato", role: "Head of FP&A", company: "Canyon Outdoor Co.", location: "Denver, CO", type: "candidate", rating: 5, source: "Trustpilot", date: "Apr 2026", avatarUrl: avatar(12), text: "Helped me evaluate total comp clearly—base, bonus, and realistic upside—so I made a confident move." },
  { id: "rev-32", name: "Kenneth Gallagher", role: "SVP Manufacturing", company: "Heartland Components", location: "Columbus, OH", type: "employer", rating: 5, source: "Direct Survey", date: "Apr 2026", avatarUrl: avatar(21), text: "Brought us seasoned plant directors who actually wanted to relocate to Ohio. Deep national reach." },
  { id: "rev-33", name: "Rebecca Diaz", role: "Associate General Counsel", company: "Pacific Coast Media", location: "Los Angeles, CA", type: "candidate", rating: 5, source: "LinkedIn", date: "Apr 2026", avatarUrl: avatar(7), text: "My career move felt curated rather than transactional. Still grateful two years into the role." },
  { id: "rev-34", name: "Timothy Brooks", role: "Founder", company: "Ledgerline Software", location: "New York, NY", type: "employer", rating: 5, source: "Google", date: "Apr 2026", avatarUrl: avatar(14), text: "First-time founder hiring a seasoned COO—Piers coached me on interview rigor as much as sourcing." },
  { id: "rev-35", name: "Diane Kowal", role: "Chief Medical Officer", company: "Evergreen Care Network", location: "Seattle, WA", type: "employer", rating: 5, source: "Direct Survey", date: "Mar 2026", avatarUrl: avatar(5), text: "Sensitive hospital transition handled with rare empathy and discretion." },
  { id: "rev-36", name: "Nathaniel Price", role: "Interim CFO", company: "Independent Consultant", location: "Chicago, IL", type: "candidate", rating: 5, source: "Google", date: "Mar 2026", avatarUrl: avatar(20), text: "Consistent, well-scoped interim engagements with clients who are genuinely ready to execute." },
  { id: "rev-37", name: "Ashley Coleman", role: "VP of People", company: "MetroGrid Infrastructure", location: "Atlanta, GA", type: "employer", rating: 4, source: "Trustpilot", date: "Mar 2026", avatarUrl: avatar(10), text: "Thorough executive reporting. Slightly slower during holiday weeks, otherwise top-tier partnership." },
  { id: "rev-38", name: "Paul Henderson", role: "Director of Engineering", company: "SignalCore Systems", location: "Raleigh, NC", type: "candidate", rating: 5, source: "LinkedIn", date: "Mar 2026", avatarUrl: avatar(17), text: "Honest assessment of what the CTO actually needed helped me tailor my case study cleanly." },
  { id: "rev-39", name: "Julia Ramirez", role: "Managing Director", company: "Harborstone Advisors", location: "Boston, MA", type: "employer", rating: 5, source: "Google", date: "Feb 2026", avatarUrl: avatar(1), text: "We use Piers Fisher exclusively for senior finance and legal mandates across New England." },
  { id: "rev-40", name: "Steven Wallace", role: "VP of Sales Ops", company: "Foundry Cloud", location: "Austin, TX", type: "candidate", rating: 3, source: "Trustpilot", date: "Feb 2026", avatarUrl: avatar(19), text: "Solid initial screening and fair feedback. The hiring client paused the role mid-process, though the agency handled it transparently." },
  { id: "rev-41", name: "Grace Montgomery", role: "Chief Strategy Officer", company: "Beacon National Bank", location: "New York, NY", type: "employer", rating: 5, source: "Direct Survey", date: "Feb 2026", avatarUrl: avatar(16), text: "Refined, senior, and remarkably fast when executive continuity is on the line." },
  { id: "rev-42", name: "Kevin O'Brien", role: "Director of Quality", company: "NovaMed Devices", location: "Minneapolis, MN", type: "candidate", rating: 5, source: "Google", date: "Jan 2026", avatarUrl: avatar(15), text: "Best recruiting firm I have spoken with in twenty years of medical device leadership." },
  { id: "rev-43", name: "Megan Brooks", role: "Partner", company: "Silverlake Advisory", location: "San Francisco, CA", type: "employer", rating: 5, source: "LinkedIn", date: "Jan 2026", avatarUrl: avatar(18), text: "Their post-hire check-ins at days 30 and 90 actually catch friction before it grows." },
  { id: "rev-44", name: "Charles Franklin", role: "VP of Procurement", company: "American Hearth Group", location: "Nashville, TN", type: "candidate", rating: 5, source: "Direct Survey", date: "Jan 2026", avatarUrl: avatar(22), text: "Thoughtful representation from start to finish. Relocation coordination was seamless." },
];

export const reviewSources: readonly ("All" | ReviewSource)[] = [
  "All",
  "Google",
  "Trustpilot",
  "LinkedIn",
  "Direct Survey",
];

// SAMPLE CONTENT — Live activity ticker feed over photo band.
export const liveActivityItems: readonly ActivityTickerItem[] = [
  { label: "New Placement", detail: "CFO placed at Industrial Holdings · New York, NY", timeAgo: "2h ago" },
  { label: "Role Posted", detail: "VP of Platform Engineering · San Francisco, CA ($310K–$375K)", timeAgo: "4h ago" },
  { label: "Shortlist Delivered", detail: "5 finalists submitted for General Counsel · Boston, MA", timeAgo: "Yesterday" },
  { label: "New Placement", detail: "Operating Partner appointed · Chicago, IL", timeAgo: "2d ago" },
  { label: "Role Posted", detail: "Chief People Officer · Denver, CO ($275K–$330K)", timeAgo: "2d ago" },
  { label: "Offer Accepted", detail: "Director of Clinical Operations · Boston, MA", timeAgo: "3d ago" },
  { label: "Interim Deployed", detail: "Fractional Corporate Controller · San Francisco, CA", timeAgo: "4d ago" },
];

export function getReviewSummary(list: readonly Review[] = reviews): ReviewSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (list.length === 0) {
    return { average: 0, total: 0, distribution };
  }
  let sum = 0;
  list.forEach((r) => {
    sum += r.rating;
    distribution[r.rating] += 1;
  });
  return {
    average: Number((sum / list.length).toFixed(1)),
    total: list.length,
    distribution,
  };
}
