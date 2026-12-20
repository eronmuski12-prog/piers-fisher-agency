import type { TeamMember, TimelineEntry } from "../types";

export const teamMembers: readonly TeamMember[] = [
  {
    id: "tm-piers",
    name: "Piers Fisher",
    title: "Founder & Managing Partner",
    practice: "Board & C-Suite Search",
    location: "New York, NY",
    bio: "Before founding Piers Fisher Agency in 2009, Piers spent twelve years advising Fortune 500 boards and private equity sponsors on chief executive and chief financial officer transitions across the United States. He personally leads every flagship mandate.",
    imageKey: "founderPiers",
    featured: true,
  },
  {
    id: "tm-hannah",
    name: "Hannah Caldwell",
    title: "Senior Partner",
    practice: "Financial Services & Private Equity",
    location: "Chicago, IL",
    bio: "Former investment banker with 14 years placing CFOs, operating partners, and investment committee leaders for asset managers and sponsor-backed businesses nationwide.",
    imageKey: "portraitWoman4",
  },
  {
    id: "tm-marcus",
    name: "Marcus Bennett",
    title: "Partner",
    practice: "Technology & Product Leadership",
    location: "San Francisco, CA",
    bio: "Specializes in CTO, VP Engineering, and Chief Product Officer searches for enterprise software, cloud infrastructure, and fintech platforms scaling past $50M ARR.",
    imageKey: "portraitMan1",
  },
  {
    id: "tm-elena",
    name: "Elena Navarro",
    title: "Partner",
    practice: "Healthcare & Life Sciences",
    location: "Boston, MA",
    bio: "Leads executive and clinical leadership searches across biopharma, medical devices, and regional health systems from Boston's Kendall Square corridor.",
    imageKey: "portraitWoman2",
  },
  {
    id: "tm-james",
    name: "James Kowalski",
    title: "Principal",
    practice: "Legal, Risk & Interim Staffing",
    location: "New York, NY",
    bio: "Directs General Counsel searches and rapid-deployment interim executive mandates for organizations navigating audits, mergers, and regulatory transitions.",
    imageKey: "portraitMan3",
  },
  {
    id: "tm-priya",
    name: "Priya Subramanian",
    title: "Director of Talent Advisory",
    practice: "Compensation & Org Design",
    location: "Chicago, IL",
    bio: "Advises boards and founders on equity benchmarking, leadership assessments, and 90-day onboarding frameworks that protect long-term retention.",
    imageKey: "portraitWoman5",
  },
];

export const timelineEntries: readonly TimelineEntry[] = [
  {
    year: "2009",
    title: "Founded on Park Avenue",
    description:
      "Piers Fisher launches the firm in Midtown Manhattan with two researchers and a single promise: senior-partner execution on every mandate, from brief to signed offer.",
    imageKey: "nycSkyline",
  },
  {
    year: "2013",
    title: "Chicago & Midwest Expansion",
    description:
      "Opening our Loop office anchored dedicated Financial Services and Private Equity practices serving industrial and middle-market investors.",
    imageKey: "chicagoSkyline",
  },
  {
    year: "2017",
    title: "Boston Life Sciences Practice",
    description:
      "Healthcare and clinical operations became our fastest-growing desk, pairing deep FDA regulatory literacy with quiet executive access.",
    imageKey: "bostonOffice",
  },
  {
    year: "2021",
    title: "San Francisco Technology Hub",
    description:
      "Built to partner directly with high-growth cloud, cybersecurity, and fintech boards hiring technical leaders across the United States.",
    imageKey: "sfSkyline",
  },
  {
    year: "2025",
    title: "Over 2,400 US Placements",
    description:
      "Today our 28-person independent partnership maintains a 94% three-year executive retention rate and serves over 640 active US client organizations.",
    imageKey: "celebration",
  },
];

export const firmValues: readonly {
  readonly index: string;
  readonly title: string;
  readonly description: string;
  readonly imageKey: string;
}[] = [
  {
    index: "01",
    title: "Partner-Led Judgment",
    description:
      "The senior advisor who listens to your brief conducts the calls, writes the assessment, and negotiates the close—never a junior handoff.",
    imageKey: "strategySession",
  },
  {
    index: "02",
    title: "Quiet Discretion",
    description:
      "Sensitive replacements and board transitions stay airtight through double-blind briefs, vetted channels, and disciplined confidentiality.",
    imageKey: "officeCorridor",
  },
  {
    index: "03",
    title: "Evidence Over Volume",
    description:
      "We deliver four to six thoroughly benchmarked finalists rather than forty unfiltered profiles, compressing time to hire without lowering the bar.",
    imageKey: "interviewNotes",
  },
  {
    index: "04",
    title: "Built to Endure",
    description:
      "Success is measured at month thirty-six, not day one. Every placement includes structured 30-, 60-, and 90-day integration check-ins.",
    imageKey: "onboarding",
  },
];
