import type { BlogPost } from "../types";

export const blogPosts: readonly BlogPost[] = [
  {
    slug: "merry-christmas-from-piers-fisher-agency",
    title: "Merry Christmas from Piers Fisher Agency",
    category: "Company News",
    date: "December 25, 2026",
    dateIso: "2026-12-25",
    readTime: "2 minutes",
    author: "Piers Fisher Agency",
    authorRole: "Executive Search & Advisory",
    imageKey: "xmas-1",
    excerpt:
      "A heartfelt thank you from all of us at Piers Fisher Agency, and a few ideas for starting the new year well.",
    status: "published",
    featuredUntil: "2027-01-15",
    festiveTheme: true,
    heroImageSlot: 1,
    imageSlots: [
      {
        slot: 1,
        label: "Hero",
        width: 1600,
        height: 900,
        alt: "Warm Christmas lights glowing in the city at dusk",
        subject: "city street or skyline with warm festive lights",
        searchTerm: "christmas city lights night",
        fallbackCategory: "christmas",
        imageKey: "xmas-1",
      },
      {
        slot: 2,
        label: "A season of thanks",
        width: 1200,
        height: 800,
        alt: "Colleagues sharing a holiday toast around a table",
        subject: "team or friends at a festive table, warm light",
        searchTerm: "holiday dinner toast",
        fallbackCategory: "christmas",
        imageKey: "xmas-2",
      },
      {
        slot: 3,
        label: "Starting the new year well",
        width: 1200,
        height: 800,
        alt: "Notebook and coffee on a desk ready for a fresh start",
        subject: "cozy desk with a planner, notebook, and coffee",
        searchTerm: "cozy coffee notebook desk",
        fallbackCategory: "christmas",
        imageKey: "xmas-3",
      },
      {
        slot: 4,
        label: "Closing banner",
        width: 1600,
        height: 700,
        alt: "Snow-dusted city skyline on a quiet winter evening",
        subject: "calm snowy skyline or a decorated tree with soft lights",
        searchTerm: "snowy city skyline dusk",
        fallbackCategory: "christmas",
        imageKey: "xmas-4",
      },
    ],
    intro: [
      "Merry Christmas from all of us at Piers Fisher Agency.",
      "As the year comes to a close, we want to pause and say something simple and sincere: thank you.",
    ],
    sections: [
      {
        heading: "A season of thanks",
        paragraphs: [
          "Since 2009, Piers Fisher Agency has been privileged to work with executives, professionals, and employers at some of the most important moments in their careers and businesses. A job change, a board seat, a key hire, or a first conversation about what comes next: each one is a matter of trust, and we never take it for granted.",
          "To the candidates who shared their goals with us, thank you for your honesty and your patience. To the employers who allowed us to help shape their teams, thank you for your confidence. To everyone who spoke to us in confidence, thank you for believing that we would handle it with care. We do not forget it.",
        ],
        imageSlotAfter: 2,
      },
      {
        heading: "Starting the new year well",
        paragraphs: [
          "The quiet days between Christmas and New Year are a good time to prepare for what comes next. If a new role, a promotion, or a better fit is on your mind for 2027, here are a few simple steps:",
        ],
        bullets: [
          "Update your resume and professional profile while this year's achievements are fresh, with clear results and numbers where you can.",
          "Write down what you want from your next role: scope, culture, location, and compensation.",
          "Reconnect with your network. A short, genuine message to former colleagues goes a long way.",
          "Review your current package, including base pay, bonus, and equity, so you know what a good offer looks like.",
          "Browse open roles and note the ones that stand out, even if the timing is not yet right.",
        ],
        imageSlotAfter: 3,
      },
      {
        heading: "Wishing you a restful holiday",
        paragraphs: [
          "Whatever you are celebrating, and wherever you are, we hope this season brings you time with the people you care about, some well-earned rest, and a sense of excitement for the year ahead.",
          "Thank you for being part of our story. We look forward to working with you in the new year.",
          "Warm wishes,",
          "The Piers Fisher Agency team",
        ],
        imageSlotAfter: 4,
      },
    ],
    ctaTitle: "Ready for your next step in the new year?",
    ctaBody: "Browse open roles, or send us a message and we will be in touch.",
    ctaLinks: [
      { label: "Browse open roles", href: "/jobs", variant: "gold" },
      { label: "Contact us", href: "/contact", variant: "outline" },
    ],
  },
  {
    slug: "us-executive-compensation-outlook-base-bonus-equity-shifts",
    title: "US Executive Compensation Outlook: Base, Bonus, and Equity Shifts",
    category: "Compensation and Careers",
    date: "December 25, 2026",
    dateIso: "2026-12-25",
    readTime: "5 minutes",
    author: "Piers Fisher Agency",
    authorRole: "Executive Search & Advisory",
    imageKey: "off-10",
    excerpt:
      "US executive pay is still rising, but equity drives the growth while base salary and bonuses move in small steps.",
    status: "published",
    heroImageSlot: 1,
    imageSlots: [
      {
        slot: 1,
        label: "Hero",
        width: 1600,
        height: 900,
        alt: "Executive boardroom with a conference table and city skyline view",
        subject: "modern boardroom, long table, city windows, no recognisable faces",
        searchTerm: "boardroom",
        fallbackCategory: "boardrooms",
        imageKey: "off-10",
      },
      {
        slot: 2,
        label: "Base salary",
        width: 1200,
        height: 800,
        alt: "Executive reviewing a compensation offer at a desk",
        subject: "senior professional reviewing an offer letter or salary document",
        searchTerm: "executive reviewing contract",
        fallbackCategory: "resumeReviews",
        imageKey: "res-2",
      },
      {
        slot: 3,
        label: "Annual bonus",
        width: 1200,
        height: 800,
        alt: "Leadership team reviewing company performance results",
        subject: "leadership team reviewing performance charts on a screen",
        searchTerm: "leadership meeting dashboard",
        fallbackCategory: "panelInterviews",
        imageKey: "pan-10",
      },
      {
        slot: 4,
        label: "Equity",
        width: 1200,
        height: 800,
        alt: "Stock performance charts representing long-term executive equity awards",
        subject: "printed stock performance charts and a pen on a desk",
        searchTerm: "stock market chart paper",
        fallbackCategory: "resumeReviews",
        imageKey: "res-7",
      },
      {
        slot: 5,
        label: "Governance",
        width: 1200,
        height: 800,
        alt: "Corporate headquarters representing executive pay governance",
        subject: "modern corporate building exterior or a boardroom table with documents, calm and neutral",
        searchTerm: "corporate building glass",
        fallbackCategory: "offices",
        imageKey: "sky-4",
      },
      {
        slot: 6,
        label: "Executives and boards",
        width: 1200,
        height: 800,
        alt: "Executive and board member shaking hands after agreeing a compensation package",
        subject: "two professionals shaking hands across a table",
        searchTerm: "business handshake office",
        fallbackCategory: "handshakes",
        imageKey: "hs-4",
      },
      {
        slot: 7,
        label: "Closing banner",
        width: 1600,
        height: 700,
        alt: "City skyline at dusk",
        subject: "calm, professional city skyline at dusk",
        searchTerm: "skyline dusk",
        fallbackCategory: "skylines",
        imageKey: "sky-6",
      },
    ],
    intro: [
      "US executive pay is still rising, but unevenly: equity delivers most of the growth, while base salary and annual bonuses move in small, careful steps.",
      "Median reported CEO pay in 2026 disclosures, which cover fiscal 2025, reached [$17.5 million at S&P 500 companies and $7.1 million across the Russell 3000](https://corpgov.law.harvard.edu/2026/10/12/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-2026/). Equilar and the Associated Press measured the S&P 500 median at [$17.7 million, up 5.9%, the slowest growth since 2022](https://www.equilar.com/reports/127-equilar-associated-press-ceo-pay-study-2026.html).",
      "Three shifts explain the headline: base salary is rising modestly, annual bonuses are landing close to target, and long-term equity is being redesigned and enlarged. Here is how each one is moving, and what it means for executives and the boards that pay them.",
    ],
    sections: [
      {
        heading: "Base salary: steady, selective, and slowing",
        paragraphs: [
          "Base pay is the slowest-moving part of the package, and 2026 budgets point to a mild pullback. Pearl Meyer research found [most organizations plan salary increases for 2026, with average projections of 3.3% to 3.4%](https://worldatwork.org/publications/workspan-daily/q-a-organizations-taking-a-measured-approach-to-2026-executive-comp), slightly lower than the prior year. Around 80% of employers expect to raise CEO salaries, and about 90% expect to raise pay for the CEO's direct reports.",
          "Over a longer view, the gap between base pay and equity is stark. Since 2021, [median CEO base salary has risen only about 16%](https://corpgov.law.harvard.edu/2026/10/12/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-2026/) in both major indexes, while equity has carried most of the increase. In the S&P 500, [base salary and annual incentives each rose 3% while long-term incentives rose 8%](https://corpgov.law.harvard.edu/2026/09/21/2026-u-s-compensation-post-season-review-strong-investor-support-despite-resurgence-of-one-time-grants-2/).",
          "Boards have a clear reason for this. A salary increase raises fixed pay for good, while equity lets committees add potential value and keep vesting schedules and performance conditions.",
        ],
        imageSlotAfter: 2,
      },
      {
        heading: "Annual bonus: near target, with wider spread",
        paragraphs: [
          "For listed companies, bonuses are landing close to what was promised. Among early filers, 2025 performance was flat to up, which produced [median bonus payouts of around target](https://corpgov.law.harvard.edu/2026/04/23/early-filers-ceo-compensation-up-bonus-payout-at-target/). In industrial manufacturing, WTW reports that [median short-term incentive payouts were 106% of target](https://www.wtwco.com/en-us/insights/2026/12/industrial-manufacturing-ceo-pay-consistent-increases-and-metrics-with-a-widening-lti-payout-gap), comparable to 2024.",
          "Private companies look different. In a Chief Executive Research survey of 237 CEOs, [one-third did not expect any bonus for their 2025 performance](https://chiefexecutive.net/?p=387074). Where payout is in doubt, bonus design matters more than the target percentage.",
          "Expect Pearl Meyer's finding to hold in practice: [most organizations are not planning significant changes to incentive design](https://worldatwork.org/publications/workspan-daily/q-a-organizations-taking-a-measured-approach-to-2026-executive-comp) for 2026, though most still expect to pay at least some bonus for the cycles ending this year.",
        ],
        imageSlotAfter: 3,
      },
      {
        heading: "Equity: bigger awards, new mix",
        paragraphs: [
          "Equity is where the money, and the design work, is. Median target total direct compensation for CEOs [rose 6.7% in 2025, led by long-term incentives](https://www.wtwco.com/en-us/insights/2026/05/executive-pay-trends-in-2026). Since 2021, median performance-award value has risen 51% in the Russell 3000 and 46% in the S&P 500, while [time-based restricted stock and RSU values rose 57% and 38%](https://corpgov.law.harvard.edu/2026/10/12/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-2026/).",
          "The vehicles are changing too. Performance share units were used by [71% of Russell 3000 companies, up from 60% in 2019](https://www.wealthprofessional.ca/investments/equity-markets/sp-500-ceo-pay-hits-175m-as-equity-awards-reshape-executive-compensation/393635), and by 91% in the S&P 500. Time-based RSUs and restricted stock rose from 71% to 84%, while stock options fell from 40% to 25%.",
          "Two cautions apply. First, 2026 proxy season saw [a resurgence of one-time equity awards](https://corpgov.law.harvard.edu/2026/09/21/2026-u-s-compensation-post-season-review-strong-investor-support-despite-resurgence-of-one-time-grants/), off-cycle grants that add to headline pay. Second, the very top is moving faster: Equilar's early look found [median pay of $29.4 million, up 23.2%, among the 100 highest-paid CEOs](https://www.businesswire.com/news/home/20260423419077/en/), with stock awards up 38.8%. Not every company is raising performance weighting either: WTW found that [7% reduced their targeted performance-award mix by at least five percentage points](https://www.wtwco.com/en-us/insights/2026/05/executive-pay-trends-in-2026) in 2025.",
        ],
        imageSlotAfter: 4,
      },
      {
        heading: "Governance: strong votes, steady scrutiny",
        paragraphs: [
          "Investors are comfortable for now. About [99% of say-on-pay votes passed](https://corpgov.law.harvard.edu/?p=184374) in both the S&P 500 and the Russell 3000 in the first half of 2026, and median support reached [five-year highs, with failed votes at multi-year lows](https://corpgov.law.harvard.edu/2026/09/21/2026-u-s-compensation-post-season-review-strong-investor-support-despite-resurgence-of-one-time-grants/).",
          "That does not mean the rules are standing still.",
        ],
        bullets: [
          "**Pay-for-performance tests:** ISS and Glass Lewis put updated methodologies in place for the 2026 season, and [ISS placed slightly more weight on quantitative factors](https://corpgov.law.harvard.edu/?p=184374).",
          "**Clawbacks:** listed companies now maintain policies that recover excess incentive pay after an accounting restatement, typically over a [three-year look-back and without needing proof of executive fault](https://www.sec.gov/Archives/edgar/data/1173514/000117351426000083/hy-20260318.htm), as one 2026 proxy statement describes it.",
          "**Disclosure:** the SEC has [proposed scaled-back executive compensation disclosure for smaller issuers](https://corpgov.law.harvard.edu/?p=182620), which could change how much pay information the public sees.",
          "**Perquisites:** in 2025 filings, [25% of S&P 500 CEOs received personal and home security benefits, up from 18%](https://corpgov.law.harvard.edu/2025/12/31/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-3/).",
        ],
        imageSlotAfter: 5,
      },
      {
        heading: "What this means for executives and boards",
        paragraphs: [],
        blocks: [
          {
            type: "paragraph",
            text: "The practical lesson is to judge the whole package, not the salary line.",
          },
          {
            type: "subheading",
            text: "For executives weighing an offer:",
          },
          {
            type: "bullets",
            items: [
              "Read equity terms as closely as base pay: vesting schedule, performance metrics, payout curve, and what happens on a change of control or departure.",
              "Separate reported value from realisable value. Awards are shown at [grant-date fair value](https://corpgov.law.harvard.edu/2026/10/12/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-2026/), and what you eventually receive depends on vesting, performance conditions, and the share price.",
              "Ask how the bonus has paid out over the past three years, not only the target percentage.",
              "Check clawback terms and any restrictions that continue after you leave.",
            ],
          },
          {
            type: "subheading",
            text: "For boards and compensation committees:",
          },
          {
            type: "bullets",
            items: [
              "Keep the narrative clear. Strong voting results have not removed the need to explain every [one-time award](https://corpgov.law.harvard.edu/2026/09/21/2026-u-s-compensation-post-season-review-strong-investor-support-despite-resurgence-of-one-time-grants/).",
              "Tie performance equity to measures investors can see and test.",
              "Compare against the right peer group, since gains are concentrated in the largest companies.",
            ],
          },
        ],
        imageSlotAfter: 6,
      },
      {
        heading: "Closing",
        paragraphs: [
          "Expect more of the same in 2027: modest base increases, bonuses near target, and equity doing the heavy lifting, with continued debate about one-time awards and how pay is disclosed. Figures in this article reflect research published through December 2026, mostly covering fiscal 2025 pay at public companies. Private companies, healthcare, and other sectors can differ, and this article is general information, not financial or legal advice.",
        ],
        imageSlotAfter: 7,
      },
    ],
    sources: [
      "[CEO and Executive Compensation Practices in the Russell 3000 and S&P 500: 2026](https://corpgov.law.harvard.edu/2026/10/12/ceo-and-executive-compensation-practices-in-the-russell-3000-and-sp-500-2026/), Harvard Law School Forum on Corporate Governance",
      "[2026 U.S. Compensation Post Season Review](https://corpgov.law.harvard.edu/2026/09/21/2026-u-s-compensation-post-season-review-strong-investor-support-despite-resurgence-of-one-time-grants/), Harvard Law School Forum on Corporate Governance",
      "[Early Filers: CEO Compensation Up; Bonus Payout at Target](https://corpgov.law.harvard.edu/2026/04/23/early-filers-ceo-compensation-up-bonus-payout-at-target/), Harvard Law School Forum on Corporate Governance",
      "[2026 Proxy Season Review, Part 2](https://corpgov.law.harvard.edu/?p=184374), Sullivan & Cromwell via Harvard Law School Forum",
      "[Executive pay trends in 2026](https://www.wtwco.com/en-us/insights/2026/05/executive-pay-trends-in-2026), WTW",
      "[Industrial manufacturing CEO pay](https://www.wtwco.com/en-us/insights/2026/12/industrial-manufacturing-ceo-pay-consistent-increases-and-metrics-with-a-widening-lti-payout-gap), WTW",
      "[2026 Equilar | Associated Press CEO Pay Study](https://www.equilar.com/reports/127-equilar-associated-press-ceo-pay-study-2026.html) and [Equilar 100 early look](https://www.businesswire.com/news/home/20260423419077/en/)",
      "[Organizations Taking a Measured Approach to 2026 Executive Comp](https://worldatwork.org/publications/workspan-daily/q-a-organizations-taking-a-measured-approach-to-2026-executive-comp), WorldatWork and Pearl Meyer",
      "[S&P 500 CEO pay hits $17.5M](https://www.wealthprofessional.ca/investments/equity-markets/sp-500-ceo-pay-hits-175m-as-equity-awards-reshape-executive-compensation/393635), reporting on The Conference Board data",
      "[Amid Growing Economic Uncertainty, Mid-Level Managers Winning The Pay Battle](https://chiefexecutive.net/?p=387074), Chief Executive Research",
      "[Hyster-Yale 2026 proxy statement (DEF 14A)](https://www.sec.gov/Archives/edgar/data/1173514/000117351426000083/hy-20260318.htm), SEC",
    ],
    sourceFootnote:
      "Source figures are taken from search excerpts of these pages, as of December 25, 2026.",
    ctaTitle: "Discussing an upcoming leadership hire or compensation package?",
    ctaBody:
      "Speak confidentially with our partners about US executive benchmarks, equity structure, and board-level searches.",
    ctaLabel: "Contact us",
  },
  {
    slug: "structuring-cfo-search-private-equity",
    title: "How to Structure a CFO Search Before Your Next Recapitalization",
    category: "Executive Search",
    date: "December 10, 2026",
    readTime: "6 min read",
    author: "Piers Fisher",
    authorRole: "Founder & Managing Partner",
    imageKey: "financeOffice",
    excerpt:
      "Why the strongest middle-market boards define lender expectations, ERP readiness, and equity upside months before outreach begins.",
    sections: [
      {
        heading: "Start With the Next 24 Months, Not the Last 12",
        paragraphs: [
          "Too many CFO specifications catalog the history of the company rather than the inflection point directly ahead. A controller who excels at clean closes rarely thrives in the middle of a debt refinancing, four bolt-on integrations, and a sell-side quality of earnings review.",
          "Before interviewing externally, align the CEO, chair, and lead sponsor on three measurable outcomes the new finance chief must deliver inside the first eighteen months.",
        ],
      },
      {
        heading: "Calibrate Compensation Against Real Market Clearing Prices",
        paragraphs: [
          "In the current US market, proven sponsor-backed CFOs are weighing total cash against realistic equity liquidity timelines. Presenting transparent downside protection and clear exit math early cuts negotiation friction in half.",
          "Candidates with two competing offers almost always choose the board that shared clean financials and unambiguous authority before the final round.",
        ],
      },
      {
        heading: "Test Judgment Through Working Sessions",
        paragraphs: [
          "Replace generic behavioral questions with a 60-minute case review using anonymized board packets. Watch what a finalist asks first: liquidity runway, pricing leakage, and customer concentration reveal far more than rehearsed interview stories.",
        ],
      },
    ],
  },
  {
    slug: "us-executive-compensation-report-2027",
    title: "US Executive Compensation Outlook: Base, Bonus, and Equity Shifts",
    category: "Compensation",
    date: "December 2, 2026",
    readTime: "5 min read",
    author: "Priya Subramanian",
    authorRole: "Director of Talent Advisory",
    imageKey: "deskAnalysis",
    excerpt:
      "Key benchmarks from 340+ executive offers extended across New York, Chicago, Boston, and San Francisco over the past twelve months.",
    sections: [
      {
        heading: "Fixed Cash Stability Returns to Center Stage",
        paragraphs: [
          "After two years of volatile private valuations, senior executives across US financial services and enterprise software are prioritizing predictable base salaries paired with clearly documented annual bonus triggers.",
          "Sign-on make-whole awards remain standard whenever forfeiting unvested equity, typically bridging 60 to 100 percent of near-term vested value over two installments.",
        ],
      },
      {
        heading: "Regional Spreads Narrow for Specialized Leadership",
        paragraphs: [
          "While New York and San Francisco continue to anchor top-decile packages, Chicago, Boston, and Austin have closed nearly half the gap for specialized AI platform, regulatory compliance, and clinical operations leaders.",
          "Organizations anchoring offers to outdated regional bands are losing finalists to national competitors offering flexible hybrid cadence.",
        ],
      },
    ],
  },
  {
    slug: "compressing-hiring-cycles-without-lowering-bar",
    title: "Compressing Executive Hiring Cycles From 110 Days to 42",
    category: "Hiring Strategy",
    date: "November 21, 2026",
    readTime: "4 min read",
    author: "Hannah Caldwell",
    authorRole: "Senior Partner",
    imageKey: "panelMeeting",
    excerpt:
      "A practical scorecard framework that removes calendar bottlenecks and keeps passive finalists engaged through final reference checks.",
    sections: [
      {
        heading: "Hold Calendar Blocks on Day One",
        paragraphs: [
          "Speed signals seriousness to employed executives. Before launching sourcing, we ask every client to reserve two recurring interview blocks per week so shortlisted leaders never wait three weeks between conversations.",
        ],
      },
      {
        heading: "Assign Distinct Assessment Dimensions",
        paragraphs: [
          "When four stakeholders ask the same biographical questions, finalist patience erodes quickly. Split responsibility cleanly: technical depth, operational cadence, commercial judgment, and cultural alignment each belong to one accountable interviewer.",
        ],
      },
    ],
  },
  {
    slug: "preparing-for-board-panel-interviews",
    title: "Preparing for the Final Board Panel Interview: A Candidate Playbook",
    category: "Career Advice",
    date: "November 14, 2026",
    readTime: "5 min read",
    author: "Marcus Bennett",
    authorRole: "Partner",
    imageKey: "mentoring",
    excerpt:
      "How top finalists structure their first 90-day point of view, handle tough board scrutiny, and close with confidence.",
    sections: [
      {
        heading: "Lead With Hypotheses, Not Prescriptions",
        paragraphs: [
          "Directors want executives who listen first and challenge thoughtfully. Frame your 90-day plan around what you will diagnose, who you will interview internally, and which assumptions must be validated before making structural changes.",
        ],
      },
      {
        heading: "Answer Risk Questions Directly",
        paragraphs: [
          "Every leadership track record includes at least one stalled project or missed forecast. State what happened cleanly, own the decision, and articulate the operating control you built afterward. Boards reward candor over perfection.",
        ],
      },
    ],
  },
  {
    slug: "first-ninety-days-healthcare-leadership",
    title: "Onboarding Senior Leaders in Regulated Healthcare Organizations",
    category: "Hiring Strategy",
    date: "November 4, 2026",
    readTime: "6 min read",
    author: "Elena Navarro",
    authorRole: "Partner",
    imageKey: "onboarding",
    excerpt:
      "Structured integration rituals that help newly placed medical, legal, and operations executives build immediate institutional credibility.",
    sections: [
      {
        heading: "Map Informal Influence Before Month Two",
        paragraphs: [
          "In hospital networks and life sciences companies, formal org charts only explain half the decision flow. Schedule listening sessions with clinical chiefs, quality leads, and front-line site directors during weeks one through three.",
        ],
      },
      {
        heading: "Document Early Wins and Compliance Guardrails",
        paragraphs: [
          "Pair one visible operational improvement—such as tightening vendor handoffs or simplifying committee packets—with a clear reaffirmation of regulatory rigor. Visible follow-through earns broad sponsorship early.",
        ],
      },
    ],
  },
  {
    slug: "when-to-deploy-an-interim-executive",
    title: "When an Interim Executive Beats Rushing a Permanent Hire",
    category: "Executive Search",
    date: "October 26, 2026",
    readTime: "4 min read",
    author: "James Kowalski",
    authorRole: "Principal",
    imageKey: "strategySession",
    excerpt:
      "How temporary C-suite leaders stabilize audits, ERP cutovers, and sudden departures while giving boards room to run a thorough permanent search.",
    sections: [
      {
        heading: "Protect Momentum During Urgent Transitions",
        paragraphs: [
          "Empty executive seats cost far more than interim day rates. An experienced fractional CFO or VP of Supply Chain can deploy inside ten days, stabilize reporting cadences, and shield your CEO from absorbing two jobs at once.",
        ],
      },
      {
        heading: "Turn Diagnosis Into a Better Permanent Brief",
        paragraphs: [
          "Sixty days inside the business gives an interim leader unmatched clarity on what skills the permanent hire truly requires—cutting mis-hire risk dramatically when the retained search launches.",
        ],
      },
    ],
  },
];

