export function getQueryParam(key: string, search: string = window.location.search): string {
  const params = new URLSearchParams(search);
  return params.get(key) ?? "";
}

export function updateQueryParams(updates: Record<string, string>): void {
  const url = new URL(window.location.href);
  Object.entries(updates).forEach(([key, value]) => {
    const trimmed = value.trim();
    if (trimmed) {
      url.searchParams.set(key, trimmed);
    } else {
      url.searchParams.delete(key);
    }
  });
  window.history.replaceState({}, "", url.toString());
}

export function buildQueryString(updates: Record<string, string>): string {
  const params = new URLSearchParams();
  Object.entries(updates).forEach(([key, value]) => {
    const trimmed = value.trim();
    if (trimmed) {
      params.set(key, trimmed);
    }
  });
  const str = params.toString();
  return str ? `?${str}` : "";
}
