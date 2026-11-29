import { normalizePathname, resolveSidebarActive } from "./nav-active";
import type { SidebarSectionKey } from "./nav-active";

const labels: Record<SidebarSectionKey, string> = {
  dashboard: "Overview",
  library: "Problems",
  topics: "Topics",
  learning: "Study guides",
  discover: "Discover",
  profile: "Profile & settings",
};

export function workspaceContext(pathname: string) {
  const path = normalizePathname(pathname);
  const { section, addProblem } = resolveSidebarActive(path);
  const focus = /^\/app\/learning\/[^/]+\/(study|edit|assessments)\/[^/]+$/.exec(path)?.[1];
  const detail = focus === "study" ? "Study"
    : focus === "edit" ? "Author"
    : focus === "assessments" ? "Assessment"
    : path === "/app/learning/import" ? "Import"
    : path === "/app/learning/new" ? "New guide"
    : /^\/app\/learning\/[^/]+\/structure$/.test(path) ? "Curriculum"
    : addProblem ? "Add problem"
    : /^\/app\/problems\/[^/]+\/edit$/.test(path) ? "Edit problem"
    : undefined;
  return { section: section ? labels[section] : "Workspace", detail, focused: Boolean(focus) };
}
