/** Most projects a host can present in one session. */
export const MAX_PROJECTS = 5;

/** One-line label for a session's projects, e.g. "Search ranking v2 · CI speed-up". */
export function projectsLabel(projects: readonly string[]): string {
  return projects.join(" · ");
}
