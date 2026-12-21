import type { FaqItem, ProcessStep, ServiceItem } from "../types";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "./contact";

export const contactFaqs: readonly FaqItem[] = [
  {
    id: "faq-1",
    question: "How quickly can Piers Fisher Agency present an initial shortlist?",
    answer:
      "For executive search and permanent placements across the United States, clients receive a calibrated market map and initial candidate shortlist within 15 to 21 business days. Urgent interim executive mandates can deploy within 7 to 10 days.",
  },
  {
    id: "faq-2",
    question: "Do you handle confidential replacement searches?",
    answer:
      `Yes. Roughly a third of our mandates are strictly confidential. We use double-blind position briefs, private interview suites at our US offices, and executed NDAs before disclosing client identity. Call ${CONTACT_PHONE_DISPLAY} or write directly to ${CONTACT_EMAIL} to arrange a private partner briefing.`,
  },
  {
    id: "faq-3",
    question: "What industries do you specialize in across the United States?",
    answer:
      "Our core US practices span Financial Services, Private Equity, Technology, Healthcare & Life Sciences, Legal & Compliance, Architecture & Engineering, and Consumer & Retail.",
  },
  {
    id: "faq-4",
    question: "How are fees and placement guarantees structured?",
    answer:
      "Retained executive searches operate on a transparent three-milestone schedule aligned to engagement launch, shortlist delivery, and signed offer. Permanent placements include a 12-month replacement guarantee covering executive continuity.",
  },
  {
    id: "faq-5",
    question: "How should senior candidates share their background discreetly?",
    answer:
      `You can upload your resume directly through our Candidates page, call ${CONTACT_PHONE_DISPLAY}, or email ${CONTACT_EMAIL} to request a private introductory call. Your profile is never shared with any employer without your explicit prior approval for that specific role.`,
  },
  {
    id: "faq-6",
    question: "Do you support multi-location or remote US searches?",
    answer:
      "Yes. From our offices in New York, Chicago, Boston, and San Francisco, we conduct nationwide searches covering on-site, hybrid, and fully remote US roles.",
  },
];

export const interviewTips: readonly FaqItem[] = [
  {
    id: "tip-1",
    question: "Research the decision-makers and business inflection point",
    answer:
      "Move beyond press releases. Review recent earnings or funding milestones, executive backgrounds on the hiring panel, and the operational pressures tied to the open seat. Prepare two concrete hypotheses about where you can add immediate value.",
  },
  {
    id: "tip-2",
    question: "Quantify outcomes using clean before-and-after metrics",
    answer:
      "Interview panels retain concise evidence. Frame every career highlight around scope, action, and measurable result—such as margin expansion, revenue growth, retention gains, audit readiness, or delivery speed.",
  },
  {
    id: "tip-3",
    question: "Address career transitions and setbacks with calm candor",
    answer:
      "Avoid rehearsed deflection. State briefly what created the challenge, what you owned personally, and what concrete decision-making habits you changed afterward.",
  },
  {
    id: "tip-4",
    question: "Prepare sharp questions that test leadership alignment",
    answer:
      "Ask what separates an extraordinary performer from a merely competent one in month twelve, how the board resolves competing priorities, and what resources are genuinely approved for the role.",
  },
  {
    id: "tip-5",
    question: "Conduct video and in-person interviews with quiet discipline",
    answer:
      "Arrive ten minutes early, test audio and eye-level lighting in advance for remote rounds, keep notes concise, and follow up within twenty-four hours with a brief, thoughtful note anchored to the conversation.",
  },
];

