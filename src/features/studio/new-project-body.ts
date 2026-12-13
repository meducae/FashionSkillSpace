import type { CreateProjectInput } from "@/contracts/api";

/** The POST /api/projects body for a project started from Studio (no brief; the platform defaults to private). */
export function newProjectBody(title: string, description: string, myRoles: readonly string[]): CreateProjectInput {
  return { title: title.trim(), description: description.trim(), myRoles: [...myRoles] as CreateProjectInput["myRoles"] };
}
