const DISCOVER_ROOT = "/app/discover";

export function discoverRootPath(): string {
  return DISCOVER_ROOT;
}

export function discoverForYouPath(): string {
  return DISCOVER_ROOT;
}

export function discoverPeoplePath(query?: string): string {
  if (!query?.trim()) return `${DISCOVER_ROOT}/people`;
  const params = query.startsWith("?") ? query.slice(1) : query;
  return `${DISCOVER_ROOT}/people?${params}`;
}

export function discoverTopicsPath(): string {
  return `${DISCOVER_ROOT}/topics`;
}
export function publicStarterListPath(slug: string): string {
  return `/starter-lists/${encodeURIComponent(slug)}`;
}


function publicationCatalogPath(path: string, filters?: { topic?: string; author?: string }): string {
  const query = new URLSearchParams();
  if (filters?.topic) query.set("topic", filters.topic);
  if (filters?.author) query.set("author", filters.author);
  return query.size ? `${path}?${query}` : path;
}

export function publicPracticeListPath(id: string): string {
  return `/practice-lists/${encodeURIComponent(id)}`;
}


export function publicPracticeListsPath(filters?: { topic?: string; author?: string }): string {
  return publicationCatalogPath("/practice-lists", filters);
}

export function publicLearningOutlinesPath(filters?: { topic?: string; author?: string }): string {
  return publicationCatalogPath("/learning-outlines", filters);
}

export function publicLearningOutlinePath(id: string): string {
  return `/learning-outlines/${encodeURIComponent(id)}`;
}

export function publicStudyGuidesPath(filters?: { topic?: string; author?: string }): string {
  return publicationCatalogPath("/learning", filters);
}

export function publicStudyGuidePath(id: string, lessonId?: string, search = ""): string {
  const query = new URLSearchParams(search);
  if (lessonId) query.set("lesson", lessonId);
  else query.delete("lesson");
  return `/learning/${encodeURIComponent(id)}${query.size ? `?${query}` : ""}`;
}