export const services: readonly ServiceItem[] = [
  {
    id: "executive-search",
    index: "01",
    title: "Executive Search",
    subtitle: "Board Directors, CEO, CFO, CTO & C-Suite",
    description:
      "Partner-led retained search for consequential leadership appointments. We map the complete US talent landscape, discreetly engage passive executives, and deliver rigorously benchmarked finalists ready for boardroom scrutiny.",
    highlights: [
      "Direct senior-partner execution from kickoff to close",
      "Market mapping and structured competency scorecards",
      "360-degree back-channel referencing and board packets",
      "12-month continuity guarantee with 90-day onboarding support",
    ],
    imageKey: "boardroom",
    ctaLabel: "Discuss an Executive Search",
    ctaHref: "/employers#hiring-form",
  },
  {
    id: "permanent-placement",
    index: "02",
    title: "Permanent Placement",
    subtitle: "Vice Presidents, Directors & Principal Specialists",
    description:
      "Targeted direct-hire recruitment for high-impact functional leaders and technical specialists who drive daily execution across finance, technology, legal, clinical operations, and engineering.",
    highlights: [
      "Shortlist delivery within 15 to 21 business days",
      "Compensation benchmarking calibrated to US metro markets",
      "Pre-vetted cultural, leadership, and technical alignment",
      "Hands-on offer structuring and counter-offer mitigation",
    ],
    imageKey: "oneOnOne",
    ctaLabel: "Browse Open Roles",
    ctaHref: "/jobs",
  },
  {
    id: "contract-staffing",
    index: "03",
    title: "Contract Staffing",
    subtitle: "Interim Executives & Project-Based Specialists",
    description:
      "Immediate leadership and specialist capacity for M&A integrations, audit preparation, ERP migrations, parental leaves, and high-stakes turnarounds without delaying long-term momentum.",
    highlights: [
      "Vetted interim executives available within 7 to 10 days",
      "Flexible hourly, day-rate, and milestone engagements",
      "Seamless contract-to-permanent conversion options",
      "Dedicated partner check-ins across the entire assignment",
    ],
    imageKey: "contractSigning",
    ctaLabel: "Request Interim Talent",
    ctaHref: "/employers#hiring-form",
  },
  {
    id: "talent-consulting",
    index: "04",
    title: "Talent Consulting",
    subtitle: "Compensation Design, Succession & Org Assessment",
    description:
      "Objective advisory services helping boards, founders, and Chief People Officers benchmark executive pay, evaluate leadership bench strength, and design hiring processes that convert top finalists.",
    highlights: [
      "Custom US salary, bonus, and equity benchmarking reports",
      "Succession planning and readiness assessments",
      "Structured interview design and panel calibration",
      "Post-hire executive integration and retention audits",
    ],
    imageKey: "whiteboard",
    ctaLabel: "Speak With an Advisor",
    ctaHref: "/contact",
  },
];

export const processSteps: readonly ProcessStep[] = [
  {
    step: "01",
    title: "Brief",
    duration: "Days 1–3",
    summary:
      "We meet with the hiring leader, stakeholders, and board representatives to clarify scope, commercial inflection points, compensation bands, and success metrics.",
    deliverables: ["Calibrated position brief", "Interview scorecard", "Search timeline"],
    imageKey: "strategySession",
  },
  {
    step: "02",
    title: "Source",
    duration: "Days 4–12",
    summary:
      "Research analysts and senior partners map direct competitors and adjacent US markets, discreetly engaging high-performing passive leaders.",
    deliverables: ["Target company map", "Weekly outreach report", "Market feedback"],
    imageKey: "teamMeeting",
  },
  {
    step: "03",
    title: "Screen",
    duration: "Days 12–18",
    summary:
      "Every prospective finalist completes a structured, partner-led interview evaluating track record, leadership style, compensation alignment, and relocation readiness.",
    deliverables: ["Calibrated shortlist (4–6)", "Written assessment dossiers", "Benchmark matrix"],
    imageKey: "resumeReview",
  },
  {
    step: "04",
    title: "Interview",
    duration: "Days 19–30",
    summary:
      "We coordinate tight interview blocks, run structured panel debriefs, gather candid candidate impressions, and execute thorough multi-source reference checks.",
    deliverables: ["Panel prep packets", "Feedback synthesis", "Verified reference report"],
    imageKey: "panelMeeting",
  },
  {
    step: "05",
    title: "Offer",
    duration: "Days 31–42",
    summary:
      "We structure competitive USD terms, guide resignation and counter-offer conversations, and remain active partners through the first ninety days in seat.",
    deliverables: ["Offer benchmarking", "Close & transition plan", "90-day check-in cadence"],
    imageKey: "handshakeInterview",
  },
];
