import type { Job, JobFilterState } from "../types";

export function parseJobFilterState(search: string): JobFilterState {
  const params = new URLSearchParams(search);
  const rawSort = params.get("sort") ?? "newest";
  const sort: JobFilterState["sort"] =
    rawSort === "salary-high" || rawSort === "salary-low" || rawSort === "title"
      ? rawSort
      : "newest";

  return {
    search: params.get("q") ?? "",
    industry: params.get("industry") ?? "",
    location: params.get("location") ?? "",
    type: params.get("type") ?? "",
    sort,
  };
}

export function serializeJobFilterState(state: JobFilterState): Record<string, string> {
  return {
    q: state.search,
    industry: state.industry,
    location: state.location,
    type: state.type,
    sort: state.sort === "newest" ? "" : state.sort,
  };
}

function annualizedMidpoint(job: Job): number {
  const mid = (job.salaryMin + job.salaryMax) / 2;
  return job.salaryUnit === "hour" ? mid * 2080 : mid;
}

const EUROPE_LOCATION_TOKENS = [
  "europe",
  "finland",
  "helsinki",
  "london",
  "uk",
  "united kingdom",
  "zurich",
  "switzerland",
  "munich",
  "germany",
  "france",
  "paris",
  "netherlands",
  "amsterdam",
  "stockholm",
  "sweden",
  "copenhagen",
  "denmark",
  "dublin",
  "ireland",
] as const;

export function matchesLocationFilter(job: Job, selectedLocation: string): boolean {
  const target = selectedLocation.trim();
  if (!target) {
    return job.region === "US";
  }
  if (target === "__international__") {
    return job.region === "International";
  }
  const locLower = job.location.toLowerCase();
  const targetLower = target.toLowerCase();
  if (targetLower === "europe") {
    return (
      job.region === "International" &&
      EUROPE_LOCATION_TOKENS.some((token) => locLower.includes(token))
    );
  }
  if (targetLower === "finland") {
    return locLower.includes("finland");
  }
  if (targetLower === "helsinki") {
    return locLower.includes("helsinki");
  }
  if (targetLower === "remote (europe)") {
    return (
      locLower.includes("remote (europe)") ||
      (locLower.includes("europe") && locLower.includes("remote"))
    );
  }
  return job.location === target;
}

export function filterAndSortJobs(allJobs: readonly Job[], state: JobFilterState): Job[] {
  const query = state.search.trim().toLowerCase();
  const selectedLocation = state.location.trim();

  const filtered = allJobs.filter((job) => {
    // Default job board strictly displays US positions unless an international location
    // or region filter (e.g. Europe, Finland, Helsinki, Remote (Europe)) is explicitly chosen.
    if (!matchesLocationFilter(job, selectedLocation)) {
      return false;
    }

    if (state.industry && job.industry !== state.industry) {
      return false;
    }

    if (state.type && job.type !== state.type) {
      return false;
    }

    if (query) {
      const haystack = [
        job.title,
        job.company,
        job.companyName ?? "",
        job.companyOverview ?? "",
        job.industry,
        job.location,
        job.summary,
        job.roleOverview ?? "",
        job.type,
        job.workMode,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return filtered.sort((a, b) => {
    switch (state.sort) {
      case "salary-high":
        return annualizedMidpoint(b) - annualizedMidpoint(a);
      case "salary-low":
        return annualizedMidpoint(a) - annualizedMidpoint(b);
      case "title":
        return a.title.localeCompare(b.title);
      case "newest":
      default:
        return b.postedDate.localeCompare(a.postedDate);
    }
  });
}
