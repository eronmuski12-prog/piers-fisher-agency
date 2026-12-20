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

export function filterAndSortJobs(allJobs: readonly Job[], state: JobFilterState): Job[] {
  const query = state.search.trim().toLowerCase();
  const selectedLocation = state.location.trim();

  const filtered = allJobs.filter((job) => {
    // Default job board strictly displays US positions unless an international location
    // or the "International" option is explicitly chosen in the location filter.
    if (!selectedLocation) {
      if (job.region !== "US") {
        return false;
      }
    } else if (selectedLocation === "__international__") {
      if (job.region !== "International") {
        return false;
      }
    } else if (job.location !== selectedLocation) {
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
        job.industry,
        job.location,
        job.summary,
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