export const blogCategories: readonly string[] = [
  "All",
  "Executive Search",
  "Compensation",
  "Compensation and Careers",
  "Company News",
  "Hiring Strategy",
  "Career Advice",
];

export const careerAdviceCards: readonly {
  readonly title: string;
  readonly category: string;
  readonly readTime: string;
  readonly excerpt: string;
  readonly imageKey: string;
  readonly href: string;
}[] = [
  {
    title: "Mastering the Final Board Panel Interview",
    category: "Interview Prep",
    readTime: "5 min read",
    excerpt:
      "Build a grounded 90-day perspective that demonstrates curiosity, commercial rigor, and boardroom composure.",
    imageKey: "panelMeeting",
    href: "/blog-post?slug=preparing-for-board-panel-interviews",
  },
  {
    title: "Benchmarking Your Next Executive Offer",
    category: "Compensation",
    readTime: "5 min read",
    excerpt:
      "Understand base salary, annual bonus mechanics, sign-on bridges, and realistic equity liquidity across major US markets.",
    imageKey: "deskAnalysis",
    href: "/blog-post?slug=us-executive-compensation-report-2027",
  },
  {
    title: "Negotiating Transition Timing & Confidentiality",
    category: "Career Strategy",
    readTime: "4 min read",
    excerpt:
      "Protect your standing with current leadership and board contacts while discreetly evaluating senior opportunities.",
    imageKey: "resumeReview",
    href: "/blog-post?slug=compressing-hiring-cycles-without-lowering-bar",
  },
  {
    title: "Leading With Impact in Your First 90 Days",
    category: "Onboarding",
    readTime: "6 min read",
    excerpt:
      "Turn listening tours and early operational wins into enduring executive sponsorship across complex US organizations.",
    imageKey: "onboarding",
    href: "/blog-post?slug=first-ninety-days-healthcare-leadership",
  },
];
