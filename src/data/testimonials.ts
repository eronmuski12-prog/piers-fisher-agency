import type { Testimonial } from "../types";

export const testimonials: readonly Testimonial[] = [
  {
    id: "t-1",
    quote:
      "Piers Fisher Agency brought us three CFO finalists in twenty-four days. Every single candidate understood middle-market manufacturing, lender discipline, and how to partner directly with a demanding board.",
    author: "Margaret Halvorsen",
    role: "Chief Executive Officer",
    company: "Northstar Industrial Holdings",
    location: "New York, NY",
    outcome: "CFO placed in 31 days",
    imageKey: "portraitWoman1",
  },
  {
    id: "t-2",
    quote:
      "Most firms forward resumes and disappear. Their partners spent two days inside our engineering org before calling a single prospect, and the VP they introduced transformed our delivery cadence within a quarter.",
    author: "David Chen",
    role: "Co-Founder & CTO",
    company: "Beacon Cloud Systems",
    location: "San Francisco, CA",
    outcome: "VP Engineering · 99.99% uptime achieved",
    imageKey: "portraitMan4",
  },
  {
    id: "t-3",
    quote:
      "We engaged Piers Fisher for a confidential General Counsel transition ahead of a multi-state expansion. Their discretion, reference rigor, and clear negotiation counsel saved us months of costly disruption.",
    author: "Catherine Morales",
    role: "Board Chair",
    company: "Harborview Health Partners",
    location: "Boston, MA",
    outcome: "Confidential search · Zero leaks",
    imageKey: "portraitWoman3",
  },
  {
    id: "t-4",
    quote:
      "Across four portfolio companies in the Midwest, Piers Fisher has placed seven operating leaders. Six remain promoted in seat three years later—the sharpest retention record of any partner we use.",
    author: "Thomas Lindholm",
    role: "Managing Partner",
    company: "Caledonia Equity Group",
    location: "Chicago, IL",
    outcome: "7 executive placements · 96% retention",
    imageKey: "portraitMan2",
  },
];

export const clientLogos: readonly string[] = [
  "Northstar Industrial",
  "Beacon Cloud",
  "Harborview Health",
  "Caledonia Equity",
  "First Meridian Bank",
  "Redwood Bio",
  "Kestrel Group",
  "Summit Hospitality",
  "Vantage Analytics",
  "Alder & Pine",
];
