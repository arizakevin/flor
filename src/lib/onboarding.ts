import { usePreferences } from "@/lib/preferences";

/** True once the parent has created (or explicitly skipped) the child profile. */
export function hasChildProfile(): boolean {
  const p = usePreferences.getState();
  return Boolean(
    p.kidName ||
      p.dateOfBirth ||
      p.skipNameRequirement ||
      p.skipAgeRequirement
  );
}

/** Where the "Get started" buttons should send the visitor. */
export function getStartedPath(): string {
  return hasChildProfile() ? "/" : "/setup";
}
